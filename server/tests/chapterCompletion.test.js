import { jest } from '@jest/globals';
import { runHandler } from './helpers.js';

// ── Mocks (DB models and side-effect services) ───────────────────────────
const Enrollment = {
  findOne: jest.fn(),
  findOneAndUpdate: jest.fn(),
  findByIdAndUpdate: jest.fn(),
  findById: jest.fn(),
  exists: jest.fn(),
};
const Course = { findOne: jest.fn() };
const Chapter = { find: jest.fn() };
const User = { findById: jest.fn() };
const processEvent = jest.fn(async (user, _type, payload) => {
  user.xp += payload.courseCompleted ? 300 : 150;
  return user;
});

jest.unstable_mockModule('../models/EnrollmentModel.js', () => ({ default: Enrollment }));
jest.unstable_mockModule('../models/AiCourse.js', () => ({ Course }));
jest.unstable_mockModule('../models/Chapter.js', () => ({ Chapter }));
jest.unstable_mockModule('../models/user.model.js', () => ({ User }));
jest.unstable_mockModule('../services/SuggestionEngine.js', () => ({
  computeAndSave: jest.fn(async () => {}),
}));
jest.unstable_mockModule('../services/GamificationService.js', () => ({
  XP_EVENTS: { WORKSPACE_CHAPTER: 'WORKSPACE_CHAPTER' },
  processEvent,
  computeXP: (_type, payload) => (payload.courseCompleted ? 300 : 150),
}));

const { markChapterCompleted } = await import('../controllers/courseController.js');

// ── Fixtures ─────────────────────────────────────────────────────────────
const course = {
  courseId: 'c1',
  noOfChapters: 2,
  courseOutput: { chapters: [{ chapterName: 'Intro' }, { chapterName: 'Loops' }], achievements: [] },
};
const req = (chapterName) => ({
  body: { enrollmentId: 'e1', chapterName },
  user: { _id: 'u1', email: 'student@test.dev' },
});

beforeEach(() => {
  jest.clearAllMocks();
  Course.findOne.mockResolvedValue(course);
  Chapter.find.mockReturnValue({ select: () => ({ lean: async () => [] }) });
  Enrollment.findOne.mockResolvedValue({ _id: 'e1', courseId: 'c1', completedChapters: [] });
  Enrollment.findById.mockResolvedValue({ _id: 'e1' });
  User.findById.mockResolvedValue({ xp: 0, level: 1, league: 'Bronze', badges: [] });
});

describe('markChapterCompleted', () => {
  it('awards XP the first time a real chapter is completed', async () => {
    Enrollment.findOneAndUpdate.mockResolvedValue({ _id: 'e1', completedChapters: ['Intro'] });

    const { status, body } = await runHandler(markChapterCompleted, req('Intro'));

    expect(status).toBe(200);
    expect(body.data.xpAwarded).toBe(150);
    expect(body.data.alreadyCompleted).toBe(false);
    expect(processEvent).toHaveBeenCalledTimes(1);
  });

  it('awards nothing when the chapter was already completed', async () => {
    // $ne guard matched nothing → chapter was already in the list
    Enrollment.findOneAndUpdate.mockResolvedValue(null);
    Enrollment.findOne.mockResolvedValue({ _id: 'e1', courseId: 'c1', completedChapters: ['Intro'] });

    const { status, body } = await runHandler(markChapterCompleted, req('Intro'));

    expect(status).toBe(200);
    expect(body.data.xpAwarded).toBe(0);
    expect(body.data.alreadyCompleted).toBe(true);
    expect(processEvent).not.toHaveBeenCalled();
  });

  it('rejects chapter names that are not part of the course', async () => {
    const { status, error } = await runHandler(markChapterCompleted, req('Totally Fake Chapter'));

    expect(status).toBe(400);
    expect(error.message).toMatch(/does not belong/);
    expect(Enrollment.findOneAndUpdate).not.toHaveBeenCalled();
    expect(processEvent).not.toHaveBeenCalled();
  });

  it('gives the course-completion bonus only when the last chapter is newly completed', async () => {
    Enrollment.findOne.mockResolvedValue({ _id: 'e1', courseId: 'c1', completedChapters: ['Intro'] });
    Enrollment.findOneAndUpdate.mockResolvedValue({ _id: 'e1', completedChapters: ['Intro', 'Loops'] });

    const { body } = await runHandler(markChapterCompleted, req('Loops'));

    expect(body.data.courseCompleted).toBe(true);
    expect(body.data.xpAwarded).toBe(300);
  });

  it('404s for an enrollment that belongs to someone else', async () => {
    Enrollment.findOne.mockResolvedValue(null);
    const { status } = await runHandler(markChapterCompleted, req('Intro'));
    expect(status).toBe(404);
  });
});
