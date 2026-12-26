# Admission Rules

Admission Rules checks whether a ticket holder can enter a particular area at a particular time. This TypeScript library checks validity, capacity, previous visits and required steps, then returns **every reason** to hold entry.

[Interactive demo](https://takumi-dev.github.io/admission-rules/) · [Use cases](#who-can-use-it) · [Quick start](#quick-start) · [Examples](example/) · [API](src/index.ts) · [日本語](README.ja.md) · [MIT](LICENSE)

![Interactive demo with sample data](docs/demo.png)

## Example · Can three visitors return to a gallery with 50 places?

Three visitors entered at 10:05, left at 10:20 and want to return at 10:30. Their ticket is valid, orientation is complete and the daily limit is two entries.

![With 48 inside there are only two free places. With 47 inside all three fit.](docs/return-visit.png)

With **48 people inside**, the group would bring the total to 51, so the decision is `FULL`. With **47 inside**, the group fits exactly. Reduce the daily limit to one and the same ticket gets `DAILY_LIMIT` even when space is available.

In the [demo](https://takumi-dev.github.io/admission-rules/), select **48 or 47 inside**. Set the daily limit to one with 48 inside to see both `DAILY_LIMIT` and `FULL` in `reasons`.

Save [docs/index.html](docs/index.html) to try it offline. Select **Copy code** to get the TypeScript example with your settings.

## Who can use it?

| Who | Use case |
|---|---|
| Municipal gyms | Check operating days and holiday closures at reception. |
| Event companies | Check a returning visitor against the ticket’s daily entry limit. |
| Amusement parks | Check zone access and required companions for a ride. |
| Museums | Check timed admission and remaining gallery capacity together. |
| Factory tour hosts | Identify missing orientation checks before a tour. |

## Install

Use an ESM project with Git and Node.js 22+. The Git install runs the TypeScript build. There are no runtime dependencies.

```sh
npm install github:takumi-dev/admission-rules#v0.1.0
```

To try it without installing anything, open [docs/index.html](docs/index.html) locally in a browser.

To install from a checkout, run `npm ci` and `npm pack` in the repository. In your app, run `npm install /path/to/admission-rules-0.1.0.tgz`.

## Quick start

**Define venue rules with `defineAdmissionPolicy` → evaluate each request → read `allowed` and `reasons`**

Scan a 10–11 am ticket again at 10:30. Show the reason at the desk when the group cannot enter.

Save the code as `example.mts` in your app and run `node example.mts` with Node.js 22.18 or later. The final `// =>` shows the expected output.

```ts
import { defineAdmissionPolicy } from 'admission-rules';

// 1. Keep the current headcount separate from the party at the door. limit counts daily entries.
const headcount = 48;
const partySize = 3;
const limit = 2;

// 2. Set the venue rules once. Count daily entries in Tokyo time.
const policy = defineAdmissionPolicy({
  capacity: 50, maxEntriesPerDay: limit, timeZone: 'Asia/Tokyo',
  requiredChecks: ['orientation'],
});

// 3. Use 10:00 as the origin and convert minutes to milliseconds.
const opens = Date.parse('2027-04-05T10:00:00+09:00');
const minute = 60000;
const result = policy.evaluate({
  // The gallery ticket is valid from 10:00 up to 11:00, exclusive. Check it at 10:30.
  ticket: { from: opens, until: opens + 60 * minute, areas: ['gallery'] },
  area: 'gallery', now: opens + 30 * minute,
  // checks lists completed steps. The party has completed orientation.
  occupancy: headcount, partySize, checks: ['orientation'],
  // Entered at 10:05 and left at 10:20. This would be today's second entry.
  history: [
    { at: opens + 5 * minute, type: 'in' },
    { at: opens + 20 * minute, type: 'out' },
  ],
});

// 4. Print OK on approval or join all reasons for a hold.
console.log(result.allowed ? 'OK' : result.reasons.join(', ')); // => FULL
```

| Setting or value | How to read the result |
|---|---|
| `headcount = 48` | 48 + 3 exceeds 50. The result is `FULL`. |
| `headcount = 47` | The total is exactly 50 and the second entry is allowed. Output is `OK`. |
| Keep 47 and set `limit = 1` | The earlier `in` used the only permitted entry. Output is `DAILY_LIMIT`. |
| Use 48 and `limit = 1` | `DAILY_LIMIT, FULL`. Waiting for more space cannot resolve the daily limit. |

`requiredChecks` lists what the venue requires. `checks` lists what this visitor has done. Use `result.missingChecks` to prompt staff. After admission, record the visit and headcount change in your app because evaluating a request leaves both unchanged.

## Attach a named rule to one area

```ts
import { defineAdmissionPolicy } from 'admission-rules';
const policy = defineAdmissionPolicy({
  rules: {
    // Allow all other areas. Require an escort backstage.
    backstageEscort: (r) => r.area !== 'backstage' || r.hasCompanion === true,
  },
});
const decision = policy.evaluate({
  now: 10,
  area: 'backstage',
  ticket: { from: 0, until: 60 },
  history: [],
});

// The missing escort flag causes this named rule to fail.
if (decision.failedRules[0] !== 'backstageEscort')
  throw Error('Expected an escort requirement');
```

## Show all reasons for denying entry

This policy requires both a companion and ID verification. Add `hasCompanion: true` and `checks: ['id']` to admit the guest. When `allowed` is true, `reason` is null. Otherwise it holds the first denial. Use `reasons` for all denials, `missingChecks` for outstanding checks and `failedRules` for custom rule names.

Use `ticket.revoked` to invalidate a ticket and `ticket.areas` to restrict access. `partySize` defaults to one. The policy checks `maxEntriesPerDay` against the previous entries (`entriesToday`) on `localDate`.

| Check | Denial codes |
|---|---|
| Ticket and area | `REVOKED`, `AREA` |
| Time and calendar | `TOO_EARLY`, `EXPIRED`, `CLOSED` |
| History | `ALREADY_INSIDE`, `NO_REENTRY`, `DAILY_LIMIT`, `INVALID_HISTORY` (e.g. a future event or exit without entry) |
| Capacity | `FULL`, `UNKNOWN_CAPACITY` (missing headcount) |
| Other requirements | `COMPANION`, `MISSING_CHECK`, `CUSTOM_RULE` |

Save the following block as `example.mts` in your app and run `node example.mts` with Node.js 22.18 or later. The last comment shows the expected output.

```ts
import { defineAdmissionPolicy } from 'admission-rules';

const policy = defineAdmissionPolicy({ requiresCompanion: true, requiredChecks: ['id'] });
const result = policy.evaluate({
  now: 1, area: 'A', ticket: { from: 0, until: 60 }, history: [],
});

// Both the companion and ID check are missing, producing two reasons.
console.log(result.allowed, result.reasons.join(',')); // => false COMPANION,MISSING_CHECK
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
