import type { VocabItem } from '../types/vocab';

/**
 * RFC-4180 compliant CSV parser that properly handles quoted fields,
 * escaped quotes (""), and embedded newlines inside quoted cells.
 */
export function parseCsvMatrix(csvText: string): string[][] {
  const rows: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  // Strip UTF-8 BOM if present
  const text = csvText.charCodeAt(0) === 0xfeff ? csvText.slice(1) : csvText;

  for (let i = 0; i < text.length; i++) {
    const ch = text[i];

    if (inQuotes) {
      if (ch === '"') {
        if (i + 1 < text.length && text[i + 1] === '"') {
          currentField += '"';
          i++; // skip escaped quote
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
    } else {
      if (ch === '"') {
        inQuotes = true;
      } else if (ch === ',') {
        currentRow.push(currentField);
        currentField = '';
      } else if (ch === '\r') {
        if (i + 1 < text.length && text[i + 1] === '\n') {
          i++;
        }
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else if (ch === '\n') {
        currentRow.push(currentField);
        rows.push(currentRow);
        currentRow = [];
        currentField = '';
      } else {
        currentField += ch;
      }
    }
  }

  // Push final field/row if non-empty
  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField);
    rows.push(currentRow);
  }

  return rows;
}

function cleanCell(value: string | undefined): string {
  if (!value) return '';
  return value.replace(/\r?\n/g, ' ').replace(/\s+/g, ' ').trim();
}

function normalizeHeader(value: string): string {
  return cleanCell(value)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

interface ColumnMap {
  no: number;
  word: number;
  wordForm: number;
  vietnamese: number;
  english: number;
  synonyms: number;
}

function detectColumns(headerRow: string[]): ColumnMap {
  const norm = headerRow.map(normalizeHeader);

  const findIndex = (patterns: RegExp[]): number => {
    for (const pat of patterns) {
      const idx = norm.findIndex((h) => pat.test(h));
      if (idx !== -1) return idx;
    }
    return -1;
  };

  const no = findIndex([/^no\.?$/, /^stt$/, /^#$/, /^index$/]);
  const wordForm = findIndex([/word\s*form/, /loai\s*tu/, /pos/, /part\s*of\s*speech/, /^form$/]);
  const vietnamese = findIndex([/vietnamese/, /nghia\s*tieng\s*viet/, /tieng\s*viet/, /^meaning$/, /^nghia$/]);
  const synonyms = findIndex([/synonym/, /dong\s*nghia/, /gan\s*nghia/, /similar/]);
  const english = findIndex([/english\s*meaning/, /cambridge/, /definition/, /nghia\s*tieng\s*anh/]);

  // Word column: avoid matching wordForm or english meaning
  let word = norm.findIndex(
    (h, idx) =>
      idx !== wordForm &&
      idx !== english &&
      idx !== vietnamese &&
      idx !== synonyms &&
      (/^word/.test(h) || /tu\s*\/?\s*cum\s*tu/.test(h) || /vocab/.test(h) || /tu\s*vung/.test(h) || /^english$/.test(h)),
  );

  // Fallback positional mapping when headers are missing or non-standard
  if (word === -1) {
    word = no === 0 ? 1 : 0;
  }

  const finalVietnamese =
    vietnamese !== -1
      ? vietnamese
      : wordForm !== -1
        ? wordForm + 1
        : word + 1;

  return {
    no,
    word,
    wordForm,
    vietnamese: finalVietnamese,
    english,
    synonyms,
  };
}

function isSubHeaderRow(word: string, vietnamese: string): boolean {
  const nw = normalizeHeader(word);
  const nv = normalizeHeader(vietnamese);
  const wordHeaderLike = /^(word|tu\s*\/?\s*cum\s*tu|tu\s*vung|vocabulary|english)$/.test(nw);
  const vnHeaderLike = /^(vietnamese\s*meaning|nghia\s*tieng\s*viet|nghia|meaning)$/.test(nv);
  return wordHeaderLike || vnHeaderLike;
}

export function buildCambridgeUrl(word: string): string {
  const slug = encodeURIComponent(word.trim().toLowerCase().replace(/\s+/g, '-'));
  return `https://dictionary.cambridge.org/dictionary/english/${slug}`;
}

export function parseSheetCsvToVocab(csvText: string): VocabItem[] {
  const matrix = parseCsvMatrix(csvText);
  if (matrix.length === 0) return [];

  // Find the first non-empty row as header
  let headerIdx = matrix.findIndex((row) => row.some((cell) => cleanCell(cell).length > 0));
  if (headerIdx === -1) return [];

  const cols = detectColumns(matrix[headerIdx]);
  const items: VocabItem[] = [];

  for (let i = headerIdx + 1; i < matrix.length; i++) {
    const row = matrix[i];
    const word = cleanCell(row[cols.word]);
    const vietnamese = cleanCell(row[cols.vietnamese]);

    // Skip empty rows or rows without an English word
    if (!word) continue;
    // Skip duplicate Vietnamese sub-header rows (e.g., "STT | Từ / Cụm từ | Nghĩa tiếng Việt")
    if (isSubHeaderRow(word, vietnamese)) continue;

    const no = cols.no !== -1 ? cleanCell(row[cols.no]) : String(items.length + 1);
    const wordForm = cols.wordForm !== -1 ? cleanCell(row[cols.wordForm]) : '';
    const rawEnglish = cols.english !== -1 ? cleanCell(row[cols.english]) : '';
    const englishMeaning = /^tra\s*cambridge$/i.test(rawEnglish) ? '' : rawEnglish;

    const rawSynonyms = cols.synonyms !== -1 ? row[cols.synonyms] ?? '' : '';
    const sheetSynonyms = rawSynonyms
      .split(/[,;/\n]+/)
      .map((s) => cleanCell(s))
      .filter((s) => s.length > 0 && s.toLowerCase() !== word.toLowerCase());

    items.push({
      id: `${i}-${word.toLowerCase()}`,
      rowNumber: i + 1,
      no: no || String(items.length + 1),
      word,
      wordForm,
      vietnameseMeaning: vietnamese,
      englishMeaning,
      sheetSynonyms,
      cambridgeUrl: buildCambridgeUrl(word),
    });
  }

  return items;
}

/**
 * Deterministic FNV-1a 32-bit hash of vocabulary items for detecting sheet updates.
 */
export function computeVocabHash(items: VocabItem[]): string {
  const payload = items
    .map((x) => `${x.word}|${x.wordForm}|${x.vietnameseMeaning}|${x.sheetSynonyms.join(',')}`)
    .join('\n');

  let hash = 0x811c9dc5;
  for (let i = 0; i < payload.length; i++) {
    hash ^= payload.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return (hash >>> 0).toString(16);
}
