import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';

export interface AuthRequest extends Request {
  user?: {
    userId: number;
    username: string;
    role: 'ADMIN' | 'STUDENT' | 'GUARDIAN';
    studentId?: number | null;
    guardianName?: string;
  };
}

const JWT_SECRET = process.env.JWT_SECRET || 'dev_niwas_hostel_super_secret_jwt_key_2026_indore';

export function authenticate(req: AuthRequest, res: Response, next: NextFunction) {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return res.status(401).json({ error: 'Authentication required. Missing token.' });
  }

  const token = authHeader.split(' ')[1];
  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(401).json({ error: 'Invalid or expired authentication token.' });
  }
}

export function requireAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.user.role !== 'ADMIN') {
    return res.status(403).json({ error: 'Access denied. Admin privileges required.' });
  }
  next();
}

export function requireStudent(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.user.role !== 'STUDENT' || !req.user.studentId) {
    return res.status(403).json({ error: 'Access denied. Student account required.' });
  }
  next();
}

export function requireGuardian(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }
  if (req.user.role !== 'GUARDIAN' || !req.user.studentId) {
    return res.status(403).json({ error: 'Access denied. Guardian account required.' });
  }
  next();
}

export function requireStudentOrAdmin(req: AuthRequest, res: Response, next: NextFunction) {
  if (!req.user) {
    return res.status(401).json({ error: 'Authentication required.' });
  }

  if (req.user.role === 'ADMIN') {
    return next();
  }

  const requestedStudentId = parseInt(req.params.studentId || req.params.id || req.body.studentId);
  if (req.user.role !== 'STUDENT' || !requestedStudentId || req.user.studentId !== requestedStudentId) {
    return res.status(403).json({ error: 'Access denied. You can only view or manage your own record.' });
  }

  next();
}
