import mongoose from 'mongoose';
import { ActivityDay } from '../models/ActivityDay.js';
import { DivisionMember } from '../models/Division.js';
import { LedgerEntry } from '../models/LedgerEntry.js';
import PlaygroundProgress from '../models/PlaygroundProgress.js';
import { UserQuestProgress } from '../models/UserQuestProgress.model.js';
import { User } from '../models/user.model.js';
import * as game from '../gamification/index.js';

// Runs only when TEST_MONGO_URI points at a disposable MongoDB server (CI does
// this). A database of its own is created and dropped, so it never touches the
// one in .env.
const uri = process.env.TEST_MONGO_URI;
const suite = uri ? describe : describe.skip;

const DAY = 86_400_000;
const friday = new Date('2026-12-25T12:00:00Z');
const later = (days) => new Date(friday.getTime() + days * DAY);
const solve = (n, extra = {}) => ({ type: 'solve', baseXP: 20, language: 'python', difficulty: 'Easy', usedHints: true, problemId: n, ...extra });

let counter = 0;
const newUser = (fields = {}) => {
  counter += 1;
  return User.create({ name: `Player ${counter}`, email: `p${counter}@test.dev`, username: `p${counter}`, ...fields });
};
const ledgerTotal = async (userId, currency) => {
  const [row] = await LedgerEntry.aggregate([{ $match: { userId, currency } }, { $group: { _id: null, sum: { $sum: '$amount' } } }]);
  return row?.sum || 0;
};

