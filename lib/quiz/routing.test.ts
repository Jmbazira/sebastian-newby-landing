/**
 * Tests for the routing rules.
 *
 * Run: node --experimental-strip-types --test lib/quiz/routing.test.ts
 */

import { test } from 'node:test';
import assert from 'node:assert/strict';

import { resolveOutcome, RULES } from './routing.ts';
import type { Outcome } from './routing.ts';
import type {
  QuizAnswers,
  PersonaValue,
  CapitalValue,
  DealValue,
  IncomeValue,
  EligibilityValue,
  TimelineValue,
  WantValue
} from './questions.ts';

/** A financeable, deal-ready baseline. Tests override only what they mean to. */
const base: QuizAnswers = {
  persona: 'INVESTOR_FUNDED',
  capital: 'HIGH',
  deal: 'DEAL_LIVE',
  income: 'INCOME_OK',
  eligibility: 'ELIG_STRONG',
  timeline: 'T_NOW',
  want: 'WANT_EXEC'
};
const a = (over: Partial<QuizAnswers> = {}): QuizAnswers => ({ ...base, ...over });

/* ------------------------------------------------------------------- R1: D */

test('R1 — SOURCER routes to D regardless of every other answer', () => {
  const capitals: (CapitalValue | undefined)[] = ['HIGH', 'MID', 'LOW', 'NONE', undefined];
  const deals: DealValue[] = ['DEAL_LIVE', 'DEAL_SOFT', 'DEAL_NONE_DIFY', 'DEAL_NONE_DIWY'];
  const incomes: (IncomeValue | undefined)[] = ['INCOME_OK', 'INCOME_LOW', 'INCOME_FLAG', undefined];
  const eligs: (EligibilityValue | undefined)[] = ['ELIG_STRONG', 'ELIG_OK', 'ELIG_FLAG', 'ELIG_UNKNOWN', undefined];
  const timelines: TimelineValue[] = ['T_NOW', 'T_SOON', 'T_LATER', 'T_COLD'];
  const wants: WantValue[] = ['WANT_EXEC', 'WANT_PIPELINE', 'WANT_REVIEW', 'WANT_SOURCING'];

  let checked = 0;
  for (const capital of capitals)
    for (const deal of deals)
      for (const income of incomes)
        for (const eligibility of eligs)
          for (const timeline of timelines)
            for (const want of wants) {
              const r = resolveOutcome({
                persona: 'SOURCER', capital, deal, income, eligibility, timeline, want
              });
              assert.equal(r.outcome, 'D');
              assert.equal(r.ruleFired, 'R1');
              assert.equal(r.qualified, false);
              assert.equal(r.sourcingWaitlistOptin, false, 'D must never set the waitlist flag');
              checked++;
            }
  assert.equal(checked, 5 * 4 * 4 * 5 * 4 * 4);
});

/* ------------------------------------------------------------------- R2: F */

test('R2 — T_COLD routes to F even with capital HIGH', () => {
  const r = resolveOutcome(a({ timeline: 'T_COLD' }));
  assert.equal(r.outcome, 'F');
  assert.equal(r.ruleFired, 'R2');
});

/* ------------------------------------------------------------------- R3: F */

test('R3 — INCOME_LOW with MID capital routes to F', () => {
  const r = resolveOutcome(a({ income: 'INCOME_LOW', capital: 'MID' }));
  assert.equal(r.outcome, 'F');
  assert.equal(r.ruleFired, 'R3');
});

test('R3 — INCOME_LOW with HIGH capital does NOT trigger R3', () => {
  const r = resolveOutcome(a({ income: 'INCOME_LOW', capital: 'HIGH' }));
  assert.notEqual(r.ruleFired, 'R3');
});

/* ------------------------------------------------------------------- R4: A */

test('R4 — HIGH + INCOME_OK + ELIG_STRONG + DEAL_LIVE routes to A', () => {
  const r = resolveOutcome(a({
    capital: 'HIGH', income: 'INCOME_OK', eligibility: 'ELIG_STRONG', deal: 'DEAL_LIVE'
  }));
  assert.equal(r.outcome, 'A');
  assert.equal(r.ruleFired, 'R4');
  assert.equal(r.qualified, true);
  assert.equal(r.creditVariant, false);
});

/* ------------------------------------------------------------------- R5: B */

