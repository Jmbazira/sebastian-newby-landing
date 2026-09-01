/* ============================================================
   Sebastian Newby — investor qualification quiz

   Questions and routing come from the typed source of truth in lib/quiz/,
   compiled by `npm run build` into assets/quiz-config.js.

   Flow
     qualified (A/B)  -> booking.html   (no score shown)
     everything else  -> result.html    (score + inline nurture capture)
   ============================================================ */
(function () {
  'use strict';

  var mount = document.getElementById('quizApp');
  if (!mount) return;

  /* The compiled config (assets/quiz-config.js, built from lib/quiz by esbuild)
     must load before this file. A missing or half-loaded config is a deploy
     fault, not a runtime condition to paper over: a silent fallback would route
     every lead as non-qualified while looking like it worked. So bail visibly. */
  var config = window.NPF_QUIZ_CONFIG;
  if (!config || !Array.isArray(config.QUESTIONS) || !config.QUESTIONS.length ||
      typeof config.resolveOutcome !== 'function' ||
      typeof config.visibleQuestions !== 'function') {
    mount.innerHTML =
      '<h2 class="quiz-question">This assessment couldn’t load</h2>' +
      '<p class="quiz-foot__help">Please refresh the page. If it keeps happening, ' +
      '<a href="index.html#watch" style="text-decoration:underline">watch the free training</a> ' +
      'and we’ll pick this up another way.</p>';
    if (window.console) {
      console.error('[NPF] assets/quiz-config.js did not load — run `npm run build`.');
    }
    return;
  }

  var QUESTIONS = config.QUESTIONS;
  var visibleQuestions = config.visibleQuestions;
  var resolveOutcome = config.resolveOutcome;

  /* ---------- state ---------- */

  var answers = {};   // { persona: 'SOURCER', ... }  values, for routing
  var picked  = {};   // { persona: 2, ... }          option index, for the UI
  var step    = 0;    // index into the currently visible question list

  /* Choosing an answer advances on its own. The pause lets the selected state
     register so it doesn't feel like the tap was swallowed. */
  var ADVANCE_DELAY = 320;
  var pending = null;

  function cancelPending() {
    if (pending) { clearTimeout(pending); pending = null; }
  }

  /* How the last selection was made. Arrow keys only move between options, so
     advancing on those would skip the question before the rest had been read.
     Everything else — mouse, trackpad, touch, pen, Space/Enter — advances. */
  var lastInteraction = 'pointer';

  document.addEventListener('pointerdown', function () { lastInteraction = 'pointer'; }, true);
  document.addEventListener('touchstart',  function () { lastInteraction = 'pointer'; }, true);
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

  function visible() {
    return visibleQuestions(answers);
  }

  function pruneHidden() {
    var live = {};
    visible().forEach(function (q) { live[q.id] = true; });
    Object.keys(answers).forEach(function (id) {
      if (!live[id]) { delete answers[id]; delete picked[id]; }
    });
  }

  /* ---------- readiness score ---------- */
  var SCORE = {
    capital:     { HIGH: 4, MID: 3, LOW: 2, NONE: 1 },
    income:      { INCOME_OK: 4, INCOME_FLAG: 2, INCOME_LOW: 1 },
    eligibility: { ELIG_STRONG: 4, ELIG_OK: 3, ELIG_UNKNOWN: 2, ELIG_FLAG: 1 },
    deal:        { DEAL_LIVE: 4, DEAL_SOFT: 3, DEAL_NONE_DIFY: 2, DEAL_NONE_DIWY: 1 },
    timeline:    { T_NOW: 4, T_SOON: 3, T_LATER: 2, T_COLD: 1 }
  };
  var SCORE_WEIGHT = { capital: 3, income: 2, eligibility: 2, deal: 1, timeline: 2 };

  function readiness() {
    var got = 0, max = 0;
    Object.keys(SCORE_WEIGHT).forEach(function (id) {
      var value = answers[id];
      if (value === undefined) return;
      var w = SCORE_WEIGHT[id];
      max += 4 * w;
      got += (SCORE[id][value] || 0) * w;
    });
    return max ? Math.round((got / max) * 100) : 0;
  }

  /* ---------- render ---------- */

  function renderQuestion() {
    var list  = visible();
    var total = list.length;
    if (step > total - 1) step = total - 1;

    var q   = list[step];
    var sel = picked[q.id];
    var pct = Math.round(((step + 1) / total) * 100);

    /* A question renders as image cards when its options carry images, and
       as the plain text rows otherwise. Q4 (income) is text-only by design,
       so both paths have to stay working. */
    var hasCards = q.options.some(function (o) { return !!o.img; });

    var opts = q.options.map(function (o, i) {
      var id = 'q-' + q.id + '-' + i;
      /* alt is empty on purpose: the label beneath already names the option,
         so describing the photo would only repeat it to a screen reader. */
      /* On card options the tick sits inside the media wrapper, bottom-right
         of the photo as in the design. Positioning it against the whole card
         instead puts it halfway down, because a percentage offset resolves
         against the card's height, not the image's. */
      var media = o.img
        ? '<span class="opt__media">' +
            '<img src="' + esc(o.img) + '" data-ph="' + esc(o.img) + '" alt="" loading="lazy">' +
            '<span class="opt__tick">' + TICK + '</span>' +
          '</span>'
        : '';
      return '' +
        '<div class="opt' + (o.img ? ' opt--card' : '') + '">' +
          '<input type="radio" name="q-' + q.id + '" id="' + id + '" value="' + i + '"' +
            (sel === i ? ' checked' : '') + '>' +
          '<label class="opt__box" for="' + id + '">' +
            media +
            (o.img ? '' : '<span class="opt__tick">' + TICK + '</span>') +
            '<span class="opt__label">' + esc(o.label) + '</span>' +
          '</label>' +
        '</div>';
    }).join('');

    mount.innerHTML = '' +
      '<div class="quiz-progress">' +
        '<div class="quiz-meta">' +
          '<span class="quiz-meta__step">Question ' + (step + 1) + ' of ' + total + '</span>' +
          '<span class="quiz-meta__pct">' + pct + '% complete</span>' +
        '</div>' +
        '<div class="quiz-track"><div class="quiz-track__fill" id="quizFill"></div></div>' +
      '</div>' +
      '<h2 class="quiz-question">' + esc(q.prompt) + '</h2>' +
      '<fieldset class="quiz-options' + (hasCards ? ' quiz-options--cards' : '') + '">' +
        '<legend class="sr-only">' + esc(q.prompt) + '</legend>' +
        opts +
      '</fieldset>' +
      '<div class="quiz-foot">' +
        '<p class="quiz-foot__help">' + esc(q.helper || 'Choose the closest match — you can go back.') + '</p>' +
        '<div class="quiz-foot__actions">' +
          (step > 0 ? '<button type="button" class="quiz-back" id="quizBack">Back</button>' : '') +
        '</div>' +
      '</div>';

    requestAnimationFrame(function () {
      var fill = document.getElementById('quizFill');
      if (fill) fill.style.width = pct + '%';
    });

    wireQuestion(q);
  }

  function wireQuestion(q) {
    var fieldset = mount.querySelector('.quiz-options');

    Array.prototype.forEach.call(
      mount.querySelectorAll('input[type=radio]'),
      function (input) {
        var box = input.nextElementSibling;

        function select() {
          var i = Number(input.value);
          picked[q.id]  = i;
          answers[q.id] = q.options[i].value;
          input.checked = true;
          pruneHidden();
        }

        function selectAndMaybeAdvance() {
          select();
          if (lastInteraction === 'arrow') return;
          cancelPending();
          pending = setTimeout(advance, ADVANCE_DELAY);
        }

        input.addEventListener('change', selectAndMaybeAdvance);
        input.addEventListener('click', selectAndMaybeAdvance);
        if (box) box.addEventListener('click', selectAndMaybeAdvance);
      }
    );

    if (fieldset) {
      /* Keyboard confirmation. There is no Next button, so this is the ONLY way
         a keyboard user can move on — arrow keys deliberately only browse.

         Space matters as much as Enter: it is the conventional key for
         activating a radio, so it is what a keyboard user tries first. It
         cannot be left to the input's own events, because pressing Space on an
         already-selected radio fires no change event, and the click it does
         fire lands on the <input> while lastInteraction is still 'arrow'. */
      fieldset.addEventListener('keydown', function (e) {
        var isConfirm = e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar';
        if (!isConfirm) return;

        var input = fieldset.querySelector('input[type=radio]:focus') ||
                    fieldset.querySelector('input[type=radio]:checked');
        if (!input) return;

        e.preventDefault();          // stop Space also scrolling the page
        lastInteraction = 'confirm';

        var i = Number(input.value);
        picked[q.id]  = i;
        answers[q.id] = q.options[i].value;
        input.checked = true;
        pruneHidden();

        cancelPending();
        pending = setTimeout(advance, ADVANCE_DELAY);
      });
    }

    var back = document.getElementById('quizBack');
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

  function advance() {
    cancelPending();
    var list = visible();
    if (answers[list[step].id] === undefined) return;

    if (step >= list.length - 1) { finish(); return; }
    step++;
    renderQuestion();
    focusCard();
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

  /* ---------- completion ---------- */

  function finish() {
    pruneHidden();

    var routed = resolveOutcome(answers);
    var data = {
      answers: Object.assign({}, answers),
      outcome: routed.outcome,
      ruleFired: routed.ruleFired,
      qualified: routed.qualified,
      creditVariant: routed.creditVariant,
      sourcingWaitlistOptin: routed.sourcingWaitlistOptin,
      readiness: readiness()
    };

    try { sessionStorage.setItem('npf_quiz', JSON.stringify(data)); } catch (e) {}

    if (window.NPF && window.NPF.sendLead) window.NPF.sendLead('quiz', data);

    window.location.href = data.qualified ? bookingUrl(data) : 'result.html';
  }

  function bookingUrl(data) {
    var params = ['outcome=' + encodeURIComponent(data.outcome)];
    var lead = null;
    try { lead = JSON.parse(sessionStorage.getItem('npf_lead') || 'null'); } catch (e) {}
    if (lead && lead.name)  params.push('name='  + encodeURIComponent(lead.name));
    if (lead && lead.email) params.push('email=' + encodeURIComponent(lead.email));
    return 'booking.html?' + params.join('&');
  }

  /* ---------- go ---------- */

  renderQuestion();
})();
