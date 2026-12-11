// Minutes written from what the secretary records, in meeting order.
// Steps not yet done are left out rather than shown as blanks.
import { majority, tallyDelegates, countyByName } from './rules.js';
import { longDate, prettyTime } from './links.js';

export const OFFICES = [
  { key: 'chair', title: 'County Chair' },
  { key: 'viceChair', title: 'County Vice Chair' },
  { key: 'stateCommittee', title: 'State Committeeman' },
];

export const isDelegate = a => Boolean(a.registered && (a.member || a.joinedTonight));
export const delegatesOf = state => state.attendees.filter(isDelegate);

// A person's name for display: blank names and deleted people read differently.
export function nameOf(state, id) {
  const a = state.attendees.find(x => x.id === id);
  if (!a) return '(removed attendee)';
  return a.name.trim() || '(no name given)';
}

const ORDINALS = ['First', 'Second', 'Third', 'Fourth', 'Fifth', 'Sixth', 'Seventh', 'Eighth', 'Ninth', 'Tenth'];
const ordinal = i => ORDINALS[i] ?? `${i + 1}th`;
const list = xs => xs.length < 2 ? xs.join('') : `${xs.slice(0, -1).join(', ')} and ${xs[xs.length - 1]}`;

export function buildMinutes(state) {
  const c = state.conv;
  const who = id => nameOf(state, id);
  const out = [];

  if (c.calledToOrderAt) {
    out.push(`The convention was called to order at ${prettyTime(c.calledToOrderAt)} by ${c.calledBy || 'the organizer'}.`);
  }
  if (c.temp.president || c.temp.secretary) {
    const bits = [];
    if (c.temp.president) bits.push(`${who(c.temp.president)} was elected temporary convention president`);
    if (c.temp.secretary) bits.push(`${who(c.temp.secretary)} temporary secretary`);
    let p = list(bits) + '.';
    if (c.temp.credentials.length) p += ` The credentials committee: ${list(c.temp.credentials.map(who))}.`;
    out.push(p);
  }
  if (c.credentialsAdoptedAt) {
    const seated = delegatesOf(state).map(a => a.name);
    let p = `The credentials committee reported ${seated.length} delegates seated, each a registered South Carolina voter and party member: ${list(seated)}. The report was adopted at ${prettyTime(c.credentialsAdoptedAt)}.`;
    if (c.credentialsNote) p += ` ${c.credentialsNote}`;
    out.push(p);
  }
  const perm = c.permanent;
  if (perm.president || perm.secretary || perm.treasurer) {
    const bits = [['president', perm.president], ['secretary', perm.secretary], ['treasurer', perm.treasurer]]
      .filter(([, id]) => id).map(([role, id]) => `${who(id)} as convention ${role}`);
    out.push(`The delegates elected ${list(bits)}.`);
  }

  for (const { key, title } of OFFICES) {
    const o = c.offices[key];
    o.ballots.forEach((ballot, i) => {
      const r = majority(ballot);
      if (r.cast === 0) {
        if (r.winner) out.push(`${who(r.winner)} was elected ${title} by acclamation.`);
        return;
      }
      const counts = Object.keys(ballot).map(id => `${who(id)} ${Number(ballot[id]) || 0}`).join(', ');
      if (o.ballots.length > 1 || !r.winner) {
        out.push(`Ballot ${i + 1} for ${title}: ${counts} (${r.cast} votes cast, ${r.needed} needed)${r.winner ? '.' : ' — no majority.'}`);
      }
      if (r.winner) out.push(`${who(r.winner)} was elected ${title} by majority, ${ballot[r.winner]} of ${r.cast} votes cast.`);
    });
  }

  if (c.additionalMembers.length) {
    out.push(`The convention elected additional voting members of the county committee: ${list(c.additionalMembers.map(who))}.`);
  }

  const d = c.delegates;
  if (Object.keys(d.votes).some(id => Number(d.votes[id]) > 0)) {
    const seats = countyByName(state.setup.county)?.allotment ?? 0;
    const t = tallyDelegates(d.votes, seats);
    const v = id => Number(d.votes[id]);
    let p = `The convention elected ${t.elected.length} delegates to the State Convention by plurality (the county's allotment is ${seats}): ${list(t.elected.map(id => `${who(id)} (${v(id)})`))}.`;
    if (t.tied.length) p += ` Tied for the last ${t.tiedSeats} seat${t.tiedSeats === 1 ? '' : 's'}: ${t.tied.map(who).join(', ')} (${v(t.tied[0])} each).`;
    t.alternates.forEach((id, i) => { p += ` ${ordinal(i)} alternate: ${who(id)} (${v(id)}).`; });
    out.push(p);
  }

  if (c.platformNote) out.push(c.platformNote);
  if (c.recessedAt) {
    out.push(`The convention was recessed (not adjourned) at ${prettyTime(c.recessedAt)}, under Rule 5.3(j), to be reconvened in the general election year to nominate candidates for public office.`);
  }

  const cm = state.committee;
  if (cm.secretary || cm.schedule || cm.treasurer) {
    let p = 'First meeting of the County Committee, held immediately after the convention, the County Chair presiding.';
    if (cm.secretary) p += ` ${who(cm.secretary)} was appointed County Secretary.`;
    p += cm.treasurer
      ? ` ${who(cm.treasurer)} was appointed County Treasurer, subject to State Committee approval (Rule 5.4(d)).`
      : ' No County Treasurer was appointed; county funds are held by the State Treasurer (Rule 5.4(d)).';
    if (cm.treasurerNote) p += ` ${cm.treasurerNote}`;
    if (cm.schedule) p += ` Regular meetings: ${cm.schedule}.`;
    out.push(p);
  }
  return out;
}

export function minutesText(state) {
  const s = state.setup;
  const kind = s.kind === 'reorg' ? 'Reorganizing' : 'Organizing';
  const head = [
    `Minutes of the ${s.county} County Libertarian Party ${kind} Convention`,
    [longDate(s.date), s.venue].filter(Boolean).join(' · '),
  ].filter(Boolean).join('\n');
  return [head, ...buildMinutes(state)].join('\n\n');
}