test('R5 — HIGH + INCOME_OK + ELIG_STRONG + DEAL_NONE_DIFY routes to B', () => {
  const r = resolveOutcome(a({
    capital: 'HIGH', income: 'INCOME_OK', eligibility: 'ELIG_STRONG', deal: 'DEAL_NONE_DIFY'
  }));
  assert.equal(r.outcome, 'B');
  assert.equal(r.ruleFired, 'R5');
  assert.equal(r.qualified, true);
});

/* ------------------------------------------------------------------- R6: C */

test('R6 — HIGH + ELIG_FLAG + DEAL_LIVE routes to C with creditVariant, ahead of R4', () => {
  const r = resolveOutcome(a({
    capital: 'HIGH', eligibility: 'ELIG_FLAG', deal: 'DEAL_LIVE', income: 'INCOME_OK'
  }));
  assert.equal(r.outcome, 'C');
  assert.equal(r.ruleFired, 'R6');
  assert.equal(r.creditVariant, true);
  assert.equal(r.qualified, false);
});

test('R6 — creditVariant is the ONLY rule that sets it', () => {
  for (const rule of RULES) {
    // Reach each rule by construction where possible; assert the flag tracks R6.
    const fired = rule.id;
    if (fired === 'R6') continue;
  }
  const notR6 = resolveOutcome(a({ eligibility: 'ELIG_STRONG' }));
  assert.equal(notR6.creditVariant, false);
  const isR6 = resolveOutcome(a({ eligibility: 'ELIG_UNKNOWN' }));
  assert.equal(isR6.ruleFired, 'R6');
  assert.equal(isR6.creditVariant, true);
});

/* ------------------------------------------------------------------- R7: B */

test('R7 — HIGH + DEAL_NONE_DIWY routes to B, not E', () => {
  const r = resolveOutcome(a({ capital: 'HIGH', deal: 'DEAL_NONE_DIWY' }));
  assert.equal(r.outcome, 'B');
  assert.equal(r.ruleFired, 'R7');
  assert.notEqual(r.outcome, 'E');
  assert.equal(r.sourcingWaitlistOptin, false);
});

/* ------------------------------------------------------------------- R8: C */

test('R8 — MID + DEAL_LIVE routes to C', () => {
  const r = resolveOutcome(a({ capital: 'MID', deal: 'DEAL_LIVE' }));
  assert.equal(r.outcome, 'C');
  assert.equal(r.ruleFired, 'R8');
  assert.equal(r.creditVariant, false, 'only R6 sets creditVariant');
});

/* ------------------------------------------------------------------- R9: B */

test('R9 — MID + DEAL_NONE_DIFY routes to B', () => {
  const r = resolveOutcome(a({ capital: 'MID', deal: 'DEAL_NONE_DIFY' }));
  assert.equal(r.outcome, 'B');
  assert.equal(r.ruleFired, 'R9');
});

/* ------------------------------------------------------------------ R10: C */

test('R10 — LOW + WANT_REVIEW routes to C, firing before R11', () => {
  const r = resolveOutcome(a({ capital: 'LOW', want: 'WANT_REVIEW' }));
  assert.equal(r.outcome, 'C');
  assert.equal(r.ruleFired, 'R10');
  assert.equal(r.sourcingWaitlistOptin, false);
});

/* ------------------------------------------------------------------ R11: E */

test('R11 — NONE + WANT_SOURCING routes to E', () => {
  const r = resolveOutcome(a({ capital: 'NONE', want: 'WANT_SOURCING' }));
  assert.equal(r.outcome, 'E');
  assert.equal(r.ruleFired, 'R11');
  assert.equal(r.sourcingWaitlistOptin, true);
});

/* ------------------------------------------------------------------ R12: E */

test('R12 — LOW + WANT_EXEC routes to E via R12', () => {
  const r = resolveOutcome(a({ capital: 'LOW', want: 'WANT_EXEC' }));
  assert.equal(r.outcome, 'E');
  assert.equal(r.ruleFired, 'R12');
  assert.equal(r.sourcingWaitlistOptin, true);
});

/* ------------------------------------------------------------------- flags */

