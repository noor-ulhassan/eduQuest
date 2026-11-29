import { jest } from '@jest/globals';

// ── Mocks ────────────────────────────────────────────────────────────────
const CompetitionResult = {
  deleteMany: jest.fn(async () => {}),
  insertMany: jest.fn(async () => {}),
  countDocuments: jest.fn(async () => 0),
};
const User = { findById: jest.fn() };
const processEvent = jest.fn(async (user) => {
  user.xp += 100;
  return user;
});
const addXP = jest.fn(async (user) => user);

jest.unstable_mockModule('../models/CompetitionResult.model.js', () => ({ CompetitionResult }));
jest.unstable_mockModule('../models/user.model.js', () => ({ User }));
jest.unstable_mockModule('../utils/progression.js', () => ({ addXP }));
jest.unstable_mockModule('../services/GamificationService.js', () => ({
  XP_EVENTS: { COMPETITION_FINISHED: 'COMPETITION_FINISHED' },
  processEvent,
  computeXP: () => 100,
}));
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
  User.findById.mockImplementation(async (id) => ({ _id: id, xp: 0, level: 1, league: 'Bronze', badges: [] }));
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
    expect(processEvent).not.toHaveBeenCalled();
    expect(addXP).not.toHaveBeenCalled();
    expect(CompetitionResult.insertMany).not.toHaveBeenCalled();
  });

  it('stays ranked when an opponent left mid-game', async () => {
    const io = makeIo();
    // started with 2, one left → only 1 player remains at the end
    await endGame(io, 'ROOM2', room([player('u1', 80)], { startPlayerCount: 2 }));

    expect(io.emitted.find((e) => e.event === 'gameOver').data.unranked).toBeNull();
    expect(processEvent).toHaveBeenCalledTimes(1);
    expect(CompetitionResult.insertMany).toHaveBeenCalledTimes(1);
  });

  it('awards XP before saving results so a win is not counted twice', async () => {
    const io = makeIo();
    await endGame(io, 'ROOM3', room([player('u1', 90), player('u2', 40)], { startPlayerCount: 2 }));

    expect(processEvent).toHaveBeenCalledTimes(2);
    const lastXpCall = Math.max(...processEvent.mock.invocationCallOrder);
    const insertCall = CompetitionResult.insertMany.mock.invocationCallOrder[0];
    expect(lastXpCall).toBeLessThan(insertCall);
  });

  it('keeps practice mode unranked', async () => {
    const io = makeIo();
    await endGame(io, 'ROOM4', room([player('u1', 50), player('u2', 10)], { gameMode: 'practice', startPlayerCount: 2 }));

    expect(io.emitted.find((e) => e.event === 'gameOver').data.unranked).toBe('practice');
    expect(processEvent).not.toHaveBeenCalled();
    expect(CompetitionResult.insertMany).not.toHaveBeenCalled();
  });
});
