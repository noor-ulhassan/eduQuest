import React from 'react';
import { screen, fireEvent } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';
import { renderWithProviders } from '../../../utils/test-utils';
import LeaderboardPage from '../LeaderboardPage';
import { useDivision } from '@/features/gamification/useGamification';
import { vi, describe, it, expect, beforeEach } from 'vitest';

vi.mock('@/features/gamification/useGamification', () => ({ useDivision: vi.fn() }));

// Mock the API calls so we don't hit a real server during tests
vi.mock('../../../features/leaderboard/leaderboardApi', () => ({
  getGlobalLeaderboard: vi.fn(() => Promise.resolve({
    success: true,
    data: {
      data: [
        { _id: '1', name: 'Alice', xp: 5000, league: 'Gold', level: 10, activeTitle: 'Bug Hunter' },
        { _id: '2', name: 'Bob', xp: 3000, league: 'Silver', level: 8, activeTitle: '' },
        { _id: '3', name: 'Charlie', xp: 1000, league: 'Bronze', level: 3, activeTitle: '' }
      ],
      myRank: 87
    }
  })),
  getPlaygroundLeaderboard: vi.fn(),
  getCompetitionLeaderboard: vi.fn(),
  getLearnerLeaderboard: vi.fn(),
  getWeeklyLeaderboard: vi.fn(),
}));

const member = (rank, name, xp, isMe = false) => ({
  rank, xp, isMe, user: { _id: `m${rank}`, name, activeTitle: '' },
});

const division = (members) => ({
  division: { index: 1, name: 'Contender' },
  divisions: ['Rookie', 'Contender', 'Challenger', 'Elite', 'Champion'],
  endsAt: new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString(),
  zones: { promote: 1, demote: 1 },
  minPromoteXp: 100,
  members,
});

const renderPage = () => {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return renderWithProviders(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <LeaderboardPage />
      </MemoryRouter>
    </QueryClientProvider>,
    { preloadedState: { auth: { user: { _id: '99', name: 'Me', xp: 1460, league: 'Silver' } } } }
  );
};

describe('LeaderboardPage Component', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useDivision.mockReturnValue({ data: division([]) });
  });

  it('opens on the Division tab and shows the global rank in the bottom bar', async () => {
    renderPage();

    expect(screen.getByText('Rankings')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Division' })).toHaveAttribute('aria-pressed', 'true');
    expect(await screen.findByText('Global Rank #87')).toBeInTheDocument();
    expect(screen.getByText('Gold in 1,240 XP')).toBeInTheDocument();
  });

  it('fetches and displays the top 3 global users correctly on the podium', async () => {
    renderPage();
    fireEvent.click(screen.getByRole('button', { name: 'Global XP' }));

    expect(await screen.findByText('Alice')).toBeInTheDocument();
    expect(screen.getByText('Bob')).toBeInTheDocument();
    expect(screen.getByText('Charlie')).toBeInTheDocument();
    expect(screen.getByText('5,000 XP')).toBeInTheDocument();
    expect(screen.getByText('3,000 XP')).toBeInTheDocument();
    expect(screen.getByText('1,000 XP')).toBeInTheDocument();
    expect(screen.getByText('Bug Hunter')).toBeInTheDocument();
  });

  it('shows division members with the zone dividers', () => {
    useDivision.mockReturnValue({
      data: division([member(1, 'Dana', 400), member(2, 'Mo', 200, true), member(3, 'Eli', 50)]),
    });
    renderPage();

    expect(screen.getByText('Dana')).toBeInTheDocument();
    expect(screen.getByText('You')).toBeInTheDocument();
    expect(screen.getByText('400 XP')).toBeInTheDocument();
    expect(screen.getByText('Top 1 moves up to Challenger (at least 100 XP). Bottom 1 moves down.')).toBeInTheDocument();

    const follows = (a, b) =>
      screen.getByText(a).compareDocumentPosition(screen.getByText(b)) & Node.DOCUMENT_POSITION_FOLLOWING;
    expect(follows('Dana', 'Moves up')).toBeTruthy();
    expect(follows('Moves up', 'Mo')).toBeTruthy();
    expect(follows('Moves down', 'Eli')).toBeTruthy();
  });

  it('shows the empty state when the player has no XP this week', () => {
    renderPage();

    expect(screen.getByText('Earn XP this week to join a division')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Go to Playground' })).toBeInTheDocument();
  });
});
