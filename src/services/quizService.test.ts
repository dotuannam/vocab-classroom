import { describe, expect, it } from 'vitest';
import {
  buildQuizUrl,
  computeLowestScoreSummary,
  decodeQuizPayload,
  encodeQuizPayload,
  formatDurationVietnamese,
  generateQuizQuestions,
  getValidQuizPool,
} from './quizService';
import type { QuizConfigPayload, QuizScoreRecord, VocabItem } from '../types/vocab';

const SAMPLE_VOCAB: VocabItem[] = [
  {
    id: '1-contribute',
    rowNumber: 2,
    no: '1',
    word: 'contribute',
    wordForm: 'V',
    vietnameseMeaning: 'đóng góp',
    englishMeaning: '',
    sheetSynonyms: [],
    cambridgeUrl: '',
  },
  {
    id: '2-exposition',
    rowNumber: 3,
    no: '2',
    word: 'exposition',
    wordForm: 'N',
    vietnameseMeaning: 'triển lãm',
    englishMeaning: '',
    sheetSynonyms: [],
    cambridgeUrl: '',
  },
  {
    id: '3-arrange',
    rowNumber: 4,
    no: '3',
    word: 'arrange',
    wordForm: 'V',
    vietnameseMeaning: 'sắp xếp',
    englishMeaning: '',
    sheetSynonyms: [],
    cambridgeUrl: '',
  },
  {
    id: '4-fellow',
    rowNumber: 5,
    no: '4',
    word: 'fellow',
    wordForm: 'N',
    vietnameseMeaning: 'đồng nghiệp',
    englishMeaning: '',
    sheetSynonyms: [],
    cambridgeUrl: '',
  },
  {
    id: '5-patent',
    rowNumber: 6,
    no: '5',
    word: 'patent',
    wordForm: 'V,N',
    vietnameseMeaning: 'bằng sáng chế',
    englishMeaning: '',
    sheetSynonyms: [],
    cambridgeUrl: '',
  },
  {
    id: '6-empty',
    rowNumber: 7,
    no: '6',
    word: 'orphan',
    wordForm: 'N',
    vietnameseMeaning: '',
    englishMeaning: '',
    sheetSynonyms: [],
    cambridgeUrl: '',
  },
];

describe('quizService', () => {
  it('encodes and decodes Vietnamese QuizConfigPayload cleanly', () => {
    const payload: QuizConfigPayload = {
      v: 1,
      t: 'Kiểm tra Từ vựng Unit 1',
      sid: '1X0WvqwqPVE5hRmNmVT_26vUHmzIxXWZ0-1P_1OCYA9o',
      gid: '0',
      rs: 1,
      re: 50,
      n: 15,
      m: 10,
      qMode: 'fixed',
      shuf: true,
      seed: 987654,
      dest: 'Vocab_Quiz',
    };

    const encoded = encodeQuizPayload(payload);
    const decoded = decodeQuizPayload(encoded);
    expect(decoded).toEqual(payload);

    const url = buildQuizUrl('https://dotuannam.github.io/vocab-classroom/', payload);
    expect(url).toContain('?quiz=');
  });

  it('filters out words without Vietnamese meanings', () => {
    const pool = getValidQuizPool(SAMPLE_VOCAB, 1, 6);
    expect(pool).toHaveLength(5);
  });

  it('generates deterministic 4-choice questions in fixed mode', () => {
    const pool = getValidQuizPool(SAMPLE_VOCAB, 1, 5);
    const q1 = generateQuizQuestions(pool, SAMPLE_VOCAB, {
      n: 4,
      qMode: 'fixed',
      shuf: false,
      seed: 42,
    });
    const q2 = generateQuizQuestions(pool, SAMPLE_VOCAB, {
      n: 4,
      qMode: 'fixed',
      shuf: false,
      seed: 42,
    });

    expect(q1).toHaveLength(4);
    expect(q1).toEqual(q2);
    for (const q of q1) {
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options[q.correctOptionIndex]).toBe(q.correctMeaning);
    }
  });

  it('formats duration in Vietnamese', () => {
    expect(formatDurationVietnamese(65)).toBe('1 phút 05 giây');
    expect(formatDurationVietnamese(42)).toBe('42 giây');
  });

  it('finds all lowest-percentage students including ties', () => {
    const records: QuizScoreRecord[] = [
      { id: '1', timestamp: '', name: 'An', score: 8, total: 10, percentage: 80 },
      { id: '2', timestamp: '', name: 'Bình', score: 3, total: 10, percentage: 30 },
      { id: '3', timestamp: '', name: 'Chi', score: 3, total: 10, percentage: 30 },
      { id: '4', timestamp: '', name: 'Dũng', score: 9, total: 10, percentage: 90 },
    ];
    const summary = computeLowestScoreSummary(records);
    expect(summary).toEqual({
      minPercentage: 30,
      lowestIds: ['2', '3'],
      lowestNames: ['Bình', 'Chi'],
      totalStudents: 4,
    });
    expect(computeLowestScoreSummary([])).toBeNull();
  });
});
