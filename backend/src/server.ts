import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';
import { seedDatabase } from './seed.js';

import authRoutes from './routes/auth.routes.js';
import studentRoutes from './routes/student.routes.js';
import roomRoutes from './routes/room.routes.js';
import feeRoutes from './routes/fee.routes.js';
import expenseRoutes from './routes/expense.routes.js';
import employeeRoutes from './routes/employee.routes.js';
import noticeRoutes from './routes/notice.routes.js';
import pollRoutes from './routes/poll.routes.js';
import complaintRoutes from './routes/complaint.routes.js';
import notificationRoutes from './routes/notification.routes.js';
import reportRoutes from './routes/report.routes.js';
import settingRoutes from './routes/setting.routes.js';
import aiExpenseRoutes from './routes/aiExpense.routes.js';
import mapsRoutes from './routes/maps.routes.js';
import attendanceRoutes from './routes/attendance.routes.js';
import guardianRoutes from './routes/guardian.routes.js';
import { startAutomationScheduler } from './services/scheduler.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({
  origin: true,
  credentials: true
}));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve uploaded files (logos, etc.) - persistent across restarts
const uploadsPath = path.join(process.cwd(), 'uploads');
if (!fs.existsSync(uploadsPath)) fs.mkdirSync(uploadsPath, { recursive: true });
app.use('/uploads', express.static(uploadsPath));

// Serve frontend public assets in dev (logo fallback)
let frontendPublicPath = path.join(process.cwd(), '../frontend/public');
if (!fs.existsSync(frontendPublicPath)) {
  frontendPublicPath = path.join(process.cwd(), 'frontend/public');
}
if (fs.existsSync(frontendPublicPath)) {
  app.use(express.static(frontendPublicPath));
}

// Healthcheck
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', service: 'Dev Niwas Hostel Management API', timestamp: new Date() });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/rooms', roomRoutes);
app.use('/api/fees', feeRoutes);
app.use('/api/expenses', expenseRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/notices', noticeRoutes);
app.use('/api/polls', pollRoutes);
app.use('/api/complaints', complaintRoutes);
app.use('/api/notifications', notificationRoutes);
app.use('/api/reports', reportRoutes);
app.use('/api/settings', settingRoutes);
app.use('/api/ai-expense', aiExpenseRoutes);
app.use('/api/maps', mapsRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/guardian', guardianRoutes);

// Serve Frontend Dist in production
let frontendDistPath = path.join(process.cwd(), '../frontend/dist');
if (!fs.existsSync(frontendDistPath)) {
  frontendDistPath = path.join(process.cwd(), 'frontend/dist');
}
if (fs.existsSync(frontendDistPath)) {
  app.use(express.static(frontendDistPath));
  app.use((req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(frontendDistPath, 'index.html'));
  });
} else {
  app.get('/', (_req, res) => {
    res.json({ status: 'ok', service: 'Dev Niwas Hostel Management API' });
  });
}

// Global Error Handler
// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  console.error('Unhandled API Error:', err);
  res.status(err.status || 500).json({ error: err.message || 'Internal Server Error' });
});

// Seed & Start Server
async function start() {
  try {
    await seedDatabase();
    startAutomationScheduler();
    app.listen(PORT, () => {
      console.log(`====================================================`);
      console.log(` DEV NIWAS HOSTEL MANAGEMENT APPLICATION READY`);
      console.log(` Access Application: http://localhost:${PORT}`);
      console.log(` API Endpoint: http://localhost:${PORT}/api/health`);
      console.log(`====================================================`);
    });
  } catch (err) {
    console.error('Failed to start backend server:', err);
    process.exit(1);
  }
}

start();
