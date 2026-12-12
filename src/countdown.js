// Hero countdown with CSS-3D flip cards, live camp status and .ics download.
import { EVENT } from './config.js';
import { getCampState, splitDuration, START_MS } from './time.js';

const UNITS = [
  { key: 'days', label: 'Days' },
  { key: 'hours', label: 'Hours' },
  { key: 'minutes', label: 'Minutes' },
  { key: 'seconds', label: 'Seconds' }
];

const pad = (n, len = 2) => String(n).padStart(len, '0');

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

function half(cls, value) {
  const h = el('span', `flip__half ${cls}`);
  h.setAttribute('aria-hidden', 'true');
  h.append(el('span', 'flip__num', value));
  return h;
}

class FlipCard {
  constructor(label, reduceMotion) {
    this.reduceMotion = reduceMotion;
    this.value = '00';
    this.root = el('div', 'cd-unit');
    this.card = el('div', 'flip');
    this.top = half('flip__top', '00');
    this.bottom = half('flip__bottom', '00');
    this.leafTop = half('flip__leaf flip__leaf--top', '00');
    this.leafBottom = half('flip__leaf flip__leaf--bottom', '00');
    this.card.append(this.top, this.bottom, this.leafTop, this.leafBottom, el('span', 'flip__hinge'));
    this.root.append(this.card, el('span', 'cd-label', label));
    this.anims = [];
  }

  set(next) {
    if (next === this.value) return;
    const prev = this.value;
    this.value = next;
    const txt = (h, v) => (h.firstChild.textContent = v);
    if (this.reduceMotion || document.hidden || typeof this.card.animate !== 'function') {
      [this.top, this.bottom, this.leafTop, this.leafBottom].forEach((h) => txt(h, next));
      return;
    }
    this.anims.forEach((a) => a.cancel());
    txt(this.top, next);
    txt(this.bottom, prev);
    txt(this.leafTop, prev);
    txt(this.leafBottom, next);
    const a1 = this.leafTop.animate(
      [{ transform: 'rotateX(0deg)' }, { transform: 'rotateX(-90deg)' }],
      { duration: 280, easing: 'cubic-bezier(.55,.06,.68,.19)', fill: 'both' }
    );
    const a2 = this.leafBottom.animate(
      [{ transform: 'rotateX(90deg)' }, { transform: 'rotateX(-8deg)', offset: 0.75 }, { transform: 'rotateX(0deg)' }],
      { duration: 360, delay: 280, easing: 'cubic-bezier(.22,.61,.36,1)', fill: 'both' }
    );
    const glow = this.card.animate(
      [{ boxShadow: 'var(--flip-shadow), 0 0 0 rgba(246,185,50,0)' }, { boxShadow: 'var(--flip-shadow), 0 0 26px rgba(246,185,50,.45)' }, { boxShadow: 'var(--flip-shadow), 0 0 0 rgba(246,185,50,0)' }],
      { duration: 640, easing: 'ease-out' }
    );
    this.anims = [a1, a2, glow];
    a2.finished.then(() => txt(this.bottom, next)).catch(() => {});
  }
}

