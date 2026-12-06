'use strict';
/* =====================================================================
   Blocus Planner — app 100% locale (données dans le localStorage)
   ===================================================================== */

// ---------- utilitaires ----------
const $ = (s, r = document) => r.querySelector(s);
const uid = () => Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-4);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const pad = n => String(n).padStart(2, '0');
const toISO = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const fromISO = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addDays = (s, n) => { const d = fromISO(s); d.setDate(d.getDate() + n); return toISO(d); };
const todayISO = () => toISO(new Date());
const diffDays = (a, b) => Math.round((fromISO(b) - fromISO(a)) / 86400000);
const maxD = (a, b) => (a > b ? a : b);
const tmin = t => { if (!t) return 0; const [h, m] = t.split(':').map(Number); return h * 60 + (m || 0); };
const mtime = m => `${pad(Math.floor(m / 60) % 24)}:${pad(Math.round(m % 60))}`;
const blockMin = b => Math.max(0, tmin(b.end) - tmin(b.start));
// moins d'1h sur une matière dans la journée = petite session de révision → ne compte qu'à moitié dans les calculs
const SHORT_MIN = 60, SHORT_RATE = 0.5;
const effMin = m => (m >= SHORT_MIN ? m : m * SHORT_RATE);
const dayPart = t => (tmin(t) < 12 * 60 + 30 ? 'matin' : tmin(t) < 18 * 60 ? 'aprem' : 'soir');
const subjectDayMin = (date, rootId) => sum((S.days[date]?.blocks || []).filter(b => b.type === 'work' && !b.missed && b.subjectId && rootOf(b.subjectId)?.id === rootId && !blockedBy(date, b)), blockMin);
const sum = (arr, f = x => x) => arr.reduce((a, x) => a + (Number(f(x)) || 0), 0);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
function fmtH(min) {
  min = Math.round(min || 0);
  const neg = min < 0; min = Math.abs(min);
  const h = Math.floor(min / 60), m = min % 60;
  const s = h ? (m ? `${h}h${pad(m)}` : `${h}h`) : `${m} min`;
  return neg ? '-' + s : s;
}
function parseDur(str) { // "1h30", "90", "2h", "45min" -> minutes
  str = String(str || '').trim().toLowerCase().replace(',', '.');
  if (!str) return 0;
  let m = str.match(/^(\d+(?:\.\d+)?)\s*h\s*(\d+)?/);
  if (m) return Math.round(parseFloat(m[1]) * 60 + (m[2] ? +m[2] : 0));
  m = str.match(/^(\d+(?:\.\d+)?)/);
  return m ? Math.round(parseFloat(m[1])) : 0;
}
const fmtDate = (s, long) => fromISO(s).toLocaleDateString('fr-BE', long
  ? { weekday: 'long', day: 'numeric', month: 'long' }
  : { weekday: 'short', day: 'numeric', month: 'short' });

const BTYPES = {
  work:  { label: 'Travail',   icon: '📚', color: '#6366f1' },
  pause: { label: 'Pause',     icon: '☕', color: '#14b8a6' },
  meal:  { label: 'Repas',     icon: '🍽️', color: '#f59e0b' },
  sport: { label: 'Sport / air', icon: '🏃', color: '#22c55e' },
  other: { label: 'Autre',     icon: '•',  color: '#94a3b8' },
};
const SIZE_H = { 1: 8, 2: 15, 3: 25, 4: 40, 5: 60 };
const SIZE_LABEL = { 1: 'Très petite', 2: 'Petite', 3: 'Moyenne', 4: 'Grosse', 5: 'Énorme' };
const DIFF_LABEL = { 1: 'Très facile', 2: 'Facile', 3: 'Normale', 4: 'Difficile', 5: 'Très difficile' };
const COLORS = ['#6366f1', '#ec4899', '#f59e0b', '#10b981', '#06b6d4', '#8b5cf6', '#ef4444', '#84cc16', '#f97316', '#14b8a6'];

// ---------- état ----------
const KEY = 'blocus-planner-v1';
const FKEY = 'blocus-planner-focus';
const mkBlocks = list => list.map(([type, start, end, label, slot]) => ({ id: uid(), type, start, end, label: label || '', slot: slot || '' }));
const cloneBlocks = blocks => blocks.map(b => ({ id: uid(), type: b.type, start: b.start, end: b.end, label: b.label || '', slot: b.slot || '' }));

function defaultState() {
  const t = todayISO();
  const full = { id: uid(), name: 'Journée blocus', blocks: mkBlocks([
    ['meal', '07:30', '08:00', 'Petit-déj'], ['work', '08:00', '10:00', '', '1'], ['pause', '10:00', '10:15'],
    ['work', '10:15', '12:15', '', '1'], ['meal', '12:15', '13:15', 'Dîner'], ['work', '13:15', '15:15', '', '2'],
    ['pause', '15:15', '15:35'], ['work', '15:35', '17:30', '', '2'], ['sport', '17:30', '18:30', 'Sport / balade'],
    ['meal', '18:30', '19:30', 'Souper'], ['work', '19:30', '21:00', '', '3']]) };
  const light = { id: uid(), name: 'Journée légère', blocks: mkBlocks([
    ['meal', '08:30', '09:00', 'Petit-déj'], ['work', '09:00', '11:00', '', '1'], ['pause', '11:00', '11:15'],
    ['work', '11:15', '12:30', '', '1'], ['meal', '12:30', '13:30', 'Dîner'], ['work', '13:30', '15:30', '', '2'],
    ['other', '15:30', '18:30', 'Temps libre'], ['meal', '18:30', '19:30', 'Souper']]) };
  const exam = { id: uid(), name: "Jour d'examen", blocks: mkBlocks([
    ['meal', '07:00', '07:30', 'Petit-déj'], ['other', '07:30', '13:00', 'Examen + trajet'],
    ['meal', '13:00', '14:00', 'Dîner'], ['pause', '14:00', '15:30', 'Décompresser'],
    ['work', '15:30', '17:30', '', '1'], ['meal', '18:30', '19:30', 'Souper'], ['work', '19:30', '21:00', '', '2']]) };
  return {
    version: 1,
    settings: { start: t, end: addDays(t, 34), defaultTemplateId: full.id, examTemplateId: exam.id,
                focusMinutes: 50, breakMinutes: 10, hoursPerCredit: 4,
                week: [full.id, full.id, full.id, full.id, full.id, full.id, light.id], // lun → dim ('off' = repos)
                examDayMode: 'adapt', examBefore: 60, examAfter: 60, focusAuto: false, surplus: 'free' }, // jours d'examen : journée habituelle adaptée à l'horaire
    progress: {},  // étapes de préparation validées : { importance, days, calendar }
    templates: [full, light, exam],
    days: {},      // 'YYYY-MM-DD' -> { kind:'study'|'off', templateId, blocks:[...], note, custom }
    subjects: [],  // { id, name, color, parentId, size, difficulty, mastery, credits, examDate, examTime, examEnd, manualHours }
    tasks: [],     // { id, subjectId, title, estimate (min), done, doneDate }
    logs: [],      // { id, date, subjectId, minutes, blockId }
    events: [],    // { id, date, start, end, title, color, block (bloque le travail), note }
  };
}
function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) {
      return normalize(JSON.parse(raw));
    }
  } catch (e) { console.error(e); }
  return defaultState();
}
function normalize(s) {
  const d = defaultState();
  const out = { ...d, ...s, settings: { ...d.settings, ...(s.settings || {}) }, progress: s.progress || {} };
  const ids = out.templates.map(t => t.id);
  if (!ids.includes(out.settings.defaultTemplateId)) out.settings.defaultTemplateId = ids[0];
  if (!ids.includes(out.settings.examTemplateId)) out.settings.examTemplateId = ids[0];
  out.settings.week = (Array.isArray(s.settings?.week) ? s.settings.week : Array(7).fill(out.settings.defaultTemplateId))
    .map(w => (w === 'off' || ids.includes(w) ? w : out.settings.defaultTemplateId));
  return out;
}
let S = load();
const save = () => localStorage.setItem(KEY, JSON.stringify(S));

// ---------- matières ----------
const subj = id => S.subjects.find(s => s.id === id);
const roots = () => S.subjects.filter(s => !s.parentId).sort((a, b) => (a.examDate || '9999').localeCompare(b.examDate || '9999'));
const children = id => S.subjects.filter(s => s.parentId === id);
const rootOf = id => { let s = subj(id); while (s && s.parentId) s = subj(s.parentId); return s; };
const familyIds = id => [id, ...children(id).map(c => c.id)];
const tasksOf = rootId => { const f = familyIds(rootId); return S.tasks.filter(t => f.includes(t.subjectId)); };
const subjColor = id => (rootOf(id) || {}).color || '#6366f1';
function subjName(id) {
  const s = subj(id); if (!s) return '';
  return s.parentId ? `${subj(s.parentId)?.name || ''} › ${s.name}` : s.name;
}

function estimate(p) {
  let base = SIZE_H[p.size || 3];
  if (Number(p.credits) > 0) base = (base + Number(p.credits) * S.settings.hoursPerCredit) / 2;
  const diff = 0.7 + 0.15 * (p.difficulty || 3);           // 0.85 → 1.45
  const mast = 1 - (Number(p.mastery) || 0) / 100 * 0.6;    // 100 % maîtrisé → ×0.4
  return { base, diff, mast, hours: base * diff * mast };
}
const taskMinutes = (rootId, openOnly) => sum(tasksOf(rootId).filter(t => !openOnly || !t.done), t => t.estimate);
function needMinutes(r) {
  if (Number(r.manualHours) > 0) return r.manualHours * 60;
  return Math.max(estimate(r).hours * 60, taskMinutes(r.id));
}
const studiedMinutes = (rootId, date) => sum(S.logs.filter(l => rootOf(l.subjectId)?.id === rootId && (!date || l.date === date)), l => l.minutes);
// session déjà passée (date passée, ou aujourd'hui et terminée)
function isPast(date, b) {
  const t = todayISO();
  if (date !== t) return date < t;
  const n = new Date(); return tmin(b.end) <= n.getHours() * 60 + n.getMinutes();
}
// session passée, non faite, pas encore traitée → à reporter
const isMissedPending = (date, b) => b.type === 'work' && b.subjectId && !b.done && !b.missed && isPast(date, b) && !blockedBy(date, b);
function plannedMinutes(rootId, from, to) { // blocs de travail futurs (non faits) attribués à la matière
  let m = 0;
  for (const [date, day] of Object.entries(S.days)) {
    if (day.kind === 'off' || !inRange(date)) continue;
    if (from && date < from) continue;
    if (to && date > to) continue;
    let dm = 0;
    for (const b of day.blocks) if (b.type === 'work' && !b.done && !b.missed && b.subjectId && rootOf(b.subjectId)?.id === rootId && !blockedBy(date, b) && !isPast(date, b)) dm += blockMin(b);
    m += effMin(dm);                                                          // < 1h dans la journée : compte à moitié
  }
  return m;
}
const remainingMinutes = r => Math.max(0, needMinutes(r) - studiedMinutes(r.id));

// ---------- jours ----------
const inRange = d => d >= S.settings.start && d <= S.settings.end;
const examsOn = date => roots().filter(r => r.examDate === date);
// horaires d'un examen (si l'heure de fin n'est pas encodée : 3h par défaut)
const examStart = r => r.examTime || '08:30';
const examEndT = r => (r.examEnd && tmin(r.examEnd) > tmin(examStart(r)) ? r.examEnd : mtime(tmin(examStart(r)) + 180));
const examHours = r => `${examStart(r)}–${examEndT(r)}${r.examEnd ? '' : ' ?'}`;
const eventsOn = date => S.events.filter(e => e.date === date).sort((a, b) => tmin(a.start) - tmin(b.start));
// plages où on ne peut pas travailler : examens + événements « bloquants »
function busyRanges(date) {
  return [...examsOn(date).map(r => ({ s: tmin(examStart(r)), e: tmin(examEndT(r)), why: '🎓 ' + r.name })),
          ...eventsOn(date).filter(e => e.block).map(e => ({ s: tmin(e.start), e: tmin(e.end), why: e.title }))];
}
function blockedBy(date, b) {
  if (b.type !== 'work') return null;
  return busyRanges(date).find(x => tmin(b.start) < x.e && tmin(b.end) > x.s) || null;
}
const weekdayIdx = date => (fromISO(date).getDay() + 6) % 7; // 0 = lundi
const weekTemplateFor = date => S.settings.week?.[weekdayIdx(date)] ?? S.settings.defaultTemplateId;
function templateFor(date) { // jour d'examen (mode « modèle fixe ») > semaine type
  if (examsOn(date).length && S.settings.examDayMode === 'template') return S.settings.examTemplateId;
  return weekTemplateFor(date);
}
// retire la plage [s, e[ des blocs (les morceaux trop courts disparaissent)
function carve(blocks, s, e) {
  const out = [];
  for (const b of blocks) {
    const bs = tmin(b.start), be = tmin(b.end);
    if (be <= s || bs >= e) { out.push(b); continue; }
    const min = b.type === 'work' ? 30 : 15;
    if (s - bs >= min) out.push({ ...b, id: uid(), end: mtime(s) });
    if (be - e >= min) out.push({ ...b, id: uid(), start: mtime(e) });
  }
  return out;
}
// adapte une journée habituelle à l'horaire du/des examen(s) : trajet avant, récup après, repas déplacés
function adaptToExams(blocks, date) {
  const before = Number(S.settings.examBefore) || 0, after = Number(S.settings.examAfter) || 0;
  for (const r of examsOn(date).sort((a, b) => tmin(examStart(a)) - tmin(examStart(b)))) {
    const s = tmin(examStart(r)), e = tmin(examEndT(r));
    const ws = Math.max(0, s - before), we = Math.min(24 * 60 - 1, e + after);
    const mid = (s + e) / 2;
    const meals = blocks.filter(b => b.type === 'meal' && tmin(b.start) < we && tmin(b.end) > ws);
    blocks = carve(blocks.filter(b => !meals.includes(b)), ws, we);
    for (const m of meals) { // le repas est déplacé juste avant ou juste après l'examen
      const dur = blockMin(m);
      const ms = (tmin(m.start) + tmin(m.end)) / 2 < mid ? Math.max(0, ws - dur) : we;
      const moved = { ...m, id: uid(), start: mtime(ms), end: mtime(Math.min(ms + dur, 24 * 60 - 1)) };
      blocks = carve(blocks, tmin(moved.start), tmin(moved.end));
      blocks.push(moved);
    }
    if (s - ws > 0) blocks.push({ id: uid(), type: 'other', start: mtime(ws), end: mtime(s), label: '🚌 Trajet / préparation', slot: '' });
    if (we - e > 0) blocks.push({ id: uid(), type: 'pause', start: mtime(e), end: mtime(we), label: 'Retour / décompresser', slot: '' });
  }
  return sortBlocks(blocks);
}
function buildDay(date) {
  const tid = templateFor(date);
  const hasExam = examsOn(date).length > 0;
  if (tid === 'off' && !hasExam) return { kind: 'off', templateId: null, blocks: [], note: '', custom: false };
  const tpl = tid === 'off' ? null : (S.templates.find(t => t.id === tid) || S.templates[0]);
  let blocks = cloneBlocks(tpl?.blocks || []);
  if (hasExam && S.settings.examDayMode !== 'template') blocks = adaptToExams(blocks, date);
  return { kind: 'study', templateId: tpl?.id || null, blocks, note: '', custom: false, examAdapted: hasExam && S.settings.examDayMode !== 'template' };
}
function ensureDay(date) {
  if (!S.days[date]) S.days[date] = buildDay(date);
  return S.days[date];
}
// Ré-applique semaine type / modèles aux jours futurs non personnalisés (garde les matières déjà attribuées si le créneau existe encore)
function syncDays() {
  const t = todayISO();
  for (const [d, day] of Object.entries(S.days)) {
    if (d < t || day.custom || day.blocks.some(b => b.done)) continue;
    const nd = buildDay(d);
    nd.blocks.forEach(b => {
      const m = day.blocks.find(o => o.type === b.type && o.start === b.start && o.end === b.end && o.subjectId)
        || (b.type === 'work' && b.slot ? day.blocks.find(o => o.type === 'work' && o.slot === b.slot && o.subjectId) : null);
      if (m && m.subjectId) b.subjectId = m.subjectId;
    });
    nd.note = day.note || '';
    S.days[d] = nd;
  }
}
function materializeRange() {
  if (S.settings.start > S.settings.end) return;
  for (let d = S.settings.start; d <= S.settings.end; d = addDays(d, 1)) ensureDay(d);
}
function workMinutesBetween(from, to) {
  let m = 0, days = 0;
  for (let d = from; d <= to; d = addDays(d, 1)) {
    if (!inRange(d)) continue;
    const day = ensureDay(d);
    if (day.kind === 'off') continue;
    const w = sum(day.blocks.filter(b => b.type === 'work' && !b.missed && !blockedBy(d, b)), blockMin);
    if (w > 0) days++;
    m += w;
  }
  return { minutes: m, days };
}
const sortBlocks = blocks => blocks.sort((a, b) => tmin(a.start) - tmin(b.start));

// ---------- logs / blocs faits ----------
function setBlockDone(date, bid, done, minutes) {
  const day = S.days[date]; if (!day) return;
  const b = day.blocks.find(x => x.id === bid); if (!b) return;
  b.done = done;
  S.logs = S.logs.filter(l => l.blockId !== bid);
  if (done && b.subjectId) S.logs.push({ id: uid(), date, subjectId: b.subjectId, minutes: minutes ?? blockMin(b), blockId: bid });
}

// ---------- UI générique ----------
let view = S.subjects.length ? (localStorage.getItem('blocus-view') || 'today') : 'subjects';
let viewDate = todayISO();
const openCards = new Set();
let modalRender = null;

function toast(msg, ms = 2600) {
  const t = $('#toast'); t.innerHTML = msg; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), ms);
}
function openModal(fn) { modalRender = fn; $('#modal-body').innerHTML = fn(); $('#modal').classList.remove('hidden'); }
function refreshModal() { if (modalRender) $('#modal-body').innerHTML = modalRender(); }
// ---------- ton avis ----------
const FEEDBACK_URL = 'https://github.com/alexandrelienart05-rgb/blocus-planner/issues/new?template=avis.yml';
const feedbackBox = () => `<h3>💬 Ton avis</h3>
  <p>Blocus Planner est un projet étudiant, fait pendant le blocus 🙂. Dis-moi ce qui t'aide, ce qui manque ou ce qui bugue :
  chaque retour sert à améliorer l'app.</p>
  <ul class="muted" style="margin:0 0 14px;padding-left:18px">
    <li>Ce que tu aimes / ce qui t'a été utile</li>
    <li>Ce qui t'a manqué ou paru compliqué</li>
    <li>Un bug ? Dis sur quel écran et ce que tu faisais</li></ul>
  <div class="row"><a class="btn primary" href="${FEEDBACK_URL}" target="_blank" rel="noopener">✍️ Donner mon avis</a>
  <span class="muted">s'ouvre dans ton navigateur</span></div>`;
