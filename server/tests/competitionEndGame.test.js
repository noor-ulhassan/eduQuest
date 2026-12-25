import { jest } from '@jest/globals';

// ── Mocks ────────────────────────────────────────────────────────────────
const CompetitionResult = {
  deleteMany: jest.fn(async () => {}),
  insertMany: jest.fn(async () => {}),
};
const recordActivity = jest.fn(async () => ({ user: { xp: 100 }, rewards: { xp: 125, lines: [{ label: 'Match', xp: 100 }] } }));

jest.unstable_mockModule('../models/CompetitionResult.model.js', () => ({ CompetitionResult }));
jest.unstable_mockModule('../gamification/index.js', () => ({ recordActivity, playerState: (u) => u }));
jest.unstable_mockModule('../competition/helpers.js', () => ({
  leaderboardTimers: new Map(),
  broadcastRoomListUpdate: jest.fn(),
}));
jest.unstable_mockModule('../competition/store.js', () => ({ rooms: new Map() }));

const { endGame } = await import('../competition/endGame.js');

// ── Fixtures ─────────────────────────────────────────────────────────────
const makeIo = () => {
  const emitted = [];
  return {
    emitted,
    to: () => ({ emit: (event, data) => emitted.push({ event, data }) }),
    sockets: { sockets: new Map() },
  };
};
const player = (id, score) => ({
  id, name: id, score, correctAnswers: 1, finished: true, eliminated: false, finishTime: Date.now(),
});
const room = (players, extra = {}) => ({
  status: 'active',
  gameMode: 'classic',
  category: 'general',
  difficulty: 'easy',
  questions: [{}, {}],
  startTime: Date.now() - 10_000,
  players,
  ...extra,
});

beforeEach(() => {
  jest.clearAllMocks();
  jest.useFakeTimers();
});
afterEach(() => {
  jest.useRealTimers();
});

describe('endGame', () => {
  it('treats a solo match as unranked: no XP, no saved win', async () => {
    const io = makeIo();
    await endGame(io, 'ROOM1', room([player('u1', 80)], { startPlayerCount: 1 }));

    const gameOver = io.emitted.find((e) => e.event === 'gameOver');
    expect(gameOver.data.unranked).toBe('solo');
    expect(recordActivity).not.toHaveBeenCalled();
    expect(CompetitionResult.insertMany).not.toHaveBeenCalled();
  });

  it('stays ranked when an opponent left mid-game', async () => {
    const io = makeIo();
    // started with 2, one left → only 1 player remains at the end
    await endGame(io, 'ROOM2', room([player('u1', 80)], { startPlayerCount: 2 }));

    expect(io.emitted.find((e) => e.event === 'gameOver').data.unranked).toBeNull();
    expect(recordActivity).toHaveBeenCalledTimes(1);
    expect(CompetitionResult.insertMany).toHaveBeenCalledTimes(1);
  });

  it('pays by placement, saves the XP, and tells each player what they earned', async () => {
    const io = makeIo();
    const players = [player('u1', 90), player('u2', 40)].map((p) => ({ ...p, socketId: `s-${p.id}` }));
    await endGame(io, 'ROOM3', room(players, { roomCode: 'ROOM3', startPlayerCount: 2, startTime: 1000 }));

    expect(recordActivity.mock.calls.map(([id, a, o]) => [id, a.placement, o.key])).toEqual([
      ['u1', 0, 'match:ROOM3:1000'], ['u2', 1, 'match:ROOM3:1000'],
    ]);
    const saved = CompetitionResult.insertMany.mock.calls[0][0];
    expect(saved.map((r) => [r.rank, r.xpAwarded])).toEqual([[1, 100], [2, 100]]);
    expect(io.emitted.filter((e) => e.event === 'rewardsEarned')).toHaveLength(2);
  });

  it('counts everyone tied for the top as first', async () => {
    await endGame(makeIo(), 'ROOM5', room([player('u1', 60), player('u2', 60)], { startPlayerCount: 2 }));
    expect(recordActivity.mock.calls.map(([, a]) => a.placement)).toEqual([0, 0]);
    expect(CompetitionResult.insertMany.mock.calls[0][0].map((r) => r.rank)).toEqual([1, 1]);
  });

  it('gives knocked-out players base XP and nothing to those who never finished', async () => {
    const out = { ...player('u2', 40), eliminated: true };
    const gone = { ...player('u3', 0), finished: false };
    await endGame(makeIo(), 'ROOM6', room([player('u1', 90), out, gone], { startPlayerCount: 3 }));
    expect(recordActivity.mock.calls.map(([id, a]) => [id, a.score])).toEqual([['u1', expect.any(Number)], ['u2', 0]]);
  });

  it('keeps practice mode unranked', async () => {
    const io = makeIo();
    await endGame(io, 'ROOM4', room([player('u1', 50), player('u2', 10)], { gameMode: 'practice', startPlayerCount: 2 }));

    expect(io.emitted.find((e) => e.event === 'gameOver').data.unranked).toBe('practice');
    expect(recordActivity).not.toHaveBeenCalled();
    expect(CompetitionResult.insertMany).not.toHaveBeenCalled();
  });
});
