import { Router, Response } from 'express';
import db from '../db.js';
import { authenticate, requireAdmin, requireStudentOrAdmin, AuthRequest } from '../middleware/auth.middleware.js';

const router = Router();

// Get Complaints List
router.get('/', authenticate, (req: AuthRequest, res: Response) => {
  if (req.user?.role === 'STUDENT') {
    const complaints = db.prepare(`
      SELECT c.*, s.name as student_name
      FROM complaints c
      JOIN students s ON c.student_id = s.id
      WHERE c.student_id = ?
      ORDER BY c.updated_at DESC, c.id DESC
    `).all(req.user.studentId) as any[];

    const complaintsWithReplies = complaints.map(cmp => {
      const replies = db.prepare(`SELECT * FROM complaint_replies WHERE complaint_id = ? ORDER BY id ASC`).all(cmp.id);
      return { ...cmp, replies };
    });

    return res.json({ complaints: complaintsWithReplies });
  } else {
    const { status, category, search } = req.query;

    let query = `
      SELECT c.*, s.name as student_name, s.personal_code, r.room_number, ca.name as campus_name
      FROM complaints c
      JOIN students s ON c.student_id = s.id
      LEFT JOIN room_allocations ra ON s.id = ra.student_id AND ra.is_current = 1
      LEFT JOIN rooms r ON ra.room_id = r.id
      LEFT JOIN campuses ca ON ra.campus_id = ca.id
      WHERE 1=1
    `;
    const params: any[] = [];

    if (status) {
      query += ` AND c.status = ?`;
      params.push(status);
    }
    if (category) {
      query += ` AND c.category = ?`;
      params.push(category);
    }
    if (search) {
      query += ` AND (c.subject LIKE ? OR s.name LIKE ? OR c.description LIKE ?)`;
      params.push(`%${search}%`, `%${search}%`, `%${search}%`);
    }

    query += ` ORDER BY c.id DESC`;

    const complaints = db.prepare(query).all(...params) as any[];

    const complaintsWithReplies = complaints.map(cmp => {
      const replies = db.prepare(`SELECT * FROM complaint_replies WHERE complaint_id = ? ORDER BY id ASC`).all(cmp.id);
      return { ...cmp, replies };
    });

    return res.json({ complaints: complaintsWithReplies });
  }
});

// Submit Complaint (Student Only)
router.post('/', authenticate, (req: AuthRequest, res: Response) => {
  if (req.user?.role !== 'STUDENT' || !req.user.studentId) {
    return res.status(403).json({ error: 'Only logged-in students can submit complaints.' });
  }

  const { category, subject, description } = req.body;
  const studentId = req.user.studentId;

  if (!category || !subject || !description) {
    return res.status(400).json({ error: 'Category, subject, and description are required.' });
  }

  const cmpRes = db.prepare(`
    INSERT INTO complaints (student_id, category, subject, description, status)
    VALUES (?, ?, ?, ?, 'SUBMITTED')
  `).run(studentId, category, subject, description);

  res.status(201).json({
    message: 'Complaint submitted successfully. Our hostel management team will review it shortly.',
    complaintId: cmpRes.lastInsertRowid
  });
});

// Update Complaint Status & Add Reply (Admin or Student)
router.put('/:id', authenticate, (req: AuthRequest, res: Response) => {
  const complaintId = parseInt(req.params.id as string);
  const { status, replyMessage, adminNote } = req.body;

  const complaint = db.prepare(`SELECT * FROM complaints WHERE id = ?`).get(complaintId) as any;
  if (!complaint) {
    return res.status(404).json({ error: 'Complaint not found.' });
  }

  if (req.user?.role === 'ADMIN') {
    if (status) {
      db.prepare(`UPDATE complaints SET status = ?, admin_note = ?, updated_at = CURRENT_TIMESTAMP WHERE id = ?`)
        .run(status, adminNote || complaint.admin_note, complaintId);

      // Send Notification to student on status update
      db.prepare(`
        INSERT INTO notifications (student_id, title, message, type)
        VALUES (?, 'Complaint Status Updated', ?, 'COMPLAINT')
      `).run(complaint.student_id, `Your complaint regarding "${complaint.subject}" is now: ${status}`);
    }

    if (replyMessage) {
      db.prepare(`
        INSERT INTO complaint_replies (complaint_id, sender_role, message)
        VALUES (?, 'ADMIN', ?)
      `).run(complaintId, replyMessage);
    }

    return res.json({ message: 'Complaint updated successfully.' });
  } else {
    // Student can add a reply to an ongoing complaint
    if (complaint.student_id !== req.user?.studentId) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    if (replyMessage) {
      db.prepare(`
        INSERT INTO complaint_replies (complaint_id, sender_role, message)
        VALUES (?, 'STUDENT', ?)
      `).run(complaintId, replyMessage);

      db.prepare(`UPDATE complaints SET updated_at = CURRENT_TIMESTAMP WHERE id = ?`).run(complaintId);
    }

    return res.json({ message: 'Reply submitted.' });
  }
});

export default router;
