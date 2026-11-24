import bcrypt from 'bcryptjs';
import db, { initDatabase } from './db.js';

export async function seedDatabase() {
  initDatabase();

  console.log('Seeding database...');

  // 1. Seed Admin User
  const adminPasswordHash = await bcrypt.hash('Arpit@1998', 10);
  const existingAdmin = db.prepare(`SELECT * FROM users WHERE username = ?`).get('admin');
  if (!existingAdmin) {
    db.prepare(`
      INSERT INTO users (username, password_hash, role)
      VALUES (?, ?, 'ADMIN')
    `).run('admin', adminPasswordHash);
    console.log('Admin user seeded: admin / Arpit@1998');
  }

  // 2. Seed Default Settings (INSERT OR IGNORE preserves admin-uploaded logo)
  const settingsDefaults: [string, string][] = [
    ['hostel_name', 'Dev Niwas Boys Hostel - By The Bharadwaj'],
    ['address', 'Near Ribosome Institute, Mangal Nagar, Bhawarkua, Indore, Madhya Pradesh'],
    ['mobile', '9039020917'],
    ['email', 'contact@devniwashostel.com'],
    ['default_rent', '8000'],
    ['user_common_password', 'User@123'],
    ['logo_url', '/dev_niwas_logo.png'],
  ];

  for (const [key, value] of settingsDefaults) {
    db.prepare(`INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)`).run(key, value);
  }

  // 3. Seed Campuses, Floors, Rooms, Beds
  const existingCampus = db.prepare(`SELECT count(*) as cnt FROM campuses`).get() as { cnt: number };
  if (existingCampus.cnt === 0) {
    const campusStmt = db.prepare(`INSERT INTO campuses (name, code) VALUES (?, ?)`);
    const campus1Result = campusStmt.run('Campus 1', 'C1');
    const campus2Result = campusStmt.run('Campus 2', 'C2');
    const campus1Id = campus1Result.lastInsertRowid as number;
    const campus2Id = campus2Result.lastInsertRowid as number;

    const floorNames = [
      { name: 'Ground', level: 0 },
      { name: '1st Floor', level: 1 },
      { name: '2nd Floor', level: 2 },
      { name: '3rd Floor', level: 3 }
    ];

    const floorStmt = db.prepare(`INSERT INTO floors (campus_id, name, floor_level) VALUES (?, ?, ?)`);
    const roomStmt = db.prepare(`
      INSERT INTO rooms (campus_id, floor_id, room_number, room_type, capacity, rent_amount, status)
      VALUES (?, ?, ?, ?, ?, ?, 'EMPTY')
    `);
    const bedStmt = db.prepare(`INSERT INTO beds (room_id, bed_number, is_occupied) VALUES (?, ?, 0)`);

    const setupCampusRooms = (campusId: number) => {
      floorNames.forEach((fl) => {
        const flResult = floorStmt.run(campusId, fl.name, fl.level);
        const floorId = flResult.lastInsertRowid as number;

        let roomPrefix = 'G';
        if (fl.level === 1) roomPrefix = '10';
        if (fl.level === 2) roomPrefix = '20';
        if (fl.level === 3) roomPrefix = '30';

        // 7 Rooms per floor: 1 to 7 (e.g. 301, 302, 303, 304, 305, 306, 307)
        const roomConfigs = [
          { num: `${roomPrefix}1`, cap: 2, rent: 8000, type: '2-Seater' },
          { num: `${roomPrefix}2`, cap: 2, rent: 8000, type: '2-Seater' },
          { num: `${roomPrefix}3`, cap: 2, rent: 8000, type: '2-Seater' },
          { num: `${roomPrefix}4`, cap: 2, rent: 8000, type: '2-Seater' },
          { num: `${roomPrefix}5`, cap: 2, rent: 8000, type: '2-Seater' },
          { num: `${roomPrefix}6`, cap: 3, rent: 7500, type: '3-Seater' },
          { num: `${roomPrefix}7`, cap: 3, rent: 7500, type: '3-Seater' }
        ];

        for (const cfg of roomConfigs) {
          const roomRes = roomStmt.run(campusId, floorId, cfg.num, cfg.type, cfg.cap, cfg.rent);
          const roomId = roomRes.lastInsertRowid as number;
          for (let b = 1; b <= cfg.cap; b++) {
            bedStmt.run(roomId, `${cfg.num}-Bed ${b}`);
          }
        }
      });
    };

    setupCampusRooms(campus1Id);
    setupCampusRooms(campus2Id);
    console.log('Campuses, Floors, Rooms, and Beds seeded successfully.');
  }

  // 5. Seed Initial Notices
  const existingNotices = db.prepare(`SELECT count(*) as cnt FROM notices`).get() as { cnt: number };
  if (existingNotices.cnt === 0) {
    db.prepare(`
      INSERT INTO notices (title, description, priority, date, is_published)
      VALUES 
      ('Welcome to Dev Niwas Digital Management', 'The new digital management system is now active. Students can login using their personal code assigned at admission.', 'Important', date('now'), 1),
      ('Hostel Gate Timing', 'All residents must return before 10 PM. Late entry requires prior permission from warden.', 'Urgent', date('now'), 1)
    `).run();
    console.log('Notices seeded.');
  }

  // 6. Seed Initial Poll
  const existingPolls = db.prepare(`SELECT count(*) as cnt FROM polls`).get() as { cnt: number };
  if (existingPolls.cnt === 0) {
    const pollRes = db.prepare(`
      INSERT INTO polls (question, is_published) VALUES ('Should Sunday Dinner timings be extended till 10:30 PM?', 1)
    `).run();
    const pollId = pollRes.lastInsertRowid as number;
    db.prepare(`INSERT INTO poll_options (poll_id, option_text) VALUES (?, ?)`).run(pollId, 'Yes, extend to 10:30 PM');
    db.prepare(`INSERT INTO poll_options (poll_id, option_text) VALUES (?, ?)`).run(pollId, 'No, keep 9:30 PM');
    db.prepare(`INSERT INTO poll_options (poll_id, option_text) VALUES (?, ?)`).run(pollId, 'No preference');
    console.log('Initial poll seeded.');
  }

  console.log('Database seeding finished completely!');
}

// Run if called directly
if (process.argv[1] && process.argv[1].endsWith('seed.ts')) {
  seedDatabase().then(() => process.exit(0)).catch(err => {
    console.error('Seeding error:', err);
    process.exit(1);
  });
}
