// A run: three bottle rounds, a timer that only runs while a bottle is
// open, a 5 s penalty per wrong pick, and give-ups. Pure logic, so the
// scoring rules can be tested without a browser. Times are in ms.

export const PENALTY_MS = 5000;

export function newRun(day) {
  return {
    dateKey: day.dateKey,
    current: 0,
    finished: false,
    rounds: day.bottles.map((answer) => ({ answer, elapsed: 0, penalty: 0, wrong: [], solved: null, openedAt: null })),
  };
}

export function openBottle(run, i, now) {
  const r = run.rounds[i];
  run.current = i;
  if (r.solved === null && r.openedAt === null) r.openedAt = now;
}

function stop(r, now) {
  if (r.openedAt !== null) {
    r.elapsed += now - r.openedAt;
    r.openedAt = null;
  }
}

// Returns 'correct', 'wrong' or 'closed' (the round is not open).
export function pick(run, countryId, now) {
  const r = run.rounds[run.current];
  if (r.solved !== null || r.openedAt === null) return 'closed';
  if (countryId === r.answer) {
    stop(r, now);
    r.solved = true;
    return 'correct';
  }
  r.penalty += PENALTY_MS;
  r.wrong.push(countryId);
  return 'wrong';
}

export function giveUp(run, now) {
  const r = run.rounds[run.current];
  if (r.solved !== null) return false;
  stop(r, now);
  r.solved = false;
  return true;
}

// Pause the open round (for saving or leaving the page) without closing it.
export function pauseRound(run, now) {
  const r = run.rounds[run.current];
  if (r && r.solved === null) stop(r, now);
}

export function roundTime(r, now) {
  return r.elapsed + (r.openedAt !== null ? now - r.openedAt : 0) + r.penalty;
}

export function totalTime(run, now) {
  return run.rounds.reduce((s, r) => s + roundTime(r, now), 0);
}

export function allSolved(run) {
  return run.rounds.every((r) => r.solved === true);
}

export function isTimerRunning(run) {
  return run.rounds.some((r) => r.openedAt !== null);
}

export function formatTime(ms) {
  const s = Math.max(0, ms) / 1000;
  const m = Math.floor(s / 60);
  const rest = s - m * 60;
  return `${m}:${rest.toFixed(1).padStart(4, '0')}`;
}

export function summary(run) {
  return {
    total: totalTime(run, 0),
    solved: run.rounds.map((r) => r.solved === true),
    arrived: allSolved(run),
    rounds: run.rounds.map((r) => ({ answer: r.answer, time: r.elapsed, penalty: r.penalty, wrong: r.wrong.length, solved: r.solved === true })),
  };
}
