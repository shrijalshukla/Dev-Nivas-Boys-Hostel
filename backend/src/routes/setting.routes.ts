import { Router, Response, Request } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import db from '../db.js';
import { authenticate, requireAdmin, AuthRequest } from '../middleware/auth.middleware.js';

const router = Router();

// Configure multer for logo uploads
const uploadDir = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, uploadDir),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    cb(null, `hostel_logo${ext}`);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5MB max
  fileFilter: (_req, file, cb) => {
    const allowed = ['.png', '.jpg', '.jpeg', '.svg', '.webp'];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error('Only image files are allowed (PNG, JPG, SVG, WEBP)'));
    }
  }
});

// Get All Settings (public endpoint - needed by login page too)
router.get('/', (_req: Request, res: Response) => {
  const rows = db.prepare(`SELECT * FROM settings`).all() as any[];
  const settingsObj: Record<string, string> = {};
  for (const r of rows) {
    settingsObj[r.key] = r.value;
  }
  res.json({ settings: settingsObj });
});

// Update Settings (Admin Only)
router.put('/', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  const { hostel_name, address, mobile, email, default_rent, user_common_password, logo_url } = req.body;

  const updateStmt = db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)`);

  if (hostel_name !== undefined) updateStmt.run('hostel_name', hostel_name);
  if (address !== undefined) updateStmt.run('address', address);
  if (mobile !== undefined) updateStmt.run('mobile', mobile);
  if (email !== undefined) updateStmt.run('email', email);
  if (default_rent !== undefined) updateStmt.run('default_rent', String(default_rent));
  if (user_common_password !== undefined) updateStmt.run('user_common_password', user_common_password);
  if (logo_url !== undefined) updateStmt.run('logo_url', logo_url);

  res.json({ message: 'Settings updated successfully.' });
});

// Upload Logo (Admin Only)
router.post('/upload-logo', authenticate, requireAdmin, (req: AuthRequest, res: Response) => {
  upload.single('logo')(req as any, res as any, (err: any) => {
    if (err) {
      return res.status(400).json({ error: err.message || 'File upload failed.' });
    }

    const file = (req as any).file;
    if (!file) {
      return res.status(400).json({ error: 'No file uploaded.' });
    }

    const ext = path.extname(file.originalname).toLowerCase() || '.png';
    const logoUrl = `/uploads/hostel_logo${ext}`;

    // Persist logo URL in settings
    db.prepare(`INSERT OR REPLACE INTO settings (key, value) VALUES ('logo_url', ?)`).run(logoUrl);

    return res.json({
      message: 'Logo uploaded successfully.',
      logo_url: logoUrl
    });
  });
});

export default router;
