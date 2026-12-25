export interface VocabItem {
  id: string;
  rowNumber: number;
  no: string;
  word: string;
  wordForm: string;
  vietnameseMeaning: string;
  englishMeaning: string;
  sheetSynonyms: string[];
  cambridgeUrl: string;
}

export interface SheetTab {
  name: string;
  gid: string;
}

export interface SheetConfig {
  url: string;
  sheetId: string;
  gid: string;
  tabName: string;
  autoRefreshSeconds: number; // 0 = off, 30, 60, 300
}

export interface SynonymResult {
  word: string;
  synonyms: string[];
  nearSynonyms: string[];
  phonetic?: string;
  audioUrl?: string;
  definition?: string;
  source: 'sheet' | 'api' | 'mixed' | 'none';
  fetchedAt: number;
}

export interface Team {
  id: string;
  name: string;
  score: number;
  color: string;
}

export type AppTab = 'sheet' | 'picker' | 'games' | 'quiz' | 'grammar';
export type MiniGameId = 'hangman' | 'charades' | 'hotseat';

export interface SyncStatus {
  loading: boolean;
  lastSyncedAt: number | null;
  contentHash: string;
  error: string | null;
  updateNotice: string | null;
}

export type QuizQuestionMode = 'fixed' | 'random';

export interface QuizConfigPayload {
  v: 1;
  t: string; // quiz title
  sid: string; // vocab source spreadsheet ID
  gid: string; // vocab source tab gid
  rs: number; // range start (1-indexed)
  re: number; // range end
  n: number; // question count
  m: number; // duration in minutes
  qMode: QuizQuestionMode;
  shuf: boolean; // shuffle question/option order per student in fixed mode
  seed: number;
  dest: string; // target sheet tab in scores spreadsheet
}

export interface QuizQuestion {
  index: number;
  vocabId: string;
  word: string;
  wordForm: string;
  correctMeaning: string;
  options: string[]; // 4 Vietnamese choices
  correctOptionIndex: number; // 0..3
}

export interface QuizSubmissionDetail {
  q: number;
  word: string;
  chosen: string;
  correct: string;
  isCorrect: boolean;
}

export interface QuizScoreRecord {
  id: string;
  timestamp: string;
  name: string;
  score: number;
  total: number;
  percentage: number;
  testTitle?: string;
  durationFormatted?: string;
}

export interface QuizSessionClosure {
  ended: boolean;
  seed: number;
  title: string;
  minPercentage: number;
  lowestIds: string[];
  lowestNames: string[];
  totalStudents: number;
  closedAt: string;
}

export type GrammarTableId = 'pronouns' | 'active' | 'passive';
export type GrammarQuestionType = 'mcq' | 'context' | 'builder' | 'grid';

export interface GrammarTableSelection {
  pronouns: number[]; // column indices 0..4
  active: number[]; // column indices 0..3
  passive: number[]; // column indices 0..3
}

export interface GrammarQuizConfigPayload {
  v: 1;
  t: string;
  n: number;
  m: number;
  qMode: QuizQuestionMode;
  shuf: boolean;
  seed: number;
  dest: string;
  tables: GrammarTableSelection;
  types: GrammarQuestionType[];
}

export interface GrammarQuestionMcq {
  index: number;
  kind: 'mcq' | 'context';
  badge: string;
  prompt: string;
  subPrompt?: string;
  options: string[];
  correctOptionIndex: number;
  explanation: string;
}

export interface GrammarQuestionBuilder {
  index: number;
  kind: 'builder';
  badge: string;
  prompt: string;
  subPrompt?: string;
  tokens: string[]; // shuffled chip bank including distractors
  correctSequence: string[];
  correctFormulaText: string;
  explanation: string;
}

export interface GrammarGridCell {
  colLabel: string;
  value: string;
  hidden: boolean;
}

export interface GrammarQuestionGrid {
  index: number;
  kind: 'grid';
  badge: string;
  prompt: string;
  rowLabel: string;
  cells: GrammarGridCell[];
  choices: string[]; // selectable word/formula chips
  correctByCol: Record<string, string>;
  explanation: string;
}

export type GrammarQuestion =
  | GrammarQuestionMcq
  | GrammarQuestionBuilder
  | GrammarQuestionGrid;

declare global {
  interface Window {
    electronAPI?: {
      fetchText: (url: string) => Promise<{ ok: boolean; status: number; text: string; error?: string }>;
      toggleFullscreen: () => Promise<boolean>;
      isElectron: boolean;
    };
  }
}
