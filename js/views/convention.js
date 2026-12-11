// Convention: the order of business (Rule 5.3), one step at a time, recorded live.
import { h, field, checkbox, personSelect, badge, button, linkButton, download, nowHHMM } from '../dom.js';
import { majority, tallyDelegates, countyByName } from '../rules.js';
import { LINKS, prettyTime } from '../links.js';
import { OFFICES, delegatesOf, isDelegate, buildMinutes, nameOf } from '../minutes.js';
import { exportJson, removeAttendee, rolesOf } from '../store.js';

let railOpen = false;
let minutesOpen = false;

const newId = () => (crypto.randomUUID ? crypto.randomUUID() : 'p' + Date.now() + Math.random().toString(16).slice(2));
export const winnerOf = office => {
  const last = office.ballots[office.ballots.length - 1];
  return last ? majority(last).winner : null;
};
export const backupName = s => `sclp-${(s.setup.county || 'county').toLowerCase()}-${s.setup.date || 'convention'}.json`;

const say = text => h('div', { class: 'say' }, h('span', { text: 'SAY' }), h('q', {}, text));
const note = text => h('p', { class: 'muted' }, text);

// ---- Steps -------------------------------------------------------------

function callToOrder(state, api) {
  const s = state.setup, c = state.conv;
  const kind = s.kind === 'reorg' ? 'Reorganizing' : 'Organizing';
  const defaultCaller = s.kind === 'reorg' ? '' : s.organizer.name;
  return [
    say(`The ${s.county || '____'} County Libertarian Party ${kind} Convention will now come to order.`),
    s.kind === 'reorg' ? note('In a reorganization, the current County Chair calls the convention to order, or the Vice Chair if the Chair is absent (Rule 5.3(a)).') : note('In a new county, the organizer calls the convention to order.'),
    h('div', { class: 'grid' },
      field('Called to order by', c.calledBy || defaultCaller, v => api.update(st => { st.conv.calledBy = v; }), { k: 'calledBy' }),
      field('Time', c.calledToOrderAt, v => api.update(st => { st.conv.calledToOrderAt = v; }), { type: 'time', k: 'calledAt' })),
    h('div', { class: 'row' }, button('Call to order now', () => api.update(st => {
      st.conv.calledToOrderAt = nowHHMM();
      if (!st.conv.calledBy) st.conv.calledBy = defaultCaller;
    }), 'primary')),
  ];
}

function signIn(state, api) {
  const setA = (id, fn) => api.update(st => fn(st.attendees.find(a => a.id === id)));
  return [
    say('Please sign in with your name, address, phone, email and voter registration number.'),
    note('Everyone may attend. Only registered voters who are party members can vote; the credentials committee checks that next. Keep adding late arrivals here at any point in the night.'),
    state.attendees.map((a, i) => h('div', { class: 'person' },
      h('div', { class: 'row', style: 'justify-content:space-between' },
        h('b', {}, `${i + 1}. ${a.name || 'New attendee'}`),
        button('Remove', () => {
          const roles = rolesOf(state, a.id);
          if (roles.length) { alert(`${a.name || 'This attendee'} can't be removed: they have ${roles.join(', ')}. Change those first if this is a duplicate sign-in.`); return; }
          if (confirm(`Remove ${a.name || 'this attendee'}?`)) api.update(st => { removeAttendee(st, a.id); });
        }, 'small')),
      h('div', { class: 'grid' },
        field('Full name', a.name, v => setA(a.id, x => { x.name = v; }), { k: `${a.id}-name`, autocomplete: 'off' }),
        field('Voter registration no.', a.voterReg, v => setA(a.id, x => { x.voterReg = v; }), { k: `${a.id}-reg`, inputmode: 'numeric' }),
        field('Address', a.address, v => setA(a.id, x => { x.address = v; }), { k: `${a.id}-addr`, wide: true }),
        field('Email', a.email, v => setA(a.id, x => { x.email = v; }), { type: 'email', k: `${a.id}-email` }),
        field('Phone', a.phone, v => setA(a.id, x => { x.phone = v; }), { type: 'tel', k: `${a.id}-phone` }),
        h('div', { class: 'field' }, h('span', { class: 'hint', text: ' ' }),
          checkbox('Text messages OK', a.textOk, v => setA(a.id, x => { x.textOk = v; }), { k: `${a.id}-text` }))))),
    h('div', { class: 'row' }, button('+ Add attendee', () => {
      const id = newId();
      api.update(st => st.attendees.push({ id, name: '', address: '', email: '', phone: '', textOk: false, voterReg: '', registered: false, member: false, joinedTonight: false, arrivedAt: nowHHMM() }));
      api.afterRender(() => {
        const box = document.querySelector(`[data-k="${id}-name"]`);
        box?.focus();
        box?.scrollIntoView({ block: 'center' });
      });
    }, 'primary'), h('span', { class: 'hint', text: `${state.attendees.length} signed in` })),
  ];
}

