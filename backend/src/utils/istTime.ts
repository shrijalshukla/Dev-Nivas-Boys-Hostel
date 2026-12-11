/**
 * Indian Standard Time (Asia/Kolkata) & Geofence Utilities
 */

export interface ISTDateTimeInfo {
  dateStr: string;     // YYYY-MM-DD
  monthYear: string;   // YYYY-MM
  timeStr: string;     // HH:MM (24-hour)
  dayOfMonth: number;  // 1..31
  iso: string;
}

export function getISTNow(referenceDate?: Date | string): ISTDateTimeInfo {
  const dateObj = referenceDate
    ? typeof referenceDate === 'string'
      ? new Date(referenceDate)
      : referenceDate
    : new Date();

  const fmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = fmt.formatToParts(dateObj);
  const get = (type: string) => parts.find((p) => p.type === type)?.value || '00';

  const year = get('year');
  const month = get('month');
  const day = get('day');
  let hour = get('hour');
  if (hour === '24') hour = '00';
  const minute = get('minute');

  const dateStr = `${year}-${month}-${day}`;
  return {
    dateStr,
    monthYear: `${year}-${month}`,
    timeStr: `${hour}:${minute}`,
    dayOfMonth: parseInt(day, 10),
    iso: dateObj.toISOString(),
  };
}

export function toMinutes(hhmm: string): number {
  const [h, m] = (hhmm || '00:00').split(':').map((n) => parseInt(n, 10) || 0);
  return h * 60 + m;
}

/**
 * Checks whether currentHHMM lies inside [startHHMM, endHHMM], supporting overnight windows.
 */
export function isWithinTimeWindow(currentHHMM: string, startHHMM: string, endHHMM: string): boolean {
  const cur = toMinutes(currentHHMM);
  const start = toMinutes(startHHMM);
  const end = toMinutes(endHHMM);

  if (start <= end) {
    return cur >= start && cur <= end;
  }
  // Overnight window (e.g. 21:30 to 00:30)
  return cur >= start || cur <= end;
}

export function isAfterTimeWindow(currentHHMM: string, endHHMM: string): boolean {
  return toMinutes(currentHHMM) > toMinutes(endHHMM);
}

/**
 * Calculates distance in metres between two GPS coordinates using Haversine formula.
 */
export function haversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Earth radius in metres
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 100) / 100;
}
