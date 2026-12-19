(function () {
  'use strict';

  const STORAGE_KEY = 'jpclub_kana_progress';
  const state = {
    tab: 'hiragana',
    group: 'gojuon',
    kanaData: null,
    basicsData: null,
    progress: { mastered: {} },
    activeItem: null
  };

  function getLang() {
    return (document.documentElement.lang || localStorage.getItem('jpclub_lang') || 'en').startsWith('bn') ? 'bn' : 'en';
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (parsed && typeof parsed.mastered === 'object') {
          state.progress = parsed;
          return;
        }
      }
    } catch (_) {}
    state.progress = { mastered: {} };
  }

  function saveProgress() {
    state.progress.updatedAt = Date.now();
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state.progress));
    updateProgressPill();
  }

  function totalKanaCount() {
    if (!state.kanaData) return 208;
    let count = 0;
    ['hiragana', 'katakana'].forEach((script) => {
      ['gojuon', 'dakuten', 'yoon'].forEach((grp) => {
        (state.kanaData[script][grp] || []).forEach((row) => {
          row.items.forEach((it) => { if (it) count += 1; });
        });
      });
    });
    return count;
  }

  function updateProgressPill() {
    const pill = document.getElementById('kn-progress-pill');
    if (!pill) return;
    const done = Object.keys(state.progress.mastered).filter((k) => state.progress.mastered[k]).length;
    pill.textContent = `${done} / ${totalKanaCount()}`;
  }

  function speakJapanese(text, rate, audioPath) {
    const playFallback = () => {
      if (!('speechSynthesis' in window)) return;
      window.speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text);
      u.lang = 'ja-JP';
      u.rate = rate || 1.0;
      window.speechSynthesis.speak(u);
    };
    if (audioPath) {
      const audio = new Audio(audioPath);
      audio.playbackRate = rate || 1.0;
      audio.play().catch(playFallback);
    } else {
      playFallback();
    }
  }

  function toKanjiVGHex(ch) {
    return ch.codePointAt(0).toString(16).padStart(5, '0');
  }

  async function renderStrokePreview(ja) {
    const box = document.getElementById('kn-stroke-box');
    if (!box) return;
    box.innerHTML = '';
    const chars = Array.from(ja);
    let loadedAny = false;
    for (const ch of chars) {
      const hex = toKanjiVGHex(ch);
      try {
        const res = await fetch(`assets/kanji/${hex}.svg`);
        if (res.ok) {
          const svgText = await res.text();
          if (svgText.includes('<svg')) {
            const wrap = document.createElement('span');
            wrap.innerHTML = svgText;
            box.appendChild(wrap);
            loadedAny = true;
            continue;
          }
        }
      } catch (_) {}
      const fb = document.createElement('span');
      fb.className = 'kn-stroke-fallback';
      fb.textContent = ch;
      box.appendChild(fb);
    }
    if (!loadedAny) {
      box.setAttribute('title', 'KanjiVG SVG loads automatically when placed in assets/kanji/');
    }
  }

  function openModal(item) {
    state.activeItem = item;
    const lang = getLang();
    const modal = document.getElementById('kn-modal');
    document.getElementById('kn-modal-title').textContent = item.ja;
    document.getElementById('kn-modal-romaji').textContent = item.romaji;
    document.getElementById('kn-modal-bn').textContent = item.bn;
    const tipEl = document.getElementById('kn-modal-tip');
    tipEl.textContent = lang === 'bn' ? (item.tip_bn || '') : (item.tip_en || '');
    const mBtn = document.getElementById('kn-toggle-master');
    const isMastered = Boolean(state.progress.mastered[item.ja]);
    mBtn.classList.toggle('is-mastered', isMastered);
    mBtn.textContent = isMastered
      ? (lang === 'bn' ? '✓ আয়ত্ত হয়েছে' : '✓ Mastered')
      : (lang === 'bn' ? 'আয়ত্ত চিহ্নিত করুন' : 'Mark Mastered');
    renderStrokePreview(item.ja);
    modal.hidden = false;
    document.getElementById('kn-play-normal').focus();
  }

  function closeModal() {
    const modal = document.getElementById('kn-modal');
    if (modal) modal.hidden = true;
    state.activeItem = null;
  }

  function renderKana() {
    const root = document.getElementById('kn-content');
    const subfilters = document.getElementById('kn-subfilters');
    subfilters.hidden = false;
    if (!state.kanaData) return;
    const lang = getLang();
    const rows = state.kanaData[state.tab][state.group] || [];
    const gridClass = state.group === 'yoon' ? 'kn-grid-3' : 'kn-grid-5';

    root.innerHTML = rows.map((row, idx) => {
      const valid = row.items.filter(Boolean);
      const rowDone = valid.length > 0 && valid.every((it) => state.progress.mastered[it.ja]);
      const cells = row.items.map((it) => {
        if (!it) return '<div class="kn-cell kn-cell-empty" aria-hidden="true"></div>';
        const done = state.progress.mastered[it.ja] ? ' is-mastered' : '';
        return `
          <button type="button" class="kn-cell${done}" data-ja="${it.ja}" aria-label="${it.ja} ${it.romaji}">
            <span class="kn-char">${it.ja}</span>
            <span class="kn-romaji">${it.romaji}</span>
            <span class="kn-bn">${it.bn}</span>
          </button>
        `;
      }).join('');
      const label = lang === 'bn' ? row.label_bn : row.label_en;
      const btnText = rowDone
        ? (lang === 'bn' ? '✓ সারি সম্পন্ন' : '✓ Row Mastered')
        : (lang === 'bn' ? 'সারি আয়ত্ত করুন' : 'Master Row');
      return `
        <section class="kn-row-card">
          <div class="kn-row-head">
            <h2 class="kn-row-title">${label}</h2>
            <button type="button" class="kn-row-master${rowDone ? ' is-done' : ''}" data-row-idx="${idx}">${btnText}</button>
          </div>
          <div class="${gridClass}">${cells}</div>
        </section>
      `;
    }).join('');

    const lookup = {};
    rows.forEach((r) => r.items.forEach((it) => { if (it) lookup[it.ja] = it; }));

    root.querySelectorAll('.kn-cell[data-ja]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const item = lookup[btn.dataset.ja];
        if (item) openModal(item);
      });
    });

    root.querySelectorAll('.kn-row-master').forEach((btn) => {
      btn.addEventListener('click', () => {
        const row = rows[Number(btn.dataset.rowIdx)];
        if (!row) return;
        const valid = row.items.filter(Boolean);
        const allDone = valid.every((it) => state.progress.mastered[it.ja]);
        valid.forEach((it) => {
          if (allDone) delete state.progress.mastered[it.ja];
          else state.progress.mastered[it.ja] = true;
        });
        saveProgress();
        renderKana();
      });
    });
  }

  function renderBasics() {
    const root = document.getElementById('kn-content');
    document.getElementById('kn-subfilters').hidden = true;
    if (!state.basicsData) return;
    const lang = getLang();

    root.innerHTML = state.basicsData.categories.map((cat) => {
      const cards = cat.items.map((item) => `
        <article class="kn-phrase-card">
          <div class="kn-phrase-top">
            <div>
              <div class="kn-phrase-ja">${item.ja}</div>
              <div class="kn-phrase-furi">${item.furigana} · ${item.romaji}</div>
            </div>
            <button type="button" class="kn-btn" data-speak="${item.ja}" data-audio="${item.audio || ''}" aria-label="Listen to ${item.romaji}">🔊</button>
          </div>
          <div class="kn-phrase-bn">${item.bn}</div>
          <div class="kn-phrase-en">${item.en}</div>
          <div class="kn-phrase-note">${lang === 'bn' ? item.note_bn : item.note_en}</div>
        </article>
      `).join('');
      return `
        <section class="kn-basics-group">
          <h2>${lang === 'bn' ? cat.title_bn : cat.title_en}</h2>
          <div class="kn-phrase-grid">${cards}</div>
        </section>
      `;
    }).join('');

    root.querySelectorAll('[data-speak]').forEach((btn) => {
      btn.addEventListener('click', () => {
        speakJapanese(btn.dataset.speak, 0.95, btn.dataset.audio || '');
      });
    });
  }

  function render() {
    if (state.tab === 'basics') renderBasics();
    else renderKana();
  }

  function bindEvents() {
    document.querySelectorAll('.kn-tab').forEach((tabBtn) => {
      tabBtn.addEventListener('click', () => {
        state.tab = tabBtn.dataset.tab;
        document.querySelectorAll('.kn-tab').forEach((b) => {
          const active = b === tabBtn;
          b.classList.toggle('is-active', active);
          b.setAttribute('aria-selected', String(active));
        });
        render();
      });
    });

    document.querySelectorAll('.kn-chip').forEach((chip) => {
      chip.addEventListener('click', () => {
        state.group = chip.dataset.group;
        document.querySelectorAll('.kn-chip').forEach((c) => c.classList.toggle('is-active', c === chip));
        renderKana();
      });
    });

    document.querySelectorAll('[data-close="true"]').forEach((el) => {
      el.addEventListener('click', closeModal);
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') closeModal();
    });

    document.getElementById('kn-play-normal').addEventListener('click', () => {
      if (state.activeItem) speakJapanese(state.activeItem.ja, 1.0, state.activeItem.audio || '');
    });
    document.getElementById('kn-play-slow').addEventListener('click', () => {
      if (state.activeItem) speakJapanese(state.activeItem.ja, 0.85, state.activeItem.audio || '');
    });
    document.getElementById('kn-toggle-master').addEventListener('click', () => {
      if (!state.activeItem) return;
      const key = state.activeItem.ja;
      if (state.progress.mastered[key]) delete state.progress.mastered[key];
      else state.progress.mastered[key] = true;
      saveProgress();
      openModal(state.activeItem);
      renderKana();
    });

    window.addEventListener('languageChanged', render);
    window.addEventListener('storage:updated', () => { loadProgress(); updateProgressPill(); render(); });
    window.addEventListener('sync:completed', () => { loadProgress(); updateProgressPill(); render(); });
  }

  async function init() {
    loadProgress();
    bindEvents();
    const [kanaRes, basicsRes] = await Promise.all([
      fetch('data/kana.json'),
      fetch('data/basics.json')
    ]);
    state.kanaData = await kanaRes.json();
    state.basicsData = await basicsRes.json();
    updateProgressPill();
    render();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
