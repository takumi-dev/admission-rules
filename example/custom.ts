import { defineAdmissionPolicy } from 'admission-rules';
const policy = defineAdmissionPolicy({
  rules: {
    backstageEscort: (r) => r.area !== 'backstage' || r.hasCompanion === true,
  },
});
const decision = policy.evaluate({
  now: 10,
  area: 'backstage',
  ticket: { from: 0, until: 60 },
  history: [],
});
if (decision.failedRules[0] !== 'backstageEscort')
  throw Error('Expected an escort requirement');
