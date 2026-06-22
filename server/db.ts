import * as fs from 'fs';
import * as path from 'path';
import * as crypto from 'crypto';
import { User, Trip } from '../src/types';

const DB_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.resolve(DB_DIR, 'database.json');

interface Schema {
  users: User[];
  trips: Trip[];
}

// Initial Database state
const initialData: Schema = {
  users: [],
  trips: []
};

// Ensure database file and directory exist
function initDb() {
  if (!fs.existsSync(DB_DIR)) {
    fs.mkdirSync(DB_DIR, { recursive: true });
  }
  if (!fs.existsSync(DB_FILE)) {
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), 'utf-8');
  }
}

// Helper: read schema
function readDb(): Schema {
  initDb();
  try {
    const content = fs.readFileSync(DB_FILE, 'utf-8');
    return JSON.parse(content);
  } catch (err) {
    console.error('Error reading database file', err);
    return initialData;
  }
}

// Helper: write schema
function writeDb(data: Schema) {
  initDb();
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(data, null, 2), 'utf-8');
  } catch (err) {
    console.error('Error writing database file', err);
  }
}

// Password Hashing Helper (using PBKDF2 for state-of-the-art secure native crypto storage)
export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, combined: string): boolean {
  try {
    const parts = combined.split(':');
    if (parts.length !== 2) return false;
    const [salt, originalHash] = parts;
    const hash = crypto.pbkdf2Sync(password, salt, 1000, 64, 'sha512').toString('hex');
    return hash === originalHash;
  } catch (err) {
    return false;
  }
}

// Simple JWT Equivalent: Base64 token with HMAC sign using server-side secret
const TOKEN_SECRET = process.env.JWT_SECRET || crypto.randomBytes(32).toString('hex');

export function generateToken(user: { id: string; email: string }): string {
  const header = { alg: 'HS256', typ: 'JWT' };
  const payload = { id: user.id, email: user.email, exp: Date.now() + 86400000 * 7 }; // 7 days expiration
  
  const b64Header = Buffer.from(JSON.stringify(header)).toString('base64url');
  const b64Payload = Buffer.from(JSON.stringify(payload)).toString('base64url');
  
  const sign = crypto.createHmac('sha256', TOKEN_SECRET)
    .update(`${b64Header}.${b64Payload}`)
    .digest('base64url');
    
  return `${b64Header}.${b64Payload}.${sign}`;
}

export function verifyToken(token: string): { id: string; email: string } | null {
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [header, payload, signature] = parts;
    
    // Verify Signature
    const expectedSign = crypto.createHmac('sha256', TOKEN_SECRET)
      .update(`${header}.${payload}`)
      .digest('base64url');
      
    if (signature !== expectedSign) return null;
    
    // Parse payload
    const decodedPayload = JSON.parse(Buffer.from(payload, 'base64url').toString('utf-8'));
    if (decodedPayload.exp < Date.now()) {
      return null; // Expired
    }
    
    return { id: decodedPayload.id, email: decodedPayload.email };
  } catch (err) {
    return null;
  }
}

// User Operations
export const DB = {
  // Authentication Actions
  registerUser(email: string, passwordPlain: string): User | null {
    const data = readDb();
    const normalizedEmail = email.toLowerCase().trim();
    if (data.users.find(u => u.email === normalizedEmail)) {
      return null; // User already exists
    }
    
    const newUser: User = {
      id: crypto.randomUUID(),
      email: normalizedEmail,
      passwordHash: hashPassword(passwordPlain),
      createdAt: new Date().toISOString()
    };
    
    data.users.push(newUser);
    writeDb(data);
    return newUser;
  },

  loginUser(email: string, passwordPlain: string): User | null {
    const data = readDb();
    const normalizedEmail = email.toLowerCase().trim();
    const user = data.users.find(u => u.email === normalizedEmail);
    if (!user) return null;
    
    if (verifyPassword(passwordPlain, user.passwordHash)) {
      return user;
    }
    return null;
  },

  // Trip operations (secured with multi-user isolation by enforcing userId check)
  getUserTrips(userId: string): Trip[] {
    const data = readDb();
    return data.trips.filter(t => t.userId === userId).sort((a,b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
  },

  getTripById(id: string, userId: string): Trip | null {
    const data = readDb();
    const trip = data.trips.find(t => t.id === id);
    if (trip && trip.userId === userId) {
      return trip;
    }
    return null;
  },

  saveTrip(trip: Trip): Trip {
    const data = readDb();
    // Safety check - if already exists replace it, otherwise add
    const index = data.trips.findIndex(t => t.id === trip.id);
    if (index >= 0) {
      // Confirm isolation during replace
      if (data.trips[index].userId === trip.userId) {
        data.trips[index] = trip;
      }
    } else {
      data.trips.push(trip);
    }
    writeDb(data);
    return trip;
  },

  updateTrip(id: string, userId: string, updatedFields: Partial<Trip>): Trip | null {
    const data = readDb();
    const index = data.trips.findIndex(t => t.id === id);
    if (index === -1) return null;
    const trip = data.trips[index];
    
    // Secure isolation check
    if (trip.userId !== userId) return null;
    
    const updatedTrip = {
      ...trip,
      ...updatedFields,
      id, // protect immutable id
      userId // protect immutable owner ID
    };
    
    data.trips[index] = updatedTrip;
    writeDb(data);
    return updatedTrip;
  },

  deleteTrip(id: string, userId: string): boolean {
    const data = readDb();
    const index = data.trips.findIndex(t => t.id === id);
    if (index === -1) return false;
    
    // Isolation check
    if (data.trips[index].userId !== userId) return false;
    
    data.trips.splice(index, 1);
    writeDb(data);
    return true;
  }
};
