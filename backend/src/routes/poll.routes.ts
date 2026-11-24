import { Router, Response } from 'express';
import db from '../db.js';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth.middleware.js';

const router = Router();

// Get Active Polls with Options & Statistics
router.get('/', authenticate, (req: AuthRequest, res: Response) => {
  const isStudent = req.user?.role === 'STUDENT';
  const studentId = req.user?.studentId;

  const polls = db.prepare(`
    SELECT * FROM polls WHERE is_published = 1 ORDER BY id DESC
  `).all() as any[];

  const detailedPolls = polls.map(poll => {
    const options = db.prepare(`SELECT * FROM poll_options WHERE poll_id = ?`).all(poll.id) as any[];

    const totalVotes = (db.prepare(`
      SELECT count(*) as cnt FROM poll_votes WHERE poll_id = ?
    `).get(poll.id) as any).cnt;

    const optionsWithCounts = options.map(opt => {
      const optVotes = (db.prepare(`
        SELECT count(*) as cnt FROM poll_votes WHERE poll_id = ? AND option_id = ?
      `).get(poll.id, opt.id) as any).cnt;

      const percentage = totalVotes > 0 ? Math.round((optVotes / totalVotes) * 100) : 0;

      return {
        ...opt,
        votes: optVotes,
        percentage
      };
    });

    let hasVoted = false;
    let userVotedOptionId = null;

    if (isStudent && studentId) {
      const userVote = db.prepare(`
        SELECT option_id FROM poll_votes WHERE poll_id = ? AND student_id = ?
      `).get(poll.id, studentId) as any;

      if (userVote) {
        hasVoted = true;
        userVotedOptionId = userVote.option_id;
      }
    }

    return {
      ...poll,
      totalVotes,
      options: optionsWithCounts,
      hasVoted,
      userVotedOptionId
    };
  });

  res.json({ polls: detailedPolls });
});

// Create Poll (Admin Only)
router.post('/', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const { question, options } = req.body;

  if (!question || !options || !Array.isArray(options) || options.length < 2) {
    return res.status(400).json({ error: 'Question and at least 2 options are required.' });
  }

  const pollRes = db.prepare(`INSERT INTO polls (question, is_published) VALUES (?, 1)`).run(question);
  const pollId = pollRes.lastInsertRowid as number;

  const optStmt = db.prepare(`INSERT INTO poll_options (poll_id, option_text) VALUES (?, ?)`);
  for (const optText of options) {
    if (optText && optText.trim()) {
      optStmt.run(pollId, optText.trim());
    }
  }

  // Send Notification to all active students
  const activeStudents = db.prepare(`SELECT id FROM students WHERE status = 'ACTIVE'`).all() as any[];
  const notifStmt = db.prepare(`
    INSERT INTO notifications (student_id, title, message, type)
    VALUES (?, 'New Hostel Poll', ?, 'POLL')
  `);
  for (const st of activeStudents) {
    notifStmt.run(st.id, `New poll added: "${question}"`);
  }

  res.status(201).json({ message: 'Poll created successfully.', pollId });
});

// Vote on Poll (Student Only)
router.post('/:pollId/vote', authenticate, (req: AuthRequest, res: Response) => {
  if (req.user?.role !== 'STUDENT' || !req.user.studentId) {
    return res.status(403).json({ error: 'Only logged-in students can vote.' });
  }

  const pollId = parseInt(req.params.pollId as string);
  const { optionId } = req.body;
  const studentId = req.user.studentId;

  if (!optionId) {
    return res.status(400).json({ error: 'Selected option ID is required.' });
  }

  const existingVote = db.prepare(`
    SELECT * FROM poll_votes WHERE poll_id = ? AND student_id = ?
  `).get(pollId, studentId);

  if (existingVote) {
    return res.status(400).json({ error: 'You have already voted on this poll.' });
  }

  db.prepare(`
    INSERT INTO poll_votes (poll_id, option_id, student_id)
    VALUES (?, ?, ?)
  `).run(pollId, optionId, studentId);

  res.json({ message: 'Vote recorded successfully!' });
});

// Delete Poll (Admin Only)
router.delete('/:id', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const id = parseInt(req.params.id as string);
  db.prepare(`DELETE FROM polls WHERE id = ?`).run(id);
  res.json({ message: 'Poll deleted successfully.' });
});

export default router;
