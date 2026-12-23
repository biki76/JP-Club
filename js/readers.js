(function () {
  'use strict';

  const STORAGE_KEY = 'jpclub_readers_progress';
  const PREFS_KEY = 'jpclub_prefs';

  const state = {
    tab: 'readers',
    level: 'all',
    readers: [],
    bridgeIndex: [],
    bridgeCache: {},
    activeItem: null,
    activeKind: null,
    showTranslation: true,
    progress: loadProgress(),
    playingIdx: -1,
    isPlayingAll: false,
    playToken: 0
  };

  const els = {
    pill: document.getElementById('rd-progress-pill'),
    tabs: Array.from(document.querySelectorAll('.rd-tab')),
    filters: document.getElementById('rd-filters'),
    chips: Array.from(document.querySelectorAll('.rd-chip')),
    list: document.getElementById('rd-list'),
    detail: document.getElementById('rd-detail')
  };

  function loadProgress() {
    try {
      const p = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
      return {
        readReaders: Array.isArray(p.readReaders) ? p.readReaders : [],
        doneBridge: Array.isArray(p.doneBridge) ? p.doneBridge : []
      };
    } catch (_) {
      return { readReaders: [], doneBridge: [] };
    }
  }

  function saveProgress() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
    updatePill();
  }

  function isBn() {
    return (document.documentElement.lang ||
      localStorage.getItem('jpclub_lang') ||
      localStorage.getItem('ui_lang') || 'en').startsWith('bn');
  }

  function getRate() {
    try {
      const p = JSON.parse(localStorage.getItem(PREFS_KEY) || '{}');
      return Number(p.audioRate) || 1.0;
    } catch (_) {
      return 1.0;
    }
  }

  function prefersReducedMotion() {
    return Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }

  function updatePlayAllButton() {
    const btn = document.getElementById('rd-play-all');
    if (!btn) return;
    const bn = isBn();
    if (state.isPlayingAll) {
      btn.className = 'rd-btn rd-btn-stop';
      btn.setAttribute('aria-pressed', 'true');
      btn.removeAttribute('data-en');
      btn.removeAttribute('data-bn');
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:5px;flex-shrink:0" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="2"/></svg><span data-en="Stop" data-bn="থামান">' + (bn ? 'থামান' : 'Stop') + '</span>';
    } else {
      btn.className = 'rd-btn rd-btn-primary';
      btn.setAttribute('aria-pressed', 'false');
      btn.removeAttribute('data-en');
      btn.removeAttribute('data-bn');
      btn.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:5px;flex-shrink:0" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg><span data-en="Play All" data-bn="পুরোটা শুনুন">' + (bn ? 'পুরোটা শুনুন' : 'Play All') + '</span>';
    }
  }

  function syncPlayingHighlight(shouldScroll) {
    const cards = els.detail.querySelectorAll('.rd-sentence');
    cards.forEach(function (card, idx) {
      const active = idx === state.playingIdx;
      card.classList.toggle('is-playing', active);
      if (active) {
        card.setAttribute('aria-current', 'true');
        if (shouldScroll) {
          card.scrollIntoView({
            behavior: prefersReducedMotion() ? 'auto' : 'smooth',
            block: 'center'
          });
        }
      } else {
        card.removeAttribute('aria-current');
      }
    });
    updatePlayAllButton();
  }

  function stopPlayback() {
    state.playToken += 1;
    state.playingIdx = -1;
    state.isPlayingAll = false;
    if ('speechSynthesis' in window) {
      try { window.speechSynthesis.cancel(); } catch (_) {}
    }
    syncPlayingHighlight(false);
  }

  function speakUtterance(text, token, onDone) {
    if (!text || !('speechSynthesis' in window)) {
      onDone();
      return;
    }
    try { window.speechSynthesis.cancel(); } catch (_) {}
    const u = new SpeechSynthesisUtterance(text);
    u.lang = 'ja-JP';
    u.rate = getRate();
    const finish = function () {
      if (token !== state.playToken) return;
      onDone();
    };
    u.onend = finish;
    u.onerror = finish;
    window.speechSynthesis.speak(u);
  }

  function playSingleSentence(idx) {
    if (!state.activeItem || !Array.isArray(state.activeItem.sentences)) return;
    const s = state.activeItem.sentences[idx];
    if (!s) return;
    stopPlayback();
    const token = state.playToken;
    state.playingIdx = idx;
    state.isPlayingAll = false;
    syncPlayingHighlight(true);
    speakUtterance(s.jp, token, function () {
      state.playingIdx = -1;
      syncPlayingHighlight(false);
    });
  }

  function playAllSequence(startIdx) {
    if (!state.activeItem || !Array.isArray(state.activeItem.sentences)) return;
    const list = state.activeItem.sentences;
    if (!list.length) return;

    stopPlayback();
    const token = state.playToken;
    state.isPlayingAll = true;

    function step(idx) {
      if (token !== state.playToken) return;
      if (idx >= list.length) {
        state.playingIdx = -1;
        state.isPlayingAll = false;
        syncPlayingHighlight(false);
        return;
      }
      state.playingIdx = idx;
      syncPlayingHighlight(true);
      speakUtterance(list[idx].jp, token, function () {
        setTimeout(function () { step(idx + 1); }, 260);
      });
    }

    step(startIdx || 0);
  }

  function updatePill() {
    const done = state.progress.readReaders.length + state.progress.doneBridge.length;
    const total = (state.readers.length || 50) + (state.bridgeIndex.length || 24);
    els.pill.textContent = done + ' / ' + total;
  }

  function isDone(kind, id) {
    const arr = kind === 'bridge' ? state.progress.doneBridge : state.progress.readReaders;
    return arr.indexOf(id) !== -1;
  }

  function toggleDone(kind, id) {
    const arr = kind === 'bridge' ? state.progress.doneBridge : state.progress.readReaders;
    const idx = arr.indexOf(id);
    if (idx === -1) arr.push(id);
    else arr.splice(idx, 1);
    saveProgress();
  }

  function showList() {
    stopPlayback();
    state.activeItem = null;
    state.activeKind = null;
    els.detail.hidden = true;
    els.list.hidden = false;
    els.filters.hidden = state.tab !== 'readers';
    renderList();
  }

  function renderList() {
    const bn = isBn();
    els.list.innerHTML = '';

    const items = state.tab === 'readers'
      ? state.readers.filter(function (r) { return state.level === 'all' || r.level === state.level; })
      : state.bridgeIndex;

    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'rd-empty';
      empty.textContent = state.tab === 'bridge'
        ? (bn ? 'ইন্টারমিডিয়েট ব্রিজ ডেটা এখনো লোড হয়নি।' : 'Intermediate Bridge lessons not loaded yet.')
        : (bn ? 'কোনো রিডার পাওয়া যায়নি।' : 'No readers found.');
      els.list.appendChild(empty);
      return;
    }

    const frag = document.createDocumentFragment();
    items.forEach(function (item) {
      const done = isDone(state.tab, item.id);
      const card = document.createElement('button');
      card.type = 'button';
      card.className = 'rd-card' + (done ? ' is-done' : '');

      const top = document.createElement('div');
      top.className = 'rd-card-top';
      const badge = document.createElement('span');
      badge.className = 'rd-badge';
      badge.textContent = (item.level || 'N4→N3') + ' · #' + item.num;
      top.appendChild(badge);
      if (done) {
        const tag = document.createElement('span');
        tag.className = 'rd-done-tag';
        tag.textContent = bn ? '✓ সম্পন্ন' : '✓ Done';
        top.appendChild(tag);
      }

      const jp = document.createElement('div');
      jp.className = 'rd-card-jp';
      jp.textContent = item.title_jp;

      const sub = document.createElement('div');
      sub.className = 'rd-card-sub';
      sub.textContent = bn ? item.title_bn : item.title_en;

      card.appendChild(top);
      card.appendChild(jp);
      card.appendChild(sub);

      card.addEventListener('click', function () {
        if (state.tab === 'readers') openDetail('readers', item);
        else openBridgeLesson(item);
      });
      frag.appendChild(card);
    });
    els.list.appendChild(frag);
  }

  async function openBridgeLesson(meta) {
    if (state.bridgeCache[meta.id]) {
      openDetail('bridge', state.bridgeCache[meta.id]);
      return;
    }
    try {
      const r = await fetch('data/bridge/' + meta.file);
      const full = await r.json();
      state.bridgeCache[meta.id] = full;
      openDetail('bridge', full);
    } catch (_) {
      showList();
    }
  }

  function openDetail(kind, item) {
    stopPlayback();
    state.activeKind = kind;
    state.activeItem = item;
    els.list.hidden = true;
    els.filters.hidden = true;
    els.detail.hidden = false;
    renderDetail();
    window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' });
  }

  function renderDetail() {
    const item = state.activeItem;
    const kind = state.activeKind;
    if (!item) return;
    const bn = isBn();
    const done = isDone(kind, item.id);

    els.detail.innerHTML = '';

    const bar = document.createElement('div');
    bar.className = 'rd-detail-bar';

    const backBtn = document.createElement('button');
    backBtn.type = 'button';
    backBtn.className = 'rd-btn';
    backBtn.setAttribute('data-en', '← Back to list');
    backBtn.setAttribute('data-bn', '← তালিকায় ফিরুন');
    backBtn.textContent = bn ? '← তালিকায় ফিরুন' : '← Back to list';
    backBtn.addEventListener('click', showList);

    const actions = document.createElement('div');
    actions.style.display = 'flex';
    actions.style.gap = 'var(--s-2)';
    actions.style.flexWrap = 'wrap';

    const playAll = document.createElement('button');
    playAll.id = 'rd-play-all';
    playAll.type = 'button';
    playAll.className = 'rd-btn rd-btn-primary';
    playAll.addEventListener('click', function () {
      if (state.isPlayingAll) stopPlayback();
      else playAllSequence(0);
    });

    const trBtn = document.createElement('button');
    trBtn.type = 'button';
    trBtn.className = 'rd-btn';
    trBtn.setAttribute('data-en', state.showTranslation ? 'Hide Translation' : 'Show Translation');
    trBtn.setAttribute('data-bn', state.showTranslation ? 'অনুবাদ লুকান' : 'অনুবাদ দেখুন');
    trBtn.textContent = state.showTranslation
      ? (bn ? 'অনুবাদ লুকান' : 'Hide Translation')
      : (bn ? 'অনুবাদ দেখুন' : 'Show Translation');
    trBtn.addEventListener('click', function () {
      state.showTranslation = !state.showTranslation;
      renderDetail();
    });

    const doneBtn = document.createElement('button');
    doneBtn.type = 'button';
    doneBtn.className = 'rd-btn' + (done ? ' rd-btn-done' : '');
    doneBtn.setAttribute('data-en', done ? '✓ Completed' : 'Mark Completed');
    doneBtn.setAttribute('data-bn', done ? '✓ পড়া হয়েছে' : 'সম্পন্ন চিহ্নিত করুন');
    doneBtn.textContent = done
      ? (bn ? '✓ পড়া হয়েছে' : '✓ Completed')
      : (bn ? 'সম্পন্ন চিহ্নিত করুন' : 'Mark Completed');
    doneBtn.addEventListener('click', function () {
      toggleDone(kind, item.id);
      renderDetail();
    });

    actions.appendChild(playAll);
    actions.appendChild(trBtn);
    actions.appendChild(doneBtn);
    bar.appendChild(backBtn);
    bar.appendChild(actions);
    els.detail.appendChild(bar);

    const head = document.createElement('div');
    const h2 = document.createElement('h2');
    h2.className = 'rd-detail-title';
    h2.textContent = item.title_jp;
    const sub = document.createElement('p');
    sub.className = 'rd-detail-sub';
    sub.textContent = (item.level || 'N4→N3') + ' · #' + item.num + ' — ' + (bn ? item.title_bn : item.title_en);
    head.appendChild(h2);
    head.appendChild(sub);
    els.detail.appendChild(head);

    if (item.grammar_focus) {
      const sov = document.createElement('div');
      sov.className = 'rd-sov-box';
      sov.textContent = bn
        ? 'ব্যাকরণ ফোকাস (' + item.grammar_focus.pattern + '): ' + item.grammar_focus.note_bn
        : 'Grammar Focus (' + item.grammar_focus.pattern + '): ' + item.grammar_focus.note_en;
      els.detail.appendChild(sov);
    }

    (item.sentences || []).forEach(function (s, idx) {
      const box = document.createElement('div');
      box.className = 'rd-sentence';
      box.dataset.idx = String(idx);

      const badge = document.createElement('span');
      badge.className = 'rd-playing-badge';
      badge.removeAttribute('data-en');
      badge.removeAttribute('data-bn');
      badge.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;margin-right:5px;flex-shrink:0" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg><span data-en="Playing" data-bn="চলছে">' + (bn ? 'চলছে' : 'Playing') + '</span>';
      box.appendChild(badge);

      const top = document.createElement('div');
      top.className = 'rd-sentence-top';

      const textWrap = document.createElement('div');
      const jp = document.createElement('div');
      jp.className = 'rd-jp';
      jp.setAttribute('dir', 'ltr');
      jp.setAttribute('lang', 'ja');
      jp.textContent = s.jp;
      textWrap.appendChild(jp);
      const normJp = String(s.jp || '').replace(/\s+/g, '');
      const normFuri = String(s.furi || '').replace(/\s+/g, '');
      if (normFuri && normFuri !== normJp) {
        const furi = document.createElement('div');
        furi.className = 'rd-furi furi';
        furi.setAttribute('dir', 'ltr');
        furi.setAttribute('lang', 'ja');
        furi.textContent = s.furi;
        textWrap.appendChild(furi);
      }

      const spk = document.createElement('button');
      spk.type = 'button';
      spk.className = 'rd-btn rd-spk-btn';
      spk.setAttribute('aria-label', bn ? 'শুনুন' : 'Listen');
      spk.innerHTML = '<svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="vertical-align:-2px;flex-shrink:0" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/></svg>';
      spk.addEventListener('click', function () { playSingleSentence(idx); });

      top.appendChild(textWrap);
      top.appendChild(spk);
      box.appendChild(top);

      if (state.showTranslation) {
        const tbn = document.createElement('div');
        tbn.className = 'rd-tr-bn';
        tbn.textContent = s.bn || '';
        const ten = document.createElement('div');
        ten.className = 'rd-tr-en';
        ten.textContent = s.en || '';
        box.appendChild(tbn);
        box.appendChild(ten);
      }
      els.detail.appendChild(box);
    });

    if (Array.isArray(item.vocab) && item.vocab.length) {
      const vWrap = document.createElement('div');
      vWrap.className = 'rd-vocab-list';
      item.vocab.forEach(function (v) {
        const chip = document.createElement('span');
        chip.className = 'rd-vocab-chip';
        chip.textContent = v.jp + ' (' + v.furi + ') — ' + (bn ? v.bn : v.en);
        vWrap.appendChild(chip);
      });
      els.detail.appendChild(vWrap);
    }

    if (item.question) {
      const qBox = document.createElement('section');
      qBox.className = 'rd-quiz';
      const qh = document.createElement('h3');
      qh.textContent = (bn ? 'বোধগম্যতা যাচাই: ' : 'Comprehension Check: ') + (bn ? item.question.q_bn : item.question.q_en);
      qBox.appendChild(qh);

      const opts = document.createElement('div');
      opts.className = 'rd-opts';
      let answered = false;

      item.question.options.forEach(function (opt, idx) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'rd-opt';
        b.textContent = bn ? opt.bn : opt.en;
        b.addEventListener('click', function () {
          if (answered) return;
          answered = true;
          if (idx === item.question.answer) {
            b.classList.add('is-right');
            if (!isDone(kind, item.id)) {
              toggleDone(kind, item.id);
              doneBtn.className = 'rd-btn rd-btn-done';
              doneBtn.textContent = bn ? '✓ পড়া হয়েছে' : '✓ Completed';
            }
          } else {
            b.classList.add('is-wrong');
            if (opts.children[item.question.answer]) {
              opts.children[item.question.answer].classList.add('is-right');
            }
          }
        });
        opts.appendChild(b);
      });

      qBox.appendChild(opts);
      els.detail.appendChild(qBox);
    }

    syncPlayingHighlight(false);
  }

  els.tabs.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.tab = btn.dataset.tab;
      els.tabs.forEach(function (b) {
        const active = b === btn;
        b.classList.toggle('is-active', active);
        b.setAttribute('aria-selected', String(active));
      });
      showList();
    });
  });

  els.chips.forEach(function (btn) {
    btn.addEventListener('click', function () {
      state.level = btn.dataset.level;
      els.chips.forEach(function (c) { c.classList.toggle('is-active', c === btn); });
      renderList();
    });
  });

  window.addEventListener('languageChanged', function () {
    if (state.activeItem) renderDetail();
    else renderList();
  });

  window.addEventListener('pagehide', stopPlayback);

  document.addEventListener('DOMContentLoaded', async function () {
    try {
      const r1 = await fetch('data/readers/graded-50.json');
      if (r1.ok) {
        const d1 = await r1.json();
        state.readers = Array.isArray(d1.readers) ? d1.readers : [];
      }
    } catch (_) {}

    try {
      const r2 = await fetch('data/bridge/index.json');
      if (r2.ok) {
        const d2 = await r2.json();
        state.bridgeIndex = Array.isArray(d2.lessons) ? d2.lessons : [];
      }
    } catch (_) {}

    updatePill();
    showList();
  });
})();
