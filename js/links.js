// Every outside link the organizer needs, and the two pre-filled ones.
export const LINKS = {
  join: 'http://sclp.org/join',
  donate: 'http://sclp.org/donate',
  register: 'https://scvotes.gov/voters/register-to-vote/',
  eform: 'https://docs.google.com/forms/d/e/1FAIpQLSev6mvY9o0E7DnVuGTe1dwcD_VeP7AWC0mU7hMKWPYFkTOZdw/viewform',
  officerForm: 'https://na2.documents.adobe.com/public/esignWidget?wid=CBFCIBAA3AAABLblqZhD1clUl7sE-re0cEbVepId7FCSry0ugdzHwQhDqVETg_k5GnqmeyTpsj9d0lsQW7ZM*',
  delegatesForm: 'https://na2.documents.adobe.com/public/esignWidget?wid=CBFCIBAA3AAABLblqZhCsr-nfdLff2h9OkHEiuY2MHiAO-X8FLMAHM3kA73YgLM-pBS-bBt4JtaO_zX5CT4U*',
  committeeForm: 'https://na2.documents.adobe.com/public/esignWidget?wid=CBFCIBAA3AAABLblqZhBBTw-nAMrD64rvqIO8hfy2uAG5YJ75olpmenXL385-FD6n2nNEzuwH4yhfSkRcKBY*',
  chairEmail: 'chair@sclp.org',
  secretaryEmail: 'secretary@sclp.org',
};

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

const parts = ymd => { const [y, m, d] = ymd.split('-').map(Number); return { y, m, d, dow: new Date(Date.UTC(y, m - 1, d)).getUTCDay() }; };

export function prettyDate(ymd) {
  if (!ymd) return '';
  const { y, m, d } = parts(ymd);
  return `${MONTHS[m - 1].slice(0, 3)} ${d}, ${y}`;
}

export function longDate(ymd) {
  if (!ymd) return '';
  const { y, m, d, dow } = parts(ymd);
  return `${DAYS[dow]}, ${MONTHS[m - 1]} ${d}, ${y}`;
}

export function prettyTime(hhmm) {
  if (!hhmm) return '';
  const [h, min] = hhmm.split(':').map(Number);
  return `${((h + 11) % 12) + 1}:${String(min).padStart(2, '0')} ${h < 12 ? 'AM' : 'PM'}`;
}

export const eventTitle = county => `${county} County Organizing Convention`;

// The SCLP event E-Form is a Google Form; its pre-fill keys were read from the live form.
const ENTRY = {
  email: 'entry.1307778045', name: 'entry.2118725783', phone: 'entry.1044121396',
  eventName: 'entry.2104727571', date: 'entry.1810155762', time: 'entry.1226075608',
  county: 'entry.1515965600', other: 'entry.1331743841',
};

export function eFormUrl(setup) {
  const p = new URLSearchParams({ usp: 'pp_url' });
  const put = (k, v) => { if (v) p.set(ENTRY[k], v); };
  put('email', setup.organizer.email);
  put('name', setup.organizer.name);
  put('phone', setup.organizer.phone);
  put('eventName', setup.county && eventTitle(setup.county));
  put('date', setup.date);
  put('time', setup.time);
  put('county', setup.county);
  put('other', [setup.venue && `Venue: ${setup.venue}`,
    `${setup.kind === 'reorg' ? 'Reorganizing' : 'Organizing'} convention under SCLP Rule 5.`].filter(Boolean).join('\n'));
  return `${LINKS.eform}?${p.toString()}`;
}

export function intentMailto(setup, allotment) {
  const verb = setup.kind === 'reorg' ? 'reorganize' : 'organize';
  const subject = `Intent to ${verb} ${setup.county} County – ${prettyDate(setup.date)}`;
  const o = setup.organizer;
  const body = [
    'Dear Chair and Secretary,',
    '',
    `I intend to ${verb} ${setup.county} County. The ${setup.kind === 'reorg' ? 'reorganizing' : 'organizing'} convention details:`,
    '',
    `Date: ${longDate(setup.date)}`,
    `Time: ${prettyTime(setup.time)}`,
    `Venue: ${setup.venue}`,
    `State Convention allotment: ${allotment} delegates`,
    '',
    'I have submitted the event E-Form.',
    '',
    o.name, o.email, o.phone,
  ].join('\n');
  return `mailto:${LINKS.chairEmail},${LINKS.secretaryEmail}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;
}
