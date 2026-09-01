/* ============================================================
   Sebastian Newby — funnel pages
   result.html · booking.html · waitlist.html · thank-you.html

   Each block no-ops unless its page's markup is present, so one file serves
   all four. The quiz decides routing (see assets/quiz.js + lib/quiz/); this
   file only renders what the quiz decided and captures leads.

   FLOW
     quiz -> booking.html    when routing says qualified (A/B)
     quiz -> result.html     otherwise; score + inline nurture capture
     booking -> thank-you.html

   SUBMISSION: everything funnels through NPF.sendLead(). That is the single
   place to wire a CRM or email platform.
   ============================================================ */
(function () {
  'use strict';

  window.NPF = window.NPF || {};

  /* ---------------- storage ---------------- */

  function read(key) {
    try { return JSON.parse(sessionStorage.getItem(key) || 'null'); }
    catch (e) { return null; }
  }
  function write(key, val) {
    try { sessionStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  /* ---------------- the one submission hook ----------------
     Every capture in the funnel calls this — quiz completion, the inline
     nurture form, and the booking confirmation. Nothing is filtered by
     outcome: segmentation happens downstream on the tags, so a complete
     payload is sent every time.

     Wire a real destination by replacing the body. It must return a promise. */
  function sendLead(kind, data) {
    var payload = { kind: kind };
    Object.keys(data || {}).forEach(function (k) { payload[k] = data[k]; });

    /* Attribution rides along so the serverless function can derive
       persona_type — it is a traffic-source field, not a quiz answer. */
    payload.utm = read('npf_utm') || {};

    /* Resolves even on failure. Delivery is our problem to fix, not a reason to
       trap someone on a form or block them from booking. Failures are logged
       and surfaced in the response for debugging. */
    return fetch('/api/lead', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    }).then(function (r) {
      if (!r.ok) {
        return r.json().catch(function () { return {}; }).then(function (info) {
          /* eslint-disable-next-line no-console */
          console.error('[NPF] lead not delivered (' + r.status + ')', info);
        });
      }
    }).catch(function (err) {
      /* eslint-disable-next-line no-console */
      console.error('[NPF] lead request failed', err && err.message);
    });
  }
  window.NPF.sendLead = sendLead;

  /* ---------------- form helpers ---------------- */

  function check(wrapId, ok) {
    var el = document.getElementById(wrapId);
    if (el) el.classList.toggle('field--err', !ok);
    return ok;
  }
  function isEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }
  /* Deliberately loose: enough digits to be a real number, without rejecting
     valid international formats. SMS deliverability is GHL's problem, not a
     regex's. */
  function isPhone(v) { return v.replace(/[^\d]/g, '').length >= 10; }
  function val(id) {
    var el = document.getElementById(id);
    return el ? (el.value || '').trim() : '';
  }

  var TICK = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" ' +
             'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
             '<path d="M4 12.5l5.2 5.2L20 7"/></svg>';

  /* ============================================================
     RESULT — score on the left, inline capture on the right.
     Only non-qualifiers land here; the quiz sends A/B straight to booking.
     ============================================================ */
  (function result() {
    var form = document.getElementById('nurtureForm');
    if (!form) return;

    var quiz = read('npf_quiz');

    /* Qualifiers must never see a score. The quiz already routes them to
       booking, but this page is still reachable by Back from Calendly, a
       bookmark or a shared link — so it guards itself.

       replace() rather than href on purpose: it keeps result.html out of
       history, so Back from booking lands on the quiz instead of bouncing
       through a redirect loop. */
    if (quiz && quiz.qualified) {
      window.location.replace('booking.html?outcome=' + encodeURIComponent(quiz.outcome || ''));
      return;
    }

    var pct = quiz && typeof quiz.readiness === 'number' ? quiz.readiness : null;

    /* Opened directly, with no assessment behind it. */
    if (pct === null) {
      document.getElementById('scoreLabel').textContent = 'No assessment found';
      document.getElementById('scoreCopy').innerHTML =
        'Take the two-minute assessment and your score will appear here. ' +
        '<a href="quiz.html" style="text-decoration:underline">Start the assessment</a>.';
      return;
    }

    /* Copy varies by outcome. C is the capital-present, finance-question case —
       those people get a callback offer rather than a product waitlist. */
    var outcome = quiz.outcome;
    var band;
    if (outcome === 'C') {
      band = {
        label: quiz.creditVariant ? 'Worth A Conversation' : 'Nearly There',
        copy: quiz.creditVariant
          ? 'You have the capital. What decides this is whether a lender will refinance on your credit profile — which is a conversation, not a calculation.'
          : 'You have the capital and a deal worth looking at. The next step is a view on the specific numbers.',
        head: 'Let’s look at your situation properly',
        sub: 'Leave your details and Sebastian’s team will come back to you about your finance position — no obligation, no pitch.',
        cta: 'Request a callback'
      };
    } else if (outcome === 'D') {
      band = {
        label: 'Sourcing Route',
        copy: 'You package deals for other investors, which is a different conversation from investing your own capital.',
        head: 'Stay on the sourcing list',
        sub: 'We’ll let you know when Sebastian is taking packaged deals, and what he needs to see in one.',
        cta: 'Join the sourcing list'
      };
    } else if (outcome === 'E') {
      band = {
        label: 'Building Position',
        copy: 'The capital isn’t there yet, and that is the right time to get the finance side straight rather than late.',
        head: 'Get early access to the tools',
        sub: 'We’re building the toolkit, calculator and roadmap for exactly this stage. Join the waitlist for first access.',
        cta: 'Join the waitlist'
      };
    } else if (outcome === 'A' || outcome === 'B') {
      /* Unreachable while the guard above is in place — kept so that if the
         guard is ever bypassed, a qualifier is not insulted by the fallback. */
      band = {
        label: 'You Qualify',
        copy: 'Your capital, finance position and timeline line up. The next step is a strategy call.',
        head: 'Book your strategy call',
        sub: 'You qualify for a direct session with Sebastian’s team.',
        cta: 'Go to booking'
      };
    } else {
      band = {
        label: 'Early Stage',
        copy: 'You’re early in the journey. Worth learning how the finance actually works before committing any capital.',
        head: 'Get your custom strategy report',
        sub: 'We’ll send the breakdown of your result, plus the steps that close the gap between here and a financeable deal.',
        cta: 'Get my custom strategy report'
      };
    }

    document.getElementById('scorePct').textContent = pct + '%';
    document.getElementById('scoreLabel').textContent = band.label;
    document.getElementById('scoreCopy').textContent = band.copy;
    document.getElementById('captureHead').textContent = band.head;
    document.getElementById('captureSub').textContent = band.sub;
    var btn = document.getElementById('nurtureBtn');
    if (btn) btn.textContent = band.cta;

    /* Animate the dial to the score. */
    var C = 2 * Math.PI * 84;
    var arc = document.getElementById('dialArc');
    if (arc) {
      arc.setAttribute('stroke-dasharray', C.toFixed(1));
      arc.setAttribute('stroke-dashoffset', C.toFixed(1));
      requestAnimationFrame(function () {
        arc.style.strokeDashoffset = (C * (1 - pct / 100)).toFixed(1);
      });
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var ok = true;
      ok = check('n-first', val('firstName').length > 0) && ok;
      ok = check('n-email', isEmail(val('email'))) && ok;
      ok = check('n-phone', isPhone(val('phone'))) && ok;
      if (!ok) {
        var bad = form.querySelector('.field--err input');
        if (bad) bad.focus();
        return;
      }

      var lead = {
        name: val('firstName'),
        email: val('email'),
        phone: val('phone'),
        outcome: quiz.outcome,
        ruleFired: quiz.ruleFired,
        readiness: quiz.readiness,
        qualified: quiz.qualified,
        sourcingWaitlistOptin: quiz.sourcingWaitlistOptin,
        answers: quiz.answers
      };
      write('npf_lead', { name: lead.name, email: lead.email, phone: lead.phone });

      var submit = document.getElementById('nurtureBtn');
      if (submit) { submit.disabled = true; submit.textContent = 'Sending…'; }

      sendLead('nurture', lead).then(function () {
        form.innerHTML =
          '<div class="capture-done">' +
            '<span class="capture-done__tick">' + TICK + '</span>' +
            '<h3>You’re on the list.</h3>' +
            '<p>We’ve got your details and will be in touch at ' +
              lead.email.replace(/[<>&]/g, '') + '.</p>' +
            '<a class="capture-done__more" href="waitlist.html">See what you just joined →</a>' +
          '</div>';
      });
    });
  })();

  /* ============================================================
     BOOKING — the qualification moment, then Calendly
     ============================================================ */

  /* Plain-English confirmations, each rendered ONLY when the underlying answer
     supports it. Claiming someone has a deal when they said they haven't would
     undermine the whole panel. */
  function qualificationLeadMessage(quiz) {
    if (quiz.ruleFired === 'R4') {
      return 'You have the capital and a deal worth looking at. The next step is a view on the specific numbers.';
    }
    if (quiz.ruleFired === 'R5') {
      return 'You have the capital. What you need is the right deal — that’s what the call is for.';
    }
    if (quiz.ruleFired === 'R7') {
      return 'You have the capital and you’re ready to move. The next step is mapping how you find and finance the first one.';
    }
    return 'You have the capital and timeline Sebastian needs. The next step is a strategy call.';
  }

  function qualificationTicks(quiz) {
    var a = quiz.answers || {};
    var ticks = [];

    if (a.capital === 'HIGH')          ticks.push('Capital ready to deploy — £50,000+');
    if (a.income === 'INCOME_OK')      ticks.push('Income supports a BTL refinance');
    if (a.eligibility === 'ELIG_STRONG' || a.eligibility === 'ELIG_OK')
                                       ticks.push('Credit profile clear');
    if (a.timeline === 'T_NOW')        ticks.push('Ready to move now');
    else if (a.timeline === 'T_SOON')  ticks.push('Moving within the next 1–3 months');

    /* Outcome-specific. R7 gets no deal line at all — those people said they
       want to learn how to find deals, so there is nothing to claim. */
    if (quiz.ruleFired === 'R4') {
      ticks.push(a.deal === 'DEAL_LIVE'
        ? 'You have a deal with an offer in or agreed'
        : 'You have found a deal to assess');
    } else if (quiz.ruleFired === 'R5') {
      ticks.push('You want deals brought to you — that’s what the call is for');
    }

    return ticks;
  }

  /* Two short badges for the mobile banner. Priority order, capped at two so
     the banner stays ~88px — capital first because it is the gate, then
     whichever deal/finance fact is strongest. Each only appears when the
     answer supports it, same rule as the full tick list. */
  function qualificationBadges(quiz) {
    var a = quiz.answers || {};
    var out = [];

    if (a.capital === 'HIGH') out.push('£50k+ verified');

    if (a.deal === 'DEAL_LIVE')            out.push('Live deal');
    else if (a.deal === 'DEAL_SOFT')       out.push('Deal found');
    else if (a.deal === 'DEAL_NONE_DIFY')  out.push('Deal sourcing');

    if (a.income === 'INCOME_OK')          out.push('Finance ready');
    if (a.timeline === 'T_NOW')            out.push('Ready now');
    else if (a.timeline === 'T_SOON')      out.push('Moving soon');

    return out.slice(0, 2);
  }

  /* ============================================================
     REBOOK — copy variants for rebook.html.

     The calendar itself needs nothing here: booking() below finds
     #bookingMount, sees no #captureForm, and goes straight to
     initCalendar(), which already reads name/email/phone from the query
     string. This block only swaps the headline so the page acknowledges
     WHY they are rebooking.

     ?reason=cancelled | noshow | anything else. Absent or unrecognised
     falls through to the neutral copy already in the HTML, so a
     hand-typed /rebook.html still reads correctly.
     ============================================================ */
  (function rebook() {
    var head = document.getElementById('rebookHead');
    if (!head) return;                       // not the rebook page

    var COPY = {
      cancelled: {
        pill: 'Rebook your session',
        head: 'Let’s get you back in the diary.',
        sub:  'Pick whichever slot suits — it takes about thirty seconds.',
        lead: 'Nothing’s been lost — you just need a new time.'
      },
      noshow: {
        pill: 'Find a better time',
        head: 'Let’s find a time that works better.',
        sub:  'No problem at all — pick a slot you’re confident about.',
        lead: 'These things happen. The call is still worth having.'
      }
    };

    var reason = new URLSearchParams(window.location.search).get('reason');
    var copy = COPY[String(reason || '').toLowerCase()];
    if (!copy) return;                       // keep the neutral HTML copy

    var set = function (id, text) {
      var el = document.getElementById(id);
      if (el) el.textContent = text;
    };
    set('rebookPill', copy.pill);
    set('rebookHead', copy.head);
    set('rebookSub', copy.sub);
    set('rebookLead', copy.lead);
  })();

  (function mobileBadges() {
    var host = document.getElementById('mobileQualificationPills');
    if (!host) return;
    var quiz = read('npf_quiz');
    if (!quiz || !quiz.qualified) return;      // direct booking link — no badges
    host.innerHTML = qualificationBadges(quiz).map(function (b) {
      return '<span>' + b.replace(/[<>&]/g, '') + '</span>';
    }).join('');
  })();

  (function qualPanel() {
    var host = document.getElementById('qualPanel');
    if (!host) return;

    var quiz = read('npf_quiz');
    if (!quiz || !quiz.qualified) return;   // direct booking link — no panel

    var ticks = qualificationTicks(quiz);
    var leadMsg = qualificationLeadMessage(quiz);

    host.innerHTML =
      '<div class="qual-panel">' +
        '<p class="qual-panel__head">' +
          '<span class="qual-panel__badge">' + TICK + '</span>' +
          '<span>' + leadMsg.replace(/[<>&]/g, '') + '</span>' +
        '</p>' +
        '<ul class="qual-panel__list">' +
          ticks.map(function (t) {
            return '<li>' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3.2" ' +
              'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' +
              '<path d="M4 12.5l5.2 5.2L20 7"/></svg>' +
              '<span>' + t.replace(/[<>&]/g, '') + '</span></li>';
          }).join('') +
        '</ul>' +
        '<p class="qual-panel__note">' +
          'That’s the combination Sebastian needs to assess a deal properly. ' +
          'Pick a time below.' +
        '</p>' +
      '</div>';
  })();

  (function booking() {
    var mount = document.getElementById('bookingMount');
    if (!mount) return;

    var captureStep  = document.getElementById('captureStep');
    var captureForm  = document.getElementById('captureForm');
    var calendarStep = document.getElementById('calendarStep');

    /* Calendar and details sit side by side, per the design, rather than as
       two sequential steps. Consequence worth knowing: the order is no longer
       enforced, so someone can book without ever submitting the details form.
       They are still captured by GHL's own form inside the embed — what is
       lost is the contact existing BEFORE they touch the calendar, which is
       what let Sequence B chase people who abandon at the time-picker. */
    function showCalendar() {
      if (calendarStep) calendarStep.hidden = false;
      initCalendar();
    }

    /* Both columns are visible from the start. */
    showCalendar();

    if (captureForm) {
      var known = read('npf_lead');
      if (known && known.email && known.phone) {
        markCaptured();                 // already captured — don't ask twice
      } else {
        captureForm.addEventListener('submit', function (e) {
          e.preventDefault();

          var ok = true;
          ok = check('c-name',  val('cName').length > 1) && ok;
          ok = check('c-email', isEmail(val('cEmail'))) && ok;
          ok = check('c-phone', isPhone(val('cPhone'))) && ok;
          if (!ok) {
            var bad = captureForm.querySelector('.field--err input');
            if (bad) bad.focus();
            return;
          }

          var quiz = read('npf_quiz') || {};
          var lead = {
            name: val('cName'),
            email: val('cEmail'),
            phone: val('cPhone')
          };
          write('npf_lead', lead);

          var btn = document.getElementById('captureBtn');
          if (btn) { btn.disabled = true; btn.textContent = 'One moment…'; }

          /* Fires before the booking exists, which is the point — this is the
             record GHL needs in order to chase a lead who drops off at the
             time-picker. */
          sendLead('lead.created', {
            name: lead.name,
            email: lead.email,
            phone: lead.phone,
            outcome: quiz.outcome,
            ruleFired: quiz.ruleFired,
            readiness: quiz.readiness,
            qualified: quiz.qualified,
            answers: quiz.answers
          }).then(markCaptured, markCaptured);   // never trap them on a failure
        });
      }
    }

    /* Details saved. The form stays visible — it sits beside the calendar
       now — so the button reports the result instead of the step vanishing. */
    function markCaptured() {
      var btn = document.getElementById('captureBtn');
      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Details saved — now pick your time';
        btn.classList.add('is-done');
      }
      if (captureStep) captureStep.classList.add('is-done');
    }

    function initCalendar() {

    var url = (mount.getAttribute('data-booking-url') || '').trim();
    var loader = document.getElementById('bookingLoader');

    /* Not configured yet — suppress the skeleton so nothing pulses, and say
       exactly where the calendar link goes. */
    if (!url) {
      if (loader) loader.style.display = 'none';
      mount.innerHTML =
        '<div class="booking-setup">' +
          '<p class="booking-setup__title">GoHighLevel calendar not connected yet</p>' +
          '<p class="booking-setup__body">Put the calendar embed link in ' +
          '<code>data-booking-url</code> on <code>#bookingMount</code> in ' +
          '<code>booking.html</code> — it looks like ' +
          '<code>https://api.leadconnectorhq.com/widget/booking/&lt;calendarId&gt;</code>. ' +
          'Prefill and the quiz context are appended automatically.</p>' +
        '</div>';
      return;
    }

    /* Context to carry into GoHighLevel. Prefill uses GHL's own parameter
       names (first_name / last_name / email / phone), which differ from
       Calendly's. Query params win over stored values so an emailed link can
       supply them.

       NOTE nothing in the funnel captures a name or email before this point,
       so those are usually absent today. The plumbing is here for when a
       capture step exists. */
    var q = new URLSearchParams(window.location.search);
    var lead = read('npf_lead') || {};
    var quiz = read('npf_quiz') || {};

    var full  = q.get('name')  || lead.name  || '';
    var email = q.get('email') || lead.email || '';
    var phone = q.get('phone') || lead.phone || '';
    var outcome = q.get('outcome') || quiz.outcome || '';

    var params = [];
    if (full) {
      var bits = full.split(' ');
      params.push('first_name=' + encodeURIComponent(bits.shift()));
      if (bits.length) params.push('last_name=' + encodeURIComponent(bits.join(' ')));
    }
    if (email) params.push('email=' + encodeURIComponent(email));
    /* Captured a step earlier, so GHL should not ask for it again. */
    if (phone) params.push('phone=' + encodeURIComponent(phone));

    /* Routing context. Mapped to GHL custom fields so workflows can branch on
       it for email/SMS/WhatsApp segmentation — utm_content alone is not enough
       to segment on reliably.

       The keys below must match the custom field keys in GHL. Adjust to match
       the account, or drop any that do not exist there. */
    if (outcome)        params.push('npf_outcome=' + encodeURIComponent(outcome));
    if (quiz.ruleFired) params.push('npf_rule=' + encodeURIComponent(quiz.ruleFired));
    if (typeof quiz.readiness === 'number') {
      params.push('npf_readiness=' + encodeURIComponent(quiz.readiness));
    }
    if (outcome) params.push('utm_content=' + encodeURIComponent('outcome-' + outcome));

    var src = url + (url.indexOf('?') > -1 ? '&' : '?') + params.join('&');

    /* Unlike Calendly, we create the iframe ourselves — so the skeleton can
       hang off its own load event instead of watching for an injected node.
       The timeout stays as a failsafe: a slow or blocked embed must never
       leave a pulsing box on screen forever. */
    var settled = false;
    function hideLoader() {
      if (settled || !loader) return;
      settled = true;
      loader.classList.add('is-gone');
      window.setTimeout(function () { loader.style.display = 'none'; }, 400);
    }

    var iframe = document.createElement('iframe');
    iframe.className = 'booking-embed';
    iframe.src = src;
    iframe.title = 'Book your strategy call';
    iframe.setAttribute('scrolling', 'no');       // GHL resizes rather than scrolls
    iframe.setAttribute('allow', 'payment');      // per GHL's own embed snippet
    iframe.style.width = '100%';
    iframe.style.border = '0';
    iframe.style.minHeight = (mount.getAttribute('data-booking-height') || '720') + 'px';
    iframe.addEventListener('load', hideLoader);
    mount.appendChild(iframe);
    window.setTimeout(hideLoader, 8000);

    /* GHL's embed script listens for the iframe's postMessage and resizes it
       to fit, so the calendar is never internally clipped. Loaded only once a
       URL exists — nothing third-party loads on an unconfigured page. */
    if (!document.querySelector('script[data-ghl-embed]')) {
      var sc = document.createElement('script');
      sc.src = 'https://link.msgsndr.com/js/form_embed.js';
      sc.async = true;
      sc.setAttribute('data-ghl-embed', '1');
      document.head.appendChild(sc);
    }

    /* Completion is handled by GoHighLevel, not here: set the calendar's
       "redirect after booking" to /thank-you.html in the GHL calendar
       settings. There is no reliable client-side event to hook, which is why
       the thank-you page falls back to "to be confirmed" for the slot unless
       GHL appends the details to that redirect. */
    }
  })();

  /* ============================================================
     WAITLIST — "Reserve Your Place". Goes through the same sendLead hook
     as every other capture, so nothing bypasses /api/lead.
     ============================================================ */
  (function reserve() {
    var form = document.getElementById('reserveForm');
    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var ok = true;
      ok = check('r-name',  val('rName').length > 1) && ok;
      ok = check('r-email', isEmail(val('rEmail'))) && ok;
      if (!ok) {
        var bad = form.querySelector('.field--err input');
        if (bad) bad.focus();
        return;
      }

      var btn = document.getElementById('reserveBtn');
      if (btn) { btn.disabled = true; btn.textContent = 'One moment…'; }

      var goal = val('rGoal');
      write('npf_lead', { name: val('rName'), email: val('rEmail') });

      /* qualified:false — anyone reaching the waitlist is Not Ready by
         definition, and the field is required by the webhook. */
      /* No phone on this form, by design. validate() treats it as optional
         so the lead still reaches GHL — email alone is enough to dedupe on. */
      sendLead('waitlist', {
        name: val('rName'),
        email: val('rEmail'),
        qualified: false,
        answers: goal ? { want: goal } : {}
      }).then(done, done);

      /* Resolves even on a delivery failure, by design — the lead is our
         problem to chase, not a reason to strand someone on the form. */
      function done() {
        window.location.href = 'waitlist-confirmed.html';
      }
    });
  })();

  /* ============================================================
     WAITLIST GREETING — kept for links that still land here after a
     capture elsewhere in the funnel.
     ============================================================ */
  (function waitlist() {
    var host = document.getElementById('waitlistGreeting');
    if (!host) return;
    var lead = read('npf_lead');
    if (lead && lead.name) {
      host.textContent = 'You’re on the list, ' + lead.name + '.';
    }
  })();

  /* ============================================================
     THANK-YOU — booking summary + the video series
     ============================================================ */
  (function thankyou() {
    /* Video slots: swap the poster for an iframe once a URL is set. */
    Array.prototype.forEach.call(
      document.querySelectorAll('.vcard__player[data-video-url]'),
      function (slot) {
        var src = (slot.getAttribute('data-video-url') || '').trim();
        if (!src) return;                       // keep the "recording soon" poster
        var iframe = document.createElement('iframe');
        iframe.src = src;
        iframe.title = (slot.parentElement.querySelector('h3') || {}).textContent || 'Video';
        iframe.allow = 'autoplay; fullscreen; picture-in-picture; encrypted-media';
        iframe.setAttribute('allowfullscreen', '');
        slot.innerHTML = '';
        slot.appendChild(iframe);
      }
    );

    var dateEl = document.getElementById('bkDate');
    if (!dateEl) return;

    var b = read('npf_booking');
    if (!b) return;

    /* GoHighLevel handles the booking and redirects here, so there is usually
       no slot to echo — the fallback copy stands. If the GHL redirect is ever
       configured to append booking details, put an ISO timestamp on b.start
       (or a prepared string on b.dateLabel) and this renders it. */
    var when = document.getElementById('bkWhen');
    var start = b.start || null;
    if (start || b.dateLabel) { if (when) when.hidden = false; }
    if (start) {
      var d = new Date(start);
      dateEl.textContent = d.toLocaleDateString('en-GB',
        { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
      var t = document.getElementById('bkTime');
      if (t) {
        t.textContent = d.toLocaleTimeString('en-GB',
          { hour: 'numeric', minute: '2-digit' }) + ' (UK time)';
      }
    } else if (b.dateLabel) {
      dateEl.textContent = b.dateLabel;
      var t2 = document.getElementById('bkTime');
      if (t2 && b.time) t2.textContent = b.time + ' (UK time)';
    }
  })();
})();