function closeModal() { modalRender = null; $('#modal').classList.add('hidden'); }

function pbar(label, val, max, color, right) {
  const pct = max > 0 ? clamp(val / max * 100, 0, 100) : 0;
  return `<div class="pbar" style="--c:${color || 'var(--accent)'}">
    <div class="lbl"><span>${label}</span><span>${right ?? (max > 0 ? Math.round(pct) + ' %' : '—')}</span></div>
    <div class="track"><div class="fill" style="width:${pct}%"></div></div></div>`;
}
function subjectOptions(sel, { rootsOnly = false, empty = '— matière —' } = {}) {
  let h = empty !== null ? `<option value="">${empty}</option>` : '';
  for (const r of roots()) {
    h += `<option value="${r.id}" ${sel === r.id ? 'selected' : ''}>${esc(r.name)}</option>`;
    if (!rootsOnly) for (const c of children(r.id)) h += `<option value="${c.id}" ${sel === c.id ? 'selected' : ''}>&nbsp;&nbsp;↳ ${esc(c.name)}</option>`;
  }
  return h;
}
const SLOT_COLORS = { 1: '#6366f1', 2: '#ec4899', 3: '#f59e0b', 4: '#10b981' };
const slotLabel = slot => (SLOT_COLORS[slot] ? `Matière ${slot}` : subj(slot) ? subj(slot).name : 'Auto');
const slotColor = slot => SLOT_COLORS[slot] || (subj(slot) ? subjColor(slot) : BTYPES.work.color);
function slotOptions(sel) {
  return `<option value="" ${!sel ? 'selected' : ''}>Auto (au choix)</option>` +
    [1, 2, 3, 4].map(i => `<option value="${i}" ${String(sel) === String(i) ? 'selected' : ''}>Matière ${i}</option>`).join('') +
    (roots().length ? `<optgroup label="Toujours la même matière">${roots().map(r => `<option value="${r.id}" ${sel === r.id ? 'selected' : ''}>${esc(r.name)}</option>`).join('')}</optgroup>` : '');
}
function slotSummary(blocks) {
  const per = {};
  blocks.filter(b => b.type === 'work').forEach(b => { const k = b.slot || ''; per[k] = (per[k] || 0) + blockMin(b); });
  return Object.entries(per).sort((a, b) => String(a[0]).localeCompare(String(b[0]))).map(([k, m]) =>
    `<span class="chip" style="--c:${slotColor(k)};display:inline-block">${esc(slotLabel(k))} · ${fmtH(m)}</span>`).join(' ');
}
function availability() {
  const from = maxD(todayISO(), S.settings.start);
  if (S.settings.start > S.settings.end) return { minutes: 0, days: 0, from };
  return { ...workMinutesBetween(from, S.settings.end), from };
}
const typeOptions = sel => Object.entries(BTYPES).map(([k, v]) => `<option value="${k}" ${sel === k ? 'selected' : ''}>${v.icon} ${v.label}</option>`).join('');

function blockEditor(scope, blocks) {
  const isDay = scope.startsWith('day:');
  sortBlocks(blocks);
  const rows = blocks.map(b => {
    const color = b.type === 'work' ? (isDay ? (b.subjectId ? subjColor(b.subjectId) : BTYPES.work.color) : slotColor(b.slot)) : BTYPES[b.type]?.color;
    const a = `data-scope="${scope}" data-bid="${b.id}"`;
    return `<div class="brow ${isDay ? '' : 'tpl'}" style="--c:${color}">
      <select data-act="block-field" ${a} data-field="type">${typeOptions(b.type)}</select>
      <input type="time" data-act="block-field" ${a} data-field="start" value="${b.start}">
      <input type="time" data-act="block-field" ${a} data-field="end" value="${b.end}">
      ${isDay ? (b.type === 'work' ? `<select data-act="block-field" ${a} data-field="subjectId">${subjectOptions(b.subjectId, { empty: '— non attribué —' })}</select>` : '<span></span>')
              : (b.type === 'work' ? `<select class="slotsel" data-act="block-field" ${a} data-field="slot" title="Quelle matière pour cette session ?">${slotOptions(b.slot)}</select>` : '<span></span>')}
      <input type="text" data-act="block-field" ${a} data-field="label" value="${esc(b.label)}" placeholder="Libellé (optionnel)">
      <span class="dur">${fmtH(blockMin(b))}</span>
      <button class="btn icon danger" data-act="block-del" ${a} title="Supprimer">✕</button>
    </div>`;
  }).join('');
  const tot = t => fmtH(sum(blocks.filter(b => b.type === t), blockMin));
  return `${rows || '<p class="muted">Aucun bloc.</p>'}
    <div class="bsummary"><span>📚 Travail : <b>${tot('work')}</b></span><span>☕ Pauses : ${tot('pause')}</span><span>🍽️ Repas : ${tot('meal')}</span><span>🏃 Sport : ${tot('sport')}</span></div>
    ${isDay ? '' : `<div class="bsummary">Répartition : ${slotSummary(blocks) || '—'}</div>`}
    <button class="btn" data-act="block-add" data-scope="${scope}">+ Ajouter un bloc</button>`;
}
function blocksOfScope(scope) {
  const [kind, id] = [scope.slice(0, 3), scope.slice(4)];
  if (kind === 'day') return ensureDay(id).blocks;
  return S.templates.find(t => t.id === id)?.blocks;
}

// =====================================================================
// VUE : Aujourd'hui
// =====================================================================
function viewToday() {
  const d = viewDate;
  const isToday = d === todayISO();
  const head = `<div class="dayhead">
      <button class="btn" data-act="day-nav" data-n="-1">◀</button>
      <h2>${fmtDate(d, true)}</h2>
      <button class="btn" data-act="day-nav" data-n="1">▶</button>
      ${isToday ? '' : '<button class="btn sm" data-act="day-nav" data-n="0">Aujourd\'hui</button>'}
      <span class="spacer"></span>
      <button class="btn" data-act="event-new" data-date="${d}">+ Événement</button>
      ${inRange(d) ? `<button class="btn" data-act="open-day" data-date="${d}">✏️ Modifier cette journée</button>` : ''}
    </div>`;

  if (!setupDone()) {
    const next = STEPS.find(s => !s.done());
    return `<div class="card empty"><div class="big">👋</div><h3>Prépare d'abord ton blocus en ${STEPS.length} étapes</h3>
      <div class="steps">${STEPS.map(s => `${s.done() ? '✅' : '⬜'} <b>${s.n}. ${s.label}</b>`).join('<br>')}</div>
      <p><button class="btn primary big" data-act="tab" data-view="${next.view}">Continuer : étape ${next.n} — ${next.label} →</button></p>
      ${S.subjects.length ? '' : '<p><button class="btn" data-act="load-demo">ou charger un exemple pour découvrir l\'app</button></p>'}</div>`;
  }

  if (!inRange(d)) {
    return head + `<div class="card empty"><div class="big">📅</div>Ce jour est en dehors de ton blocus (${fmtDate(S.settings.start)} → ${fmtDate(S.settings.end)}).
      <p><button class="btn" data-act="tab" data-view="calendar">Modifier les dates</button></p></div>`;
  }

  const day = ensureDay(d);
  const exams = examsOn(d);
  const work = day.kind === 'off' ? [] : day.blocks.filter(b => b.type === 'work' && !b.missed && !blockedBy(d, b));
  const plannedWork = sum(work, blockMin);
  const doneToday = sum(S.logs.filter(l => l.date === d), l => l.minutes);
  const nextExam = roots().filter(r => r.examDate && r.examDate >= d)[0];
  const tasksDoneToday = S.tasks.filter(t => t.done && t.doneDate === d).length;

  const stats = `<div class="grid3" style="margin-bottom:16px">
    <div class="stat"><div class="l">Travaillé ${isToday ? "aujourd'hui" : 'ce jour'}</div><div class="v">${fmtH(doneToday)}</div>${pbar('sur ' + fmtH(plannedWork) + ' prévues', doneToday, plannedWork)}</div>
    <div class="stat"><div class="l">Prochain examen</div>${nextExam
      ? `<div class="v" style="color:${nextExam.color}">${esc(nextExam.name)}</div><div class="muted">${fmtDate(nextExam.examDate, true)} · ${examHours(nextExam)} · <b>${diffDays(d, nextExam.examDate) === 0 ? "aujourd'hui !" : 'J-' + diffDays(d, nextExam.examDate)}</b></div>`
      : '<div class="v">—</div>'}</div>
    <div class="stat"><div class="l">Tâches terminées</div><div class="v">${tasksDoneToday}</div><div class="muted">${S.tasks.filter(t => !t.done).length} tâches restantes au total</div></div>
  </div>`;

  // timeline
  const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
  let items = day.kind === 'off' ? [] : sortBlocks([...day.blocks]).map(b => ({ ...b }));
  exams.forEach(r => items.push({ exam: true, id: 'ex-' + r.id, start: examStart(r), end: examEndT(r), r }));
  eventsOn(d).forEach(e => items.push({ ev: e, id: 'ev-' + e.id, start: e.start, end: e.end }));
  items.sort((a, b) => tmin(a.start) - tmin(b.start));
  const tl = items.map(b => {
    const cur = isToday && nowMin >= tmin(b.start) && nowMin < tmin(b.end);
    if (b.exam) return `<div class="tl-row exam ${cur ? 'now' : ''}" style="--c:var(--bad)"><div class="tl-time">${b.start}<br><small>${b.end}</small></div>
      <div class="tl-main"><div class="tl-title">🎓 EXAMEN — ${esc(b.r.name)}</div><div class="muted">${fmtH(tmin(b.end) - tmin(b.start))}${b.r.examEnd ? '' : ' (heure de fin à préciser)'} · Bonne chance 🍀</div></div><div></div></div>`;
    if (b.ev) return `<div class="tl-row event ${cur ? 'now' : ''}" style="--c:${b.ev.color}"><div class="tl-time">${b.start}<br><small>${b.end}</small></div>
      <div class="tl-main"><div class="tl-title">📌 ${esc(b.ev.title)}</div><div class="muted">${fmtH(tmin(b.end) - tmin(b.start))}${b.ev.note ? ' · ' + esc(b.ev.note) : ''}${b.ev.block ? '' : ' · ne bloque pas le travail'}</div></div>
      <div class="tl-actions"><button class="btn sm" data-act="event-edit" data-id="${b.ev.id}">✏️</button></div></div>`;
    const blk = blockedBy(d, b);
    if (blk) return `<div class="tl-row done" style="--c:var(--line)"><div class="tl-time">${b.start}<br><small>${b.end}</small></div>
      <div class="tl-main"><div class="tl-title">⛔ Session annulée</div><div class="muted">en même temps que : ${esc(blk.why)}</div></div><div></div></div>`;
    if (b.missed) return `<div class="tl-row done" style="--c:${subjColor(b.subjectId)}"><div class="tl-time">${b.start}<br><small>${b.end}</small></div>
      <div class="tl-main"><div class="tl-title">↪ ${esc(subjName(b.subjectId))} — reportée</div><div class="muted">${b.movedTo ? 'rattrapée le ' + esc(b.movedTo) : 'le temps a été remis dans ton planning'}</div></div>
      <div class="tl-actions"><button class="btn sm" data-act="report-undo" data-date="${d}" data-bid="${b.id}">Annuler le report</button></div></div>`;
    const T = BTYPES[b.type] || BTYPES.other;
    const isWork = b.type === 'work';
    const color = isWork && b.subjectId ? subjColor(b.subjectId) : T.color;
    const pending = isMissedPending(d, b);
    const title = isWork ? (b.subjectId ? esc(subjName(b.subjectId)) : '<span class="muted">Travail — matière non attribuée</span>') : esc(b.label || T.label);
    const extra = (isWork && b.label ? ` · ${esc(b.label)}` : '')
      + (isWork && b.subjectId && subjectDayMin(d, rootOf(b.subjectId)?.id) < SHORT_MIN ? ' · <span class="tag">petite révision</span>' : '');
    return `<div class="tl-row ${cur ? 'now' : ''} ${b.done ? 'done' : ''} ${pending ? 'pending' : ''}" style="--c:${color}">
      <div class="tl-time">${b.start}<br><small>${b.end}</small></div>
      <div class="tl-main"><div class="tl-title">${T.icon} ${title}</div><div class="muted">${fmtH(blockMin(b))}${extra}${cur ? ' · <b style="color:var(--accent2)">en cours</b>' : ''}${pending ? ' · <b style="color:var(--warn)">pas faite ?</b>' : ''}</div></div>
      <div class="tl-actions">${isWork ? `
        <select data-act="tl-subject" data-date="${d}" data-bid="${b.id}">${subjectOptions(b.subjectId, { empty: '— matière —' })}</select>
        ${b.subjectId && !b.done ? `<button class="btn sm" data-act="report-open" data-date="${d}" data-bid="${b.id}" title="Je n'ai pas pu / ne pourrai pas faire cette session">↪ Reporter</button>` : ''}
        ${pending ? '' : `<button class="btn sm primary" data-act="focus-block" data-date="${d}" data-bid="${b.id}" title="Lancer le mode focus pour ce bloc">▶ Focus</button>`}
        <input type="checkbox" data-act="tl-done" data-date="${d}" data-bid="${b.id}" ${b.done ? 'checked' : ''} title="Marquer comme fait">` : ''}</div>
    </div>`;
  }).join('');

  // to-do du jour
  const todaySubs = [...new Set(work.filter(b => b.subjectId).map(b => rootOf(b.subjectId)?.id).filter(Boolean))];
  const todo = S.tasks.filter(t => todaySubs.includes(rootOf(t.subjectId)?.id) && (!t.done || t.doneDate === d));
  const todoHtml = todaySubs.length ? (todo.length ? todo.map(t => `<div class="task-row ${t.done ? 'done' : ''}">
      <input type="checkbox" data-act="task-done" data-id="${t.id}" ${t.done ? 'checked' : ''}>
      <span class="dot" style="--c:${subjColor(t.subjectId)}"></span>
      <span class="t-title" style="flex:1">${esc(t.title)} <small>· ${esc(subjName(t.subjectId))}</small></span>
      <small>${t.estimate ? fmtH(t.estimate) : ''}</small></div>`).join('')
      : '<p class="muted">Aucune tâche pour les matières du jour. Ajoute-en dans « Matières &amp; to-do ».</p>')
    : '<p class="muted">Attribue des matières à tes blocs de travail pour voir leur to-do ici.</p>';

  // récap par matière
  const recap = roots().map(r => {
    const need = needMinutes(r), st = studiedMinutes(r.id), stDay = studiedMinutes(r.id, d);
    const plDay = sum(work.filter(b => b.subjectId && rootOf(b.subjectId)?.id === r.id), blockMin);
    const tk = tasksOf(r.id), tkDone = tk.filter(t => t.done);
    const passed = r.examDate && r.examDate < d;
    return `<div style="margin-bottom:12px;${passed ? 'opacity:.45' : ''}">
      <div class="row"><span class="dot" style="--c:${r.color}"></span><b>${esc(r.name)}</b>
        ${passed ? '<span class="tag ok">examen passé</span>' : r.examDate ? `<span class="tag ${diffDays(d, r.examDate) <= 3 ? 'red' : ''}">J-${diffDays(d, r.examDate)}</span>` : ''}
        <span class="spacer"></span><small>${d === todayISO() ? "auj." : 'ce jour'} : <b style="color:var(--text)">${fmtH(stDay)}</b>${plDay ? ' / ' + fmtH(plDay) : ''}</small></div>
      ${pbar('⏱️ Temps étudié', st, need, r.color, `${fmtH(st)} / ${fmtH(need)}`)}
      ${tk.length ? pbar('✅ To-do', tkDone.length, tk.length, r.color, `${tkDone.length}/${tk.length} tâches`) : ''}
    </div>`;
  }).join('');

  return head + stats + missedCard() + `<div class="grid2">
    <div>
      <div class="card"><h3>Programme ${day.kind === 'off' ? '— jour de repos 😴' : ''}</h3>${tl || '<p class="muted">Rien de prévu.</p>'}</div>
    </div>
    <div>
      <div class="card"><h3>📊 Récap du jour &amp; progression</h3>${recap}</div>
      <div class="card"><h3>📝 To-do du jour</h3>${todoHtml}</div>
    </div></div>`;
}

