import express, { Request, Response, NextFunction } from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import { DB, generateToken, verifyToken } from "./server/db";
import { generateTravelPlan, regenerateDayItinerary } from "./server/gemini";
import { Trip, Activity, PackingItem } from "./src/types";
import * as crypto from "crypto";

const app = express();
const PORT = 3000;

// Enable JSON parsing
app.use(express.json());

// Auth Middleware: Decodes token and isolates requests securely
interface AuthenticatedRequest extends Request {
  user?: {
    id: string;
    email: string;
  };
}

const authenticateToken = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
  const authHeader = req.headers["authorization"];
  if (!authHeader) {
    res.status(401).json({ message: "Access Denied: Missing Authorization Header" });
    return;
  }

  const token = authHeader.split(" ")[1];
  if (!token) {
    res.status(401).json({ message: "Access Denied: Missing Bearer Token" });
    return;
  }

  const decoded = verifyToken(token);
  if (!decoded) {
    res.status(403).json({ message: "Access Denied: Invalid, expired, or tampered Security Token" });
    return;
  }

  req.user = decoded;
  next();
};

/**
 * REST API ROUTES (MUST go BEFORE Vite middleware setup)
 */

// Health Check
app.get("/api/health", (req: Request, res: Response) => {
  res.json({ status: "healthy", timestamp: new Date().toISOString() });
});

// Auth: Register
app.post("/api/auth/register", (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ message: "Email and password are required parameters." });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ message: "Password must be at least 6 characters long." });
      return;
    }

    const newUser = DB.registerUser(email, password);
    if (!newUser) {
      res.status(409).json({ message: "An account with this email address already exists." });
      return;
    }

    const token = generateToken({ id: newUser.id, email: newUser.email });
    res.status(201).json({
      token,
      user: {
        id: newUser.id,
        email: newUser.email
      }
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message || "Internal server error during registration" });
  }
});

// Auth: Login
app.post("/api/auth/login", (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      res.status(400).json({ message: "Email and password are required parameters." });
      return;
    }

    const user = DB.loginUser(email, password);
    if (!user) {
      res.status(401).json({ message: "Invalid email or password combination." });
      return;
    }

    const token = generateToken({ id: user.id, email: user.email });
    res.json({
      token,
      user: {
        id: user.id,
        email: user.email
      }
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message || "Internal server error during login" });
  }
});

// Trips: Get saved user trips
app.get("/api/trips", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const trips = DB.getUserTrips(userId);
    res.json(trips);
  } catch (err: any) {
    res.status(500).json({ message: err.message || "Failed to retrieve trips" });
  }
});

// Trips: Generate a new AI custom-tailored trip
app.post("/api/trips", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const { destination, durationDays, budgetTier, interests } = req.body;

    if (!destination || !durationDays || !budgetTier) {
      res.status(400).json({ message: "Missing required parameters: destination, durationDays, and budgetTier are required." });
      return;
    }

    const parsedDays = parseInt(durationDays);
    if (isNaN(parsedDays) || parsedDays < 1 || parsedDays > 14) {
      res.status(400).json({ message: "Duration must be a number between 1 and 14 days." });
      return;
    }

    const interestsList = Array.isArray(interests) ? interests : [];

    // Query Gemini
    const aiResult = await generateTravelPlan(destination, parsedDays, budgetTier, interestsList);

    // Map responses to include proper server UUIDs for items to support modification keys
    const finalItinerary = aiResult.itinerary.map(day => ({
      dayNumber: day.dayNumber,
      activities: day.activities.map(act => ({
        id: crypto.randomUUID(),
        title: act.title,
        description: act.description,
        estimatedCostUSD: act.estimatedCostUSD,
        timeOfDay: act.timeOfDay as any
      }))
    }));

    const finalPackingList: PackingItem[] = aiResult.packingList.map(pack => ({
      id: crypto.randomUUID(),
      item: pack.item,
      category: pack.category as any,
      isPacked: pack.isPacked || false
    }));

    const newTrip: Trip = {
      id: crypto.randomUUID(),
      userId,
      destination,
      durationDays: parsedDays,
      budgetTier,
      interests: interestsList,
      itinerary: finalItinerary,
      hotels: aiResult.hotels,
      estimatedBudget: aiResult.estimatedBudget,
      packingList: finalPackingList,
      createdAt: new Date().toISOString()
    };

    const saved = DB.saveTrip(newTrip);
    res.status(201).json(saved);
  } catch (err: any) {
    console.error("Endpoint generateTravelPlan error:", err);
    res.status(500).json({ message: err.message || "Failed to generate AI travel plan" });
  }
});

