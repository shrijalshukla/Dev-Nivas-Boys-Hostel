import { Router, Response } from 'express';
import db from '../db.js';
import { authenticate, AuthRequest } from '../middleware/auth.middleware.js';

const router = Router();

// Get all rooms list
router.get('/', authenticate, (req: AuthRequest, res: Response) => {
  const rooms = db.prepare(`
    SELECT r.*, c.name as campus_name, fl.name as floor_name,
           (SELECT count(*) FROM beds WHERE room_id = r.id AND is_occupied = 1) as occupied_beds
    FROM rooms r
    JOIN campuses c ON r.campus_id = c.id
    JOIN floors fl ON r.floor_id = fl.id
    ORDER BY c.id, fl.floor_level, r.room_number
  `).all();
  res.json({ rooms });
});

// Get Full Campus & Room Hierarchy with Live Occupancy Details
router.get('/overview', authenticate, (req: AuthRequest, res: Response) => {
  const campuses = db.prepare(`SELECT * FROM campuses ORDER BY id`).all() as any[];

  const fullOverview = campuses.map(campus => {
    const floors = db.prepare(`SELECT * FROM floors WHERE campus_id = ? ORDER BY floor_level`).all(campus.id) as any[];

    const floorsWithRooms = floors.map(floor => {
      const rooms = db.prepare(`
        SELECT r.*,
               (SELECT count(*) FROM beds WHERE room_id = r.id AND is_occupied = 1) as occupied_beds
        FROM rooms r
        WHERE r.floor_id = ?
        ORDER BY r.id
      `).all(floor.id) as any[];

      const roomsWithBeds = rooms.map(room => {
        const beds = db.prepare(`
          SELECT b.*, 
                 s.id as student_id, s.name as student_name, s.student_mobile, s.photo_url
          FROM beds b
          LEFT JOIN students s ON b.occupied_by_student_id = s.id
          WHERE b.room_id = ?
          ORDER BY b.id
        `).all(room.id);

        return {
          ...room,
          available_beds: room.capacity - room.occupied_beds,
          beds
        };
      });

      return {
        ...floor,
        rooms: roomsWithBeds
      };
    });

    // Summary metrics per campus
    const totalBeds = (db.prepare(`
      SELECT count(*) as cnt FROM beds b JOIN rooms r ON b.room_id = r.id WHERE r.campus_id = ?
    `).get(campus.id) as any).cnt;

    const occupiedBeds = (db.prepare(`
      SELECT count(*) as cnt FROM beds b JOIN rooms r ON b.room_id = r.id WHERE r.campus_id = ? AND b.is_occupied = 1
    `).get(campus.id) as any).cnt;

    return {
      ...campus,
      totalBeds,
      occupiedBeds,
      availableBeds: totalBeds - occupiedBeds,
      floors: floorsWithRooms
    };
  });

  res.json({ campuses: fullOverview });
});

// Get Available Beds Dropdown List
router.get('/available-beds', authenticate, (req: AuthRequest, res: Response) => {
  const { campusId, floorId, roomId } = req.query;

  let query = `
    SELECT b.id as bed_id, b.bed_number, r.id as room_id, r.room_number, r.rent_amount,
           fl.id as floor_id, fl.name as floor_name, c.id as campus_id, c.name as campus_name
    FROM beds b
    JOIN rooms r ON b.room_id = r.id
    JOIN floors fl ON r.floor_id = fl.id
    JOIN campuses c ON r.campus_id = c.id
    WHERE b.is_occupied = 0
  `;

  const params: any[] = [];

  if (campusId) {
    query += ` AND c.id = ?`;
    params.push(campusId);
  }
  if (floorId) {
    query += ` AND fl.id = ?`;
    params.push(floorId);
  }
  if (roomId) {
    query += ` AND r.id = ?`;
    params.push(roomId);
  }

  query += ` ORDER BY c.id, fl.floor_level, r.room_number, b.id`;

  const availableBeds = db.prepare(query).all(...params);
  res.json({ availableBeds });
});

export default router;
