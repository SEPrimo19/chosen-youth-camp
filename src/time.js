// Pure time helpers (no DOM) — shared by the countdown and the program,
// and unit-tested in tests/time.test.js.
import { EVENT } from './config.js';

export const START_MS = Date.parse(EVENT.start);
export const END_MS = Date.parse(EVENT.end);
export const DAY2_MS = Date.parse(EVENT.day2);

/**
 * Parse a `?now=` override (e.g. ?now=2026-12-22T09:00:00+08:00) and return
 * the offset in ms to add to the real clock, or 0 if absent/invalid.
 * Note: a literal "+" in a query string decodes to a space, so we restore it.
 */
export function nowOffsetFromSearch(search, realNow = Date.now()) {
  try {
    const raw = new URLSearchParams(search).get('now');
    if (!raw) return 0;
    const fixed = raw.trim().replace(/ (\d\d:?\d\d)$/, '+$1');
    const t = Date.parse(fixed);
    return Number.isFinite(t) ? t - realNow : 0;
  } catch {
    return 0;
  }
}

/** Camp phase at a given instant. */
export function getCampState(now) {
  if (now < START_MS) {
    return { phase: 'before', ...splitDuration(START_MS - now) };
  }
  if (now < END_MS) {
    return { phase: 'during', day: now < DAY2_MS ? 1 : 2 };
  }
  return { phase: 'after' };
}

export function splitDuration(ms) {
  const total = Math.max(0, Math.floor(ms / 1000));
  return {
    days: Math.floor(total / 86400),
    hours: Math.floor((total % 86400) / 3600),
    minutes: Math.floor((total % 3600) / 60),
    seconds: total % 60
  };
}

/** Absolute timestamp of a program time ("HH:MM") on a date ("YYYY-MM-DD"), Manila time. */
export function manilaTime(date, hhmm) {
  return Date.parse(`${date}T${hhmm}:00+08:00`);
}

/**
 * Flatten the program into items with absolute [startMs, endMs).
 * Items without an end last until the next item starts (or 30 min if last).
 */
export function flattenProgram(program) {
  const flat = [];
  for (const day of program) {
    for (const session of day.sessions) {
      for (const item of session.items) {
        flat.push({ item, dayId: day.id, startMs: manilaTime(day.date, item.start), endMs: item.end ? manilaTime(day.date, item.end) : null });
      }
    }
  }
  flat.sort((a, b) => a.startMs - b.startMs);
  flat.forEach((f, i) => {
    if (f.endMs == null) f.endMs = i + 1 < flat.length ? flat[i + 1].startMs : f.startMs + 30 * 60 * 1000;
  });
  return flat;
}

/** The program entry happening at `now`, or null. */
export function currentProgramItem(flat, now) {
  return flat.find((f) => now >= f.startMs && now < f.endMs) || null;
}

/** "8:00 AM" style label from "08:00". */
export function formatClock(hhmm, withMeridiem = true) {
  const [h, m] = hhmm.split(':').map(Number);
  const mer = h < 12 ? 'AM' : 'PM';
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, '0')}${withMeridiem ? ` ${mer}` : ''}`;
}

/** "8:00–8:15 AM", "11:00 AM–12:00 PM", or "10:00 PM". */
export function formatRange(start, end) {
  if (!end) return formatClock(start);
  const sameMer = Number(start.split(':')[0]) < 12 === Number(end.split(':')[0]) < 12;
  return sameMer ? `${formatClock(start, false)}–${formatClock(end)}` : `${formatClock(start)}–${formatClock(end)}`;
}
