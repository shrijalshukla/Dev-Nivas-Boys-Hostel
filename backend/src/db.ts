import Database from 'better-sqlite3';
import path from 'path';
import fs from 'fs';

const dataDir = path.join(process.cwd(), 'data');
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}

const dbPath = process.env.HOSTEL_DB_PATH || path.join(dataDir, 'hostel.db');
const db = new Database(dbPath);

// Enable foreign keys and WAL mode for reliability and performance
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

export function initDatabase() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      username TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT CHECK(role IN ('ADMIN', 'STUDENT')) NOT NULL,
      student_id INTEGER,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS students (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      photo_url TEXT,
      name TEXT NOT NULL,
      father_name TEXT NOT NULL,
      student_mobile TEXT NOT NULL,
      father_mobile TEXT NOT NULL,
      dob TEXT NOT NULL,
      entry_date TEXT NOT NULL,
      status TEXT CHECK(status IN ('ACTIVE', 'INACTIVE')) DEFAULT 'ACTIVE',
      email TEXT,
      aadhaar TEXT,
      monthly_rent REAL NOT NULL,
      security_deposit REAL DEFAULT 0,
      initial_payment REAL DEFAULT 0,
      personal_code TEXT UNIQUE NOT NULL,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS campuses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      code TEXT NOT NULL UNIQUE
    );

    CREATE TABLE IF NOT EXISTS floors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campus_id INTEGER NOT NULL,
      name TEXT NOT NULL,
      floor_level INTEGER NOT NULL,
      FOREIGN KEY (campus_id) REFERENCES campuses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rooms (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      campus_id INTEGER NOT NULL,
      floor_id INTEGER NOT NULL,
      room_number TEXT NOT NULL,
      room_type TEXT NOT NULL,
      capacity INTEGER NOT NULL,
      rent_amount REAL NOT NULL,
      status TEXT CHECK(status IN ('EMPTY', 'PARTIALLY OCCUPIED', 'FULL')) DEFAULT 'EMPTY',
      FOREIGN KEY (campus_id) REFERENCES campuses(id) ON DELETE CASCADE,
      FOREIGN KEY (floor_id) REFERENCES floors(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS beds (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      room_id INTEGER NOT NULL,
      bed_number TEXT NOT NULL,
      is_occupied INTEGER DEFAULT 0,
      occupied_by_student_id INTEGER,
      FOREIGN KEY (room_id) REFERENCES rooms(id) ON DELETE CASCADE,
      FOREIGN KEY (occupied_by_student_id) REFERENCES students(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS room_allocations (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      campus_id INTEGER NOT NULL,
      floor_id INTEGER NOT NULL,
      room_id INTEGER NOT NULL,
      bed_id INTEGER NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT,
      is_current INTEGER DEFAULT 1,
      reason TEXT,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (campus_id) REFERENCES campuses(id),
      FOREIGN KEY (floor_id) REFERENCES floors(id),
      FOREIGN KEY (room_id) REFERENCES rooms(id),
      FOREIGN KEY (bed_id) REFERENCES beds(id)
    );

    CREATE TABLE IF NOT EXISTS room_histories (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      campus_name TEXT NOT NULL,
      floor_name TEXT NOT NULL,
      room_number TEXT NOT NULL,
      bed_number TEXT NOT NULL,
      start_date TEXT NOT NULL,
      end_date TEXT,
      reason TEXT,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS rent_charges (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      month_year TEXT NOT NULL,
      rent_charged REAL NOT NULL,
      paid_amount REAL DEFAULT 0,
      pending_amount REAL NOT NULL,
      status TEXT CHECK(status IN ('PAID', 'PARTIAL', 'PENDING', 'OVERDUE')) DEFAULT 'PENDING',
      due_date TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS payments (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      rent_charge_id INTEGER,
      receipt_number TEXT UNIQUE NOT NULL,
      month_year TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_date TEXT NOT NULL,
      payment_mode TEXT CHECK(payment_mode IN ('Cash', 'UPI', 'Bank Transfer', 'Other')) NOT NULL,
      reference_number TEXT,
      remarks TEXT,
      created_by TEXT DEFAULT 'ADMIN',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (rent_charge_id) REFERENCES rent_charges(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS receipts (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      receipt_number TEXT UNIQUE NOT NULL,
      student_id INTEGER NOT NULL,
      payment_id INTEGER,
      deposit_id INTEGER,
      receipt_type TEXT CHECK(receipt_type IN ('RENT', 'SECURITY_DEPOSIT')) NOT NULL,
      amount REAL NOT NULL,
      date TEXT NOT NULL,
      payment_mode TEXT NOT NULL,
      transaction_id TEXT,
      details_json TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
      FOREIGN KEY (payment_id) REFERENCES payments(id) ON DELETE SET NULL,
      FOREIGN KEY (deposit_id) REFERENCES security_deposits(id) ON DELETE SET NULL
    );

    CREATE TABLE IF NOT EXISTS security_deposits (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      deposit_amount REAL NOT NULL,
      paid_amount REAL DEFAULT 0,
      pending_amount REAL NOT NULL,
      payment_date TEXT,
      payment_mode TEXT,
      reference_number TEXT,
      receipt_number TEXT UNIQUE,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS fines (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      reason TEXT NOT NULL,
      fine_type TEXT DEFAULT 'General',
      amount REAL NOT NULL,
      date TEXT NOT NULL,
      due_date TEXT NOT NULL,
      status TEXT CHECK(status IN ('UNPAID', 'PAID', 'WAIVED')) DEFAULT 'UNPAID',
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS expenses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      date TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      amount REAL NOT NULL,
      payment_mode TEXT NOT NULL,
      vendor TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS employees (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      mobile TEXT NOT NULL,
      role TEXT NOT NULL,
      salary REAL NOT NULL,
      joining_date TEXT NOT NULL,
      status TEXT CHECK(status IN ('ACTIVE', 'INACTIVE')) DEFAULT 'ACTIVE',
      address TEXT,
      notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS notices (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      description TEXT NOT NULL,
      priority TEXT CHECK(priority IN ('Normal', 'Important', 'Urgent')) DEFAULT 'Normal',
      date TEXT NOT NULL,
      is_published INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      is_read INTEGER DEFAULT 0,
      type TEXT DEFAULT 'INFO',
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS polls (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      question TEXT NOT NULL,
      is_published INTEGER DEFAULT 1,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS poll_options (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      poll_id INTEGER NOT NULL,
      option_text TEXT NOT NULL,
      FOREIGN KEY (poll_id) REFERENCES polls(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS poll_votes (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      poll_id INTEGER NOT NULL,
      option_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(poll_id, student_id),
      FOREIGN KEY (poll_id) REFERENCES polls(id) ON DELETE CASCADE,
      FOREIGN KEY (option_id) REFERENCES poll_options(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS complaints (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      category TEXT NOT NULL,
      subject TEXT NOT NULL,
      description TEXT NOT NULL,
      status TEXT CHECK(status IN ('SUBMITTED', 'IN REVIEW', 'IN PROGRESS', 'RESOLVED', 'REJECTED')) DEFAULT 'SUBMITTED',
      admin_note TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS complaint_replies (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      complaint_id INTEGER NOT NULL,
      sender_role TEXT CHECK(sender_role IN ('ADMIN', 'STUDENT')) NOT NULL,
      message TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (complaint_id) REFERENCES complaints(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      action TEXT NOT NULL,
      performed_by TEXT NOT NULL,
      details TEXT,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS market_price_analyses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      expense_id INTEGER,
      item_name TEXT NOT NULL,
      category TEXT NOT NULL,
      quantity REAL DEFAULT 1,
      unit TEXT DEFAULT 'unit',
      purchase_unit_price REAL NOT NULL,
      total_amount REAL NOT NULL,
      estimated_market_unit_price REAL,
      estimated_market_total REAL,
      price_difference REAL,
      status TEXT CHECK(status IN ('REASONABLE', 'EXPENSIVE', 'CHEAPER', 'ESTIMATE_UNAVAILABLE')) NOT NULL,
      suggested_buying_price REAL,
      source_name TEXT NOT NULL,
      is_estimate INTEGER DEFAULT 1,
      last_checked_at TEXT NOT NULL,
      analysis_notes TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (expense_id) REFERENCES expenses(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS shop_searches (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      query_text TEXT NOT NULL,
      item_name TEXT NOT NULL,
      results_json TEXT NOT NULL,
      source TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS attendance_settings (
      id INTEGER PRIMARY KEY CHECK(id = 1),
      hostel_latitude REAL NOT NULL DEFAULT 22.6915,
      hostel_longitude REAL NOT NULL DEFAULT 75.8676,
      geofence_radius_m INTEGER NOT NULL DEFAULT 100,
      window_start_ist TEXT NOT NULL DEFAULT '21:30',
      window_end_ist TEXT NOT NULL DEFAULT '22:30',
      auto_absent_sms_enabled INTEGER NOT NULL DEFAULT 1,
      rent_due_day INTEGER NOT NULL DEFAULT 5,
      late_fee_per_day REAL NOT NULL DEFAULT 100,
      late_fee_enabled INTEGER NOT NULL DEFAULT 1,
      sms_test_mode INTEGER NOT NULL DEFAULT 1,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP
    );

    CREATE TABLE IF NOT EXISTS attendance_records (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER NOT NULL,
      attendance_date TEXT NOT NULL,
      status TEXT CHECK(status IN ('PRESENT', 'ABSENT', 'UNVERIFIED')) NOT NULL,
      verification_status TEXT CHECK(verification_status IN (
        'VERIFIED_GPS', 'OUTSIDE_GEOFENCE', 'LOCATION_DENIED', 'UNAVAILABLE',
        'SUSPICIOUS_GPS', 'MANUAL_ADMIN', 'AUTO_CLOSED_ABSENT'
      )) NOT NULL,
      submitted_at TEXT,
      latitude REAL,
      longitude REAL,
      accuracy_m REAL,
      distance_m REAL,
      is_suspicious INTEGER DEFAULT 0,
      suspicious_reason TEXT,
      manual_override_reason TEXT,
      marked_by TEXT DEFAULT 'STUDENT',
      campus_id INTEGER,
      room_number TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      updated_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(student_id, attendance_date),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS attendance_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      attendance_id INTEGER,
      student_id INTEGER NOT NULL,
      attendance_date TEXT NOT NULL,
      old_status TEXT,
      new_status TEXT NOT NULL,
      reason TEXT NOT NULL,
      changed_by TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS notification_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      student_id INTEGER,
      recipient_mobile TEXT NOT NULL,
      recipient_name TEXT,
      notification_type TEXT CHECK(notification_type IN (
        'ABSENT_ALERT', 'RENT_REMINDER_1ST', 'LATE_FEE_REMINDER', 'MANUAL_TEST'
      )) NOT NULL,
      event_date TEXT NOT NULL,
      month_year TEXT,
      message TEXT NOT NULL,
      provider TEXT NOT NULL,
      test_mode INTEGER DEFAULT 1,
      delivery_status TEXT CHECK(delivery_status IN (
        'TEST_SIMULATED', 'SENT', 'FAILED', 'SKIPPED_NO_CONSENT',
        'SKIPPED_UNVERIFIED', 'SKIPPED_NO_GATEWAY'
      )) NOT NULL,
      provider_response TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(student_id, notification_type, event_date),
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS late_fee_entries (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rent_charge_id INTEGER NOT NULL,
      student_id INTEGER NOT NULL,
      month_year TEXT NOT NULL,
      charge_date TEXT NOT NULL,
      amount REAL NOT NULL,
      is_waived INTEGER DEFAULT 0,
      waive_reason TEXT,
      waived_by TEXT,
      waived_at DATETIME,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(rent_charge_id, charge_date),
      FOREIGN KEY (rent_charge_id) REFERENCES rent_charges(id) ON DELETE CASCADE,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS late_fee_audit_logs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      rent_charge_id INTEGER,
      student_id INTEGER NOT NULL,
      month_year TEXT NOT NULL,
      action TEXT NOT NULL,
      amount REAL DEFAULT 0,
      reason TEXT NOT NULL,
      performed_by TEXT NOT NULL,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
    );

    CREATE TABLE IF NOT EXISTS scheduler_job_runs (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      job_name TEXT NOT NULL,
      run_date_ist TEXT NOT NULL,
      status TEXT NOT NULL,
      summary_json TEXT,
      created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
      UNIQUE(job_name, run_date_ist)
    );
  `);

  // Safe non-destructive migrations for existing tables
  ensureColumn('students', 'guardian_verified', 'INTEGER DEFAULT 0');
  ensureColumn('students', 'guardian_consent', 'INTEGER DEFAULT 0');
  ensureColumn('students', 'guardian_consent_date', 'TEXT');
  ensureColumn('students', 'guardian_relation', "TEXT DEFAULT 'Father'");

  ensureColumn('expenses', 'campus_id', 'INTEGER REFERENCES campuses(id) ON DELETE SET NULL');
  ensureColumn('expenses', 'expense_type', "TEXT DEFAULT 'OPERATING'");
  ensureColumn('expenses', 'item_name', 'TEXT');
  ensureColumn('expenses', 'quantity', 'REAL');
  ensureColumn('expenses', 'unit', 'TEXT');
  ensureColumn('expenses', 'unit_price', 'REAL');

  ensureColumn('rent_charges', 'late_fee_amount', 'REAL DEFAULT 0');
  ensureColumn('rent_charges', 'late_fee_waived', 'REAL DEFAULT 0');
  ensureColumn('rent_charges', 'last_late_fee_date', 'TEXT');
  ensureColumn('rent_charges', 'late_fee_days', 'INTEGER DEFAULT 0');

  // Ensure default single-row attendance & fee configuration exists
  const lat = parseFloat(process.env.HOSTEL_LATITUDE || '22.6915');
  const lng = parseFloat(process.env.HOSTEL_LONGITUDE || '75.8676');
  const rad = parseInt(process.env.HOSTEL_GEOFENCE_RADIUS || '100', 10);
  db.prepare(`
    INSERT OR IGNORE INTO attendance_settings (
      id, hostel_latitude, hostel_longitude, geofence_radius_m,
      window_start_ist, window_end_ist, auto_absent_sms_enabled,
      rent_due_day, late_fee_per_day, late_fee_enabled, sms_test_mode
    ) VALUES (1, ?, ?, ?, '21:30', '22:30', 1, 5, 100, 1, 1)
  `).run(lat, lng, rad);

  console.log('Database initialized successfully.');
}

function ensureColumn(tableName: string, columnName: string, columnDef: string) {
  const columns = db.prepare(`PRAGMA table_info(${tableName})`).all() as Array<{ name: string }>;
  if (!columns.some((col) => col.name === columnName)) {
    db.exec(`ALTER TABLE ${tableName} ADD COLUMN ${columnName} ${columnDef}`);
  }
}

export default db;
