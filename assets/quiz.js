/* ============================================================
   Sebastian Newby — Investor qualification quiz
   Eight questions, text-row answers, an Investment Readiness Score.
   Copy and options transcribed from the approved design (For Review.png).

   SCORING — see readiness() at the bottom.
   Each option carries `pts` (1–4) and each question a `weight`. Readiness is
   the weighted score as a percentage of the maximum. Questions weighted 0
   are profiling only and do not move the score. These weights are a sensible
   starting model, NOT client-supplied — tune them freely.

   SUBMISSION — see submitQuiz(). Currently a no-op that logs the payload.
   Wire it to email / CRM / Typeform when the destination is decided.
   ============================================================ */
(function () {
  'use strict';

  var mount = document.getElementById('quizApp');
  if (!mount) return;

  var QUIZ = [
    {
      id: 'goal',
      weight: 0,
      question: 'What is your primary investment goal?',
      help: 'You can change your answers later',
      options: [
        { label: 'Passive rental income', pts: 0 },
        { label: 'Long-term capital growth', pts: 0 },
        { label: 'Portfolio diversification', pts: 0 },
        { label: 'Financial independence', pts: 0 }
      ]
    },
    {
      id: 'capital',
      weight: 3,
      question: 'How much capital are you planning to invest?',
      help: 'This helps us recommend the most suitable finance strategy.',
      options: [
        { label: 'Under £50,000', pts: 1 },
        { label: '£50,000-£150,000', pts: 2 },
        { label: '£150,000-£500,000', pts: 3 },
        { label: '£500,000+', pts: 4 }
      ]
    },
    {
      id: 'experience',
      weight: 2,
      question: 'Have you completed a property investment before?',
      help: 'Your experience level influences the strategy we recommend.',
      options: [
        { label: 'This will be my first', pts: 1 },
        { label: '1-3 completed projects', pts: 2 },
        { label: '4-10 projects', pts: 3 },
        { label: '10+ projects', pts: 4 }
      ]
    },
    {
      id: 'model',
      weight: 1,
      question: 'What type of opportunity interests you most?',
      help: "Select the investment model you're most interested in.",
      options: [
        { label: 'BRR (Buy, Refurbish, Refinance)', pts: 4 },
        { label: 'Buy-to-Let', pts: 3 },
        { label: 'HMO Conversion', pts: 3 },
        { label: 'Commercial Property', pts: 2 }
      ]
    },
    {
      id: 'timeline',
      weight: 2,
      question: 'How quickly are you looking to invest?',
      help: 'This helps us understand your timeline.',
      options: [
        { label: 'Immediately', pts: 4 },
        { label: 'Within 3 months', pts: 3 },
        { label: 'Within 6 months', pts: 2 },
        { label: 'Just researching', pts: 1 }
      ]
    },
    {
      id: 'challenge',
      weight: 1,
      question: 'What is your biggest challenge right now?',
      help: "We'll tailor recommendations around your biggest obstacle.",
      options: [
        { label: 'Finding good deals', pts: 2 },
        { label: 'Getting finance approved', pts: 3 },
        // NOTE: this option's label is blank in the approved design; wording
        // inferred from its (now removed) image. Confirm the intended copy.
        { label: 'Understanding the numbers', pts: 2 },
        { label: 'Scaling my portfolio', pts: 4 }
      ]
    },
    {
      id: 'situation',
      weight: 3,
      question: 'Which best describes your current situation?',
      help: 'This helps determine the best next step.',
      options: [
        { label: 'I have capital but no deal', pts: 3 },
        { label: 'I have a deal but need finance', pts: 3 },
        { label: 'I have both capital and a deal', pts: 4 },
        { label: "I'm exploring my options", pts: 1 }
      ]
    },
    {
      id: 'outcome',
      weight: 0,
      question: 'What outcome are you hoping to achieve?',
      help: 'Almost finished. Your answers will be used to generate your investor profile.',
      options: [
        { label: 'Build long-term wealth', pts: 0 },
        { label: 'Generate passive income', pts: 0 },
        { label: 'Replace my salary', pts: 0 },
        { label: 'Grow a large property portfolio', pts: 0 }
      ]
    }
  ];

  var TOTAL   = QUIZ.length;
  var answers = new Array(TOTAL).fill(null);
  var step    = 0;

  /* Choosing an answer advances on its own. The short pause lets the selected
     state (yellow border, filled tick) register before the card changes, so it
     doesn't feel like the click was swallowed. */
  var ADVANCE_DELAY = 320;
  var pending = null;

  function cancelPending() {
    if (pending) { clearTimeout(pending); pending = null; }
  }

  /* How the last selection was made. Arrow keys only move focus between the
     options, so advancing on those would skip the question before the person
     had read the rest. Everything else — mouse, trackpad, touch, pen, or
     Space/Enter to confirm — should advance.

     This deliberately does NOT sniff event.detail: touch and some trackpad
     clicks report detail === 0, which would silently never advance. */
  var lastInteraction = 'pointer';

  document.addEventListener('pointerdown', function () {
    lastInteraction = 'pointer';
  }, true);
  document.addEventListener('touchstart', function () {
    lastInteraction = 'pointer';
  }, true);
  document.addEventListener('keydown', function (e) {
    if (e.key && e.key.indexOf('Arrow') === 0) lastInteraction = 'arrow';
    else if (e.key === ' ' || e.key === 'Spacebar' || e.key === 'Enter') lastInteraction = 'confirm';
  }, true);

  /* ---------- helpers ---------- */

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  var TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.6" ' +
             'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
             '<path d="M4 12.5l5.2 5.2L20 7"/></svg>';

  var ARROW = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" ' +
              'stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
              '<path d="M5 12h13M13 6l6 6-6 6"/></svg>';

  /* Weighted readiness score as a percentage. */
  function readiness() {
    var got = 0, max = 0;
    QUIZ.forEach(function (q, i) {
      if (!q.weight) return;
      max += 4 * q.weight;
      var pick = answers[i];
      if (pick !== null) got += q.options[pick].pts * q.weight;
    });
    return max ? Math.round((got / max) * 100) : 0;
  }

  /* Answers keyed by question id, for submission and for the result copy. */
  function payload() {
    var out = { readiness: readiness(), answers: {} };
    QUIZ.forEach(function (q, i) {
      var pick = answers[i];
      out.answers[q.id] = pick === null ? null : q.options[pick].label;
    });
    return out;
  }

  /* ---------- submission stub ----------
     Replace the body of this function once the destination is decided.
     It already receives the complete, validated payload. */
  function submitQuiz(data) {
    /* eslint-disable no-console */
    console.log('[quiz] completed — wire submitQuiz() to a destination:', data);

    // Kept client-side for now so the result page (next build step) can read it.
    try {
      sessionStorage.setItem('npf_quiz', JSON.stringify(data));
    } catch (e) { /* private browsing — non-fatal */ }

    // Example of what to add later:
    // return fetch('/api/quiz', {
    //   method: 'POST',
    //   headers: {'Content-Type': 'application/json'},
    //   body: JSON.stringify(data)
    // });
  }

  /* ---------- rendering ---------- */

  function renderQuestion() {
    var q   = QUIZ[step];
    var pct = Math.round(((step + 1) / TOTAL) * 100);
    var picked = answers[step];

    var opts = q.options.map(function (o, i) {
      var id = 'q' + step + 'o' + i;
      return '' +
      '<div class="opt">' +
        '<input type="radio" name="q' + step + '" id="' + id + '" value="' + i + '"' +
          (picked === i ? ' checked' : '') + '>' +
        '<label class="opt__box" for="' + id + '">' +
          '<span class="opt__tick">' + TICK + '</span>' +
          '<span class="opt__label">' + esc(o.label) + '</span>' +
        '</label>' +
      '</div>';
    }).join('');

    var isLast = step === TOTAL - 1;

    mount.innerHTML = '' +
      '<div class="quiz-progress">' +
        '<div class="quiz-meta">' +
          '<span class="quiz-meta__step">Question ' + (step + 1) + ' of ' + TOTAL + '</span>' +
          '<span class="quiz-meta__pct">' + pct + '% complete</span>' +
        '</div>' +
        '<div class="quiz-track"><div class="quiz-track__fill" id="quizFill"></div></div>' +
      '</div>' +
      '<h2 class="quiz-question">' + esc(q.question) + '</h2>' +
      '<fieldset class="quiz-options">' +
        '<legend class="sr-only">' + esc(q.question) + '</legend>' +
        opts +
      '</fieldset>' +
      '<div class="quiz-foot">' +
        '<p class="quiz-foot__help">' + esc(q.help) + '</p>' +
        '<div class="quiz-foot__actions">' +
          (step > 0 ? '<button type="button" class="quiz-back" id="quizBack">Back</button>' : '') +
          '<button type="button" class="btn btn--yellow" id="quizNext"' +
            (picked === null ? ' disabled' : '') + '>' +
            (isLast ? 'See my result' : 'Next question') + ARROW +
          '</button>' +
        '</div>' +
      '</div>';


    // Animate the bar from its previous width to this one.
    requestAnimationFrame(function () {
      var fill = document.getElementById('quizFill');
      if (fill) fill.style.width = pct + '%';
    });

    wireQuestion();
  }

  /* Advance to the next question, or to the result after the last one. */
  function advance() {
    cancelPending();
    if (answers[step] === null) return;
    if (step === TOTAL - 1) {
      var data = payload();
      submitQuiz(data);          // persists to sessionStorage for result.html
      window.location.href = 'result.html';
    } else {
      step++;
      renderQuestion();
      focusCard();
    }
  }

  function wireQuestion() {
    var next = document.getElementById('quizNext');
    var back = document.getElementById('quizBack');

    Array.prototype.forEach.call(
      mount.querySelectorAll('input[type=radio]'),
      function (input) {
        var box = input.nextElementSibling;      // the .opt__box label

        function select() {
          answers[step] = Number(input.value);
          input.checked = true;
          if (next) next.disabled = false;
        }

        function selectAndMaybeAdvance() {
          select();
          if (lastInteraction === 'arrow') return;   // browsing, not choosing
          cancelPending();
          pending = setTimeout(advance, ADVANCE_DELAY);
        }

        // Both are wired so it works however the option was activated. A mouse
        // click fires the label's click and the input's change; cancelPending()
        // collapses those into a single advance.
        input.addEventListener('change', selectAndMaybeAdvance);
        if (box) box.addEventListener('click', selectAndMaybeAdvance);
      }
    );

    if (next) next.addEventListener('click', advance);

    if (back) {
      back.addEventListener('click', function () {
        cancelPending();
        if (step === 0) return;
        step--;
        renderQuestion();
        focusCard();
      });
    }
  }

  function focusCard() {
    var h = mount.querySelector('.quiz-question');
    if (h) { h.setAttribute('tabindex', '-1'); h.focus({ preventScroll: true }); }
    var card = document.getElementById('quizCard');
    if (card) {
      var top = card.getBoundingClientRect().top + window.scrollY - 30;
      window.scrollTo({ top: top, behavior: 'smooth' });
    }
  }

  function renderResult(data) {
    cancelPending();
    var pct = data.readiness;
    var R = 84, C = 2 * Math.PI * R;

    var band = pct >= 75
      ? { h: "You're ready to build your property strategy.",
          c: 'Your capital, experience and timeline line up. The next step is a strategy call to look at your actual deal.' }
      : pct >= 45
      ? { h: "You're close — a few gaps to close first.",
          c: 'There are one or two things to firm up before committing capital. The training covers most of it, and the team can fill in the rest.' }
      : { h: "Start with the fundamentals.",
          c: "You're early in the journey, which is the right time to get the finance side straight. Start with the free training." };

    mount.innerHTML = '' +
      '<div class="quiz-result">' +
        '<div class="quiz-result__dial">' +
          '<svg viewBox="0 0 200 200" aria-hidden="true">' +
            '<circle class="quiz-result__track" cx="100" cy="100" r="' + R + '"/>' +
            '<circle class="quiz-result__arc" id="quizArc" cx="100" cy="100" r="' + R + '" ' +
                    'stroke-dasharray="' + C.toFixed(1) + '" ' +
                    'stroke-dashoffset="' + C.toFixed(1) + '"/>' +
          '</svg>' +
          '<div class="quiz-result__num"><b>' + pct + '%</b><span>Readiness</span></div>' +
        '</div>' +
        '<h2 class="h3">' + esc(band.h) + '</h2>' +
        '<p class="quiz-result__copy">' + esc(band.c) + '</p>' +
        '<div class="quiz-result__actions">' +
          '<a class="btn btn--yellow btn--lg" href="index.html#watch">Watch the free training</a>' +
          '<button type="button" class="btn btn--navy" id="quizRestart">Change my answers</button>' +
        '</div>' +
        '<p class="quiz-result__note">' +
          'Result page, booking and waitlist screens are the next build step — ' +
          'your answers are saved for them.' +
        '</p>' +
      '</div>';

    requestAnimationFrame(function () {
      var arc = document.getElementById('quizArc');
      if (arc) arc.style.strokeDashoffset = (C * (1 - pct / 100)).toFixed(1);
    });

    var restart = document.getElementById('quizRestart');
    if (restart) {
      restart.addEventListener('click', function () {
        cancelPending();
        step = 0;
        renderQuestion();
        focusCard();
      });
    }

    focusCard();
  }

  renderQuestion();
})();
