// Run with: npm test   (Node's built-in test runner, no extra dependencies)
import test from 'node:test';
import assert from 'node:assert/strict';
import { getCampState, nowOffsetFromSearch, flattenProgram, currentProgramItem, formatRange } from '../src/time.js';
import { PROGRAM } from '../src/data/program.js';

const at = (iso) => Date.parse(iso);

test('before the camp: countdown to Dec 22, 7:00 AM Manila', () => {
  const s = getCampState(at('2026-12-12T22:00:00+08:00'));
  assert.equal(s.phase, 'before');
  assert.deepEqual([s.days, s.hours, s.minutes, s.seconds], [9, 9, 0, 0]);
  const s2 = getCampState(at('2026-12-22T06:59:59+08:00'));
  assert.deepEqual([s2.phase, s2.days, s2.hours, s2.minutes, s2.seconds], ['before', 0, 0, 0, 1]);
});

test('during Day 1', () => {
  assert.deepEqual(getCampState(at('2026-12-22T07:00:00+08:00')), { phase: 'during', day: 1 });
  assert.deepEqual(getCampState(at('2026-12-22T23:59:00+08:00')), { phase: 'during', day: 1 });
});

test('during Day 2', () => {
  assert.deepEqual(getCampState(at('2026-12-23T00:00:00+08:00')), { phase: 'during', day: 2 });
  assert.deepEqual(getCampState(at('2026-12-23T16:29:59+08:00')), { phase: 'during', day: 2 });
});

test('after the camp', () => {
  assert.equal(getCampState(at('2026-12-23T16:30:00+08:00')).phase, 'after');
  assert.equal(getCampState(at('2027-01-05T10:00:00+08:00')).phase, 'after');
});

test('timezone independence: same instant expressed in UTC', () => {
  assert.deepEqual(getCampState(at('2026-12-22T01:00:00Z')), { phase: 'during', day: 1 }); // 9:00 AM Manila
  assert.equal(getCampState(at('2026-12-21T22:59:59Z')).phase, 'before'); // 6:59:59 AM Manila
});

test('?now= override parsing (including "+" decoded as space)', () => {
  const real = at('2026-12-12T12:00:00+08:00');
  assert.equal(nowOffsetFromSearch('?now=2026-12-22T09:00:00%2B08:00', real) + real, at('2026-12-22T09:00:00+08:00'));
  assert.equal(nowOffsetFromSearch('?now=2026-12-22T09:00:00+08:00', real) + real, at('2026-12-22T09:00:00+08:00'));
  assert.equal(nowOffsetFromSearch('?now=garbage', real), 0);
  assert.equal(nowOffsetFromSearch('', real), 0);
});

test('program highlight picks the right item', () => {
  const flat = flattenProgram(PROGRAM);
  assert.equal(currentProgramItem(flat, at('2026-12-22T09:00:00+08:00')).item.title, 'Ice Breaker');
  assert.equal(currentProgramItem(flat, at('2026-12-22T12:30:00+08:00')).item.title, 'Lunch');
  assert.equal(currentProgramItem(flat, at('2026-12-22T23:30:00+08:00')).item.title, 'Lights Off');
  assert.equal(currentProgramItem(flat, at('2026-12-23T04:20:00+08:00')).item.title, 'Lights On');
  assert.equal(currentProgramItem(flat, at('2026-12-23T14:45:00+08:00')).item.title, 'Verse Choir Presentation');
  assert.equal(currentProgramItem(flat, at('2026-12-23T16:40:00+08:00')).item.title, 'Home Bound');
  assert.equal(currentProgramItem(flat, at('2026-12-22T17:50:00+08:00')), null); // gap before dinner
  assert.equal(currentProgramItem(flat, at('2026-12-21T09:00:00+08:00')), null);
});

test('time range labels', () => {
  assert.equal(formatRange('08:00', '08:15'), '8:00–8:15 AM');
  assert.equal(formatRange('11:00', '12:00'), '11:00 AM–12:00 PM');
  assert.equal(formatRange('12:00', '13:00'), '12:00–1:00 PM');
  assert.equal(formatRange('22:00'), '10:00 PM');
});

test('.ics calendar file uses Asia/Manila times', async () => {
  const { buildIcs } = await import('../src/countdown.js');
  const ics = buildIcs(Date.parse('2026-12-12T00:00:00Z'));
  assert.match(ics, /DTSTART;TZID=Asia\/Manila:20261222T070000\r\n/);
  assert.match(ics, /DTEND;TZID=Asia\/Manila:20261223T163000\r\n/);
  assert.match(ics, /TZOFFSETTO:\+0800/);
  assert.match(ics, /LOCATION:San Isidro Church of the Nazarene/);
  for (const line of ics.split('\r\n')) assert.ok(Buffer.byteLength(line) <= 75, `line too long: ${line}`);
});
