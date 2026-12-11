// Boot: load the saved convention, draw the active tab, save after every change.
import { load, save, exportJson, reset, newState, KEY } from './store.js';
import { h, live, download } from './dom.js';
import { prettyDate } from './links.js';
import * as before from './views/before.js';
import * as convention from './views/convention.js';
import * as after from './views/after.js';

const VIEWS = { before, convention, after };
const TABS = [['before', 'Before'], ['convention', 'Convention'], ['after', 'After']];

let state = load(localStorage);

export const getState = () => state;
export const replaceState = next => { state = next; save(localStorage, state); render(); };

// Typing in a text box saves at once but does not redraw (live.quiet), so phone
// keyboards are never interrupted mid-word; the page catches up when the box loses focus.
// A redraw requested while a finger or mouse is down waits until the tap finishes,
// so the button being tapped is not replaced under it.
let pointerDown = false, dirty = false;
function requestRender() {
  if (pointerDown) { dirty = true; return; }
  dirty = false;
  render();
}
function flush() {
  pointerDown = false;
  if (dirty) requestRender();
}
document.addEventListener('pointerdown', () => { pointerDown = true; }, true);
document.addEventListener('click', () => setTimeout(flush, 0));
document.addEventListener('pointerup', () => setTimeout(flush, 120));
document.addEventListener('pointercancel', () => setTimeout(flush, 0));

export function update(fn) {
  fn(state);
  save(localStorage, state);
  if (!live.quiet) requestRender();
}

export function go(tab, step) {
  update(s => { s.tab = tab; if (step) s.step = step; });
  window.scrollTo(0, 0);
}

// Run once the next redraw has happened (e.g. focus a box that redraw creates).
const afterQueue = [];
export const afterRender = fn => { afterQueue.push(fn); if (!pointerDown && !dirty) setTimeout(() => runAfter(), 0); };
function runAfter() { while (afterQueue.length) afterQueue.shift()(); }

const api = { update, go, getState, replaceState, afterRender };

// Another tab or the home-screen copy changed the saved convention: take its version,
// so two open copies never overwrite each other's work.
window.addEventListener('storage', e => {
  if (e.key !== KEY && e.key !== null) return;
  state = load(localStorage);
  render();
});

function renderHeader() {
  const s = state.setup;
  const head = document.getElementById('event');
  head.replaceChildren(
    s.kind === 'reorg' ? 'Reorganizing Convention' : 'Organizing Convention',
    h('b', {}, s.county ? `${s.county} County${s.date ? ' · ' + prettyDate(s.date) : ''}` : 'South Carolina Libertarian Party'));
  const nav = document.getElementById('tabs');
  nav.replaceChildren(...TABS.map(([key, label]) => h('button', {
    type: 'button', class: state.tab === key ? 'on' : '', 'aria-current': state.tab === key ? 'page' : null,
    onclick: () => go(key),
  }, label)));
}

// If a screen fails to draw, keep the night's record reachable.
function errorPanel(root, err) {
  root.replaceChildren(h('div', { class: 'page narrow' }, h('section', { class: 'panel' },
    h('h1', { text: 'Something went wrong drawing this screen' }),
    h('p', {}, 'Your record is still saved on this device. Download a backup first, then try another tab.'),
    h('p', { class: 'hint', text: String(err?.message || err) }),
    h('div', { class: 'row' },
      h('button', { type: 'button', class: 'btn primary', onclick: () => download(`sclp-backup-${Date.now()}.json`, exportJson(state)) }, 'Download backup file'),
      h('button', { type: 'button', class: 'btn', onclick: () => go('before') }, 'Go to Before'),
      h('button', { type: 'button', class: 'btn', onclick: () => {
        if (confirm('Clear everything on this device? Download a backup first.')) { reset(localStorage); replaceState(newState()); }
      } }, 'Start over')))));
}

// Re-render everything, then put focus and the caret back where they were.
export function render() {
  const active = document.activeElement;
  const k = active?.dataset?.k;
  const caret = k && 'selectionStart' in active ? [active.selectionStart, active.selectionEnd] : null;
  const root = document.getElementById('view');
  try {
    renderHeader();
    root.replaceChildren();
    (VIEWS[state.tab] || before).render(root, state, api);
  } catch (err) {
    console.error(err);
    errorPanel(root, err);
    return;
  }
  if (afterQueue.length) { runAfter(); return; }
  if (k) {
    const el = root.querySelector(`[data-k="${CSS.escape(k)}"]`) || document.querySelector(`[data-k="${CSS.escape(k)}"]`);
    if (el) {
      el.focus({ preventScroll: true });
      if (caret && el.setSelectionRange && /^(text|search|tel|email|textarea|)$/.test(el.type || '')) {
        try { el.setSelectionRange(caret[0], caret[1]); } catch { /* not a text field */ }
      }
    }
  }
}

if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  navigator.serviceWorker.register('sw.js').then(() => navigator.serviceWorker.ready).then(() => {
    const note = document.getElementById('offline');
    if (note) note.textContent = 'Ready to work offline ✓';
  }).catch(() => {});
}

render();
