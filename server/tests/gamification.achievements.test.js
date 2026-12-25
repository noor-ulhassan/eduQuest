import {
  TRACKS, availableTitles, describeAchievements, findNewBadges, grantBadge, languageBadge,
} from '../gamification/achievements.js';
import { BADGE_REWARDS, isFastSolve, statChangesFor, xpLinesFor } from '../gamification/economy.js';

const user = (overrides = {}) => ({ level: 1, badges: [], stats: {}, dayStreak: 0, longestStreak: 0, ...overrides });

describe('achievement catalog', () => {
  it('has unique track keys and badge titles, rising thresholds and known rarities', () => {
    const keys = TRACKS.map((t) => t.key);
    const titles = TRACKS.flatMap((t) => t.tiers.map((x) => x.title));
    expect(new Set(keys).size).toBe(keys.length);
    expect(new Set(titles).size).toBe(titles.length);
    for (const track of TRACKS) {
      track.tiers.forEach((t, i) => {
        expect(BADGE_REWARDS[t.rarity]).toBeDefined();
        if (i > 0) expect(t.threshold).toBeGreaterThan(track.tiers[i - 1].threshold);
      });
    }
  });

  it('awards every tier that was passed, once', () => {
    const u = user({ stats: { problemsSolved: 12 } });
    const found = findNewBadges(u);
    expect(found.map((b) => b.title)).toEqual(['First Blood', 'Coder']);
    found.forEach((b) => grantBadge(u, b));
    expect(findNewBadges(u)).toEqual([]);
  });

  it('recognises badges earned before v2 by title', () => {
    const u = user({ stats: { problemsSolved: 12 }, badges: [{ title: 'Coder', rarity: 'Common' }] });
    expect(findNewBadges(u).map((b) => b.title)).toEqual(['First Blood']);
  });

  it('keeps streak badges after the streak ends', () => {
    expect(findNewBadges(user({ longestStreak: 7 })).map((b) => b.title)).toEqual(['On Fire', 'Unstoppable']);
  });

  it('hides secret achievements until earned', () => {
    const secret = (u) => describeAchievements(u).find((a) => a.key === 'night_owl');
    expect(secret(user())).toMatchObject({ name: 'Secret', tiers: [] });
    const u = user({ stats: { nightSolves: 1 } });
    findNewBadges(u).forEach((b) => grantBadge(u, b));
    expect(secret(u)).toMatchObject({ name: 'Night Owl', tierReached: 1 });
  });

  it('only offers Epic and Legendary badges as titles', () => {
    const u = user();
    grantBadge(u, languageBadge('c++'));
    grantBadge(u, { key: 'solver:2', title: 'Coder', rarity: 'Common' });
    expect(availableTitles(u)).toEqual(['C++ Master']);
  });
});

describe('activity rewards', () => {
  it('itemises solve XP with hint and speed modifiers', () => {
    expect(xpLinesFor({ type: 'solve', baseXP: 40, difficulty: 'Easy' })[0].xp).toBe(40);
    expect(xpLinesFor({ type: 'solve', baseXP: 40, difficulty: 'Easy', usedHints: true })[0].xp).toBe(36);
    expect(xpLinesFor({ type: 'solve', baseXP: 40, difficulty: 'Hard', solveTimeMs: 60_000 })[0].xp).toBe(50);
    expect(xpLinesFor({ type: 'solve', baseXP: 40, chapterCompleted: true, languageCompleted: true }).map((l) => l.xp)).toEqual([40, 100, 500]);
  });

  it('only counts quick Hard or Expert solves as fast', () => {
    expect(isFastSolve({ difficulty: 'Expert', solveTimeMs: 600_000 })).toBe(true);
    expect(isFastSolve({ difficulty: 'Easy', solveTimeMs: 1000 })).toBe(false);
    expect(isFastSolve({ difficulty: 'Hard', solveTimeMs: null })).toBe(false);
  });

  it('pays participation XP but no win for a zero-score match', () => {
    const match = { type: 'match', placement: 0, score: 0, totalPlayers: 2 };
    expect(xpLinesFor(match)[0].xp).toBe(10);
    expect(statChangesFor(match)).toMatchObject({ matchesPlayed: 1, matchesWon: 0 });
  });
});
