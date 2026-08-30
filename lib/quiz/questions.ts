/**
 * Quiz question configuration.
 *
 * The single source of truth for what gets asked, in what order, and which
 * answers the routing rules in ./routing.ts read.
 *
 * Q1 (persona) is the only branching question: answering SOURCER skips Q2
 * (capital), Q4 (income) and Q5 (eligibility). Everything else is asked of
 * everyone, in array order.
 */

/* ------------------------------------------------------------------ values */

export type PersonaValue =
  | 'INVESTOR_FUNDED'
  | 'INVESTOR_UNFUNDED'
  | 'SOURCER'
  | 'LEARNER';

export type CapitalValue = 'HIGH' | 'MID' | 'LOW' | 'NONE';

export type DealValue =
  | 'DEAL_LIVE'
  | 'DEAL_SOFT'
  | 'DEAL_NONE_DIFY'
  | 'DEAL_NONE_DIWY';

export type IncomeValue = 'INCOME_OK' | 'INCOME_LOW' | 'INCOME_FLAG';

export type EligibilityValue =
  | 'ELIG_STRONG'
  | 'ELIG_OK'
  | 'ELIG_FLAG'
  | 'ELIG_UNKNOWN';

export type TimelineValue = 'T_NOW' | 'T_SOON' | 'T_LATER' | 'T_COLD';

export type WantValue =
  | 'WANT_EXEC'
  | 'WANT_PIPELINE'
  | 'WANT_REVIEW'
  | 'WANT_SOURCING';

export type QuestionId =
  | 'persona'
  | 'capital'
  | 'deal'
  | 'income'
  | 'eligibility'
  | 'timeline'
  | 'want';

/**
 * A completed run. capital, income and eligibility are optional because a
 * SOURCER is never asked them — routing must tolerate their absence rather
 * than assume a default.
 */
export interface QuizAnswers {
  persona: PersonaValue;
  capital?: CapitalValue;
  deal: DealValue;
  income?: IncomeValue;
  eligibility?: EligibilityValue;
  timeline: TimelineValue;
  want: WantValue;
}

/* --------------------------------------------------------------- questions */

export interface QuizOption {
  label: string;
  helper?: string;
  value: string;
  /**
   * Optional card image, e.g. 'assets/quiz/q1-1.jpg'.
   *
   * Questions whose options carry images render as a 2x2 card grid; those
   * without stay as the plain text rows. Q4 (income) is deliberately
   * text-only — money bands are clearer as words than as photographs.
   *
   * A missing FILE is not the same as a missing field: the file shows a
   * striped placeholder printing its own name, so a half-supplied set is
   * obvious rather than broken.
   */
  img?: string;
}

export interface QuizQuestion {
  id: QuestionId;
  prompt: string;
  helper?: string;
  options: QuizOption[];
  skipIf?: (answers: Partial<QuizAnswers>) => boolean;
}

/** Q2, Q4 and Q5 all share this branch condition. */
const isSourcer = (answers: Partial<QuizAnswers>): boolean =>
  answers.persona === 'SOURCER';

