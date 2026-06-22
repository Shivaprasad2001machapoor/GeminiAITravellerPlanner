import { GoogleGenAI, Type } from "@google/genai";
import { SuggestedHotel, EstimatedBudget, PackingItem, ItineraryDay, Activity } from "../src/types";

// Double-check apiKey availability
const apiKey = process.env.GEMINI_API_KEY;
if (!apiKey) {
  console.warn("WARNING: GEMINI_API_KEY environment variable is not set. Please add it to your secrets or .env.example file.");
}

// Initialize the official GoogleGenAI Client
const ai = new GoogleGenAI({
  apiKey: apiKey || "MOCK_KEY_FOR_BUILD",
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build'
    }
  }
});

// Define robust models to try in case of transient 503 high-demand load errors
const CANDIDATE_MODELS = ["gemini-3.5-flash", "gemini-3.1-flash-lite"];

interface GeneratedTripResponse {
  itinerary: Omit<ItineraryDay, 'id'>[];
  hotels: SuggestedHotel[];
  estimatedBudget: EstimatedBudget;
  packingList: Omit<PackingItem, 'id'>[];
}

/**
 * Generate a complete custom travel plan using Gemini with a solid JSON schema config
 */
export async function generateTravelPlan(
  destination: string,
  durationDays: number,
  budgetTier: 'Low' | 'Medium' | 'High',
  interests: string[]
): Promise<GeneratedTripResponse> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured on this server container. Please set it in Settings > Secrets.");
  }

  const prompt = `
    Create a highly realistic and curated travel plan for a ${durationDays}-day trip to "${destination}".
    The general budget level is "${budgetTier}" (adjust activity and hotel costs accordingly: Low = budget-friendly, Medium = mid-tier, High = premium luxury).
    The traveler interests are: ${interests.join(', ') || 'general sightseeing and exploration'}.

    You must output EXACTLY a valid JSON object matching this schema structure:
    {
      "itinerary": [
        {
          "dayNumber": 1,
          "activities": [
            {
              "title": "Title of the activity",
              "description": "Short engaging description of what to do, what to see, and any useful tip",
              "estimatedCostUSD": 25,
              "timeOfDay": "Morning"
            }
          ]
        }
      ],
      "hotels": [
        {
          "name": "Actual good hotel name corresponding to the destination and budget tier",
          "tier": "Budget Friendly",
          "estimatedCostNightUSD": 75,
          "rating": "4.5/5"
        }
      ],
      "estimatedBudget": {
        "flights": 400,
        "accommodation": 300,
        "food": 200,
        "activities": 150,
        "total": 1050
      },
      "packingList": [
        {
          "item": "Sunscreens (high SPF)",
          "category": "Clothing",
          "isPacked": false
        }
      ]
    }

    Guidelines for generation:
    1. Provide 3 specific activities per day of the itinerary (Morning, Afternoon, Evening). Make them feel authentic, detailed, and non-generic.
    2. Suggest at least 3 genuine hotels for the destination (e.g. one fitting 'Budget Friendly', one 'Mid-Range', and one 'Luxury' context so the user gets varied excellent recommendations).
    3. Ensure the estimatedBudget numbers are realistic for the duration and destination based on the selected budget level.
    4. Provide the "packingList" as a Weather-Aware Packing checklist! Detect the climate of "${destination}" for this trip. Include essential documents, appropriate clothing based on climate (e.g., thermal layers if cold, lightweight active-wear if hot, dry-wicking coats if rainy), activity gear relative to interests (e.g. swimsuits, dry bags, hiking boots), and important medicines/toiletries. Include at least 8 essential packing items categorized into: "Documents", "Clothing", "Gear", and "Other".
  `;

  let lastError: any = null;

  for (const modelName of CANDIDATE_MODELS) {
    try {
      console.log(`[Gemini Pipeline] Attempting generation with model: ${modelName}`);
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              itinerary: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayNumber: { type: Type.INTEGER },
                    activities: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          title: { type: Type.STRING },
                          description: { type: Type.STRING },
                          estimatedCostUSD: { type: Type.NUMBER },
                          timeOfDay: { type: Type.STRING, enum: ["Morning", "Afternoon", "Evening"] }
                        },
                        required: ["title", "description", "estimatedCostUSD", "timeOfDay"]
                      }
                    }
                  },
                  required: ["dayNumber", "activities"]
                }
              },
              hotels: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    name: { type: Type.STRING },
                    tier: { type: Type.STRING, enum: ["Budget Friendly", "Mid-Range", "Luxury"] },
                    estimatedCostNightUSD: { type: Type.NUMBER },
                    rating: { type: Type.STRING }
                  },
                  required: ["name", "tier", "estimatedCostNightUSD", "rating"]
                }
              },
              estimatedBudget: {
                type: Type.OBJECT,
                properties: {
                  flights: { type: Type.NUMBER },
                  accommodation: { type: Type.NUMBER },
                  food: { type: Type.NUMBER },
                  activities: { type: Type.NUMBER },
                  total: { type: Type.NUMBER }
                },
                required: ["flights", "accommodation", "food", "activities", "total"]
              },
              packingList: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    item: { type: Type.STRING },
                    category: { type: Type.STRING, enum: ["Documents", "Clothing", "Gear", "Other"] },
                    isPacked: { type: Type.BOOLEAN }
                  },
                  required: ["item", "category", "isPacked"]
                }
              }
            },
            required: ["itinerary", "hotels", "estimatedBudget", "packingList"]
          }
        }
      });

      const parsedText = response.text;
      if (!parsedText) {
        throw new Error(`Received empty text response from Gemini API using model ${modelName}`);
      }

      const data: GeneratedTripResponse = JSON.parse(parsedText);
      console.log(`[Gemini Pipeline] Successfully generated travel plan with model ${modelName}`);
      return data;
    } catch (err: any) {
      console.warn(`[Gemini Pipeline] Model ${modelName} failed or returned invalid output. Error:`, err.message || err);
      lastError = err;
    }
  }

  console.error("[Gemini Pipeline] All models exhausted or failed:", lastError);
  throw new Error(`Gemini travel intelligence pipeline failed: ${lastError?.message || lastError}`);
}