function tempOfficers(state, api) {
  const t = state.conv.temp, people = state.attendees;
  return [
    say('We need a temporary president to run this meeting, a temporary secretary to take the minutes, and a credentials committee to check who may vote. Are there nominations for temporary president?'),
    note('Everyone present votes on these by a show of hands; record who was chosen.'),
    h('div', { class: 'grid' },
      personSelect('Temporary president', t.president, people, v => api.update(st => { st.conv.temp.president = v; }), { k: 'tpres' }),
      personSelect('Temporary secretary', t.secretary, people, v => api.update(st => { st.conv.temp.secretary = v; }), { k: 'tsec' })),
    h('h3', { text: 'Credentials committee' }),
    note('It can simply be the temporary president and secretary.'),
    h('div', { class: 'row' }, button('Use the president and secretary', () => api.update(st => {
      st.conv.temp.credentials = [st.conv.temp.president, st.conv.temp.secretary].filter(Boolean);
    }), 'small', { disabled: !(t.president || t.secretary) })),
    h('div', { class: 'grid' }, people.map(p => checkbox(p.name || '(no name yet)', t.credentials.includes(p.id), on => api.update(st => {
      const cr = st.conv.temp.credentials;
      st.conv.temp.credentials = on ? [...new Set([...cr, p.id])] : cr.filter(x => x !== p.id);
    }), { k: `cred-${p.id}` }))),
  ];
}

function credentials(state, api) {
  const c = state.conv, seated = delegatesOf(state);
  const setA = (id, fn) => api.update(st => fn(st.attendees.find(a => a.id === id)));
  return [
    say(`The credentials committee reports ${seated.length} delegate${seated.length === 1 ? '' : 's'} seated: each a registered South Carolina voter and a party member. Is there any appeal?`),
    note('Tick both boxes for each person who may vote. Anyone not yet a member can join now: they become a delegate once they have joined. Collect their paper Membership Pledge.'),
    h('div', { class: 'row' }, linkButton('Join the SCLP ↗', LINKS.join, 'small'), linkButton('Check voter registration ↗', LINKS.register, 'small')),
    state.attendees.length ? null : note('No one has signed in yet. Go back to step 2.'),
    state.attendees.map(a => h('div', { class: 'card' },
      h('div', { class: 'row', style: 'justify-content:space-between' }, h('b', {}, a.name || '(no name yet)'),
        isDelegate(a) ? badge('ok', 'Delegate') : badge('plain', 'Not voting')),
      h('div', { class: 'row' },
        checkbox('Registered SC voter', a.registered, v => setA(a.id, x => { x.registered = v; }), { k: `${a.id}-regd` }),
        checkbox('Party member', a.member, v => setA(a.id, x => { x.member = v; }), { k: `${a.id}-mem` }),
        checkbox('Joined tonight', a.joinedTonight, v => setA(a.id, x => { x.joinedTonight = v; }), { k: `${a.id}-joined` })),
      a.joinedTonight ? h('small', { class: 'hint', text: 'Keep their paper Membership Pledge for the State Secretary.' }) : null)),
    h('div', { class: 'grid' },
      field('Report adopted at', c.credentialsAdoptedAt, v => api.update(st => { st.conv.credentialsAdoptedAt = v; }), { type: 'time', k: 'credAt' }),
      field('Appeals or notes (optional)', c.credentialsNote, v => api.update(st => { st.conv.credentialsNote = v; }), { k: 'credNote', wide: true })),
    h('div', { class: 'row' }, button(`Adopt the report: ${seated.length} delegates`, () => api.update(st => { st.conv.credentialsAdoptedAt = nowHHMM(); }), 'primary', { disabled: !seated.length })),
  ];
}