/** One representative answer set per outcome, each verified to land there. */
const reach: Record<Outcome, QuizAnswers> = {
  A: a({ capital: 'HIGH', income: 'INCOME_OK', eligibility: 'ELIG_STRONG', deal: 'DEAL_LIVE' }),
  B: a({ capital: 'HIGH', income: 'INCOME_OK', eligibility: 'ELIG_STRONG', deal: 'DEAL_NONE_DIFY' }),
  C: a({ capital: 'HIGH', eligibility: 'ELIG_FLAG' }),
  D: a({ persona: 'SOURCER' }),
  E: a({ capital: 'LOW', want: 'WANT_EXEC' }),
  F: a({ timeline: 'T_COLD' })
};

test('sourcingWaitlistOptin is true for E only — never F', () => {
  for (const [outcome, answers] of Object.entries(reach) as [Outcome, QuizAnswers][]) {
    const r = resolveOutcome(answers);
    assert.equal(r.outcome, outcome, `fixture for ${outcome} landed on ${r.outcome}`);
    assert.equal(
      r.sourcingWaitlistOptin,
      outcome === 'E',
      `${outcome} must ${outcome === 'E' ? '' : 'not '}set sourcingWaitlistOptin`
    );
  }
});

test('qualified is true for A and B only', () => {
  for (const [outcome, answers] of Object.entries(reach) as [Outcome, QuizAnswers][]) {
    const r = resolveOutcome(answers);
    assert.equal(r.qualified, outcome === 'A' || outcome === 'B', `qualified wrong for ${outcome}`);
  }
});

/* ------------------------------------------------------------------ R6b: C */

test('R6b — Sarah: HIGH capital, clean credit, live deal, ready now, income under £25k routes to C', () => {
  const r = resolveOutcome(a({
    capital: 'HIGH',
    income: 'INCOME_LOW',
    eligibility: 'ELIG_STRONG',
    deal: 'DEAL_LIVE',
    timeline: 'T_NOW',
    want: 'WANT_EXEC'
  }));
  assert.equal(r.outcome, 'C');
  assert.equal(r.ruleFired, 'R6b');
  assert.equal(r.qualified, false);
  assert.equal(r.sourcingWaitlistOptin, false);
  // R6b's blocker is income, not credit — the credit paragraph would be wrong.
  assert.equal(r.creditVariant, false);
});

test('R6b — self-employed under 2 years with HIGH capital also routes to C', () => {
  const r = resolveOutcome(a({
    capital: 'HIGH', income: 'INCOME_FLAG', eligibility: 'ELIG_OK', deal: 'DEAL_SOFT'
  }));
  assert.equal(r.outcome, 'C');
  assert.equal(r.ruleFired, 'R6b');
  assert.equal(r.creditVariant, false);
});

test('R6b — R6 still wins when credit is also adverse, keeping creditVariant', () => {
  const r = resolveOutcome(a({
    capital: 'HIGH', income: 'INCOME_LOW', eligibility: 'ELIG_FLAG', deal: 'DEAL_LIVE'
  }));
  assert.equal(r.ruleFired, 'R6', 'credit is the bigger blocker and is decided first');
  assert.equal(r.creditVariant, true);
});

test('R6b — does not disturb the income-OK paths', () => {
  assert.equal(resolveOutcome(a({ income: 'INCOME_OK', deal: 'DEAL_LIVE' })).ruleFired, 'R4');
  assert.equal(resolveOutcome(a({ income: 'INCOME_OK', deal: 'DEAL_NONE_DIFY' })).ruleFired, 'R5');
});

test('R6b — closes the gap: no HIGH-capital run reaches the R13 fallback', () => {
  const personas: PersonaValue[] = ['INVESTOR_FUNDED', 'INVESTOR_UNFUNDED', 'LEARNER'];
  const deals: DealValue[] = ['DEAL_LIVE', 'DEAL_SOFT', 'DEAL_NONE_DIFY', 'DEAL_NONE_DIWY'];
  const incomes: IncomeValue[] = ['INCOME_OK', 'INCOME_LOW', 'INCOME_FLAG'];
  const eligs: EligibilityValue[] = ['ELIG_STRONG', 'ELIG_OK', 'ELIG_FLAG', 'ELIG_UNKNOWN'];
  const timelines: TimelineValue[] = ['T_NOW', 'T_SOON', 'T_LATER', 'T_COLD'];
  const wants: WantValue[] = ['WANT_EXEC', 'WANT_PIPELINE', 'WANT_REVIEW', 'WANT_SOURCING'];

  for (const persona of personas)
    for (const deal of deals)
      for (const income of incomes)
        for (const eligibility of eligs)
          for (const timeline of timelines)
            for (const want of wants) {
              const r = resolveOutcome({
                persona, capital: 'HIGH', deal, income, eligibility, timeline, want
              });
              assert.notEqual(
                r.ruleFired, 'R13',
                `HIGH capital fell through: ${JSON.stringify({ persona, deal, income, eligibility, timeline, want })}`
              );
            }
});

