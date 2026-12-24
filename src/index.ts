function integer(
  n: number,
  name: string,
  min = 0,
  max = Number.MAX_SAFE_INTEGER,
) {
  if (!Number.isSafeInteger(n) || n < min || n > max)
    throw new RangeError(name);
  return n;
}

/** Venue calendar and checks evaluated for each entry request. */
export interface AdmissionPolicy {
  /** IANA zone for weekdays and daily counters. Defaults to UTC. */
  timeZone?: string;
  maxEntriesPerDay?: number;
  /** Set false to disallow all subsequent entries across days. */
  allowReentry?: boolean;
  /** Defaults to true. Reject a new entry while a prior visit remains open. */
  requireExitBeforeReentry?: boolean;
  /** Amount to bring the inclusive opening boundary forward, in milliseconds. */
  earlyMs?: number;
  /** Amount to extend the exclusive closing boundary, in milliseconds. */
  lateMs?: number;
  /** Checks the whole party. Missing occupancy then yields UNKNOWN_CAPACITY. */
  capacity?: number;
  /** Local weekdays to allow, Sunday 0 through Saturday 6. An empty list blocks every day. */
  weekdays?: readonly number[];
  /** Venue-local calendar exclusions in YYYY-MM-DD format. */
  closedDates?: readonly string[];
  requiresCompanion?: boolean;
  requiredChecks?: readonly string[];
  /** Named synchronous checks. Only a literal true passes. No rule can override a built-in denial. */
  rules?: Readonly<
    Record<string, (request: Readonly<AdmissionRequest>) => boolean>
  >;
}
/** Snapshot of one authenticated ticket, its complete history and the current gate. */
export interface AdmissionRequest {
  now: number;
  ticket: {
    from: number;
    until: number;
    areas?: readonly string[];
    revoked?: boolean;
  };
  area: string;
  /** Provide one ticket history per perimeter in epoch milliseconds. */
  history: readonly { type: 'in' | 'out'; at: number }[];
  occupancy?: number;
  partySize?: number;
  hasCompanion?: boolean;
  checks?: readonly string[];
}
/** Stable reason codes for user-facing localization. */
export type Denial =
  | 'REVOKED'
  | 'TOO_EARLY'
  | 'EXPIRED'
  | 'AREA'
  | 'CLOSED'
  | 'ALREADY_INSIDE'
  | 'NO_REENTRY'
  | 'DAILY_LIMIT'
  | 'FULL'
  | 'UNKNOWN_CAPACITY'
  | 'COMPANION'
  | 'MISSING_CHECK'
  | 'CUSTOM_RULE'
  | 'INVALID_HISTORY';
/**
 * Compile calendar settings once, then evaluate a snapshot for every attempt.
 * @returns An evaluator that reports every denial. Commit a successful entry atomically in your own store.
 *
 * @example
 * const policy = defineAdmissionPolicy({capacity:20})
 * policy.evaluate({now:10,ticket:{from:0,until:60},area:'A',history:[],occupancy:19})
 */
