import { canRepairStreak, extendStreak, repairStreak, settleStreak } from '../gamification/streak.js';

const user = (overrides = {}) => ({
  dayStreak: 0, longestStreak: 0, streakShields: 0, lastActiveDay: null, lostStreak: null, ...overrides,
});

describe('streaks', () => {
  it('starts, extends once per day, and tracks the longest run', () => {
    const u = user();
    expect(extendStreak(u, '2026-12-01').extended).toBe(true);
    expect(extendStreak(u, '2026-12-01').extended).toBe(false);
    extendStreak(u, '2026-12-02');
    expect(u).toMatchObject({ dayStreak: 2, longestStreak: 2, lastActiveDay: '2026-12-02' });
  });

  it('spends one shield per missed day', () => {
    const u = user({ dayStreak: 9, streakShields: 2, lastActiveDay: '2026-12-01' });
    const result = extendStreak(u, '2026-12-04');
    expect(result.shieldedDays).toEqual(['2026-12-02', '2026-12-03']);
    expect(u).toMatchObject({ dayStreak: 10, streakShields: 0 });
  });

  it('keeps shields when they cannot save the streak', () => {
    const u = user({ dayStreak: 9, longestStreak: 9, streakShields: 1, lastActiveDay: '2026-12-01' });
    expect(settleStreak(u, '2026-12-05')).toEqual({ shieldedDays: [], lost: 9 });
    expect(u).toMatchObject({ dayStreak: 0, longestStreak: 9, streakShields: 1 });
    expect(u.lostStreak).toEqual({ days: 9, lostOn: '2026-12-02' });
  });

  it('leaves the streak alone on the day after activity', () => {
    const u = user({ dayStreak: 3, lastActiveDay: '2026-12-01' });
    expect(settleStreak(u, '2026-12-02').lost).toBe(0);
    expect(u.dayStreak).toBe(3);
  });

  it('cannot be farmed by moving the clock back', () => {
    const u = user({ dayStreak: 3, lastActiveDay: '2026-12-02' });
    expect(extendStreak(u, '2026-12-01').extended).toBe(false);
    expect(u).toMatchObject({ dayStreak: 3, lastActiveDay: '2026-12-02' });
  });

  it('repairs a recently lost streak, counting today if already active', () => {
    const u = user({ dayStreak: 12, lastActiveDay: '2026-12-01' });
    extendStreak(u, '2026-12-03'); // lost 12, restarted at 1
    expect(canRepairStreak(u, '2026-12-03')).toBe(true);
    expect(repairStreak(u, '2026-12-03')).toEqual(['2026-12-02']);
    expect(u).toMatchObject({ dayStreak: 13, lastActiveDay: '2026-12-03', lostStreak: null });
  });

  it('only allows repair for a short time', () => {
    const u = user({ dayStreak: 12, lastActiveDay: '2026-12-01' });
    settleStreak(u, '2026-12-10');
    expect(canRepairStreak(u, '2026-12-04')).toBe(true);
    expect(canRepairStreak(u, '2026-12-05')).toBe(false);
  });
});
