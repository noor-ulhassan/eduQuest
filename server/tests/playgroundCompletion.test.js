import { jest } from '@jest/globals';
import { runHandler } from './helpers.js';

// ── Mocks ────────────────────────────────────────────────────────────────
const PlaygroundProgress = {
  exists: jest.fn(),
  findOneAndUpdate: jest.fn(),
  findOne: jest.fn(),
  create: jest.fn(),
};
const Curriculum = { findOne: jest.fn() };
const fakeUser = () => ({ _id: 'u1', xp: 0, level: 1, league: 'Bronze', badges: [], dayStreak: 1, save: jest.fn() });
const User = { findById: jest.fn() };
const verifyPistonSolution = jest.fn();
const processEvent = jest.fn(async (user) => user);

jest.unstable_mockModule('../models/PlaygroundProgress.js', () => ({ default: PlaygroundProgress }));
jest.unstable_mockModule('../models/TopicPerformance.js', () => ({ default: {} }));
jest.unstable_mockModule('../models/Curriculum.js', () => ({ Curriculum }));
jest.unstable_mockModule('../models/user.model.js', () => ({ User }));
jest.unstable_mockModule('../utils/streak.js', () => ({ incrementStreak: async (u) => u }));
jest.unstable_mockModule('../utils/questEngine.js', () => ({
  onPlaygroundSolve: jest.fn(async () => {}),
  updateStreakKeeperQuest: jest.fn(async () => {}),
}));
jest.unstable_mockModule('../services/SuggestionEngine.js', () => ({ computeAndSave: jest.fn(async () => {}) }));
jest.unstable_mockModule('../services/solutionVerifier.js', () => ({ verifyPistonSolution }));
jest.unstable_mockModule('../services/GamificationService.js', () => ({
  XP_EVENTS: { PROBLEM_SOLVED: 'P', CHAPTER_COMPLETED: 'C', LANGUAGE_MASTERED: 'L' },
  processEvent,
  computeXP: () => 10,
}));

const { completeProblem } = await import('../controllers/playgroundController.js');

// ── Fixtures ─────────────────────────────────────────────────────────────
const curriculum = (overrides = {}) => ({
  language: 'javascript',
  executionMode: 'piston',
  chapters: [
    {
      id: 'ch1',
      problems: [
        { id: 'p1', xp: 10, difficulty: 'Easy', testFunction: 'console.log("{}")' },
        { id: 'p2', xp: 10, difficulty: 'Easy', testFunction: 'console.log("{}")' },
      ],
    },
  ],
  ...overrides,
});
const req = (body) => ({ body: { language: 'javascript', problemId: 'p1', ...body }, user: { _id: 'u1' } });

beforeEach(() => {
  jest.clearAllMocks();
  Curriculum.findOne.mockResolvedValue(curriculum());
  PlaygroundProgress.exists.mockResolvedValue(null);
  PlaygroundProgress.findOneAndUpdate.mockResolvedValue({ completedProblems: ['p1'] });
  User.findById.mockResolvedValue(fakeUser());
});

describe('completeProblem', () => {
  it('requires code for code problems', async () => {
    const { status } = await runHandler(completeProblem, req({}));
    expect(status).toBe(400);
    expect(verifyPistonSolution).not.toHaveBeenCalled();
    expect(PlaygroundProgress.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('rejects code that fails the server-side tests', async () => {
    verifyPistonSolution.mockResolvedValue({ supported: true, passed: false });
    const { status } = await runHandler(completeProblem, req({ code: 'wrong' }));
    expect(status).toBe(422);
    expect(PlaygroundProgress.findOneAndUpdate).not.toHaveBeenCalled();
    expect(processEvent).not.toHaveBeenCalled();
  });

  it('saves progress when the server-side tests pass', async () => {
    verifyPistonSolution.mockResolvedValue({ supported: true, passed: true });
    const { status, body } = await runHandler(completeProblem, req({ code: 'const message = 1;' }));
    expect(status).toBe(200);
    expect(body.data.xp).toBe(10);
    expect(verifyPistonSolution).toHaveBeenCalledWith(
      expect.objectContaining({ language: 'javascript', code: 'const message = 1;' }),
    );
    expect(PlaygroundProgress.findOneAndUpdate).toHaveBeenCalled();
  });

  it('returns 503 (and saves nothing) when the code runner is down', async () => {
    verifyPistonSolution.mockRejectedValue(new Error('ECONNREFUSED'));
    const { status } = await runHandler(completeProblem, req({ code: 'x' }));
    expect(status).toBe(503);
    expect(PlaygroundProgress.findOneAndUpdate).not.toHaveBeenCalled();
  });

  it('skips verification for already-solved problems', async () => {
    PlaygroundProgress.exists.mockResolvedValue({ _id: 'x' });
    const { body } = await runHandler(completeProblem, req({ code: 'x' }));
    expect(body.data.alreadyCompleted).toBe(true);
    expect(verifyPistonSolution).not.toHaveBeenCalled();
  });

  it('does not require code for browser-tested (live preview) problems', async () => {
    Curriculum.findOne.mockResolvedValue(curriculum({ language: 'html', executionMode: 'livepreview' }));
    const { status } = await runHandler(completeProblem, req({ language: 'html' }));
    expect(status).toBe(200);
    expect(verifyPistonSolution).not.toHaveBeenCalled();
  });

  it('uses the curriculum pistonLanguage when set', async () => {
    Curriculum.findOne.mockResolvedValue(curriculum({ language: 'python', pistonLanguage: 'python3' }));
    verifyPistonSolution.mockResolvedValue({ supported: true, passed: true });
    await runHandler(completeProblem, req({ language: 'python', code: 'x = 1' }));
    expect(verifyPistonSolution).toHaveBeenCalledWith(expect.objectContaining({ language: 'python3' }));
  });
});
