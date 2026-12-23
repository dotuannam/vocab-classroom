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

export type AppTab = 'sheet' | 'picker' | 'games' | 'quiz';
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

declare global {
  interface Window {
    electronAPI?: {
      fetchText: (url: string) => Promise<{ ok: boolean; status: number; text: string; error?: string }>;
      toggleFullscreen: () => Promise<boolean>;
      isElectron: boolean;
    };
  }
}
