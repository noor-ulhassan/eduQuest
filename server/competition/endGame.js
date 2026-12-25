import { CompetitionResult }       from "../models/CompetitionResult.model.js";
import { recordActivity, playerState } from "../gamification/index.js";
import { leaderboardTimers }      from "./helpers.js";
import { rooms }                  from "./store.js";
import { broadcastRoomListUpdate } from "./helpers.js";

// Delete the room a minute after it ends, unless it was reset for a rematch.
function scheduleRoomCleanup(io, roomCode, room) {
  clearTimeout(room._cleanupTimer);
  room._cleanupTimer = setTimeout(() => {
    room._cleanupTimer = null;
    if (rooms.get(roomCode) !== room || room.status !== "finished") return;
    rooms.delete(roomCode);
    console.log(`[Socket] Room ${roomCode} cleaned up`);
    broadcastRoomListUpdate(io);
  }, 60000);
}

export async function endGame(io, roomCode, room) {
  if (room.status === "finished") return; // prevent double-trigger
  room.status  = "finished";
  room.endTime = Date.now();

  // Cancel any pending leaderboard broadcast
  clearTimeout(leaderboardTimers.get(roomCode));
  leaderboardTimers.delete(roomCode);

  // Clear all timers
  if (room._timerInterval) clearInterval(room._timerInterval);
  if (room._roundTimer)    { clearTimeout(room._roundTimer); room._roundTimer = null; }
  if (room._blitzTimers)   { room._blitzTimers.forEach(t => clearTimeout(t)); room._blitzTimers.clear(); }

  // Build final leaderboard
  const finalLeaderboard = room.players.map(p => {
    const perfectScore = p.finished && !p.eliminated &&
      (p.correctAnswers || 0) === room.questions.length && room.questions.length > 0;
    return {
      id:             p.id,
      name:           p.name,
      avatarUrl:      p.avatarUrl,
      score:          perfectScore ? p.score + 50 : p.score, // +50 for perfect accuracy
      currentQuestion: p.currentQuestion,
      correctAnswers: p.correctAnswers || 0,
      finished:       p.finished,
      eliminated:     p.eliminated || false,
      perfectScore,
      timeTaken:      p.finishTime ? Math.floor((p.finishTime - room.startTime) / 1000) : null,
    };
  }).sort((a, b) => {
    if (a.eliminated !== b.eliminated) return a.eliminated ? 1 : -1;
    if (b.score !== a.score) return b.score - a.score;
    if (a.timeTaken === null && b.timeTaken === null) return 0;
    if (a.timeTaken === null) return 1;
    if (b.timeTaken === null) return -1;
    return a.timeTaken - b.timeTaken;
  });

  const activePlayers = finalLeaderboard.filter(p => !p.eliminated && p.finished);
  const isDraw = activePlayers.length >= 2 && activePlayers[0].score === activePlayers[1].score;

  // Team scoring
  let teamScores = null;
  if (room.playerTeam) {
    teamScores = { 0: 0, 1: 0 };
    finalLeaderboard.forEach(p => {
      const team = room.playerTeam[p.id];
      if (team === 0 || team === 1) teamScores[team] += p.score;
    });
    const winningTeam = teamScores[0] > teamScores[1] ? 0 : teamScores[1] > teamScores[0] ? 1 : null;
    if (winningTeam !== null) {
      finalLeaderboard.forEach(p => {
        if (room.playerTeam[p.id] === winningTeam && p.finished && !p.eliminated) {
          p.score += 15;
          p.teamWinBonus = true;
        }
      });
      teamScores[winningTeam] += finalLeaderboard.filter(p => room.playerTeam[p.id] === winningTeam && p.teamWinBonus).length * 15;
    }
  }

  // A match is only ranked when it started with 2+ players. Solo games (any
  // mode) can't award XP or count as wins, otherwise wins could be farmed.
  // startPlayerCount is fixed at launch so a legit opponent leaving mid-game
  // doesn't make the match unranked.
  const startPlayerCount = room.startPlayerCount ?? finalLeaderboard.length;
  const unranked = room.gameMode === "practice" ? "practice" : startPlayerCount < 2 ? "solo" : null;

  io.to(roomCode).emit("gameOver", { leaderboard: finalLeaderboard, playerTeam: room.playerTeam || null, teamScores, isDraw, unranked });

  // Unranked (practice or solo) — skip XP and DB, clean up quickly
  if (unranked) {
    scheduleRoomCleanup(io, roomCode, room);
    return;
  }

  const xpByPlayer = await payPlayers(io, finalLeaderboard, room, isDraw);

  try {
    // Remove any existing DNF records for these players (reconnect scenario)
    await CompetitionResult.deleteMany({
      roomCode,
      userId: { $in: finalLeaderboard.map(p => p.id) },
      status: "dnf",
    });

    const topScore    = finalLeaderboard[0]?.score ?? 0;

    const results = finalLeaderboard.map((p, index) => {
      const isCompleted = p.finished && !p.eliminated;
      return {
        userId:        p.id,
        roomCode,
        category:      room.category,
        challengeMode: room.challengeMode || "classic",
        difficulty:    room.difficulty,
        rank:          isCompleted ? placementOf(p, index, topScore, isDraw) + 1 : null,
        score:         p.score || 0,
        xpAwarded:     xpByPlayer.get(String(p.id)) || 0,
        status:        isCompleted ? "completed" : "dnf",
      };
    });

    if (results.length > 0) {
      await CompetitionResult.insertMany(results);
      console.log(`[Result] Saved ${results.length} results for room ${roomCode}`);
    }
  } catch (err) {
    console.error("Error saving game results:", err);
  }

  scheduleRoomCleanup(io, roomCode, room);
}

// Placement 0 is first. Everyone tied for the top in a draw counts as first.
const placementOf = (entry, index, topScore, isDraw) => (isDraw && entry.score === topScore ? 0 : index);

/** Pay every player who took part. @returns {Promise<Map<string, number>>} XP per player id */
async function payPlayers(io, leaderboard, room, isDraw) {
  const topScore = leaderboard[0]?.score ?? 0;
  const xpByPlayer = new Map();

  await Promise.all(leaderboard.map(async (entry, index) => {
    if (!entry.finished) return; // ran out of time or left
    try {
      const { user, rewards } = await recordActivity(
        entry.id,
        {
          type: "match",
          placement: placementOf(entry, index, topScore, isDraw),
          // Players knocked out in Survival took part, so they get the base XP
          score: entry.eliminated ? 0 : entry.score,
          totalPlayers: leaderboard.length,
          perfect: entry.perfectScore,
        },
        { key: `match:${room.roomCode}:${room.startTime}` },
      );
      if (!rewards) return;
      xpByPlayer.set(String(entry.id), rewards.lines[0].xp);

      const socketId = room.players.find((p) => String(p.id) === String(entry.id))?.socketId;
      if (socketId) io.to(socketId).emit("rewardsEarned", { rewards, user: playerState(user) });
    } catch (err) {
      console.error(`[Socket] Error awarding XP for ${entry.name}:`, err);
    }
  }));
  return xpByPlayer;
}
