// A complete, made-up Laurens County organizing convention, used by tests.
// 18 attendees: p1–p16 credentialed (p16 joined tonight), p17 not registered, p18 not a member.
import { newState } from '../../js/store.js';

export function laurensState() {
  const s = newState();
  Object.assign(s.setup, {
    county: 'Laurens', kind: 'new', date: '2026-12-18', time: '18:30',
    venue: 'Laurens County Library, 1017 W Main St, Laurens SC',
    organizer: { name: 'Margaret Ellison', email: 'me@example.com', phone: '864-555-0100' },
  });
  const names = ['Margaret Ellison', 'Daniel Whitfield', 'Rosa Delgado-Pinckney', "Tom O'Brien",
    'Alice Barksdale', 'Ben Carter', 'Cora Dunn', 'Eli Foster', 'Gwen Hart', 'Hank Irby', 'Ivy Jones',
    'Jack Kemp', 'Lena Moss', 'Mia Nash', 'Ned Owens', 'Pia Quinn', 'Visitor Smith', 'Guest Taylor'];
  s.attendees = names.map((name, i) => ({
    id: 'p' + (i + 1), name, address: `${100 + i} Main St, Laurens SC 29360`, email: `p${i + 1}@example.com`,
    phone: `864-555-01${String(i).padStart(2, '0')}`, textOk: i % 2 === 0, voterReg: String(9000000 + i),
    registered: i !== 16, member: i < 15, joinedTonight: i === 15, arrivedAt: '18:25',
  }));
  const c = s.conv;
  c.calledToOrderAt = '19:02';
  c.calledBy = 'Margaret Ellison';
  c.temp = { president: 'p1', secretary: 'p2', credentials: ['p1', 'p2'] };
  c.credentialsAdoptedAt = '19:19';
  c.permanent = { president: 'p1', secretary: 'p2', treasurer: 'p5' };
  c.offices.chair = { nominees: ['p1', 'p2'], ballots: [{ p1: 10, p2: 6 }] };
  c.offices.viceChair = { nominees: ['p2', 'p3', 'p4'], ballots: [{ p2: 7, p3: 7, p4: 2 }, { p2: 6, p3: 10, p4: 0 }] };
  c.offices.stateCommittee = { nominees: ['p4'], ballots: [{ p4: 0 }] };
  c.additionalMembers = ['p5', 'p6', 'p7'];
  // 15 nominees for 13 seats: p1..p13 elected, p14 and p15 alternates.
  const votes = {};
  for (let i = 1; i <= 15; i++) votes['p' + i] = 17 - i;
  c.delegates = { nominees: Object.keys(votes), votes };
  c.platformNote = '';
  c.recessedAt = '20:41';
  s.committee = { secretary: 'p6', treasurer: null, treasurerNote: '', schedule: 'Second Tuesday of each month, 7:00 PM, Laurens County Library' };
  return s;
}
