# Feature Specification: Vocab Classroom (Windows & Android)

**Feature Branch**: `001-vocab-classroom`
**Created**: 2026-11-29
**Status**: Approved

## Overview

Vocab Classroom is a cross-platform Windows desktop (Electron) and Android (Capacitor) teaching assistant and classroom game app powered by any view-only Google Sheet. Teachers paste a Google Sheet link once, keep vocabulary synced automatically when the sheet changes, randomly pick English words for Vietnamese meaning or synonym/near-synonym drills, and run classroom mini games (Hangman, Charades, Hot Seat) with team scoreboards, countdown timers, sound effects, and teacher answer-hide controls.

## User Scenarios & Testing

### User Story 1 - Connect & Sync View-Only Google Sheet (Priority: P1)
As a teacher, I want to paste a view-only Google Sheet link, choose a sheet tab if multiple exist, and automatically or manually refresh when the sheet is updated.

**Acceptance Scenarios**:
1. Given a valid Google Sheets URL (e.g. `https://docs.google.com/spreadsheets/d/1X0WvqwqPVE5hRmNmVT_26vUHmzIxXWZ0-1P_1OCYA9o/edit`), when I connect, the app extracts the Spreadsheet ID, fetches the CSV data, cleans multiline/empty cells, and displays the loaded vocabulary count and word table.
2. Given a spreadsheet with multiple tabs (e.g. `Trang tính1`, `FINAL`), I can switch tabs and reload vocabulary from the selected tab.
3. Given an already-connected sheet, when I click **Làm mới (Refresh)** or when the auto-sync interval runs and detects changes in row count or content hash, the app updates the vocabulary list and displays an update notification.
4. Given a sheet with an optional `SYNONYMS` column, the app automatically parses and stores those synonyms per word.

### User Story 2 - Teacher Word Picker: EN->VN & Synonyms/Near-Synonyms (Priority: P1)
As a teacher, I want to randomly draw English words from the loaded sheet so I can quiz students on Vietnamese meanings OR synonyms/near-synonyms.

**Acceptance Scenarios**:
1. In **Nghĩa Tiếng Việt (EN -> VN)** mode, clicking **Bốc từ (Draw)** displays a random English word, its word form (if present), and a pronunciation button, while keeping the Vietnamese meaning hidden until I click **Hiện đáp án (Reveal)** (or press `Space`).
2. In **Đồng / Gần nghĩa (Synonyms)** mode, the app retrieves synonyms and near-synonyms (from the sheet's `SYNONYMS` column if available, otherwise via Datamuse API & Free Dictionary API with local caching).
3. In Synonyms mode, I can toggle between:
   - **Hiện từ gốc -> Trả từ đồng/gần nghĩa** (show English word, hide synonyms until revealed)
   - **Hiện đồng/gần nghĩa -> Đoán từ gốc** (show synonym clues, hide target English word & Vietnamese meaning until revealed)
4. I can enable **Không lặp từ (No-repeat deck)**, see remaining card count, reset the deck, filter by row range, and open Cambridge Dictionary for any word.

### User Story 3 - Classroom Mini Games with Teams, Timers & Audio (Priority: P1)
As a teacher presenting in class, I want to play **Hangman**, **Charades**, and **Hot Seat** using the exact vocabulary from my connected Google Sheet, with team scoreboards, countdown timers, sound effects, and teacher reveal controls.

**Acceptance Scenarios**:
1. **Team Scoreboard**: I can manage 2–6 teams (custom names, +1 / -1 score buttons, active turn indicator, reset scores) persisted across games.
2. **Hangman**: Draws a word/phrase from the sheet, automatically reveals non-letter characters (spaces, hyphens, apostrophes), provides an interactive A–Z keyboard + physical keyboard support, animated SVG gallows (6 lives), optional hints (Word Form, Vietnamese Meaning, Synonym), and awards points to the active team on win.
3. **Charades (Đoán từ qua hành động)**: Provides a privacy "Chuẩn bị" screen before revealing the word to the actor, configurable countdown timer (30s/60s/90s), large word + toggleable Vietnamese meaning, fast **Đúng (+1)** and **Bỏ qua (Pass)** buttons with sound effects, and a round summary.
4. **Hot Seat (Ghế nóng)**: Projector-ready giant word display for the team giving verbal clues to the student in the hot seat, optional word form / Vietnamese meaning / synonym hints, configurable round timer (60s/90s/120s), fast **Đúng (+1)** / **Bỏ qua (Pass)** controls, turn rotation, and round summary.

### User Story 4 - Cross-Platform Windows & Android Packaging (Priority: P2)
As a user, I want the app to run as a Windows desktop software (Electron) and be ready to build as an Android app (Capacitor) from the same codebase.

**Acceptance Scenarios**:
1. `npm run build` produces a clean production bundle in `dist/`.
2. Electron main & preload scripts launch the app in a native Windows window with fullscreen projector support and `electron-builder` packaging scripts.
3. Capacitor configuration (`capacitor.config.ts`) and scripts are configured to sync `dist/` into the Android native project.

## Functional Requirements
- **FR-001**: Parse Google Sheets URLs with `/d/<id>`, optional `gid`, or raw spreadsheet IDs.
- **FR-002**: Fetch public view-only sheets via Google Sheets CSV endpoints (`gviz/tq?tqx=out:csv` with fallback to `export?format=csv`) and detect tabs.
- **FR-003**: Cleanly parse RFC-4180 CSV with multiline quoted cells, trimmed values, skipped sub-header rows, and flexible header matching.
- **FR-004**: Auto-poll for sheet updates (configurable: Off / 30s / 60s / 5m) and manual refresh button with last-synced timestamp and change count toast.
- **FR-005**: Fetch synonyms (`rel_syn`) and near-synonyms (`ml`) from Datamuse API + definitions/phonetics from Free Dictionary API with `localStorage` caching.
- **FR-006**: Support Teacher Word Picker (EN->VN and Synonyms modes), Hangman, Charades, and Hot Seat (excluding Taboo per user preference).
- **FR-007**: Synthesize classroom sound effects (tick, correct, wrong, time-up, victory) using Web Audio API with a global mute toggle.
- **FR-008**: Full Vietnamese UI with clear English vocabulary display, projector fullscreen toggle, and responsive mobile/tablet layout for Android.
