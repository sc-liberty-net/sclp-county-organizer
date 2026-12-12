// After: the three Acrobat Sign forms, filing with the Clerk of Court, minutes, backup.
import { h, button, linkButton, checkbox, download, badge, quietly } from '../dom.js';
import { deadlines, pages, tallyDelegates, countyByName } from '../rules.js';
import { LINKS, prettyDate } from '../links.js';
import { minutesText, nameOf, OFFICES } from '../minutes.js';
import { exportJson, importJson, reset, newState } from '../store.js';
import { today } from './before.js';
import { winnerOf, backupName } from './convention.js';

// Acrobat's Date box: MM/DD/YYYY.
export const formDate = ymd => {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd || '');
  return m ? `${m[2]}/${m[3]}/${m[1]}` : '';
};

async function copyText(text, btn) {
  let label = 'Copied ✓';
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    // Clipboard blocked: select the value so the person can copy it by hand.
    const dd = btn.closest('.copy')?.querySelector(`[data-v="${btn.dataset.for}"]`);
    if (dd) { const r = document.createRange(); r.selectNodeContents(dd); getSelection().removeAllRanges(); getSelection().addRange(r); }
    label = 'Selected';
  }
  btn.textContent = label;
  setTimeout(() => { btn.textContent = 'Copy'; }, 1400);
}

let rowSeq = 0;
// One copy panel: each Acrobat box label, its value, and a Copy button.
function copyPanel(title, rows) {
  return h('div', { class: 'copy' },
    h('h3', { text: title }),
    h('dl', {}, rows.map(([label, value]) => {
      const id = `v${++rowSeq}`;
      const shown = value === '' || value === null || value === undefined ? '' : String(value);
      return [
        h('dt', { text: label }),
        h('dd', { 'data-v': id }, shown || h('span', { class: 'muted', text: '(leave blank)' })),
        h('dd', { class: 'btncell' }, shown ? h('button', { type: 'button', class: 'btn small', 'data-for': id, 'aria-label': `Copy ${label}`, onclick: e => copyText(shown, e.currentTarget) }, 'Copy') : null),
      ];
    })));
}

const personRows = (state, prefix, id, emailLabel) => {
  const a = id ? state.attendees.find(x => x.id === id) : null;
  const rows = [
    [`${prefix} - Name`, a ? nameOf(state, id) : ''],
    [`${prefix} - Voter Registration No.`, a?.voterReg ?? ''],
    [`${prefix} - Address`, a?.address ?? ''],
  ];
  if (emailLabel) rows.push(
    [`${prefix} - ${emailLabel}`, a?.email ?? ''],
    [`${prefix} - Phone No.`, a?.phone ?? ''],
    [`${prefix} - Text Messages OK`, a ? (a.textOk ? 'Yes: tick the box' : 'No: leave unticked') : '']);
  return rows;
};

function listForm(state, ids, rowPrefix, emailLabel, formTitle) {
  const chunks = pages(ids);
  if (!chunks.length) return [h('p', { class: 'muted', text: 'No one to list yet.' })];
  const head = [['Date', formDate(state.setup.date)], ['County', state.setup.county]];
  return chunks.map((chunk, i) => copyPanel(
    chunks.length > 1 ? `${formTitle}: Submission ${i + 1} Of ${chunks.length}` : formTitle,
    [...head, ['Pages In All', chunks.length], ['Total Listed', ids.length],
      ...chunk.flatMap((id, j) => personRows(state, `${rowPrefix} ${j + 1}`, id, emailLabel))]));
}

