import { defineAdmissionPolicy } from 'admission-rules';

// settings
const headcount = 48;
const partySize = 3;
const limit = 2;
// end settings
const policy = defineAdmissionPolicy({
  capacity: 50, maxEntriesPerDay: limit, timeZone: 'Asia/Tokyo',
  requiredChecks: ['orientation'],
});
const opens = Date.parse('2027-04-05T10:00:00+09:00');
const minute = 60000;
const result = policy.evaluate({
  ticket: { from: opens, until: opens + 60 * minute, areas: ['gallery'] },
  area: 'gallery', now: opens + 30 * minute,
  occupancy: headcount, partySize, checks: ['orientation'],
  history: [
    { at: opens + 5 * minute, type: 'in' },
    { at: opens + 20 * minute, type: 'out' },
  ],
});
console.log(result.allowed ? 'OK' : result.reasons.join(', '));
