import { describe, expect, it } from 'vitest';
import {
  buildGrammarQuizUrl,
  decodeGrammarQuizPayload,
  encodeGrammarQuizPayload,
  generateGrammarQuizQuestions,
} from './grammarQuizService';
import type { GrammarQuizConfigPayload } from '../types/vocab';

describe('grammarQuizService', () => {
  it('encodes and decodes GrammarQuizConfigPayload with custom table/column selections', () => {
    const payload: GrammarQuizConfigPayload = {
      v: 1,
      t: 'Kiểm tra Đại từ & Bị động',
      n: 12,
      m: 5,
      qMode: 'fixed',
      shuf: true,
      seed: 456789,
      dest: 'Grammar_Quiz',
      tables: {
        pronouns: [0, 2, 3],
        active: [],
        passive: [0, 1, 2],
      },
      types: ['mcq', 'context', 'builder', 'grid'],
    };

    const encoded = encodeGrammarQuizPayload(payload);
    const decoded = decodeGrammarQuizPayload(encoded);
    expect(decoded).toEqual(payload);

    const url = buildGrammarQuizUrl('https://dotuannam.github.io/vocab-classroom/', payload);
    expect(url).toContain('?gquiz=');
  });

  it('generates balanced questions across all 4 types respecting selected tables & columns', () => {
    const questions = generateGrammarQuizQuestions({
      n: 12,
      qMode: 'fixed',
      shuf: false,
      seed: 101,
      tables: {
        pronouns: [0, 1, 2, 3, 4],
        active: [0, 1, 2],
        passive: [0, 1, 2],
      },
      types: ['mcq', 'context', 'builder', 'grid'],
    });

    expect(questions).toHaveLength(12);
    const kinds = new Set(questions.map((q) => q.kind));
    expect(kinds.has('mcq')).toBe(true);
    expect(kinds.has('context')).toBe(true);
    expect(kinds.has('builder')).toBe(true);
    expect(kinds.has('grid')).toBe(true);
  });

  it('strictly limits questions when only Passive Voice columns are enabled', () => {
    const questions = generateGrammarQuizQuestions({
      n: 8,
      qMode: 'fixed',
      shuf: false,
      seed: 202,
      tables: {
        pronouns: [],
        active: [],
        passive: [0, 2],
      },
      types: ['mcq', 'builder', 'grid'],
    });

    expect(questions.length).toBeGreaterThan(0);
    for (const q of questions) {
      expect(q.badge).toContain('BỊ ĐỘNG');
    }
  });
});