function permanentOfficers(state, api) {
  const p = state.conv.permanent, t = state.conv.temp, dels = delegatesOf(state);
  return [
    say('The delegates will now elect a permanent convention president, secretary and treasurer. They may be the same people as the temporary officers.'),
    note('Rule 5.3(d) requires all three.'),
    h('div', { class: 'row' }, button('Keep the temporary president and secretary', () => api.update(st => {
      st.conv.permanent.president = st.conv.temp.president; st.conv.permanent.secretary = st.conv.temp.secretary;
    }), 'small', { disabled: !(t.president && t.secretary) })),
    h('div', { class: 'grid' },
      personSelect('Convention president', p.president, dels, v => api.update(st => { st.conv.permanent.president = v; }), { k: 'ppres' }),
      personSelect('Convention secretary', p.secretary, dels, v => api.update(st => { st.conv.permanent.secretary = v; }), { k: 'psec' }),
      personSelect('Convention treasurer', p.treasurer, dels, v => api.update(st => { st.conv.permanent.treasurer = v; }), { k: 'ptreas' })),
  ];
}

function officeCard(state, api, key, title, locked) {
  const o = state.conv.offices[key], dels = delegatesOf(state);
  if (locked) return h('div', { class: 'card locked' }, h('h3', { text: title }), h('span', { text: 'Waiting for the office above to be decided.' }));
  const ballot = o.ballots[o.ballots.length - 1];
  const r = ballot ? majority(ballot) : null;
  const add = id => api.update(st => {
    const of = st.conv.offices[key];
    if (!of.nominees.includes(id)) of.nominees.push(id);
    if (!of.ballots.length) of.ballots.push({});
    of.ballots[of.ballots.length - 1][id] = of.ballots[of.ballots.length - 1][id] ?? 0;
  });
  const removeNominee = id => api.update(st => {
    const of = st.conv.offices[key];
    of.nominees = of.nominees.filter(x => x !== id);
    delete of.ballots[of.ballots.length - 1][id];
  });
  // Chair and Vice Chair must differ: the Vice Chair stands in when the chair is vacant (Rule 5.5(c)).
  const chairWinner = key === 'viceChair' ? winnerOf(state.conv.offices.chair) : null;
  const available = dels.filter(d => !o.nominees.includes(d.id) && d.id !== chairWinner);
  return h('div', { class: 'card' },
    h('h3', { text: title }),
    o.ballots.slice(0, -1).map((b, i) => {
      const br = majority(b);
      return h('p', { class: 'muted' }, `Ballot ${i + 1}: ${Object.keys(b).map(id => `${nameOf(state, id)} ${b[id]}`).join(', ')} — ${br.winner ? 'decided' : 'no majority'}`);
    }),
    o.ballots.length > 1 ? h('b', { text: `Ballot ${o.ballots.length}` }) : null,
    ballot ? Object.keys(ballot).map(id => h('div', { class: 'vote' },
      h('span', { class: 'nm', text: nameOf(state, id) }),
      h('input', { type: 'number', min: '0', inputmode: 'numeric', 'aria-label': `Votes for ${nameOf(state, id)}`, k: `${key}-${o.ballots.length}-${id}`,
        value: ballot[id] || '', placeholder: '0',
        oninput: e => api.update(st => { const of = st.conv.offices[key]; of.ballots[of.ballots.length - 1][id] = Math.max(0, parseInt(e.target.value, 10) || 0); }) }),
      o.ballots.length === 1 ? button('✕', () => removeNominee(id), 'small', { 'aria-label': `Withdraw ${nameOf(state, id)}` }) : null)) : null,
    o.ballots.length <= 1 ? h('div', { class: 'row' },
      h('select', { k: `${key}-add`, 'aria-label': `Nominate for ${title}`, onchange: e => e.target.value && add(e.target.value) },
        h('option', { value: '', text: '+ Add a nominee' }),
        available.map(d => h('option', { value: d.id, text: d.name })))) : null,
    r ? h('div', { class: 'result' },
      r.winner ? [badge('ok', 'Elected'), ' ', `${nameOf(state, r.winner)} — ${r.cast ? `${ballot[r.winner]} of ${r.cast} votes cast (majority is ${r.needed})` : 'by acclamation (only nominee)'}`]
        : r.cast ? [badge('warn', 'No majority'), ' ', `Highest is ${Math.max(...Object.values(ballot))} of ${r.cast} (majority is ${r.needed}). Take another ballot.`]
          : h('span', { class: 'muted', text: 'Enter each nominee’s votes. A lone nominee with no votes entered is elected by acclamation.' })) : null,
    r && !r.winner && r.cast ? h('div', { class: 'row', style: 'margin-top:10px' }, button('Take another ballot', () => api.update(st => {
      const of = st.conv.offices[key];
      of.ballots.push(Object.fromEntries(of.nominees.map(id => [id, 0])));
    }))) : null,
    o.ballots.length > 1 ? h('div', { class: 'row', style: 'margin-top:10px' }, button('Undo last ballot', () => api.update(st => { st.conv.offices[key].ballots.pop(); }), 'small')) : null);
}

