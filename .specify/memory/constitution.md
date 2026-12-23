# Vocab Classroom Constitution

## Core Principles

### I. Classroom-First UX & Projector Readability
- All teaching and game views MUST prioritize high-contrast typography, large readable text suitable for classroom projectors, and zero-clutter controls.
- Answer visibility MUST be teacher-controlled by default (hidden until revealed) so students looking at the shared screen do not see answers prematurely.
- Both desktop keyboard/presenter shortcuts and touch controls (for Android phones/tablets) MUST be first-class citizens.

### II. Zero-Friction Public Google Sheets Integration
- Users MUST only need to paste a view-only Google Sheets link (no OAuth login or Google Cloud setup required).
- CSV parsing MUST handle real-world messy spreadsheet data gracefully: quoted multiline cells, trailing whitespace, empty rows, sub-header rows, and multiple sheet tabs (`gid`).
- Sheet data and synonym lookups MUST be cached locally so the app remains usable during flaky classroom Wi-Fi, with one-click refresh and automatic update detection.

### III. Single-Codebase Cross-Platform Delivery (Windows & Android)
- The core application MUST be built with React, TypeScript, Vite, and Tailwind CSS so one codebase serves Web, Windows (Electron), and Android (Capacitor).
- Platform-specific capabilities (Electron windowing/IPC, Capacitor Android build) MUST remain cleanly isolated from UI and business logic.

### IV. Resilient Synonym Enrichment
- Synonym and near-synonym lookups MUST first honor an explicit `SYNONYMS` column in the Google Sheet if present, and seamlessly fall back to free, no-API-key dictionary APIs (Datamuse API + Free Dictionary API) with local caching.
- Audio effects MUST be generated via the Web Audio API (no broken external asset links), and word pronunciation MUST use Web Speech API with graceful fallback.

### V. Simplicity, Type Safety & Verification
- TypeScript strict mode MUST be enabled with zero compilation errors.
- Core parsing, sheet URL extraction, and game state logic MUST be modular and covered by automated unit tests (Vitest).
