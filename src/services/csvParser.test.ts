import { describe, expect, it } from 'vitest';
import { computeVocabHash, parseCsvMatrix, parseSheetCsvToVocab } from './csvParser';
import { parseGoogleSheetUrl } from './sheetService';

describe('csvParser', () => {
  it('parses quoted multiline cells and cleans whitespace', () => {
    const sampleCsv = [
      'NO.,WORD,WORD FORM,VIETNAMESE MEANING,ENGLISH MEANING (CAMBRIDGE)',
      '1,contribute,V,đóng góp,Tra Cambridge',
      '10,patent,"V,N",bằng sáng chế,Tra Cambridge',
      '14,"process\n",V,"quá trình\n",Tra Cambridge',
      '146,,,,Tra Cambridge',
    ].join('\n');

    const items = parseSheetCsvToVocab(sampleCsv);
    expect(items).toHaveLength(3);
    expect(items[0]).toMatchObject({
      no: '1',
      word: 'contribute',
      wordForm: 'V',
      vietnameseMeaning: 'đóng góp',
      englishMeaning: '',
    });
    expect(items[1].wordForm).toBe('V,N');
    expect(items[2].word).toBe('process');
    expect(items[2].vietnameseMeaning).toBe('quá trình');
  });

  it('skips Vietnamese sub-header rows like FINAL tab', () => {
    const finalTabCsv = [
      'NO.,WORD,VIETNAMESE MEANING,ENGLISH MEANING (CAMBRIDGE)',
      'STT,Từ / Cụm từ,Nghĩa tiếng Việt,Tra Cambridge',
      '1,Comprehension,Sự thấu hiểu,Tra Cambridge',
      '2,Manufacturing plant,Nhà máy sản xuất,Tra Cambridge',
    ].join('\n');

    const items = parseSheetCsvToVocab(finalTabCsv);
    expect(items).toHaveLength(2);
    expect(items[0].word).toBe('Comprehension');
    expect(items[1].vietnameseMeaning).toBe('Nhà máy sản xuất');
  });

  it('extracts optional SYNONYMS column when present', () => {
    const csvWithSyn = [
      'NO.,WORD,WORD FORM,VIETNAMESE MEANING,SYNONYMS',
      '1,contribute,V,đóng góp,"donate, provide; give"',
    ].join('\n');

    const items = parseSheetCsvToVocab(csvWithSyn);
    expect(items[0].sheetSynonyms).toEqual(['donate', 'provide', 'give']);
  });

  it('computes deterministic hash and detects changes', () => {
    const itemsA = parseSheetCsvToVocab('NO.,WORD,VIETNAMESE MEANING\n1,apple,táo');
    const itemsB = parseSheetCsvToVocab('NO.,WORD,VIETNAMESE MEANING\n1,apple,quả táo');
    expect(computeVocabHash(itemsA)).toBe(computeVocabHash(itemsA));
    expect(computeVocabHash(itemsA)).not.toBe(computeVocabHash(itemsB));
  });

  it('handles escaped double quotes in CSV matrix', () => {
    const matrix = parseCsvMatrix('A,B\n"say ""hello""",world');
    expect(matrix[1][0]).toBe('say "hello"');
  });
});

describe('parseGoogleSheetUrl', () => {
  it('extracts sheet ID and default gid=0 from edit link', () => {
    const parsed = parseGoogleSheetUrl(
      'https://docs.google.com/spreadsheets/d/1X0WvqwqPVE5hRmNmVT_26vUHmzIxXWZ0-1P_1OCYA9o/edit',
    );
    expect(parsed).toEqual({
      sheetId: '1X0WvqwqPVE5hRmNmVT_26vUHmzIxXWZ0-1P_1OCYA9o',
      gid: '0',
    });
  });

  it('extracts explicit gid from URL hash or query', () => {
    const parsed = parseGoogleSheetUrl(
      'https://docs.google.com/spreadsheets/d/1X0WvqwqPVE5hRmNmVT_26vUHmzIxXWZ0-1P_1OCYA9o/edit#gid=762372688',
    );
    expect(parsed).toEqual({
      sheetId: '1X0WvqwqPVE5hRmNmVT_26vUHmzIxXWZ0-1P_1OCYA9o',
      gid: '762372688',
    });
  });

  it('returns null for invalid URLs', () => {
    expect(parseGoogleSheetUrl('https://google.com')).toBeNull();
    expect(parseGoogleSheetUrl('')).toBeNull();
  });
});
