/**
 * Quiz outcome routing.
 *
 * Pure. No React, no network, no imports beyond types. All routing logic lives
 * here and nowhere else, so rules can be reordered or inserted by editing the
 * RULES array — never by unpicking nested conditionals.
 *
 * Rules are evaluated top to bottom, first match wins. R13 is an unconditional
 * fallback, so resolveOutcome always returns a result.
 */

import type {
  QuizAnswers,
  CapitalValue,
  DealValue,
  EligibilityValue,
  IncomeValue
} from './questions.ts';

/* ------------------------------------------------------------- thresholds */

/**
 * Capital bands, in GBP. The quiz captures a band rather than a number; these
 * constants record what each band means so the business rule stays legible
 * when the copy or the boundaries change.
 */
export const CAPITAL_BANDS = {
  /** HIGH — £50,000+ */
  HIGH: 50_000,
  /** MID — £30,000 to £49,999 */
  MID: 30_000,
  /** LOW — £10,000 to £29,999. Below this is NONE. */
  LOW: 10_000
} as const;

/* ----------------------------------------------------------------- result */

export type Outcome = 'A' | 'B' | 'C' | 'D' | 'E' | 'F';

export interface RoutingResult {
  outcome: Outcome;
  /** e.g. 'R6' — logged with the submission */
  ruleFired: string;
  /**
   * true only when R6 fires; page C swaps one paragraph.
   * Note R6b also lands on C but leaves this false — its blocker is income,
   * not credit, so the credit paragraph would be wrong.
   */
  creditVariant: boolean;
  /** true for A and B only */
  qualified: boolean;
  /** true for E ONLY — never F */
  sourcingWaitlistOptin: boolean;
}

/* ------------------------------------------------------------------ rules */

interface Rule {
  id: string;
  test: (answers: QuizAnswers) => boolean;
  outcome: Outcome;
}

/** Narrow membership helper — keeps the rule tests to one line each. */
const oneOf = <T extends string>(
  value: T | undefined,
  allowed: readonly T[]
): boolean => value !== undefined && allowed.includes(value);

const ELIG_CLEAN: readonly EligibilityValue[] = ['ELIG_STRONG', 'ELIG_OK'];
const ELIG_DOUBT: readonly EligibilityValue[] = ['ELIG_FLAG', 'ELIG_UNKNOWN'];
const DEAL_FOUND: readonly DealValue[] = ['DEAL_LIVE', 'DEAL_SOFT'];
const DEAL_NONE: readonly DealValue[] = ['DEAL_NONE_DIFY', 'DEAL_NONE_DIWY'];
const CAPITAL_THIN: readonly CapitalValue[] = ['LOW', 'NONE'];
/** Income that won't carry a BTL refinance on paper. */
const INCOME_THIN: readonly IncomeValue[] = ['INCOME_LOW', 'INCOME_FLAG'];

/**
 * Ordered. First match wins. Insert or reorder freely — nothing outside this
 * array encodes precedence.
 */