// Trips: Update details (e.g. checkbox toggle, activity list reorder, inline additions)
app.put("/api/trips/:id", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const tripId = req.params.id;
    const updatedData = req.body;

    const existing = DB.getTripById(tripId, userId);
    if (!existing) {
      res.status(404).json({ message: "Trip not found or access denied." });
      return;
    }

    const result = DB.updateTrip(tripId, userId, updatedData);
    res.json(result);
  } catch (err: any) {
    res.status(500).json({ message: err.message || "Failed to update trip" });
  }
});

// Trips: Delete saved trip
app.delete("/api/trips/:id", authenticateToken, (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const tripId = req.params.id;

    const success = DB.deleteTrip(tripId, userId);
    if (!success) {
      res.status(404).json({ message: "Trip not found or unauthorized deletion request." });
      return;
    }

    res.json({ message: "Trip successfully removed", success: true });
  } catch (err: any) {
    res.status(500).json({ message: err.message || "Failed to delete trip" });
  }
});

// Trips: Regenerate a specific day dynamically
app.post("/api/trips/:id/regenerate-day", authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
  try {
    const userId = req.user!.id;
    const tripId = req.params.id;
    const { dayNumber, instruction } = req.body;

    if (!dayNumber || !instruction) {
      res.status(400).json({ message: "dayNumber and instruction are required parameters." });
      return;
    }

    const trip = DB.getTripById(tripId, userId);
    if (!trip) {
      res.status(404).json({ message: "Trip not found or unauthorized access attempt." });
      return;
    }

    const parsedDayNumber = parseInt(dayNumber);
    const targetDayIndex = trip.itinerary.findIndex(d => d.dayNumber === parsedDayNumber);
    if (targetDayIndex === -1) {
      res.status(400).json({ message: `Day ${dayNumber} does not exist in this trip's itinerary.` });
      return;
    }

    // Call Gemini API to regenerate day activities
    const rawNewActivities = await regenerateDayItinerary(
      trip.destination,
      trip.budgetTier,
      trip.interests,
      parsedDayNumber,
      instruction
    );

    const generatedActivities: Activity[] = rawNewActivities.map(act => ({
      id: crypto.randomUUID(),
      title: act.title,
      description: act.description,
      estimatedCostUSD: act.estimatedCostUSD,
      timeOfDay: act.timeOfDay
    }));

    // Perform partial updates
    const updatedItinerary = [...trip.itinerary];
    updatedItinerary[targetDayIndex] = {
      dayNumber: parsedDayNumber,
      activities: generatedActivities
    };

    // Calculate budget changes
    // Subtract old activities and add new activities estimated costs
    const oldDayCost = trip.itinerary[targetDayIndex].activities.reduce((sum, act) => sum + (act.estimatedCostUSD || 0), 0);
    const newDayCost = generatedActivities.reduce((sum, act) => sum + (act.estimatedCostUSD || 0), 0);
    
    const budgetDelta = newDayCost - oldDayCost;
    const updatedBudget = {
      ...trip.estimatedBudget,
      activities: Math.max(0, (trip.estimatedBudget.activities || 0) + budgetDelta),
      total: Math.max(0, (trip.estimatedBudget.total || 0) + budgetDelta)
    };

    const finalTrip = DB.updateTrip(tripId, userId, {
      itinerary: updatedItinerary,
      estimatedBudget: updatedBudget
    });

    res.json(finalTrip);
  } catch (err: any) {
    console.error("Failed to regenerate specific day's activities:", err);
    res.status(500).json({ message: err.message || "Failed to regenerate day" });
  }
});


/**
 * MOUNT VITE DEVELOPMENT OR SERVE PRODUCTION STATICS
 */
async function startServer() {
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`AI Travel Planner full-stack server running securely on http://localhost:${PORT}`);
  });
}

startServer();