// ---------- sessions non faites / report ----------
function missedList() {
  const t = todayISO(), out = [];
  for (let d = addDays(t, -7); d <= t; d = addDays(d, 1)) {
    const day = S.days[d]; if (!day || day.kind === 'off' || !inRange(d)) continue;
    sortBlocks([...day.blocks]).forEach(b => { if (isMissedPending(d, b)) out.push({ date: d, b }); });
  }
  return out;
}
function missedCard() {
  const list = missedList();
  if (!list.length) return '';
  return `<div class="card missed"><div class="row" style="margin-bottom:8px"><h3 style="margin:0">⏮️ Sessions pas encore cochées</h3>
      <span class="muted">— faites, ou à reporter ?</span><span class="spacer"></span>
      <button class="btn primary" data-act="report-all">↪ Tout reporter et recalculer</button></div>
    ${list.map(({ date, b }) => `<div class="ms-row" style="--c:${subjColor(b.subjectId)}"><span class="dot"></span>
      <b>${esc(subjName(b.subjectId))}</b><span class="muted">${date === todayISO() ? "aujourd'hui" : fmtDate(date)} · ${b.start}–${b.end} · ${fmtH(blockMin(b))}</span>
      <span class="spacer"></span>
      <button class="btn sm" data-act="report-done" data-date="${date}" data-bid="${b.id}">✓ Faite</button>
      <button class="btn sm primary" data-act="report-open" data-date="${date}" data-bid="${b.id}">↪ Reporter</button></div>`).join('')}</div>`;
}
// créneaux à venir où l'on peut rattraper la session
function futureSlots(limitDays = 7) {
  const t = todayISO(), out = [];
  for (let d = t; d <= addDays(t, limitDays) && d <= S.settings.end; d = addDays(d, 1)) {
    if (!inRange(d)) continue;
    const day = ensureDay(d); if (day.kind === 'off') continue;
    sortBlocks([...day.blocks]).forEach(b => { if (b.type === 'work' && !b.done && !b.missed && !blockedBy(d, b) && !isPast(d, b)) out.push({ date: d, b }); });
  }
  return out;
}
let reportCtx = null;
function reportEditor() {
  const { date, bid } = reportCtx;
  const b = ensureDay(date).blocks.find(x => x.id === bid);
  if (!b) return '<p>Session introuvable.</p>';
  const r = rootOf(b.subjectId);
  const slots = futureSlots().filter(x => !(x.date === date && x.b.id === bid));
  const late = r?.examDate && r.examDate <= todayISO();
  return `<h2>↪ Reporter une session</h2>
    <div class="fp-item" style="--c:${subjColor(b.subjectId)}"><div><b>${esc(subjName(b.subjectId))}</b><br>
      <span class="muted">${fmtDate(date, true)} · ${b.start}–${b.end} · ${fmtH(blockMin(b))}</span></div></div>
    ${late ? '<p style="color:var(--warn)">⚠️ L\'examen de cette matière est déjà passé ou a lieu aujourd\'hui : impossible de la replacer avant.</p>' : ''}
    <h4>Option 1 — recommandé</h4>
    <div class="fp-item" style="--c:var(--accent)"><div><b>🔄 Recalculer automatiquement mon planning</b><br>
      <span class="muted">Le temps de cette session est remis dans le calcul et redistribué sur tes prochaines sessions, en respectant la priorité des examens et l'importance des matières. Les matières que tu as choisies à la main sont gardées.</span></div>
      <button class="btn primary" data-act="report-recalc">Reporter et recalculer</button></div>
    <h4>Option 2 — choisir moi-même quand la rattraper</h4>
    ${slots.length ? `<div class="slots">${slots.map(x => {
      const after = r?.examDate && x.date >= r.examDate;
      return `<button class="slot" data-act="report-pick" data-date="${x.date}" data-bid="${x.b.id}" ${after ? 'disabled title="Après l\'examen de cette matière"' : ''} style="--c:${x.b.subjectId ? subjColor(x.b.subjectId) : '#475569'}">
        <b>${x.date === todayISO() ? "Aujourd'hui" : fmtDate(x.date)} · ${x.b.start}–${x.b.end}</b>
        <small>${x.b.subjectId ? 'à la place de ' + esc(subjName(x.b.subjectId)) : 'session libre'} · ${fmtH(blockMin(x.b))}</small></button>`;
    }).join('')}</div>` : '<p class="muted">Aucune session à venir dans les 7 prochains jours.</p>'}
    <label class="row" style="margin-top:10px"><input type="checkbox" id="repRecalc" checked>
      <span>Recalculer le reste du planning pour replacer la matière déplacée <small>(sinon elle perd simplement ce créneau)</small></span></label>
    <h4>Autres choix</h4>
    <div class="row">
      <button class="btn" data-act="report-done" data-date="${date}" data-bid="${bid}">✓ Finalement je l'ai faite</button>
      <button class="btn" data-act="report-skip">Reporter sans rien recalculer</button>
      <span class="spacer"></span><button class="btn" data-act="modal-close">Annuler</button></div>`;
}
function markMissed(date, bid, movedTo) {
  const b = S.days[date]?.blocks.find(x => x.id === bid); if (!b) return null;
  b.missed = true; b.done = false; b.movedTo = movedTo || '';
  S.logs = S.logs.filter(l => l.blockId !== bid);
  return b;
}

// =====================================================================
// VUE : Calendrier
// =====================================================================
const mondayOf = s => { const d = fromISO(s); const k = (d.getDay() + 6) % 7; return addDays(s, -k); };
let rangeForm = null;
let calMode = localStorage.getItem('blocus-calmode') || 'month';
let calRef = null; // date de référence pour la navigation

const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];
const EV_COLORS = ['#0ea5e9', '#a855f7', '#22c55e', '#f97316', '#e11d48', '#64748b'];

// tout ce qui se passe dans une journée (sessions, examens, événements)
function calItems(date) {
  const out = [];
  const day = inRange(date) ? ensureDay(date) : null;
  if (day && day.kind !== 'off') day.blocks.forEach(b => {
    const T = BTYPES[b.type] || BTYPES.other, work = b.type === 'work';
    out.push({ kind: 'block', start: b.start, end: b.end, date,
      color: work ? (b.subjectId ? subjColor(b.subjectId) : '#475569') : T.color,
      title: work ? (b.subjectId ? subjName(b.subjectId) + (b.missed ? ' (reportée)' : '') : '🌿 Libre') : (b.label || T.label),
      icon: b.missed ? '↪' : T.icon, faint: !work, blocked: !!blockedBy(date, b) || !!b.missed, done: b.done });
  });
  examsOn(date).forEach(r => out.push({ kind: 'exam', start: examStart(r), end: examEndT(r), date, color: '#ef4444', title: r.name, icon: '🎓' }));
  eventsOn(date).forEach(e => out.push({ kind: 'event', id: e.id, start: e.start, end: e.end, date, color: e.color, title: e.title, icon: '📌' }));
  return out;
}

// ---------- vue mensuelle ----------
function monthGrid(ref) {
  const t = todayISO();
  const d0 = fromISO(ref);
  const firstOfMonth = toISO(new Date(d0.getFullYear(), d0.getMonth(), 1));
  const lastOfMonth = toISO(new Date(d0.getFullYear(), d0.getMonth() + 1, 0));
  const first = mondayOf(firstOfMonth), last = addDays(mondayOf(lastOfMonth), 6);
  let cells = ['lun', 'mar', 'mer', 'jeu', 'ven', 'sam', 'dim'].map(x => `<div class="dow">${x}</div>`).join('');
  for (let d = first; d <= last; d = addDays(d, 1)) {
    const dt = fromISO(d);
    const other = d < firstOfMonth || d > lastOfMonth;
    const label = `<span>${dt.getDate()}</span>`;
    const exams = examsOn(d), evs = eventsOn(d);
    let inner = exams.map(r => `<span class="chip exam">🎓 ${esc(r.name)} ${examHours(r)}</span>`).join('');
    inner += evs.map(e => `<span class="chip ev" style="--c:${e.color}" data-act="event-edit" data-id="${e.id}">📌 ${e.start} ${esc(e.title)}</span>`).join('');
    if (!inRange(d)) {
      cells += `<div class="cell out ${other ? 'other' : ''}" data-act="event-new" data-date="${d}" title="Ajouter un événement"><div class="num">${label}</div>${inner}</div>`;
      continue;
    }
    const day = ensureDay(d);
    if (day.kind === 'off') inner += '<span class="muted">😴 Repos</span>';
    else {
      const per = {}; let free = 0;
      day.blocks.filter(b => b.type === 'work' && !blockedBy(d, b)).forEach(b => {
        const r = b.subjectId && rootOf(b.subjectId);
        if (r) per[r.id] = (per[r.id] || 0) + blockMin(b); else free += blockMin(b);
      });
      inner += Object.entries(per).map(([id, m]) => `<span class="chip" style="--c:${subj(id).color}">${esc(subj(id).name)} · ${fmtH(m)}</span>`).join('');
      if (free) inner += `<span class="chip free">🌿 ${fmtH(free)} libre</span>`;
    }
    const tplName = S.templates.find(x => x.id === day.templateId)?.name;
    cells += `<div class="cell ${other ? 'other' : ''} ${day.kind === 'off' ? 'off' : ''} ${d === t ? 'today' : ''} ${exams.length ? 'examday' : ''}" data-act="cal-day" data-date="${d}">
      <div class="num">${label}<small>${day.kind === 'off' ? '' : esc((tplName || 'perso') + (day.custom ? ' ✎' : ''))}</small></div>${inner}</div>`;
  }
  return `<div class="cal">${cells}</div>`;
}

// ---------- vues semaine / jour (grille horaire) ----------
function timeGrid(dates, wide) {
  const all = dates.map(d => calItems(d));
  let minH = 8, maxH = 20;
  all.flat().forEach(it => { minH = Math.min(minH, Math.floor(tmin(it.start) / 60)); maxH = Math.max(maxH, Math.ceil(tmin(it.end) / 60)); });
  maxH = Math.min(maxH, 24);
  const PX = wide ? 60 : 46, H = (maxH - minH) * PX;
  const y = t => (tmin(t) - minH * 60) * PX / 60;
  const t = todayISO();
  const now = new Date(), nowMin = now.getHours() * 60 + now.getMinutes();
  let hours = '';
  for (let h = minH; h < maxH; h++) hours += `<div class="hl" style="top:${(h - minH) * PX}px">${pad(h)}:00</div>`;
  const cols = dates.map((d, i) => {
    const exams = examsOn(d), day = inRange(d) ? ensureDay(d) : null;
    const items = all[i].sort((a, b) => (a.kind === 'block' ? 0 : 1) - (b.kind === 'block' ? 0 : 1)).map(it => {
      const top = y(it.start), h = Math.max(16, y(it.end) - top);
      const overlay = it.kind !== 'block';
      const act = it.kind === 'event' ? `data-act="event-edit" data-id="${it.id}"` : `data-act="cal-day" data-date="${d}"`;
      return `<div class="ti ti-${it.kind} ${it.faint ? 'faint' : ''} ${it.blocked ? 'blocked' : ''} ${it.done ? 'done' : ''} ${overlay ? 'over' : ''}"
        style="top:${top}px;height:${h}px;--c:${it.color}" ${act} title="${esc(it.title)} · ${it.start}–${it.end}">
        <b>${it.icon} ${esc(it.title)}${it.blocked ? ' (annulée)' : ''}</b>${h >= 34 ? `<small>${it.start}–${it.end}</small>` : ''}</div>`;
    }).join('');
    const nowLine = d === t && nowMin >= minH * 60 && nowMin <= maxH * 60 ? `<div class="nowline" style="top:${(nowMin - minH * 60) * PX / 60}px"></div>` : '';
    return `<div class="tcol ${d === t ? 'today' : ''}">
      <div class="thead ${exams.length ? 'examday' : ''}" data-act="${wide ? 'open-day' : 'cal-day'}" data-date="${d}">
        <span class="dn">${fromISO(d).toLocaleDateString('fr-BE', { weekday: wide ? 'long' : 'short' })}</span> <b>${fromISO(d).getDate()}</b>
        ${day && day.kind === 'off' ? '<small>😴 repos</small>' : ''}${!inRange(d) ? '<small>hors blocus</small>' : ''}</div>
      <div class="tbody" style="height:${H}px;background-size:100% ${PX}px" data-act="grid-click" data-date="${d}" data-h0="${minH}" data-px="${PX}">${items}${nowLine}</div>
    </div>`;
  }).join('');
  return `<div class="tgrid ${wide ? 'wide' : ''}"><div class="tgut"><div class="thead"></div><div class="tbody" style="height:${H}px">${hours}</div></div>${cols}</div>
    <p class="muted" style="margin:8px 0 0">Astuce : clique dans une case vide pour ajouter un événement à cette heure-là.</p>`;
}

function calendarCard() {
  const { start, end } = S.settings;
  if (!calRef) calRef = clampToBlocus(todayISO());
  let title, body;
  if (calMode === 'month') {
    const d = fromISO(calRef); title = `${MONTHS[d.getMonth()]} ${d.getFullYear()}`; body = monthGrid(calRef);
  } else if (calMode === 'week') {
    const m = mondayOf(calRef), dates = [0, 1, 2, 3, 4, 5, 6].map(i => addDays(m, i));
    title = `Semaine du ${fromISO(m).getDate()} ${MONTHS[fromISO(m).getMonth()]}`; body = timeGrid(dates, false);
  } else {
    title = fmtDate(calRef, true); body = timeGrid([calRef], true) + `<div class="row end" style="margin-top:10px"><button class="btn" data-act="open-day" data-date="${calRef}">✏️ Modifier les sessions de ce jour</button><button class="btn" data-act="day-goto" data-date="${calRef}">Voir dans « Aujourd'hui »</button></div>`;
  }
  const modes = [['month', 'Mois'], ['week', 'Semaine'], ['day', 'Jour']].map(([k, l]) => `<button class="${calMode === k ? 'on' : ''}" data-act="cal-mode" data-m="${k}">${l}</button>`).join('');
  return `<div class="card"><div class="calbar">
      <div class="seg" style="--c:var(--accent)">${modes}</div>
      <button class="btn" data-act="cal-nav" data-n="-1">◀</button><button class="btn sm" data-act="cal-nav" data-n="0">Aujourd'hui</button><button class="btn" data-act="cal-nav" data-n="1">▶</button>
      <h3 class="caltitle">${title}</h3><span class="spacer"></span>
      <button class="btn primary" data-act="event-new" data-date="${calMode === 'day' ? calRef : clampToBlocus(todayISO())}">+ Ajouter un événement</button>
    </div>${body}
    <div class="legend"><span><i style="--c:#ef4444"></i>Examen</span><span><i style="--c:#0ea5e9"></i>Événement</span><span><i style="--c:#475569"></i>Session libre (marge)</span><span class="muted">Clique sur un jour pour l'ouvrir.</span></div></div>`;
}
const clampToBlocus = d => (d < S.settings.start ? S.settings.start : d > S.settings.end ? S.settings.end : d);

function balanceCard() {
  const from = maxD(todayISO(), S.settings.start);
  const rs = roots().filter(r => r.examDate && r.examDate > from).sort((a, b) => a.examDate.localeCompare(b.examDate));
  if (!rs.length) return '';
  const rows = rs.map(r => {
    const need = remainingMinutes(r), pl = plannedMinutes(r.id, from, addDays(r.examDate, -1));
    const ratio = need ? pl / need : 1;
    const tag = ratio >= 0.97 ? '<span class="tag ok">✅ couvert</span>' : ratio >= 0.8 ? '<span class="tag warn">⚠️ un peu juste</span>' : '<span class="tag red">❌ insuffisant</span>';
    return `<div class="bal-row"><span class="dot" style="--c:${r.color}"></span><b>${esc(r.name)}</b>
      <span class="muted">${fmtDate(r.examDate)} · J-${diffDays(todayISO(), r.examDate)}</span>
      <div>${pbar('', pl, need, r.color, `${fmtH(pl)} prévues / ${fmtH(need)} nécessaires (${Math.round(ratio * 100)} %)`)}</div>${tag}</div>`;
  }).join('');
  return `<div class="card"><div class="row" style="margin-bottom:6px"><h3 style="margin:0">⚖️ Bilan de la répartition</h3>
    <span class="muted">— par ordre d'examen ; les premiers examens sont servis en priorité</span></div>${rows}</div>`;
}
function eventsCard() {
  const t = todayISO();
  const list = [...S.events].sort((a, b) => (a.date + a.start).localeCompare(b.date + b.start)).filter(e => e.date >= t);
  return `<div class="card"><div class="row" style="margin-bottom:8px"><h3 style="margin:0">📌 Mes événements</h3><span class="muted">— rendez-vous, sport, séance de questions, anniversaire…</span></div>
    ${list.length ? list.map(e => `<div class="ev-row" style="--c:${e.color}"><span class="dot"></span><b>${esc(e.title)}</b>
      <span class="muted">${fmtDate(e.date)} · ${e.start}–${e.end}</span>${e.block ? '<span class="tag">bloque le travail</span>' : ''}
      <span class="spacer"></span><button class="btn sm" data-act="event-edit" data-id="${e.id}">Modifier</button></div>`).join('')
      : '<p class="muted" style="margin:0">Aucun événement à venir.</p>'}</div>`;
}

// ---------- éditeur d'événement ----------
let evDraft = null;
function eventEditor() {
  const e = evDraft;
  return `<h2>${e.isNew ? '📌 Nouvel événement' : '📌 Modifier l\'événement'}</h2>
    <div class="grid-form" style="grid-template-columns:2fr 1fr 1fr 1fr">
      <label class="f">Titre<input type="text" id="ev-title" value="${esc(e.title)}" placeholder="ex : Dentiste, séance Q&R, match de foot…"></label>
      <label class="f">Date<input type="date" id="ev-date" value="${e.date}"></label>
      <label class="f">Début<input type="time" id="ev-start" value="${e.start}"></label>
      <label class="f">Fin<input type="time" id="ev-end" value="${e.end}"></label>
    </div>
    <div class="row" style="margin-top:12px">
      <span class="muted">Couleur</span>
      ${EV_COLORS.map(c => `<button class="swatch" style="--c:${c}" data-act="ev-color" data-c="${c}"></button>`).join('')}
      <input type="color" id="ev-color" value="${e.color}">
    </div>
    <label class="row" style="margin-top:12px"><input type="checkbox" id="ev-block" ${e.block ? 'checked' : ''}>
      <span>Je ne peux pas travailler pendant cet événement <small>(les sessions de travail qui tombent en même temps sont annulées et le temps est redistribué)</small></span></label>
    <label class="f" style="margin-top:12px">Note (optionnel)<input type="text" id="ev-note" value="${esc(e.note || '')}"></label>
    <div class="row" style="margin-top:18px">
      ${e.isNew ? '' : '<button class="btn danger" data-act="event-del">Supprimer</button>'}
      <span class="spacer"></span>
      <button class="btn" data-act="modal-close">Annuler</button>
      <button class="btn primary" data-act="event-save">Enregistrer</button>
    </div>`;
}
function openEvent(ev) { evDraft = ev; openModal(eventEditor); setTimeout(() => $('#ev-title')?.focus(), 30); }

