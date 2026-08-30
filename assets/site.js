/* Sebastian Newby — shared site behaviour.
   Placeholder images, mobile nav drawer, sticky-nav shadow, scroll reveal,
   and the post-video quiz CTA reveal. */

/* ============================================================
   POST-VIDEO QUIZ CTA
   The Livid player speaks Player.js v2.0 (an open embed standard), so we can
   listen to real playback instead of guessing with a timer. The CTA is revealed
   when the video ends, or once QUIZ_REVEAL_AT of it has been watched.

   To reveal the button earlier or later, change QUIZ_REVEAL_AT below.
   ============================================================ */
(function(){
  'use strict';

  var QUIZ_REVEAL_AT = 0.85;   // 0.85 = reveal at 85% watched

  var frame = document.getElementById('vsl');
  var cta   = document.getElementById('videoCta');
  if (!frame || !cta) return;

  var revealed = false;
  var duration = 0;

  function reveal(){
    if (revealed) return;
    revealed = true;
    cta.hidden = false;
    // Next frame, so the transition actually runs instead of being skipped.
    requestAnimationFrame(function(){ cta.classList.add('is-visible'); });
  }

  function send(method, value){
    var msg = {context:'player.js', version:'2.0', method:method};
    if (value !== undefined) msg.value = value;
    try {
      frame.contentWindow.postMessage(JSON.stringify(msg), '*');
    } catch (e) { /* frame not ready yet — the load handler retries */ }
  }

  function subscribe(){
    send('addEventListener', 'ready');
    send('addEventListener', 'timeupdate');
    send('addEventListener', 'ended');
    send('getDuration');
  }

  window.addEventListener('message', function(e){
    if (typeof e.data !== 'string' || e.data.indexOf('player.js') === -1) return;

    var msg;
    try { msg = JSON.parse(e.data); } catch (err) { return; }
    if (!msg || msg.context !== 'player.js') return;

    switch (msg.event) {
      case 'ready':
        subscribe();
        break;
      case 'getDuration':
        if (typeof msg.value === 'number') duration = msg.value;
        break;
      case 'ended':
        reveal();
        break;
      case 'timeupdate':
        if (!msg.value) break;
        var secs = msg.value.seconds;
        var dur  = msg.value.duration || duration;
        if (dur > 0 && (secs / dur) >= QUIZ_REVEAL_AT) reveal();
        break;
    }
  });

  // Some receivers are ready before we start listening, so ask again on load.
  frame.addEventListener('load', subscribe);
  subscribe();
})();

/* ============================================================
   TYPEFORM QUIZ EMBED (quiz.html)
   Reads the form ID from data-typeform-id and injects the iframe. If the ID
   hasn't been filled in yet, shows a setup notice rather than a broken embed.
   ============================================================ */
(function(){
  'use strict';

  var host = document.getElementById('quizEmbed');
  if (!host) return;

  var id    = (host.getAttribute('data-typeform-id') || '').trim();
  var title = host.getAttribute('data-typeform-title') || 'Quiz';

  if (!id || id === 'REPLACE_WITH_FORM_ID') {
    var box = document.createElement('div');
    box.className = 'quiz-setup';
    box.innerHTML =
      '<p class="quiz-setup__title">Typeform not connected yet</p>' +
      '<p class="quiz-setup__body">Add the form ID to <code>data-typeform-id</code> on ' +
      '<code>#quizEmbed</code> in <code>quiz.html</code>. It’s the code at the end of the ' +
      'form’s share link — <code>form.typeform.com/to/<b>AbC123Xy</b></code>.</p>';
    host.appendChild(box);
    return;
  }

  var iframe = document.createElement('iframe');
  iframe.src = 'https://form.typeform.com/to/' + encodeURIComponent(id) +
               '?typeform-embed=embed-widget&embed-hide-footer=true';
  iframe.title = title;
  iframe.allow = 'camera; microphone; autoplay; encrypted-media;';
  iframe.setAttribute('allowfullscreen', '');
  host.appendChild(iframe);
})();