function countyOfficers(state, api) {
  const next = OFFICES.find(o => !winnerOf(state.conv.offices[o.key]));
  let locked = false;
  const cards = OFFICES.map(({ key, title }) => {
    const card = officeCard(state, api, key, title, locked);
    if (!winnerOf(state.conv.offices[key])) locked = true;
    return card;
  });
  return [
    say(next ? `Nominations are now open for ${next.title}. Are there any nominations?` : 'The county officers are elected.'),
    note('Each office needs a majority: more than half the votes cast (Rule 2(f)). Elect them in this order. Each serves two years. The Chair and Vice Chair must be different people. If no State Committeeman is elected, the County Chair serves as one (Rule 5.3(g)).'),
    cards,
  ];
}

function committeeMembers(state, api) {
  const officers = OFFICES.map(o => winnerOf(state.conv.offices[o.key])).filter(Boolean);
  const pool = delegatesOf(state).filter(d => !officers.includes(d.id));
  const m = state.conv.additionalMembers;
  return [
    say('The convention may now elect additional voting members of the County Committee. Any delegate may serve.'),
    note('Optional. The county officers are already members. These names go on the County Committee Members form.'),
    h('div', { class: 'row' },
      button('Add all delegates', () => api.update(st => { st.conv.additionalMembers = pool.map(d => d.id); }), 'small', { disabled: !pool.length }),
      button('Clear', () => api.update(st => { st.conv.additionalMembers = []; }), 'small', { disabled: !m.length })),
    h('div', { class: 'grid' }, pool.map(d => checkbox(d.name, m.includes(d.id), on => api.update(st => {
      const cur = st.conv.additionalMembers;
      st.conv.additionalMembers = on ? [...new Set([...cur, d.id])] : cur.filter(x => x !== d.id);
    }), { k: `am-${d.id}` }))),
    h('p', { class: 'hint', text: `${m.length} additional member${m.length === 1 ? '' : 's'} chosen.` }),
  ];
}

