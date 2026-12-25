import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authSuccess } from '../../auth/authSlice';
import { onEvent } from '../../../lib/gamificationBus';
import { store } from '../../../store/store';
import { celebrate } from '../celebrate';

const toast = vi.hoisted(() => Object.assign(vi.fn(), { success: vi.fn(), error: vi.fn() }));
vi.mock('sonner', () => ({ toast }));

const badge = (title, rarity) => ({ title, rarity, icon: 'Zap', xp: 25, gems: 10 });
const rewards = (extra = {}) => ({
  xp: 20, gems: 0, lines: [{ label: 'Problem solved', xp: 20 }], badges: [], level: null, rank: null,
  streak: { current: 1, extended: true, shieldsUsed: 0, lost: 0 }, goalReached: false, questsCompleted: [], ...extra,
});

describe('celebrate', () => {
  let events;
  let stop;
  beforeEach(() => {
    vi.clearAllMocks();
    events = [];
    stop = onEvent((event) => events.push(event));
    store.dispatch(authSuccess({ user: { name: 'A', xp: 0 } }));
  });
  afterEach(() => stop());

  it('accepts responses without rewards', () => {
    expect(() => celebrate(null)).not.toThrow();
    celebrate({ user: { gems: 5 } });
    expect(store.getState().auth.user).toMatchObject({ name: 'A', gems: 5 });
    expect(events).toEqual([]);
  });

  it('lists parts that add up to the XP total', () => {
    celebrate({ user: { xp: 45 }, rewards: rewards({ xp: 45, badges: [badge('First Blood', 'Common')] }) });
    const xp = events.find((e) => e.type === 'xp');
    expect(xp.lines.reduce((sum, line) => sum + line.xp, 0)).toBe(xp.amount);
  });

  it('shows the two rarest badges and mentions the rest', () => {
    const badges = [badge('Coder', 'Common'), badge('Elite', 'Legendary'), badge('On Fire', 'Common'), badge('Unaided', 'Epic')];
    celebrate({ rewards: rewards({ badges }) });
    expect(events.filter((e) => e.type === 'badge').map((e) => e.title)).toEqual(['Elite', 'Unaided']);
    expect(toast).toHaveBeenCalledWith(expect.stringMatching(/^2 more badges/));
  });

  it('announces level, rank, goal and quests', () => {
    celebrate({ rewards: rewards({
      level: { from: 1, to: 2, gems: 20 }, rank: { from: 'Bronze', to: 'Silver' }, goalReached: true,
      questsCompleted: [{ id: 'daily_dose', title: 'Daily Dose', xp: 25 }],
    }) });
    expect(events.map((e) => e.type)).toEqual(['xp', 'levelUp', 'rankUp']);
    expect(toast.success).toHaveBeenCalledTimes(2);
  });
});