function viewCalendar() {
  const { start, end } = S.settings;
  const t = todayISO();
  const rs = roots();
  const noDate = rs.filter(r => !r.examDate);
  const head = stepHead(stepN('calendar'), '📅 Mon calendrier', 'Laisse l\'app remplir ton calendrier : chaque créneau « Matière 1, 2, 3… » de tes journées reçoit une matière selon son importance et la date de l\'examen. Ajoute tes propres événements, et change de vue (mois, semaine, jour) pour voir ton planning comme tu préfères.');
  const datesCard = `<div class="card row"><span>📆 Blocus du <b>${fmtDate(start)}</b> au <b>${fmtDate(end)}</b></span>
    ${rs.filter(r => r.examDate).map(r => `<span class="tag" style="border-color:${r.color}">🎓 ${esc(r.name)} · ${fmtDate(r.examDate)} ${examHours(r)}</span>`).join('')}
    <span class="spacer"></span><button class="btn sm" data-act="tab" data-view="blocus">Modifier les dates</button></div>`;
  if (start > end) return head + datesCard + '<div class="card" style="border-color:var(--warn)">⚠️ La date de fin est avant la date de début.</div>';
  materializeRange(); save();

  const rf = rangeForm || { from: maxD(t, start), to: end, tpl: S.settings.defaultTemplateId, kind: 'study', wd: [1, 1, 1, 1, 1, 1, 1], skipExam: true };
  rangeForm = rf;
  const tplOpts = S.templates.map(x => `<option value="${x.id}" ${rf.tpl === x.id ? 'selected' : ''}>${esc(x.name)}</option>`).join('');
  const wd = ['Lu', 'Ma', 'Me', 'Je', 'Ve', 'Sa', 'Di'].map((n, i) => `<label><input type="checkbox" data-act="rf" data-k="wd" data-i="${i}" ${rf.wd[i] ? 'checked' : ''}>${n}</label>`).join('');

  const anyAssigned = Object.values(S.days).some(d => d.blocks.some(b => b.subjectId));
  return head + datesCard + `
    <div class="card"><div class="row"><div style="flex:1;min-width:260px"><h3 style="margin-bottom:4px">🤖 Remplir mon calendrier</h3>
      <span class="muted">Attribue une matière à chaque créneau libre (à partir d'aujourd'hui) en respectant la répartition de tes journées (matin / après-midi / soir), l'importance de chaque matière et la proximité des examens. Les sessions qui tombent pendant un examen ou un de tes événements sont ignorées.</span></div>
      <div class="col-opts"><label class="muted"><input type="checkbox" id="apReset" ${anyAssigned ? '' : 'checked'}> tout recalculer</label>
      <label class="muted" title="Quand il reste plus de temps que nécessaire (souvent après les premiers examens)">Temps en trop : <select data-act="set-surplus">
        <option value="free" ${S.settings.surplus !== 'fill' ? 'selected' : ''}>laisser en marge libre (proportionnel)</option>
        <option value="fill" ${S.settings.surplus === 'fill' ? 'selected' : ''}>tout remplir</option></select></label></div>
      <button class="btn primary big" data-act="autoplan" ${noDate.length === rs.length ? 'disabled' : ''}>${anyAssigned ? '🔄 Recalculer' : '✨ Remplir le calendrier'}</button></div>
      ${noDate.length ? `<p class="muted" style="margin-bottom:0">⚠️ Sans date d'examen, ces matières ne seront pas planifiées : ${noDate.map(r => esc(r.name)).join(', ')}.</p>` : ''}</div>
    ${anyAssigned ? balanceCard() : ''}
    ${calendarCard()}
    ${eventsCard()}
    <details class="card" data-id="rangeform" ${openCards.has('rangeform') ? 'open' : ''}><summary><b>🗓️ Modifier plusieurs jours d'un coup</b> <span class="muted">(ex : mettre tous les dimanches en repos)</span></summary>
      <div class="row" style="margin-top:12px">
        <label class="f">Du<input type="date" data-act="rf" data-k="from" value="${rf.from}"></label>
        <label class="f">Au<input type="date" data-act="rf" data-k="to" value="${rf.to}"></label>
        <label class="f">Type<select data-act="rf" data-k="kind"><option value="study" ${rf.kind === 'study' ? 'selected' : ''}>Jour d'étude</option><option value="off" ${rf.kind === 'off' ? 'selected' : ''}>Repos</option></select></label>
        ${rf.kind === 'study' ? `<label class="f">Type de journée<select data-act="rf" data-k="tpl">${tplOpts}</select></label>` : ''}
      </div>
      <div class="weekdays" style="margin:10px 0">${wd}</div>
      <div class="row"><label class="muted"><input type="checkbox" data-act="rf" data-k="skipExam" ${rf.skipExam ? 'checked' : ''}> ne pas toucher aux jours d'examen</label>
      <span class="spacer"></span><button class="btn" data-act="range-apply">Appliquer</button></div>
    </details>
    ${stepFoot(stepN('calendar'), { hint: anyAssigned ? '' : 'Remplis d\'abord ton calendrier' })}`;
}

function dayEditor(date) {
  const day = ensureDay(date);
  const exams = examsOn(date);
  const tplOpts = S.templates.map(x => `<option value="${x.id}">${esc(x.name)}</option>`).join('');
  return `<h2 style="text-transform:capitalize">${fmtDate(date, true)}</h2>
    ${exams.map(r => `<div class="tag red" style="margin-bottom:8px">🎓 Examen : ${esc(r.name)} ${examHours(r)}</div>`).join(' ')}
    ${exams.length ? `<p class="muted" style="margin:0 0 10px">${day.examAdapted && !day.custom ? '✅ Journée adaptée automatiquement à l’horaire de l’examen.' : 'Ce jour a été modifié à la main.'}</p>` : ''}
    <div class="row" style="margin-bottom:14px">
      <label class="f">Type de jour<select data-act="day-kind" data-date="${date}">
        <option value="study" ${day.kind === 'study' ? 'selected' : ''}>📚 Jour d'étude</option>
        <option value="off" ${day.kind === 'off' ? 'selected' : ''}>😴 Repos</option></select></label>
      <label class="f">Appliquer un modèle<span class="row"><select id="dayTpl">${tplOpts}</select><button class="btn" data-act="day-apply-tpl" data-date="${date}">Appliquer</button></span></label>
      <label class="f" style="flex:1">Note<input type="text" data-act="day-note" data-date="${date}" value="${esc(day.note)}" placeholder="ex : séance de questions-réponses à 14h"></label>
    </div>
    <div class="row" style="margin-bottom:10px">${eventsOn(date).map(e => `<span class="chip ev" style="--c:${e.color};display:inline-block" data-act="event-edit" data-id="${e.id}">📌 ${e.start}–${e.end} ${esc(e.title)}</span>`).join('')}
      <button class="btn sm" data-act="event-new" data-date="${date}">+ Événement</button></div>
    ${day.kind === 'off' ? '<p class="muted">Jour de repos : aucun bloc de travail compté. Profite 😎</p>' : blockEditor('day:' + date, day.blocks)}
    <div class="row end" style="margin-top:14px">
      ${day.custom ? `<button class="btn" data-act="day-reset" data-date="${date}" title="Revenir au type de journée prévu (et l'adapter à l'examen s'il y en a un)">↺ Réinitialiser ce jour</button>` : ''}
      <span class="spacer"></span>
      <button class="btn" data-act="day-goto" data-date="${date}">Voir dans « Aujourd'hui »</button>
      <button class="btn primary" data-act="modal-close">OK</button></div>`;
}

// Remplissage automatique du calendrier — répartition PROPORTIONNELLE au temps nécessaire.
// 1) Les créneaux « toujours cette matière » et les matières choisies à la main sont gardés.
// 2) Objectif de chaque matière = son temps nécessaire × un même coefficient pour tout le monde,
//    le plus haut possible sans dépasser le temps disponible avant chaque examen
//    (si le temps manque avant les premiers examens, ce sont eux qui fixent le coefficient).
// 3) Placement jour par jour : la matière dont l'objectif est le plus « serré » par rapport au temps
//    qu'il lui reste avant son examen passe en premier (les premiers examens d'abord), une matière
//    différente par créneau dans la journée si possible, et la veille d'un examen, toute la journée va à cette matière.
// 4) Le temps en trop (souvent après les premiers examens, quand il ne reste que de petites matières)
//    reste libre = marge pour rattraper les sessions reportées — ou est réparti si l'option « tout remplir » est choisie.
function autoplan(reset, silent) {
  const from = maxD(todayISO(), S.settings.start);
  const rs = roots().filter(r => r.examDate && r.examDate > from).sort((a, b) => a.examDate.localeCompare(b.examDate));
  if (!rs.length) { if (!silent) toast('Ajoute d\'abord des matières avec une date d\'examen à venir.'); return; }
  const fillAll = S.settings.surplus === 'fill';
  materializeRange();
  if (reset) for (const [d, day] of Object.entries(S.days)) if (d >= from) day.blocks.forEach(b => { if (b.type === 'work' && !b.done && !b.locked && !b.missed && !isPast(d, b)) b.subjectId = null; });

  // --- créneaux, jour par jour ---
  const days = [];
  for (let d = from; d <= S.settings.end; d = addDays(d, 1)) {
    const day = S.days[d], groups = [];
    if (day && day.kind !== 'off') for (const b of sortBlocks(day.blocks)) {
      if (b.type !== 'work' || b.missed || blockedBy(d, b) || isPast(d, b)) continue;
      const key = b.slot ? 's' + b.slot : 'p' + dayPart(b.start);              // sans « Matière x » : matin / après-midi / soir
      let g = groups.find(x => x.key === key);
      if (!g) groups.push(g = { key, slot: b.slot, blocks: [] });
      g.blocks.push(b);
    }
    // créneaux imposés : matière fixe du type de journée, matière déjà choisie dans ce créneau, ou veille d'examen
    const veilleOf = rs.filter(r => diffDays(d, r.examDate) === 1);
    const nOn = id => sum(groups, x => x.blocks.filter(bl => bl.subjectId === id).length);
    groups.forEach(g => {
      const free = g.blocks.filter(b => !b.subjectId && !b.done);
      if (!free.length) return;
      const fixed = g.slot && subj(g.slot);
      let t = fixed && (!fixed.examDate || fixed.examDate > d) ? fixed : null;
      if (!t) { const already = g.blocks.find(b => b.subjectId); if (already) t = subj(already.subjectId); }
      // veille d'examen : la matière de l'examen du lendemain (comptée dans sa part, pas en plus)
      if (!t) t = [...veilleOf].sort((a, c) => nOn(a.id) - nOn(c.id))[0] || null;
      if (t) free.forEach(b => { b.subjectId = t.id; });
    });
    groups.forEach(g => { g.free = g.blocks.filter(b => !b.subjectId && !b.done); g.min = sum(g.free, blockMin); g.eff = effMin(g.min); });
    days.push({ d, groups: groups.filter(g => g.min > 0), all: groups, cap: sum(groups, g => g.eff) }); // capacité « efficace »
  }
  const P = [0]; days.forEach((x, i) => P.push(P[i] + x.cap));               // capacité libre cumulée
  const idxOf = date => clamp(diffDays(from, date), 0, days.length);
  const capUntil = r => P[idxOf(r.examDate)];                                  // libre d'ici la veille de l'examen

  // --- objectifs proportionnels (même coefficient pour tous, limité par le temps avant chaque examen) ---
  const base = {}, target = {}, rem = {}, got = {};
  rs.forEach(r => { base[r.id] = Math.max(0, remainingMinutes(r) - plannedMinutes(r.id, from)); got[r.id] = 0; });
  const open = new Set(rs.filter(r => base[r.id] > 0).map(r => r.id));
  let kFirst = null;
  while (open.size) {
    let kMin = Infinity, jMin = -1;
    rs.forEach((r, j) => {
      const pre = rs.slice(0, j + 1);
      const a = sum(pre.filter(x => open.has(x.id)), x => base[x.id]);
      if (!a) return;
      const k = (capUntil(r) - sum(pre.filter(x => !open.has(x.id)), x => target[x.id] || 0)) / a;
      if (k < kMin - 1e-9 || (Math.abs(k - kMin) < 1e-9 && j > jMin)) { kMin = k; jMin = j; }
    });
    if (kFirst === null) kFirst = kMin;
    const cap = fillAll ? Infinity : Math.max(1, kFirst);                     // pas de « bonus » démesuré pour les petites matières
    const k = Math.max(0, Math.min(kMin, cap));
    const freeze = k < kMin ? [...open] : rs.slice(0, jMin + 1).filter(x => open.has(x.id)).map(x => x.id);
    freeze.forEach(id => { target[id] = base[id] * k; open.delete(id); });
  }
  rs.forEach(r => { target[r.id] = target[r.id] || 0; rem[r.id] = target[r.id]; });

  // --- placement jour par jour ---
  let assigned = 0, leftover = 0;
  const credit = {};                                                           // « droit » accumulé de chaque matière → étalement régulier
  rs.forEach(r => { credit[r.id] = 0; });
  days.forEach((day, i) => {
    let used = 0;
    const count = {};
    day.all.forEach(g => g.blocks.forEach(b => { const r = b.subjectId && rootOf(b.subjectId); if (r) count[r.id] = (count[r.id] || 0) + 1; }));
    const capLeft = r => Math.max(1, capUntil(r) - P[i] - used);

    for (const g of day.groups) {
      const cands = rs.filter(r => r.examDate > day.d);
      let pick = null;
      const want = cands.filter(r => rem[r.id] >= g.eff * 0.4);
      if (want.length) {
        // chaque matière gagne une part de ce créneau = la part du temps restant avant son examen qu'il lui faut encore
        want.forEach(r => { credit[r.id] = Math.min(credit[r.id] + g.eff * Math.min(1, rem[r.id] / capLeft(r)), g.eff * 1.2); }); // pas d'accumulation pendant les périodes chargées
        // faisable ? (si ce créneau va à x — ou reste libre si x = null — les examens qui passent avant ont-ils encore assez de temps ?)
        const blocking = x => {
          let load = 0;
          for (const r of want) {
            load += rem[r.id];
            if (x && want.indexOf(r) >= want.indexOf(x)) break;
            if (load > capLeft(r) - g.eff * 0.5) return want[0];
          }
          return null;
        };
        // une matière différente pour chaque créneau de la journée si possible (sinon, celle qui revient le moins)
        const ranked = want.filter(r => credit[r.id] >= g.eff * 0.5)
          .map(r => ({ r, n: count[r.id] || 0, sc: credit[r.id] / g.eff }))
          .sort((a, b) => (a.n - b.n) || (b.sc - a.sc));
        for (const c of ranked) if (!blocking(c.r)) { pick = c.r; break; }
        if (!pick) pick = blocking(null);                                      // rester libre mettrait un examen en danger
      }
      if (!pick && fillAll && cands.length) {
        // option « tout remplir » : le surplus est réparti en proportion de l'importance
        let bs = -Infinity;
        for (const r of cands) {
          let sc = Math.max(base[r.id], 60) / (got[r.id] + 60);
          if (count[r.id]) sc /= 1000 * count[r.id];                          // déjà vue aujourd'hui : en dernier recours
          if (sc > bs) { bs = sc; pick = r; }
        }
      }
      // matière déjà vue aujourd'hui → on essaie une autre matière, tant que les examens qui passent avant
      // gardent le temps qui leur est NÉCESSAIRE (on rogne seulement sur leur « bonus »)
      if (pick && count[pick.id]) {
        const needLeft = r => Math.max(0, base[r.id] - got[r.id]);
        const alts = cands.filter(r => !count[r.id] && needLeft(r) >= g.eff * 0.4).sort((a, b) => credit[b.id] - credit[a.id]);
        for (const x of alts) {
          let load = 0, ok = true;
          for (const r of cands) {
            if (r === x) break;
            load += needLeft(r);
            if (load > capLeft(r) - g.eff + g.eff * 0.25) { ok = false; break; }
          }
          if (ok) { pick = x; break; }
        }
      }
      used += g.eff;
      if (!pick) { leftover += g.min; continue; }                              // marge libre
      g.free.forEach(b => { b.subjectId = pick.id; assigned++; });
      credit[pick.id] -= g.eff;
      rem[pick.id] -= g.eff; got[pick.id] += g.eff;
      count[pick.id] = (count[pick.id] || 0) + 1;
    }
  });
  save(); render();
  if (silent) return;
  const short = rs.filter(r => base[r.id] - got[r.id] > Math.max(45, base[r.id] * 0.12));
  const k = kFirst === null ? 1 : Math.min(fillAll ? kFirst : Math.max(1, kFirst), kFirst);
  toast(`✅ ${assigned} sessions attribuées, en proportion du temps nécessaire à chaque matière (≈ ${Math.round(k * 100)} %).`
    + (leftover > 30 ? `<br>🌿 ${fmtH(leftover)} de marge laissées libres (pour rattraper les sessions reportées, ou souffler).` : '')
    + (short.length ? `<br>⚠️ Pas assez de temps pour : ${short.map(r => `${esc(r.name)} (manque ${fmtH(base[r.id] - got[r.id])})`).join(', ')}` : ''), 8000);
}

// =====================================================================
// PRÉPARATION EN 4 ÉTAPES
// =====================================================================
const STEPS = [
  { n: 1, view: 'subjects',   label: 'Mes matières', done: () => roots().length > 0 },
  { n: 2, view: 'blocus',     label: 'Mon blocus',   done: () => !!S.progress.blocus },
  { n: 3, view: 'templates',  label: 'Mes journées', done: () => !!S.progress.days },
  { n: 4, view: 'importance', label: 'Importance',   done: () => !!S.progress.importance },
  { n: 5, view: 'calendar',   label: 'Calendrier',   done: () => !!S.progress.calendar },
];
const stepN = v => STEPS.find(s => s.view === v).n;
const setupDone = () => STEPS.every(s => s.done());
function stepHead(n, title, desc) {
  const bar = STEPS.map(s => `<button class="st ${s.n === n ? 'cur' : ''} ${s.done() ? 'ok' : ''}" data-act="tab" data-view="${s.view}">
      <i>${s.done() && s.n !== n ? '✓' : s.n}</i><span>${s.label}</span></button>`).join('<span class="st-line"></span>');
  return `<div class="stepbar">${bar}</div>
    <div class="stephead"><div class="stepnum">Étape ${n} sur ${STEPS.length}</div><h2>${title}</h2><p class="muted">${desc}</p></div>`;
}
function stepFoot(n, { disabled = false, hint = '' } = {}) {
  const prev = STEPS[n - 2], next = STEPS[n];
  return `<div class="stepfoot">
    ${prev ? `<button class="btn" data-act="tab" data-view="${prev.view}">← ${prev.label}</button>` : ''}
    <span class="spacer"></span>${hint ? `<span class="muted">${hint}</span>` : ''}
    <button class="btn primary big" data-act="step-next" data-n="${n}" ${disabled ? 'disabled' : ''}>
      ${next ? `Valider → Étape ${n + 1} : ${next.label}` : 'Terminer → Voir ma journée'}</button></div>`;
}

// ---------------------------------------------------------------------
// Étape 1 : Mes matières
// ---------------------------------------------------------------------
function viewSubjects() {
  const rs = roots();
  return stepHead(1, '📚 Mes matières', 'Liste tous les cours que tu dois étudier pendant ce blocus. Si un cours est composé de plusieurs parties (ex : Chimie → Thermo, Cinétique), ajoute des sous-matières.') +
    `<div class="card"><div class="add-row">
      <input type="text" id="newSubj" placeholder="Nom du cours (ex : Chimie générale) puis Entrée" autofocus>
      <button class="btn primary" data-act="subj-add">+ Ajouter la matière</button>
    </div></div>
    ${rs.length ? rs.map(subjectCard).join('') : '<div class="card empty"><div class="big">📚</div>Aucune matière pour l\'instant. Commence par ajouter ton premier cours ci-dessus.<p><button class="btn" data-act="load-demo">ou charger un exemple</button></p></div>'}
    ${stepFoot(1, { disabled: !rs.length, hint: rs.length ? `${rs.length} matière${rs.length > 1 ? 's' : ''}` : '' })}`;
}
function subjectCard(r) {
  const subs = children(r.id);
  const tk = tasksOf(r.id), tkDone = tk.filter(t => t.done);
  const tOpts = sel => `<option value="${r.id}" ${sel === r.id ? 'selected' : ''}>(général)</option>` + subs.map(s => `<option value="${s.id}" ${sel === s.id ? 'selected' : ''}>${esc(s.name)}</option>`).join('');
  const subsHtml = subs.map(s => `<div class="sub-row">
      <span style="color:var(--muted)">↳</span>
      <input type="text" data-act="subj-field" data-id="${s.id}" data-field="name" value="${esc(s.name)}" style="flex:1">
      <button class="btn icon danger" data-act="subj-del" data-id="${s.id}" title="Supprimer la sous-matière">✕</button></div>`).join('');
  const tasks = [...tk].sort((x, y) => x.done - y.done).map(t => `<div class="task-row ${t.done ? 'done' : ''}">
      <input type="checkbox" data-act="task-done" data-id="${t.id}" ${t.done ? 'checked' : ''}>
      <input type="text" class="t-title" data-act="task-field" data-id="${t.id}" data-field="title" value="${esc(t.title)}">
      ${subs.length ? `<select data-act="task-field" data-id="${t.id}" data-field="subjectId">${tOpts(t.subjectId)}</select>` : ''}
      <input type="text" class="t-est" data-act="task-field" data-id="${t.id}" data-field="estimate" value="${t.estimate ? fmtH(t.estimate) : ''}" placeholder="durée" title="Durée estimée (ex : 45, 1h30)">
      <button class="btn icon danger" data-act="task-del" data-id="${t.id}" title="Supprimer">✕</button></div>`).join('');

  return `<div class="card subj1" style="--c:${r.color}">
    <div class="row">
      <input type="color" data-act="subj-field" data-id="${r.id}" data-field="color" value="${r.color}" title="Couleur">
      <input type="text" class="subj-name" data-act="subj-field" data-id="${r.id}" data-field="name" value="${esc(r.name)}">
      <span class="spacer"></span>
      <button class="btn icon danger" data-act="subj-del" data-id="${r.id}" title="Supprimer la matière">🗑</button>
    </div>
    <div class="subs">${subsHtml}
      <div class="add-row"><input type="text" id="ns-${r.id}" placeholder="+ sous-matière (ex : Thermodynamique) puis Entrée" data-enter="sub-add" data-id="${r.id}"><button class="btn sm" data-act="sub-add" data-id="${r.id}">Ajouter</button></div>
    </div>
    <details class="todo" data-id="todo-${r.id}" ${openCards.has('todo-' + r.id) ? 'open' : ''}>
      <summary>📝 To-do list <small>(optionnel) · ${tk.length ? `${tkDone.length}/${tk.length} tâches · ${fmtH(taskMinutes(r.id, true))} restantes` : 'vide'}</small></summary>
      ${tasks}
      <div class="add-row">
        <input type="text" id="nt-${r.id}" placeholder="Nouvelle tâche (ex : Refaire les exercices du chap. 3)" data-enter="task-add" data-id="${r.id}">
        ${subs.length ? `<select id="nts-${r.id}">${tOpts(r.id)}</select>` : ''}
        <input type="text" id="nte-${r.id}" placeholder="durée (1h30)" style="width:110px" data-enter="task-add" data-id="${r.id}">
        <button class="btn" data-act="task-add" data-id="${r.id}">+ Tâche</button>
      </div>
    </details>
  </div>`;
}

// ---------------------------------------------------------------------
// Étape 2 : Mon blocus (dates + examens)
// ---------------------------------------------------------------------
function viewBlocus() {
  const { start, end } = S.settings;
  const t = todayISO();
  const rs = roots();
  const lastExam = rs.reduce((m, r) => (r.examDate && r.examDate > m ? r.examDate : m), '');
  const noDate = rs.filter(r => !r.examDate);
  const nDays = start <= end ? diffDays(start, end) + 1 : 0;
  const sorted = [...rs].sort((a, b) => (a.examDate || '9999').localeCompare(b.examDate || '9999'));
  const exams = sorted.map(r => {
    const out = r.examDate && (r.examDate < start || r.examDate > end);
    return `<div class="exam-row" style="--c:${r.color}"><span class="dot"></span><b>${esc(r.name)}</b>
      <input type="date" data-act="subj-field" data-id="${r.id}" data-field="examDate" value="${r.examDate || ''}">
      <label class="hm">de <input type="time" data-act="subj-field" data-id="${r.id}" data-field="examTime" value="${r.examTime || ''}"></label>
      <label class="hm">à <input type="time" data-act="subj-field" data-id="${r.id}" data-field="examEnd" value="${r.examEnd || ''}"></label>
      ${!r.examDate ? '<span class="tag warn">date manquante</span>' : out ? '<span class="tag warn">hors du blocus</span>' : `<span class="tag">${fmtDate(r.examDate)} · J-${diffDays(t, r.examDate)}</span>`}</div>`;
  }).join('');
  // frise : un carré par jour
  let strip = '';
  if (nDays > 0 && nDays <= 120) for (let d = start; d <= end; d = addDays(d, 1)) {
    const ex = examsOn(d);
    strip += `<span class="sd ${ex.length ? 'ex' : ''} ${weekdayIdx(d) === 0 ? 'mon' : ''}" style="${ex.length ? `--c:${ex[0].color}` : ''}" title="${fmtDate(d)}${ex.length ? ' — ' + ex.map(r => esc(r.name)).join(', ') : ''}"></span>`;
  }
  return stepHead(2, '📆 Mon blocus', 'Indique quand commence ton blocus et la date (et l\'heure) de chaque examen. Ça permet de savoir combien de jours tu as devant toi.') +
    `<div class="card"><h3>Période</h3>
      <div class="row">
        <label class="f">Début du blocus<input type="date" data-act="set" data-k="start" value="${start}"></label>
        <label class="f">Fin (dernier examen)<input type="date" data-act="set" data-k="end" value="${end}"></label>
        ${lastExam && lastExam !== end ? `<button class="btn sm" data-act="end-last-exam" style="align-self:flex-end">Caler la fin sur le dernier examen (${fmtDate(lastExam)})</button>` : ''}
        <span class="spacer"></span>
        <div class="stat" style="padding:8px 14px"><div class="l">Durée</div><div class="v" style="font-size:20px">${nDays} jours</div></div>
      </div>
      ${start > end ? '<p style="color:var(--bad)">⚠️ La date de fin est avant la date de début.</p>' : ''}
      ${strip ? `<div class="strip">${strip}</div><small>Un carré = un jour (trait = lundi), en couleur : les examens.</small>` : ''}
    </div>
    <div class="card"><h3>🎓 Mes examens</h3>${exams}</div>
    ${stepFoot(2, { hint: noDate.length ? `⚠️ ${noDate.length} matière(s) sans date d'examen` : '' })}`;
}

// ---------------------------------------------------------------------
// Étape 4 : Importance
// ---------------------------------------------------------------------
const MAST_LABEL = { 0: 'Rien', 20: 'Un peu', 40: 'La moitié', 60: 'Bien', 80: 'Presque tout' };
function seg(id, field, value, labels) {
  return `<div class="seg">${Object.entries(labels).map(([v, l]) =>
    `<button class="${Number(value) === Number(v) ? 'on' : ''}" data-act="seg" data-id="${id}" data-field="${field}" data-v="${v}">${l}</button>`).join('')}</div>`;
}
function availCard(need) {
  const av = availability();
  const ratio = need ? av.minutes / need : 9;
  const cls = ratio >= 1.1 ? 'ok' : ratio >= 0.9 ? 'warn' : 'bad';
  const msg = ratio >= 1.1 ? `✅ Tu as de la marge : ${fmtH(av.minutes - need)} en plus (pour réviser ou souffler).`
    : ratio >= 0.9 ? '⚠️ C\'est juste : le temps disponible couvre à peu près le besoin.'
    : `❌ Il manque ≈ ${fmtH(need - av.minutes)}. Ajoute des sessions dans tes journées, ou réduis l'importance de certaines matières.`;
  return `<div class="card"><div class="grid3">
      <div><div class="l muted">⏳ Disponible (étape 3)</div><div class="sim-big" style="font-size:30px">${fmtH(av.minutes)}</div></div>
      <div><div class="l muted">📚 Besoin estimé</div><div class="sim-big" style="font-size:30px;color:var(--text)">${fmtH(need)}</div></div>
      <div>${pbar('Besoin / disponible', need, av.minutes, ratio >= 0.9 ? 'var(--ok)' : 'var(--bad)')}</div>
    </div><div class="verdict ${cls}">${msg}</div></div>`;
}
function viewImportance() {
  const rs = roots();
  if (!rs.length) return stepHead(stepN('importance'), '⚖️ Importance des matières', '') + '<div class="card empty">Ajoute d\'abord tes matières à l\'étape 1.<p><button class="btn primary" data-act="tab" data-view="subjects">← Étape 1</button></p></div>';
  const total = sum(rs, needMinutes);
  const ranking = [...rs].sort((a, b) => needMinutes(b) - needMinutes(a)).map((r, i) => {
    const m = needMinutes(r);
    return `<div class="rank"><span class="rk">${i + 1}</span><span class="dot" style="--c:${r.color}"></span><b>${esc(r.name)}</b>
      <div class="track"><div class="fill" style="width:${m / total * 100}%;--c:${r.color}"></div></div>
      <span class="rh">${fmtH(m)}</span><small>${Math.round(m / total * 100)} %</small></div>`;
  }).join('');

  const cards = rs.map(r => {
    const subs = children(r.id);
    const need = needMinutes(r);
    const subW = sum(subs, s => SIZE_H[s.size || 3]);
    const forced = Number(r.manualHours) > 0;
    return `<div class="card imp" style="--c:${r.color}">
      <div class="row imp-top"><span class="dot"></span><b class="imp-name">${esc(r.name)}</b><span class="spacer"></span>
        <span class="imp-h">≈ ${fmtH(need)}</span><small>${forced ? 'forcé' : 'de travail estimé'}</small></div>
      <div class="imp-grid">
        <span>Importance / quantité de matière</span>${seg(r.id, 'size', r.size || 3, SIZE_LABEL)}
        <span>Difficulté pour moi</span>${seg(r.id, 'difficulty', r.difficulty || 3, DIFF_LABEL)}
        <span>Ce que je maîtrise déjà</span>${seg(r.id, 'mastery', r.mastery || 0, MAST_LABEL)}
        <span>Crédits ECTS <small>(optionnel)</small></span>
        <div class="row"><input type="number" min="0" max="30" data-act="subj-field" data-id="${r.id}" data-field="credits" value="${r.credits || ''}" placeholder="—" style="width:80px">
          <span class="muted">Forcer le nombre d'heures :</span><input type="number" min="0" data-act="subj-field" data-id="${r.id}" data-field="manualHours" value="${r.manualHours || ''}" placeholder="auto" style="width:80px"></div>
      </div>
      ${subs.length ? `<div class="imp-subs"><div class="muted" style="margin-bottom:6px">Poids des sous-matières dans ${esc(r.name)} :</div>
        ${subs.map(s => `<div class="imp-sub"><span>↳ ${esc(s.name)}</span>${seg(s.id, 'size', s.size || 3, SIZE_LABEL)}<b>≈ ${fmtH(need * SIZE_H[s.size || 3] / subW)}</b></div>`).join('')}</div>` : ''}
    </div>`;
  }).join('');

  return stepHead(stepN('importance'), '⚖️ Importance des matières', 'Pour chaque matière, dis si c\'est une grosse matière qui demande beaucoup de travail, si elle est difficile pour toi et ce que tu sais déjà. L\'app en déduit le temps de travail nécessaire, utilisé ensuite pour remplir ton calendrier.') +
    availCard(total) +
    `<div class="card"><div class="row" style="margin-bottom:8px"><h3 style="margin:0">Classement</h3><span class="spacer"></span><span class="muted">Total : <b style="color:var(--text)">${fmtH(total)}</b> de travail</span></div>${ranking}</div>
    ${cards}${stepFoot(stepN('importance'))}`;
}

