// Program tabs (Day 1 | Day 2) + timeline, rendered from src/data/program.js.
// Highlights the current item automatically during the camp (Manila time).
import { PROGRAM } from './data/program.js';
import { flattenProgram, currentProgramItem, formatRange, START_MS, END_MS, DAY2_MS } from './time.js';

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = text;
  return e;
}

const MEAL_ICON = '<svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M7 2v9m-3-9v5a3 3 0 0 0 6 0V2M7 11v11M17 22V2c-2.5 1.5-4 4-4 8v4h4" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>';

export function initProgram({ now }) {
  const root = document.getElementById('program-app');
  if (!root) return { tick() {} };

  const flat = flattenProgram(PROGRAM);
  const rowFor = new Map();

  // --- Tabs -----------------------------------------------------------------
  const tablist = el('div', 'tabs');
  tablist.setAttribute('role', 'tablist');
  tablist.setAttribute('aria-label', 'Camp days');
  const thumb = el('span', 'tabs__thumb');
  thumb.setAttribute('aria-hidden', 'true');
  tablist.append(thumb);

  const tabs = [];
  const panels = [];

  PROGRAM.forEach((day, i) => {
    const tab = el('button', 'tabs__tab');
    tab.type = 'button';
    tab.id = `tab-${day.id}`;
    tab.setAttribute('role', 'tab');
    tab.setAttribute('aria-controls', `panel-${day.id}`);
    tab.append(el('span', 'tabs__day', day.label), el('span', 'tabs__date', day.shortDate));
    tab.addEventListener('click', () => select(i, true));
    tabs.push(tab);
    tablist.append(tab);

    const panel = el('div', 'day-panel');
    panel.id = `panel-${day.id}`;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', tab.id);
    panel.tabIndex = 0;

    const heading = el('h3', 'day-panel__title');
    heading.append(el('span', 'day-panel__label', day.label), el('span', 'day-panel__date', ` — ${day.dateLabel}`));
    panel.append(heading);

    for (const session of day.sessions) {
      const sec = el('section', 'session');
      const sid = `${day.id}-${session.name.toLowerCase().replace(/\s+/g, '-')}`;
      sec.setAttribute('aria-labelledby', sid);
      const h = el('h4', 'session__name', session.name);
      h.id = sid;
      const list = el('ol', 'timeline');
      for (const item of session.items) {
        const li = el('li', `tl-item${item.meal ? ' tl-item--meal' : ''}`);
        const time = el('time', 'tl-item__time', formatRange(item.start, item.end));
        time.dateTime = `${day.date}T${item.start}+08:00`;
        const body = el('div', 'tl-item__body');
        const title = el('span', 'tl-item__title');
        if (item.meal) title.insertAdjacentHTML('afterbegin', MEAL_ICON);
        title.append(document.createTextNode(item.title));
        body.append(title);
        if (item.detail) body.append(el('span', 'tl-item__detail', item.detail));
        if (item.speaker) {
          const sp = el('span', 'tl-item__speaker');
          sp.append(el('span', 'sr-only', 'Led by '), document.createTextNode(item.speaker));
          body.append(sp);
        }
        if (item.meal) body.append(el('span', 'tl-item__tag', 'Meal'));
        const now = el('span', 'tl-item__now', 'Now');
        now.hidden = true;
        li.append(el('span', 'tl-item__dot'), time, body, now);
        list.append(li);
        rowFor.set(item, li);
      }
      sec.append(h, list);
      panel.append(sec);
    }
    panels.push(panel);
  });

  root.replaceChildren(tablist, ...panels);

  let selected = -1;
  function select(i, focus = false) {
    if (i === selected) return;
    selected = i;
    tabs.forEach((t, j) => {
      const on = j === i;
      t.setAttribute('aria-selected', String(on));
      t.tabIndex = on ? 0 : -1;
      panels[j].hidden = !on;
    });
    tablist.style.setProperty('--tab-index', i);
    if (focus) tabs[i].focus();
    panels[i].querySelectorAll('[data-reveal]').forEach((n) => n.classList.add('is-visible'));
  }

  tablist.addEventListener('keydown', (e) => {
    const keys = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 };
    let next = null;
    if (e.key in keys) next = (selected + keys[e.key] + tabs.length) % tabs.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = tabs.length - 1;
    if (next != null) {
      e.preventDefault();
      select(next, true);
    }
  });

  // Start on Day 2 if it's already Day 2 (Manila time)
  const t0 = now();
  select(t0 >= DAY2_MS && t0 < END_MS + 86400000 ? 1 : 0);

  // --- Live highlight -------------------------------------------------------
  let currentLi = null;
  let userPicked = false;
  tabs.forEach((t) => t.addEventListener('click', () => (userPicked = true)));
  const liveNote = document.getElementById('program-live');

  function tick() {
    const t = now();
    const cur = t >= START_MS - 3600000 && t < END_MS + 3600000 ? currentProgramItem(flat, t) : null;
    const li = cur ? rowFor.get(cur.item) : null;
    if (li === currentLi) return;
    if (currentLi) {
      currentLi.classList.remove('is-current');
      currentLi.removeAttribute('aria-current');
      currentLi.querySelector('.tl-item__now').hidden = true;
    }
    currentLi = li;
    if (li) {
      li.classList.add('is-current');
      li.setAttribute('aria-current', 'time');
      li.querySelector('.tl-item__now').hidden = false;
      const dayIndex = PROGRAM.findIndex((d) => d.id === cur.dayId);
      if (!userPicked) select(dayIndex);
      if (liveNote) {
        liveNote.hidden = false;
        liveNote.textContent = `Happening now: ${cur.item.title} (${formatRange(cur.item.start, cur.item.end)})`;
      }
    } else if (liveNote) {
      liveNote.hidden = true;
      liveNote.textContent = '';
    }
  }
  tick();
  return { tick };
}
