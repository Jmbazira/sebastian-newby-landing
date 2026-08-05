/* ============================================================
   Sebastian Newby — post-quiz pages
   result.html · booking.html · waitlist.html · thank-you.html

   Each block is a no-op unless its page's markup is present, so this one
   file can be loaded by all four.

   FLOW
     quiz.html  -> result.html   (score in sessionStorage 'npf_quiz')
     result.html -> booking.html  when readiness >= QUALIFY
                 -> waitlist.html when readiness <  QUALIFY
     booking.html -> thank-you.html (booking in sessionStorage 'npf_booking')

   SUBMISSION is still stubbed — see send() below. It's the single place to
   wire an endpoint for the booking and waitlist forms.
   ============================================================ */
(function () {
  'use strict';

  var QUALIFY = 70;   // readiness % needed to be offered a strategy call

  /* ---------------- shared helpers ---------------- */

  function read(key) {
    try { return JSON.parse(sessionStorage.getItem(key) || 'null'); }
    catch (e) { return null; }
  }
  function write(key, val) {
    try { sessionStorage.setItem(key, JSON.stringify(val)); } catch (e) {}
  }

  /* The one place to wire real submission. Receives a plain object.
     Returns a promise so callers can await it. */
  function send(kind, data) {
    /* eslint-disable no-console */
    console.log('[' + kind + '] submitted — wire send() to a destination:', data);
    return Promise.resolve();

    // Example:
    // return fetch('/api/' + kind, {
    //   method: 'POST',
    //   headers: {'Content-Type': 'application/json'},
    //   body: JSON.stringify(data)
    // });
  }

  /* Mark / clear a field's error state. Returns whether it's valid. */
  function check(wrapId, ok) {
    var el = document.getElementById(wrapId);
    if (el) el.classList.toggle('field--err', !ok);
    return ok;
  }
  function isEmail(v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v); }

  function focusFirstError(form) {
    var bad = form.querySelector('.field--err input, .field--err select');
    if (bad) bad.focus();
  }

  /* ============================================================
     RESULT PAGE
     ============================================================ */
  (function result() {
    var card = document.getElementById('scoreCard');
    if (!card) return;

    var quiz = read('npf_quiz');
    var pct  = quiz && typeof quiz.readiness === 'number' ? quiz.readiness : null;

    // Opened directly without taking the quiz — send them to it.
    if (pct === null) {
      document.getElementById('scorePct').textContent = '—';
      document.getElementById('scoreLabel').textContent = 'No assessment found';
      document.getElementById('scoreCopy').textContent =
        'Take the two-minute assessment and your readiness score will appear here.';
      var head = document.getElementById('ctaHead');
      var copy = document.getElementById('ctaCopy');
      var btn  = document.getElementById('ctaBtn');
      if (head) head.textContent = 'Start With The Assessment';
      if (copy) copy.textContent = 'Answer eight quick questions and we’ll tell you the best next step for your situation.';
      if (btn) { btn.textContent = 'Take the quiz'; btn.setAttribute('href', 'quiz.html'); }
      return;
    }

    var qualified = pct >= QUALIFY;

    var band = qualified
      ? { label: 'Investment Ready',
          badge: 'Qualified for Strategy Call',
          copy: 'Your solid capitalisation, combined with clear long-term objectives and a balanced risk profile, qualifies you to request a tailored strategy call directly with our team.' }
      : pct >= 45
      ? { label: 'Nearly There',
          badge: null,
          copy: 'You have real foundations in place, but there are one or two gaps to close before committing capital. The training covers most of them.' }
      : { label: 'Early Stage',
          badge: null,
          copy: 'You’re early in the journey, which is exactly the right time to get the finance side straight before you commit any capital.' };

    document.getElementById('scorePct').textContent = pct + '%';
    document.getElementById('scoreLabel').textContent = band.label;
    document.getElementById('scoreCopy').textContent = band.copy;

    var badge = document.getElementById('scoreBadge');
    if (badge && band.badge) { badge.textContent = band.badge; badge.hidden = false; }

    // Animate the dial from empty to the score.
    var R = 84, C = 2 * Math.PI * R;
    var arc = document.getElementById('dialArc');
    if (arc) {
      arc.setAttribute('stroke-dasharray', C.toFixed(1));
      arc.setAttribute('stroke-dashoffset', C.toFixed(1));
      requestAnimationFrame(function () {
        arc.style.strokeDashoffset = (C * (1 - pct / 100)).toFixed(1);
      });
    }

    // Route the CTA to booking or waitlist.
    if (!qualified) {
      var h = document.getElementById('ctaHead');
      var c = document.getElementById('ctaCopy');
      var b = document.getElementById('ctaBtn');
      if (h) h.textContent = 'We’re Building Something For Investors Like You';
      if (c) c.textContent = 'A strategy call isn’t the right next step just yet. Join the waitlist and we’ll let you know when the tools that fit your stage are ready.';
      if (b) { b.textContent = 'Join the priority waitlist'; b.setAttribute('href', 'waitlist.html'); }
    }
  })();

  /* ============================================================
     BOOKING PAGE — calendar, slots, validation
     ============================================================ */
  (function booking() {
    var form = document.getElementById('bookingForm');
    if (!form) return;

    var grid  = document.getElementById('calGrid');
    var title = document.getElementById('calTitle');
    var prev  = document.getElementById('calPrev');
    var next  = document.getElementById('calNext');
    var slotGrid = document.getElementById('slotGrid');
    var whenErr  = document.getElementById('whenErr');

    var SLOTS = ['9:00 AM', '10:00 AM', '11:00 AM', '2:00 PM', '3:00 PM', '4:00 PM'];
    var DOW   = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    var MONTH = ['January','February','March','April','May','June',
                 'July','August','September','October','November','December'];

    var today = new Date(); today.setHours(0, 0, 0, 0);
    var view  = new Date(today.getFullYear(), today.getMonth(), 1);
    var picked = null;        // Date
    var pickedSlot = null;    // string

    function sameDay(a, b) {
      return a && b && a.getFullYear() === b.getFullYear() &&
             a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
    }
    // Weekdays only, and never in the past.
    function selectable(d) {
      var wd = d.getDay();
      return d >= today && wd !== 0 && wd !== 6;
    }

    function renderCal() {
      title.textContent = MONTH[view.getMonth()] + ' ' + view.getFullYear();
      prev.disabled = (view.getFullYear() === today.getFullYear() && view.getMonth() === today.getMonth());

      var html = DOW.map(function (d) { return '<div class="cal__dow">' + d + '</div>'; }).join('');

      // Monday-first offset
      var first = new Date(view.getFullYear(), view.getMonth(), 1);
      var lead = (first.getDay() + 6) % 7;
      for (var i = 0; i < lead; i++) html += '<div class="cal__empty"></div>';

      var days = new Date(view.getFullYear(), view.getMonth() + 1, 0).getDate();
      for (var day = 1; day <= days; day++) {
        var d = new Date(view.getFullYear(), view.getMonth(), day);
        var cls = ['cal__day'];
        var attrs = '';
        if (!selectable(d)) {
          cls.push('cal__day--muted');
          attrs = ' aria-disabled="true"';
        } else {
          cls.push('cal__day--pick');
          attrs = ' role="button" tabindex="0" data-day="' + day + '"' +
                  ' aria-label="' + DOW[(d.getDay() + 6) % 7] + ' ' + day + ' ' + MONTH[view.getMonth()] + '"';
        }
        if (sameDay(d, today)) cls.push('cal__day--today');
        if (sameDay(d, picked)) cls.push('cal__day--sel');
        html += '<div class="' + cls.join(' ') + '"' + attrs + '>' + day + '</div>';
      }
      grid.innerHTML = html;
    }

    function renderSlots() {
      slotGrid.innerHTML = SLOTS.map(function (s) {
        var sel = s === pickedSlot ? ' slot--sel' : '';
        return '<button type="button" class="slot' + sel + '" data-slot="' + s + '"' +
               (s === pickedSlot ? ' aria-pressed="true"' : ' aria-pressed="false"') + '>' + s + '</button>';
      }).join('');
    }

    grid.addEventListener('click', function (e) {
      var cell = e.target.closest('[data-day]');
      if (!cell) return;
      picked = new Date(view.getFullYear(), view.getMonth(), Number(cell.dataset.day));
      if (whenErr) whenErr.hidden = true;
      renderCal();
    });
    grid.addEventListener('keydown', function (e) {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      var cell = e.target.closest('[data-day]');
      if (!cell) return;
      e.preventDefault();
      cell.click();
    });
    slotGrid.addEventListener('click', function (e) {
      var b = e.target.closest('[data-slot]');
      if (!b) return;
      pickedSlot = b.dataset.slot;
      if (whenErr) whenErr.hidden = true;
      renderSlots();
    });
    prev.addEventListener('click', function () {
      view = new Date(view.getFullYear(), view.getMonth() - 1, 1);
      renderCal();
    });
    next.addEventListener('click', function () {
      view = new Date(view.getFullYear(), view.getMonth() + 1, 1);
      renderCal();
    });

    renderCal();
    renderSlots();

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var v = function (id) { return (document.getElementById(id).value || '').trim(); };
      var ok = true;
      ok = check('f-first', v('firstName').length > 0) && ok;
      ok = check('f-last',  v('lastName').length > 0) && ok;
      ok = check('f-email', isEmail(v('email'))) && ok;
      ok = check('f-phone', v('phone').replace(/[^\d]/g, '').length >= 7) && ok;
      ok = check('f-exp',   v('experience').length > 0) && ok;

      var whenOk = !!(picked && pickedSlot);
      if (whenErr) whenErr.hidden = whenOk;
      if (!whenOk) {
        ok = false;
        // Bring the calendar into view — a missing date/time is the least
        // visible omission, since it isn't a field with its own error state.
        document.querySelector('.booking-card__cal')
          .scrollIntoView({ behavior: 'smooth', block: 'center' });
      }
      if (!ok) { focusFirstError(form); return; }

      var dateLabel = picked.toLocaleDateString('en-GB',
        { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });

      var data = {
        date: picked.toISOString().slice(0, 10),
        dateLabel: dateLabel,
        time: pickedSlot,
        firstName: v('firstName'),
        lastName: v('lastName'),
        email: v('email'),
        phone: v('phone'),
        experience: v('experience'),
        goal: v('goal'),
        readiness: (read('npf_quiz') || {}).readiness || null
      };

      write('npf_booking', data);

      var btn = document.getElementById('bookBtn');
      if (btn) { btn.disabled = true; btn.textContent = 'Confirming…'; }

      send('booking', data).then(function () {
        window.location.href = 'thank-you.html';
      });
    });
  })();

  /* ============================================================
     WAITLIST PAGE
     ============================================================ */
  (function waitlist() {
    var form = document.getElementById('waitlistForm');
    if (!form) return;

    form.addEventListener('submit', function (e) {
      e.preventDefault();

      var v = function (id) { return (document.getElementById(id).value || '').trim(); };
      var ok = true;
      ok = check('w-name',  v('wName').length > 0) && ok;
      ok = check('w-email', isEmail(v('wEmail'))) && ok;
      ok = check('w-goal',  v('wGoal').length > 0) && ok;
      if (!ok) { focusFirstError(form); return; }

      var data = {
        name: v('wName'),
        email: v('wEmail'),
        goal: v('wGoal'),
        readiness: (read('npf_quiz') || {}).readiness || null
      };

      send('waitlist', data).then(function () {
        form.innerHTML =
          '<div style="text-align:center;padding:14px 0">' +
            '<span class="tcard__tick" style="width:44px;height:44px;margin:0 auto 16px">' +
              '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" ' +
              'stroke-linecap="round" stroke-linejoin="round" style="width:20px;height:20px">' +
              '<path d="M4 12.5l5.2 5.2L20 7"/></svg>' +
            '</span>' +
            '<p style="font-family:var(--font-display);font-weight:700;font-size:1.125rem;color:var(--navy)">' +
              'You’re on the list.' +
            '</p>' +
            '<p style="font-size:.875rem;line-height:1.7;color:var(--ink-muted);margin-top:10px">' +
              'We’ll email ' + data.email.replace(/[<>&]/g, '') +
              ' as soon as the first tools are ready.' +
            '</p>' +
          '</div>';
      });
    });
  })();

  /* ============================================================
     THANK-YOU PAGE — show the booking, build a calendar file
     ============================================================ */
  (function thankyou() {
    var dateEl = document.getElementById('bkDate');
    if (!dateEl) return;

    var b = read('npf_booking');
    if (!b) return;   // opened directly — the fallback copy stays

    dateEl.textContent = b.dateLabel || b.date;
    var timeEl = document.getElementById('bkTime');
    if (timeEl) timeEl.textContent = b.time + ' (UK time)';

    /* Build an .ics so "Add to calendar" genuinely works, with no service
       needed. Times are parsed from the slot label. */
    var btn = document.getElementById('icsBtn');
    if (!btn || !b.date) return;

    var m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(b.time || '');
    if (!m) return;
    var hh = Number(m[1]) % 12 + (/pm/i.test(m[3]) ? 12 : 0);
    var stamp = function (h, mi) {
      return b.date.replace(/-/g, '') + 'T' +
             ('0' + h).slice(-2) + ('0' + mi).slice(-2) + '00';
    };
    var ics = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Sebastian Newby//Strategy Session//EN',
      'BEGIN:VEVENT',
      'UID:' + b.date + '-' + hh + '@sebastiannewby.com',
      'SUMMARY:Strategy Session with Sebastian\'s Team',
      'DTSTART:' + stamp(hh, Number(m[2])),
      'DTEND:'   + stamp(hh, Number(m[2]) + 30),
      'DESCRIPTION:30-minute video call. Check your email for the joining link.',
      'END:VEVENT', 'END:VCALENDAR'
    ].join('\r\n');

    btn.setAttribute('href', 'data:text/calendar;charset=utf-8,' + encodeURIComponent(ics));
  })();
})();
