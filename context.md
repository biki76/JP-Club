### Project Context

#### Overview
A bilingual (Bengali/English) Japanese learning platform designed specifically for Bengali speakers, covering Pre-N5 through JLPT N1 with original Bengali-first explanations.

#### Technology Stack
* Frontend: Vanilla JavaScript, Semantic HTML5.
* Styling: Tailwind CSS (via CDN), token-driven design system (`var(--token)`).
* Backend / Cloud: Supabase (Authentication and Cloud Sync).
* Build Process: Zero build steps.

#### Core Philosophy
* Local-First: `localStorage` is the absolute source of truth.
* PWA / Offline-Capable: Service workers cache essential assets and data for offline usage.
* Strict Bilingual UI: All UI elements must support dynamic toggling via `data-en` and `data-bn` attributes.
