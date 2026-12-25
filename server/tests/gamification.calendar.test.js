import {
  addDays, dayKey, daysBetween, isValidTimezone, localHour, startOfDay, weekKey,
} from '../gamification/calendar.js';

describe('gamification calendar', () => {
  const lateEvening = new Date('2026-12-24T20:30:00Z');

  it('uses the user\'s own timezone to decide what day it is', () => {
    expect(dayKey(lateEvening, 'UTC')).toBe('2026-12-24');
    expect(dayKey(lateEvening, 'Asia/Karachi')).toBe('2026-12-25'); // +5
    expect(dayKey(lateEvening, 'America/Los_Angeles')).toBe('2026-12-24');
    expect(localHour(lateEvening, 'Asia/Karachi')).toBe(1);
  });

  it('falls back to UTC for unknown zones', () => {
    expect(isValidTimezone('Mars/Olympus')).toBe(false);
    expect(isValidTimezone(undefined)).toBe(false);
    expect(dayKey(lateEvening, 'Mars/Olympus')).toBe('2026-12-24');
  });

  it('does day arithmetic across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(daysBetween('2026-12-30', '2027-01-02')).toBe(3);
    expect(daysBetween('2027-01-02', '2026-12-30')).toBe(-3);
  });

  it('starts weeks on Monday, including for Sundays', () => {
    expect(weekKey('2026-12-21')).toBe('2026-12-21'); // Monday
    expect(weekKey('2026-12-25')).toBe('2026-12-21');
    expect(weekKey('2026-12-27')).toBe('2026-12-21'); // Sunday
    expect(weekKey('2026-12-28')).toBe('2026-12-28');
  });

  it('finds local midnight, also on daylight-saving days', () => {
    expect(startOfDay('2026-12-25', 'Asia/Karachi').toISOString()).toBe('2026-12-24T19:00:00.000Z');
    // US clocks go forward on 2026-03-08 and back on 2026-11-01
    expect(startOfDay('2026-03-08', 'America/New_York').toISOString()).toBe('2026-03-08T05:00:00.000Z');
    expect(startOfDay('2026-03-09', 'America/New_York').toISOString()).toBe('2026-03-09T04:00:00.000Z');
    expect(startOfDay('2026-11-02', 'America/New_York').toISOString()).toBe('2026-11-02T05:00:00.000Z');
  });
});
