(function () {
  'use strict';

  var COMMON_RADICALS = [
    '一', '丨', '丶', '丿', '乙', '亅', '二', '人', '亻', '儿', '入', '八', '力', '十', '口',
    '土', '士', '大', '女', '子', '宀', '寸', '小', '山', '工', '巾', '弓', '心', '忄', '手',
    '扌', '日', '月', '木', '水', '氵', '火', '灬', '犬', '犭', '王', '田', '目', '石', '示',
    '礻', '禾', '竹', '米', '糸', '言', '訁', '貝', '車', '辶', '金', '門', '雨', '食', '馬'
  ];

  function uiLang() {
    return document.documentElement.getAttribute('lang') === 'bn' ? 'bn' : 'en';
  }

  function t(en, bn) {
    return uiLang() === 'bn' ? bn : en;
  }

  function fillDictionaryQuery(ch) {
    var input = document.querySelector('#dc-input, input[type="search"], main input[type="text"]');
    if (!input) return;
    input.value = (input.value || '') + ch;
    input.dispatchEvent(new Event('input', { bubbles: true }));
    input.focus();
  }

  function mount() {
    if (document.getElementById('klt-panel')) return;
    var anchor = document.getElementById('dc-results');
    if (!anchor || !anchor.parentNode) return;

    var panel = document.createElement('section');
    panel.id = 'klt-panel';
    panel.className = 'klt-panel';
    panel.setAttribute('aria-label', t('Kanji lookup tools', 'কাঞ্জি খোঁজার টুলস'));
    panel.innerHTML =
      '<div class="klt-tabs" role="tablist">' +
        '<button type="button" class="klt-tab" role="tab" data-klt-tab="rad" aria-selected="true">' + t('Radical Picker', 'র‍্যাডিক্যাল পিকার') + '</button>' +
        '<button type="button" class="klt-tab" role="tab" data-klt-tab="draw" aria-selected="false">' + t('Handwriting Pad', 'হাতে লেখা প্যাড') + '</button>' +
      '</div>' +
      '<div id="klt-body-rad" class="klt-body">' +
        '<p class="klt-status">' + t('Tap a common radical to insert it into dictionary search.', 'ডিকশনারি সার্চে বসাতে যেকোনো সাধারণ র‍্যাডিক্যালে ট্যাপ করুন।') + '</p>' +
        '<div class="klt-rad-grid" lang="ja" dir="ltr">' +
          COMMON_RADICALS.map(function (r) {
            return '<button type="button" class="klt-rad-btn" data-klt-rad="' + r + '" aria-label="Insert radical ' + r + '">' + r + '</button>';
          }).join('') +
        '</div>' +
      '</div>' +
      '<div id="klt-body-draw" class="klt-body" hidden>' +
        '<div class="klt-pad-wrap">' +
          '<canvas id="klt-canvas" class="klt-canvas" width="240" height="240" aria-label="Kanji handwriting canvas"></canvas>' +
          '<div class="klt-actions">' +
            '<button type="button" id="klt-undo" class="klt-btn">' + t('Undo', 'আগের ধাপ') + '</button>' +
            '<button type="button" id="klt-clear" class="klt-btn">' + t('Clear', 'মুছুন') + '</button>' +
            '<span id="klt-strokes" class="klt-status">' + t('Strokes: 0', 'স্ট্রোক: 0') + '</span>' +
          '</div>' +
          '<p class="klt-status">' + t('Draw a kanji to count strokes and practice form before searching by radical or reading.', 'র‍্যাডিক্যাল বা উচ্চারণ দিয়ে খোঁজার আগে স্ট্রোক গুনে ও অনুশীলন করতে কাঞ্জি আঁকুন।') + '</p>' +
        '</div>' +
      '</div>';

    anchor.parentNode.insertBefore(panel, anchor);

    var tabButtons = panel.querySelectorAll('[data-klt-tab]');
    var bodyRad = document.getElementById('klt-body-rad');
    var bodyDraw = document.getElementById('klt-body-draw');
    tabButtons.forEach(function (btn) {
      btn.addEventListener('click', function () {
        var mode = btn.getAttribute('data-klt-tab');
        tabButtons.forEach(function (b) {
          b.setAttribute('aria-selected', b === btn ? 'true' : 'false');
        });
        bodyRad.hidden = mode !== 'rad';
        bodyDraw.hidden = mode !== 'draw';
      });
    });

    panel.querySelectorAll('[data-klt-rad]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        fillDictionaryQuery(btn.getAttribute('data-klt-rad') || '');
      });
    });

    var canvas = document.getElementById('klt-canvas');
    var strokesEl = document.getElementById('klt-strokes');
    var ctx = canvas && canvas.getContext ? canvas.getContext('2d') : null;
    if (!ctx) return;

    var strokes = [];
    var current = null;

    function getStrokeColor() {
      return getComputedStyle(document.documentElement).getPropertyValue('--ink').trim() || 'currentColor';
    }

    function redraw() {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = getStrokeColor();
      strokes.forEach(function (pts) {
        if (!pts.length) return;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        for (var i = 1; i < pts.length; i++) {
          ctx.lineTo(pts[i].x, pts[i].y);
        }
        ctx.stroke();
      });
      strokesEl.textContent = t('Strokes: ', 'স্ট্রোক: ') + strokes.length;
    }

    function pointFromEvent(e) {
      var rect = canvas.getBoundingClientRect();
      return {
        x: (e.clientX - rect.left) * (canvas.width / rect.width),
        y: (e.clientY - rect.top) * (canvas.height / rect.height)
      };
    }

    canvas.addEventListener('pointerdown', function (e) {
      canvas.setPointerCapture(e.pointerId);
      current = [pointFromEvent(e)];
      strokes.push(current);
      redraw();
    });

    canvas.addEventListener('pointermove', function (e) {
      if (!current) return;
      current.push(pointFromEvent(e));
      redraw();
    });

    function endStroke() {
      current = null;
    }
    canvas.addEventListener('pointerup', endStroke);
    canvas.addEventListener('pointercancel', endStroke);

    document.getElementById('klt-undo').addEventListener('click', function () {
      strokes.pop();
      redraw();
    });
    document.getElementById('klt-clear').addEventListener('click', function () {
      strokes = [];
      redraw();
    });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', mount, { once: true });
  } else {
    mount();
  }
})();
