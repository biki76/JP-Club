// js/progress-speaking.js — Unified speaking-time logger + Progress page widget (auto-synced via cloud.js)
(function () {
  'use strict';

  var LOGK = 'nihongo_speak_log';
  var METAK = 'nihongo_speak_meta';
  var lastSig = '';

  function lang() {
    try {
      var ui = localStorage.getItem('nihongo_ui_lang');
      if (ui === 'bn') return 'bn';
      if (ui && ui !== 'bn') return 'en';
      return localStorage.getItem('nihongo_lang') === 'bn' ? 'bn' : 'en';
    } catch (e) {
      return 'en';
    }
  }

  function T(en, bn) {
    return '<span data-en="' + en + '" data-bn="' + bn + '">' + (lang() === 'bn' ? bn : en) + '</span>';
  }

  function jget(k, def) {
    try {
      return JSON.parse(localStorage.getItem(k)) || def;
    } catch (e) {
      return def;
    }
  }

  function dayStr(d) {
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }

  function formatMinutes(sec) {
    var s = Math.max(0, Math.round(Number(sec) || 0));
    if (s === 0) return '0';
    if (s < 60) return '<1';
    return String(Math.floor(s / 60));
  }

  /* Shared logger used by shadowing.js and tutor-voice.js */
  function addSeconds(seconds) {
    var delta = Math.round(Number(seconds) || 0);
    if (delta <= 0) return;

    var lg = jget(LOGK, {});
    var meta = jget(METAK, {});
    var now = new Date();
    var today = dayStr(now);
    var yesterdayDate = new Date(now.getTime());
    yesterdayDate.setDate(yesterdayDate.getDate() - 1);
    var yesterday = dayStr(yesterdayDate);

    lg[today] = (Number(lg[today]) || 0) + delta;

    if (meta.streakLastDay !== today) {
      if (meta.streakLastDay === yesterday) {
        meta.streakCurrent = (Number(meta.streakCurrent) || 0) + 1;
      } else {
        meta.streakCurrent = 1;
      }
      meta.streakLastDay = today;
      meta.streakLongest = Math.max(Number(meta.streakLongest) || 0, meta.streakCurrent);
    }

    try {
      localStorage.setItem(LOGK, JSON.stringify(lg));
      localStorage.setItem(METAK, JSON.stringify(meta));
    } catch (e) {}

    window.dispatchEvent(new CustomEvent('jpclub:speaking-updated', { detail: { seconds: delta, today: today } }));
    render();
  }

  function render() {
    var main = document.querySelector('main.shell-main') || document.querySelector('main');
    if (!main || (location.pathname.split('/').pop() || '') !== 'progress.html') return;

    var lg = jget(LOGK, {});
    var meta = jget(METAK, {});
    var sig = (localStorage.getItem(LOGK) || '') + '|' + (localStorage.getItem(METAK) || '') + '|' + lang();
    if (sig === lastSig && document.getElementById('pg-speak')) return;
    lastSig = sig;

    var now = new Date();
    var t = dayStr(now);
    var y = new Date(now.getTime());
    y.setDate(y.getDate() - 1);
    var cur = (meta.streakLastDay === t || meta.streakLastDay === dayStr(y)) ? (meta.streakCurrent || 0) : 0;
    var longest = Math.max(meta.streakLongest || 0, cur);
    var total = 0;
    var k;
    for (k in lg) {
      if (Object.prototype.hasOwnProperty.call(lg, k)) total += Number(lg[k]) || 0;
    }

    var days = [];
    var max = 1;
    var i, d, s;
    for (i = 6; i >= 0; i--) {
      d = new Date();
      d.setDate(d.getDate() - i);
      s = Number(lg[dayStr(d)]) || 0;
      days.push({ d: d, s: s });
      if (s > max) max = s;
    }

    var letters = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];
    var bars = days.map(function (x) {
      var h = x.s ? Math.max(Math.round((x.s / max) * 100), 6) : 2;
      return '<div class="pg-speak__bar"><div class="pg-speak__track"><div class="pg-speak__fill" style="height:' + h + '%"></div></div><span>' + letters[x.d.getDay()] + '</span></div>';
    }).join('');

    var box = document.getElementById('pg-speak');
    if (!box) {
      box = document.createElement('section');
      box.id = 'pg-speak';
      box.className = 'pg-speak';
      main.appendChild(box);
    }

    box.innerHTML =
      '<h2>' + T('Speaking practice', '\u09B8\u09CD\u09AA\u09BF\u0995\u09BF\u0982 \u0985\u09A8\u09C1\u09B6\u09C0\u09B2\u09A8') + '</h2>' +
      '<div class="pg-speak__grid">' +
        '<div class="pg-speak__stat"><strong class="tabular-nums">' + formatMinutes(lg[t] || 0) + '</strong><span>' + T('min today', '\u09AE\u09BF\u09A8\u09BF\u099F \u0986\u099C') + '</span></div>' +
        '<div class="pg-speak__stat"><strong class="tabular-nums">' + cur + '</strong><span>' + T('day streak', '\u09A6\u09BF\u09A8\u09C7\u09B0 \u09A7\u09BE\u09B0\u09BE') + '</span></div>' +
        '<div class="pg-speak__stat"><strong class="tabular-nums">' + longest + '</strong><span>' + T('longest streak', '\u09B8\u09B0\u09CD\u09AC\u09CB\u099A\u09CD\u099A \u09A7\u09BE\u09B0\u09BE') + '</span></div>' +
        '<div class="pg-speak__stat"><strong class="tabular-nums">' + formatMinutes(total) + '</strong><span>' + T('min total', '\u09AE\u09BF\u09A8\u09BF\u099F \u09AE\u09CB\u099F') + '</span></div>' +
      '</div>' +
      '<div class="pg-speak__bars" aria-hidden="true">' + bars + '</div>' +
      '<a class="pg-speak__go" href="tutor.html">' + T('Practice speaking', '\u09B8\u09CD\u09AA\u09BF\u0995\u09BF\u0982 \u0985\u09A8\u09C1\u09B6\u09C0\u09B2\u09A8 \u0995\u09B0\u09C1\u09A8') + '</a>';
  }

  window.JPClubSpeakingLog = {
    addSeconds: addSeconds
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', render);
  } else {
    render();
  }
  setInterval(render, 4000);
  window.addEventListener('storage', render);
  window.addEventListener('storage:updated', render);
  window.addEventListener('sync:completed', render);
  window.addEventListener('languageChanged', render);
  document.addEventListener('ui:langchange', render);
})();
