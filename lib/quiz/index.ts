import { QUESTIONS, visibleQuestions } from './questions';
import { resolveOutcome, RULES, CAPITAL_BANDS } from './routing';

if (typeof window !== 'undefined') {
  (window as any).NPF_QUIZ_CONFIG = {
    QUESTIONS,
    visibleQuestions,
    resolveOutcome,
    RULES,
    CAPITAL_BANDS
  };
}

export { QUESTIONS, visibleQuestions, resolveOutcome, RULES, CAPITAL_BANDS };
