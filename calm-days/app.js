/* Calm Days — a daily log of calm days and temper tantrums for Dad, Julien and Lucas.
 * Each day, each person is either "None today" (a calm day) or has one or more tantrums, each with a time,
 * how big it was, how long it lasted, what set it off, what helped and notes. Days nobody logged stay blank
 * and are left out of every percentage, so a forgotten day never counts as a calm one.
 * The Patterns tab shows frequency, a weekly chart, whether the boys' tantrums go up on Dad's tantrum days
 * (and the day after), who tends to go first, and time-of-day, day-of-week and trigger breakdowns.
 * Saved on this phone in localStorage, and shared between our phones by family-sync.js once signed in. */
(() => {
  'use strict';

  // ---------- Config ----------
  const STORE_KEY = 'calm-days-v1';
  const OLD_KEY = 'tantrum-tracker-v1'; // the app's first name; read once if there's nothing under the new key
  const ADULT = 'dad';
  const KIDS = ['julien', 'lucas'];
  const PEOPLE = [
    { id: 'dad', name: 'Dad' },
    { id: 'julien', name: 'Julien' },
    { id: 'lucas', name: 'Lucas' },
  ];
  const LEVELS = [
    { n: 1, name: 'Small', hint: 'Brief: snapping, whining or sulking, over quickly.' },
    { n: 2, name: 'Medium', hint: 'Yelling or crying, took a few minutes to settle.' },
    { n: 3, name: 'Big', hint: 'Long or loud, or throwing, hitting, slamming or saying hurtful things.' },
  ];
  const LENGTHS = [
    { m: 3, name: 'Under 5 min' },
    { m: 10, name: '5–15 min' },
    { m: 22, name: '15–30 min' },
    { m: 45, name: '30+ min' },
  ];
  const TRIGGERS = {
    dad: ['Work stress', 'Tired', 'Kids not listening', 'Kids fighting', 'Running late', 'Noise or mess', 'Hungry', 'Money', 'Driving'],
    kid: ['Tired', 'Hungry', 'Told no', 'Screen time ending', 'Brother', 'Transitions', 'Bedtime', 'Homework', 'Getting ready to leave', 'Wanted attention'],
  };
  const HELPED = ['Space or time alone', 'Hug or comfort', 'Calm voice', 'Talking it through', 'Distraction', 'Food or a snack', 'A consequence', 'Apology afterwards', 'Nothing helped'];
  const TOD = [
    { name: 'Morning', sub: 'before noon', from: 0, to: 12 },
    { name: 'Afternoon', sub: '12–5 pm', from: 12, to: 17 },
    { name: 'Evening', sub: '5–8 pm', from: 17, to: 20 },
    { name: 'Bedtime', sub: 'after 8 pm', from: 20, to: 24 },
  ];
  const DOW = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

  // ---------- Dates (local, YYYY-MM-DD) ----------
  const pad = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => iso(new Date());
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return iso(d); };
  const monday = s => { const d = parse(s); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return iso(d); };
  const dayDiff = (a, b) => Math.round((parse(b) - parse(a)) / 86400000);
  const fmtDay = (s, opts) => parse(s).toLocaleDateString(undefined, opts || { weekday: 'long', month: 'long', day: 'numeric' });
  const fmtShort = s => parse(s).toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
  const fmtTime = t => { if (!t) return ''; const [h, m] = t.split(':').map(Number); const d = new Date(2000, 0, 1, h, m); return d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' }); };
  const nowTime = () => { const d = new Date(); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
  const mins = t => { const [h, m] = (t || '0:0').split(':').map(Number); return h * 60 + m; };

  const $ = id => document.getElementById(id);
  const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const pct = (a, b) => b ? Math.round(100 * a / b) : 0;

  // ---------- State ----------
  // days: { 'YYYY-MM-DD': { dad: { calm: true } | { items: [ { id, t, lvl, len, trig: [], help: [], note } ] } } }
  // extraTrig: triggers someone typed in, per person, so they show up as chips next time.
  function freshState() {
    return { version: 1, people: PEOPLE.map(p => ({ ...p })), days: {}, extraTrig: { dad: [], julien: [], lucas: [] } };
  }
  function load() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || localStorage.getItem(OLD_KEY) || 'null');
      if (raw && raw.days && typeof raw.days === 'object') {
        const s = Object.assign(freshState(), raw);
        s.people = PEOPLE.map(p => Object.assign({ ...p }, (raw.people || []).find(x => x.id === p.id) || {}));
        s.extraTrig = Object.assign({ dad: [], julien: [], lucas: [] }, raw.extraTrig || {});
        return s;
      }
    } catch (e) { /* start fresh */ }
    return freshState();
  }
  let state = load();
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); }
    catch (e) { toast('Couldn’t save on this phone. Is storage full?'); }
    if (window.FamilySync) FamilySync.changed(STORE_KEY);
  }

  const person = id => state.people.find(p => p.id === id);
  const pname = id => (person(id) || {}).name || id;
  const pcolor = id => `var(--p-${id})`;
  const entry = (d, id) => (state.days[d] || {})[id];
  const items = (d, id) => { const e = entry(d, id); return (e && Array.isArray(e.items)) ? e.items : []; };
  // 'storm' (had a tantrum), 'calm' (logged as none) or null (not logged)
  const status = (d, id) => { const e = entry(d, id); if (!e) return null; if (Array.isArray(e.items) && e.items.length) return 'storm'; return e.calm ? 'calm' : null; };
  function setEntry(d, id, val) {
    if (!state.days[d]) state.days[d] = {};
    if (val) state.days[d][id] = val; else delete state.days[d][id];
    if (!Object.keys(state.days[d]).length) delete state.days[d];
  }
  const firstDay = () => Object.keys(state.days).sort()[0] || today();

  // ---------- Tabs ----------
  let tab = 'log';
  $('tabs').onclick = e => {
    const b = e.target.closest('button[data-tab]'); if (!b) return;
    tab = b.dataset.tab; render(); window.scrollTo(0, 0);
  };

  // ---------- Log tab ----------
  let day = today();
  $('prevDay').onclick = () => { day = addDays(day, -1); render(); };
  $('nextDay').onclick = () => { if (day < today()) { day = addDays(day, 1); render(); } };

  function entryHTML(it, id, withDay) {
    const lv = LEVELS.find(l => l.n === it.lvl) || LEVELS[0];
    const len = LENGTHS.find(l => l.m === it.len);
    const meta = [len && len.name, (it.trig || []).join(', '), (it.help || []).length ? 'Helped: ' + it.help.join(', ') : ''].filter(Boolean).join(' · ');
    return `<button type="button" class="entry" style="--pc:${pcolor(id)}" data-edit="${esc(it.id)}" data-who="${id}" data-day="${esc(withDay || day)}">
      <span class="eh">${withDay ? `<b>${esc(pname(id))}</b> <span class="em">${esc(fmtDay(withDay, { weekday: 'short', month: 'short', day: 'numeric' }))}</span>` : ''}<span class="et">${esc(fmtTime(it.t)) || 'No time'}</span><span class="lvl l${lv.n}">${lv.name}</span></span>
      ${meta ? `<span class="em">${esc(meta)}</span>` : ''}
      ${it.note ? `<span class="en">${esc(it.note)}</span>` : ''}
    </button>`;
  }

  function renderLog() {
    const t = today();
    $('dayLabel').textContent = day === t ? 'Today' : day === addDays(t, -1) ? 'Yesterday' : fmtDay(day, { weekday: 'long' });
    $('daySub').textContent = fmtDay(day, { month: 'long', day: 'numeric', year: day.slice(0, 4) === t.slice(0, 4) ? undefined : 'numeric' });
    $('nextDay').disabled = day >= t;
    $('people').innerHTML = state.people.map(p => {
      const st = status(day, p.id), its = items(day, p.id).slice().sort((a, b) => (a.t || '').localeCompare(b.t || ''));
      const label = st === 'storm' ? (its.length === 1 ? '1 tantrum' : `${its.length} tantrums`) : st === 'calm' ? 'None today ✓' : 'Not logged yet';
      return `<article class="person" style="--pc:${pcolor(p.id)}">
        <div class="phd"><span class="swatch"></span><span class="pname">${esc(p.name)}</span><span class="status ${st || ''}">${label}</span></div>
        ${its.length ? `<ul class="entries">${its.map(it => `<li>${entryHTML(it, p.id)}</li>`).join('')}</ul>` : ''}
        <div class="pbtns">
          ${its.length ? '<span></span>' : `<button type="button" class="btn ghost" data-calm="${p.id}" aria-pressed="${st === 'calm'}">${st === 'calm' ? '✓ None today' : 'None today'}</button>`}
          <button type="button" class="btn" data-add="${p.id}">+ Tantrum</button>
        </div>
      </article>`;
    }).join('');
    const unlogged = state.people.filter(p => !status(day, p.id));
    $('allCalm').hidden = unlogged.length < 2;
    $('allCalm').textContent = unlogged.length === state.people.length ? 'Good day: none for anyone' : `None for ${unlogged.map(p => p.name).join(' and ')}`;
    // Last 7 days, ending today
    const days = Array.from({ length: 7 }, (_, i) => addDays(t, i - 6));
    $('weekStrip').innerHTML = days.map(d => `<button type="button" class="wd${d === day ? ' sel' : ''}" data-go="${d}" aria-label="${esc(fmtDay(d))}">
      <span class="dn">${fmtDay(d, { weekday: 'short' })}</span><span class="dd">${parse(d).getDate()}</span>${marks(d)}</button>`).join('');
  }
  function marks(d) {
    return `<span class="marks">${state.people.map(p => {
      const st = status(d, p.id), n = items(d, p.id).length;
      return `<i class="mk ${st || 'none'}${n > 1 ? ' many' : ''}" style="--pc:${pcolor(p.id)}" title="${esc(p.name)}">${n > 1 ? n : ''}</i>`;
    }).join('')}</span>`;
  }

  $('people').onclick = e => {
    const c = e.target.closest('[data-calm]'), a = e.target.closest('[data-add]'), ed = e.target.closest('[data-edit]');
    if (c) { const id = c.dataset.calm; setEntry(day, id, status(day, id) === 'calm' ? null : { calm: true }); save(); render(); }
    else if (a) openSheet(a.dataset.add, day, null);
    else if (ed) openSheet(ed.dataset.who, ed.dataset.day, ed.dataset.edit);
  };
  $('allCalm').onclick = () => {
    state.people.forEach(p => { if (!status(day, p.id)) setEntry(day, p.id, { calm: true }); });
    save(); render(); toast('Logged as a calm day.');
  };
  $('weekStrip').onclick = e => { const b = e.target.closest('[data-go]'); if (b) { day = b.dataset.go; render(); } };

  // ---------- Add / edit sheet ----------
  let edit = null; // { who, d, id, lvl, len, trig:Set, help:Set }
  function trigList(who) {
    const base = who === ADULT ? TRIGGERS.dad : TRIGGERS.kid;
    return base.concat((state.extraTrig[who] || []).filter(x => base.indexOf(x) < 0));
  }
  function openSheet(who, d, id) {
    const it = id ? items(d, who).find(x => x.id === id) : null;
    edit = { who, d, id: it ? it.id : null, lvl: it ? it.lvl : 0, len: it ? it.len : 0, trig: new Set(it ? it.trig : []), help: new Set(it ? it.help : []) };
    $('sheetTitle').innerHTML = `<span class="swatch" style="--pc:${pcolor(who)}"></span>${esc(pname(who))}${it ? '' : ': new tantrum'}`;
    $('tTime').value = it ? (it.t || '') : (d === today() ? nowTime() : '');
    $('tNote').value = it ? (it.note || '') : '';
    $('newTrig').value = '';
    $('tDel').hidden = !it;
    drawSheet();
    $('sheet').hidden = false;
    document.body.style.overflow = 'hidden';
  }
  function closeSheet() { $('sheet').hidden = true; document.body.style.overflow = ''; edit = null; }
  function drawSheet() {
    const tl = trigList(edit.who).concat([...edit.trig].filter(x => trigList(edit.who).indexOf(x) < 0));
    $('tLevel').innerHTML = LEVELS.map(l => `<button type="button" data-lvl="${l.n}" aria-pressed="${edit.lvl === l.n}">${l.name}</button>`).join('');
    $('levelHint').textContent = (LEVELS.find(l => l.n === edit.lvl) || { hint: 'Pick one.' }).hint;
    $('tLen').innerHTML = LENGTHS.map(l => `<button type="button" data-len="${l.m}" aria-pressed="${edit.len === l.m}">${l.name}</button>`).join('');
    $('tTrig').innerHTML = tl.map(x => `<button type="button" data-trig="${esc(x)}" aria-pressed="${edit.trig.has(x)}">${esc(x)}</button>`).join('');
    $('tHelp').innerHTML = HELPED.map(x => `<button type="button" data-help="${esc(x)}" aria-pressed="${edit.help.has(x)}">${esc(x)}</button>`).join('');
  }
  $('tLevel').onclick = e => { const b = e.target.closest('[data-lvl]'); if (b) { edit.lvl = +b.dataset.lvl; drawSheet(); } };
  $('tLen').onclick = e => { const b = e.target.closest('[data-len]'); if (b) { const m = +b.dataset.len; edit.len = edit.len === m ? 0 : m; drawSheet(); } };
  $('tTrig').onclick = e => { const b = e.target.closest('[data-trig]'); if (b) { const x = b.dataset.trig; edit.trig.has(x) ? edit.trig.delete(x) : edit.trig.add(x); drawSheet(); } };
  $('tHelp').onclick = e => { const b = e.target.closest('[data-help]'); if (b) { const x = b.dataset.help; edit.help.has(x) ? edit.help.delete(x) : edit.help.add(x); drawSheet(); } };
  function addTrig() {
    const x = $('newTrig').value.trim().replace(/\s+/g, ' '); if (!x) return;
    const list = state.extraTrig[edit.who] || (state.extraTrig[edit.who] = []);
    if (trigList(edit.who).indexOf(x) < 0) list.push(x);
    edit.trig.add(x); $('newTrig').value = ''; drawSheet();
  }
  $('addTrig').onclick = addTrig;
  $('newTrig').onkeydown = e => { if (e.key === 'Enter') { e.preventDefault(); addTrig(); } };
  $('sheetClose').onclick = closeSheet;
  $('sheet').onclick = e => { if (e.target === $('sheet')) closeSheet(); };
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('sheet').hidden) closeSheet(); });
  $('tForm').onsubmit = e => {
    e.preventDefault();
    if (!edit.lvl) { toast('Pick how big it was.'); return; }
    const it = { id: edit.id || uid(), t: $('tTime').value, lvl: edit.lvl, len: edit.len || 0, trig: [...edit.trig], help: [...edit.help], note: $('tNote').value.trim() };
    const list = items(edit.d, edit.who).filter(x => x.id !== it.id).concat([it]);
    setEntry(edit.d, edit.who, { calm: false, items: list });
    save(); closeSheet(); render(); toast('Saved.');
  };
  $('tDel').onclick = () => {
    const b = $('tDel');
    if (!b.dataset.arm) { b.dataset.arm = '1'; b.textContent = 'Tap again to delete'; setTimeout(() => { delete b.dataset.arm; b.textContent = 'Delete'; }, 3000); return; }
    delete b.dataset.arm; b.textContent = 'Delete';
    const list = items(edit.d, edit.who).filter(x => x.id !== edit.id);
    setEntry(edit.d, edit.who, list.length ? { calm: false, items: list } : null);
    save(); closeSheet(); render(); toast('Deleted.');
  };

  // ---------- Patterns ----------
  let range = '30';
  $('range').onclick = e => { const b = e.target.closest('[data-r]'); if (b) { range = b.dataset.r; render(); } };
  let showTable = false;
  $('tableToggle').onclick = () => { showTable = !showTable; render(); };

  function rangeDays() {
    const t = today();
    const start = range === 'all' ? firstDay() : addDays(t, -(+range) + 1);
    const n = dayDiff(start, t) + 1;
    return Array.from({ length: Math.max(n, 1) }, (_, i) => addDays(start, i));
  }

  function personStats(id, days) {
    let logged = 0, storm = 0, total = 0, lvlSum = 0, lenSum = 0, lenN = 0;
    days.forEach(d => {
      const st = status(d, id); if (!st) return;
      logged++;
      if (st === 'storm') { storm++; items(d, id).forEach(it => { total++; lvlSum += it.lvl || 0; if (it.len) { lenSum += it.len; lenN++; } }); }
    });
    // Calm streak: days in a row logged as none, counting back from today (or yesterday if today isn't logged yet)
    let streak = 0, d = today();
    if (!status(d, id)) d = addDays(d, -1);
    while (status(d, id) === 'calm') { streak++; d = addDays(d, -1); }
    return { logged, storm, calm: logged - storm, total, avgLvl: total ? lvlSum / total : 0, avgLen: lenN ? lenSum / lenN : 0, streak, perWeek: logged ? total / logged * 7 : 0 };
  }

  function renderTiles(days) {
    $('tiles').innerHTML = state.people.map(p => {
      const s = personStats(p.id, days);
      return `<div class="tile" style="--pc:${pcolor(p.id)}">
        <span class="tn">${esc(p.name)}</span>
        <span class="big">${s.total}<small> tantrum${s.total === 1 ? '' : 's'}</small></span>
        <dl>
          <dt>Calm days</dt><dd>${s.logged ? pct(s.calm, s.logged) + '%' : '–'}</dd>
          <dt>Per week</dt><dd>${s.logged ? s.perWeek.toFixed(1) : '–'}</dd>
          <dt>Avg size</dt><dd>${s.total ? (LEVELS[Math.round(s.avgLvl) - 1] || LEVELS[0]).name : '–'}</dd>
          <dt>Calm streak</dt><dd>${s.streak} day${s.streak === 1 ? '' : 's'}</dd>
          <dt>Days logged</dt><dd>${s.logged}</dd>
        </dl>
      </div>`;
    }).join('');
  }

  // Weekly counts: total tantrums per Monday-to-Sunday week; null for a week where that person wasn't logged at all.
  function weekly(days) {
    const t = today();
    let start = monday(days[0]);
    const weeks = [];
    for (let w = start; w <= t; w = addDays(w, 7)) weeks.push(w);
    return weeks.map(w => {
      const row = { w, end: addDays(w, 6) };
      state.people.forEach(p => {
        let logged = 0, n = 0;
        for (let i = 0; i < 7; i++) { const d = addDays(w, i); if (d > t) break; if (status(d, p.id)) { logged++; n += items(d, p.id).length; } }
        row[p.id] = logged ? n : null;
        row[p.id + 'Logged'] = logged;
      });
      return row;
    });
  }

  function renderChart(rows) {
    const el = $('weekChart');
    $('legend').innerHTML = state.people.map(p => `<span style="--pc:${pcolor(p.id)}"><i></i>${esc(p.name)}</span>`).join('');
    const any = rows.some(r => state.people.some(p => r[p.id] != null));
    $('weekTable').hidden = !showTable || !any; el.hidden = showTable && any;
    $('tableToggle').textContent = showTable ? 'Show as chart' : 'Show as table';
    $('tableToggle').hidden = !any;
    $('weekNote').textContent = any ? 'Each point is one Monday–Sunday week. Gaps are weeks nobody logged that person. This week is so far.' : '';
    if (!any) { el.innerHTML = '<div class="empty">Log a few days, including the calm ones with “None today”, and the weekly chart shows up here.</div>'; return; }

    $('weekTable').innerHTML = `<table><thead><tr><th>Week of</th>${state.people.map(p => `<th>${esc(p.name)}</th>`).join('')}</tr></thead><tbody>${
      rows.slice().reverse().map(r => `<tr><td class="who">${esc(fmtShort(r.w))}</td>${state.people.map(p => `<td>${r[p.id] == null ? '–' : r[p.id]}</td>`).join('')}</tr>`).join('')}</tbody></table>`;

    const W = Math.max(300, Math.round(el.clientWidth || 600)), H = 220;
    const m = { l: 30, r: 62, t: 12, b: 26 };
    const iw = W - m.l - m.r, ih = H - m.t - m.b;
    const maxV = Math.max(2, ...rows.flatMap(r => state.people.map(p => r[p.id] || 0)));
    const step = maxV <= 6 ? 1 : maxV <= 12 ? 2 : maxV <= 30 ? 5 : 10;
    const top = Math.ceil(maxV / step) * step;
    const x = i => m.l + (rows.length === 1 ? iw / 2 : i * iw / (rows.length - 1));
    const y = v => m.t + ih - v / top * ih;
    let svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tantrums per week for each person">`;
    for (let v = 0; v <= top; v += step) svg += `<line class="grid" x1="${m.l}" x2="${W - m.r}" y1="${y(v)}" y2="${y(v)}"/><text x="${m.l - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`;
    svg += `<line class="axis" x1="${m.l}" x2="${W - m.r}" y1="${y(0)}" y2="${y(0)}"/>`;
    const every = Math.ceil(rows.length / Math.max(2, Math.floor(iw / 64)));
    rows.forEach((r, i) => { if ((rows.length - 1 - i) % every === 0) svg += `<text x="${x(i)}" y="${H - 6}" text-anchor="middle">${esc(fmtShort(r.w))}</text>`; });
    const ends = [];
    state.people.forEach(p => {
      let path = '', pen = false;
      rows.forEach((r, i) => { const v = r[p.id]; if (v == null) { pen = false; return; } path += `${pen ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`; pen = true; });
      svg += `<path class="ln" d="${path}" style="stroke:${pcolor(p.id)}"/>`;
      rows.forEach((r, i) => { const v = r[p.id]; if (v != null) svg += `<circle cx="${x(i)}" cy="${y(v)}" r="4" style="fill:${pcolor(p.id)}" stroke="var(--surface)" stroke-width="2"/>`; });
      for (let i = rows.length - 1; i >= 0; i--) if (rows[i][p.id] != null) { ends.push({ p, i, y: y(rows[i][p.id]) }); break; }
    });
    // Direct labels at the right edge, nudged apart so they don't overlap.
    ends.sort((a, b) => a.y - b.y);
    for (let k = 1; k < ends.length; k++) if (ends[k].y - ends[k - 1].y < 14) ends[k].y = ends[k - 1].y + 14;
    ends.forEach(e => { svg += `<text class="dl" x="${W - m.r + 8}" y="${e.y + 4}">${esc(e.p.name)}</text>`; });
    svg += `<line class="cross" id="cross" x1="0" x2="0" y1="${m.t}" y2="${y(0)}" visibility="hidden"/>`;
    svg += `<rect id="hit" x="${m.l - 10}" y="0" width="${iw + 20}" height="${H}" fill="transparent"/></svg><div class="tip" id="tip" hidden></div>`;
    el.innerHTML = svg;

    const svgEl = el.querySelector('svg'), tip = $('tip'), cross = el.querySelector('#cross');
    const move = ev => {
      const b = svgEl.getBoundingClientRect(), sx = (ev.clientX - b.left) * W / b.width;
      const i = rows.length === 1 ? 0 : Math.max(0, Math.min(rows.length - 1, Math.round((sx - m.l) / iw * (rows.length - 1))));
      const r = rows[i];
      cross.setAttribute('x1', x(i)); cross.setAttribute('x2', x(i)); cross.setAttribute('visibility', 'visible');
      tip.innerHTML = `<b>Week of ${esc(fmtShort(r.w))}</b>${state.people.map(p => `<span class="tr" style="--pc:${pcolor(p.id)}"><i></i>${esc(p.name)}: ${r[p.id] == null ? 'not logged' : r[p.id]}</span>`).join('')}`;
      tip.hidden = false;
      const px = x(i) * b.width / W, half = tip.offsetWidth / 2;
      tip.style.left = Math.max(half, Math.min(b.width - half, px)) + 'px';
      tip.style.top = (m.t * b.height / H) + 'px';
    };
    const leave = () => { tip.hidden = true; cross.setAttribute('visibility', 'hidden'); };
    svgEl.addEventListener('pointermove', move);
    svgEl.addEventListener('pointerdown', move);
    svgEl.addEventListener('pointerleave', leave);
  }

  // Does a kid have more tantrum days on Dad's tantrum days than on Dad's calm days? Same day and the day after.
  function linkStats(kid, days, lag) {
    const on = { n: 0, k: 0 }, off = { n: 0, k: 0 };
    days.forEach(d => {
      const dd = status(d, ADULT), kd = addDays(d, lag);
      if (kd > today()) return;
      const ks = status(kd, kid);
      if (!dd || !ks) return;
      const g = dd === 'storm' ? on : off;
      g.n++; if (ks === 'storm') g.k++;
    });
    return { on, off };
  }
  function pearson(a, b) {
    const n = a.length; if (n < 4) return null;
    const ma = a.reduce((s, v) => s + v, 0) / n, mb = b.reduce((s, v) => s + v, 0) / n;
    let sab = 0, saa = 0, sbb = 0;
    for (let i = 0; i < n; i++) { sab += (a[i] - ma) * (b[i] - mb); saa += (a[i] - ma) ** 2; sbb += (b[i] - mb) ** 2; }
    return saa && sbb ? sab / Math.sqrt(saa * sbb) : null;
  }
  const MIN_DAYS = 3;
  function cmpRows(kid, s, label) {
    const r1 = s.on.n ? s.on.k / s.on.n : 0, r0 = s.off.n ? s.off.k / s.off.n : 0;
    const row = (lbl, r, g, off) => `<div class="cmprow"><span class="cl">${lbl}</span><span class="bar${off ? ' off' : ''}" style="width:${Math.max(1, r * 100)}%"></span><span class="cv">${g.n ? Math.round(r * 100) + '%' : '–'} <small>(${g.k}/${g.n})</small></span></div>`;
    return `<div class="cmp" role="group" aria-label="${esc(label)}">
      ${row(`${label}, Dad had one`, r1, s.on)}
      ${row(`${label}, Dad was calm`, r0, s.off, true)}
    </div>`;
  }
  function verdict(kid, s, when) {
    const k = esc(pname(kid)), dad = esc(pname(ADULT));
    if (s.on.n < MIN_DAYS || s.off.n < MIN_DAYS) return `<p class="verdict">${when}: not enough days yet. Needs at least ${MIN_DAYS} logged days where ${dad} had a tantrum and ${MIN_DAYS} where he didn’t (so far ${s.on.n} and ${s.off.n}).</p>`;
    const r1 = s.on.k / s.on.n, r0 = s.off.k / s.off.n, diff = Math.round((r1 - r0) * 100);
    let txt;
    if (Math.abs(diff) < 10) txt = `about the same either way`;
    else if (diff > 0) txt = r0 > 0 && r1 / r0 >= 1.5 ? `<b>${(r1 / r0).toFixed(1)}× as often</b> when ${dad} had one` : `<b>${diff} points more often</b> when ${dad} had one`;
    else txt = `<b>${-diff} points less often</b> when ${dad} had one`;
    return `<p class="verdict">${when}: ${k} had tantrums ${txt}.</p>`;
  }

  function renderLink(days, rows) {
    const dad = esc(pname(ADULT));
    $('linkTitle').textContent = `When ${pname(ADULT)} has a tantrum, do the kids?`;
    let html = KIDS.map(kid => {
      const same = linkStats(kid, days, 0), next = linkStats(kid, days, 1);
      return `<div class="linkcard" style="--pc:${pcolor(kid)}">
        <h3><span class="swatch"></span>${esc(pname(kid))}</h3>
        <span class="label">Share of days ${esc(pname(kid))} had a tantrum</span>
        ${cmpRows(kid, same, 'Same day')}
        ${verdict(kid, same, 'Same day')}
        ${cmpRows(kid, next, 'Next day')}
        ${verdict(kid, next, 'The next day')}
      </div>`;
    }).join('');

    // Week by week: do Dad's busy weeks line up with the boys' busy weeks?
    const wk = rows.filter(r => r[ADULT + 'Logged'] >= 4 && KIDS.every(k => r[k + 'Logged'] >= 4));
    const r = pearson(wk.map(w => w[ADULT]), wk.map(w => KIDS.reduce((s, k) => s + w[k], 0)));
    let weekTxt;
    if (r == null) weekTxt = `Needs at least 4 weeks where everyone was logged on 4 or more days (so far ${wk.length}).`;
    else {
      const a = Math.abs(r), word = a < 0.2 ? 'no clear link' : a < 0.4 ? 'a weak link' : a < 0.6 ? 'a moderate link' : 'a strong link';
      weekTxt = a < 0.2 ? `Across ${wk.length} weeks there’s ${word} between ${dad}’s weekly count and the boys’.`
        : `Across ${wk.length} weeks there’s ${word}: in weeks when ${dad} had more tantrums, the boys had ${r > 0 ? 'more' : 'fewer'} too <span class="num">(r = ${r.toFixed(2)})</span>.`;
    }

    // Who goes first on days when Dad and at least one boy both had a tantrum (by the earliest logged time)
    let dadFirst = 0, kidFirst = 0, together = 0, within2h = 0, dadN = 0;
    days.forEach(d => {
      const di = items(d, ADULT).filter(x => x.t); if (!di.length) return;
      const ki = KIDS.flatMap(k => items(d, k)).filter(x => x.t);
      di.forEach(x => { dadN++; if (ki.some(y => mins(y.t) >= mins(x.t) && mins(y.t) - mins(x.t) <= 120)) within2h++; });
      if (!ki.length) return;
      const a = Math.min(...di.map(x => mins(x.t))), b = Math.min(...ki.map(x => mins(x.t)));
      if (Math.abs(a - b) <= 15) together++; else if (a < b) dadFirst++; else kidFirst++;
    });
    const both = dadFirst + kidFirst + together;
    html += `<div class="linkcard" style="--pc:var(--muted)">
      <h3>Week by week</h3><p class="verdict">${weekTxt}</p>
      <h3>Who goes first</h3>
      ${both ? `<dl class="kv">
        <dt>Days both ${dad} and a boy had a tantrum</dt><dd>${both}</dd>
        <dt>${dad} went first</dt><dd>${dadFirst}</dd>
        <dt>A boy went first</dt><dd>${kidFirst}</dd>
        <dt>Within 15 minutes of each other</dt><dd>${together}</dd>
        <dt>${dad}’s tantrums followed by a boy’s within 2 hours</dt><dd>${within2h} of ${dadN}</dd>
      </dl>` : `<p class="verdict">No days yet where ${dad} and one of the boys both had a tantrum with a time logged.</p>`}
    </div>`;
    $('link').innerHTML = html;
  }

  function heatTable(el, cols, colSub, bucket, days) {
    const counts = state.people.map(p => {
      const c = cols.map(() => 0);
      days.forEach(d => items(d, p.id).forEach(it => { const i = bucket(it, d); if (i >= 0) c[i]++; }));
      return { p, c };
    });
    const any = counts.some(r => r.c.some(v => v));
    if (!any) { el.innerHTML = '<div class="empty">Nothing logged in this range yet.</div>'; return; }
    el.innerHTML = `<table><thead><tr><th></th>${cols.map((c, i) => `<th>${esc(c)}${colSub ? `<br><small>${esc(colSub[i])}</small>` : ''}</th>`).join('')}</tr></thead><tbody>${
      counts.map(({ p, c }) => {
        const mx = Math.max(1, ...c);
        return `<tr><td class="who">${esc(p.name)}</td>${c.map(v => {
          const a = v ? 0.18 + 0.82 * v / mx : 0;
          return `<td class="${v ? 'heat' + (a > 0.6 ? ' hot' : '') : 'zero'}" style="${v ? `background:color-mix(in srgb, ${pcolor(p.id)} ${Math.round(a * 100)}%, transparent)` : ''}">${v}</td>`;
        }).join('')}</tr>`;
      }).join('')}</tbody></table>`;
  }

  function renderTriggers(days) {
    $('trig').innerHTML = state.people.map(p => {
      const tc = {}, hc = {};
      days.forEach(d => items(d, p.id).forEach(it => { (it.trig || []).forEach(x => tc[x] = (tc[x] || 0) + 1); (it.help || []).forEach(x => hc[x] = (hc[x] || 0) + 1); }));
      const list = (obj) => {
        const top = Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, 6);
        if (!top.length) return '<p class="hint">None logged yet.</p>';
        const mx = top[0][1];
        return top.map(([k, v]) => `<div class="tb"><span title="${esc(k)}">${esc(k)}</span><span class="bar" style="width:${v / mx * 100}%"></span><span class="cv">${v}</span></div>`).join('');
      };
      return `<div style="--pc:${pcolor(p.id)}"><h3><span class="swatch"></span>${esc(p.name)}</h3><h4>Set off by</h4>${list(tc)}<h4>What helped</h4>${list(hc)}</div>`;
    }).join('');
  }

  function renderNotes(days) {
    const all = [];
    days.slice().reverse().forEach(d => state.people.forEach(p => items(d, p.id).forEach(it => { if (it.note) all.push({ d, p, it }); })));
    $('noteList').innerHTML = all.length ? all.slice(0, 60).map(({ d, p, it }) => entryHTML(it, p.id, d)).join('') : '<div class="empty">Notes you add to tantrums show up here, newest first.</div>';
  }
  $('noteList').onclick = e => { const ed = e.target.closest('[data-edit]'); if (ed) openSheet(ed.dataset.who, ed.dataset.day, ed.dataset.edit); };

  function renderPatterns() {
    document.querySelectorAll('#range button').forEach(b => b.setAttribute('aria-pressed', b.dataset.r === range));
    const days = rangeDays();
    const rows = weekly(days);
    renderTiles(days);
    renderChart(rows);
    renderLink(days, rows);
    heatTable($('tod'), TOD.map(t => t.name), TOD.map(t => t.sub), it => { if (!it.t) return -1; const h = +it.t.slice(0, 2); return TOD.findIndex(t => h >= t.from && h < t.to); }, days);
    heatTable($('dow'), DOW, null, (it, d) => (parse(d).getDay() + 6) % 7, days);
    renderTriggers(days);
    renderNotes(days);
  }

  // ---------- Calendar ----------
  let month = today().slice(0, 7);
  const shiftMonth = n => { const d = parse(month + '-01'); d.setMonth(d.getMonth() + n); month = iso(d).slice(0, 7); render(); };
  $('prevMonth').onclick = () => shiftMonth(-1);
  $('nextMonth').onclick = () => { if (month < today().slice(0, 7)) shiftMonth(1); };
  function renderCalendar() {
    const t = today(), first = month + '-01';
    $('monthLabel').textContent = parse(first).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
    $('nextMonth').disabled = month >= t.slice(0, 7);
    $('calLegend').innerHTML = state.people.map(p => `<span style="--pc:${pcolor(p.id)}"><i class="dot"></i>${esc(p.name)}</span>`).join('') + '<span><i class="ring"></i>None</span><span><i class="dash"></i>Not logged</span>';
    const lead = (parse(first).getDay() + 6) % 7;
    const dim = new Date(+month.slice(0, 4), +month.slice(5, 7), 0).getDate();
    let html = DOW.map(d => `<span class="ch">${d.slice(0, 2)}</span>`).join('') + '<span></span>'.repeat(lead);
    for (let i = 1; i <= dim; i++) {
      const d = `${month}-${pad(i)}`, fut = d > t;
      html += `<button type="button" class="cday${d === t ? ' today' : ''}${fut ? ' future' : ''}" ${fut ? 'disabled' : `data-go="${d}"`} aria-label="${esc(fmtDay(d))}"><span class="dd">${i}</span>${fut ? '' : marks(d)}</button>`;
    }
    $('cal').innerHTML = html;
  }
  $('cal').onclick = e => { const b = e.target.closest('[data-go]'); if (b) { day = b.dataset.go; tab = 'log'; render(); window.scrollTo(0, 0); } };

  // ---------- Settings ----------
  function renderSettings() {
    const f = $('nameFields');
    if (f.contains(document.activeElement)) return;
    f.innerHTML = state.people.map(p => `<div class="field grow"><label class="label" for="name-${p.id}">${p.id === ADULT ? 'Dad' : 'Child'}</label><input id="name-${p.id}" data-name="${p.id}" type="text" maxlength="16" value="${esc(p.name)}"></div>`).join('');
  }
  $('nameFields').onchange = e => {
    const i = e.target.closest('[data-name]'); if (!i) return;
    const v = i.value.trim(); if (!v) { i.value = pname(i.dataset.name); return; }
    person(i.dataset.name).name = v; save(); toast('Name saved.');
  };

  function toast(t) { const e = $('toast'); e.textContent = t; e.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => { e.hidden = true; }, 3000); }
  function download(name, text, type) {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type }));
    a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000);
  }
  $('bDown').onclick = () => download(`calm-days-backup-${today()}.json`, JSON.stringify(state, null, 2), 'application/json');
  $('bCsv').onclick = () => {
    const q = v => `"${String(v == null ? '' : v).replace(/"/g, '""')}"`;
    const lines = [['Date', 'Weekday', 'Person', 'Tantrum', 'Time', 'Size', 'Length', 'Set off by', 'What helped', 'Notes'].join(',')];
    Object.keys(state.days).sort().forEach(d => state.people.forEach(p => {
      const st = status(d, p.id); if (!st) return;
      const wd = fmtDay(d, { weekday: 'short' });
      if (st === 'calm') lines.push([d, wd, p.name, 'None', '', '', '', '', '', ''].map(q).join(','));
      else items(d, p.id).forEach(it => lines.push([d, wd, p.name, 'Yes', it.t, (LEVELS.find(l => l.n === it.lvl) || {}).name, (LENGTHS.find(l => l.m === it.len) || {}).name, (it.trig || []).join('; '), (it.help || []).join('; '), it.note].map(q).join(',')));
    }));
    download(`calm-days-${today()}.csv`, lines.join('\n'), 'text/csv');
  };
  $('bUp').onchange = e => {
    const f = e.target.files[0]; if (!f) return;
    f.text().then(t => {
      const s = JSON.parse(t); if (!s || !s.days) throw new Error('bad');
      localStorage.setItem(STORE_KEY, JSON.stringify(s)); state = load(); save(); render(); toast('Backup restored.');
    }).catch(() => toast('That file isn’t a Calm Days backup.'));
    e.target.value = '';
  };
  $('bErase').onclick = () => {
    const b = $('bErase');
    if (!b.dataset.arm) { b.dataset.arm = '1'; b.textContent = 'Tap again to erase'; setTimeout(() => { delete b.dataset.arm; b.textContent = 'Erase everything'; }, 3000); return; }
    delete b.dataset.arm; b.textContent = 'Erase everything';
    state = freshState(); day = today(); save(); render(); toast('Everything erased.');
  };

  // ---------- Render ----------
  function render() {
    document.querySelectorAll('#tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === tab));
    ['log', 'patterns', 'calendar', 'settings'].forEach(v => { $('view-' + v).hidden = v !== tab; });
    if (tab === 'log') renderLog();
    if (tab === 'patterns') renderPatterns();
    if (tab === 'calendar') renderCalendar();
    if (tab === 'settings') renderSettings();
  }
  let rw = 0;
  addEventListener('resize', () => { if (tab === 'patterns' && Math.abs(innerWidth - rw) > 30) { rw = innerWidth; render(); } });

  // Roll over to a new day while the app stays open.
  let dayKey = today();
  setInterval(() => { if (today() !== dayKey) { if (day === dayKey) day = today(); dayKey = today(); render(); } }, 60000);

  render();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
      .then(reg => { reg.update(); document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update(); }); })
      .catch(() => { /* offline support is optional */ });
  }

  // ---------- Family sync ----------
  if (window.FamilySync) FamilySync.attach(STORE_KEY, {
    label: 'Calm Days',
    get: () => state,
    apply: json => { localStorage.setItem(STORE_KEY, json); state = load(); render(); },
  });
})();