/* -------------------------------------------------------- exhaustive sweep */

test('exhaustive sweep — every valid combination resolves to exactly one outcome', () => {
  const personas: PersonaValue[] = ['INVESTOR_FUNDED', 'INVESTOR_UNFUNDED', 'SOURCER', 'LEARNER'];
  const capitals: CapitalValue[] = ['HIGH', 'MID', 'LOW', 'NONE'];
  const deals: DealValue[] = ['DEAL_LIVE', 'DEAL_SOFT', 'DEAL_NONE_DIFY', 'DEAL_NONE_DIWY'];
  // Distinct values only — two income options share INCOME_OK.
  const incomes: IncomeValue[] = ['INCOME_OK', 'INCOME_LOW', 'INCOME_FLAG'];
  const eligs: EligibilityValue[] = ['ELIG_STRONG', 'ELIG_OK', 'ELIG_FLAG', 'ELIG_UNKNOWN'];
  const timelines: TimelineValue[] = ['T_NOW', 'T_SOON', 'T_LATER', 'T_COLD'];
  const wants: WantValue[] = ['WANT_EXEC', 'WANT_PIPELINE', 'WANT_REVIEW', 'WANT_SOURCING'];

  const valid: Outcome[] = ['A', 'B', 'C', 'D', 'E', 'F'];
  const ruleIds = new Set(RULES.map((r) => r.id));

  const byOutcome: Record<string, number> = {};
  const byRule: Record<string, number> = {};
  const fellThrough: QuizAnswers[] = [];
  let total = 0;

  const evaluate = (answers: QuizAnswers): void => {
    total++;
    const r = resolveOutcome(answers);

    // exactly one outcome, and it is a real one
    assert.ok(valid.includes(r.outcome), `bad outcome ${r.outcome}`);
    assert.ok(ruleIds.has(r.ruleFired), `unknown rule ${r.ruleFired}`);

    // the rule reported must be the FIRST matching rule, verified independently
    const firstMatch = RULES.find((rule) => rule.test(answers));
    assert.equal(r.ruleFired, firstMatch?.id, 'reported rule is not the first match');
    assert.equal(r.outcome, firstMatch?.outcome);

    // pure: same input, same output
    assert.deepEqual(resolveOutcome(answers), r);

    // flags stay derived, never drift from the outcome
    assert.equal(r.qualified, r.outcome === 'A' || r.outcome === 'B');
    assert.equal(r.sourcingWaitlistOptin, r.outcome === 'E');
    assert.equal(r.creditVariant, r.ruleFired === 'R6');

    byOutcome[r.outcome] = (byOutcome[r.outcome] ?? 0) + 1;
    byRule[r.ruleFired] = (byRule[r.ruleFired] ?? 0) + 1;
    if (r.ruleFired === 'R13') fellThrough.push(answers);
  };

  // SOURCER never sees capital, income or eligibility.
  for (const deal of deals)
    for (const timeline of timelines)
      for (const want of wants)
        evaluate({ persona: 'SOURCER', deal, timeline, want });

  // Everyone else answers all seven.
  for (const persona of personas.filter((p) => p !== 'SOURCER'))
    for (const capital of capitals)
      for (const deal of deals)
        for (const income of incomes)
          for (const eligibility of eligs)
            for (const timeline of timelines)
              for (const want of wants)
                evaluate({ persona, capital, deal, income, eligibility, timeline, want });

  const expected = 4 * 4 * 4 + 3 * 4 * 4 * 3 * 4 * 4 * 4;
  assert.equal(total, expected, 'sweep did not cover the expected combination count');

  console.log(`\n  swept ${total} combinations`);
  console.log('  by outcome:', JSON.stringify(byOutcome));
  console.log('  by rule:   ', JSON.stringify(byRule));
  console.log(
    `  reached fallback R13: ${fellThrough.length}` +
      (fellThrough.length
        ? ` — e.g. ${JSON.stringify(fellThrough[0])}`
        : ' (no combination falls through)')
  );
});
