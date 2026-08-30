"use strict";
(() => {
  // lib/quiz/questions.ts
  var isSourcer = (answers) => answers.persona === "SOURCER";
  var QUESTIONS = [
    {
      id: "persona",
      prompt: "What best describes where you're at right now?",
      options: [
        { label: "I've got capital ready to invest in a BRR deal", value: "INVESTOR_FUNDED", img: "assets/quiz/q1-1.jpg" },
        { label: "I want to invest but the capital isn't there yet", value: "INVESTOR_UNFUNDED", img: "assets/quiz/q1-2.jpg" },
        { label: "I find and package deals for other investors", value: "SOURCER", img: "assets/quiz/q1-3.jpg" },
        { label: "I'm still learning how BRR works", value: "LEARNER", img: "assets/quiz/q1-4.jpg" }
      ]
    },
    {
      id: "capital",
      prompt: "How much capital could you deploy in the next 90 days?",
      helper: "Deployable \u2014 not tied up in equity you can't release in time.",
      skipIf: isSourcer,
      options: [
        { label: "\xA350,000+", value: "HIGH", img: "assets/quiz/q2-1.jpg" },
        { label: "\xA330,000 \u2013 \xA349,999", value: "MID", img: "assets/quiz/q2-2.jpg" },
        { label: "\xA310,000 \u2013 \xA329,999", value: "LOW", img: "assets/quiz/q2-3.jpg" },
        { label: "Under \xA310,000 / not sure yet", value: "NONE", img: "assets/quiz/q2-4.jpg" }
      ]
    },
    {
      id: "deal",
      prompt: "Have you got a deal in mind?",
      options: [
        { label: "Yes \u2014 offer in or agreed", value: "DEAL_LIVE", img: "assets/quiz/q3-1.jpg" },
        { label: "Yes \u2014 found one, not offered yet", value: "DEAL_SOFT", img: "assets/quiz/q3-2.jpg" },
        { label: "No \u2014 I'd want deals brought to me", value: "DEAL_NONE_DIFY", img: "assets/quiz/q3-3.jpg" },
        { label: "No \u2014 and I want to learn how to find them", value: "DEAL_NONE_DIWY", img: "assets/quiz/q3-4.jpg" }
      ]
    },
    {
      id: "income",
      prompt: "What's your declared annual income?",
      helper: "Lenders need this for the BTL refinance \u2014 it's what gets your capital back out.",
      skipIf: isSourcer,
      // NOTE: two options intentionally share INCOME_OK. Routing only reads the
      // value, so they are equivalent downstream — but a UI that restores state
      // from the value alone cannot tell them apart. Select by option index.
      options: [
        { label: "\xA325,000+", value: "INCOME_OK" },
        { label: "Under \xA325,000", value: "INCOME_LOW" },
        { label: "Self-employed, 2+ years of accounts", value: "INCOME_OK" },
        { label: "Self-employed, under 2 years", value: "INCOME_FLAG" }
      ]
    },
    {
      id: "eligibility",
      prompt: "Where are you with property and credit?",
      skipIf: isSourcer,
      options: [
        { label: "I own a home or a BTL, no adverse credit", value: "ELIG_STRONG", img: "assets/quiz/q5-1.jpg" },
        { label: "I rent, no adverse credit", value: "ELIG_OK", img: "assets/quiz/q5-2.jpg" },
        { label: "Some adverse credit (defaults, CCJs, missed payments)", value: "ELIG_FLAG", img: "assets/quiz/q5-3.jpg" },
        { label: "Not sure", value: "ELIG_UNKNOWN", img: "assets/quiz/q5-4.jpg" }
      ]
    },
    {
      id: "timeline",
      prompt: "When are you looking to move?",
      options: [
        { label: "Ready now", value: "T_NOW", img: "assets/quiz/q6-1.jpg" },
        { label: "Next 1\u20133 months", value: "T_SOON", img: "assets/quiz/q6-2.jpg" },
        { label: "3\u20136 months", value: "T_LATER", img: "assets/quiz/q6-3.jpg" },
        { label: "Just researching", value: "T_COLD", img: "assets/quiz/q6-4.jpg" }
      ]
    },
    {
      id: "want",
      prompt: "What would help you most right now?",
      options: [
        { label: "Someone to structure and finance a deal I bring", value: "WANT_EXEC", img: "assets/quiz/q7-1.jpg" },
        { label: "Deals brought to me, pre-assessed", value: "WANT_PIPELINE", img: "assets/quiz/q7-2.jpg" },
        { label: "A verdict on one specific deal", value: "WANT_REVIEW", img: "assets/quiz/q7-3.jpg" },
        { label: "Learning to find and package deals", value: "WANT_SOURCING", img: "assets/quiz/q7-4.jpg" }
      ]
    }
  ];
  function visibleQuestions(answers) {
    return QUESTIONS.filter((q) => !q.skipIf || !q.skipIf(answers));
  }

  // lib/quiz/routing.ts
  var CAPITAL_BANDS = {
    /** HIGH — £50,000+ */
    HIGH: 5e4,
    /** MID — £30,000 to £49,999 */
    MID: 3e4,
    /** LOW — £10,000 to £29,999. Below this is NONE. */
    LOW: 1e4
  };
  var oneOf = (value, allowed) => value !== void 0 && allowed.includes(value);
  var ELIG_CLEAN = ["ELIG_STRONG", "ELIG_OK"];
  var ELIG_DOUBT = ["ELIG_FLAG", "ELIG_UNKNOWN"];
  var DEAL_FOUND = ["DEAL_LIVE", "DEAL_SOFT"];
  var DEAL_NONE = ["DEAL_NONE_DIFY", "DEAL_NONE_DIWY"];
  var CAPITAL_THIN = ["LOW", "NONE"];
  var INCOME_THIN = ["INCOME_LOW", "INCOME_FLAG"];
  var RULES = [
    // Sourcers are a different business entirely; decided before anything else.
    { id: "R1", outcome: "D", test: (a) => a.persona === "SOURCER" },
    // Not looking to move — nothing downstream applies yet.
    { id: "R2", outcome: "F", test: (a) => a.timeline === "T_COLD" },
    // Income too low to refinance, and not enough capital to offset it.
    // capital ≠ HIGH, i.e. under £50,000 (CAPITAL_BANDS.HIGH).
    { id: "R3", outcome: "F", test: (a) => a.income === "INCOME_LOW" && a.capital !== "HIGH" },
    // Funded, financeable, and already on a deal.
    // capital HIGH — £50,000+ (CAPITAL_BANDS.HIGH).
    {
      id: "R4",
      outcome: "A",
      test: (a) => a.capital === "HIGH" && a.income === "INCOME_OK" && oneOf(a.eligibility, ELIG_CLEAN) && oneOf(a.deal, DEAL_FOUND)
    },
    // Funded and financeable but wants deals brought to them.
    // capital HIGH — £50,000+ (CAPITAL_BANDS.HIGH).
    {
      id: "R5",
      outcome: "B",
      test: (a) => a.capital === "HIGH" && a.income === "INCOME_OK" && oneOf(a.eligibility, ELIG_CLEAN) && a.deal === "DEAL_NONE_DIFY"
    },
    // Funded, but credit needs a conversation before anything else.
    // Deliberately ahead of the deal-based rules: capital HIGH — £50,000+
    // (CAPITAL_BANDS.HIGH) with adverse or unknown credit outranks having a deal.
    {
      id: "R6",
      outcome: "C",
      test: (a) => a.capital === "HIGH" && oneOf(a.eligibility, ELIG_DOUBT)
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
      id: "R6b",
      outcome: "C",
      test: (a) => a.capital === "HIGH" && oneOf(a.income, INCOME_THIN)
    },
    // Funded but wants to learn sourcing — still worth a pipeline conversation.
    // capital HIGH — £50,000+ (CAPITAL_BANDS.HIGH).
    { id: "R7", outcome: "B", test: (a) => a.capital === "HIGH" && a.deal === "DEAL_NONE_DIWY" },
    // Mid capital with a deal in hand — worth reviewing the specific deal.
    // capital MID — £30,000 to £49,999 (CAPITAL_BANDS.MID).
    { id: "R8", outcome: "C", test: (a) => a.capital === "MID" && oneOf(a.deal, DEAL_FOUND) },
    // Mid capital, no deal — pipeline.
    // capital MID — £30,000 to £49,999 (CAPITAL_BANDS.MID).
    { id: "R9", outcome: "B", test: (a) => a.capital === "MID" && oneOf(a.deal, DEAL_NONE) },
    // Anyone asking for a verdict on one deal gets the deal review, whatever
    // their capital band.
    { id: "R10", outcome: "C", test: (a) => a.want === "WANT_REVIEW" },
    // Thin capital and wants to learn sourcing.
    // capital LOW — £10,000 to £29,999 (CAPITAL_BANDS.LOW) — or NONE, under that.
    {
      id: "R11",
      outcome: "E",
      test: (a) => oneOf(a.capital, CAPITAL_THIN) && a.want === "WANT_SOURCING"
    },
    // Thin capital, anything else.
    // capital LOW — £10,000 to £29,999 (CAPITAL_BANDS.LOW) — or NONE, under that.
    { id: "R12", outcome: "E", test: (a) => oneOf(a.capital, CAPITAL_THIN) },
    // Fallback. Reaching here is expected, not an error.
    { id: "R13", outcome: "F", test: () => true }
  ];
  function resolveOutcome(answers) {
    const rule = RULES.find((r) => r.test(answers)) ?? RULES[RULES.length - 1];
    return {
      outcome: rule.outcome,
      ruleFired: rule.id,
      creditVariant: rule.id === "R6",
      qualified: rule.outcome === "A" || rule.outcome === "B",
      sourcingWaitlistOptin: rule.outcome === "E"
    };
  }

  // lib/quiz/index.ts
  if (typeof window !== "undefined") {
    window.NPF_QUIZ_CONFIG = {
      QUESTIONS,
      visibleQuestions,
      resolveOutcome,
      RULES,
      CAPITAL_BANDS
    };
  }
})();