// =====================================================================
// VUE : Simulateur
// =====================================================================
let sim = null; // { id, size, difficulty, mastery, credits, examDate }
function simFrom(id) {
  const r = subj(id);
  sim = r ? { id, size: r.size || 3, difficulty: r.difficulty || 3, mastery: r.mastery || 0, credits: r.credits || 0, examDate: r.examDate || '' }
          : { id: '', size: 3, difficulty: 3, mastery: 0, credits: 0, examDate: '' };
}
function viewSimulator() {
  if (!sim) simFrom(roots()[0]?.id || '');
  const s = sim;
  const slider = (k, min, max, step, lab) => `<div class="slider"><span>${lab}</span>
    <input type="range" min="${min}" max="${max}" step="${step}" value="${s[k]}" data-sim="${k}"><b id="sv-${k}"></b></div>`;
  return `<div class="grid2">
    <div class="card"><h3>🧮 Combien de temps pour cette matière ?</h3>
      <label class="f">Matière<select data-act="sim-pick">${subjectOptions(s.id, { rootsOnly: true, empty: '➕ Matière hypothétique' })}</select></label>
      <div style="margin-top:12px">
        ${slider('size', 1, 5, 1, 'Taille')}
        ${slider('difficulty', 1, 5, 1, 'Difficulté')}
        ${slider('mastery', 0, 80, 20, 'Déjà maîtrisé')}
        ${slider('credits', 0, 15, 1, 'Crédits ECTS')}
        <div class="slider"><span>Date d'examen</span><input type="date" data-sim="examDate" value="${s.examDate}"><span></span></div>
      </div>
      <p class="muted">Formule : base selon la taille (8h → 60h, moyennée avec ${S.settings.hoursPerCredit}h/crédit si tu donnes les ECTS) × difficulté × (1 − maîtrise). Si ta to-do list est plus longue, c'est elle qui compte. Le simulateur regarde aussi ton planning réel et les autres examens.</p>
      ${s.id ? '<button class="btn primary" data-act="sim-apply">Enregistrer ces réglages dans la matière</button>' : ''}
    </div>
    <div class="card" id="simResult">${simResult()}</div></div>`;
}
function simResult() {
  const s = sim;
  const r = s.id ? subj(s.id) : null;
  const est = estimate(s);
  const taskMin = r ? taskMinutes(r.id) : 0;
  const forced = r && Number(r.manualHours) > 0;
  const needMin = forced ? r.manualHours * 60 : Math.max(est.hours * 60, taskMin);
  const studied = r ? studiedMinutes(r.id) : 0;
  const remaining = Math.max(0, needMin - studied);
  let h = `<div class="muted">Temps de travail conseillé</div><div class="sim-big">≈ ${fmtH(needMin)}</div>
    <div class="sim-line"><span>Base (${SIZE_LABEL[s.size]}${s.credits ? `, ${s.credits} ECTS` : ''})</span><b>${fmtH(est.base * 60)}</b></div>
    <div class="sim-line"><span>× difficulté (${DIFF_LABEL[s.difficulty]})</span><b>× ${est.diff.toFixed(2)}</b></div>
    <div class="sim-line"><span>× maîtrise (${s.mastery} %)</span><b>× ${est.mast.toFixed(2)}</b></div>
    <div class="sim-line"><span>= estimation</span><b>${fmtH(est.hours * 60)}</b></div>
    ${r ? `<div class="sim-line"><span>To-do list (total estimé)</span><b>${fmtH(taskMin)}</b></div>` : ''}
    ${forced ? `<div class="sim-line"><span>⚠️ Valeur forcée dans la matière</span><b>${fmtH(needMin)}</b></div>` : ''}
    ${r ? `<div class="sim-line"><span>Déjà étudié</span><b>${fmtH(studied)}</b></div>
    <div class="sim-line"><span>Reste à faire</span><b>${fmtH(remaining)}</b></div>` : ''}
    <div class="muted" style="margin-top:8px">≈ ${Math.ceil(remaining / 110)} blocs de ~2h</div>`;

  if (s.examDate) {
    const from = maxD(todayISO(), S.settings.start);
    const to = addDays(s.examDate, -1);
    if (to < from) return h + '<div class="verdict bad">L\'examen est avant la période restante du blocus.</div>';
    const av = workMinutesBetween(from, to);
    // matières dont l'examen tombe avant (ou le même jour) : tout leur reste doit être fait avant
    const others = roots().filter(o => o.id !== s.id && o.examDate && o.examDate >= from && o.examDate <= s.examDate)
      .map(o => ({ label: `${o.name} (examen avant)`, part: remainingMinutes(o) })).filter(x => x.part > 0);
    // matières dont l'examen tombe après : seulement ce qui ne tient pas dans le temps restant après cet examen
    const later = roots().filter(o => o.id !== s.id && o.examDate && o.examDate > s.examDate);
    if (later.length) {
      const lastExam = later.reduce((m, o) => maxD(m, o.examDate), s.examDate);
      const after = workMinutesBetween(s.examDate, addDays(lastExam, -1)).minutes;
      const overflow = Math.max(0, sum(later, remainingMinutes) - after);
      if (overflow > 0) others.push({ label: `matières suivantes (${later.map(o => o.name).join(', ')}) à avancer`, part: overflow });
    }
    const consumed = sum(others, x => x.part);
    const free = Math.max(0, av.minutes - consumed);
    const ratio = remaining ? free / remaining : 9;
    const cls = ratio >= 1 ? 'ok' : ratio >= 0.8 ? 'warn' : 'bad';
    const msg = ratio >= 1 ? '✅ Ça passe ! Tu as assez de temps.' : ratio >= 0.8 ? '⚠️ C\'est serré : il faudra être efficace ou prendre des heures en plus.' : `❌ Pas assez de temps : il manque ≈ ${fmtH(remaining - free)}. Ajoute des blocs de travail, réduis une autre matière, ou priorise ta to-do.`;
    h += `<h4>Dans ton planning (du ${fmtDate(from)} à la veille de l'examen)</h4>
      <div class="sim-line"><span>Temps de travail planifié (${av.days} jours d'étude)</span><b>${fmtH(av.minutes)}</b></div>
      ${others.map(x => `<div class="sim-line"><span class="muted">− ${esc(x.label)}</span><span class="muted">${fmtH(x.part)}</span></div>`).join('')}
      <div class="sim-line"><span>Disponible pour cette matière</span><b>${fmtH(free)}</b></div>
      <div class="sim-line"><span>Rythme conseillé</span><b>${av.days ? fmtH(remaining / av.days) + ' / jour' : '—'}</b></div>
      <div class="verdict ${cls}">${msg}</div>`;
  }
  return h;
}
function updateSimLabels() {
  const s = sim; if (!s) return;
  const set = (k, v) => { const e = $('#sv-' + k); if (e) e.textContent = v; };
  set('size', SIZE_LABEL[s.size]); set('difficulty', DIFF_LABEL[s.difficulty]); set('mastery', s.mastery + ' %'); set('credits', s.credits ? s.credits + ' ECTS' : '—');
}

