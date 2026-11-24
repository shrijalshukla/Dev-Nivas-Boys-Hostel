import { Router, Response } from 'express';
import db from '../db.js';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth.middleware.js';

const router = Router();

// Get Notices List
router.get('/', authenticate, (req: AuthRequest, res: Response) => {
  if (req.user?.role === 'STUDENT') {
    const notices = db.prepare(`
      SELECT * FROM notices WHERE is_published = 1 ORDER BY date DESC, id DESC
    `).all();
    return res.json({ notices });
  } else {
    const notices = db.prepare(`SELECT * FROM notices ORDER BY date DESC, id DESC`).all();
    return res.json({ notices });
  }
});

// Create Notice (Admin Only)
router.post('/', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const { title, description, priority, date, isPublished } = req.body;

  if (!title || !description) {
    return res.status(400).json({ error: 'Title and description are required.' });
  }

  const nDate = date || new Date().toISOString().split('T')[0];
  const pub = isPublished !== undefined ? (isPublished ? 1 : 0) : 1;

  const resNotice = db.prepare(`
    INSERT INTO notices (title, description, priority, date, is_published)
    VALUES (?, ?, ?, ?, ?)
  `).run(title, description, priority || 'Normal', nDate, pub);

  // Send Notification to all active students if published
  if (pub === 1) {
    const activeStudents = db.prepare(`SELECT id FROM students WHERE status = 'ACTIVE'`).all() as any[];
    const notifStmt = db.prepare(`
      INSERT INTO notifications (student_id, title, message, type)
      VALUES (?, 'New Hostel Notice', ?, 'NOTICE')
    `);
    for (const st of activeStudents) {
      notifStmt.run(st.id, title);
    }
  }

  res.status(201).json({ message: 'Notice created successfully.', noticeId: resNotice.lastInsertRowid });
});

// Edit Notice (Admin Only)
router.put('/:id', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id as string);
  const { title, description, priority, date, isPublished } = req.body;

  const pub = isPublished !== undefined ? (isPublished ? 1 : 0) : 1;

  db.prepare(`
    UPDATE notices
    SET title = ?, description = ?, priority = ?, date = ?, is_published = ?
    WHERE id = ?
  `).run(title, description, priority || 'Normal', date, pub, id);

  res.json({ message: 'Notice updated successfully.' });
});

// Delete Notice (Admin Only)
router.delete('/:id', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id as string);
  db.prepare(`DELETE FROM notices WHERE id = ?`).run(id);
  res.json({ message: 'Notice deleted successfully.' });
});

export default router;
