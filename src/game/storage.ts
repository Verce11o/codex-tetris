const HIGH_SCORE_KEY = "tetris3d.highScore";

export function readHighScore(): number {
  try {
    const raw = window.localStorage.getItem(HIGH_SCORE_KEY);
    const value = raw === null ? 0 : Number(raw);

    return Number.isFinite(value) && value > 0 ? Math.floor(value) : 0;
  } catch {
    return 0;
  }
}

export function saveHighScore(score: number): number {
  const current = readHighScore();
  const next = Math.max(current, Math.floor(score));

  try {
    window.localStorage.setItem(HIGH_SCORE_KEY, String(next));
  } catch {
    return next;
  }

  return next;
}