// =====================================================================
// VUE : Modèles de journée
// =====================================================================
function examPreview() {
  const r = roots().filter(x => x.examDate && inRange(x.examDate)).sort((a, b) => a.examDate.localeCompare(b.examDate))[0];
  if (!r) return '<p class="muted" style="margin-bottom:0">Encode une date d\'examen à l\'étape 2 pour voir un aperçu.</p>';
  const day = ensureDay(r.examDate);
  const items = [...day.blocks.map(b => ({ s: b.start, e: b.end, t: b.type === 'work' ? `📚 ${b.subjectId ? esc(subjName(b.subjectId)) : 'Travail'}` : `${BTYPES[b.type]?.icon || ''} ${esc(b.label || BTYPES[b.type]?.label)}`, c: b.type === 'work' ? slotColor(b.slot) : BTYPES[b.type]?.color })),
    ...examsOn(r.examDate).map(x => ({ s: examStart(x), e: examEndT(x), t: `🎓 <b>Examen ${esc(x.name)}</b>`, c: '#ef4444' }))].sort((a, b) => tmin(a.s) - tmin(b.s));
  return `<div class="preview"><div class="muted" style="margin-bottom:6px">Aperçu : ${fmtDate(r.examDate, true)} (examen ${esc(r.name)} ${examHours(r)})${day.custom ? ' — <i>jour modifié à la main, non adapté automatiquement</i>' : ''}</div>
    ${items.map(i => `<div class="pv" style="--c:${i.c}"><span>${i.s}–${i.e}</span><span>${i.t}</span></div>`).join('')}</div>`;
}
function viewTemplates() {
  const days = ['Lundi', 'Mardi', 'Mercredi', 'Jeudi', 'Vendredi', 'Samedi', 'Dimanche'];
  const opts = sel => S.templates.map(t => `<option value="${t.id}" ${sel === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('') +
    `<option value="off" ${sel === 'off' ? 'selected' : ''}>😴 Repos</option>`;
  const weekWork = sum(S.settings.week, tid => sum((S.templates.find(t => t.id === tid)?.blocks || []).filter(b => b.type === 'work'), blockMin));
  const week = `<div class="card"><div class="row" style="margin-bottom:10px"><h3 style="margin:0">🗓️ Ma semaine type</h3><span class="spacer"></span>
      <span class="muted">≈ <b style="color:var(--text)">${fmtH(weekWork)}</b> de travail par semaine</span></div>
    <div class="week">${days.map((n, i) => `<label class="f">${n}<select data-act="week" data-i="${i}">${opts(S.settings.week[i])}</select></label>`).join('')}</div>
    </div>
    <div class="card"><h3>🎓 Les jours d'examen</h3>
      <label class="radio"><input type="radio" name="edm" data-act="set-edm" value="adapt" ${S.settings.examDayMode !== 'template' ? 'checked' : ''}>
        <span><b>Adapter ma journée habituelle à l'horaire de l'examen</b> <small>(recommandé)</small><br>
        <span class="muted">On garde le type de journée prévu ce jour-là, on retire ce qui tombe pendant l'examen, on ajoute le trajet et un moment pour souffler, et les repas sont déplacés si besoin.</span></span></label>
      ${S.settings.examDayMode !== 'template' ? `<div class="row" style="margin:6px 0 10px 28px">
        <label class="f">Trajet / préparation avant (min)<input type="number" min="0" max="240" step="15" data-act="set" data-k="examBefore" value="${S.settings.examBefore}" style="width:120px"></label>
        <label class="f">Retour / décompresser après (min)<input type="number" min="0" max="480" step="15" data-act="set" data-k="examAfter" value="${S.settings.examAfter}" style="width:120px"></label>
      </div>` : ''}
      <label class="radio"><input type="radio" name="edm" data-act="set-edm" value="template" ${S.settings.examDayMode === 'template' ? 'checked' : ''}>
        <span><b>Utiliser toujours le même type de journée</b> : <select data-act="set-examtpl" ${S.settings.examDayMode === 'template' ? '' : 'disabled'}>${S.templates.map(t => `<option value="${t.id}" ${S.settings.examTemplateId === t.id ? 'selected' : ''}>${esc(t.name)}</option>`).join('')}</select></span></label>
      ${examPreview()}
    </div>`;
  const tpls = S.templates.map(t => {
    const w = sum(t.blocks.filter(b => b.type === 'work'), blockMin);
    return `<details class="card tplcard" data-id="tpl-${t.id}" ${openCards.has('tpl-' + t.id) ? 'open' : ''}>
      <summary><b>${esc(t.name)}</b> <span class="muted">· ${fmtH(w)} de travail</span> ${slotSummary(t.blocks)}
        ${S.settings.examTemplateId === t.id ? '<span class="tag red">jours d\'examen</span>' : ''}</summary>
      <div class="row" style="margin:12px 0">
        <label class="f">Nom<input type="text" data-act="tpl-name" data-id="${t.id}" value="${esc(t.name)}"></label>
        <span class="spacer"></span>
        ${S.settings.examTemplateId === t.id ? '' : `<button class="btn sm" data-act="tpl-exam" data-id="${t.id}">Utiliser pour les jours d'examen</button>`}
        <button class="btn sm" data-act="tpl-dup" data-id="${t.id}">Dupliquer</button>
        <button class="btn sm danger" data-act="tpl-del" data-id="${t.id}">Supprimer</button>
      </div>${blockEditor('tpl:' + t.id, t.blocks)}</details>`;
  }).join('');
  materializeRange();
  const av = availability();
  const total = `<div class="card total"><div><div class="l">⏳ Temps de travail total à répartir</div>
      <div class="v">${fmtH(av.minutes)}</div>
      <div class="muted">${av.days} jours d'étude du ${fmtDate(av.from)} au ${fmtDate(S.settings.end)} · ≈ ${av.days ? fmtH(av.minutes / av.days) : '—'} par jour</div></div></div>`;
  return stepHead(stepN('templates'), '⏰ Mes journées', 'Découpe tes journées comme tu veux : sessions de travail, pauses, repas, sport… Pour chaque session de travail, choisis un créneau « Matière 1 / 2 / 3 » : les sessions avec le même numéro seront consacrées à la même matière (ex : le matin Matière 1, l\'après-midi Matière 2, le soir Matière 3). L\'app choisira ensuite quelles matières mettre dans ces créneaux.') +
    total + week +
    `<div class="row" style="margin:20px 0 10px"><h3 style="margin:0">Mes types de journée</h3><span class="muted">— clique pour modifier</span><span class="spacer"></span><button class="btn" data-act="tpl-add">+ Nouveau type de journée</button></div>` +
    tpls + stepFoot(stepN('templates'));
}

// =====================================================================
// VUE : Paramètres
// =====================================================================
function viewSettings() {
  const st = S.settings;
  const a = k => `data-act="set" data-k="${k}"`;
  return `<div class="card"><h3>Réglages</h3><div class="grid-form">
      <label class="f">Durée focus par défaut (min)<input type="number" min="5" max="240" ${a('focusMinutes')} value="${st.focusMinutes}"></label>
      <label class="f">Pause par défaut (min)<input type="number" min="1" max="60" ${a('breakMinutes')} value="${st.breakMinutes}"></label>
      <label class="f">Heures de travail par crédit ECTS<input type="number" min="1" max="15" ${a('hoursPerCredit')} value="${st.hoursPerCredit}"></label>
    </div><p class="muted">Les dates du blocus et des examens se règlent dans l'étape 4 (Calendrier).</p></div>
    <div class="card"><h3>Sauvegarde</h3>
      <p class="muted" style="margin-top:0">Tout est stocké localement dans ce navigateur. Exporte régulièrement un fichier de sauvegarde.</p>
      <div class="row"><button class="btn" data-act="export">⬇️ Exporter (JSON)</button><button class="btn" data-act="import">⬆️ Importer</button>
      <span class="spacer"></span><button class="btn" data-act="load-demo">Charger un exemple</button><button class="btn danger" data-act="reset">Tout effacer</button></div></div>
    <div class="card"><h3>Pop-up du mode focus</h3><p class="muted" style="margin:0">Le chrono s'ouvre dans une petite fenêtre flottante qui reste au-dessus de tes autres fenêtres (Chrome / Edge). Tu peux continuer à utiliser ton PC normalement. Sur les autres navigateurs, il s'ouvre dans une petite fenêtre classique.</p></div>`;
}

// =====================================================================
// MODE FOCUS (pop-up flottant) — calé sur le planning du jour
// =====================================================================
let F = JSON.parse(localStorage.getItem(FKEY) || 'null'); // { kind:'work'|'break'|'done', subjectId, blockId, ref, date, total, endAt, paused, remaining, label, next }
let pipWin = null, pipKind = null;
const saveF = () => localStorage.setItem(FKEY, JSON.stringify(F));
const fRemaining = () => !F ? 0 : F.paused ? F.remaining : Math.max(0, Math.round((F.endAt - Date.now()) / 1000));
const fmtClock = s => s >= 3600 ? `${Math.floor(s / 3600)}:${pad(Math.floor(s / 60) % 60)}:${pad(s % 60)}` : `${pad(Math.floor(s / 60))}:${pad(s % 60)}`;

// ---------- lecture du planning ----------
const nowMinutes = () => { const n = new Date(); return n.getHours() * 60 + n.getMinutes() + n.getSeconds() / 60; };
const timeOn = (date, hhmm) => { const d = fromISO(date); d.setHours(0, tmin(hhmm), 0, 0); return d.getTime(); };
function scheduleToday() {
  const d = todayISO();
  if (!inRange(d)) return [];
  const day = ensureDay(d);
  if (day.kind === 'off') return [];
  return sortBlocks([...day.blocks]).filter(b => !blockedBy(d, b) && !b.missed).map(b => ({ ...b, date: d }));
}
function schedNow() {
  const m = nowMinutes(), list = scheduleToday();
  return {
    cur: list.find(b => tmin(b.start) <= m && m < tmin(b.end)),
    next: list.find(b => tmin(b.start) > m),
    nextWork: list.find(b => b.type === 'work' && !b.done && tmin(b.start) > m),
  };
}
const itemLabel = b => b.type === 'work' ? (b.subjectId ? subjName(b.subjectId) : 'Session de travail') : (b.label || BTYPES[b.type]?.label || 'Pause');
const itemIcon = b => b.type === 'work' ? '📚' : (BTYPES[b.type]?.icon || '☕');

// ---------- démarrage / arrêt ----------
function startFocus({ subjectId, minutes, endAt, blockId = null, ref = null, date = todayISO(), kind = 'work', label = '', popup = true }) {
  if (F && F.kind === 'work') stopFocus(false, true);
  endAt = endAt || Date.now() + minutes * 60000;
  const total = Math.max(60, Math.round((endAt - Date.now()) / 1000));
  F = { kind, subjectId, blockId, ref: ref || blockId, date, label, total, endAt, paused: false, remaining: total };
  saveF(); schedPrompt = null;
  if ('Notification' in window && Notification.permission === 'default') Notification.requestPermission();
  if (popup || (pipWin && !pipWin.closed)) openFloating();
  updateFocusUI(); closeModal();
}
// lance le chrono pour une session / pause du planning, jusqu'à son heure de fin
function startBlockFocus(date, bid, popup = true) {
  const b = ensureDay(date).blocks.find(x => x.id === bid); if (!b) return;
  if (b.type === 'work' && !b.subjectId) { toast('Choisis d\'abord la matière de cette session.'); return; }
  const now = Date.now(), st = timeOn(date, b.start), en = timeOn(date, b.end);
  const endAt = now < st || now >= en ? now + blockMin(b) * 60000 : en; // en avance (ou autre jour) : durée complète
  startFocus({ kind: b.type === 'work' ? 'work' : 'break', subjectId: b.subjectId || null, blockId: b.type === 'work' ? b.id : null,
               ref: b.id, date, endAt, label: itemLabel(b), popup });
}
function toggleFocusPause() {
  if (!F || F.kind === 'done') return;
  if (F.paused) { F.endAt = Date.now() + F.remaining * 1000; F.paused = false; }
  else { F.remaining = fRemaining(); F.paused = true; }
  saveF(); updateFocusUI();
}
function addFocus(min) {
  if (!F || F.kind === 'done') return;
  if (F.paused) F.remaining += min * 60; else F.endAt += min * 60000;
  F.total += min * 60; saveF(); updateFocusUI();
}
function stopFocus(completed, silent) {
  if (!F) return;
  if (F.kind === 'work') {
    const minutes = Math.round((F.total - fRemaining()) / 60);
    if (F.blockId && completed) setBlockDone(F.date, F.blockId, true, minutes);
    else if (minutes >= 1 && F.subjectId) S.logs.push({ id: uid(), date: F.date, subjectId: F.subjectId, minutes, blockId: null });
    save();
    if (!silent) toast(`⏱️ ${fmtH(minutes)} enregistrées${F.subjectId ? ' en ' + esc(subjName(F.subjectId)) : ''}.`);
  }
  if (F.ref) dismissed.add(F.ref);
  F = null; saveF();
  if (!silent) { closeFloating(); render(); }
}
// ce qui vient juste après dans le planning (commence dans les 10 prochaines minutes)
function upcomingAfter(ref) {
  const { cur, next } = schedNow();
  const c = cur && cur.id !== ref && !(cur.type === 'work' && cur.done) ? cur : null;
  const n = c || (next && tmin(next.start) - nowMinutes() <= 10 ? next : null);
  return n ? { date: n.date, id: n.id, type: n.type, start: n.start, end: n.end, label: itemLabel(n), icon: itemIcon(n), subjectId: n.subjectId || null } : null;
}
function finishFocus() {
  const wasWork = F.kind === 'work';
  const { subjectId, ref } = F;
  if (wasWork) { stopFocus(true, true); render(); } else { if (ref) dismissed.add(ref); }
  const next = upcomingAfter(ref);
  beep(wasWork ? 3 : 2);
  const nextTxt = next ? `Ensuite : ${next.icon} ${next.label} (${next.start}–${next.end})` : '';
  notify(wasWork ? '✅ Session terminée !' : '⏰ Fin de la pause', nextTxt || (wasWork ? 'Bien joué, prends une pause.' : 'On s\'y remet 💪'));
  // enchaînement automatique avec le planning
  if (S.settings.focusAuto && next && (next.type !== 'work' || next.subjectId)) {
    startBlockFocus(next.date, next.id, false);
    toast(wasWork ? '✅ Session enregistrée — on enchaîne avec le planning.' : '⏰ C\'est reparti !');
    return;
  }
  if (wasWork) toast('✅ Session terminée et enregistrée !');
  F = { kind: 'done', after: wasWork ? 'work' : 'break', subjectId, next }; saveF();
  updateFocusUI();
}
function beep(n) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < n; i++) {
      const o = ctx.createOscillator(), g = ctx.createGain();
      o.frequency.value = 880; o.connect(g); g.connect(ctx.destination);
      const t = ctx.currentTime + i * 0.35;
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.3, t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
      o.start(t); o.stop(t + 0.3);
    }
  } catch (e) { /* ignore */ }
}
function notify(title, body) { try { if ('Notification' in window && Notification.permission === 'granted') new Notification(title, { body }); } catch (e) { } }

// ---------- rappels quand une session arrive ----------
let schedPrompt = null;               // { kind:'soon'|'now', item }
const dismissed = new Set();     // sessions pour lesquelles on ne redemande plus
const reminded = new Set();
function checkSchedule() {
  if (F && F.kind !== 'done') { return; }
  const { cur, nextWork } = schedNow();
  const m = nowMinutes();
  let p = null;
  if (cur && cur.type === 'work' && !cur.done && cur.subjectId && !dismissed.has(cur.id) && tmin(cur.end) - m > 5) {
    p = { kind: 'now', item: cur };
    if (!reminded.has('now' + cur.id)) {
      reminded.add('now' + cur.id);
      if (m - tmin(cur.start) < 3) {           // la session vient de commencer
        if (S.settings.focusAuto && !(F && F.kind === 'done')) { startBlockFocus(cur.date, cur.id, false); notify('🎯 Focus lancé', `${itemLabel(cur)} jusqu'à ${cur.end}`); return; }
        beep(2); notify('📚 C\'est l\'heure de ta session', `${itemLabel(cur)} · ${cur.start}–${cur.end}`);
      }
    }
  } else if (nextWork && nextWork.subjectId && !dismissed.has(nextWork.id) && tmin(nextWork.start) - m <= 5) {
    p = { kind: 'soon', item: nextWork };
    if (!reminded.has('soon' + nextWork.id)) { reminded.add('soon' + nextWork.id); notify('⏰ Dans 5 minutes', `${itemLabel(nextWork)} · ${nextWork.start}–${nextWork.end}`); }
  }
  const changed = JSON.stringify(p && [p.kind, p.item.id]) !== JSON.stringify(schedPrompt && [schedPrompt.kind, schedPrompt.item.id]);
  schedPrompt = p;
  if (changed) renderBanner();
}

// ---------- pop-up ----------
const FOCUS_CSS = `
  *{box-sizing:border-box} html,body{margin:0;height:100%;background:#12131c;color:#e6e8ef;font:14px "Segoe UI",system-ui,sans-serif;overflow:hidden}
  .w{height:100%;display:flex;flex-direction:column;justify-content:center;align-items:center;gap:7px;padding:10px;border-top:4px solid var(--c)}
  .s{font-size:13px;color:#a5a9bb;text-align:center;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
  .s b{color:#e6e8ef}
  .t{font-size:44px;font-weight:800;font-variant-numeric:tabular-nums;letter-spacing:1px;line-height:1}
  .p .t{opacity:.5}
  .bar{width:90%;height:6px;background:#2b3042;border-radius:9px;overflow:hidden}.bar div{height:100%;background:var(--c);transition:width 1s linear}
  .b{display:flex;gap:6px;flex-wrap:wrap;justify-content:center}
  button{background:#1f2330;color:#e6e8ef;border:1px solid #2b3042;border-radius:8px;padding:5px 10px;cursor:pointer;font:inherit}
  button:hover{border-color:#818cf8} button.pr{background:#6366f1;border-color:#6366f1}
  .m{font-size:17px;font-weight:700;text-align:center}`;

