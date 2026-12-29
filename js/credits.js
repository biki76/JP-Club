(function () {
  'use strict';

  const CREDITS = [
    {
      id: 'jpclub-original',
      title_en: 'JP-Club Original Curriculum',
      title_bn: 'JP-Club মৌলিক পাঠ্যক্রম',
      license: 'Original',
      author: 'JP-Club',
      desc_en: 'All Bengali SOV grammar notes, Pre-N5 basics, dialogues, and practice exercises are 100% original works authored for Bengali and English learners.',
      desc_bn: 'সমস্ত বাংলা SOV ব্যাকরণ ব্যাখ্যা, প্রি-N5 বেসিকস, সংলাপ এবং অনুশীলনী বাংলা ও ইংরেজি শিক্ষার্থীদের জন্য শতভাগ মৌলিকভাবে রচিত।',
      url: 'home.html',
      link_en: 'Return to JP-Club',
      link_bn: 'JP-Club-এ ফিরে যান'
    },
    {
      id: 'kanjivg',
      title_en: 'KanjiVG Stroke Order Diagrams',
      title_bn: 'KanjiVG স্ট্রোক অর্ডার ডায়াগ্রাম',
      license: 'CC BY-SA 3.0',
      author: 'Copyright © 2009–2026 Ulrich Apel',
      desc_en: 'Hiragana, Katakana, and Kanji stroke-order SVG data are derived from the KanjiVG project and redistributed under Creative Commons Attribution-ShareAlike 3.0.',
      desc_bn: 'হিরাগানা, কাতাকানা এবং কাঞ্জি স্ট্রোক অর্ডার SVG ডেটা KanjiVG প্রজেক্ট থেকে গৃহীত এবং CC BY-SA 3.0 লাইসেন্সের অধীনে ব্যবহৃত।',
      url: 'https://kanjivg.tagaini.net/',
      link_en: 'Visit KanjiVG →',
      link_bn: 'KanjiVG দেখুন →'
    },
    {
      id: 'edrdg-kanji',
      title_en: 'EDRDG KANJIDIC2, KRADFILE/RADKFILE & JMdict',
      title_bn: 'EDRDG KANJIDIC2, KRADFILE/RADKFILE ও JMdict',
      license: 'CC BY-SA 4.0',
      author: 'Electronic Dictionary Research and Development Group',
      desc_en: 'Dictionary entries (JMdict), kanji readings (KANJIDIC2), and radical decompositions (KRADFILE/RADKFILE) are derived from EDRDG open linguistic datasets under CC BY-SA 4.0.',
      desc_bn: 'অভিধান এন্ট্রি (JMdict), কাঞ্জি উচ্চারণ (KANJIDIC2) এবং র‍্যাডিক্যাল তথ্য (KRADFILE/RADKFILE) EDRDG-এর উন্মুক্ত ডেটাসেট (CC BY-SA 4.0) থেকে ব্যবহৃত।',
      url: 'https://www.edrdg.org/wiki/index.php/KANJIDIC_Project',
      link_en: 'Visit EDRDG →',
      link_bn: 'EDRDG দেখুন →'
    },
    {
      id: 'webspeech',
      title_en: 'Browser Speech Synthesis Fallback',
      title_bn: 'ব্রাউজার স্পিচ সিন্থেসিস ফলব্যাক',
      license: 'Web Standard',
      author: 'W3C Web Speech API',
      desc_en: 'Offline-friendly Japanese (ja-JP) pronunciation fallback when dedicated lesson audio files are not cached locally.',
      desc_bn: 'স্থানীয় অডিও ফাইল ক্যাশ না থাকলে অফলাইনে জাপানি (ja-JP) উচ্চারণের বিকল্প হিসেবে ব্যবহৃত।',
      url: 'https://developer.mozilla.org/en-US/docs/Web/API/Web_Speech_API',
      link_en: 'API Reference →',
      link_bn: 'API রেফারেন্স →'
    }
  ];

  function getLang() {
    return (document.documentElement.lang || localStorage.getItem('jpclub_lang') || 'en').startsWith('bn') ? 'bn' : 'en';
  }

  function render() {
    const root = document.getElementById('credits-list');
    if (!root) return;
    const lang = getLang();
    root.innerHTML = CREDITS.map((item) => {
      const ext = item.url.startsWith('http') ? ' target="_blank" rel="noopener noreferrer"' : '';
      return `
        <article class="cr-card">
          <div class="cr-card-head">
            <h2 data-en="${item.title_en}" data-bn="${item.title_bn}">${lang === 'bn' ? item.title_bn : item.title_en}</h2>
            <span class="cr-badge">${item.license}</span>
          </div>
          <p class="cr-meta">${item.author}</p>
          <p class="cr-desc" data-en="${item.desc_en}" data-bn="${item.desc_bn}">${lang === 'bn' ? item.desc_bn : item.desc_en}</p>
          <a class="cr-link" href="${item.url}"${ext} data-en="${item.link_en}" data-bn="${item.link_bn}">${lang === 'bn' ? item.link_bn : item.link_en}</a>
        </article>
      `;
    }).join('');
  }

  document.addEventListener('DOMContentLoaded', render);
  window.addEventListener('languageChanged', render);
  window.JPClubCredits = { CREDITS, render };
})();