export const QUESTIONS: QuizQuestion[] = [
  {
    id: 'persona',
    prompt: "What best describes where you're at right now?",
    options: [
      { label: "I've got capital ready to invest in a BRR deal", value: 'INVESTOR_FUNDED', img: 'assets/quiz/q1-1.jpg' },
      { label: "I want to invest but the capital isn't there yet", value: 'INVESTOR_UNFUNDED', img: 'assets/quiz/q1-2.jpg' },
      { label: 'I find and package deals for other investors',    value: 'SOURCER', img: 'assets/quiz/q1-3.jpg' },
      { label: "I'm still learning how BRR works",                value: 'LEARNER', img: 'assets/quiz/q1-4.jpg' }
    ]
  },

  {
    id: 'capital',
    prompt: 'How much capital could you deploy in the next 90 days?',
    helper: "Deployable — not tied up in equity you can't release in time.",
    skipIf: isSourcer,
    options: [
      { label: '£50,000+',                     value: 'HIGH', img: 'assets/quiz/q2-1.jpg' },
      { label: '£30,000 – £49,999',            value: 'MID', img: 'assets/quiz/q2-2.jpg' },
      { label: '£10,000 – £29,999',            value: 'LOW', img: 'assets/quiz/q2-3.jpg' },
      { label: 'Under £10,000 / not sure yet', value: 'NONE', img: 'assets/quiz/q2-4.jpg' }
    ]
  },

  {
    id: 'deal',
    prompt: 'Have you got a deal in mind?',
    options: [
      { label: 'Yes — offer in or agreed',                  value: 'DEAL_LIVE', img: 'assets/quiz/q3-1.jpg' },
      { label: 'Yes — found one, not offered yet',          value: 'DEAL_SOFT', img: 'assets/quiz/q3-2.jpg' },
      { label: "No — I'd want deals brought to me",         value: 'DEAL_NONE_DIFY', img: 'assets/quiz/q3-3.jpg' },
      { label: 'No — and I want to learn how to find them', value: 'DEAL_NONE_DIWY', img: 'assets/quiz/q3-4.jpg' }
    ]
  },

  {
    id: 'income',
    prompt: "What's your declared annual income?",
    helper: "Lenders need this for the BTL refinance — it's what gets your capital back out.",
    skipIf: isSourcer,
    // NOTE: two options intentionally share INCOME_OK. Routing only reads the
    // value, so they are equivalent downstream — but a UI that restores state
    // from the value alone cannot tell them apart. Select by option index.
    options: [
      { label: '£25,000+',                            value: 'INCOME_OK' },
      { label: 'Under £25,000',                       value: 'INCOME_LOW' },
      { label: 'Self-employed, 2+ years of accounts', value: 'INCOME_OK' },
      { label: 'Self-employed, under 2 years',        value: 'INCOME_FLAG' }
    ]
  },

  {
    id: 'eligibility',
    prompt: 'Where are you with property and credit?',
    skipIf: isSourcer,
    options: [
      { label: 'I own a home or a BTL, no adverse credit',          value: 'ELIG_STRONG', img: 'assets/quiz/q5-1.jpg' },
      { label: 'I rent, no adverse credit',                        value: 'ELIG_OK', img: 'assets/quiz/q5-2.jpg' },
      { label: 'Some adverse credit (defaults, CCJs, missed payments)', value: 'ELIG_FLAG', img: 'assets/quiz/q5-3.jpg' },
      { label: 'Not sure',                                         value: 'ELIG_UNKNOWN', img: 'assets/quiz/q5-4.jpg' }
    ]
  },

  {
    id: 'timeline',
    prompt: 'When are you looking to move?',
    options: [
      { label: 'Ready now',        value: 'T_NOW', img: 'assets/quiz/q6-1.jpg' },
      { label: 'Next 1–3 months',  value: 'T_SOON', img: 'assets/quiz/q6-2.jpg' },
      { label: '3–6 months',       value: 'T_LATER', img: 'assets/quiz/q6-3.jpg' },
      { label: 'Just researching', value: 'T_COLD', img: 'assets/quiz/q6-4.jpg' }
    ]
  },

  {
    id: 'want',
    prompt: 'What would help you most right now?',
    options: [
      { label: 'Someone to structure and finance a deal I bring', value: 'WANT_EXEC', img: 'assets/quiz/q7-1.jpg' },
      { label: 'Deals brought to me, pre-assessed',               value: 'WANT_PIPELINE', img: 'assets/quiz/q7-2.jpg' },
      { label: 'A verdict on one specific deal',                  value: 'WANT_REVIEW', img: 'assets/quiz/q7-3.jpg' },
      { label: 'Learning to find and package deals',              value: 'WANT_SOURCING', img: 'assets/quiz/q7-4.jpg' }
    ]
  }
];

/**
 * The questions actually asked, given the answers so far. The existing UI can
 * map over this instead of reimplementing the branch.
 */
export function visibleQuestions(
  answers: Partial<QuizAnswers>
): QuizQuestion[] {
  return QUESTIONS.filter((q) => !q.skipIf || !q.skipIf(answers));
}