function focusMarkup() {
  if (!F) return '';
  if (F.kind === 'done') {
    const n = F.next;
    const nextBtn = n ? `<button class="pr" id="fNext">${n.type === 'work' ? '▶' : n.icon} ${esc(n.label)} jusqu'à ${n.end}</button>`
      : F.after === 'work' ? `<button class="pr" id="fBreak">☕ Pause ${S.settings.breakMinutes} min</button>` : `<button class="pr" id="fAgain">▶ Nouvelle session</button>`;
    return `<div class="w" style="--c:#22c55e"><div class="m">${F.after === 'work' ? '✅ Session terminée !' : '⏰ Fin de la pause'}</div>
      <div class="s">${n ? `Ensuite : <b>${esc(n.label)}</b> (${n.start}–${n.end})` : F.after === 'work' ? 'Bravo, prends une vraie pause 🙂' : 'Prêt pour la suite ?'}</div>
      <div class="b">${nextBtn}<button id="fClose">Fermer</button></div></div>`;
  }
  const color = F.kind === 'break' ? '#14b8a6' : subjColor(F.subjectId);
  const name = F.kind === 'break' ? '☕ ' + (F.label || 'Pause') : '🎯 ' + (F.subjectId ? subjName(F.subjectId) : 'Focus');
  const until = F.ref ? ` · jusqu'à ${mtime(Math.round((new Date(F.endAt).getHours() * 60) + new Date(F.endAt).getMinutes()))}` : '';
  return `<div class="w" id="fW" style="--c:${color}"><div class="s">${esc(name)}${until}</div><div class="t" id="fT">--:--</div>
    <div class="bar"><div id="fB"></div></div>
    <div class="b"><button id="fP">⏸</button><button id="f5">+5</button><button id="fS" title="Arrêter">■ Stop</button></div></div>`;
}
function bindFocusButtons(doc) {
  const on = (id, fn) => { const e = doc.getElementById(id); if (e) e.onclick = fn; };
  on('fP', toggleFocusPause); on('f5', () => addFocus(5)); on('fS', () => stopFocus(false));
  on('fNext', () => { const n = F?.next; if (n) startBlockFocus(n.date, n.id); });
  on('fBreak', () => startFocus({ kind: 'break', minutes: S.settings.breakMinutes, subjectId: null }));
  on('fAgain', () => startFocus({ subjectId: F?.subjectId || null, minutes: S.settings.focusMinutes }));
  on('fClose', () => { F = null; saveF(); closeFloating(); updateFocusUI(); });
}
// app Windows (Electron) : petite fenêtre « toujours au-dessus » ; app téléphone (Capacitor) : pas de pop-up
const IS_DESKTOP_APP = /Electron/i.test(navigator.userAgent);
const IS_MOBILE_APP = !!(window.Capacitor && window.Capacitor.isNativePlatform && window.Capacitor.isNativePlatform());
async function openFloating() {
  try {
    if (pipWin && !pipWin.closed) { pipKind = null; updateFocusUI(); return; }
    if (IS_MOBILE_APP) { renderBanner(); return; }                              // app téléphone : chrono dans le bandeau
    if ('documentPictureInPicture' in window && !IS_DESKTOP_APP) {
      pipWin = await documentPictureInPicture.requestWindow({ width: 300, height: 175 });
    } else {
      pipWin = window.open('', 'blocusFocus', 'width=320,height=205,menubar=no,toolbar=no,location=no,status=no');
    }
    if (!pipWin) { toast('Pop-up bloqué par le navigateur : autorise les pop-ups pour cette page.'); return; }
    pipWin.document.title = 'Focus';
    const st = pipWin.document.createElement('style'); st.textContent = FOCUS_CSS; pipWin.document.head.appendChild(st);
    pipWin.addEventListener('pagehide', () => { pipWin = null; pipKind = null; renderBanner(); });
    pipKind = null; updateFocusUI();
  } catch (e) { console.warn(e); renderBanner(); }
}
function closeFloating() { try { if (pipWin && !pipWin.closed) pipWin.close(); } catch (e) { } pipWin = null; pipKind = null; }

