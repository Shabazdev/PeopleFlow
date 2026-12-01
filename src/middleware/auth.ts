import { Request, Response, NextFunction } from 'express';
import { adminAuth } from '../lib/firebase-admin.ts';
import { DecodedIdToken } from 'firebase-admin/auth';
import { db } from '../db/index.ts';
import { users } from '../db/schema.ts';
import { eq } from 'drizzle-orm';

export interface AuthRequest extends Request {
  user?: DecodedIdToken;
  dbUser?: any;
}

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction
) => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Unauthorized: Missing token' });
  }

  const token = authHeader.split('Bearer ')[1];
  try {
    const decodedToken = await adminAuth.verifyIdToken(token);
    req.user = decodedToken;

    // Ensure user exists in PostgreSQL (upsert)
    const email = decodedToken.email || 'user@peopleflow.app';
    const name = decodedToken.name || email.split('@')[0];
    const avatar = decodedToken.picture || null;

    const existing = await db.select().from(users).where(eq(users.uid, decodedToken.uid));
    let dbUser;
    if (existing.length === 0) {
      // Check if this is the first user (make them ADMIN)
      const allUsers = await db.select().from(users);
      const role = allUsers.length === 0 ? 'ADMIN' : 'EMPLOYEE';

      const inserted = await db.insert(users).values({
        uid: decodedToken.uid,
        email,
        name,
        role,
        avatarUrl: avatar,
        status: 'ACTIVE'
      }).returning();
      dbUser = inserted[0];
    } else {
      dbUser = existing[0];
    }
    req.dbUser = dbUser;

    next();
  } catch (error) {
    console.error('Error verifying Firebase ID token:', error);
    return res.status(401).json({ error: 'Unauthorized: Invalid token' });
  }
};