suite('gamification (integration)', () => {
  beforeAll(async () => {
    await mongoose.connect(uri, { dbName: `eduquest_test_${process.pid}` });
    await Promise.all(Object.values(mongoose.models).map((m) => m.init()));
  }, 30_000);
  afterAll(async () => {
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });

  it('pays a first solve and explains where the XP came from', async () => {
    const { _id } = await newUser();
    const { rewards, user } = await game.recordActivity(_id, solve(1), { key: 'solve:python:1', now: friday });

    expect(rewards.lines).toEqual([{ label: 'Problem solved', xp: 18 }]); // 20 XP, hint used
    expect(rewards.badges.map((b) => b.title)).toEqual(['First Blood']);
    expect(rewards.streak).toMatchObject({ current: 1, extended: true });
    expect(user.stats.problemsSolved).toBe(1);
    expect(user.xp).toBe(rewards.xp);
    expect(await ledgerTotal(_id, 'xp')).toBe(user.xp);
    expect(await ledgerTotal(_id, 'gems')).toBe(user.gems);
    expect(await DivisionMember.findOne({ userId: _id })).toMatchObject({ weekKey: '2026-12-21', xp: user.xp });
    expect(await ActivityDay.findOne({ userId: _id })).toMatchObject({ day: '2026-12-25', actions: 1, xp: user.xp });
  });

  it('pays the same activity once', async () => {
    const { _id } = await newUser();
    const first = await game.recordActivity(_id, solve(1), { key: 'solve:python:1', now: friday });
    const again = await game.recordActivity(_id, solve(1), { key: 'solve:python:1', now: friday });
    expect(again).toMatchObject({ duplicate: true, rewards: null });
    expect((await User.findById(_id)).xp).toBe(first.user.xp);
  });

  it('loses nothing when many rewards land at the same time', async () => {
    const { _id } = await newUser();
    const results = await Promise.all([1, 2, 3, 4].map((n) => game.recordActivity(_id, solve(n), { key: `solve:python:${n}`, now: friday })));
    const user = await User.findById(_id);
    expect(user.stats.problemsSolved).toBe(4);
    expect(user.xp).toBe(results.reduce((sum, r) => sum + r.rewards.xp, 0));
    expect(await ledgerTotal(_id, 'xp')).toBe(user.xp);
    expect((await DivisionMember.findOne({ userId: _id })).xp).toBe(user.xp);
    expect(user.dayStreak).toBe(1);
  });

  it('reaches the daily goal once a day', async () => {
    const { _id } = await newUser({ dailyGoal: 50 });
    const first = await game.recordActivity(_id, solve(1, { baseXP: 100 }), { now: friday });
    const second = await game.recordActivity(_id, solve(2, { baseXP: 100 }), { now: friday });
    const nextDay = await game.recordActivity(_id, solve(3, { baseXP: 100 }), { now: later(1) });
    expect([first, second, nextDay].map((r) => r.rewards.goalReached)).toEqual([true, false, true]);
    expect(nextDay.user.stats.goalsReached).toBe(2);
  });

  it('covers missed days with shields and shows them on the calendar', async () => {
    const { _id } = await newUser({ dayStreak: 4, lastActiveDay: '2026-12-25', streakShields: 1, statsReadyAt: new Date() });
    const { rewards } = await game.recordActivity(_id, solve(1), { now: later(2) });
    expect(rewards.streak).toMatchObject({ current: 5, shieldsUsed: 1 });
    expect(await ActivityDay.findOne({ userId: _id, day: '2026-12-26' })).toMatchObject({ shielded: true, actions: 0 });
  });

  it('collects quest rewards and the chest exactly once', async () => {
    const user = await newUser();
    await game.getOverview(user._id, friday);
    await UserQuestProgress.updateOne({ userId: user._id, type: 'daily' }, { $set: { 'quests.$[].completed': true } });
    const { quests } = await UserQuestProgress.findOne({ userId: user._id, type: 'daily' });

    const tries = await Promise.allSettled([1, 2, 3].map(() => game.claimQuest(user, quests[0].id, friday)));
    expect(tries.filter((t) => t.status === 'fulfilled')).toHaveLength(1);
    const chest = await game.openChest(user, 'daily', friday);
    expect(chest.rewards.gems).toBeGreaterThanOrEqual(20);
    await expect(game.openChest(user, 'daily', friday)).rejects.toMatchObject({ statusCode: 409 });
    expect((await User.findById(user._id)).questsCompleted).toBe(1);
  });

  it('pays out completed quests that were never collected', async () => {
    const user = await newUser();
    await game.getOverview(user._id, friday);
    await UserQuestProgress.updateOne({ userId: user._id, type: 'daily' }, { $set: { 'quests.0.completed': true } });
    const overview = await game.getOverview(user._id, later(1));
    expect(overview.carried).toMatchObject({ count: 1 });
    expect(overview.quests.daily.quests.every((q) => !q.completed)).toBe(true);
    expect((await game.getOverview(user._id, later(1))).carried).toBeNull();
  });

  it('gives one free quest swap a day, then charges gems', async () => {
    const user = await newUser({ gems: 30 });
    const { quests } = await game.getOverview(user._id, friday);
    const after = await game.swapQuest(user, quests.daily.quests[1].id, friday);
    expect(after.quests[1].id).not.toBe(quests.daily.quests[1].id);
    expect((await User.findById(user._id)).gems).toBe(30);
    await game.swapQuest(user, after.quests[1].id, friday);
    expect((await User.findById(user._id)).gems).toBe(0);
    const poor = await User.findById(user._id);
    const { quests: now } = await game.getOverview(user._id, friday);
    await expect(game.swapQuest(poor, now.daily.quests[1].id, friday)).rejects.toMatchObject({ statusCode: 400 });
  });

  it('settles a finished week once and moves the winner up', async () => {
    const [a, b, c] = await Promise.all([newUser(), newUser(), newUser()]);
    // Put the three in one cohort whatever other tests did this week
    const cohortId = new mongoose.Types.ObjectId();
    await DivisionMember.insertMany([[a, 500], [b, 200], [c, 50]].map(([u, xp]) => ({ userId: u._id, weekKey: '2026-12-14', cohortId, division: 0, xp })));

    const [first, second] = await Promise.all([game.getOverview(a._id, friday), game.getOverview(a._id, friday)]);
    const winner = await User.findById(a._id);
    expect(winner.gems).toBe(120 + 10); // 1st place + promotion, plus the Promoted badge
    expect(winner.stats.bestDivision).toBe(1);
    expect([first, second].every((o) => o.division.name === 'Contender')).toBe(true);
    expect((await game.getOverview(c._id, friday)).division.name).toBe('Rookie');

    expect((await game.getOverview(a._id, friday)).lastWeek).toMatchObject({ rank: 1, outcome: 'promoted', nextDivision: 'Contender' });
    await game.dismissWeekResult(a._id, friday);
    expect((await game.getOverview(a._id, friday)).lastWeek).toBeNull();
  });

  it('sells shields up to the limit and never goes into debt', async () => {
    const { _id } = await newUser({ gems: 250 });
    await game.buyItem(_id, 'streak_shield');
    await game.buyItem(_id, 'streak_shield');
    await expect(game.buyItem(_id, 'streak_shield')).rejects.toMatchObject({ statusCode: 400 });
    await expect(game.buyItem(_id, 'constructor')).rejects.toMatchObject({ statusCode: 404 });
    expect(await User.findById(_id)).toMatchObject({ gems: 50, streakShields: 2 });
  });

  it('repairs a lost streak', async () => {
    const { _id } = await newUser({ gems: 150, dayStreak: 12, longestStreak: 12, lastActiveDay: '2026-12-23', statsReadyAt: new Date() });
    expect((await game.getOverview(_id, friday)).streak).toMatchObject({ current: 0, repairable: 12 });
    const user = await game.buyItem(_id, 'streak_repair', friday);
    expect(user).toMatchObject({ dayStreak: 12, gems: 0, lostStreak: null });
    expect((await game.recordActivity(_id, solve(1), { now: friday })).rewards.streak.current).toBe(13);
  });

  it('fills an older account from its history without paying for it', async () => {
    const user = await newUser({ xp: 400, level: 4, dayStreak: 3, lastSolvedDate: new Date('2026-12-25T08:00:00Z'), badges: [{ title: 'Coder', icon: 'Code2', rarity: 'Common' }] });
    await PlaygroundProgress.create({ userId: user._id, language: 'python', completedProblems: Array.from({ length: 11 }, (_, i) => `p${i}`) });
    const synced = await game.syncPlayer(user._id, { timezone: 'Asia/Karachi', now: friday });
    expect(synced).toMatchObject({ xp: 400, gems: 0, dayStreak: 3, longestStreak: 3, timezone: 'Asia/Karachi', lastActiveDay: '2026-12-25' });
    expect(synced.stats.problemsSolved).toBe(11);
    expect(synced.badges.map((b) => b.title).sort()).toEqual(['Coder', 'First Blood', 'On Fire']);
    expect(await ActivityDay.countDocuments({ userId: user._id })).toBe(3);
    expect(await LedgerEntry.countDocuments({ userId: user._id })).toBe(0);
  });

  it('only shows titles that were earned', async () => {
    const { _id } = await newUser({ badges: [{ key: 'solver:4', title: 'Centurion', rarity: 'Epic' }, { key: 'solver:2', title: 'Coder', rarity: 'Common' }] });
    expect((await game.updateSettings(_id, { activeTitle: 'Centurion', dailyGoal: 100 }))).toMatchObject({ activeTitle: 'Centurion', dailyGoal: 100 });
    await expect(game.updateSettings(_id, { activeTitle: 'Coder' })).rejects.toMatchObject({ statusCode: 400 });
    await expect(game.updateSettings(_id, { dailyGoal: 7 })).rejects.toMatchObject({ statusCode: 400 });
  });

  it('limits paid quizzes per day', async () => {
    const user = await newUser();
    const quiz = () => game.recordQuiz(user, { documentId: new mongoose.Types.ObjectId(), percentage: 100 }, friday);
    const paid = [await quiz(), await quiz(), await quiz(), await quiz()].filter((r) => !r.duplicate);
    expect(paid).toHaveLength(3);
  });
});
