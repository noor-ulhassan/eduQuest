import { screen } from '@testing-library/react';
import { vi, describe, it, expect } from 'vitest';
import { renderWithProviders } from '../../../../utils/test-utils';
import ActivityHeatmap from '../ActivityHeatmap';

vi.mock('@/features/gamification/useGamification', () => ({
  useActivity: () => ({
    isPending: false,
    isError: false,
    data: {
      from: '2025-12-15',
      to: '2026-12-14',
      days: [
        { day: '2026-12-12', xp: 0, actions: 0, shielded: true },
        { day: '2026-12-13', xp: 5090, actions: 4, shielded: false },
        { day: '2026-12-14', xp: 120, actions: 2, shielded: false },
      ],
    },
  }),
}));

describe('ActivityHeatmap', () => {
  it('summarises the year and titles each day', () => {
    renderWithProviders(<ActivityHeatmap />);

    const summary = 'Active on 2 days in the last year, 5,210 XP earned';
    expect(screen.getByText(summary)).toBeTruthy();
    expect(screen.getByRole('img', { name: summary })).toBeTruthy();
    expect(screen.getByTitle('120 XP on 14 Dec 2026')).toBeTruthy();
    expect(screen.getByTitle('Streak shield used on 12 Dec 2026')).toBeTruthy();
    expect(screen.getByTitle('No activity on 11 Dec 2026')).toBeTruthy();
  });
});
