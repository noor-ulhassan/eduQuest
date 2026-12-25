import { currentWeek, resolveResult, weekEndsAt, zonesFor } from '../gamification/divisions.js';

describe('weekly divisions', () => {
  it('runs from Monday to Monday in UTC', () => {
    expect(currentWeek(new Date('2026-12-27T23:59:00Z'))).toBe('2026-12-21');
    expect(currentWeek(new Date('2026-12-28T00:00:00Z'))).toBe('2026-12-28');
    expect(weekEndsAt('2026-12-21').toISOString()).toBe('2026-12-28T00:00:00.000Z');
  });

  it('promotes the top quarter and demotes the bottom quarter', () => {
    expect(zonesFor(20, 1)).toEqual({ promote: 5, demote: 5 });
    expect(resolveResult({ rank: 5, size: 20, xp: 300, division: 1 })).toMatchObject({ outcome: 'promoted', nextDivision: 2, gems: 20 });
    expect(resolveResult({ rank: 6, size: 20, xp: 300, division: 1 })).toMatchObject({ outcome: 'stayed', nextDivision: 1, gems: 0 });
    expect(resolveResult({ rank: 16, size: 20, xp: 10, division: 1 })).toMatchObject({ outcome: 'demoted', nextDivision: 0 });
  });

  it('never demotes from the bottom, promotes past the top, or demotes small groups', () => {
    expect(resolveResult({ rank: 20, size: 20, xp: 0, division: 0 }).outcome).toBe('stayed');
    expect(resolveResult({ rank: 1, size: 20, xp: 900, division: 4 })).toMatchObject({ outcome: 'stayed', nextDivision: 4, gems: 100 });
    expect(resolveResult({ rank: 4, size: 4, xp: 10, division: 2 }).outcome).toBe('stayed');
  });

  it('needs real effort to promote and real opponents for podium gems', () => {
    expect(resolveResult({ rank: 1, size: 1, xp: 40, division: 0 })).toMatchObject({ outcome: 'stayed', gems: 0 });
    expect(resolveResult({ rank: 1, size: 1, xp: 400, division: 0 })).toMatchObject({ outcome: 'promoted', gems: 20 });
    expect(resolveResult({ rank: 1, size: 3, xp: 400, division: 0 }).gems).toBe(120);
  });
});
