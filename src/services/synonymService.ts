import type { SynonymResult, VocabItem } from '../types/vocab';

const CACHE_KEY = 'vocab_classroom_synonym_cache_v1';
const CACHE_TTL_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

interface DatamuseWord {
  word: string;
  score?: number;
}

interface FreeDictMeaning {
  partOfSpeech?: string;
  synonyms?: string[];
  definitions?: Array<{
    definition?: string;
    synonyms?: string[];
  }>;
}

interface FreeDictEntry {
  phonetic?: string;
  phonetics?: Array<{ text?: string; audio?: string }>;
  meanings?: FreeDictMeaning[];
}

function loadCache(): Record<string, SynonymResult> {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (!raw) return {};
    return JSON.parse(raw) as Record<string, SynonymResult>;
  } catch {
    return {};
  }
}

function saveCache(cache: Record<string, SynonymResult>): void {
  try {
    // Keep cache compact (max 500 entries)
    const keys = Object.keys(cache);
    if (keys.length > 500) {
      keys
        .sort((a, b) => cache[a].fetchedAt - cache[b].fetchedAt)
        .slice(0, keys.length - 400)
        .forEach((k) => delete cache[k]);
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    // Ignore storage quota errors
  }
}

function dedupeWords(words: string[], excludeWord: string): string[] {
  const seen = new Set<string>([excludeWord.toLowerCase().trim()]);
  const out: string[] = [];
  for (const w of words) {
    const clean = w.trim();
    const key = clean.toLowerCase();
    if (clean && !seen.has(key)) {
      seen.add(key);
      out.push(clean);
    }
  }
  return out;
}

async function fetchJsonSafe<T>(url: string, timeoutMs = 6000): Promise<T | null> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { signal: controller.signal });
    if (!res.ok) return null;
    return (await res.json()) as T;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Fetches synonyms and near-synonyms for a vocabulary item:
 * 1. Always honors explicit synonyms from the Google Sheet `SYNONYMS` column if present.
 * 2. Enriches via Datamuse API (`rel_syn` + `ml`) and Free Dictionary API (no API key needed).
 * 3. Caches results in localStorage for instant classroom reuse.
 */
export async function lookupSynonyms(item: VocabItem, forceRefresh = false): Promise<SynonymResult> {
  const normalizedWord = item.word.trim().toLowerCase();
  const cache = loadCache();
  const cached = cache[normalizedWord];

  if (!forceRefresh && cached && Date.now() - cached.fetchedAt < CACHE_TTL_MS) {
    // Merge any newly added sheet synonyms on top of cached API result
    if (item.sheetSynonyms.length > 0) {
      const mergedSynonyms = dedupeWords([...item.sheetSynonyms, ...cached.synonyms], normalizedWord);
      return {
        ...cached,
        synonyms: mergedSynonyms,
        source: cached.synonyms.length > 0 || cached.nearSynonyms.length > 0 ? 'mixed' : 'sheet',
      };
    }
    return cached;
  }

  const encoded = encodeURIComponent(normalizedWord);
  const isSingleWord = !/\s/.test(normalizedWord);

  // Query Datamuse (rel_syn = exact synonyms, ml = means-like / near-synonyms) + Free Dictionary in parallel
  const [dmSyn, dmNear, dictEntries] = await Promise.all([
    fetchJsonSafe<DatamuseWord[]>(`https://api.datamuse.com/words?rel_syn=${encoded}&max=8`),
    fetchJsonSafe<DatamuseWord[]>(`https://api.datamuse.com/words?ml=${encoded}&max=10`),
    isSingleWord
      ? fetchJsonSafe<FreeDictEntry[]>(`https://api.dictionaryapi.dev/api/v2/entries/en/${encoded}`)
      : Promise.resolve(null),
  ]);

  const dictSynonyms: string[] = [];
  let phonetic: string | undefined;
  let audioUrl: string | undefined;
  let definition: string | undefined;

  if (Array.isArray(dictEntries) && dictEntries.length > 0) {
    const entry = dictEntries[0];
    phonetic = entry.phonetic || entry.phonetics?.find((p) => p.text)?.text;
    audioUrl = entry.phonetics?.find((p) => p.audio && p.audio.length > 0)?.audio;

    for (const meaning of entry.meanings ?? []) {
      if (meaning.synonyms) dictSynonyms.push(...meaning.synonyms);
      for (const def of meaning.definitions ?? []) {
        if (!definition && def.definition) definition = def.definition;
        if (def.synonyms) dictSynonyms.push(...def.synonyms);
      }
    }
  }

  const apiExactSynonyms = [
    ...(dmSyn ?? []).map((w) => w.word),
    ...dictSynonyms,
  ];

  const allSynonyms = dedupeWords([...item.sheetSynonyms, ...apiExactSynonyms], normalizedWord).slice(0, 10);

  const exactSet = new Set(allSynonyms.map((s) => s.toLowerCase()));
  const nearSynonyms = dedupeWords(
    (dmNear ?? []).map((w) => w.word).filter((w) => !exactSet.has(w.toLowerCase())),
    normalizedWord,
  ).slice(0, 8);

  const hasSheet = item.sheetSynonyms.length > 0;
  const hasApi = apiExactSynonyms.length > 0 || nearSynonyms.length > 0;

  const result: SynonymResult = {
    word: item.word,
    synonyms: allSynonyms,
    nearSynonyms,
    phonetic,
    audioUrl,
    definition,
    source: hasSheet && hasApi ? 'mixed' : hasSheet ? 'sheet' : hasApi ? 'api' : 'none',
    fetchedAt: Date.now(),
  };

  cache[normalizedWord] = result;
  saveCache(cache);
  return result;
}
