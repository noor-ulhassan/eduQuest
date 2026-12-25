import { addDays } from '../gamification/calendar.js';
import { advanceQuests, alternativeQuest, drawQuests, getQuest } from '../gamification/quests.js';

const entry = (id) => ({ id, progress: 0, completed: false, claimed: false, seen: [] });

describe('quests', () => {
  it('draws the same three daily quests all day and new ones tomorrow', () => {
    const today = drawQuests('user-1', 'daily', '2026-12-25').map((q) => q.id);
    expect(today).toHaveLength(3);
    expect(drawQuests('user-1', 'daily', '2026-12-25').map((q) => q.id)).toEqual(today);
    const tomorrow = drawQuests('user-1', 'daily', '2026-12-26').map((q) => q.id);
    tomorrow.forEach((id, i) => expect(id).not.toBe(today[i]));
  });

  it('never leaves a quest undrawn over a rotation', () => {
    const seen = new Set();
    for (let i = 0; i < 30; i++) {
      drawQuests('user-1', 'daily', addDays('2026-12-01', i)).forEach((q) => seen.add(q.id));
    }
    expect(seen.size).toBe(10);
  });

  it('counts activity toward matching quests only', () => {
    const quests = [entry('double_down'), entry('hint_free_hero'), entry('page_turner')];
    const done = advanceQuests(quests, { type: 'solve', language: 'python', difficulty: 'Easy', usedHints: true });
    expect(done).toEqual([]);
    expect(quests.map((q) => q.progress)).toEqual([1, 0, 0]);
    expect(advanceQuests(quests, { type: 'solve', language: 'python', difficulty: 'Easy', usedHints: false }).map((q) => q.id))
      .toEqual(['double_down', 'hint_free_hero']);
  });

  it('counts distinct languages, and Expert as Hard', () => {
    const quests = [entry('full_house'), entry('difficulty_climber')];
    ['python', 'python', 'css'].forEach((language) => advanceQuests(quests, { type: 'solve', language, difficulty: 'Expert' }));
    expect(quests.map((q) => q.progress)).toEqual([2, 1]);
  });

  it('caps XP quests at their target and finishes them once', () => {
    const quests = [entry('xp_hunter')];
    expect(advanceQuests(quests, { type: 'quiz', earnedXp: 200 })).toHaveLength(1);
    expect(advanceQuests(quests, { type: 'quiz', earnedXp: 200 })).toHaveLength(0);
    expect(quests[0].progress).toBe(getQuest('xp_hunter').target);
  });

  it('swaps within the same group', () => {
    const next = alternativeQuest('daily_dose');
    expect(getQuest(next.id).groupIndex).toBe(getQuest('daily_dose').groupIndex);
    expect(next.id).not.toBe('daily_dose');
    expect(alternativeQuest('steady_hand')).toBeNull();
  });
});
