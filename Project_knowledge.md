### Project Knowledge

#### Architecture
* Local-First Sync: The application reads from and writes to `localStorage` by default.
* Cloud Interceptor: A custom `Storage.prototype.setItem` interceptor in `cloud.js` captures all state changes and debounces them for asynchronous Supabase updates. Page code must never call Supabase directly.
* State Management: Event-driven vanilla JavaScript. Custom events (`storage:updated`, `sync:completed`) coordinate UI updates.

#### Design System
* No Raw Hex Colors: All colors must be referenced via CSS variables (e.g., `var(--color-primary)`).
* Typography: Proper Bengali and Japanese `font-family` fallbacks.
* Accessibility: Semantic HTML, ARIA labels, and `prefers-reduced-motion` respect.
