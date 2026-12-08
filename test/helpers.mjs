import { makeDay } from '../src/day.js';
export const N = Number(process.env.SEEDS || 50);
// 50 consecutive days from a fixed start: every test sees the same days.
export function days(n = N, start = [2027, 0, 1]) {
  const out = [];
  for (let i = 0; i < n; i++) {
    const d = new Date(start[0], start[1], start[2] + i, 12);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    out.push(makeDay(key));
  }
  return out;
}
