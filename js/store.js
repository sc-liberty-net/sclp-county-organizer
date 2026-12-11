// The whole convention lives in one plain object, saved to the device after every change.
// People are referenced everywhere by attendee id, never by name.
export const KEY = 'sclp-organizer-v1';

const office = () => ({ nominees: [], ballots: [] });

export function newState() {
  return {
    v: 1,
    tab: 'before',
    step: 1,
    setup: {
      county: '', kind: 'new', date: '', time: '', venue: '',
      organizer: { name: '', email: '', phone: '' },
      stateConventionDate: '',
    },
    before: { done: {} },
    attendees: [],
    conv: {
      calledToOrderAt: '', calledBy: '',
      temp: { president: null, secretary: null, credentials: [] },
      credentialsAdoptedAt: '', credentialsNote: '',
      permanent: { president: null, secretary: null, treasurer: null },
      offices: { chair: office(), viceChair: office(), stateCommittee: office() },
      additionalMembers: [],
      delegates: { nominees: [], votes: {} },
      platformNote: '', recessedAt: '',
    },
    committee: { secretary: null, treasurer: null, treasurerNote: '', schedule: '' },
    after: { done: {} },
    minutesOverride: null,
    log: [],
  };
}

const isPlain = x => x !== null && typeof x === 'object' && !Array.isArray(x);

// Fill in anything an older saved state lacks, keeping everything it has.
function withDefaults(saved, defaults) {
  if (!isPlain(saved) || !isPlain(defaults)) return saved === undefined ? defaults : saved;
  const out = { ...saved };
  for (const k of Object.keys(defaults)) {
    out[k] = k in saved ? withDefaults(saved[k], defaults[k]) : defaults[k];
  }
  return out;
}

const looksLikeState = x => isPlain(x) && x.v === 1 && isPlain(x.setup) && isPlain(x.conv);

export function load(storage) {
  const text = storage.getItem(KEY);
  if (text === null) return newState();
  try {
    const parsed = JSON.parse(text);
    if (!looksLikeState(parsed)) throw new Error('shape');
    return withDefaults(parsed, newState());
  } catch {
    storage.setItem(KEY + '-corrupt', text);
    return newState();
  }
}

export function save(storage, state) {
  storage.setItem(KEY, JSON.stringify(state));
}

export function exportJson(state) {
  return JSON.stringify(state, null, 2);
}

export function importJson(text) {
  let parsed;
  try { parsed = JSON.parse(text); } catch { parsed = null; }
  if (!looksLikeState(parsed)) throw new Error('Not an SCLP organizer backup');
  return withDefaults(parsed, newState());
}

const OFFICE_TITLES = { chair: 'County Chair', viceChair: 'County Vice Chair', stateCommittee: 'State Committeeman' };

// Every role or vote a person has in the record. Removing someone listed here would
// rewrite a finished vote, so the app refuses and names these instead.
export function rolesOf(state, id) {
  const c = state.conv, out = [];
  if (c.temp.president === id) out.push('temporary president');
  if (c.temp.secretary === id) out.push('temporary secretary');
  if (c.temp.credentials.includes(id)) out.push('credentials committee');
  for (const k of ['president', 'secretary', 'treasurer']) if (c.permanent[k] === id) out.push(`convention ${k}`);
  for (const [k, o] of Object.entries(c.offices)) {
    if (o.ballots.some(b => Number(b[id]) > 0)) out.push(`votes for ${OFFICE_TITLES[k]}`);
  }
  if (c.additionalMembers.includes(id)) out.push('committee member');
  if (Number(c.delegates.votes[id]) > 0) out.push('delegate votes');
  if (state.committee.secretary === id) out.push('County Secretary');
  if (state.committee.treasurer === id) out.push('County Treasurer');
  return out;
}

// Take a person out of the record everywhere: sign-in, roles, nominations and every ballot.
export function removeAttendee(state, id) {
  const c = state.conv, drop = xs => xs.filter(x => x !== id), clear = v => (v === id ? null : v);
  state.attendees = state.attendees.filter(a => a.id !== id);
  c.temp.president = clear(c.temp.president);
  c.temp.secretary = clear(c.temp.secretary);
  c.temp.credentials = drop(c.temp.credentials);
  for (const k of Object.keys(c.permanent)) c.permanent[k] = clear(c.permanent[k]);
  for (const o of Object.values(c.offices)) {
    o.nominees = drop(o.nominees);
    for (const b of o.ballots) delete b[id];
  }
  c.additionalMembers = drop(c.additionalMembers);
  c.delegates.nominees = drop(c.delegates.nominees);
  delete c.delegates.votes[id];
  state.committee.secretary = clear(state.committee.secretary);
  state.committee.treasurer = clear(state.committee.treasurer);
  return state;
}

export function reset(storage) {
  storage.removeItem(KEY);
  return newState();
}
