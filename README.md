# Admission Rules

Explain entry decisions using ticket windows, area limits, local calendars and re-entry history.

[Interactive demo](https://takumi-dev.github.io/admission-rules/) · [Examples](example/) · [API](src/index.ts) · [日本語](README.ja.md) · [MIT](LICENSE)

有効時間、定員、再入場履歴から入場可否と理由を判定します。

## Can this party enter before the next session?

A party of three needs three free places. Lower the occupancy to 47 and then reduce the daily limit to 1. Inspect every reason before presenting a message.

**Expected result** — FULL for a party of three with only two places left.

## Install

Use an ESM project with Git and Node.js 22+. The Git install runs the TypeScript build. There are no runtime dependencies.

```sh
npm install github:takumi-dev/admission-rules#v0.1.0
```

To try it without installing anything, open [docs/index.html](docs/index.html) locally in a browser.

## Quick start

```ts
import { defineAdmissionPolicy } from 'admission-rules';

const headcount = 48;
const partySize = 3;
const limit = 2;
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
```

## Attach a named rule to one area

```ts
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
```

## API and limits

`defineAdmissionPolicy`

Use non-negative integer milliseconds for timestamps and durations. Use verified ticket data and the complete history of one ticket. The start is inclusive and the end exclusive. earlyMs and lateMs extend that window. Calendar rules use the configured IANA timeZone, Sunday 0 and YYYY-MM-DD closedDates. Daily entries reset at local midnight. A missing occupancy blocks capacity checks. Authenticate separately and recheck atomically when recording entry. The result alone reserves no seats.

| Setting | Behavior |
|---|---|
| `timeZone` | IANA zone for weekdays and daily counters. Defaults to UTC. |
| `allowReentry` | Set false to disallow all subsequent entries across days. |
| `requireExitBeforeReentry` | Defaults to true. Reject a new entry while a prior visit remains open. |
| `earlyMs` | Amount to bring the inclusive opening boundary forward, in milliseconds. |
| `lateMs` | Amount to extend the exclusive closing boundary, in milliseconds. |
| `capacity` | Checks the whole party. Missing occupancy then yields UNKNOWN_CAPACITY. |
| `weekdays` | Local weekdays to allow, Sunday 0 through Saturday 6. An empty list blocks every day. |
| `closedDates` | Venue-local calendar exclusions in YYYY-MM-DD format. |
| `rules` | Named synchronous checks. Only a literal true passes. No rule can override a built-in denial. |
| `history` | Provide one ticket history per perimeter in epoch milliseconds. |

## Development

Run the following from a clean checkout.

```sh
npm ci
npm test
npm run check:examples
npm run example
npm pack --dry-run
```

The [playground](docs/index.html) bundles the library and the [main example](example/main.ts). Run `npm run build` after edits. See [contributing](CONTRIBUTING.md) for test and privacy guidelines.

The generated TypeScript declarations include usage examples. CI type-checks the examples and executes both sample programs.
