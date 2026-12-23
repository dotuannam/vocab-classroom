import type {
  QuizConfigPayload,
  QuizQuestion,
  QuizScoreRecord,
  QuizSessionClosure,
  QuizSubmissionDetail,
  VocabItem,
} from '../types/vocab';

export const SHARED_SCORES_SPREADSHEET_ID = '1XXzjtG_wcGkewVJnswNJz_WLQqipMdx0dIQKAyr1S1c';
export const SHARED_SCORES_SPREADSHEET_URL =
  'https://docs.google.com/spreadsheets/d/1XXzjtG_wcGkewVJnswNJz_WLQqipMdx0dIQKAyr1S1c/edit?gid=1290211206#gid=1290211206';
export const SHARED_APPS_SCRIPT_URL =
  'https://script.google.com/macros/s/AKfycbzTyp0NFa1SbLwz_fSdT4-XnjBzO9A5npU2dApcTuYHIIpxskJ97TYLcTgFTyr2-yiC/exec';
export const DEFAULT_QUIZ_HOST_URL = 'https://dotuannam.github.io/vocab-classroom/';
export const DEFAULT_SCORE_TAB = 'Vocab_Quiz';

/**
 * Deterministic PRNG (Mulberry32) so all students with a `fixed` quiz seed get the same questions.
 */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return function () {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWithRng<T>(arr: T[], rng: () => number): T[] {
  const copy = [...arr];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

/**
 * Encodes QuizConfigPayload into a compact URL-safe Base64URL string (UTF-8 safe).
 */
export function encodeQuizPayload(payload: QuizConfigPayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

/**
 * Decodes Base64URL string back into QuizConfigPayload. Returns null if invalid.
 */
export function decodeQuizPayload(encoded: string): QuizConfigPayload | null {
  try {
    const padded = encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const json = new TextDecoder().decode(bytes);
    const obj = JSON.parse(json) as Partial<QuizConfigPayload>;
    if (obj.v !== 1 || !obj.sid || !obj.n || !obj.m) return null;
    return {
      v: 1,
      t: obj.t || 'Kiểm tra từ vựng',
      sid: obj.sid,
      gid: obj.gid || '0',
      rs: Math.max(1, Number(obj.rs) || 1),
      re: Math.max(1, Number(obj.re) || 9999),
      n: Math.max(1, Number(obj.n) || 10),
      m: Math.max(1, Number(obj.m) || 5),
      qMode: obj.qMode === 'random' ? 'random' : 'fixed',
      shuf: Boolean(obj.shuf),
      seed: Number(obj.seed) || 12345,
      dest: (obj.dest || DEFAULT_SCORE_TAB).trim() || DEFAULT_SCORE_TAB,
    };
  } catch {
    return null;
  }
}

export function buildQuizUrl(baseUrl: string, payload: QuizConfigPayload): string {
  const cleanBase = baseUrl.trim() || DEFAULT_QUIZ_HOST_URL;
  const sep = cleanBase.includes('?') ? '&' : '?';
  return `${cleanBase}${sep}quiz=${encodeQuizPayload(payload)}`;
}

/**
 * Filters vocabulary to items inside [rangeStart, rangeEnd] that have both English word and Vietnamese meaning.
 */
export function getValidQuizPool(vocab: VocabItem[], rangeStart: number, rangeEnd: number): VocabItem[] {
  if (vocab.length === 0) return [];
  const startIdx = Math.max(0, Math.min(rangeStart - 1, vocab.length - 1));
  const endIdx = Math.max(startIdx + 1, Math.min(rangeEnd, vocab.length));
  return vocab
    .slice(startIdx, endIdx)
    .filter((item) => item.word.trim().length > 0 && item.vietnameseMeaning.trim().length > 0);
}

export function countDistinctMeanings(items: VocabItem[]): number {
  return new Set(items.map((x) => x.vietnameseMeaning.trim().toLowerCase())).size;
}

/**
 * Generates N multiple-choice questions (1 English word + 4 distinct Vietnamese meanings).
 * Distractors are drawn from the full valid vocabulary pool when the selected range has few distinct meanings.
 */
export function generateQuizQuestions(
  poolInRange: VocabItem[],
  fullVocab: VocabItem[],
  config: Pick<QuizConfigPayload, 'n' | 'qMode' | 'shuf' | 'seed'>,
): QuizQuestion[] {
  const distractorSource = fullVocab.filter(
    (x) => x.word.trim().length > 0 && x.vietnameseMeaning.trim().length > 0,
  );
  if (poolInRange.length === 0 || countDistinctMeanings(distractorSource) < 4) {
    return [];
  }

  const baseRng =
    config.qMode === 'random'
      ? () => Math.random()
      : mulberry32(config.seed);

  const selectedTargets = shuffleWithRng(poolInRange, baseRng).slice(
    0,
    Math.min(config.n, poolInRange.length),
  );

  // Build unique meaning list for distractors
  const allMeanings = Array.from(
    new Map(
      distractorSource.map((item) => [
        item.vietnameseMeaning.trim().toLowerCase(),
        item.vietnameseMeaning.trim(),
      ]),
    ).values(),
  );

  const displayRng =
    config.qMode === 'fixed' && config.shuf ? () => Math.random() : baseRng;

  const questions: QuizQuestion[] = selectedTargets.map((item, idx) => {
    const correct = item.vietnameseMeaning.trim();
    const wrongPool = allMeanings.filter((m) => m.toLowerCase() !== correct.toLowerCase());
    const distractors = shuffleWithRng(wrongPool, baseRng).slice(0, 3);
    const options = shuffleWithRng([correct, ...distractors], displayRng);
    const correctOptionIndex = options.findIndex((o) => o === correct);

    return {
      index: idx + 1,
      vocabId: item.id,
      word: item.word,
      wordForm: item.wordForm,
      correctMeaning: correct,
      options,
      correctOptionIndex,
    };
  });

  if (config.qMode === 'fixed' && config.shuf) {
    return shuffleWithRng(questions, () => Math.random()).map((q, i) => ({
      ...q,
      index: i + 1,
    }));
  }

  return questions;
}

export function formatDurationVietnamese(seconds: number): string {
  const n = Math.max(0, Math.round(seconds));
  const hrs = Math.floor(n / 3600);
  const mins = Math.floor((n % 3600) / 60);
  const secs = n % 60;
  const parts: string[] = [];
  if (hrs > 0) parts.push(`${hrs} giờ`);
  if (mins > 0 || hrs > 0) parts.push(`${hrs > 0 && mins < 10 ? '0' : ''}${mins} phút`);
  parts.push(`${(mins > 0 || hrs > 0) && secs < 10 ? '0' : ''}${secs} giây`);
  return parts.join(' ');
}

export async function submitQuizScore(params: {
  studentName: string;
  quizTitle: string;
  targetSheet: string;
  score: number;
  total: number;
  durationSeconds: number;
  details: QuizSubmissionDetail[];
}): Promise<{ ok: boolean; submissionId: string; error?: string }> {
  const id = `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const percentage = params.total > 0 ? Math.round((params.score / params.total) * 100) : 0;

  const body = {
    id,
    timestamp: new Date().toISOString(),
    name: params.studentName.trim(),
    score: params.score,
    total: params.total,
    percentage,
    testTitle: params.quizTitle,
    examLabel: params.quizTitle,
    durationSeconds: params.durationSeconds,
    durationFormatted: formatDurationVietnamese(params.durationSeconds),
    sheet: params.targetSheet,
    questionDetails: params.details.map((d) => ({
      q: `${d.q} (${d.word})`,
      chosen: d.chosen,
      correct: d.correct,
      isCorrect: d.isCorrect,
    })),
  };

  try {
    const endpoint = `${SHARED_APPS_SCRIPT_URL}?sheet=${encodeURIComponent(params.targetSheet)}`;
    const res = await fetch(endpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify(body),
    });

    if (!res.ok) {
      return { ok: false, submissionId: id, error: `HTTP ${res.status}` };
    }

    const data = (await res.json()) as { status?: string; message?: string };
    if (data.status && data.status !== 'ok') {
      return {
        ok: false,
        submissionId: id,
        error: data.message || 'Lỗi từ máy chủ Google Apps Script',
      };
    }
    return { ok: true, submissionId: id };
  } catch (err) {
    return {
      ok: false,
      submissionId: id,
      error: err instanceof Error ? err.message : 'Không thể kết nối máy chủ lưu điểm',
    };
  }
}

export function getQuizClosureConfigKey(seed: number): string {
  return `vocab_quiz_result_${seed}`;
}

export function computeLowestScoreSummary(records: QuizScoreRecord[]): {
  minPercentage: number;
  lowestIds: string[];
  lowestNames: string[];
  totalStudents: number;
} | null {
  if (records.length === 0) return null;
  let minPercentage = Infinity;
  for (const r of records) {
    const pct = Number(r.percentage);
    if (Number.isFinite(pct) && pct < minPercentage) {
      minPercentage = pct;
    }
  }
  if (!Number.isFinite(minPercentage)) return null;

  const lowestRecords = records.filter((r) => Number(r.percentage) === minPercentage);
  return {
    minPercentage,
    lowestIds: lowestRecords.map((r) => r.id).filter(Boolean),
    lowestNames: Array.from(new Set(lowestRecords.map((r) => r.name).filter(Boolean))),
    totalStudents: records.length,
  };
}

export async function publishQuizSessionClosure(
  closure: QuizSessionClosure,
  passcode: string,
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch(SHARED_APPS_SCRIPT_URL, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'setConfig',
        passcode,
        key: getQuizClosureConfigKey(closure.seed),
        value: closure,
      }),
    });
    if (!res.ok) {
      return { ok: false, error: `HTTP ${res.status}` };
    }
    const data = (await res.json()) as { status?: string; message?: string };
    if (data.status !== 'ok') {
      return { ok: false, error: data.message || 'Không thể công bố kết quả.' };
    }
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: err instanceof Error ? err.message : 'Lỗi kết nối Apps Script.',
    };
  }
}

export async function fetchQuizSessionClosure(seed: number): Promise<QuizSessionClosure | null> {
  try {
    const key = getQuizClosureConfigKey(seed);
    const url = `${SHARED_APPS_SCRIPT_URL}?action=getConfig&key=${encodeURIComponent(key)}&_t=${Date.now()}`;
    const res = await fetch(url, { method: 'GET', cache: 'no-store' });
    if (!res.ok) return null;
    const data = (await res.json()) as { status?: string; value?: QuizSessionClosure | null };
    if (data.status !== 'ok' || !data.value || typeof data.value !== 'object') return null;
    return data.value;
  } catch {
    return null;
  }
}

export async function fetchQuizResultsFromSheet(
  targetSheet: string,
  passcode: string,
): Promise<{ ok: boolean; results: QuizScoreRecord[]; error?: string }> {
  try {
    const url = `${SHARED_APPS_SCRIPT_URL}?sheet=${encodeURIComponent(targetSheet)}&passcode=${encodeURIComponent(passcode)}&_t=${Date.now()}`;
    const res = await fetch(url, { method: 'GET', cache: 'no-store' });
    if (!res.ok) {
      return { ok: false, results: [], error: `HTTP ${res.status}` };
    }
    const data = (await res.json()) as {
      status?: string;
      message?: string;
      results?: QuizScoreRecord[];
    };
    if (data.status === 'unauthorized') {
      return { ok: false, results: [], error: 'Mã Admin (passcode) không đúng.' };
    }
    if (data.status !== 'ok') {
      return { ok: false, results: [], error: data.message || 'Không tải được kết quả.' };
    }
    return { ok: true, results: Array.isArray(data.results) ? data.results : [] };
  } catch (err) {
    return {
      ok: false,
      results: [],
      error: err instanceof Error ? err.message : 'Lỗi kết nối Apps Script.',
    };
  }
}