// Officers (and committee members): certified by the convention secretary, signed by the
// convention president and/or County Chair (Rule 5.3(i)). Delegates: certified by the
// County Secretary (Rule 5.3(h)(i)).
function signer(state, kind) {
  const p = state.conv.permanent;
  if (kind === 'delegates') {
    const sec = state.committee.secretary;
    return h('p', {}, h('b', {}, 'Who Signs: '), sec ? `${nameOf(state, sec)} (Title: County Secretary).` : 'the County Secretary (appointed at the committee meeting).', ' (Rule 5.3(h)(i))');
  }
  const who = [p.secretary && `${nameOf(state, p.secretary)} (Title: Convention Secretary)`, p.president && `${nameOf(state, p.president)} (Title: Convention President)`].filter(Boolean);
  return h('p', {}, h('b', {}, 'Who Signs: '), who.length ? `${who.join(' or ')}.` : 'the convention secretary or president.', ' (Rule 5.3(i))');
}

export function render(root, state, api) {
  const s = state.setup;
  const due = deadlines(s.date, s.stateConventionDate, today()).find(d => d.key === 'listsDue');
  const seats = countyByName(s.county)?.allotment ?? 0;
  const tally = tallyDelegates(state.conv.delegates.votes, seats);
  const done = (key, label) => checkbox(label, state.after.done[key], v => api.update(st => { st.after.done[key] = v; }), { k: `after-${key}` });

  const officerRows = [
    ['Date', formDate(s.date)], ['County', s.county],
    ...personRows(state, 'Chair', winnerOf(state.conv.offices.chair)),
    ...personRows(state, 'Vice-Chair', winnerOf(state.conv.offices.viceChair)),
    ...personRows(state, 'State Committee Representative', winnerOf(state.conv.offices.stateCommittee) || winnerOf(state.conv.offices.chair)),
    ...personRows(state, 'Treasurer', state.committee.treasurer),
    ...personRows(state, 'Secretary', state.committee.secretary),
  ];
  const missing = OFFICES.filter(o => !winnerOf(state.conv.offices[o.key])).map(o => o.title);

  const forms = h('section', { class: 'panel' },
    h('div', { class: 'kicker', text: 'After The Convention' }),
    h('h1', { text: 'Paperwork' }),
    due?.date ? h('p', { class: 'lead' }, due.status === 'missed' ? badge('warn', 'Overdue') : badge('ok', 'Due'), ` Send the forms to the state chair and secretary by ${prettyDate(due.date)} (${due.rule}).`) : null,
    h('p', { class: 'muted', text: 'Open each form, then copy each value into the box with the same name. The forms check that Date and County are filled in.' }),

    h('h2', { text: '1 · County Convention Officer Elections' }),
    h('div', { class: 'row' }, linkButton('Open The Officer Elections Form ↗', LINKS.officerForm, 'primary')),
    signer(state, 'officers'),
    missing.length ? h('p', {}, badge('warn', 'Not Elected Yet'), ` ${missing.join(', ')}`) : null,
    !winnerOf(state.conv.offices.stateCommittee) && winnerOf(state.conv.offices.chair) ? h('p', { class: 'muted', text: 'No State Committeeman was elected, so the County Chair serves (Rule 5.3(g)).' }) : null,
    copyPanel('Officer Elections', officerRows),
    h('p', { class: 'muted', text: 'Treasurer stays blank unless the State Committee has approved a county treasurer (Rule 5.4(d)). Secretary is the county secretary the committee appointed.' }),

    h('h2', { text: '2 · State Convention Delegates' }),
    h('div', { class: 'row' }, linkButton('Open The Delegates Form ↗', LINKS.delegatesForm, 'primary')),
    signer(state, 'delegates'),
    tally.tied.length ? h('p', {}, badge('warn', 'Tie Unresolved'), ' Settle the tie on the Convention tab first.') : null,
    pages(tally.elected).length > 1 ? h('p', { text: `The form holds 10 people, so send it ${pages(tally.elected).length} times, once per panel below. Each submission says the same Pages In All and Total Listed.` }) : null,
    listForm(state, tally.elected, 'Delegate', 'E-Mail Address', 'Delegates'),
    tally.alternates.length ? h('p', { class: 'muted' }, 'Alternates (not on the form; they are in the minutes): ', tally.alternates.map((id, i) => `${i + 1}. ${nameOf(state, id)}`).join(', '), '.') : null,

    h('h2', { text: '3 · County Committee Members' }),
    h('div', { class: 'row' }, linkButton('Open The Committee Members Form ↗', LINKS.committeeForm, 'primary')),
    signer(state, 'members'),
    h('p', { class: 'muted', text: 'List only the additional members, not the officers already on form 1.' }),
    listForm(state, state.conv.additionalMembers, 'Committee Member', 'E-Mail Address', 'Committee Members'));

  const filing = h('section', { class: 'panel' },
    h('h2', { text: 'File & Send' }),
    h('ul', { class: 'list', 'data-titlecase': 'off' },
      h('li', {}, done('print', 'Print 3 copies of the signed Officer Elections PDF that Acrobat emails back (2 if you will email the State Secretary).')),
      h('li', {}, done('clerk', h('span', {}, 'Take them to the county Clerk of Court to date-stamp each copy; the clerk keeps one. ', h('span', { class: 'muted', text: 'If the clerk is unsure: “This is our party’s county convention report under SC Code 7-9-100. Please stamp it and keep a copy.”' })))),
      h('li', {}, done('send', h('span', {}, 'Send the stamped copy, the new members’ Membership Pledges, the Delegates form and the minutes to ', h('a', { href: `mailto:${LINKS.secretaryEmail}` }, LINKS.secretaryEmail), '. Photos are fine.'))),
      h('li', {}, done('keep', 'Keep the originals.'))));

  const text = state.minutesOverride ?? minutesText(state);
  const minutes = h('section', { class: 'panel minutes-panel' },
    h('h2', { text: 'Minutes' }),
    h('p', { class: 'muted', text: 'Written from what you recorded. Edit freely; your edits are kept.' }),
    h('textarea', { k: 'minutes', rows: 18, 'aria-label': 'Minutes', value: text,
      oninput: e => quietly(() => api.update(st => { st.minutesOverride = e.target.value; })),
      onchange: () => api.update(() => {}) }),
    h('div', { class: 'print-only minutes-print', text }),
    h('div', { class: 'row', style: 'margin-top:12px' },
      button('Print', () => window.print()),
      button('Download .txt', () => download(`minutes-${(s.county || 'county').toLowerCase()}-${s.date || 'convention'}.txt`, text, 'text/plain')),
      state.minutesOverride !== null ? button('Reset To Generated', () => { if (confirm('Throw away your edits and rebuild the minutes from the record?')) api.update(st => { st.minutesOverride = null; }); }) : null));

  const fileInput = h('input', { type: 'file', accept: '.json,application/json', class: 'visually-hidden', 'aria-label': 'Backup file', onchange: async e => {
    const f = e.target.files?.[0];
    if (!f) return;
    try {
      const next = importJson(await f.text());
      if (confirm(`Replace everything on this device with the backup of ${next.setup.county || 'a convention'} ${next.setup.date || ''}?`)) api.replaceState(next);
    } catch (err) {
      alert(`That file could not be restored: ${err.message}.`);
    }
    e.target.value = '';
  } });
  const backup = h('section', { class: 'panel' },
    h('h2', { text: 'Backup' }),
    h('p', { class: 'muted', text: 'Everything is saved on this device only. A backup file lets you move it to another device or keep it safe.' }),
    h('div', { class: 'row' },
      button('Download Backup File', () => download(backupName(state), exportJson(state))),
      button('Restore From Backup', () => fileInput.click()), fileInput,
      button('Start A New Convention', () => {
        if (!confirm('Start over? This clears everything on this device.')) return;
        if (!confirm('Really clear it? Download a backup first if you might need it.')) return;
        reset(localStorage);
        api.replaceState(newState());
      })));

  root.append(h('div', { class: 'page narrow' }, forms, filing, minutes, backup));
}