(function(){
  'use strict';

  /* ---- Placeholder for assets that aren't in /assets yet ----
     Exposed as NPF.scanPlaceholders so dynamically-rendered images (the quiz
     option cards) can be scanned after each render, not just on page load. */
  function scanPlaceholders(root){
    var scope = root || document;
    Array.prototype.forEach.call(scope.querySelectorAll('img[data-ph]'), function(img){
      if (img.dataset.phBound) return;
      img.dataset.phBound = '1';
      var mark = function(){
        var host = img.parentElement;
        if (!host || host.classList.contains('ph')) return;
        host.classList.add('ph');
        host.setAttribute('data-ph', img.getAttribute('data-ph'));
      };
      img.addEventListener('error', mark);
      if (img.complete && img.naturalWidth === 0) mark();
    });
  }

  window.NPF = window.NPF || {};
  window.NPF.scanPlaceholders = scanPlaceholders;
  scanPlaceholders();

  /* ---- Mobile drawer ---- */
  var toggle = document.getElementById('navToggle');
  var drawer = document.getElementById('navDrawer');
  if (toggle && drawer) {
    toggle.addEventListener('click', function(){
      var open = drawer.classList.toggle('is-open');
      toggle.setAttribute('aria-expanded', String(open));
      toggle.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    });
    drawer.addEventListener('click', function(e){
      if (e.target.tagName === 'A') {
        drawer.classList.remove('is-open');
        toggle.setAttribute('aria-expanded','false');
      }
    });
  }

  /* ---- Nav shadow on scroll ---- */
  var nav = document.getElementById('nav');
  var onScroll = function(){
    if (nav) nav.classList.toggle('is-stuck', window.scrollY > 8);
  };
  onScroll();
  window.addEventListener('scroll', onScroll, {passive:true});

  /* ---- Scroll reveal ---- */
  var items = document.querySelectorAll('.reveal');
  if (!('IntersectionObserver' in window)) {
    items.forEach(function(el){ el.classList.add('is-in'); });
    return;
  }
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(entry){
      if (entry.isIntersecting) {
        entry.target.classList.add('is-in');
        io.unobserve(entry.target);
      }
    });
  }, {rootMargin:'0px 0px -12% 0px', threshold:0.08});
  items.forEach(function(el, i){
    el.style.transitionDelay = (Math.min(i % 3, 2) * 90) + 'ms';
    io.observe(el);
  });
})();

/* ============================================================
   ATTRIBUTION
   Captured on first arrival and kept for the session, because the quiz and
   booking pages are several navigations away from the landing page that
   carried the parameters. First touch wins — a later internal navigation
   without params must not overwrite it.
   ============================================================ */
(function () {
  'use strict';

  var KEYS = ['utm_source','utm_medium','utm_campaign','utm_term','utm_content',
              'gclid','fbclid'];

  try {
    var stored = JSON.parse(sessionStorage.getItem('npf_utm') || 'null');
    if (stored && stored.utm_source) return;      // first touch already recorded

    var q = new URLSearchParams(window.location.search);
    var found = {};
    KEYS.forEach(function (k) {
      var v = q.get(k);
      if (v) found[k] = v;
    });

    /* No parameters: record the referrer so a bare direct visit is still
       distinguishable from an organic one. */
    if (!Object.keys(found).length) {
      var ref = document.referrer || '';
      if (ref && ref.indexOf(window.location.host) === -1) {
        found.utm_source = 'referrer';
        found.utm_medium = 'referral';
        found.utm_campaign = ref.slice(0, 200);
      }
    }

    if (Object.keys(found).length) {
      sessionStorage.setItem('npf_utm', JSON.stringify(found));
    }
  } catch (e) { /* storage unavailable — attribution is not worth breaking a page over */ }
})();


/* ============================================================
   VIDEO POSTER
   The design fronts the VSL with a still rather than the embed's own
   thumbnail. The iframe stays in the DOM from load so the Player.js
   listener above keeps working — this only removes the overlay and
   asks the player to start.
   ============================================================ */
(function vslPoster(){
  var poster = document.getElementById('vslPoster');
  var frame  = document.getElementById('vsl');
  if (!poster || !frame) return;

  poster.addEventListener('click', function () {
    poster.classList.add('is-gone');
    /* Removed from the layer stack after the fade so it can never
       intercept a click on the player's own controls. */
    window.setTimeout(function () { poster.style.display = 'none'; }, 320);
    try {
      frame.contentWindow.postMessage(
        JSON.stringify({ context: 'player.js', version: '2.0', method: 'play' }), '*');
    } catch (e) { /* frame not ready — the viewer can press play itself */ }
  });
})();