function stateDelegates(state, api) {
  const seats = countyByName(state.setup.county)?.allotment ?? 0;
  const d = state.conv.delegates, dels = delegatesOf(state);
  const t = tallyDelegates(d.votes, seats);
  const status = id => {
    if (t.elected.includes(id)) return badge('ok', 'Elected');
    if (t.tied.includes(id)) return badge('warn', 'Tied');
    const a = t.alternates.indexOf(id);
    if (a >= 0) return badge('plain', `Alternate ${a + 1}`);
    return badge('plain', '—');
  };
  const nominees = d.nominees.filter(id => state.attendees.some(a => a.id === id));
  return [
    say(`Nominations are open for delegates to the State Convention. ${state.setup.county || 'This'} County has ${seats} seats. Each delegate may vote for up to ${seats} nominees.`),
    note('Plurality: the most votes win, in order (Rule 2(f)). When there are no more nominees than seats, one vote elects. Nominees below the cut-off become alternates, in vote order.'),
    seats ? null : note('Choose the county on the Before tab to see the allotment.'),
    h('div', { class: 'row' },
      button('Nominate every delegate', () => api.update(st => {
        for (const p of dels) if (!st.conv.delegates.nominees.includes(p.id)) { st.conv.delegates.nominees.push(p.id); st.conv.delegates.votes[p.id] ??= 0; }
      }), 'small'),
      h('select', { k: 'dg-add', 'aria-label': 'Nominate a delegate', onchange: e => { const id = e.target.value; if (id) api.update(st => { st.conv.delegates.nominees.push(id); st.conv.delegates.votes[id] ??= 0; }); } },
        h('option', { value: '', text: '+ Add a nominee' }),
        dels.filter(p => !d.nominees.includes(p.id)).map(p => h('option', { value: p.id, text: p.name })))),
    h('div', { class: 'card' }, nominees.length ? nominees.map(id => h('div', { class: 'vote' },
      h('span', { class: 'nm', text: nameOf(state, id) }), status(id),
      h('input', { type: 'number', min: '0', inputmode: 'numeric', 'aria-label': `Votes for ${nameOf(state, id)}`, k: `dg-${id}`, value: d.votes[id] || '', placeholder: '0',
        oninput: e => api.update(st => { st.conv.delegates.votes[id] = Math.max(0, parseInt(e.target.value, 10) || 0); }) }),
      button('✕', () => api.update(st => { st.conv.delegates.nominees = st.conv.delegates.nominees.filter(x => x !== id); delete st.conv.delegates.votes[id]; }), 'small', { 'aria-label': `Withdraw ${nameOf(state, id)}` }))) : note('No nominees yet.')),
    h('div', { class: 'result' },
      `${t.elected.length} of ${seats} seats filled`,
      t.alternates.length ? `, ${t.alternates.length} alternate${t.alternates.length === 1 ? '' : 's'}` : '', '.'),
    t.tied.length ? h('p', {}, badge('warn', 'Tie at the cut-off'), ' ',
      `${t.tied.map(id => nameOf(state, id)).join(', ')} are tied for the last ${t.tiedSeats} seat${t.tiedSeats === 1 ? '' : 's'}. Hold a vote among them, then add those votes to their totals.`) : null,
  ];
}

function platform(state, api) {
  return [
    say('The convention may adopt a local platform and rules, provided they do not conflict with the SCLP or national Libertarian Party platform and rules. Is there a motion?'),
    note('Optional. Record anything adopted, or leave blank.'),
    field('What was adopted (optional)', state.conv.platformNote, v => api.update(st => { st.conv.platformNote = v; }), { k: 'platform', multiline: true, wide: true }),
  ];
}

function recess(state, api) {
  const c = state.conv;
  return [
    say('There being no further business, the chair will entertain a motion to recess this convention, to be reconvened in the general election year to nominate candidates.'),
    h('p', {}, h('b', {}, 'Recess, never adjourn. '), 'Under South Carolina law a recessed convention can be called back to nominate candidates for local office, and its nominees are harder to challenge (Rule 5.3(j)).'),
    c.recessedAt
      ? h('p', {}, badge('ok', 'Recessed'), ` at ${prettyTime(c.recessedAt)}`)
      : h('div', { class: 'row' }, button('Recess the convention', () => api.update(st => { st.conv.recessedAt = nowHHMM(); }), 'primary')),
    c.recessedAt ? h('div', { class: 'card' },
      h('b', {}, 'Save a backup file now.'),
      h('p', { class: 'muted', text: 'It keeps tonight’s record safe if this device is lost or its browser is cleared.' }),
      button('Download backup file', () => download(backupName(state), exportJson(state)), 'small')) : null,
  ];
}

function committeeMeeting(state, api) {
  const cm = state.committee, chair = winnerOf(state.conv.offices.chair);
  const members = delegatesOf(state);
  return [
    say('The County Committee will now hold its first meeting. We need to appoint a County Secretary and set a day and time for regular meetings.'),
    note(`${chair ? nameOf(state, chair) : 'The County Chair'} presides. The county officers, the State Committeeman and the additional members vote; the Chair votes only to break a tie (Rule 5.4(a)).`),
    h('div', { class: 'grid' },
      personSelect('County Secretary', cm.secretary, members, v => api.update(st => { st.committee.secretary = v; }), { k: 'csec' }),
      personSelect('County Treasurer (optional)', cm.treasurer, members, v => api.update(st => { st.committee.treasurer = v; }), { k: 'ctreas', none: 'None — funds held by the State Treasurer' }),
      field('Regular meetings', cm.schedule, v => api.update(st => { st.committee.schedule = v; }), { k: 'csched', wide: true, placeholder: 'e.g. Second Tuesday of each month, 7:00 PM, county library' })),
    note('A County Treasurer needs State Committee approval (Rule 5.4(d)). Most new counties leave this as None.'),
  ];
}

