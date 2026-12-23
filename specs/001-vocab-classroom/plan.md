# Implementation Plan: Vocab Classroom

## Technical Context
- **Frontend Stack**: React 19, TypeScript 5, Vite 6, Tailwind CSS v4, Lucide React icons
- **Testing**: Vitest (unit tests for CSV parser, Sheet URL parser, synonym normalization, deck/game utilities)
- **Windows Desktop**: Electron + `electron-builder` (NSIS / portable `.exe`)
- **Android Mobile**: Capacitor (`@capacitor/core`, `@capacitor/cli`, `@capacitor/android`)
- **Data Sources**:
  - Google Sheets public CSV (`https://docs.google.com/spreadsheets/d/{id}/gviz/tq?tqx=out:csv&gid={gid}`)
  - Google Sheets tab discovery (`htmlview` when available via Electron/proxy or manual GID input, plus preset support)
  - Datamuse API (`https://api.datamuse.com/words`) for synonyms (`rel_syn`) and near-synonyms (`ml`)
  - Free Dictionary API (`https://api.dictionaryapi.dev/api/v2/entries/en/{word}`) for phonetics, audio, and additional synonyms
  - Browser Web Speech API (`window.speechSynthesis`) for instant offline-capable English pronunciation
  - Web Audio API (`AudioContext`) for classroom game sound effects

## Project Structure

```text
vocab-classroom/
├── .specify/
│   └── memory/constitution.md
├── specs/001-vocab-classroom/
│   ├── spec.md
│   ├── plan.md
│   └── tasks.md
├── electron/
│   ├── main.cjs                # Electron main process (window, CORS-free sheet fetch IPC, fullscreen)
│   └── preload.cjs             # Safe contextBridge API
├── src/
│   ├── types/
│   │   └── vocab.ts            # VocabItem, SheetConfig, SynonymResult, Team, GameSettings
│   ├── services/
│   │   ├── csvParser.ts        # RFC-4180 CSV parser + flexible header mapping + cleaning
│   │   ├── sheetService.ts     # Sheet ID/GID parser, CSV fetch, tab discovery, content hash
│   │   ├── synonymService.ts   # Sheet synonyms + Datamuse + Free Dictionary API + cache
│   │   └── soundService.ts     # Web Audio API sound effects + Web Speech TTS
│   ├── context/
│   │   └── AppContext.tsx      # Sheet state, auto-refresh polling, teams, settings, sound toggle
│   ├── components/
│   │   ├── Layout/
│   │   │   ├── Sidebar.tsx     # Navigation + Sheet status badge + Projector fullscreen + Mute
│   │   │   └── TeamBar.tsx     # Classroom team scoreboard (add/remove/rename/+1/-1/active turn)
│   │   ├── SheetConnect/
│   │   │   └── SheetManager.tsx # Paste link, tab selector, refresh, auto-sync, vocab preview table
│   │   ├── Picker/
│   │   │   └── WordPicker.tsx  # EN->VN & Synonyms/Near-Synonyms picker with reveal & deck tracking
│   │   └── Games/
│   │       ├── GamesHub.tsx    # Game selector + shared timer/team settings
│   │       ├── HangmanGame.tsx # SVG gallows, A-Z + keyboard, hints, team scoring
│   │       ├── CharadesGame.tsx # Privacy ready screen, countdown, pass/correct, summary
│   │       └── HotSeatGame.tsx # Projector giant word, clue hints, countdown, turn rotation
│   ├── App.tsx
│   ├── main.tsx
│   └── index.css
├── capacitor.config.ts
├── package.json
├── tsconfig.json
└── vite.config.ts
```

## Key Architectural Decisions
1. **CORS-Safe Google Sheet Fetching**:
   - In Browser & Android WebView, `https://docs.google.com/spreadsheets/d/{id}/gviz/tq?tqx=out:csv&gid={gid}` returns CORS headers (`Access-Control-Allow-Origin: *`) for any view-only public Google Sheet.
   - In Electron, `electron/main.cjs` also exposes an IPC channel `sheet:fetch` using Node's `fetch` so both CSV export and `htmlview` tab discovery work with zero CORS limitations.
2. **Smart Column & Sub-Header Detection**:
   - Real sheets like the user's sample have both `Trang tính1` (`NO., WORD, WORD FORM, VIETNAMESE MEANING, ENGLISH MEANING`) and `FINAL` (`NO., WORD, VIETNAMESE MEANING, ENGLISH MEANING` + Vietnamese sub-header row `STT, Từ / Cụm từ, Nghĩa tiếng Việt`).
   - `csvParser.ts` automatically maps headers by normalized keywords and strips duplicate/Vietnamese sub-header rows and empty rows.
3. **Classroom Aesthetic**:
   - Clean, vibrant modern classroom theme (slate/indigo dark-header or crisp light-canvas with high-contrast cards, huge projector typography, smooth micro-animations, clear color coding for teams and timer urgency).
