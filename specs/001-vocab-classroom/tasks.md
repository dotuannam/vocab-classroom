# Tasks: Vocab Classroom

## Phase 1: Project Scaffolding
- [x] T001 Initialize Spec Kit and author Constitution, Spec, Plan, Tasks
- [x] T002 Create `package.json`, `vite.config.ts`, `tsconfig.json`, `index.html`, and Tailwind CSS v4 setup
- [x] T003 Install npm dependencies (React, Lucide, Tailwind, Vitest, Electron, Capacitor)

## Phase 2: Core Services & Tests
- [x] T004 Define TypeScript interfaces in `src/types/vocab.ts`
- [x] T005 Implement RFC-4180 CSV parser & smart column mapper in `src/services/csvParser.ts`
- [x] T006 Implement Google Sheet URL parser, CSV fetcher, tab discovery & hash check in `src/services/sheetService.ts`
- [x] T007 Implement Synonym & Near-Synonym lookup service (Sheet + Datamuse + Free Dictionary + cache) in `src/services/synonymService.ts`
- [x] T008 Implement Web Audio API sound effects & Web Speech TTS in `src/services/soundService.ts`
- [x] T009 Write Vitest unit tests for CSV parser and Sheet URL/hash utilities

## Phase 3: State Management & Classroom Layout
- [x] T010 Create `src/context/AppContext.tsx` with persistent Sheet config, auto-refresh polling, vocabulary state, team scoreboard, and audio settings
- [x] T011 Build responsive `Sidebar.tsx` (desktop sidebar + mobile bottom nav for Android) and `TeamBar.tsx` classroom scoreboard

## Phase 4: Sheet Manager & Teacher Word Picker
- [x] T012 Build `SheetManager.tsx` (link input with sample button, tab switcher, manual refresh, auto-sync interval, searchable vocabulary table)
- [x] T013 Build `WordPicker.tsx` supporting EN->VN mode and Synonyms/Near-Synonyms mode (both directions), reveal toggle, range filter, no-repeat deck, and pronunciation

## Phase 5: Classroom Mini Games
- [x] T014 Build `GamesHub.tsx` launcher for Hangman, Charades, and Hot Seat
- [x] T015 Build `HangmanGame.tsx` (animated SVG gallows, A-Z + physical keyboard, phrase handling, hints, team scoring)
- [x] T016 Build `CharadesGame.tsx` (ready/privacy gate, countdown timer, correct/pass controls, keyboard shortcuts, round summary)
- [x] T017 Build `HotSeatGame.tsx` (projector giant word display, optional hints, countdown timer, team turn rotation, round summary)

## Phase 6: Windows (Electron) & Android (Capacitor) Wrappers
- [x] T018 Create `electron/main.cjs` and `electron/preload.cjs` with IPC sheet fetch & `electron-builder` Windows config
- [x] T019 Create `capacitor.config.ts` and add Android scripts (`android:init`, `android:sync`, `android:open`)

## Phase 7: Verification
- [x] T020 Run Vitest unit tests, TypeScript check, and Vite production build
- [x] T021 Verify live Google Sheet loading & interactive UI in dev server / browser
