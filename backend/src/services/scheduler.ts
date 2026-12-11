import { getISTNow, isAfterTimeWindow, toMinutes } from '../utils/istTime.js';
import { closeAttendanceWindowAndNotify, getAttendanceConfig } from './attendanceService.js';
import { calculateAndApplyLateFees, runMonthlyRentReminders } from './rentAutomationService.js';

let schedulerTimer: NodeJS.Timeout | null = null;

export async function runScheduledJobsTick() {
  try {
    const ist = getISTNow();
    const config = getAttendanceConfig();

    // 1. 1st of month rent reminders (after 08:00 IST)
    if (ist.dayOfMonth === 1 && toMinutes(ist.timeStr) >= toMinutes('08:00')) {
      await runMonthlyRentReminders();
    }

    // 2. Daily late fees calculation starting from (rent_due_day + 1)th (after 00:10 IST)
    if (ist.dayOfMonth > Number(config.rent_due_day || 5) && toMinutes(ist.timeStr) >= toMinutes('00:10')) {
      await calculateAndApplyLateFees({ notifyGuardians: true });
    }

    // 3. Nightly absent check & guardian SMS after attendance window closes
    if (isAfterTimeWindow(ist.timeStr, config.window_end_ist)) {
      await closeAttendanceWindowAndNotify();
    }
  } catch (err) {
    console.error('Scheduler tick error:', err);
  }
}

export function startAutomationScheduler() {
  if (schedulerTimer) return;
  // Run once shortly after startup and then every 60 seconds in Asia/Kolkata time
  setTimeout(() => {
    void runScheduledJobsTick();
  }, 5000);
  schedulerTimer = setInterval(() => {
    void runScheduledJobsTick();
  }, 60 * 1000);
  console.log('Asia/Kolkata (IST) attendance & rent automation scheduler started.');
}
