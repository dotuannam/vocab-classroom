import {
  ACTIVE_VOICE_ROWS,
  CONTEXT_SENTENCES,
  PASSIVE_VOICE_ROWS,
  PRONOUN_COLUMNS,
  PRONOUN_ROWS,
  TENSE_COLUMNS,
} from '../data/grammarTables';
import type {
  GrammarGridCell,
  GrammarQuestion,
  GrammarQuestionBuilder,
  GrammarQuestionGrid,
  GrammarQuestionMcq,
  GrammarQuestionType,
  GrammarQuizConfigPayload,
  GrammarTableSelection,
} from '../types/vocab';
import { DEFAULT_QUIZ_HOST_URL } from './quizService';

export const DEFAULT_GRAMMAR_SCORE_TAB = 'Grammar_Quiz';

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

export function encodeGrammarQuizPayload(payload: GrammarQuizConfigPayload): string {
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

export function decodeGrammarQuizPayload(encoded: string): GrammarQuizConfigPayload | null {
  try {
    const padded =
      encoded.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((encoded.length + 3) % 4);
    const binary = atob(padded);
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    const obj = JSON.parse(new TextDecoder().decode(bytes)) as Partial<GrammarQuizConfigPayload>;
    if (obj.v !== 1 || !obj.tables || !obj.n || !obj.m) return null;

    const cleanCols = (cols: unknown, max: number): number[] => {
      if (!Array.isArray(cols)) return [];
      return Array.from(
        new Set(cols.map(Number).filter((c) => Number.isInteger(c) && c >= 0 && c < max)),
      ).sort((a, b) => a - b);
    };

    const tables: GrammarTableSelection = {
      pronouns: cleanCols(obj.tables.pronouns, PRONOUN_COLUMNS.length),
      active: cleanCols(obj.tables.active, TENSE_COLUMNS.length),
      passive: cleanCols(obj.tables.passive, TENSE_COLUMNS.length),
    };

    if (
      tables.pronouns.length === 0 &&
      tables.active.length === 0 &&
      tables.passive.length === 0
    ) {
      return null;
    }

    const validTypes: GrammarQuestionType[] = Array.isArray(obj.types)
      ? obj.types.filter((t): t is GrammarQuestionType =>
          t === 'mcq' || t === 'context' || t === 'builder' || t === 'grid',
        )
      : ['mcq', 'context', 'builder', 'grid'];

    return {
      v: 1,
      t: obj.t || 'Kiểm tra Ngữ pháp',
      n: Math.max(1, Number(obj.n) || 10),
      m: Math.max(1, Number(obj.m) || 5),
      qMode: obj.qMode === 'random' ? 'random' : 'fixed',
      shuf: Boolean(obj.shuf),
      seed: Number(obj.seed) || 123456,
      dest: (obj.dest || DEFAULT_GRAMMAR_SCORE_TAB).trim() || DEFAULT_GRAMMAR_SCORE_TAB,
      tables,
      types: validTypes.length > 0 ? validTypes : ['mcq', 'context', 'builder', 'grid'],
    };
  } catch {
    return null;
  }
}

export function buildGrammarQuizUrl(baseUrl: string, payload: GrammarQuizConfigPayload): string {
  const cleanBase = baseUrl.trim() || DEFAULT_QUIZ_HOST_URL;
  const sep = cleanBase.includes('?') ? '&' : '?';
  return `${cleanBase}${sep}gquiz=${encodeGrammarQuizPayload(payload)}`;
}

function buildMcqCandidates(
  tables: GrammarTableSelection,
  rng: () => number,
): Array<Omit<GrammarQuestionMcq, 'index'>> {
  const list: Array<Omit<GrammarQuestionMcq, 'index'>> = [];

  // 1. Pronouns MCQ
  if (tables.pronouns.length >= 2) {
    for (const row of PRONOUN_ROWS) {
      for (const targetCol of tables.pronouns) {
        const anchorCol =
          tables.pronouns.includes(0) && targetCol !== 0
            ? 0
            : tables.pronouns.find((c) => c !== targetCol) ?? 0;

        const correct = row.cells[targetCol];
        const sameRowOthers = PRONOUN_COLUMNS.map((c) => row.cells[c.index]).filter(
          (v) => v.toLowerCase() !== correct.toLowerCase(),
        );
        const sameColOthers = PRONOUN_ROWS.map((r) => r.cells[targetCol]).filter(
          (v) => v.toLowerCase() !== correct.toLowerCase(),
        );

        const uniqueDistractors: string[] = [];
        for (const cand of [...sameRowOthers, ...sameColOthers]) {
          if (
            cand.toLowerCase() !== correct.toLowerCase() &&
            !uniqueDistractors.some((d) => d.toLowerCase() === cand.toLowerCase())
          ) {
            uniqueDistractors.push(cand);
          }
        }

        const chosenDistractors = shuffleWithRng(uniqueDistractors, rng).slice(0, 3);
        if (chosenDistractors.length === 3) {
          const options = shuffleWithRng([correct, ...chosenDistractors], rng);
          list.push({
            kind: 'mcq',
            badge: 'Bảng Đại từ — Tọa độ',
            prompt: `Cho ${PRONOUN_COLUMNS[anchorCol].label} "${row.cells[anchorCol]}" → Tìm ${PRONOUN_COLUMNS[targetCol].label} tương ứng?`,
            subPrompt: `Hàng ngôi: ${row.label}`,
            options,
            correctOptionIndex: options.indexOf(correct),
            explanation: `Với ${row.label}, ${PRONOUN_COLUMNS[targetCol].label} là "${correct}".`,
          });
        }
      }
    }
  }

  // Reverse classification for unambiguous pronoun cells
  if (tables.pronouns.length >= 4) {
    const ambiguous = new Set(['you', 'it', 'her', 'his', 'its']);
    for (const row of PRONOUN_ROWS) {
      for (const colIdx of tables.pronouns) {
        const val = row.cells[colIdx];
        if (ambiguous.has(val.toLowerCase())) continue;
        const correctLabel = PRONOUN_COLUMNS[colIdx].label;
        const otherLabels = tables.pronouns
          .filter((c) => c !== colIdx)
          .map((c) => PRONOUN_COLUMNS[c].label);
        const distractors = shuffleWithRng(otherLabels, rng).slice(0, 3);
        if (distractors.length === 3) {
          const options = shuffleWithRng([correctLabel, ...distractors], rng);
          list.push({
            kind: 'mcq',
            badge: 'Bảng Đại từ — Phân loại',
            prompt: `Từ "${val}" thuộc cột nào trong bảng Đại từ?`,
            options,
            correctOptionIndex: options.indexOf(correctLabel),
            explanation: `"${val}" là ${correctLabel} của ngôi ${row.label}.`,
          });
        }
      }
    }
  }

  // 2. Active & Passive Voice MCQ
  const allTenseFormulas = Array.from(
    new Set([
      ...ACTIVE_VOICE_ROWS.flatMap((r) => r.cells.map((c) => c.formula)),
      ...PASSIVE_VOICE_ROWS.flatMap((r) => r.cells.map((c) => c.formula)),
    ]),
  );

  const addVoiceMcqs = (
    voiceLabel: string,
    rows: typeof ACTIVE_VOICE_ROWS,
    enabledCols: number[],
  ) => {
    if (enabledCols.length === 0) return;
    for (const row of rows) {
      for (const colIdx of enabledCols) {
        const colName = TENSE_COLUMNS[colIdx].label;
        const formula = row.cells[colIdx].formula;
        const wrongFormulas = shuffleWithRng(
          allTenseFormulas.filter((f) => f !== formula),
          rng,
        ).slice(0, 3);
        const options = shuffleWithRng([formula, ...wrongFormulas], rng);

        list.push({
          kind: 'mcq',
          badge: `${voiceLabel} — Công thức`,
          prompt: `Công thức đúng của thì ${row.label} ${colName} (${voiceLabel}) là gì?`,
          options,
          correctOptionIndex: options.indexOf(formula),
          explanation: `${voiceLabel} • ${row.label} ${colName}: ${formula}`,
        });

        // Reverse: Formula -> Name
        const correctName = `${voiceLabel} — ${row.label} ${colName}`;
        const otherNames: string[] = [];
        for (const r2 of ACTIVE_VOICE_ROWS) {
          for (const c2 of TENSE_COLUMNS) {
            const nm = `CHỦ ĐỘNG — ${r2.label} ${c2.label}`;
            if (nm !== correctName) otherNames.push(nm);
          }
        }
        for (const r2 of PASSIVE_VOICE_ROWS) {
          for (const c2 of TENSE_COLUMNS) {
            const nm = `BỊ ĐỘNG — ${r2.label} ${c2.label}`;
            if (nm !== correctName) otherNames.push(nm);
          }
        }
        const wrongNames = shuffleWithRng(otherNames, rng).slice(0, 3);
        const nameOptions = shuffleWithRng([correctName, ...wrongNames], rng);
        list.push({
          kind: 'mcq',
          badge: `${voiceLabel} — Nhận diện thì`,
          prompt: `Công thức "${formula}" là của thì nào?`,
          options: nameOptions,
          correctOptionIndex: nameOptions.indexOf(correctName),
          explanation: `"${formula}" là công thức ${correctName}.`,
        });
      }
    }
  };

  addVoiceMcqs('CHỦ ĐỘNG', ACTIVE_VOICE_ROWS, tables.active);
  addVoiceMcqs('BỊ ĐỘNG', PASSIVE_VOICE_ROWS, tables.passive);

  return list;
}

function buildContextCandidates(
  tables: GrammarTableSelection,
  rng: () => number,
): Array<Omit<GrammarQuestionMcq, 'index'>> {
  const list: Array<Omit<GrammarQuestionMcq, 'index'>> = [];

  for (const item of CONTEXT_SENTENCES) {
    const allowedCols = tables[item.table];
    if (!allowedCols.includes(item.colIndex)) continue;

    const correctText = item.options[item.correctIndex];
    const shuffledOpts = shuffleWithRng(item.options, rng);
    const badgeMap = {
      pronouns: 'Ngữ cảnh — Đại từ',
      active: 'Ngữ cảnh — Chủ động',
      passive: 'Ngữ cảnh — Bị động',
    };

    list.push({
      kind: 'context',
      badge: badgeMap[item.table],
      prompt: item.sentence,
      subPrompt: 'Chọn đáp án đúng nhất để hoàn thành câu:',
      options: shuffledOpts,
      correctOptionIndex: shuffledOpts.indexOf(correctText),
      explanation: item.explanation,
    });
  }

  return list;
}

function buildBuilderCandidates(
  tables: GrammarTableSelection,
  rng: () => number,
): Array<Omit<GrammarQuestionBuilder, 'index'>> {
  const list: Array<Omit<GrammarQuestionBuilder, 'index'>> = [];
  const distractorPool = [
    'am/is/are',
    'was/were',
    'have/has',
    'had',
    'will',
    'be',
    'been',
    'being',
    'V0',
    'V1',
    'V2/ed',
    'V3/ed',
    'Ving',
  ];

  const collectFrom = (
    voiceLabel: string,
    rows: typeof ACTIVE_VOICE_ROWS,
    enabledCols: number[],
  ) => {
    for (const row of rows) {
      for (const colIdx of enabledCols) {
        const cell = row.cells[colIdx];
        const colName = TENSE_COLUMNS[colIdx].label;
        const extra = shuffleWithRng(
          distractorPool.filter((tok) => !cell.tokens.includes(tok)),
          rng,
        ).slice(0, 3);
        const tokens = shuffleWithRng([...cell.tokens, ...extra], rng);

        list.push({
          kind: 'builder',
          badge: `Ghép công thức — ${voiceLabel}`,
          prompt: `Ghép công thức đúng cho thì ${row.label} ${colName} (${voiceLabel})`,
          subPrompt: 'Chạm lần lượt các mảnh theo đúng thứ tự từ trái sang phải:',
          tokens,
          correctSequence: cell.tokens,
          correctFormulaText: cell.formula,
          explanation: `${voiceLabel} • ${row.label} ${colName}: ${cell.formula}`,
        });
      }
    }
  };

  if (tables.active.length > 0) collectFrom('CHỦ ĐỘNG', ACTIVE_VOICE_ROWS, tables.active);
  if (tables.passive.length > 0) collectFrom('BỊ ĐỘNG', PASSIVE_VOICE_ROWS, tables.passive);

  return list;
}

function buildGridCandidates(
  tables: GrammarTableSelection,
  rng: () => number,
): Array<Omit<GrammarQuestionGrid, 'index'>> {
  const list: Array<Omit<GrammarQuestionGrid, 'index'>> = [];

  // Pronouns row blind-spot
  if (tables.pronouns.length >= 2) {
    for (const row of PRONOUN_ROWS) {
      const enabledCols = tables.pronouns;
      const hideCount = Math.min(enabledCols.length >= 4 ? 3 : 2, enabledCols.length);
      const hiddenIndices = new Set(shuffleWithRng(enabledCols, rng).slice(0, hideCount));

      // Prefer keeping col 0 visible if possible as anchor
      if (enabledCols.includes(0) && hiddenIndices.has(0) && hiddenIndices.size === enabledCols.length) {
        hiddenIndices.delete(0);
      }

      const cells: GrammarGridCell[] = enabledCols.map((cIdx) => ({
        colLabel: PRONOUN_COLUMNS[cIdx].shortLabel,
        value: row.cells[cIdx],
        hidden: hiddenIndices.has(cIdx),
      }));

      const correctByCol: Record<string, string> = {};
      const answerValues: string[] = [];
      for (const c of cells) {
        if (c.hidden) {
          correctByCol[c.colLabel] = c.value;
          answerValues.push(c.value);
        }
      }

      // Distractor pool from same row & nearby rows
      const sameRowTrap = row.cells.filter((v) => !answerValues.includes(v));
      const otherRowTrap = PRONOUN_ROWS.filter((r) => r.key !== row.key).flatMap((r) =>
        enabledCols.map((c) => r.cells[c]),
      );
      const distractors = shuffleWithRng(
        Array.from(new Set([...sameRowTrap, ...otherRowTrap])).filter(
          (v) => !answerValues.includes(v),
        ),
        rng,
      ).slice(0, 3);

      const choices = shuffleWithRng([...answerValues, ...distractors], rng);

      list.push({
        kind: 'grid',
        badge: 'Điền bảng — Đại từ',
        prompt: `Hoàn thành các ô còn thiếu (?) cho hàng "${row.label}":`,
        rowLabel: row.label,
        cells,
        choices,
        correctByCol,
        explanation: enabledCols
          .map((cIdx) => `${PRONOUN_COLUMNS[cIdx].shortLabel}: ${row.cells[cIdx]}`)
          .join(' | '),
      });
    }
  }

  // Active / Passive row blind-spot
  const addTenseGrids = (
    voiceLabel: string,
    rows: typeof ACTIVE_VOICE_ROWS,
    enabledCols: number[],
  ) => {
    if (enabledCols.length < 2) return;
    const allVoiceFormulas = rows.flatMap((r) => r.cells.map((c) => c.formula));

    for (const row of rows) {
      const hideCount = Math.min(2, enabledCols.length);
      const hiddenIndices = new Set(shuffleWithRng(enabledCols, rng).slice(0, hideCount));

      const cells: GrammarGridCell[] = enabledCols.map((cIdx) => ({
        colLabel: TENSE_COLUMNS[cIdx].shortLabel,
        value: row.cells[cIdx].formula,
        hidden: hiddenIndices.has(cIdx),
      }));

      const correctByCol: Record<string, string> = {};
      const answerValues: string[] = [];
      for (const c of cells) {
        if (c.hidden) {
          correctByCol[c.colLabel] = c.value;
          answerValues.push(c.value);
        }
      }

      const distractors = shuffleWithRng(
        Array.from(new Set(allVoiceFormulas)).filter((f) => !answerValues.includes(f)),
        rng,
      ).slice(0, 2);

      list.push({
        kind: 'grid',
        badge: `Điền bảng — ${voiceLabel}`,
        prompt: `Điền công thức còn thiếu (?) cho hàng ${voiceLabel} — ${row.label}:`,
        rowLabel: `${voiceLabel} • ${row.label}`,
        cells,
        choices: shuffleWithRng([...answerValues, ...distractors], rng),
        correctByCol,
        explanation: enabledCols
          .map((cIdx) => `${TENSE_COLUMNS[cIdx].shortLabel}: ${row.cells[cIdx].formula}`)
          .join(' | '),
      });
    }
  };

  addTenseGrids('CHỦ ĐỘNG', ACTIVE_VOICE_ROWS, tables.active);
  addTenseGrids('BỊ ĐỘNG', PASSIVE_VOICE_ROWS, tables.passive);

  return list;
}

export function generateGrammarQuizQuestions(
  config: Pick<GrammarQuizConfigPayload, 'n' | 'qMode' | 'shuf' | 'seed' | 'tables' | 'types'>,
): GrammarQuestion[] {
  const rng = config.qMode === 'random' ? () => Math.random() : mulberry32(config.seed);

  const buckets: Partial<Record<GrammarQuestionType, Array<Omit<GrammarQuestion, 'index'>>>> = {};

  if (config.types.includes('mcq')) {
    const items = shuffleWithRng(buildMcqCandidates(config.tables, rng), rng);
    if (items.length > 0) buckets.mcq = items;
  }
  if (config.types.includes('context')) {
    const items = shuffleWithRng(buildContextCandidates(config.tables, rng), rng);
    if (items.length > 0) buckets.context = items;
  }
  if (config.types.includes('builder')) {
    const items = shuffleWithRng(buildBuilderCandidates(config.tables, rng), rng);
    if (items.length > 0) buckets.builder = items;
  }
  if (config.types.includes('grid')) {
    const items = shuffleWithRng(buildGridCandidates(config.tables, rng), rng);
    if (items.length > 0) buckets.grid = items;
  }

  // Round-robin across available enabled question types so the quiz blends all selected styles evenly
  const activeTypes = Object.keys(buckets) as GrammarQuestionType[];
  if (activeTypes.length === 0) return [];

  const picked: Array<Omit<GrammarQuestion, 'index'>> = [];
  const cursors: Record<string, number> = {};
  for (const t of activeTypes) cursors[t] = 0;

  let guard = 0;
  while (picked.length < config.n && guard < config.n * 6) {
    let addedInRound = false;
    for (const t of activeTypes) {
      if (picked.length >= config.n) break;
      const list = buckets[t] ?? [];
      const idx = cursors[t];
      if (idx < list.length) {
        picked.push(list[idx]);
        cursors[t] = idx + 1;
        addedInRound = true;
      }
    }
    if (!addedInRound) break;
    guard++;
  }

  const finalDisplay =
    config.qMode === 'fixed' && config.shuf ? shuffleWithRng(picked, () => Math.random()) : picked;

  return finalDisplay.map((q, idx) => ({
    ...q,
    index: idx + 1,
  })) as GrammarQuestion[];
}