export const RULES: readonly Rule[] = [
  // Sourcers are a different business entirely; decided before anything else.
  { id: 'R1', outcome: 'D', test: (a) => a.persona === 'SOURCER' },

  // Not looking to move — nothing downstream applies yet.
  { id: 'R2', outcome: 'F', test: (a) => a.timeline === 'T_COLD' },

  // Income too low to refinance, and not enough capital to offset it.
  // capital ≠ HIGH, i.e. under £50,000 (CAPITAL_BANDS.HIGH).
  { id: 'R3', outcome: 'F', test: (a) => a.income === 'INCOME_LOW' && a.capital !== 'HIGH' },

  // Funded, financeable, and already on a deal.
  // capital HIGH — £50,000+ (CAPITAL_BANDS.HIGH).
  {
    id: 'R4',
    outcome: 'A',
    test: (a) =>
      a.capital === 'HIGH' &&
      a.income === 'INCOME_OK' &&
      oneOf(a.eligibility, ELIG_CLEAN) &&
      oneOf(a.deal, DEAL_FOUND)
  },

  // Funded and financeable but wants deals brought to them.
  // capital HIGH — £50,000+ (CAPITAL_BANDS.HIGH).
  {
    id: 'R5',
    outcome: 'B',
    test: (a) =>
      a.capital === 'HIGH' &&
      a.income === 'INCOME_OK' &&
      oneOf(a.eligibility, ELIG_CLEAN) &&
      a.deal === 'DEAL_NONE_DIFY'
  },

  // Funded, but credit needs a conversation before anything else.
  // Deliberately ahead of the deal-based rules: capital HIGH — £50,000+
  // (CAPITAL_BANDS.HIGH) with adverse or unknown credit outranks having a deal.
  {
    id: 'R6',
    outcome: 'C',
    test: (a) => a.capital === 'HIGH' && oneOf(a.eligibility, ELIG_DOUBT)
  },

  // Funded, clean credit, but the declared income won't carry the BTL
  // refinance on paper. Cash-rich and deal-ready, so this is a conversation
  // rather than a rejection — whether the refinance works for someone with
  // £50,000+ (CAPITAL_BANDS.HIGH) and an income under £25,000 is a human call.
  //
  // Before this existed these people escaped R3 (which exempts HIGH capital)
  // and then fell through every remaining rule to the R13 fallback, landing on
  // F anyway — the exact outcome R3's exemption was written to avoid.
  //
  // Sits after R6 on purpose: adverse or unknown credit is the bigger blocker
  // and keeps its own outcome, along with the creditVariant paragraph.
  {
    id: 'R6b',
    outcome: 'C',
    test: (a) => a.capital === 'HIGH' && oneOf(a.income, INCOME_THIN)
  },

  // Funded but wants to learn sourcing — still worth a pipeline conversation.
  // capital HIGH — £50,000+ (CAPITAL_BANDS.HIGH).
  { id: 'R7', outcome: 'B', test: (a) => a.capital === 'HIGH' && a.deal === 'DEAL_NONE_DIWY' },

  // Mid capital with a deal in hand — worth reviewing the specific deal.
  // capital MID — £30,000 to £49,999 (CAPITAL_BANDS.MID).
  { id: 'R8', outcome: 'C', test: (a) => a.capital === 'MID' && oneOf(a.deal, DEAL_FOUND) },

  // Mid capital, no deal — pipeline.
  // capital MID — £30,000 to £49,999 (CAPITAL_BANDS.MID).
  { id: 'R9', outcome: 'B', test: (a) => a.capital === 'MID' && oneOf(a.deal, DEAL_NONE) },

  // Anyone asking for a verdict on one deal gets the deal review, whatever
  // their capital band.
  { id: 'R10', outcome: 'C', test: (a) => a.want === 'WANT_REVIEW' },

  // Thin capital and wants to learn sourcing.
  // capital LOW — £10,000 to £29,999 (CAPITAL_BANDS.LOW) — or NONE, under that.
  {
    id: 'R11',
    outcome: 'E',
    test: (a) => oneOf(a.capital, CAPITAL_THIN) && a.want === 'WANT_SOURCING'
  },

  // Thin capital, anything else.
  // capital LOW — £10,000 to £29,999 (CAPITAL_BANDS.LOW) — or NONE, under that.
  { id: 'R12', outcome: 'E', test: (a) => oneOf(a.capital, CAPITAL_THIN) },

  // Fallback. Reaching here is expected, not an error.
  { id: 'R13', outcome: 'F', test: () => true }
];

/* ------------------------------------------------------------- resolution */

/**
 * Resolve a completed set of answers to an outcome.
 *
 * The three flags are derived here, never passed in. sourcingWaitlistOptin in
 * particular is a demand-measurement number used to decide whether to build a
 * sourcing product — if outcome F ever set it true, that number would be
 * meaningless, so it is tied to E alone.
 */
export function resolveOutcome(answers: QuizAnswers): RoutingResult {
  const rule = RULES.find((r) => r.test(answers)) ?? RULES[RULES.length - 1];

  return {
    outcome: rule.outcome,
    ruleFired: rule.id,
    creditVariant: rule.id === 'R6',
    qualified: rule.outcome === 'A' || rule.outcome === 'B',
    sourcingWaitlistOptin: rule.outcome === 'E'
  };
}
