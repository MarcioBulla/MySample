export const maxRampPoints = 40;

export function parseRampTime(value) {
  if (typeof value !== 'string' || !/^\d{2}:[0-5]\d:[0-5]\d$/.test(value)) return null;
  const [hours, minutes, seconds] = value.split(':').map(Number);
  return hours * 3600 + minutes * 60 + seconds;
}

export function parseRamp(value) {
  if (typeof value !== 'string' || value.length > 4000) return null;
  let points;
  try { points = JSON.parse(value); } catch { return null; }
  if (!Array.isArray(points) || points.length > maxRampPoints) return null;
  let previous = -1;
  for (const point of points) {
    const time = parseRampTime(point?.time);
    if (time === null || time <= previous || !Number.isFinite(point?.temperature) || point.temperature < -273.15 || point.temperature > 10000) return null;
    previous = time;
  }
  return points.map(({ time, temperature }) => ({ time, temperature }));
}

// Relative input only. Stored absolute times always use HH:MM:SS.
export function parseRampDuration(input) {
  if (typeof input !== 'string' || input.length > 64) return null;
  const value = input.trim().toLowerCase();
  const clock = /^(\d+)(?::([0-5]\d))?(?::([0-5]\d))?$/.exec(value);
  let seconds = 0;
  if (clock) {
    for (const part of clock.slice(1)) {
      if (part !== undefined) seconds = seconds * 60 + Number(part);
    }
  } else {
    const parts = value.split(/\s*[+:]\s*|\s+/);
    let previous = Infinity;
    for (const part of parts) {
      const match = /^(\d+)([hms])$/.exec(part);
      if (!match) return null;
      const factor = { h: 3600, m: 60, s: 1 }[match[2]];
      if (factor >= previous) return null;
      seconds += Number(match[1]) * factor;
      previous = factor;
    }
  }
  return seconds < 360000 ? seconds : null;
}
