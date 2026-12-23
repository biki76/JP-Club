/* One shared navigation config for every page. Must load BEFORE js/shell.js. */
(function () {
  'use strict';

  var C = window.SHELL_CONFIG = window.SHELL_CONFIG || {};

  C.navGroups = [
    {
      title: { en: 'Core Study', bn: '\u09AE\u09C2\u09B2 \u09AA\u09BE\u09A0' },
      items: [
        { key: 'home',      icon: 'home',    href: 'home.html',      label: { en: 'Home',             bn: '\u09B9\u09CB\u09AE' } },
        { key: 'kana',      icon: 'kana',    href: 'kana.html',      label: { en: 'Kana & Basics',    bn: '\u0995\u09BE\u09A8\u09BE \u0993 \u09AC\u09C7\u09B8\u09BF\u0995\u09B8' } },
        { key: 'lessons',   icon: 'book',    href: 'lessons.html',   label: { en: 'Lessons',          bn: '\u09AA\u09BE\u09A0\u09B8\u09AE\u09C2\u09B9' } },
        { key: 'kanji',     icon: 'kanji',   href: 'kanji.html',     label: { en: 'Kanji',            bn: '\u0995\u09BE\u099E\u09CD\u099C\u09BF' } },
        { key: 'kanji-lab', icon: 'lab',     href: 'kanji-lab.html', label: { en: 'Kanji Lab',        bn: '\u0995\u09BE\u099E\u09CD\u099C\u09BF \u09B2\u09CD\u09AF\u09BE\u09AC' } },
        { key: 'readers',   icon: 'readers', href: 'readers.html',   label: { en: 'Readers & Bridge', bn: '\u09B0\u09BF\u09A1\u09BE\u09B0 \u0993 \u09AC\u09CD\u09B0\u09BF\u099C' } }
      ]
    },
    {
      title: { en: 'Practice & Exams', bn: '\u0985\u09A8\u09C1\u09B6\u09C0\u09B2\u09A8 \u0993 \u09AA\u09B0\u09C0\u0995\u09CD\u09B7\u09BE' },
      items: [
        { key: 'tutor',      icon: 'tutor',    href: 'tutor.html',      label: { en: 'AI Tutor',       bn: '\u098F\u0986\u0987 \u099F\u09BF\u0989\u099F\u09B0' } },
        { key: 'shadowing',  icon: 'speaking', href: 'shadowing.html',  label: { en: 'Speaking Lab',   bn: '\u09B8\u09CD\u09AA\u09BF\u0995\u09BF\u0982 \u09B2\u09CD\u09AF\u09BE\u09AC' } },
        { key: 'flashcards', icon: 'cards',    href: 'flashcards.html', label: { en: 'Flashcards',     bn: '\u09AB\u09CD\u09B2\u09CD\u09AF\u09BE\u09B6\u0995\u09BE\u09B0\u09CD\u09A1' } },
        { key: 'quiz',       icon: 'quiz',     href: 'quiz.html',       label: { en: 'Quiz',           bn: '\u0995\u09C1\u0987\u099C' } },
        { key: 'jlpt-exam',  icon: 'exam',     href: 'jlpt-exam.html',  label: { en: 'JLPT Simulator', bn: 'JLPT \u09B8\u09BF\u09AE\u09C1\u09B2\u09C7\u099F\u09B0' } }
      ]
    },
    {
      title: { en: 'Tools & Progress', bn: '\u099F\u09C1\u09B2\u09B8 \u0993 \u0985\u0997\u09CD\u09B0\u0997\u09A4\u09BF' },
      items: [
        { key: 'search',        icon: 'search',    href: 'search.html',        label: { en: 'Search',        bn: '\u0985\u09A8\u09C1\u09B8\u09A8\u09CD\u09A7\u09BE\u09A8' } },
        { key: 'dictionary',    icon: 'dict',      href: 'dictionary.html',    label: { en: 'Dictionary',    bn: '\u0985\u09AD\u09BF\u09A7\u09BE\u09A8' } },
        { key: 'progress',      icon: 'progress',  href: 'progress.html',      label: { en: 'Progress',      bn: '\u0985\u0997\u09CD\u09B0\u0997\u09A4\u09BF' } },
        { key: 'placement',     icon: 'placement', href: 'placement.html',     label: { en: 'Placement',     bn: '\u09AA\u09CD\u09B2\u09C7\u09B8\u09AE\u09C7\u09A8\u09CD\u099F' } },
        { key: 'offline-packs', icon: 'offline',   href: 'offline-packs.html', label: { en: 'Offline Packs', bn: '\u0985\u09AB\u09B2\u09BE\u0987\u09A8 \u09AA\u09CD\u09AF\u09BE\u0995' } },
        { key: 'credits',       icon: 'credits',   href: 'credits.html',       label: { en: 'Credits',       bn: '\u09B2\u09BE\u0987\u09B8\u09C7\u09A8\u09CD\u09B8' } }
      ]
    }
  ];

  C.bottomNav = [
    { href: 'home.html',       icon: 'home',     label: { en: 'Home',     bn: '\u09B9\u09CB\u09AE' } },
    { href: 'lessons.html',    icon: 'book',     label: { en: 'Lessons',  bn: '\u09AA\u09BE\u09A0' } },
    { href: 'flashcards.html', icon: 'cards',    label: { en: 'Study',    bn: '\u09AA\u09A1\u09BC\u09C1\u09A8' } },
    { href: 'search.html',     icon: 'search',   label: { en: 'Search',   bn: '\u0996\u09C1\u0981\u099C\u09C1\u09A8' } },
    { href: 'progress.html',   icon: 'progress', label: { en: 'Progress', bn: '\u0985\u0997\u09CD\u09B0\u0997\u09A4\u09BF' } }
  ];
})();
