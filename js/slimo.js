/* Slimo — compact engine. IIFE. Exposes window.Slimo. */
(function () {
  'use strict';
  if (window.__slimo_loaded__) return;
  window.__slimo_loaded__ = true;

  var _g, _s;
  try { _g = Storage.prototype.getItem; _s = Storage.prototype.setItem; }
  catch (e) { _g = _s = function () {}; }
  function readJ(k, f) { try { var v = _g.call(localStorage, k); return v ? JSON.parse(v) : f; } catch (e) { return f; } }
  function writeJ(k, v) { try { _s.call(localStorage, k, JSON.stringify(v)); } catch (e) {} }

  var PREFS = 'nihongo_slimo_prefs';
  var prefs = Object.assign({ enabled: 1, muted: 0, lastSeenDay: '', recent: [] }, readJ(PREFS, {}));
  function savePrefs() { writeJ(PREFS, prefs); }

  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);

  var widget, btn, bubble, bEn, bBn, menu, svg, bodyPath;
  var st = null, bt = null;
  var drag = null, pressT = null, lastTap = 0;
  var dOX = 0, dOY = 0;

  function Spring(k, c) { this.x = this.v = 0; this.k = k; this.c = c; }
  Spring.prototype.step = function (dt) {
    this.v += (-this.k * this.x - this.c * this.v) * dt;
    this.x += this.v * dt;
  };
  Spring.prototype.impulse = function (v) { this.v += v; };

  var sxS = new Spring(190, 14), syS = new Spring(190, 14);
  var lookX = 0, lookY = 0, lookTX = 0, lookTY = 0;
  var jumpY = 0, jumpV = 0, GRAV = 2400;

  var curState = 'idle', baseState = 'idle', curPr = 0, stateEndAt = 0;
  var lastBubbleAt = 0, lastActivity = performance.now(), lastAnswerAt = 0, correctStreak = 0;

  var FACE = {
    idle: 'idle', joy: 'joy', sad: 'sad', curious: 'curious',
    sleep: 'sleep', surprised: 'surprised', celebrate: 'celebrate',
    wink: 'wink', think: 'curious', poke: 'joy', wave: 'joy',
    dance: 'joy', jump: 'surprised', cheer: 'joy'
  };
  var PRIORITY = {
    idle: 0, think: 1, sleep: 1, wink: 2, joy: 3, sad: 3,
    surprised: 3, dance: 4, jump: 4, celebrate: 9, poke: 2, wave: 3, cheer: 3
  };

  var ANCHORS = [
    {x:215,y:150},{x:275,y:170},{x:320,y:212},{x:348,y:265},
    {x:360,y:310},{x:305,y:328},{x:255,y:333},{x:200,y:331},
    {x:145,y:333},{x:95,y:328},{x:40,y:310},{x:52,y:260},
    {x:80,y:205},{x:130,y:168}
  ];
  var BX = 200, BY = 332, N = ANCHORS.length;
  var aK = [130,140,150,160,170,190,200,200,200,190,170,160,150,140];
  var aC = [ 9, 10, 10, 11, 12, 13, 14, 14, 14, 13, 12, 11, 10, 10];
  var aS = [];
  for (var ai = 0; ai < N; ai++) aS.push({dx: new Spring(aK[ai], aC[ai]), dy: new Spring(aK[ai], aC[ai])});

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

  var SVG = [
    '<svg class="slimo-svg" viewBox="0 0 400 400" aria-hidden="true" focusable="false">',
      '<defs><clipPath id="slimo-body-clip"><path d=""/></clipPath></defs>',
      '<ellipse class="slimo-ground" cx="200" cy="356" rx="118" ry="14"/>',
      '<g class="slimo-antenna">',
        '<path class="slimo-body" d="M215 150 C215 130 210 110 215 96"/>',
        '<g class="slimo-antenna-blob">',
          '<ellipse class="slimo-body" cx="215" cy="66" rx="34" ry="40" transform="rotate(-18 215 66)"/>',
          '<ellipse class="slimo-hi" cx="203" cy="52" rx="10" ry="7" transform="rotate(-25 203 52)"/>',
          '<circle class="slimo-hi-strong" cx="208" cy="49" r="3"/>',
        '</g>',
        '<text class="slimo-text slimo-q-mark" x="215" y="98" text-anchor="middle" font-size="52">?</text>',
      '</g>',
      '<path class="slimo-body slimo-body-path" d=""/>',
      '<g clip-path="url(#slimo-body-clip)">',
        '<ellipse class="slimo-dark" cx="310" cy="322" rx="220" ry="130"/>',
        '<path class="slimo-rim" d="M 60 250 Q 80 165 200 148 Q 275 152 320 208"/>',
      '</g>',
      '<ellipse class="slimo-hi" cx="120" cy="220" rx="22" ry="12" transform="rotate(-30 120 220)"/>',
      '<circle class="slimo-hi" cx="100" cy="248" r="5"/>',
      '<ellipse class="slimo-hi-strong" cx="158" cy="186" rx="4" ry="3" opacity=".55"/>',
      '<g class="slimo-faces">',
        '<g class="slimo-face slimo-face--idle">',
          '<g class="slimo-eyes-look">',
            '<ellipse class="slimo-eye" cx="155" cy="240" rx="14" ry="20"/>',
            '<ellipse class="slimo-eye" cx="245" cy="240" rx="14" ry="20"/>',
            '<circle class="slimo-eye-hi" cx="159" cy="232" r="5.5"/>',
            '<circle class="slimo-eye-hi" cx="249" cy="232" r="5.5"/>',
          '</g>',
          '<ellipse class="slimo-blush" cx="122" cy="272" rx="14" ry="9"/>',
          '<ellipse class="slimo-blush" cx="278" cy="272" rx="14" ry="9"/>',
          '<path class="slimo-mouth" d="M188 282 Q200 278 212 282 Q212 298 200 298 Q188 298 188 282Z"/>',
          '<ellipse class="slimo-tongue" cx="200" cy="292" rx="7" ry="5"/>',
        '</g>',
        '<g class="slimo-face slimo-face--joy">',
          '<path class="slimo-stroke" d="M142 240 L162 250 L142 262"/>',
          '<path class="slimo-stroke" d="M258 240 L238 250 L258 262"/>',
          '<ellipse class="slimo-blush" cx="122" cy="272" rx="14" ry="9"/>',
          '<ellipse class="slimo-blush" cx="278" cy="272" rx="14" ry="9"/>',
          '<path class="slimo-mouth" d="M182 278 Q200 272 218 278 Q220 300 200 302 Q180 300 182 278Z"/>',
          '<ellipse class="slimo-tongue" cx="200" cy="296" rx="8" ry="5"/>',
        '</g>',
        '<g class="slimo-face slimo-face--sad">',
          '<path class="slimo-stroke-thin" d="M138 232 L162 226"/>',
          '<path class="slimo-stroke-thin" d="M262 232 L238 226"/>',
          '<ellipse class="slimo-eye" cx="155" cy="246" rx="13" ry="15" transform="rotate(-12 155 246)"/>',
          '<ellipse class="slimo-eye" cx="245" cy="246" rx="13" ry="15" transform="rotate(12 245 246)"/>',
          '<ellipse class="slimo-blush" cx="122" cy="274" rx="13" ry="8"/>',
          '<ellipse class="slimo-blush" cx="278" cy="274" rx="13" ry="8"/>',
          '<path class="slimo-stroke-thin" d="M186 294 Q200 286 214 294"/>',
        '</g>',
        '<g class="slimo-face slimo-face--curious">',
          '<g class="slimo-eyes-look">',
            '<ellipse class="slimo-eye" cx="155" cy="242" rx="12" ry="18"/>',
            '<ellipse class="slimo-eye" cx="245" cy="238" rx="10" ry="15"/>',
            '<circle class="slimo-eye-hi" cx="159" cy="234" r="5"/>',
            '<circle class="slimo-eye-hi" cx="248" cy="232" r="4"/>',
          '</g>',
          '<ellipse class="slimo-blush" cx="122" cy="272" rx="13" ry="8"/>',
          '<ellipse class="slimo-blush" cx="278" cy="272" rx="13" ry="8"/>',
          '<path class="slimo-stroke-thin" d="M186 288 Q200 282 214 288"/>',
        '</g>',
        '<g class="slimo-face slimo-face--sleep">',
          '<path class="slimo-stroke-thin" d="M138 246 L172 246"/>',
          '<path class="slimo-stroke-thin" d="M228 246 L262 246"/>',
          '<ellipse class="slimo-blush" cx="122" cy="272" rx="12" ry="8"/>',
          '<ellipse class="slimo-blush" cx="278" cy="272" rx="12" ry="8"/>',
          '<ellipse class="slimo-mouth" cx="200" cy="290" rx="6" ry="7"/>',
        '</g>',
        '<g class="slimo-face slimo-face--surprised">',
          '<circle class="slimo-eye" cx="155" cy="240" r="17"/>',
          '<circle class="slimo-eye" cx="245" cy="240" r="17"/>',
          '<circle class="slimo-eye-hi" cx="150" cy="234" r="5.5"/>',
          '<circle class="slimo-eye-hi" cx="240" cy="234" r="5.5"/>',
          '<ellipse class="slimo-mouth" cx="200" cy="292" rx="10" ry="13"/>',
        '</g>',
        '<g class="slimo-face slimo-face--wink">',
          '<path class="slimo-stroke" d="M142 244 Q155 236 168 244"/>',
          '<ellipse class="slimo-eye" cx="245" cy="240" rx="14" ry="20"/>',
          '<circle class="slimo-eye-hi" cx="249" cy="232" r="5.5"/>',
          '<ellipse class="slimo-blush" cx="122" cy="272" rx="14" ry="9"/>',
          '<ellipse class="slimo-blush" cx="278" cy="272" rx="14" ry="9"/>',
          '<path class="slimo-stroke-thin" d="M184 282 Q200 296 216 282"/>',
        '</g>',
        '<g class="slimo-face slimo-face--celebrate">',
          '<path class="slimo-stroke" d="M142 240 L162 250 L142 262"/>',
          '<path class="slimo-stroke" d="M258 240 L238 250 L258 262"/>',
          '<ellipse class="slimo-blush" cx="122" cy="272" rx="14" ry="9"/>',
          '<ellipse class="slimo-blush" cx="278" cy="272" rx="14" ry="9"/>',
          '<path class="slimo-mouth" d="M182 278 Q200 272 218 278 Q220 300 200 302 Q180 300 182 278Z"/>',
          '<text class="slimo-text" x="308" y="200" font-size="40">!</text>',
        '</g>',
      '</g>',
      '<g class="slimo-zzz">',
        '<text class="slimo-text slimo-z slimo-z1" x="270" y="120" font-size="20">Z</text>',
        '<text class="slimo-text slimo-z slimo-z2" x="296" y="96" font-size="26">Z</text>',
        '<text class="slimo-text slimo-z slimo-z3" x="324" y="68" font-size="34">Z</text>',
      '</g>',
    '</svg>'
  ].join('');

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
    srsDone: [{en:'Session done!',bn:'সেশন শেষ!'},{en:'All caught up!',bn:'সব শেষ!'}],
    streakUp: [{en:'Streak! 🔥',bn:'ধারা! 🔥'},{en:'Day after day!',bn:'দিনের পর দিন!'}],
    streakLost: [{en:'Fresh start! 💪',bn:'নতুন শুরু! 💪'},{en:'Today counts!',bn:'আজকের দিনও গোনে!'}],
    newBest: [{en:'New best! 🏅',bn:'নতুন সেরা! 🏅'},{en:'Record broken!',bn:'রেকর্ড ভাঙা!'}],
    lowScore: [{en:'Try again!',bn:'আবার চেষ্টা!'},{en:'Next one’s yours!',bn:'পরেরটা তোমার!'}],
    perfect: [{en:'Perfect! 🌟',bn:'পারফেক্ট! 🌟'},{en:'100%!',bn:'১০০%!'}],
    bookmarkAdd: [{en:'Saved! 📌',bn:'সেভ! 📌'},{en:'Bookmarked!',bn:'বুকমার্ক!'}],
    bookmarkDel: [{en:'Removed.',bn:'সরানো হলো।'},{en:'Un-bookmarked.',bn:'আনবুকমার্ক।'}],
    langChange: [{en:'Language switched!',bn:'ভাষা বদলেছে!'},{en:'Let’s learn!',bn:'শেখা যাক!'}],
    poke: [{en:'Boop!',bn:'বুপ!'},{en:'Eep!',bn:'ইক!'},{en:'Hello!',bn:'হ্যালো!'}],
    yawn: [{en:'Yawwwn…',bn:'হাই…'},{en:'So sleepy…',bn:'ঘুম পাচ্ছে…'}],
    wake: [{en:'Oh! I’m up!',bn:'ও! জেগে গেছি!'},{en:'Huh?!',bn:'কী?!'}]
  };

  function pickLine(k) {
    var p = LINES[k]; if (!p || !p.length) return null;
    var r = prefs.recent || [], avail = [];
    for (var i = 0; i < p.length; i++) if (r.indexOf(k + ':' + i) < 0) avail.push(i);
    if (!avail.length) for (var j = 0; j < p.length; j++) avail.push(j);
    var idx = avail[Math.floor(Math.random() * avail.length)];
    r.unshift(k + ':' + idx); prefs.recent = r.slice(0, 10); savePrefs();
    return p[idx];
  }

  function build() {
    widget = document.createElement('div');
    widget.className = 'slimo-widget';
    widget.setAttribute('role', 'region');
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

    widget.appendChild(bubble);
    widget.appendChild(btn);
    widget.appendChild(menu);

    svg = btn.querySelector('svg');
    bodyPath = svg.querySelector('.slimo-body-path');
    bindPointer();
    bindKeyboard();

    if (document.querySelector('.shell-bottomnav, [data-bottom-nav]')) widget.classList.add('slimo-widget--above-nav');
  }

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
      lookTX = Math.max(-1, Math.min(1, (e.clientX - cx) / (r.width * 1.6))) * 10;
      lookTY = Math.max(-1, Math.min(1, (e.clientY - cy) / (r.height * 1.6))) * 8;
      lastActivity = performance.now();
      if (!drag) return;
      var dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (Math.abs(dx) > 4 || Math.abs(dy) > 4) {
        drag.moved = true; clearTimeout(pressT);
        dOX = dx * 0.45; dOY = dy * 0.45;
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
      var k = 1 - (BY - ANCHORS[i].y) / (BY - 100);
      var fv = (Math.random() * 2 - 1) * amt * 60 * k;
      aS[i].dx.impulse(fv); aS[i].dy.impulse(-Math.abs(fv) * 0.6);
    }
  }
  function doJump(force) {
    if (reduceMotion) return;
    squash(1.0);
    setTimeout(function () { if (jumpY === 0) { jumpV = -force; syS.impulse(6); } }, 90);
  }

  var running = false, rafId = 0, lastT = 0;
  var idleT = null, idleYawned = false;

  function start() {
    if (running) return;
    running = true; lastT = performance.now();
    rafId = requestAnimationFrame(frame);
  }
  function stop() { running = false; cancelAnimationFrame(rafId); }

  function frame(now) {
    if (!running) return;
    var dt = Math.min(0.05, (now - lastT) / 1000);
    lastT = now;
    update(dt, now);
    rafId = requestAnimationFrame(frame);
  }

  function update(dt, now) {
    var slow = (curState === 'sleep' || curState === 'idle' && now - lastActivity > 20000);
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

    var sX = 1 + sxS.x * 0.02;
    sX = 1 + (sX - 1) * 0.55;
    var sY = 1 - (sX - 1) * 0.8;

    var pts = new Array(N);
    for (var i = 0; i < N; i++) {
      var a = ANCHORS[i];
      aS[i].dx.step(dt); aS[i].dy.step(dt);
      var yt = (BY - a.y) / (BY - 100);
      var bX = 1 + (sX - 1) * yt;
      var bY = 1 + (sY - 1) * yt * breath;
      pts[i] = {
        x: BX + (a.x - BX) * bX + aS[i].dx.x + dOX,
        y: BY + (a.y - BY) * bY + aS[i].dy.x + dOY + jumpY
      };
    }
    bodyPath.setAttribute('d', buildPath(pts));

    var eyes = svg.querySelectorAll('.slimo-eyes-look');
    for (var e = 0; e < eyes.length; e++) eyes[e].setAttribute('transform', 'translate(' + lookX.toFixed(2) + ' ' + lookY.toFixed(2) + ')');

    var sh = svg.querySelector('.slimo-ground');
    if (sh) {
      var t2 = Math.max(0, -jumpY) / 300;
      var sc = 1 - Math.min(0.45, t2);
      sh.setAttribute('transform', 'translate(200 356) scale(' + sc.toFixed(3) + ' 1) translate(-200 -356)');
    }

    if (!idleT) scheduleIdle();
    checkIdle(now);
  }

  function scheduleIdle() {
    idleT = setTimeout(function () {
      idleT = null;
      if (!running || document.hidden) return;
      if (curState === 'idle') {
        var r = Math.random();
        if (r < 0.3) { lookTX = (Math.random() * 2 - 1) * 8; lookTY = (Math.random() * 2 - 1) * 5; setTimeout(function () { lookTX = lookTY = 0; }, 900); }
        else if (r < 0.55 && !reduceMotion) jumpV = -180;
        else doBlink();
      }
    }, 4500 + Math.random() * 6000);
  }

  function doBlink() {
    var g = svg.querySelectorAll('.slimo-eyes-look');
    for (var i = 0; i < g.length; i++) {
      (function (gg) {
        gg.classList.add('slimo-blink');
        setTimeout(function () { gg.classList.remove('slimo-blink'); }, 220);
      })(g[i]);
    }
    if (Math.random() < 0.18) setTimeout(doBlink, 180);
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

  var _origSet = _s;
  try {
    Storage.prototype.setItem = function (key, value) {
      var old = null; try { old = _g.call(this, key); } catch (e) {}
      var r = _origSet.call(this, key, value);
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
      if (bC > aC) {
        setState('celebrate', 3200, 9);
        say({ en: 'Lesson complete! 🎉', bn: 'লেসন শেষ! 🎉' }, 3200);
      } else if ((b.currentLessonProgress || 0) > (a.currentLessonProgress || 0)) {
        setState('joy', 1400, 3); say(pickLine('progressTick'), 1800);
      }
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
        if (bS2 === 7 || bS2 === 30 || bS2 === 100) { setState('celebrate', 3200, 9); say({ en: bS2 + '-day streak! 🏆', bn: bS2 + '-দিনের ধারা! 🏆' }, 3200); }
        else { setState('jump', 900, 4); say({ en: bS2 + '-day streak! 🔥', bn: bS2 + '-দিনের ধারা! 🔥' }, 2200); }
      } else if (bS2 === 0 && aS2 > 0) { setState('sad', 1800, 3); say(pickLine('streakLost'), 2400); }
      return;
    }
    if (key === 'nihongo_quiz_history' || key === 'nihongo_kanji_quiz_history') {
      var a3 = safeJ(oldRaw) || [], b3 = safeJ(newRaw) || [];
      if (b3.length <= a3.length) return;
      var lastR = b3[b3.length - 1], tot = lastR.total || 100, prevBest = 0;
      a3.forEach(function (r) { if ((r.score || 0) > prevBest) prevBest = r.score || 0; });
      if ((lastR.score || 0) > prevBest && prevBest > 0) { setState('celebrate', 3000, 9); say(pickLine('newBest'), 2400); }
      else if ((lastR.score || 0) === tot && tot > 0) { setState('dance', 2600, 4); say(pickLine('perfect'), 2400); }
      else if ((lastR.score || 0) < tot * 0.6) { setState('sad', 1800, 3); say(pickLine('lowScore'), 2400); }
      return;
    }
    if (key === 'nihongo_placement_result') { setState('joy', 2400, 3); say({ en: 'Placement done!', bn: 'প্লেসমেন্ট শেষ!' }, 2400); return; }
    if (key === 'nihongo_bookmarks') {
      var a4 = safeJ(oldRaw) || [], b4 = safeJ(newRaw) || [];
      if (b4.length > a4.length) { setState('wink', 1500, 2); say(pickLine('bookmarkAdd'), 1600); }
      else if (b4.length < a4.length) { setState('think', 1500, 1); say(pickLine('bookmarkDel'), 1600); }
      return;
    }
    if (key === 'nihongo_lang') { setState('wave', 1400, 3); say(pickLine('langChange'), 1600); }
  }

  function hide() { if (widget) widget.hidden = true; prefs.enabled = 0; savePrefs(); stop(); }
  function show() { if (widget) widget.hidden = false; prefs.enabled = 1; savePrefs(); start(); }

  var mounted = false, visIO = null;
  function mount() {
    if (mounted) return; mounted = true;
    build(); document.body.appendChild(widget);
    try { visIO = new IntersectionObserver(function (en) { en[0].isIntersecting ? start() : stop(); }, { threshold: 0 }); visIO.observe(widget); }
    catch (e) { start(); }
    document.addEventListener('visibilitychange', function () { document.hidden ? stop() : start(); });
    var today = new Date().toISOString().slice(0, 10);
    if (prefs.lastSeenDay !== today) {
      var h = new Date().getHours();
      var gk = h < 12 ? 'greetMorning' : (h < 18 ? 'greetAfternoon' : 'greetEvening');
      prefs.lastSeenDay = today; savePrefs();
      setState('wave', 1800, 3); say(pickLine(gk), 2400);
    }
    setState('idle', 0, 0);
    start();
  }

  window.Slimo = {
    react: function (ev) {
      var h = {
        lessonComplete: function () { setState('celebrate', 3200, 9); say({ en: 'Lesson complete! 🎉', bn: 'লেসন শেষ! 🎉' }); },
        correct: function () { setState('joy', 1400, 3); say({ en: 'Correct! ✓', bn: 'সঠিক! ✓' }); },
        wrong: function () { setState('sad', 1600, 3); say({ en: 'Not quite.', bn: 'একদম না।' }); },
        celebrate: function () { setState('celebrate', 3200, 9); },
        dance: function () { setState('dance', 2400, 4); },
        jump: function () { setState('jump', 900, 4); },
        wave: function () { setState('wave', 1600, 3); },
        proud: function () { setState('joy', 2400, 3); }
      };
      if (h[ev]) try { h[ev](); } catch (e) {}
    },
    setState: setState,
    say: function (m, d) { say(m, d); },
    mute: function () { prefs.muted = 1; savePrefs(); },
    unmute: function () { prefs.muted = 0; savePrefs(); },
    show: show, hide: hide,
    set: function (n, d) { setState(n, d); },
    _state: function () { return curState; }
  };

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount);
  else mount();
})();
