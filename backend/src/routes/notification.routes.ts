import { Router, Response } from 'express';
import db from '../db.js';
import { authenticate, AuthRequest } from '../middleware/auth.middleware.js';

const router = Router();

// Get Notifications for Logged-In Student
router.get('/', authenticate, (req: AuthRequest, res: Response) => {
  if (req.user?.role !== 'STUDENT' || !req.user.studentId) {
    return res.json({ notifications: [], unreadCount: 0 });
  }

  const studentId = req.user.studentId;
  const notifications = db.prepare(`
    SELECT * FROM notifications WHERE student_id = ? ORDER BY id DESC LIMIT 50
  `).all(studentId);

  const unreadCount = (db.prepare(`
    SELECT count(*) as cnt FROM notifications WHERE student_id = ? AND is_read = 0
  `).get(studentId) as any).cnt;

  res.json({ notifications, unreadCount });
});

// Mark Single Notification as Read
router.put('/:id/read', authenticate, (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id as string);
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE id = ? AND student_id = ?`).run(id, req.user?.studentId);
  res.json({ message: 'Marked as read.' });
});

// Mark All Notifications as Read
router.put('/read-all', authenticate, (req: AuthRequest, res: Response) => {
  db.prepare(`UPDATE notifications SET is_read = 1 WHERE student_id = ?`).run(req.user?.studentId);
  res.json({ message: 'All notifications marked as read.' });
});

export default router;
