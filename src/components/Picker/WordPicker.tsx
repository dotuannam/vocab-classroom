import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Award,
  BookOpen,
  ExternalLink,
  Eye,
  EyeOff,
  Loader2,
  RotateCcw,
  Shuffle,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { lookupSynonyms } from '../../services/synonymService';
import { soundFx, speakEnglish } from '../../services/soundService';
import type { SynonymResult, VocabItem } from '../../types/vocab';

type PickerMode = 'en-to-vn' | 'synonyms';
type SynonymDirection = 'word-to-syn' | 'syn-to-word';

export function WordPicker() {
  const { vocab, setActiveTab, teams, activeTeamIndex, addScore, nextTeamTurn } = useApp();

  const [mode, setMode] = useState<PickerMode>('en-to-vn');
  const [synDirection, setSynDirection] = useState<SynonymDirection>('word-to-syn');
  const [noRepeat, setNoRepeat] = useState(true);
  const [rangeStart, setRangeStart] = useState<number>(1);
  const [rangeEnd, setRangeEnd] = useState<number>(vocab.length || 100);

  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [currentWord, setCurrentWord] = useState<VocabItem | null>(null);
  const [revealed, setRevealed] = useState(false);

  const [synonymData, setSynonymData] = useState<SynonymResult | null>(null);
  const [loadingSyn, setLoadingSyn] = useState(false);

  // Sync rangeEnd when vocab length changes
  useEffect(() => {
    if (vocab.length > 0) {
      setRangeStart(1);
      setRangeEnd(vocab.length);
      setUsedIds([]);
      setCurrentWord(null);
      setRevealed(false);
      setSynonymData(null);
    }
  }, [vocab.length]);

  const pool = useMemo(() => {
    if (vocab.length === 0) return [];
    const startIdx = Math.max(0, Math.min(rangeStart - 1, vocab.length - 1));
    const endIdx = Math.max(startIdx + 1, Math.min(rangeEnd, vocab.length));
    return vocab.slice(startIdx, endIdx);
  }, [vocab, rangeStart, rangeEnd]);

  const remainingPool = useMemo(() => {
    if (!noRepeat) return pool;
    const usedSet = new Set(usedIds);
    return pool.filter((item) => !usedSet.has(item.id));
  }, [pool, usedIds, noRepeat]);

  const fetchSynForItem = useCallback(async (item: VocabItem) => {
    setLoadingSyn(true);
    setSynonymData(null);
    const res = await lookupSynonyms(item);
    setSynonymData(res);
    setLoadingSyn(false);
  }, []);

  const drawNext = useCallback(() => {
    if (pool.length === 0) return;

    let candidates = remainingPool;
    if (candidates.length === 0) {
      // Deck finished -> reset automatically
      setUsedIds([]);
      candidates = pool;
    }

    // Avoid immediate back-to-back repeat when pool has > 1 items
    if (candidates.length > 1 && currentWord) {
      candidates = candidates.filter((c) => c.id !== currentWord.id);
    }

    const picked = candidates[Math.floor(Math.random() * candidates.length)];
    soundFx.draw();
    setCurrentWord(picked);
    setRevealed(false);

    if (noRepeat) {
      setUsedIds((prev) => (prev.includes(picked.id) ? prev : [...prev, picked.id]));
    }

    if (mode === 'synonyms') {
      fetchSynForItem(picked);
    } else {
      setSynonymData(null);
    }
  }, [pool, remainingPool, currentWord, noRepeat, mode, fetchSynForItem]);

  // If user switches to synonyms mode while a word is already on screen, fetch its synonyms
  useEffect(() => {
    if (mode === 'synonyms' && currentWord && synonymData?.word !== currentWord.word) {
      fetchSynForItem(currentWord);
    }
  }, [mode, currentWord, synonymData?.word, fetchSynForItem]);

  // Keyboard shortcuts for classroom presenter / desktop
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        if (currentWord) setRevealed((r) => !r);
      } else if (e.key === 'Enter' || e.key === 'ArrowRight') {
        e.preventDefault();
        drawNext();
      } else if (e.key.toLowerCase() === 's' && currentWord) {
        speakEnglish(currentWord.word, synonymData?.audioUrl);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [currentWord, drawNext, synonymData?.audioUrl]);

  const activeTeam = teams[activeTeamIndex] ?? teams[0];

  const handleAwardPoint = () => {
    if (!activeTeam) return;
    soundFx.correct();
    addScore(activeTeam.id, 1);
    nextTeamTurn();
  };

  if (vocab.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <BookOpen className="mx-auto h-12 w-12 text-slate-300" />
        <h3 className="mt-3 text-lg font-bold text-slate-800">Chưa có danh sách từ vựng</h3>
        <p className="mt-1 text-sm text-slate-500">
          Hãy kết nối Google Sheet trước để bắt đầu bốc từ giảng dạy.
        </p>
        <button
          onClick={() => setActiveTab('sheet')}
          className="mt-4 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 cursor-pointer"
        >
          Kết nối Google Sheet
        </button>
      </div>
    );
  }

  const showTargetWordFront = mode === 'en-to-vn' || synDirection === 'word-to-syn';
  const allSynChips = [...(synonymData?.synonyms ?? []), ...(synonymData?.nearSynonyms ?? [])];

  return (
    <div className="space-y-5">
      {/* Mode & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        {/* Mode Switcher */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              onClick={() => {
                setMode('en-to-vn');
                setRevealed(false);
              }}
              className={`rounded-lg px-3.5 py-2 text-xs font-bold transition sm:text-sm cursor-pointer ${
                mode === 'en-to-vn'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              EN → Nghĩa Tiếng Việt
            </button>
            <button
              onClick={() => {
                setMode('synonyms');
                setRevealed(false);
              }}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition sm:text-sm cursor-pointer ${
                mode === 'synonyms'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Sparkles className="h-3.5 w-3.5" />
              <span>Đồng / Gần nghĩa</span>
            </button>
          </div>

          {mode === 'synonyms' && (
            <button
              onClick={() => {
                setSynDirection((d) => (d === 'word-to-syn' ? 'syn-to-word' : 'word-to-syn'));
                setRevealed(false);
              }}
              className="flex items-center gap-1.5 rounded-xl border border-violet-200 bg-violet-50 px-3 py-2 text-xs font-bold text-violet-700 transition hover:bg-violet-100 cursor-pointer"
              title="Đổi chiều hỏi đáp"
            >
              <ArrowLeftRight className="h-3.5 w-3.5" />
              <span>
                {synDirection === 'word-to-syn'
                  ? 'Hiện từ gốc → Hỏi đồng nghĩa'
                  : 'Hiện đồng nghĩa → Đoán từ gốc'}
              </span>
            </button>
          )}
        </div>

        {/* Deck Controls & Range */}
        <div className="flex flex-wrap items-center gap-3 text-xs font-semibold text-slate-600">
          <div className="flex items-center gap-1.5">
            <span>Phạm vi:</span>
            <input
              type="number"
              min={1}
              max={vocab.length}
              value={rangeStart}
              onChange={(e) => {
                setRangeStart(Math.max(1, Number(e.target.value) || 1));
                setUsedIds([]);
              }}
              className="w-14 rounded-lg border border-slate-200 px-2 py-1 text-center font-bold text-slate-800"
            />
            <span>–</span>
            <input
              type="number"
              min={1}
              max={vocab.length}
              value={rangeEnd}
              onChange={(e) => {
                setRangeEnd(Math.min(vocab.length, Number(e.target.value) || vocab.length));
                setUsedIds([]);
              }}
              className="w-14 rounded-lg border border-slate-200 px-2 py-1 text-center font-bold text-slate-800"
            />
          </div>

          <label className="flex items-center gap-1.5 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={noRepeat}
              onChange={(e) => setNoRepeat(e.target.checked)}
              className="h-4 w-4 rounded accent-indigo-600"
            />
            <span>Không lặp ({pool.length - remainingPool.length}/{pool.length})</span>
          </label>

          {usedIds.length > 0 && (
            <button
              onClick={() => setUsedIds([])}
              title="Làm mới bộ bài"
              className="flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-slate-600 hover:bg-slate-200 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Presentation Stage Card */}
      <div className="relative overflow-hidden rounded-3xl border border-slate-200 bg-white p-6 shadow-md sm:p-10">
        {!currentWord ? (
          <div className="py-12 text-center">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
              <Shuffle className="h-8 w-8" />
            </div>
            <h2 className="mt-4 text-2xl font-extrabold text-slate-900 sm:text-3xl">
              Sẵn sàng bốc từ ({pool.length} từ trong phạm vi)
            </h2>
            <p className="mt-2 text-sm text-slate-500">
              Nhấn <strong>Bốc từ mới</strong> (hoặc phím <kbd className="rounded bg-slate-100 px-1.5 py-0.5 font-mono text-xs">Enter</kbd>) để hiển thị từ lên màn hình lớp học.
            </p>
            <button
              onClick={drawNext}
              className="mt-6 inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-8 py-4 text-lg font-extrabold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 active:scale-[0.98] cursor-pointer"
            >
              <Shuffle className="h-5 w-5" />
              <span>Bốc từ đầu tiên</span>
            </button>
          </div>
        ) : (
          <div key={currentWord.id} className="animate-pop-in space-y-6 text-center">
            {/* Top Meta Row */}
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs font-bold text-slate-400">
              <span className="rounded-full bg-slate-100 px-3 py-1 text-slate-600">
                #{currentWord.no} • {mode === 'en-to-vn' ? 'Nghĩa Tiếng Việt' : 'Đồng / Gần nghĩa'}
              </span>
              <div className="flex items-center gap-2">
                {showTargetWordFront && (
                  <>
                    <button
                      onClick={() => speakEnglish(currentWord.word, synonymData?.audioUrl)}
                      className="inline-flex items-center gap-1.5 rounded-full bg-indigo-50 px-3 py-1 text-indigo-700 transition hover:bg-indigo-100 cursor-pointer"
                      title="Phát âm (phím S)"
                    >
                      <Volume2 className="h-4 w-4" />
                      <span>Phát âm</span>
                    </button>
                    <a
                      href={currentWord.cambridgeUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-3 py-1 text-slate-600 transition hover:bg-slate-200"
                    >
                      <span>Cambridge</span>
                      <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                  </>
                )}
              </div>
            </div>

            {/* Prompt Display (Front of Card) */}
            {showTargetWordFront ? (
              <div className="py-4">
                <div className="flex flex-wrap items-center justify-center gap-3">
                  <h2 className="text-4xl font-extrabold tracking-tight text-slate-900 sm:text-6xl">
                    {currentWord.word}
                  </h2>
                  {currentWord.wordForm && (
                    <span className="rounded-xl bg-indigo-100 px-3.5 py-1.5 text-base font-extrabold text-indigo-700 sm:text-xl">
                      {currentWord.wordForm}
                    </span>
                  )}
                </div>
                {synonymData?.phonetic && (
                  <p className="mt-2 font-mono text-base text-slate-500">{synonymData.phonetic}</p>
                )}
              </div>
            ) : (
              /* Synonym-to-Word Front: Show synonym clues, hide target English word! */
              <div className="py-4">
                <p className="text-xs font-bold tracking-wider text-violet-600 uppercase">
                  Đoán từ tiếng Anh tương ứng với các từ đồng / gần nghĩa sau:
                </p>
                {loadingSyn ? (
                  <div className="mt-6 flex items-center justify-center gap-2 text-violet-600">
                    <Loader2 className="h-6 w-6 animate-spin" />
                    <span className="font-semibold">Đang tra từ đồng / gần nghĩa...</span>
                  </div>
                ) : allSynChips.length > 0 ? (
                  <div className="mt-5 flex flex-wrap justify-center gap-2.5">
                    {synonymData?.synonyms.map((s) => (
                      <span
                        key={s}
                        className="rounded-2xl bg-violet-100 px-5 py-2.5 text-xl font-extrabold text-violet-900 sm:text-2xl"
                      >
                        {s}
                      </span>
                    ))}
                    {synonymData?.nearSynonyms.slice(0, 5).map((s) => (
                      <span
                        key={s}
                        className="rounded-2xl bg-slate-100 px-4 py-2 text-lg font-bold text-slate-700 sm:text-xl"
                      >
                        ~ {s}
                      </span>
                    ))}
                  </div>
                ) : (
                  <div className="mt-4 space-y-2">
                    <p className="text-sm text-amber-700">
                      Không tìm thấy từ đồng nghĩa trực tiếp cho cụm từ này — dùng nghĩa Tiếng Việt làm gợi ý:
                    </p>
                    <p className="text-2xl font-extrabold text-slate-800">{currentWord.vietnameseMeaning}</p>
                  </div>
                )}
                {currentWord.wordForm && (
                  <p className="mt-4 text-sm font-semibold text-slate-500">
                    Gợi ý loại từ: <span className="font-bold text-indigo-600">{currentWord.wordForm}</span>
                  </p>
                )}
              </div>
            )}

            {/* Answer Area (Teacher Controlled Reveal) */}
            <div className="mx-auto max-w-3xl">
              {!revealed ? (
                <button
                  onClick={() => setRevealed(true)}
                  className="group flex w-full flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-indigo-200 bg-indigo-50/50 py-8 text-indigo-700 transition hover:border-indigo-400 hover:bg-indigo-50 cursor-pointer"
                >
                  <Eye className="h-7 w-7 transition group-hover:scale-110" />
                  <span className="text-lg font-extrabold">Nhấn để hiện đáp án</span>
                  <span className="text-xs font-medium text-indigo-500">
                    (Phím tắt: Space)
                  </span>
                </button>
              ) : (
                <div className="animate-pop-in space-y-4 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-6 text-center">
                  {!showTargetWordFront && (
                    <div className="flex flex-wrap items-center justify-center gap-3">
                      <span className="text-3xl font-extrabold text-indigo-950 sm:text-5xl">
                        {currentWord.word}
                      </span>
                      <button
                        onClick={() => speakEnglish(currentWord.word, synonymData?.audioUrl)}
                        className="rounded-xl bg-indigo-100 p-2 text-indigo-700 hover:bg-indigo-200 cursor-pointer"
                      >
                        <Volume2 className="h-5 w-5" />
                      </button>
                    </div>
                  )}

                  {/* Vietnamese Meaning */}
                  <div>
                    <span className="text-xs font-bold tracking-wider text-emerald-700 uppercase">
                      Nghĩa Tiếng Việt
                    </span>
                    <p className="mt-1 text-2xl font-extrabold text-emerald-950 sm:text-4xl">
                      {currentWord.vietnameseMeaning || '(Chưa có nghĩa trong Sheet)'}
                    </p>
                  </div>

                  {/* Synonyms & Near-Synonyms Reveal when in Synonyms (word -> syn) mode */}
                  {mode === 'synonyms' && synDirection === 'word-to-syn' && (
                    <div className="border-t border-emerald-200/80 pt-4">
                      {loadingSyn ? (
                        <div className="flex items-center justify-center gap-2 text-sm text-emerald-700">
                          <Loader2 className="h-4 w-4 animate-spin" />
                          <span>Đang tra từ đồng / gần nghĩa...</span>
                        </div>
                      ) : (
                        <div className="space-y-3">
                          {synonymData && synonymData.synonyms.length > 0 && (
                            <div>
                              <span className="text-xs font-bold text-violet-700 uppercase">
                                Từ đồng nghĩa (Synonyms)
                              </span>
                              <div className="mt-2 flex flex-wrap justify-center gap-2">
                                {synonymData.synonyms.map((s) => (
                                  <span
                                    key={s}
                                    className="rounded-xl bg-violet-600 px-3.5 py-1.5 text-sm font-bold text-white shadow-sm sm:text-base"
                                  >
                                    {s}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {synonymData && synonymData.nearSynonyms.length > 0 && (
                            <div>
                              <span className="text-xs font-bold text-slate-600 uppercase">
                                Từ gần nghĩa (Near-Synonyms)
                              </span>
                              <div className="mt-2 flex flex-wrap justify-center gap-2">
                                {synonymData.nearSynonyms.map((s) => (
                                  <span
                                    key={s}
                                    className="rounded-xl bg-white px-3 py-1 text-sm font-semibold text-slate-700 ring-1 ring-slate-200"
                                  >
                                    {s}
                                  </span>
                                ))}
                              </div>
                            </div>
                          )}

                          {synonymData &&
                            synonymData.synonyms.length === 0 &&
                            synonymData.nearSynonyms.length === 0 && (
                              <p className="text-sm text-slate-600">
                                Chưa có dữ liệu đồng nghĩa từ API cho cụm từ này (bạn có thể thêm cột{' '}
                                <code className="rounded bg-white px-1">SYNONYMS</code> vào Google Sheet).
                              </p>
                            )}

                          {synonymData?.definition && (
                            <p className="text-xs italic text-slate-600">
                              Def: &ldquo;{synonymData.definition}&rdquo;
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Bottom Controls */}
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                onClick={() => setRevealed((r) => !r)}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-5 py-3 text-sm font-bold text-slate-700 transition hover:bg-slate-50 cursor-pointer"
              >
                {revealed ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                <span>{revealed ? 'Ẩn đáp án' : 'Hiện đáp án'}</span>
              </button>

              {activeTeam && (
                <button
                  onClick={handleAwardPoint}
                  style={{ backgroundColor: activeTeam.color }}
                  className="flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-bold text-white shadow-sm transition hover:opacity-90 active:scale-[0.98] cursor-pointer"
                >
                  <Award className="h-4 w-4" />
                  <span>+1 điểm cho {activeTeam.name}</span>
                </button>
              )}

              <button
                onClick={drawNext}
                className="flex items-center gap-2 rounded-xl bg-indigo-600 px-7 py-3 text-base font-extrabold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 active:scale-[0.98] cursor-pointer"
              >
                <Shuffle className="h-5 w-5" />
                <span>Bốc từ tiếp theo</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