/**
 * Regenerate a single requested day's itinerary using Gemini
 */
export async function regenerateDayItinerary(
  destination: string,
  budgetTier: string,
  interests: string[],
  dayNumber: number,
  instruction: string
): Promise<Activity[]> {
  if (!process.env.GEMINI_API_KEY) {
    throw new Error("GEMINI_API_KEY is not configured on this server container.");
  }

  const prompt = `
    We are current planning a trip to "${destination}" with budget tier "${budgetTier}" and interests: ${interests.join(', ')}.
    The user wants to REGENERATE the activities list specifically for **Day ${dayNumber}**.
    
    The user's direct instruction for this regeneration is: "${instruction}".
    You must output ONLY a valid JSON array of 3 replacement activities for this day conforming to this schema definition:
    [
      {
        "title": "New activity name",
        "description": "Engaging description customized to fit the request",
        "estimatedCostUSD": 20,
        "timeOfDay": "Morning"
      },
      {
        "title": "Next new activity",
        "description": "Engaging description customized",
        "estimatedCostUSD": 35,
        "timeOfDay": "Afternoon"
      },
      {
        "title": "Evening activity",
        "description": "Customized evening experience",
        "estimatedCostUSD": 15,
        "timeOfDay": "Evening"
      }
    ]
  `;

  let lastError: any = null;

  for (const modelName of CANDIDATE_MODELS) {
    try {
      console.log(`[Gemini Pipeline] Attempting day regeneration with model: ${modelName}`);
      const response = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                title: { type: Type.STRING },
                description: { type: Type.STRING },
                estimatedCostUSD: { type: Type.NUMBER },
                timeOfDay: { type: Type.STRING, enum: ["Morning", "Afternoon", "Evening"] }
              },
              required: ["title", "description", "estimatedCostUSD", "timeOfDay"]
            }
          }
        }
      });

      const parsedText = response.text;
      if (!parsedText) {
        throw new Error(`Received empty text response from Gemini API using model ${modelName}`);
      }

      const activities: Activity[] = JSON.parse(parsedText);
      console.log(`[Gemini Pipeline] Successfully regenerated Day ${dayNumber} with model ${modelName}`);
      return activities;
    } catch (err: any) {
      console.warn(`[Gemini Pipeline] Model ${modelName} failed or returned invalid output. Error:`, err.message || err);
      lastError = err;
    }
  }

  console.error("[Gemini Pipeline] All models exhausted or failed during day regeneration:", lastError);
  throw new Error(`Failed to regenerate Day ${dayNumber} content: ${lastError?.message || lastError}`);
}