export function defineAdmissionPolicy(policy: AdmissionPolicy = {}) {
  const {
    timeZone = 'UTC',
    maxEntriesPerDay,
    capacity,
    earlyMs = 0,
    lateMs = 0,
    allowReentry = true,
    requireExitBeforeReentry = true,
    requiresCompanion = false,
  } = policy;
  for (const f of [allowReentry, requireExitBeforeReentry, requiresCompanion])
    if (typeof f !== 'boolean') throw new TypeError('Expected boolean policy');
  integer(earlyMs, 'earlyMs');
  integer(lateMs, 'lateMs');
  if (capacity !== undefined) integer(capacity, 'capacity');
  if (maxEntriesPerDay !== undefined)
    integer(maxEntriesPerDay, 'maxEntriesPerDay');
  const rules = Object.entries(policy.rules ?? {});
  const restrictDays = policy.weekdays !== undefined;
  // Daily limits follow venue midnight, including days with a clock change.
  const calendar = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    timeZone,
  });
  function date(at: number) {
    const parts = calendar.formatToParts(at);
    return ['year', 'month', 'day']
      .map((k) => parts.find((p) => p.type === k)!.value)
      .join('-');
  }
  const closed = new Set(policy.closedDates),
    days = new Set(policy.weekdays),
    checks = new Set(policy.requiredChecks);
  for (const v of [policy.closedDates, policy.weekdays, policy.requiredChecks])
    if (v !== undefined && !Array.isArray(v))
      throw new TypeError('Expected a list');
  for (const d of days) integer(d, 'weekday', 0, 6);
  for (const d of closed)
    if (
      !/^\d{4}-\d{2}-\d{2}$/.test(d) ||
      new Date(d).toISOString().slice(0, 10) !== d
    )
      throw new RangeError('closedDates');
  function evaluate(r: AdmissionRequest) {
    const { now, area, ticket: t, history, occupancy, partySize = 1 } = r;
    for (const v of [now, t.from, t.until])
      integer(v, 'timestamp', 0, 8640000000000000);
    if (t.from >= t.until || typeof area !== 'string' || !area.trim())
      throw new RangeError('Invalid ticket or area');
    for (const v of [t.areas, r.checks])
      if (v !== undefined && !Array.isArray(v))
        throw new TypeError('Expected a list');
    if (!Array.isArray(history)) throw new TypeError('history');
    integer(partySize, 'partySize', 1);
    if (occupancy !== undefined) integer(occupancy, 'occupancy');
    const today = date(now),
      reasons: Denial[] = [];
    let inside = false,
      total = 0,
      entriesToday = 0,
      invalid = false;
    for (const h of [...history].sort((a, b) => a.at - b.at)) {
      integer(h.at, 'history');
      if (h.at > now || !['in', 'out'].includes(h.type)) {
        invalid = true;
        continue;
      }
      if (h.type === 'in') {
        if (inside && requireExitBeforeReentry) invalid = true;
        total++;
        if (date(h.at) === today) entriesToday++;
        inside = true;
      } else {
        if (!inside) invalid = true;
        inside = false;
      }
    }
    if (invalid) reasons.push('INVALID_HISTORY');
    if (t.revoked) reasons.push('REVOKED');
    if (t.from - now > earlyMs) reasons.push('TOO_EARLY');
    if (now - t.until >= lateMs) reasons.push('EXPIRED');
    if (t.areas && !t.areas.includes(area)) reasons.push('AREA');
    if (
      closed.has(today) ||
      (restrictDays && !days.has(new Date(today).getUTCDay()))
    )
      reasons.push('CLOSED');
    if (inside && requireExitBeforeReentry) reasons.push('ALREADY_INSIDE');
    if (total && !allowReentry) reasons.push('NO_REENTRY');
    if (maxEntriesPerDay !== undefined && entriesToday >= maxEntriesPerDay)
      reasons.push('DAILY_LIMIT');
    if (capacity !== undefined) {
      if (occupancy === undefined) reasons.push('UNKNOWN_CAPACITY');
      else if (partySize > capacity - occupancy) reasons.push('FULL');
    }
    if (requiresCompanion && r.hasCompanion !== true) reasons.push('COMPANION');
    const missingChecks = [...checks].filter((c) => !r.checks?.includes(c));
    if (missingChecks.length) reasons.push('MISSING_CHECK');
    const failedRules = rules
      .filter(([, passes]) => passes(r) !== true)
      .map(([key]) => key);
    if (failedRules.length) reasons.push('CUSTOM_RULE');
    return {
      allowed: !reasons.length,
      reason: reasons[0] ?? null,
      reasons,
      missingChecks,
      failedRules,
      entriesToday,
      localDate: today,
    };
  }
  return { evaluate };
}
export type AdmissionDecision = ReturnType<
  ReturnType<typeof defineAdmissionPolicy>['evaluate']
>;
