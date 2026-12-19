/* One shared navigation config for every page. Must load BEFORE js/shell.js. */
(function () {
  'use strict';
  var C = window.SHELL_CONFIG = window.SHELL_CONFIG || {};
  C.navGroups = [
    { title: { en: 'Learn', bn: 'শিখুন' }, items: [
      { key: 'home', icon: 'home', href: 'home.html', label: { en: 'Home', bn: 'হোম' } },
        { key: 'kana', icon: 'kana', href: 'kana.html', label: { en: 'Kana & Basics', bn: 'কানা ও বেসিকস' } },
      { key: 'lessons', icon: 'book', href: 'lessons.html', label: { en: 'Lessons', bn: 'পাঠসমূহ' } },
      { key: 'tutor', icon: 'tutor', href: 'tutor.html', label: { en: 'AI Tutor', bn: 'এআই টিউটর' } },
      { key: 'flashcards', icon: 'cards', href: 'flashcards.html', label: { en: 'Flashcards', bn: 'ফ্ল্যাশকার্ড' } },
      { key: 'quiz', icon: 'quiz', href: 'quiz.html', label: { en: 'Quiz', bn: 'কুইজ' } },
      { key: 'kanji', icon: 'kanji', href: 'kanji.html', label: { en: 'Kanji', bn: 'কাঞ্জি' } },
        { key: 'kanji-lab', icon: 'lab', href: 'kanji-lab.html', label: { en: 'Kanji Lab', bn: 'কাঞ্জি ল্যাব' } },
      { key: 'readers', icon: 'readers', href: 'readers.html', label: { en: 'Readers & Bridge', bn: 'রিডার ও ব্রিজ' } },
      { key: 'jlpt-exam', icon: 'exam', href: 'jlpt-exam.html', label: { en: 'JLPT Simulator', bn: 'JLPT সিমুলেটর' } },
      { key: 'shadowing', icon: 'speaking', href: 'shadowing.html', label: { en: 'Speaking Lab', bn: 'স্পিকিং ল্যাব' } }
    ] },
    { title: { en: 'Explore', bn: 'অন্বেষণ' }, items: [
      { key: 'search', icon: 'search', href: 'search.html', label: { en: 'Search', bn: 'অনুসন্ধান' } },
      { key: 'dictionary', icon: 'dict', href: 'dictionary.html', label: { en: 'Dictionary', bn: 'অভিধান' } },
      { key: 'progress', icon: 'progress', href: 'progress.html', label: { en: 'Progress', bn: 'অগ্রগতি' } },
      { key: 'placement', icon: 'placement', href: 'placement.html', label: { en: 'Placement', bn: 'প্লেসমেন্ট' } },
        { key: 'offline-packs', icon: 'offline', href: 'offline-packs.html', label: { en: 'Offline Packs', bn: 'অফলাইন প্যাক' } },
        { key: 'credits', icon: 'credits', href: 'credits.html', label: { en: 'Credits', bn: 'লাইসেন্স' } }
    ] }
  ];
  C.bottomNav = [
    { href: 'home.html', icon: 'home', label: { en: 'Home', bn: 'হোম' } },
    { href: 'lessons.html', icon: 'book', label: { en: 'Lessons', bn: 'পাঠসমূহ' } },
    { href: 'flashcards.html', icon: 'practice', label: { en: 'Cards', bn: 'কার্ড' } },
    { href: 'search.html', icon: 'search', label: { en: 'Search', bn: 'অনুসন্ধান' } },
    { href: 'progress.html', icon: 'practice', label: { en: 'Progress', bn: 'অগ্রগতি' } }
  ];
})();
