// Rules from the 2026 SCLP Rules, as pure functions.
import { COUNTIES } from './data/counties.js';

// Rule 7.1(b): one delegate for every 6,000 residents or major fraction thereof
// (more than 3,000), by the latest US Census, plus two.
export function allotment(pop) {
  const whole = Math.floor(pop / 6000);
  const major = pop % 6000 > 3000 ? 1 : 0;
  return whole + major + 2;
}

// Date math on YYYY-MM-DD strings, in UTC so local time zones never shift a day.
export function addDays(ymd, days) {
  const [y, m, d] = ymd.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, d + days)).toISOString().slice(0, 10);
}

// Each deadline: status 'missed' (past, or broken), 'ok', or 'unknown' (dates missing).
export function deadlines(conventionDate, stateConventionDate, today) {
  const has = Boolean(conventionDate);
  const due = (key, label, offset, rule) => {
    const date = has ? addDays(conventionDate, offset) : '';
    return { key, label, date, rule, status: !has ? 'unknown' : today > date ? 'missed' : 'ok' };
  };
  const list = [
    due('notify', 'Tell the state chair and secretary (chair@sclp.org, secretary@sclp.org)', -30, 'Rule 5.1(a), 5.2(c)'),
    due('publicNotice', 'List it on the SCLP.org events page and email all known members in the county', -14, 'Rule 5.1(c)'),
  ];
  const stateDate = stateConventionDate ? addDays(stateConventionDate, -30) : '';
  list.push({
    key: 'beforeState',
    label: 'Hold the convention at least 30 days before the State Convention',
    date: stateDate,
    rule: 'Rule 5.2(a); SC Code 7-9-70',
    status: !stateDate || !has ? 'unknown' : conventionDate > stateDate ? 'missed' : 'ok',
  });
  list.push(due('listsDue', 'Send the certified officer and delegate lists to the state chair and secretary', 30, 'Rule 5.3(h)(i), 5.3(i)'));
  return list;
}

// Party offices need a majority: more than half the votes cast (Rule 2(f); RONR).
// One nominee and no counts entered means election by acclamation.
export function majority(counts) {
  const ids = Object.keys(counts);
  const cast = ids.reduce((s, id) => s + (Number(counts[id]) || 0), 0);
  if (cast === 0) return { cast: 0, needed: 0, winner: ids.length === 1 ? ids[0] : null };
  const needed = Math.floor(cast / 2) + 1;
  const winner = ids.find(id => (Number(counts[id]) || 0) >= needed) ?? null;
  return { cast, needed, winner };
}

// Delegates by plurality (Rule 2(f)); below the cut-off become ranked alternates.
// A tie straddling the cut-off is returned in `tied` for the convention to settle.
export function tallyDelegates(votes, seats) {
  const ranked = Object.keys(votes)
    .map((id, order) => ({ id, n: Number(votes[id]) || 0, order }))
    .filter(x => x.n > 0)
    .sort((a, b) => b.n - a.n || a.order - b.order);
  const ids = xs => xs.map(x => x.id);
  if (!(seats > 0)) return { elected: [], tied: [], tiedSeats: 0, alternates: ids(ranked) };
  if (ranked.length <= seats) return { elected: ids(ranked), tied: [], tiedSeats: 0, alternates: [] };
  const edge = ranked[seats - 1].n;
  if (ranked[seats].n !== edge) {
    return { elected: ids(ranked.slice(0, seats)), tied: [], tiedSeats: 0, alternates: ids(ranked.slice(seats)) };
  }
  const elected = ranked.filter(x => x.n > edge);
  return {
    elected: ids(elected),
    tied: ids(ranked.filter(x => x.n === edge)),
    tiedSeats: seats - elected.length,
    alternates: ids(ranked.filter(x => x.n < edge)),
  };
}

export function pages(rows, size = 10) {
  const out = [];
  for (let i = 0; i < rows.length; i += size) out.push(rows.slice(i, i + size));
  return out;
}

export function countyByName(name) {
  const c = COUNTIES.find(x => x.name === name);
  return c ? { name: c.name, pop: c.pop, allotment: allotment(c.pop) } : undefined;
}
