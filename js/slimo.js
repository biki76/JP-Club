/* Slimo — reference-matched rebuild. IIFE. Exposes window.Slimo. */
(function () {
  'use strict';
  if (window.__slimo_loaded__) return;
  window.__slimo_loaded__ = true;

  var STATIC = /[?&]slimo=static\b/.test(location.search);

  /* ---- storage ---- */
  var _g, _s;
  try { _g = Storage.prototype.getItem; _s = Storage.prototype.setItem; }
  catch (e) { _g = _s = function () {}; }
  function readJ(k, f) { try { var v = _g.call(localStorage, k); return v ? JSON.parse(v) : f; } catch (e) { return f; } }
  function writeJ(k, v) { try { _s.call(localStorage, k, JSON.stringify(v)); } catch (e) {} }

  var PREFS = 'nihongo_slimo_prefs';
  var prefs = Object.assign({ enabled: 1, muted: 0, lastSeenDay: '', recent: [] }, readJ(PREFS, {}));
  function savePrefs() { writeJ(PREFS, prefs); }

  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  /* ---- spring ---- */
  function Spring(k, c) { this.x = this.v = 0; this.k = k; this.c = c; }
  Spring.prototype.step = function (dt) {
    this.v += (-this.k * this.x - this.c * this.v) * dt;
    this.x += this.v * dt;
  };
  Spring.prototype.impulse = function (v) { this.v += v; };

  /* ---- body anchors (reference coords) ---- */
  var ANCHORS = [
    {x:232,y:597},{x:245,y:578},{x:217,y:520},{x:217,y:500},
    {x:235,y:465},{x:262,y:440},{x:285,y:400},{x:320,y:372},
    {x:385,y:362},{x:445,y:372},{x:480,y:410},{x:505,y:455},
    {x:530,y:505},{x:532,y:528},{x:520,y:575},{x:517,y:597},
    {x:480,y:605},{x:420,y:598},{x:375,y:610},{x:320,y:600},
    {x:270,y:607}
  ];
  var N = ANCHORS.length;
  var BX = 375, BY = 605;

  var aS = [];
  for (var ai = 0; ai < N; ai++) {
    var hgt = (610 - ANCHORS[ai].y) / 250;
    aS.push({ dx: new Spring(60 + hgt * 50, 8 + hgt * 4), dy: new Spring(60 + hgt * 50, 8 + hgt * 4) });
  }
  var rm = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var reduceMotion = rm.matches;
  try {
    rm.addEventListener('change', function (e) { reduceMotion = e.matches; });
  } catch (e) {
    try { rm.addListener(function (e) { reduceMotion = e.matches; }); } catch (e2) {}
  }

  function f(v) { return Math.round(v * 100) / 100; }
  function buildPath(pts) {
    var d = 'M' + f(pts[0].x) + ' ' + f(pts[0].y);
    for (var i = 0; i < pts.length; i++) {
      var p0 = pts[(i-1+N)%N], p1 = pts[i], p2 = pts[(i+1)%N], p3 = pts[(i+2)%N];
      var c1x = p1.x+(p2.x-p0.x)/6, c1y = p1.y+(p2.y-p0.y)/6;
      var c2x = p2.x-(p3.x-p1.x)/6, c2y = p2.y-(p3.y-p1.y)/6;
      d += ' C'+f(c1x)+' '+f(c1y)+' '+f(c2x)+' '+f(c2y)+' '+f(p2.x)+' '+f(p2.y);
    }
    return d + 'Z';
  }
  var REST_PATH = buildPath(ANCHORS);

  /* ---- SVG (part 1: setup + body) ---- */
  var SVG = [
    '<svg class="slimo-svg" viewBox="150 255 450 435" aria-hidden="true" focusable="false">',
    '<defs><clipPath id="slimo-body-clip"><path d="'+REST_PATH+'"/></clipPath></defs>',
    '<ellipse class="slimo-ground" cx="375" cy="648" rx="146" ry="22"/>',
    '<g class="slimo-tail">',
      '<path class="slimo-tail-path" d="M 488 552 C 555 548 588 492 562 448 C 546 422 520 432 528 452" fill="none" stroke="var(--slimo-shade, #6B47B8)" stroke-width="20" stroke-linecap="round"/>',
    '</g>',
    '<g class="slimo-legs">',
      '<g class="slimo-leg-l">',
        '<path d="M 326 575 Q 318 612 310 632" fill="none" stroke="var(--slimo-shade, #6B47B8)" stroke-width="26" stroke-linecap="round"/>',
        '<ellipse class="slimo-foot" cx="300" cy="638" rx="26" ry="14" fill="var(--slimo-eye, #3A1F6E)"/>',
      '</g>',
      '<g class="slimo-leg-r">',
        '<path d="M 424 575 Q 432 612 440 632" fill="none" stroke="var(--slimo-shade, #6B47B8)" stroke-width="26" stroke-linecap="round"/>',
        '<ellipse class="slimo-foot" cx="450" cy="638" rx="26" ry="14" fill="var(--slimo-eye, #3A1F6E)"/>',
      '</g>',
    '</g>',
    '<g class="slimo-arms">',
      '<g class="slimo-arm-l">',
        '<path d="M 248 492 Q 204 472 184 428" fill="none" stroke="var(--slimo-body, #9D7BFF)" stroke-width="26" stroke-linecap="round"/>',
        '<circle class="slimo-hand" cx="182" cy="422" r="19" fill="var(--slimo-eye, #3A1F6E)"/>',
        '<circle cx="174" cy="416" r="5" fill="var(--slimo-hi, #FFFFFF)" opacity="0.55"/>',
      '</g>',
      '<g class="slimo-arm-r">',
        '<path d="M 500 492 Q 544 472 564 428" fill="none" stroke="var(--slimo-body, #9D7BFF)" stroke-width="26" stroke-linecap="round"/>',
        '<circle class="slimo-hand" cx="566" cy="422" r="19" fill="var(--slimo-eye, #3A1F6E)"/>',
        '<circle cx="558" cy="416" r="5" fill="var(--slimo-hi, #FFFFFF)" opacity="0.55"/>',
      '</g>',
    '</g>',
    '<g class="slimo-antenna">',
      '<g class="slimo-antenna-state">',
        '<path class="slimo-body" d="M382 356 C384 344 390 332 400 322 L408 322 C400 332 396 344 394 356 Z"/>',
        '<g class="slimo-antenna-blob">',
          '<ellipse class="slimo-body" cx="405" cy="318" rx="38" ry="40" transform="rotate(10 405 318)"/>',
          '<ellipse class="slimo-hi" cx="390" cy="300" rx="12" ry="8" transform="rotate(-25 390 300)"/>',
          '<circle class="slimo-hi-strong" cx="398" cy="295" r="2.5"/>',
        '</g>',
      '</g>',
    '</g>',
    '<g class="slimo-q-mark"><text x="385" y="345" font-size="70" font-weight="900" text-anchor="middle" font-family="system-ui,sans-serif" fill="var(--slimo-eye)">?</text></g>',
    '<path class="slimo-body slimo-body-path" d="'+REST_PATH+'"/>',
    '<g clip-path="url(#slimo-body-clip)">',
      '<ellipse cx="510" cy="700" rx="200" ry="180" class="slimo-dark"/>',
      '<ellipse cx="250" cy="660" rx="100" ry="80" class="slimo-dark"/>',
    '</g>',
    '<path class="slimo-rim" clip-path="url(#slimo-body-clip)" d="M 222 495 Q 240 420 300 385 Q 340 365 385 364"/>',
    '<ellipse class="slimo-hi" cx="325" cy="385" rx="11" ry="7" transform="rotate(-35 325 385)"/>',
    '<circle class="slimo-hi" cx="310" cy="405" r="2.5"/>',
    '<g class="slimo-faces">',
      '<g class="slimo-face slimo-face--idle">',
        '<g class="slimo-eyes-look">',
          '<g class="slimo-eye-wrap" data-cx="326" data-cy="482">',
            '<ellipse class="slimo-eye" cx="326" cy="482" rx="17" ry="27"/>',
            '<ellipse class="slimo-eye-hi" cx="331" cy="468" rx="6" ry="8"/>',
            '<circle class="slimo-eye-hi" cx="318" cy="490" r="3"/>',
          '</g>',
          '<g class="slimo-eye-wrap" data-cx="421" data-cy="481">',
            '<ellipse class="slimo-eye" cx="421" cy="481" rx="16" ry="27"/>',
            '<ellipse class="slimo-eye-hi" cx="426" cy="467" rx="6" ry="8"/>',
            '<circle class="slimo-eye-hi" cx="413" cy="489" r="3"/>',
          '</g>',
        '</g>',
        '<ellipse class="slimo-blush" cx="295" cy="513" rx="20" ry="11"/>',
        '<ellipse class="slimo-blush" cx="454" cy="513" rx="20" ry="11"/>',
        '<path class="slimo-mouth" d="M359 512 Q374 506 389 512 Q386 530 384 544 Q374 548 364 544 Q362 530 359 512 Z"/>',
        '<ellipse class="slimo-tongue" cx="374" cy="538" rx="9" ry="6"/>',
      '</g>',
      '<g class="slimo-face slimo-face--joy">',
        '<path class="slimo-stroke" d="M305 470 L330 485 L305 500"/>',
        '<path class="slimo-stroke" d="M442 470 L417 485 L442 500"/>',
        '<ellipse class="slimo-blush" cx="295" cy="513" rx="20" ry="11"/>',
        '<ellipse class="slimo-blush" cx="454" cy="513" rx="20" ry="11"/>',
        '<path class="slimo-mouth" d="M359 512 Q374 506 389 512 Q386 540 374 542 Q362 540 359 512 Z"/>',
        '<ellipse class="slimo-tongue" cx="374" cy="534" rx="8" ry="5"/>',
      '</g>',
      '<g class="slimo-face slimo-face--sad">',
        '<path class="slimo-stroke-thin" d="M305 465 L335 460"/>',
        '<path class="slimo-stroke-thin" d="M442 465 L412 460"/>',
        '<ellipse class="slimo-eye" cx="326" cy="485" rx="14" ry="20" transform="rotate(-12 326 485)"/>',
        '<ellipse class="slimo-eye" cx="421" cy="485" rx="14" ry="20" transform="rotate(12 421 485)"/>',
        '<ellipse class="slimo-eye-hi" cx="330" cy="476" rx="4" ry="5"/>',
        '<ellipse class="slimo-eye-hi" cx="425" cy="476" rx="4" ry="5"/>',
        '<ellipse class="slimo-blush" cx="295" cy="515" rx="18" ry="9"/>',
        '<ellipse class="slimo-blush" cx="454" cy="515" rx="18" ry="9"/>',
        '<path class="slimo-stroke-thin" d="M358 535 Q374 525 390 535"/>',
      '</g>',
      '<g class="slimo-face slimo-face--curious">',
        '<g class="slimo-eyes-look">',
          '<g class="slimo-eye-wrap" data-cx="326" data-cy="482">',
            '<ellipse class="slimo-eye" cx="326" cy="482" rx="17" ry="27"/>',
            '<ellipse class="slimo-eye-hi" cx="331" cy="468" rx="6" ry="8"/>',
            '<circle class="slimo-eye-hi" cx="318" cy="490" r="3"/>',
          '</g>',
          '<g class="slimo-eye-wrap" data-cx="421" data-cy="485">',
            '<ellipse class="slimo-eye" cx="421" cy="485" rx="12" ry="20"/>',
            '<ellipse class="slimo-eye-hi" cx="426" cy="475" rx="4" ry="6"/>',
            '<circle class="slimo-eye-hi" cx="415" cy="492" r="2.5"/>',
          '</g>',
        '</g>',
        '<ellipse class="slimo-blush" cx="295" cy="513" rx="18" ry="10"/>',
        '<ellipse class="slimo-blush" cx="454" cy="513" rx="18" ry="10"/>',
        '<path class="slimo-stroke-thin" d="M358 528 Q374 522 390 528"/>',
      '</g>',
      '<g class="slimo-face slimo-face--sleep">',
        '<path class="slimo-stroke-thin" style="stroke-width:4" d="M309 485 L343 485"/>',
        '<path class="slimo-stroke-thin" style="stroke-width:4" d="M404 485 L438 485"/>',
        '<ellipse class="slimo-blush" cx="295" cy="515" rx="16" ry="9"/>',
        '<ellipse class="slimo-blush" cx="454" cy="515" rx="16" ry="9"/>',
        '<ellipse class="slimo-mouth" cx="374" cy="530" rx="7" ry="9"/>',
      '</g>',
      '<g class="slimo-face slimo-face--surprised">',
        '<circle class="slimo-eye" cx="326" cy="482" r="22"/>',
        '<circle class="slimo-eye" cx="421" cy="481" r="21"/>',
        '<circle class="slimo-eye-hi" cx="320" cy="474" r="7"/>',
        '<circle class="slimo-eye-hi" cx="415" cy="473" r="6"/>',
        '<ellipse class="slimo-blush" cx="295" cy="515" rx="18" ry="10"/>',
        '<ellipse class="slimo-blush" cx="454" cy="515" rx="18" ry="10"/>',
        '<ellipse class="slimo-mouth" cx="374" cy="530" rx="12" ry="15"/>',
        '<ellipse class="slimo-tongue" cx="374" cy="537" rx="7" ry="7"/>',
      '</g>',
      '<g class="slimo-face slimo-face--love">',
        '<path style="fill:#FF5FA2" d="M326 482 C308 466 313 448 326 456 C339 448 344 466 326 482 Z"/>',
        '<path style="fill:#FF5FA2" d="M421 481 C403 465 408 447 421 455 C434 447 439 465 421 481 Z"/>',
        '<ellipse class="slimo-blush" cx="295" cy="513" rx="20" ry="11"/>',
        '<ellipse class="slimo-blush" cx="454" cy="513" rx="20" ry="11"/>',
        '<path class="slimo-mouth" d="M359 512 Q374 506 389 512 Q386 540 374 542 Q362 540 359 512 Z"/>',
        '<ellipse class="slimo-tongue" cx="374" cy="534" rx="8" ry="5"/>',
      '</g>',
      '<g class="slimo-face slimo-face--wink">',
        '<path class="slimo-stroke" d="M305 483 Q326 465 347 483"/>',
        '<ellipse class="slimo-eye" cx="421" cy="481" rx="16" ry="27"/>',
        '<ellipse class="slimo-eye-hi" cx="426" cy="467" rx="6" ry="8"/>',
        '<ellipse class="slimo-blush" cx="295" cy="513" rx="20" ry="11"/>',
        '<ellipse class="slimo-blush" cx="454" cy="513" rx="20" ry="11"/>',
        '<path class="slimo-stroke-thin" d="M360 525 Q374 540 388 525"/>',
      '</g>',
      '<g class="slimo-face slimo-face--proud">',
        '<g class="slimo-eyes-look">',
          '<g class="slimo-eye-wrap" data-cx="326" data-cy="482">',
            '<ellipse class="slimo-eye" cx="326" cy="482" rx="17" ry="27"/>',
            '<ellipse class="slimo-eye-hi" cx="331" cy="468" rx="6" ry="8"/>',
            '<circle class="slimo-eye-hi" cx="318" cy="490" r="3"/>',
          '</g>',
          '<g class="slimo-eye-wrap" data-cx="421" data-cy="481">',
            '<ellipse class="slimo-eye" cx="421" cy="481" rx="16" ry="27"/>',
            '<ellipse class="slimo-eye-hi" cx="426" cy="467" rx="6" ry="8"/>',
            '<circle class="slimo-eye-hi" cx="413" cy="489" r="3"/>',
          '</g>',
        '</g>',
        '<ellipse class="slimo-blush" cx="295" cy="513" rx="20" ry="11"/>',
        '<ellipse class="slimo-blush" cx="454" cy="513" rx="20" ry="11"/>',
        '<path class="slimo-stroke-thin" d="M356 525 Q374 535 392 525"/>',
        '<path style="fill:#FFD84D" d="M490 380 l5 12 13 1 -10 9 3 13 -11 -6 -11 6 3 -13 -10 -9 13 -1 Z"/>',
      '</g>',
      '<g class="slimo-face slimo-face--celebrate">',
        '<path class="slimo-stroke" d="M305 470 L330 485 L305 500"/>',
        '<path class="slimo-stroke" d="M442 470 L417 485 L442 500"/>',
        '<ellipse class="slimo-blush" cx="295" cy="513" rx="20" ry="11"/>',
        '<ellipse class="slimo-blush" cx="454" cy="513" rx="20" ry="11"/>',
        '<path class="slimo-mouth" d="M359 512 Q374 506 389 512 Q386 540 374 542 Q362 540 359 512 Z"/>',
        '<text x="490" y="390" font-size="40" font-weight="900" text-anchor="middle" font-family="system-ui,sans-serif" fill="var(--slimo-eye)">!</text>',
      '</g>',
    '</g>',
    '<g class="slimo-zzz">',
      '<text class="slimo-z slimo-z1" x="470" y="330" font-size="22" font-weight="700" fill="var(--slimo-eye)">Z</text>',
      '<text class="slimo-z slimo-z2" x="490" y="300" font-size="28" font-weight="700" fill="var(--slimo-eye)">Z</text>',
      '<text class="slimo-z slimo-z3" x="514" y="264" font-size="36" font-weight="700" fill="var(--slimo-eye)">Z</text>',
    '</g>',
    '<g class="slimo-confetti"></g>',
    '</svg>'
  ].join('');

  /* ---- lines ---- */
  var LINES = {
    greetMorning: [{en:'Good morning! ☀️',bn:'শুভ সকাল! ☀️'},{en:'Morning!',bn:'সকাল!'}],
    greetAfternoon: [{en:'Good afternoon!',bn:'শুভ অপরাহ্ন!'},{en:'Hey there! 👋',bn:'হ্যালো! 👋'}],
    greetEvening: [{en:'Good evening! 🌙',bn:'শুভ সন্ধ্যা! 🌙'},{en:'Evening!',bn:'সন্ধ্যা!'}],
    welcomeBack: [{en:'Welcome back! 👋',bn:'ফিরে এসেছ! 👋'},{en:'Missed you!',bn:'মিস করেছি!'}],
    lessonComplete: [{en:'Lesson complete! 🎉',bn:'লেসন শেষ! 🎉'},{en:'You did it! ✨',bn:'তুমি পারলে! ✨'}],
    progressTick: [{en:'Nice progress!',bn:'ভালো এগোচ্ছে!'},{en:'Keep going!',bn:'চালিয়ে যাও!'}],
    srsAgain: [{en:'Try again!',bn:'আবার চেষ্টা!'},{en:'Tricky one!',bn:'কঠিন!'}],
    srsHard: [{en:'Hmm…',bn:'হুম…'},{en:'Take your time.',bn:'সময় নাও।'}],
    srsGood: [{en:'Nice!',bn:'দারুণ!'},{en:'Good job!',bn:'ভালো!'}],
    srsEasy: [{en:'Easy! 🌟',bn:'সহজ! 🌟'},{en:'Smooth!',bn:'সাবলীল!'}],
    srsStreak: [{en:'On a roll! ✨',bn:'দারুণ চলছে! ✨'},{en:'Streak!',bn:'ধারা!'}],
    streakUp: [{en:'Streak! 🔥',bn:'ধারা! 🔥'},{en:'Day after day!',bn:'দিনের পর দিন!'}],
    streakLost: [{en:'Fresh start! 💪',bn:'নতুন শুরু! 💪'},{en:'Today counts!',bn:'আজকের দিনও গোনে!'}],
    newBest: [{en:'New best! 🏅',bn:'নতুন সেরা! 🏅'},{en:'Record broken!',bn:'রেকর্ড ভাঙা!'}],
    lowScore: [{en:'Try again!',bn:'আবার চেষ্টা!'},{en:'Next one’s yours!',bn:'পরেরটা তোমার!'}],
    perfect: [{en:'Perfect! 🌟',bn:'পারফেক্ট! 🌟'},{en:'100%!',bn:'১০০%!'}],
    bookmarkAdd: [{en:'Saved! 📌',bn:'সেভ! 📌'},{en:'Bookmarked!',bn:'বুকমার্ক!'}],
    bookmarkDel: [{en:'Removed.',bn:'সরানো হলো।'},{en:'Un-bookmarked.',bn:'আনবুকমার্ক।'}],
    langChange: [{en:'Language switched!',bn:'ভাষা বদলেছে!'},{en:'Let’s learn!',bn:'শেখা যাক!'}],
    poke: [{en:'Boop!',bn:'বুপ!'},{en:'Eep!',bn:'ইক!'},{en:'Hello!',bn:'হ্যালো!'},{en:'Tickles!',bn:'গুদগুদ!'}],
    yawn: [{en:'Yawwwn…',bn:'হাই…'},{en:'So sleepy…',bn:'ঘুম পাচ্ছে…'}],
    wake: [{en:'Oh! I’m up!',bn:'ও! জেগে গেছি!'},{en:'Huh?!',bn:'কী?!'}],
    correct: [{en:'Correct! ✓',bn:'সঠিক! ✓'},{en:'Yes!',bn:'হ্যাঁ!'}],
    wrong: [{en:'Not quite.',bn:'একদম না।'},{en:'Try again.',bn:'আবার চেষ্টা।'}]
  };
  function pickLine(k) {
    var p = LINES[k]; if (!p || !p.length) return null;
    var r = prefs.recent || [], av = [];
    for (var i = 0; i < p.length; i++) if (r.indexOf(k + ':' + i) < 0) av.push(i);
    if (!av.length) for (var j = 0; j < p.length; j++) av.push(j);
    var idx = av[Math.floor(Math.random() * av.length)];
    r.unshift(k + ':' + idx); prefs.recent = r.slice(0, 10); savePrefs();
    return p[idx];
  }

  /* ---- DOM refs + state vars ---- */
  var widget, btn, bubble, bEn, bBn, menu, svg, bodyPath, antennaGroup, antennaState;
  var sxS = new Spring(190, 14), syS = new Spring(190, 14);
  var lookX = 0, lookY = 0, lookTX = 0, lookTY = 0;
  var jumpY = 0, jumpV = 0, GRAV = 2400;
  var curState = 'idle', baseState = 'idle', curPr = 0, stateEndAt = 0;
  var lastBubbleAt = 0, lastActivity = performance.now(), lastAnswerAt = 0, correctStreak = 0;
  var st = null, bt = null, idleT = null, idleYawned = false;
  var drag = null, pressT = null, lastTap = 0, dOX = 0, dOY = 0;
  var running = false, rafId = 0, lastT = 0;
  var blink = { state: 'idle', t: 0, nextAt: performance.now() + 2000, doubleNext: false, scale: 1 };

  var FACE = {
    idle:'idle', talk:'idle', joy:'joy', sad:'sad', curious:'curious',
    think:'curious', sleep:'sleep', sleepy:'sleep', tired:'sleep',
    surprised:'surprised', love:'love', wink:'wink', proud:'proud',
    celebrate:'celebrate', wave:'joy', cheer:'joy', dance:'joy',
    jump:'surprised', poke:'joy', dragged:'surprised'
  };
  var PRIORITY = {
    idle:0, talk:1, think:1, sleep:1, tired:1, wink:2, joy:3, sad:3,
    love:3, surprised:3, proud:3, wave:3, cheer:3, dance:4, jump:4,
    doubleJump:5, celebrate:9, poke:2, dragged:2
  };

  /* ---- build ---- */
  function build() {
    widget = document.createElement('div');
    widget.className = 'slimo-widget';
    widget.setAttribute('role', 'region');
    widget.setAttribute('aria-label', 'Slimo mascot');
    if (!prefs.enabled) widget.hidden = true;

    bubble = document.createElement('div');
    bubble.className = 'slimo-bubble';
    bubble.setAttribute('role', 'status');
    bubble.setAttribute('aria-live', 'polite');
    bubble.setAttribute('data-open', 'false');
    bubble.innerHTML = '<span class="slimo-bubble__en"></span><span class="slimo-bubble__bn"></span>';
    bEn = bubble.querySelector('.slimo-bubble__en');
    bBn = bubble.querySelector('.slimo-bubble__bn');
    bubble.addEventListener('click', closeBubble);

    btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'slimo-button';
    btn.setAttribute('data-face', 'idle');
    btn.setAttribute('aria-label', 'Slimo mascot. Press to poke.');
    btn.innerHTML = SVG;

    menu = document.createElement('div');
    menu.className = 'slimo-menu';
    menu.setAttribute('data-open', 'false');
    menu.innerHTML =
      '<button type="button" data-action="mute">Mute</button>' +
      '<button type="button" data-action="hide">Hide</button>' +
      '<button type="button" data-action="dance">Dance!</button>' +
      '<button type="button" data-action="jump">Jump!</button>';
    menu.addEventListener('click', function (e) {
      var b = e.target.closest('button[data-action]'); if (!b) return;
      var a = b.getAttribute('data-action');
      if (a === 'mute') { prefs.muted = !prefs.muted; savePrefs(); say({en: prefs.muted ? 'Muted.' : 'Unmuted.', bn: prefs.muted ? 'মিউট।' : 'আনমিউট।'}); }
      if (a === 'hide') hide();
      if (a === 'dance') setState('dance', 2400);
      if (a === 'jump') setState('jump', 900);
      closeMenu();
    });

    var spriteLayer = document.createElement('div');
    spriteLayer.className = 'slimo-sprite-layer';
    spriteLayer.appendChild(btn);
    widget.appendChild(spriteLayer);

    var popoverAnchor = document.createElement('div');
    popoverAnchor.className = 'slimo-popover-anchor';
    popoverAnchor.appendChild(bubble);
    popoverAnchor.appendChild(menu);
    widget.appendChild(popoverAnchor);

    svg = btn.querySelector('svg');
    bodyPath = svg.querySelector('.slimo-body-path');
    antennaGroup = svg.querySelector('.slimo-antenna');
    antennaState = svg.querySelector('.slimo-antenna-state');
    bindPointer();
    bindKeyboard();
  }

  /* ---- pointer ---- */
  function bindPointer() {
    btn.addEventListener('pointerdown', function (e) {
      if (e.button !== 0 && e.pointerType === 'mouse') return;
      if (e.pointerType === 'mouse') btn.setPointerCapture(e.pointerId);
      drag = { x: e.clientX, y: e.clientY, sx: e.clientX, sy: e.clientY, moved: false, t: performance.now() };
      pressT = setTimeout(function () { if (drag && !drag.moved) openMenu(); }, 550);
    });
    btn.addEventListener('pointermove', function (e) {
      var r = btn.getBoundingClientRect();
      var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      lookTX = Math.max(-1, Math.min(1, (e.clientX - cx) / (r.width * 1.6))) * 6;
      lookTY = Math.max(-1, Math.min(1, (e.clientY - cy) / (r.height * 1.6))) * 6;
      lastActivity = performance.now();
      if (!drag) return;
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        drag.moved = true; clearTimeout(pressT);
        dOX = dx * 0.4; dOY = dy * 0.4;
        sxS.x = dx * 0.004; syS.x = -dy * 0.002;
        setFace('surprised');
      }
    });
    function end(e) {
      if (!drag) return;
      clearTimeout(pressT);
      try { if (e.pointerType === 'mouse') btn.releasePointerCapture(e.pointerId); } catch (er) {}
      var wasDrag = drag.moved, dt = performance.now() - drag.t;
      drag = null;
      if (wasDrag) { dOX = dOY = 0; sxS.impulse(-6); syS.impulse(4); setState(baseState, 0); return; }
      if (dt < 320 && lastTap && performance.now() - lastTap < 320) { lastTap = 0; setState('dance', 2400); return; }
      lastTap = performance.now();
      setState('poke', 500); squash(0.9); say(pickLine('poke'), 1600);
    }
    btn.addEventListener('pointerup', end);
    btn.addEventListener('pointercancel', end);
    btn.addEventListener('pointerleave', function (e) { if (e.pointerType === 'mouse') lookTX = lookTY = 0; });
  }
  function bindKeyboard() {
    btn.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault(); setState('poke', 500); squash(0.9); say(pickLine('poke'), 1600);
      } else if (e.key === 'Escape') { closeMenu(); closeBubble(); }
    });
  }

  /* ---- speech / menu ---- */
  function say(msg, dur) {
    if (prefs.muted || !bubble) return;
    var now = performance.now();
    if (now - lastBubbleAt < 4000) return;
    lastBubbleAt = now;
    if (typeof msg === 'string') msg = { en: msg, bn: msg };
    if (!msg || !msg.en) return;
    if (!msg.bn) msg.bn = msg.en;
    bEn.textContent = msg.en; bBn.textContent = msg.bn;
    bubble.setAttribute('data-open', 'true');
    widget.classList.add('slimo-talking');
    clearTimeout(bt); bt = setTimeout(closeBubble, dur || 3200);
  }
  function closeBubble() {
    if (!bubble) return;
    bubble.setAttribute('data-open', 'false');
    widget.classList.remove('slimo-talking');
  }
  function openMenu() { if (menu) menu.setAttribute('data-open', 'true'); }
  function closeMenu() { if (menu) menu.setAttribute('data-open', 'false'); }

  /* ---- state ---- */
  function setFace(f) { if (btn) btn.setAttribute('data-face', f); }
  function setState(name, dur, priority) {
    if (!btn) return;
    var face = FACE[name] || 'idle';
    var p = priority !== undefined ? priority : (PRIORITY[name] || 3);
    var now = performance.now();
    if (now < stateEndAt && p < curPr) return;
    if (name === curState && !dur) return;
    curState = name; curPr = p; setFace(face);
    if (dur) {
      stateEndAt = now + dur;
      clearTimeout(st);
      st = setTimeout(function () { if (performance.now() >= stateEndAt - 8) setState(baseState, 0, PRIORITY[baseState] || 0); }, dur + 10);
    } else { stateEndAt = 0; baseState = name; }
    if (name === 'celebrate' && !reduceMotion) squash(0.9);
    if (name === 'jump' && !reduceMotion) doJump(520);
    if (name === 'dance' && !reduceMotion) squash(0.6);
    if (name === 'poke' && !reduceMotion) squash(0.9);
  }
  function squash(amt) {
    if (reduceMotion) return;
    syS.impulse(-amt * 9); sxS.impulse(amt * 4.5);
    for (var i = 0; i < N; i++) {
      var k = 1 - (BY - ANCHORS[i].y) / (BY - 200);
      var fv = (Math.random() * 2 - 1) * amt * 40 * k;
      aS[i].dx.impulse(fv); aS[i].dy.impulse(-Math.abs(fv) * 0.6);
    }
  }
  function doJump(force) {
    if (reduceMotion) return;
    squash(1.0);
    setTimeout(function () { if (jumpY === 0) { jumpV = -force; syS.impulse(6); } }, 90);
  }

  /* ---- blink state machine ---- */
  function updateBlink(dt, now) {
    if (blink.state === 'idle' && now >= blink.nextAt) { blink.state = 'closing'; blink.t = 0; }
    if (blink.state !== 'idle') blink.t += dt * 1000;
    if (blink.state === 'closing' && blink.t >= 90) { blink.state = 'held'; blink.t = 0; }
    if (blink.state === 'held' && blink.t >= 40) { blink.state = 'opening'; blink.t = 0; }
    if (blink.state === 'opening' && blink.t >= 150) {
      blink.state = 'idle'; blink.t = 0;
      var interval = 2500 + Math.random() * 3500;
      if (curState === 'sleep' || curState === 'tired') interval *= 2;
      blink.nextAt = now + interval;
      if (blink.doubleNext) { blink.doubleNext = false; blink.nextAt = now + 150; }
      else if (Math.random() < 0.15) blink.doubleNext = true;
    }
    var s = 1;
    if (blink.state === 'closing') { var p = blink.t / 90; s = 1 - 0.94 * (p * p); }
    else if (blink.state === 'held') { s = 0.06; }
    else if (blink.state === 'opening') {
      var q = blink.t / 150;
      if (q < 0.85) { var ez = 1 - Math.pow(1 - q, 3); s = 0.06 + (1.04 - 0.06) * ez; }
      else { var q2 = (q - 0.85) / 0.15; s = 1.04 - 0.04 * q2; }
    }
    blink.scale = s;
    var bFaces = svg.querySelectorAll('.slimo-face--idle .slimo-eye-wrap, .slimo-face--curious .slimo-eye-wrap, .slimo-face--proud .slimo-eye-wrap');
    for (var i = 0; i < bFaces.length; i++) {
      var w = bFaces[i];
      var cx = parseFloat(w.getAttribute('data-cx'));
      var cy = parseFloat(w.getAttribute('data-cy'));
      w.setAttribute('transform', 'translate(' + cx + ' ' + cy + ') scale(1 ' + s.toFixed(3) + ') translate(' + (-cx) + ' ' + (-cy) + ')');
    }
    var his = svg.querySelectorAll('.slimo-eye-hi');
    var op = s < 0.3 ? 0 : Math.min(1, (s - 0.3) / 0.4);
    for (var j = 0; j < his.length; j++) his[j].setAttribute('opacity', op.toFixed(2));
  }

  /* ---- update ---- */
  function update(dt, now) {
    var slow = (curState === 'sleep' || curState === 'tired' || (curState === 'idle' && now - lastActivity > 20000));
    var freq = slow ? 1.1 : 1.5, amp = slow ? 0.025 : 0.012;
    var breath = 1 + Math.sin(now / 1000 * freq) * amp;
    sxS.step(dt); syS.step(dt);
    var lk = Math.min(1, dt * 10);
    lookX += (lookTX - lookX) * lk; lookY += (lookTY - lookY) * lk;
    if (stateEndAt && now >= stateEndAt) { stateEndAt = 0; setState(baseState, 0, PRIORITY[baseState] || 0); }
    if (jumpV !== 0 || jumpY !== 0) {
      jumpV += GRAV * dt; jumpY += jumpV * dt;
      if (jumpY >= 0) { jumpY = 0; if (jumpV > 180) squash(0.8); jumpV = 0; }
    }
    var sX = 1 + Math.max(-0.06, Math.min(0.06, sxS.x * 0.02));
    var sY = 1 + Math.max(-0.06, Math.min(0.06, -sxS.x * 0.016 + syS.x * 0.02 * 0.3 + (breath - 1)));
    var pts = new Array(N);
    for (var i = 0; i < N; i++) {
      var a = ANCHORS[i];
      aS[i].dx.step(dt); aS[i].dy.step(dt);
      var yt = (BY - a.y) / (BY - 200);
      var bX = 1 + (sX - 1) * yt;
      var bY = 1 + (sY - 1) * yt;
      pts[i] = {
        x: BX + (a.x - BX) * bX + aS[i].dx.x + dOX,
        y: BY + (a.y - BY) * bY + aS[i].dy.x + dOY + jumpY
      };
    }
    bodyPath.setAttribute('d', buildPath(pts));
    var looks = svg.querySelectorAll('.slimo-face--idle .slimo-eyes-look, .slimo-face--curious .slimo-eyes-look, .slimo-face--proud .slimo-eyes-look');
    for (var k = 0; k < looks.length; k++) {
      looks[k].setAttribute('transform', 'translate(' + lookX.toFixed(2) + ' ' + lookY.toFixed(2) + ')');
    }
    var antScale = 1, antRot = 0;
    if (curState === 'sleep' || curState === 'tired') { antScale = 0.5; antRot = 5; }
    else if (curState === 'sad') { antScale = 0.7; antRot = -30; }
    var sway = Math.sin(now / 1200) * 2;
    if (antennaGroup) antennaGroup.setAttribute('transform', 'translate(0 ' + sway.toFixed(2) + ')');
    if (antennaState) antennaState.setAttribute('transform', 'translate(388 356) rotate(' + (antRot + sway).toFixed(2) + ') scale(' + antScale.toFixed(2) + ') translate(-388 -356)');
    var sh = svg.querySelector('.slimo-ground');
    if (sh) {
      var t2 = Math.max(0, -jumpY) / 300;
      var sc = 1 - Math.min(0.45, t2);
      sh.setAttribute('transform', 'translate(375 605) scale(' + sc.toFixed(3) + ' 1) translate(-375 -605)');
      sh.setAttribute('opacity', (0.55 * (1 - t2 * 0.7)).toFixed(3));
    }
    updateBlink(dt, now);
    if (!idleT) scheduleIdle();
    checkIdle(now);
  }

  /* ---- start/stop + idle ---- */
  function start() { if (running) return; running = true; lastT = performance.now(); rafId = requestAnimationFrame(frame); }
  function stop() { running = false; cancelAnimationFrame(rafId); }
  function frame(now) {
    if (!running) return;
    var dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    update(dt, now);
    rafId = requestAnimationFrame(frame);
  }
  function scheduleIdle() {
    idleT = setTimeout(function () {
      idleT = null;
      if (!running || document.hidden) return;
      if (curState === 'idle') {
        var r = Math.random();
        if (r < 0.3) { lookTX = (Math.random() * 2 - 1) * 6; lookTY = (Math.random() * 2 - 1) * 4; setTimeout(function () { lookTX = lookTY = 0; }, 900); }
        else if (r < 0.55 && !reduceMotion) jumpV = -180;
      }
    }, 4500 + Math.random() * 6000);
  }
  function checkIdle(now) {
    var idle = now - lastActivity;
    if (idle > 120000 && curState !== 'sleep') { setState('sleep', 0, 1); idleYawned = true; }
    else if (idle > 45000 && !idleYawned && curState === 'idle') { idleYawned = true; setState('sleep', 5000, 1); say(pickLine('yawn'), 2000); }
  }
  ['pointerdown', 'keydown', 'touchstart'].forEach(function (evt) {
    document.addEventListener(evt, function () {
      lastActivity = performance.now(); idleYawned = false;
      if (curState === 'sleep') { setState('surprised', 900, 3); say(pickLine('wake'), 1500); }
    }, true);
  });

  /* ---- activity triggers ---- */
  try {
    Storage.prototype.setItem = function (key, value) {
      var old = null; try { old = _g.call(this, key); } catch (e) {}
      var r = _s.call(this, key, value);
      try { onChange(key, old, value); } catch (e) {}
      return r;
    };
  } catch (e) {}
  function safeJ(s) { try { return s ? JSON.parse(s) : null; } catch (e) { return null; } }
  function entriesOf(v) { if (!v) return []; if (Array.isArray(v)) return v; if (Array.isArray(v.log)) return v.log; if (Array.isArray(v.entries)) return v.entries; return []; }

  function onChange(key, oldRaw, newRaw) {
    if (!prefs.enabled) return;
    if (key === 'nihongo_progress') {
      var a = safeJ(oldRaw) || {}, b = safeJ(newRaw) || {};
      var aC = (a.completedLessons || []).length, bC = (b.completedLessons || []).length;
      if (bC > aC) { setState('celebrate', 3200, 9); say({en: 'Lesson complete! 🎉', bn: 'লেসন শেষ! 🎉'}, 3200); }
      else if ((b.currentLessonProgress || 0) > (a.currentLessonProgress || 0)) { setState('joy', 1400, 3); say(pickLine('progressTick'), 1800); }
      return;
    }
    if (key === 'nihongo_srs_log') {
      var aE = entriesOf(safeJ(oldRaw)), bE = entriesOf(safeJ(newRaw));
      if (bE.length <= aE.length) return;
      var last = bE[bE.length - 1]; if (!last) return;
      var g = last.grade || last.result || last.q;
      if (g === 'again') { correctStreak = 0; setState('sad', 1800, 3); say(pickLine('srsAgain'), 2200); }
      else if (g === 'hard') { setState('think', 1600, 1); say(pickLine('srsHard'), 1800); }
      else if (g === 'good') { correctStreak++; setState('joy', 1400, 3); if (correctStreak >= 3) { setState('wink', 1600, 2); say(pickLine('srsStreak'), 2000); } }
      else if (g === 'easy') { correctStreak++; setState('jump', 900, 4); say(pickLine('srsEasy'), 1800); }
      return;
    }
    if (key === 'nihongo_srs_meta') {
      var a2 = safeJ(oldRaw) || {}, b2 = safeJ(newRaw) || {};
      var aS2 = a2.streakCurrent || 0, bS2 = b2.streakCurrent || 0;
      if (bS2 > aS2) {
        if (bS2 === 7 || bS2 === 30 || bS2 === 100) { setState('celebrate', 3200, 9); say({en: bS2 + '-day streak! 🏆', bn: bS2 + '-দিনের ধারা! 🏆'}, 3200); }
        else { setState('jump', 900, 4); say({en: bS2 + '-day streak! 🔥', bn: bS2 + '-দিনের ধারা! 🔥'}, 2200); }
      } else if (bS2 === 0 && aS2 > 0) { setState('sad', 1800, 3); say(pickLine('streakLost'), 2400); }
      return;
    }
    if (key === 'nihongo_quiz_history' || key === 'nihongo_kanji_quiz_history') {
      var a3 = safeJ(oldRaw) || [], b3 = safeJ(newRaw) || [];
      if (b3.length <= a3.length) return;
      var lastR = b3[b3.length - 1], tot = lastR.total || 100, pb = 0;
      a3.forEach(function (r) { if ((r.score || 0) > pb) pb = r.score || 0; });
      if ((lastR.score || 0) > pb && pb > 0) { setState('celebrate', 3000, 9); say(pickLine('newBest'), 2400); }
      else if ((lastR.score || 0) === tot && tot > 0) { setState('dance', 2600, 4); say(pickLine('perfect'), 2400); }
      else if ((lastR.score || 0) < tot * 0.6) { setState('sad', 1800, 3); say(pickLine('lowScore'), 2400); }
      return;
    }
    if (key === 'nihongo_placement_result') { setState('proud', 2400, 3); say({en: 'Placement done!', bn: 'প্লেসমেন্ট শেষ!'}, 2400); return; }
    if (key === 'nihongo_bookmarks') {
      var a4 = safeJ(oldRaw) || [], b4 = safeJ(newRaw) || [];
      if (b4.length > a4.length) { setState('wink', 1500, 2); say(pickLine('bookmarkAdd'), 1600); }
      else if (b4.length < a4.length) { setState('think', 1500, 1); say(pickLine('bookmarkDel'), 1600); }
      return;
    }
    if (key === 'nihongo_lang') { setState('wave', 1400, 3); say(pickLine('langChange'), 1600); }
  }

  /* ---- mount (restored original behavior) ---- */
  function findLabel() {
    var nodes = document.querySelectorAll('[data-en]');
    for (var i = 0; i < nodes.length; i++) {
      if (/today['’]s phrase/i.test(nodes[i].getAttribute('data-en') || '')) return nodes[i];
    }
    var w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
    while (w.nextNode()) {
      if (/today['’]s phrase|আজকের বাক্য/i.test(w.currentNode.nodeValue || '')) return w.currentNode.parentElement;
    }
  }
  function findAnchor() {
    var marked = document.querySelector('[data-slimo-anchor]');
    if (marked) return marked;
    var label = findLabel();
    if (!label) return null;
    var el = label;
    while (el.parentElement) {
      var p = el.parentElement;
      if (p === document.body || p.tagName === 'MAIN' || p.querySelector('h1')) break;
      el = p;
    }
  }
  function waitFor(find, found, timeoutMs, notFound) {
    var r = find();
    if (r) { found(r); return; }
    var done = false;
    var timer = null;
    var mo = new MutationObserver(function () {
      var x = find();
      if (x && !done) {
        done = true;
        clearTimeout(timer);
        mo.disconnect();
        found(x);
      }
    });
    if (document.body) {
      mo.observe(document.body, { childList: true, subtree: true });
    }
    timer = setTimeout(function () {
      if (!done) {
        done = true;
        mo.disconnect();
        if (typeof notFound === 'function') notFound();
      }
    }, timeoutMs || 6000);
  }
  var mounted = false;
  function doMount(anchor) {
    if (mounted) return; mounted = true;
    var phraseHost = document.querySelector('.hero__phrase');
    if (!phraseHost) return;
    build();
    var stage = phraseHost.querySelector('.slimo-playground');
    if (!stage) {
      stage = document.createElement('div');
      stage.className = 'slimo-playground';
      stage.setAttribute('aria-label', 'Slimo companion');
      phraseHost.appendChild(stage);
    }
    widget.classList.remove('slimo-widget--float');
    widget.classList.add('slimo-widget--playground');
    stage.appendChild(widget);

    // Active monkey-like jumping, swinging, waving, flipping, and napping strictly in right-side whitespace
    var moves = ['is-leap', 'is-swing', 'is-wave', 'is-leap', 'is-backflip', 'is-swing', 'is-nap'];
    var moods = ['joy', 'curious', 'celebrate', 'wink', 'proud', 'idle', 'sleepy'];
    var stepIdx = 0;
    var moveClasses = ['is-leap', 'is-swing', 'is-wave', 'is-backflip', 'is-nap', 'is-hop'];
    var runMonkeyMove = function (forceMove, forceMood, fromPointer) {
      if (reduceMotion || !stage.isConnected || (drag && !fromPointer) || menu.getAttribute('data-open') === 'true') return;
      moveClasses.forEach(function (c) { btn.classList.remove(c); });
      var maxX = Math.max(0, Math.min(20, (stage.clientWidth - 68) / 2));
      var x = forceMove ? 0 : Math.round((Math.random() * 2 - 1) * maxX);
      var y = forceMove === 'is-backflip' ? -28 : (forceMove === 'is-nap' ? 4 : -Math.round(Math.random() * 24));
      var move = forceMove || moves[stepIdx % moves.length];
      var mood = forceMood || moods[stepIdx % moods.length];
      stepIdx = (stepIdx + 1) % moves.length;
      void btn.offsetWidth;
      btn.style.setProperty('--slimo-x', x + 'px');
      btn.style.setProperty('--slimo-y', (move === 'is-nap' ? 2 : y) + 'px');
      btn.classList.add(move);
      setState(mood, 1300, 0);
    };
    setTimeout(function () { runMonkeyMove('is-leap', 'joy'); }, 350);
    setInterval(function () { runMonkeyMove(); }, 1350);
    btn.addEventListener('pointerdown', function (e) {
      if (reduceMotion || (e.pointerType === 'mouse' && e.button !== 0)) return;
      runMonkeyMove('is-backflip', 'celebrate', true);
    });
    var today = new Date().toISOString().slice(0, 10);
    if (prefs.lastSeenDay !== today && !STATIC) {
      var daysDiff = 0;
      if (prefs.lastSeenDay) {
        try { daysDiff = Math.floor((new Date(today) - new Date(prefs.lastSeenDay)) / 86400000); } catch (e) {}
      }
      prefs.lastSeenDay = today; savePrefs();
      if (daysDiff >= 3) { setState('wave', 2000, 3); say(pickLine('welcomeBack'), 2600); }
      else {
        var h = new Date().getHours();
        var gk = h < 12 ? 'greetMorning' : (h < 18 ? 'greetAfternoon' : 'greetEvening');
        setState('wave', 1800, 3); say(pickLine(gk), 2400);
      }
    }
    document.addEventListener('visibilitychange', function () { if (document.hidden) stop(); else start(); });
    try {
      new IntersectionObserver(function (en) { en[0].isIntersecting ? start() : stop(); }, { threshold: 0 }).observe(widget);
    } catch (e) { start(); }
    setFace('idle');
    if (!STATIC) start();
  }

  /* ---- public API ---- */
  function hide() { if (widget) widget.hidden = true; prefs.enabled = 0; savePrefs(); stop(); }
  function show() {
    prefs.enabled = 1;
    savePrefs();
    if (!widget) return;
    widget.hidden = false;
    start();
  }
  window.Slimo = {
    react: function (ev) {
      var h = {
        lessonComplete: function () { setState('celebrate', 3200, 9); },
        correct: function () { setState('joy', 1400, 3); },
        wrong: function () { setState('sad', 1600, 3); },
        celebrate: function () { setState('celebrate', 3200, 9); },
        dance: function () { setState('dance', 2400, 4); },
        jump: function () { setState('jump', 900, 4); },
        wave: function () { setState('wave', 1600, 3); },
        proud: function () { setState('proud', 2400, 3); }
      };
      if (h[ev]) try { h[ev](); } catch (e) {}
    },
    setState: setState,
    say: function (m, d) { say(m, d); },
    mute: function () { prefs.muted = 1; savePrefs(); },
    unmute: function () { prefs.muted = 0; savePrefs(); },
    show: show, hide: hide,
    set: function (n, d) { setState(n, d); },
    _state: function () { return curState; },
    _prefs: function () { return prefs; }
  };

  /* ---- boot ---- */
  function init() {
    var phraseHost = document.querySelector('.hero__phrase');
    if (!phraseHost) return;
    doMount(phraseHost);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
