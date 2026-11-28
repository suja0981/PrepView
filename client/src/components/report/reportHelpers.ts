export function formatSeconds(s: number): string {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return m > 0 ? `${m}m ${sec}s` : `${sec}s`;
}

export function scoreColor(score: number): string {
  const pct = score * 10;
  return pct >= 70 ? "text-success" : pct >= 50 ? "text-warning" : "text-destructive";
}

export function computeInterviewDuration(startedAt?: string | null, endedAt?: string | null): string | null {
  if (!startedAt || !endedAt) return null;
  const diffMs = new Date(endedAt).getTime() - new Date(startedAt).getTime();
  if (diffMs <= 0) return null;
  return formatSeconds(Math.round(diffMs / 1000));
}