function updateFocusUI() {
  const rem = fRemaining();
  if (pipWin && !pipWin.closed) {
    const d = pipWin.document;
    const key = F ? F.kind + (F.after || '') + (F.subjectId || '') + (F.ref || '') + (F.next?.id || '') : 'none';
    if (key !== pipKind) { d.body.innerHTML = focusMarkup(); bindFocusButtons(d); pipKind = key; }
    if (F && F.kind !== 'done') {
      const t = d.getElementById('fT'); if (t) t.textContent = fmtClock(rem);
      const b = d.getElementById('fB'); if (b) b.style.width = (100 - rem / F.total * 100) + '%';
      const p = d.getElementById('fP'); if (p) p.textContent = F.paused ? '▶' : '⏸';
      const w = d.getElementById('fW'); if (w) w.classList.toggle('p', F.paused);
    }
    if (!F) closeFloating();
  }
  document.title = F && F.kind !== 'done' ? `${fmtClock(rem)} · ${F.kind === 'break' ? 'Pause' : 'Focus'}` : 'Blocus Planner';
  renderBanner();
}
function renderBanner() {
  const el = $('#banner');
  if (!F) {
    if (schedPrompt) {
      const it = schedPrompt.item, m = nowMinutes();
      el.innerHTML = `<div class="fb sched" style="--c:${subjColor(it.subjectId)}">
        <span>${schedPrompt.kind === 'now' ? '📚 <b>C\'est l\'heure de ta session</b>' : `⏰ <b>Dans ${Math.max(1, Math.ceil(tmin(it.start) - m))} min</b>`} :
          ${esc(itemLabel(it))} <span class="muted">(${it.start}–${it.end})</span></span>
        <span class="spacer"></span>
        <button class="btn sm primary" data-act="focus-sched" data-date="${it.date}" data-bid="${it.id}">▶ Lancer le focus ${schedPrompt.kind === 'now' ? `jusqu'à ${it.end}` : 'maintenant'}</button>
        <button class="btn sm" data-act="prompt-dismiss" data-bid="${it.id}">Plus tard</button></div>`;
    } else el.innerHTML = '';
    return;
  }
  const pipOpen = pipWin && !pipWin.closed;
  if (F.kind === 'done') {
    const n = F.next;
    el.innerHTML = `<div class="fb"><b>${F.after === 'work' ? '✅ Session terminée !' : '⏰ Fin de la pause'}</b>
      ${n ? `<span>Ensuite : ${n.icon} ${esc(n.label)} (${n.start}–${n.end})</span>` : ''}<span class="spacer"></span>
      ${n ? `<button class="btn sm primary" data-act="focus-sched" data-date="${n.date}" data-bid="${n.id}">${n.type === 'work' ? '▶ Lancer' : n.icon + ' Lancer'} jusqu'à ${n.end}</button>`
        : F.after === 'work' ? `<button class="btn sm primary" data-act="focus-break">☕ Pause ${S.settings.breakMinutes} min</button>` : '<button class="btn sm primary" data-act="focus-open">▶ Nouvelle session</button>'}
      <button class="btn sm" data-act="focus-dismiss">OK</button></div>`;
    return;
  }
  const rem = fRemaining();
  const endTxt = F.ref ? ` <span class="muted">jusqu'à ${mtime(new Date(F.endAt).getHours() * 60 + new Date(F.endAt).getMinutes())}</span>` : '';
  el.innerHTML = `<div class="fb ${F.kind === 'break' ? 'brk' : ''}">
    <span>${F.kind === 'break' ? '☕ ' + esc(F.label || 'Pause') : '🎯 ' + esc(F.subjectId ? subjName(F.subjectId) : 'Focus')}${endTxt}</span>
    <span class="t">${fmtClock(rem)}</span>${F.paused ? '<span class="tag warn">en pause</span>' : ''}
    <span class="spacer"></span>
    <button class="btn sm" data-act="focus-pause">${F.paused ? '▶ Reprendre' : '⏸ Pause'}</button>
    <button class="btn sm" data-act="focus-plus">+5 min</button>
    ${pipOpen ? '' : '<button class="btn sm" data-act="focus-pip">↗ Ouvrir le pop-up</button>'}
    <button class="btn sm danger" data-act="focus-stop">■ Arrêter</button></div>`;
}
function focusPicker(preset) {
  const { cur, nextWork, next } = schedNow();
  const m = nowMinutes();
  let plan = '';
  if (!inRange(todayISO())) plan = '<p class="muted">Aujourd\'hui ne fait pas partie de ton blocus.</p>';
  else {
    if (cur && cur.type === 'work' && !cur.done) {
      plan += `<div class="fp-item" style="--c:${subjColor(cur.subjectId)}"><div><b>En cours : ${esc(itemLabel(cur))}</b><br>
        <span class="muted">${cur.start}–${cur.end} · il reste ${fmtH(Math.ceil(tmin(cur.end) - m))}</span></div>
        <button class="btn primary" data-act="focus-sched" data-date="${cur.date}" data-bid="${cur.id}" ${cur.subjectId ? '' : 'disabled'}>▶ Focus jusqu'à ${cur.end}</button></div>`;
    } else if (cur && cur.type !== 'work') {
      plan += `<div class="fp-item" style="--c:${BTYPES[cur.type]?.color}"><div><b>${itemIcon(cur)} ${esc(itemLabel(cur))}</b> jusqu'à ${cur.end}<br>
        <span class="muted">il reste ${fmtH(Math.ceil(tmin(cur.end) - m))}</span></div>
        <button class="btn" data-act="focus-sched" data-date="${cur.date}" data-bid="${cur.id}">⏱️ Chrono jusqu'à ${cur.end}</button></div>`;
    }
    if (nextWork) {
      plan += `<div class="fp-item" style="--c:${subjColor(nextWork.subjectId)}"><div><b>Prochaine session : ${esc(itemLabel(nextWork))}</b><br>
        <span class="muted">${nextWork.start}–${nextWork.end} · dans ${fmtH(Math.ceil(tmin(nextWork.start) - m))}</span></div>
        <button class="btn" data-act="focus-sched" data-date="${nextWork.date}" data-bid="${nextWork.id}" ${nextWork.subjectId ? '' : 'disabled'}>▶ Commencer maintenant</button></div>`;
    }
    if (!plan) plan = '<p class="muted">Plus aucune session prévue aujourd\'hui. Tu peux lancer un focus libre ci-dessous.</p>';
  }
  return `<h2>🎯 Mode focus</h2>
    <p class="muted">Un petit chrono flottant reste au-dessus de tes fenêtres : tu peux continuer à utiliser ton PC. Le temps est automatiquement ajouté à la matière.</p>
    <h4 style="margin-top:4px">Selon mon planning</h4>${plan}
    <label class="row" style="margin:10px 0 4px"><input type="checkbox" data-act="focus-auto" ${S.settings.focusAuto ? 'checked' : ''}>
      <span>Suivre mon planning automatiquement <small>(le chrono démarre tout seul au début de chaque session et enchaîne avec les pauses prévues)</small></span></label>
    <h4>Focus libre</h4>
    <div class="row">
      <label class="f" style="flex:1">Matière<select id="fpSubj">${subjectOptions(preset || (cur && cur.subjectId) || roots()[0]?.id, { empty: '— sans matière —' })}</select></label>
      <label class="f">Durée (min)<input type="number" id="fpMin" min="1" max="300" value="${S.settings.focusMinutes}" style="width:100px"></label>
    </div>
    <div class="row" style="margin-top:10px">${[25, 45, 50, 90].map(mm => `<button class="btn sm" data-act="fp-preset" data-m="${mm}">${mm} min</button>`).join('')}</div>
    <div class="row end" style="margin-top:16px">
      <button class="btn" data-act="focus-break">☕ Lancer une pause (${S.settings.breakMinutes} min)</button>
      <button class="btn primary" data-act="focus-start">▶ Démarrer</button></div>`;
}
let schedTick = 0;
setInterval(() => {
  if (++schedTick % 10 === 1) checkSchedule();
  if (!F || F.kind === 'done') return;
  if (!F.paused && fRemaining() <= 0) finishFocus(); else updateFocusUI();
}, 1000);

// =====================================================================
// Démo
// =====================================================================
function loadDemo() {
  const t = todayISO();
  S = defaultState();
  S.settings.start = t; S.settings.end = addDays(t, 27);
  const mk = (name, color, size, difficulty, examOffset, extra = {}) => {
    const s = { id: uid(), name, color, parentId: null, size, difficulty, mastery: 0, credits: 0, examDate: addDays(t, examOffset), examTime: '08:30', examEnd: '11:30', manualHours: 0, ...extra };
    S.subjects.push(s); return s;
  };
  const chimie = mk('Chimie', '#6366f1', 5, 4, 14, { credits: 7 });
  const thermo = { id: uid(), name: 'Thermodynamique', parentId: chimie.id, size: 3 };
  const cine = { id: uid(), name: 'Cinétique', parentId: chimie.id, size: 2 };
  S.subjects.push(thermo, cine);
  const maths = mk('Mathématiques', '#ec4899', 4, 4, 9, { credits: 6 });
  const hist = mk('Histoire des sciences', '#f59e0b', 2, 2, 19, { examTime: '13:30', examEnd: '16:30' });
  const ang = mk('Anglais', '#10b981', 1, 2, 24, { mastery: 40 });
  const task = (s, title, est, done) => S.tasks.push({ id: uid(), subjectId: s.id, title, estimate: est, done: !!done, doneDate: done ? t : null });
  task(thermo, 'Relire chap. 1-3 (1er principe)', 120); task(thermo, 'Exercices TP thermo', 180); task(cine, 'Fiche lois de vitesse', 90);
  task(chimie, 'Examen blanc 2024', 180); task(maths, 'Résumé intégrales', 120, true); task(maths, 'Séries d\'exercices 4 à 6', 240);
  task(hist, 'Lire le syllabus', 240); task(ang, 'Vocabulaire unit 5-8', 60);
  S.days[addDays(t, 6)] = { kind: 'off', templateId: null, blocks: [], note: 'Repos', custom: true };
  S.progress = { blocus: true, importance: true, days: true, calendar: true };
  materializeRange();
  autoplan(false);
  view = 'today'; save(); render(); toast('Exemple chargé ✨');
}

// =====================================================================
// Rendu + événements
// =====================================================================
const VIEWS = { subjects: viewSubjects, blocus: viewBlocus, importance: viewImportance, templates: viewTemplates, calendar: viewCalendar, today: viewToday, simulator: viewSimulator, settings: viewSettings };
function render() {
  if (!VIEWS[view]) view = 'today';
  localStorage.setItem('blocus-view', view);
  document.querySelectorAll('.tab').forEach(b => b.classList.toggle('active', b.dataset.view === view));
  STEPS.forEach(st => {
    const b = document.querySelector(`.tab[data-view="${st.view}"]`); if (!b) return;
    b.classList.toggle('done', st.done()); b.querySelector('i').textContent = st.done() ? '✓' : st.n;
  });
  const y = window.scrollY;
  $('#view').innerHTML = VIEWS[view]();
  window.scrollTo(0, y);
  if (view === 'simulator') updateSimLabels();
  refreshModal();
  renderBanner();
}
const commit = () => { save(); render(); };

document.addEventListener('toggle', e => {
  const d = e.target;
  if (d.matches && d.matches('details[data-id]')) d.open ? openCards.add(d.dataset.id) : openCards.delete(d.dataset.id);
}, true);

document.addEventListener('click', e => {
  const el = e.target.closest('[data-act]');
  if (!el || el.tagName === 'SELECT' || (el.tagName === 'INPUT' && el.type !== 'button')) return;
  const A = el.dataset, act = A.act;
  switch (act) {
    case 'tab': view = A.view; closeModal(); render(); window.scrollTo(0, 0); break;
    case 'cal-mode': calMode = A.m; localStorage.setItem('blocus-calmode', calMode); render(); break;
    case 'cal-nav': {
      const n = +A.n;
      if (!n) calRef = todayISO();
      else if (calMode === 'month') { const d = fromISO(calRef); calRef = toISO(new Date(d.getFullYear(), d.getMonth() + n, 1)); }
      else calRef = addDays(calRef, calMode === 'week' ? 7 * n : n);
      render(); break;
    }
    case 'cal-day': calRef = A.date; calMode = 'day'; localStorage.setItem('blocus-calmode', calMode); render(); break;
    case 'grid-click': {
      if (e.target !== el) break; // clic sur un élément existant
      const y = e.clientY - el.getBoundingClientRect().top;
      const m = Math.round((+A.h0 * 60 + y / +A.px * 60) / 30) * 30;
      openEvent({ isNew: true, id: uid(), date: A.date, start: mtime(m), end: mtime(Math.min(m + 60, 23 * 60 + 59)), title: '', color: EV_COLORS[0], block: true, note: '' });
      break;
    }
    case 'event-new': {
      const st = 14 * 60;
      openEvent({ isNew: true, id: uid(), date: A.date || todayISO(), start: mtime(st), end: mtime(st + 60), title: '', color: EV_COLORS[0], block: true, note: '' });
      break;
    }
    case 'event-edit': { const ev = S.events.find(x => x.id === A.id); if (ev) openEvent({ ...ev, isNew: false }); break; }
    case 'ev-color': $('#ev-color').value = A.c; break;
    case 'event-save': {
      const ev = { id: evDraft.id, title: $('#ev-title').value.trim(), date: $('#ev-date').value, start: $('#ev-start').value, end: $('#ev-end').value,
                   color: $('#ev-color').value, block: $('#ev-block').checked, note: $('#ev-note').value.trim() };
      if (!ev.title) { toast('Donne un titre à l’événement.'); $('#ev-title').focus(); break; }
      if (!ev.date || !ev.start || !ev.end || tmin(ev.end) <= tmin(ev.start)) { toast('Vérifie la date et les heures (la fin doit être après le début).'); break; }
      const i = S.events.findIndex(x => x.id === ev.id);
      if (i >= 0) S.events[i] = ev; else S.events.push(ev);
      const cancelled = ev.block && inRange(ev.date) ? ensureDay(ev.date).blocks.filter(b => blockedBy(ev.date, b)).length : 0;
      closeModal(); commit();
      toast('📌 Événement enregistré.' + (cancelled ? `<br>⛔ ${cancelled} session(s) de travail annulée(s) ce jour-là — clique sur « Recalculer » pour redistribuer le temps.` : ''), cancelled ? 5000 : 2200);
      break;
    }
    case 'event-del': {
      if (!confirm('Supprimer cet événement ?')) break;
      S.events = S.events.filter(x => x.id !== evDraft.id); closeModal(); commit(); toast('Événement supprimé.'); break;
    }
    case 'day-nav': viewDate = A.n === '0' ? todayISO() : addDays(viewDate, +A.n); render(); break;
    case 'open-day': if (inRange(A.date)) openModal(() => dayEditor(A.date)); break;
    case 'day-goto': viewDate = A.date; view = 'today'; closeModal(); render(); break;
    case 'day-apply-tpl': {
      const tpl = S.templates.find(t => t.id === $('#dayTpl').value); if (!tpl) break;
      const day = ensureDay(A.date); day.kind = 'study'; day.templateId = tpl.id; day.blocks = cloneBlocks(tpl.blocks); day.custom = true;
      S.logs = S.logs.filter(l => !l.blockId || Object.values(S.days).some(dd => dd.blocks.some(b => b.id === l.blockId)));
      commit(); break;
    }
    case 'modal-close': closeModal(); render(); break;
    case 'day-reset': {
      if (!confirm('Remettre ce jour comme prévu ? Tes modifications manuelles de ce jour seront perdues.')) break;
      (S.days[A.date]?.blocks || []).forEach(b => { S.logs = S.logs.filter(l => l.blockId !== b.id); });
      S.days[A.date] = buildDay(A.date); commit(); break;
    }
    case 'block-add': {
      const blocks = blocksOfScope(A.scope); sortBlocks(blocks);
      const lastEnd = blocks.length ? tmin(blocks[blocks.length - 1].end) : 8 * 60;
      const s = Math.min(lastEnd, 23 * 60);
      blocks.push({ id: uid(), type: 'work', start: mtime(s), end: mtime(Math.min(s + 60, 23 * 60 + 59)), label: '' });
      if (A.scope.startsWith('day:')) ensureDay(A.scope.slice(4)).custom = true; else syncDays();
      commit(); break;
    }
    case 'block-del': {
      const blocks = blocksOfScope(A.scope); const i = blocks.findIndex(b => b.id === A.bid);
      if (i >= 0) blocks.splice(i, 1);
      if (A.scope.startsWith('day:')) { ensureDay(A.scope.slice(4)).custom = true; S.logs = S.logs.filter(l => l.blockId !== A.bid); } else syncDays();
      commit(); break;
    }
    case 'range-apply': {
      const rf = rangeForm, tpl = S.templates.find(t => t.id === rf.tpl);
      if (!rf.from || !rf.to || rf.from > rf.to) { toast('Période invalide.'); break; }
      let n = 0;
      for (let d = rf.from; d <= rf.to; d = addDays(d, 1)) {
        if (!inRange(d)) continue;
        const wd = (fromISO(d).getDay() + 6) % 7; if (!rf.wd[wd]) continue;
        if (rf.skipExam && examsOn(d).length) continue;
        const day = ensureDay(d);
        day.blocks.forEach(b => { S.logs = S.logs.filter(l => l.blockId !== b.id); });
        if (rf.kind === 'off') { day.kind = 'off'; day.blocks = []; day.templateId = null; }
        else if (tpl) { day.kind = 'study'; day.templateId = tpl.id; day.blocks = cloneBlocks(tpl.blocks); }
        day.custom = true; n++;
      }
      commit(); toast(`${n} jour(s) mis à jour.`); break;
    }
    case 'autoplan': autoplan($('#apReset')?.checked); break;
    case 'report-open': reportCtx = { date: A.date, bid: A.bid }; openModal(reportEditor); break;
    case 'report-recalc': {
      markMissed(reportCtx.date, reportCtx.bid); closeModal(); save();
      autoplan(true, true); toast('↪ Session reportée — ton planning a été recalculé.'); break;
    }
    case 'report-skip': markMissed(reportCtx.date, reportCtx.bid); closeModal(); commit(); toast('↪ Session reportée.'); break;
    case 'report-pick': {
      const src = S.days[reportCtx.date]?.blocks.find(x => x.id === reportCtx.bid); if (!src) break;
      const dst = ensureDay(A.date).blocks.find(x => x.id === A.bid); if (!dst) break;
      const recalc = $('#repRecalc')?.checked;
      markMissed(reportCtx.date, reportCtx.bid, `${fmtDate(A.date)} à ${dst.start}`);
      dst.subjectId = src.subjectId; dst.locked = true;
      closeModal(); save();
      if (recalc) autoplan(true, true); else render();
      toast(`↪ ${esc(subjName(src.subjectId))} rattrapée ${A.date === todayISO() ? "aujourd'hui" : fmtDate(A.date)} à ${dst.start}.` + (recalc ? '<br>🔄 Planning recalculé.' : ''));
      break;
    }
    case 'report-done': setBlockDone(A.date, A.bid, true); closeModal(); commit(); toast('✓ Session marquée comme faite.'); break;
    case 'report-undo': {
      const b = S.days[A.date]?.blocks.find(x => x.id === A.bid); if (!b) break;
      b.missed = false; b.movedTo = ''; commit(); toast('Report annulé (pense à « Recalculer » si besoin).'); break;
    }
    case 'report-all': {
      const list = missedList();
      if (!confirm(`Reporter ${list.length} session(s) non faite(s) et recalculer ton planning ?`)) break;
      list.forEach(({ date, b }) => markMissed(date, b.id)); save();
      autoplan(true, true); toast(`↪ ${list.length} session(s) reportée(s) — planning recalculé.`); break;
    }
    case 'focus-block':
    case 'focus-sched': startBlockFocus(A.date, A.bid); break;
    case 'prompt-dismiss': dismissed.add(A.bid); schedPrompt = null; renderBanner(); break;
    case 'focus-open': openModal(() => focusPicker()); break;
    case 'feedback': openModal(feedbackBox); break;
    case 'fp-preset': $('#fpMin').value = A.m; break;
    case 'focus-start': startFocus({ subjectId: $('#fpSubj').value || null, minutes: clamp(+$('#fpMin').value || 25, 1, 300) }); break;
    case 'focus-break': startFocus({ kind: 'break', minutes: S.settings.breakMinutes, subjectId: null }); break;
    case 'focus-pause': toggleFocusPause(); break;
    case 'focus-plus': addFocus(5); break;
    case 'focus-stop': stopFocus(false); break;
    case 'focus-pip': openFloating(); break;
    case 'focus-dismiss': F = null; saveF(); closeFloating(); updateFocusUI(); break;
    case 'subj-add': {
      const name = $('#newSubj').value.trim(); if (!name) { $('#newSubj').focus(); break; }
      const s = { id: uid(), name, color: COLORS[roots().length % COLORS.length], parentId: null, size: 3, difficulty: 3, mastery: 0, credits: 0, examDate: '', examTime: '', manualHours: 0 };
      S.subjects.push(s);
      commit(); $('#newSubj')?.focus(); break;
    }
    case 'subj-del': {
      const s = subj(A.id); if (!s) break;
      if (!confirm(`Supprimer « ${s.name} »${s.parentId ? '' : ', ses sous-matières, ses tâches et son historique'} ?`)) break;
      const ids = s.parentId ? [s.id] : familyIds(s.id);
      if (s.parentId) { S.tasks.forEach(t => { if (t.subjectId === s.id) t.subjectId = s.parentId; }); S.logs.forEach(l => { if (l.subjectId === s.id) l.subjectId = s.parentId; }); }
      else { S.tasks = S.tasks.filter(t => !ids.includes(t.subjectId)); S.logs = S.logs.filter(l => !ids.includes(l.subjectId)); }
      Object.values(S.days).forEach(d => d.blocks.forEach(b => { if (ids.includes(b.subjectId)) b.subjectId = s.parentId || null; }));
      S.subjects = S.subjects.filter(x => !ids.includes(x.id));
      commit(); break;
    }
    case 'sub-add': addSub(A.id); break;
    case 'task-add': addTask(A.id); break;
    case 'task-del': S.tasks = S.tasks.filter(t => t.id !== A.id); commit(); break;
    case 'sim-open': simFrom(A.id); view = 'simulator'; render(); window.scrollTo(0, 0); break;
    case 'sim-apply': {
      const r = subj(sim.id); if (!r) break;
      Object.assign(r, { size: sim.size, difficulty: sim.difficulty, mastery: sim.mastery, credits: sim.credits, examDate: sim.examDate });
      commit(); toast('Réglages enregistrés dans la matière.'); break;
    }
    case 'tpl-add': { const nt = { id: uid(), name: 'Nouveau type de journée', blocks: mkBlocks([['work', '09:00', '12:00', '', '1'], ['meal', '12:00', '13:00', 'Dîner'], ['work', '13:00', '17:00', '', '2']]) }; S.templates.push(nt); openCards.add('tpl-' + nt.id); } commit(); break;
    case 'tpl-dup': { const t = S.templates.find(x => x.id === A.id); S.templates.push({ id: uid(), name: t.name + ' (copie)', blocks: cloneBlocks(t.blocks) }); commit(); break; }
    case 'tpl-del': {
      if (S.templates.length <= 1) { toast('Garde au moins un modèle.'); break; }
      if (!confirm('Supprimer ce modèle ? (les jours déjà planifiés ne changent pas)')) break;
      S.templates = S.templates.filter(x => x.id !== A.id);
      if (S.settings.defaultTemplateId === A.id) S.settings.defaultTemplateId = S.templates[0].id;
      if (S.settings.examTemplateId === A.id) S.settings.examTemplateId = S.templates[0].id;
      S.settings.week = S.settings.week.map(w => (w === A.id ? S.templates[0].id : w));
      syncDays(); commit(); break;
    }
    case 'tpl-default': S.settings.defaultTemplateId = A.id; commit(); break;
    case 'tpl-exam': S.settings.examTemplateId = A.id; syncDays(); commit(); break;
    case 'seg': {
      const s = subj(A.id); if (!s) break;
      s[A.field] = Number(A.v); commit(); break;
    }
    case 'end-last-exam': {
      const last = roots().reduce((m, r) => (r.examDate && r.examDate > m ? r.examDate : m), '');
      if (last) { S.settings.end = last; commit(); }
      break;
    }
    case 'step-next': {
      const n = +A.n, v = STEPS[n - 1].view;
      if (v === 'subjects' && !roots().length) { toast('Ajoute au moins une matière.'); break; }
      if (v === 'blocus') {
        if (S.settings.start > S.settings.end) { toast('La date de fin est avant la date de début.'); break; }
        S.progress.blocus = true;
      }
      if (v === 'templates') S.progress.days = true;
      if (v === 'importance') S.progress.importance = true;
      if (v === 'calendar') {
        if (!Object.values(S.days).some(d => d.blocks.some(b => b.subjectId))) { toast('Clique d\'abord sur « Remplir le calendrier ».'); break; }
        S.progress.calendar = true; viewDate = todayISO();
      }
      view = STEPS[n] ? STEPS[n].view : 'today';
      save(); render(); window.scrollTo(0, 0); break;
    }
    case 'export': {
      const json = JSON.stringify(S, null, 2), name = `blocus-planner-${todayISO()}.json`;
      const blob = new Blob([json], { type: 'application/json' });
      if (IS_MOBILE_APP) {                                                     // téléphone : partage du fichier (Drive, mail…), sinon copie
        const file = new File([blob], name, { type: 'application/json' });
        if (navigator.canShare && navigator.canShare({ files: [file] })) navigator.share({ files: [file], title: 'Sauvegarde Blocus Planner' }).catch(() => { });
        else navigator.clipboard.writeText(json).then(() => toast('📋 Sauvegarde copiée : colle-la dans une note ou un mail pour la garder.'), () => toast('Export impossible sur cet appareil.'));
        break;
      }
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `blocus-planner-${todayISO()}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 1000); break;
    }
    case 'import': $('#importFile').click(); break;
    case 'reset': if (confirm('Effacer toutes les données ? (exporte d\'abord une sauvegarde si besoin)')) { S = defaultState(); F = null; saveF(); commit(); } break;
    case 'load-demo': if (!S.subjects.length || confirm('Remplacer tes données actuelles par l\'exemple ?')) loadDemo(); break;
  }
});

function addSub(rootId) {
  const inp = $('#ns-' + rootId); const name = inp.value.trim(); if (!name) { inp.focus(); return; }
  S.subjects.push({ id: uid(), name, parentId: rootId, size: 3 }); commit();
  $('#ns-' + rootId)?.focus();
}
function addTask(rootId) {
  const inp = $('#nt-' + rootId); const title = inp.value.trim(); if (!title) { inp.focus(); return; }
  const sid = $('#nts-' + rootId)?.value || rootId;
  S.tasks.push({ id: uid(), subjectId: sid, title, estimate: parseDur($('#nte-' + rootId).value), done: false, doneDate: null });
  openCards.add(rootId); commit();
  $('#nt-' + rootId)?.focus();
}

document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && modalRender) { closeModal(); render(); }
  if (e.key !== 'Enter') return;
  const t = e.target;
  if (t.dataset.enter === 'task-add') { e.preventDefault(); addTask(t.dataset.id); }
  else if (t.dataset.enter === 'sub-add') { e.preventDefault(); addSub(t.dataset.id); }
  else if (t.id === 'newSubj') { e.preventDefault(); $('[data-act="subj-add"]').click(); }
});

document.addEventListener('change', e => {
  const el = e.target, A = el.dataset;
  if (el.id === 'importFile') return importFile(el);
  switch (A.act) {
    case 'block-field': {
      const blocks = blocksOfScope(A.scope); const b = blocks?.find(x => x.id === A.bid); if (!b) return;
      b[A.field] = el.value || (A.field === 'subjectId' ? null : '');
      if (A.field === 'subjectId') b.locked = !!el.value;
      if (A.field === 'type' && b.type !== 'work') b.subjectId = null;
      if (A.field === 'end' && tmin(b.end) <= tmin(b.start)) toast('⚠️ La fin est avant le début.');
      if (A.scope.startsWith('day:')) {
        ensureDay(A.scope.slice(4)).custom = A.field === 'subjectId' ? ensureDay(A.scope.slice(4)).custom : true;
        if (b.done) setBlockDone(A.scope.slice(4), b.id, true);
      } else syncDays();
      commit(); break;
    }
    case 'tl-subject': {
      const b = ensureDay(A.date).blocks.find(x => x.id === A.bid); if (!b) return;
      b.subjectId = el.value || null; b.locked = !!b.subjectId; if (b.done) setBlockDone(A.date, b.id, !!b.subjectId);
      commit(); break;
    }
    case 'tl-done': {
      const b = ensureDay(A.date).blocks.find(x => x.id === A.bid);
      if (el.checked && !b?.subjectId) { el.checked = false; toast('Choisis d\'abord la matière de ce bloc.'); return; }
      setBlockDone(A.date, A.bid, el.checked); commit(); break;
    }
    case 'day-kind': {
      const day = ensureDay(A.date);
      if (el.value === 'off') { day.blocks.forEach(b => { S.logs = S.logs.filter(l => l.blockId !== b.id); }); day.kind = 'off'; day.blocks = []; day.templateId = null; }
      else {
        let tid = templateFor(A.date); if (tid === 'off') tid = S.settings.defaultTemplateId;
        const tpl = S.templates.find(t => t.id === tid) || S.templates[0];
        day.kind = 'study'; day.templateId = tpl?.id; day.blocks = cloneBlocks(tpl?.blocks || []);
      }
      day.custom = true; commit(); break;
    }
    case 'day-note': ensureDay(A.date).note = el.value; save(); break;
    case 'rf': {
      if (A.k === 'wd') rangeForm.wd[+A.i] = el.checked ? 1 : 0;
      else if (A.k === 'skipExam') rangeForm.skipExam = el.checked;
      else rangeForm[A.k] = el.value;
      if (A.k === 'kind') render();
      break;
    }
    case 'subj-field': {
      const s = subj(A.id); if (!s) return;
      const num = ['size', 'difficulty', 'mastery', 'credits', 'manualHours'];
      const old = s[A.field];
      s[A.field] = num.includes(A.field) ? (Number(el.value) || 0) : el.value;
      if (A.field === 'name' && !s.name.trim()) s.name = old;
      if (['examDate', 'examTime', 'examEnd'].includes(A.field)) { syncDays(); if (S.progress.calendar) { autoplan(false); break; } }
      commit(); break;
    }
    case 'task-field': {
      const t = S.tasks.find(x => x.id === A.id); if (!t) return;
      if (A.field === 'estimate') t.estimate = parseDur(el.value);
      else if (A.field === 'title') t.title = el.value.trim() || t.title;
      else t[A.field] = el.value;
      commit(); break;
    }
    case 'task-done': {
      const t = S.tasks.find(x => x.id === A.id); if (!t) return;
      t.done = el.checked; t.doneDate = el.checked ? (view === 'today' ? viewDate : todayISO()) : null;
      commit(); break;
    }
    case 'tpl-name': { const t = S.templates.find(x => x.id === A.id); if (t) t.name = el.value.trim() || t.name; commit(); break; }
    case 'set': {
      const k = A.k;
      if (['start', 'end'].includes(k)) { if (!el.value) return; S.settings[k] = el.value; }
      else if (['examBefore', 'examAfter'].includes(k)) { S.settings[k] = clamp(Number(el.value) || 0, 0, 480); syncDays(); if (S.progress.calendar) { autoplan(false); break; } }
      else S.settings[k] = clamp(Number(el.value) || 1, 1, 300);
      commit(); break;
    }
    case 'focus-auto': S.settings.focusAuto = el.checked; save(); toast(el.checked ? '🤖 Le focus suivra ton planning automatiquement.' : 'Suivi automatique désactivé.'); checkSchedule(); break;
    case 'set-surplus': S.settings.surplus = el.value; autoplan(true); break;
    case 'set-edm': S.settings.examDayMode = el.value; syncDays(); if (S.progress.calendar) autoplan(false); else commit(); break;
    case 'set-examtpl': S.settings.examTemplateId = el.value; syncDays(); commit(); break;
    case 'sim-pick': simFrom(el.value); render(); break;
    case 'week': S.settings.week[+A.i] = el.value; syncDays(); commit(); break;
  }
});

document.addEventListener('input', e => {
  const k = e.target.dataset.sim; if (!k || !sim) return;
  sim[k] = k === 'examDate' ? e.target.value : Number(e.target.value);
  updateSimLabels();
  $('#simResult').innerHTML = simResult();
});

function importFile(input) {
  const file = input.files[0]; if (!file) return;
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const data = JSON.parse(rd.result);
      if (!data.settings || !Array.isArray(data.subjects)) throw new Error('format');
      if (!confirm('Remplacer toutes les données par ce fichier ?')) return;
      const d = defaultState();
      S = { ...d, ...data, settings: { ...d.settings, ...data.settings } }; commit(); toast('Import réussi ✅');
    } catch (err) { toast('Fichier invalide.'); }
    input.value = '';
  };
  rd.readAsText(file);
}

window.addEventListener('beforeunload', () => closeFloating());
syncDays(); save();
render();
if (F) updateFocusUI();
