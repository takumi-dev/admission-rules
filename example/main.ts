import { defineAdmissionPolicy } from 'admission-rules';

// settings
const headcount = 48;
const partySize = 3;
const limit = 2;
// end settings
const policy = defineAdmissionPolicy({
  capacity: 50,
  maxEntriesPerDay: limit,
  timeZone: 'Asia/Tokyo',
  requiredChecks: ['orientation'],
});
const result = policy.evaluate({
  ticket: { from: 0, until: 3600000, areas: ['Hall'] },
  now: 1800000,
  area: 'Hall',
  occupancy: headcount,
  partySize: partySize,
  checks: ['orientation'],
  history: [
    { at: 100, type: 'in' },
    { at: 1000, type: 'out' },
  ],
});
console.log(result);