const STEPS = [
  { title: 'Call to order', cite: 'Rule 5.3(a) · SC Code 7-9-80', body: callToOrder, done: s => Boolean(s.conv.calledToOrderAt) },
  { title: 'Sign-in', cite: 'Rule 5.2(d)', body: signIn, done: s => s.attendees.length > 0, count: s => s.attendees.length },
  { title: 'Temporary officers', cite: 'Rule 5.3(b) · SC Code 7-9-80', body: tempOfficers, done: s => Boolean(s.conv.temp.president && s.conv.temp.secretary) },
  { title: 'Credentials', cite: 'Rule 5.3(c)', body: credentials, done: s => Boolean(s.conv.credentialsAdoptedAt), count: s => delegatesOf(s).length },
  { title: 'Permanent officers', cite: 'Rule 5.3(d)', body: permanentOfficers, done: s => Boolean(s.conv.permanent.president && s.conv.permanent.secretary && s.conv.permanent.treasurer) },
  { title: 'County officers', cite: 'Rule 5.3(e) · SC Code 7-9-80', body: countyOfficers, done: s => OFFICES.every(o => winnerOf(s.conv.offices[o.key])) },
  { title: 'Committee members', cite: 'Rule 5.3(f)', body: committeeMembers, done: s => s.step > 7, count: s => s.conv.additionalMembers.length || null },
  { title: 'State delegates', cite: 'Rule 5.3(h) · Rule 7.1(b)', body: stateDelegates, done: s => { const t = tallyDelegates(s.conv.delegates.votes, countyByName(s.setup.county)?.allotment ?? 0); return t.elected.length > 0 && !t.tied.length; }, count: s => countyByName(s.setup.county)?.allotment ?? null },
  { title: 'Platform & rules', cite: 'Rule 2(k)', body: platform, done: s => s.step > 9 },
  { title: 'Recess', cite: 'Rule 5.3(j)', body: recess, done: s => Boolean(s.conv.recessedAt) },
  { title: 'Committee meeting', cite: 'Rule 5.1(f) · Rule 5.4', body: committeeMeeting, done: s => Boolean(s.committee.secretary && s.committee.schedule) },
];

export const STEP_COUNT = STEPS.length;

export function render(root, state, api) {
  const n = Math.min(Math.max(state.step || 1, 1), STEPS.length);
  const step = STEPS[n - 1];
  const goStep = k => { railOpen = false; api.update(st => { st.step = k; }); window.scrollTo(0, 0); };

  const rail = h('aside', { class: 'rail' + (railOpen ? ' open' : '') },
    h('button', { type: 'button', class: 'railbar', 'aria-expanded': String(railOpen), onclick: () => { railOpen = !railOpen; api.update(() => {}); } },
      h('span', {}, `Step ${n} of ${STEPS.length} · ${step.title}`), h('span', { text: railOpen ? '▲' : 'All steps ▼' })),
    h('ol', {}, STEPS.map((s, i) => {
      const k = i + 1, cnt = s.count?.(state);
      return h('li', { class: k === n ? 'now' : s.done(state) ? 'done' : '' },
        h('button', { type: 'button', onclick: () => goStep(k), 'aria-current': k === n ? 'step' : null },
          h('span', { class: 'n', text: s.done(state) && k !== n ? '✓' : k }), s.title, cnt ? h('small', { text: cnt }) : null));
    })));

  const paras = buildMinutes(state);
  const minutes = h('details', { class: 'minutes', open: minutesOpen, ontoggle: e => { minutesOpen = e.target.open; } },
    h('summary', {}, `Minutes so far (${paras.length})`),
    h('div', { class: 'minutes-text' }, paras.length ? paras.map(p => h('p', { text: p })) : h('p', { text: 'Nothing recorded yet.' })));

  const last = n === STEPS.length;
  const main = h('main', { class: 'step' },
    h('div', { class: 'kicker', text: `Step ${n} of ${STEPS.length} · ${step.cite}` }),
    h('h1', { text: step.title }),
    step.body(state, api),
    h('div', { class: 'actions' },
      n > 1 ? button('◀ Back', () => goStep(n - 1)) : h('span'),
      last ? button('Go to paperwork ▶', () => api.go('after'), 'primary') : button('Next ▶', () => goStep(n + 1), 'primary')),
    minutes);

  root.append(h('div', { class: 'wrap' }, rail, main));
}