export function initCountdown({ now, reduceMotion }) {
  const wrap = document.getElementById('countdown');
  const grid = document.getElementById('countdown-cards');
  const status = document.getElementById('camp-status');
  const summary = document.getElementById('countdown-summary');
  if (!wrap || !grid) return { tick() {} };

  const cards = UNITS.map((u) => new FlipCard(u.label, reduceMotion));
  grid.replaceChildren(...cards.map((c) => c.root));

  let lastPhase = null;
  let lastSummaryMinute = null;

  function render() {
    const t = now();
    const s = getCampState(t);
    if (s.phase !== lastPhase) {
      lastPhase = s.phase;
      document.documentElement.dataset.phase = s.phase;
      wrap.hidden = s.phase !== 'before';
      status.hidden = s.phase === 'before';
    }
    if (s.phase === 'before') {
      cards[0].set(pad(s.days));
      cards[1].set(pad(s.hours));
      cards[2].set(pad(s.minutes));
      cards[3].set(pad(s.seconds));
      const minuteKey = Math.floor((START_MS - t) / 60000);
      if (minuteKey !== lastSummaryMinute) {
        lastSummaryMinute = minuteKey;
        const d = splitDuration(START_MS - t);
        const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
        summary.textContent = `${plural(d.days, 'day')}, ${plural(d.hours, 'hour')} and ${plural(d.minutes, 'minute')} until camp starts.`;
      }
    } else if (s.phase === 'during') {
      setStatus(`The camp is on — Day ${s.day}`, s.day === 1 ? 'Welcome, Chosen Youth! See what’s happening now in the program.' : 'Last day together — make it count! See what’s happening now in the program.');
      summary.textContent = `The camp is on — Day ${s.day}.`;
    } else {
      setStatus('Thank you, Chosen Youth!', 'Thank you to everyone who came, served and prayed. Keep being an example of the believers — come, grow, live your faith.');
      summary.textContent = 'The camp has ended. Thank you for joining us!';
    }
    return s;
  }

  let lastStatus = '';
  function setStatus(title, text) {
    const key = title + text;
    if (key === lastStatus) return;
    lastStatus = key;
    status.replaceChildren(el('strong', 'camp-status__title', title), el('span', 'camp-status__text', text));
  }

  // Calendar button
  document.getElementById('add-to-calendar')?.addEventListener('click', downloadIcs);

  return { tick: render };
}

// ---------------------------------------------------------------------------
// .ics (iCalendar) — generated in the browser, Asia/Manila times
// ---------------------------------------------------------------------------
function icsEscape(s) {
  return String(s).replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}
function fold(line) {
  // Fold at 73 chars (safe for the 75-octet limit with ASCII content)
  const out = [];
  let rest = line;
  while (rest.length > 73) {
    out.push(rest.slice(0, 73));
    rest = ' ' + rest.slice(73);
  }
  out.push(rest);
  return out.join('\r\n');
}
function localStamp(iso) {
  // "2026-12-22T07:00:00+08:00" -> "20261222T070000"
  return iso.slice(0, 19).replace(/[-:]/g, '');
}

export function buildIcs(nowMs = Date.now()) {
  const stamp = new Date(nowMs).toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const url = typeof location !== 'undefined' ? location.origin + location.pathname : '';
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//San Isidro Church of the Nazarene//Chosen Youth Teens Camp//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Manila',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0800',
    'TZOFFSETTO:+0800',
    'TZNAME:PST',
    'END:STANDARD',
    'END:VTIMEZONE',
    'BEGIN:VEVENT',
    'UID:chosen-youth-teens-camp-2026@san-isidro-nazarene',
    `DTSTAMP:${stamp}`,
    `DTSTART;TZID=Asia/Manila:${localStamp(EVENT.start)}`,
    `DTEND;TZID=Asia/Manila:${localStamp(EVENT.end)}`,
    `SUMMARY:${icsEscape('Teens Camp "Chosen Youth"')}`,
    `LOCATION:${icsEscape(EVENT.venue)}`,
    // ASCII only so line folding by character count stays within the 75-octet limit
    `DESCRIPTION:${icsEscape(`${EVENT.organizer}. Arrival 7:00-7:30 AM. Theme verse: 1 Timothy 4:12. Come - Grow - Live your faith.${url ? ` ${url}` : ''}`)}`,
    'BEGIN:VALARM',
    'ACTION:DISPLAY',
    'DESCRIPTION:Teens Camp "Chosen Youth" is tomorrow!',
    'TRIGGER:-P1D',
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR'
  ];
  return lines.map(fold).join('\r\n') + '\r\n';
}

function downloadIcs() {
  const blob = new Blob([buildIcs()], { type: 'text/calendar;charset=utf-8' });
  const href = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = href;
  a.download = 'chosen-youth-teens-camp-2026.ics';
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(href), 4000);
}
