import { useCallback, useEffect, useState } from 'react';
import { Check, Clock, Eye, EyeOff, Flame, Play, RotateCcw, SkipForward, Sparkles, Trophy } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { lookupSynonyms } from '../../services/synonymService';
import { soundFx } from '../../services/soundService';
import type { SynonymResult, VocabItem } from '../../types/vocab';

type Phase = 'ready' | 'playing' | 'summary';

interface RoundEntry {
  item: VocabItem;
  status: 'correct' | 'skipped';
}

export function HotSeatGame() {
  const { vocab, teams, activeTeamIndex, addScore, nextTeamTurn } = useApp();

  const [duration, setDuration] = useState(90);
  const [showVnMeaning, setShowVnMeaning] = useState(true);
  const [showSynClues, setShowSynClues] = useState(true);
  const [pausedHidden, setPausedHidden] = useState(false);

  const [phase, setPhase] = useState<Phase>('ready');
  const [timeLeft, setTimeLeft] = useState(90);
  const [currentWord, setCurrentWord] = useState<VocabItem | null>(null);
  const [synData, setSynData] = useState<SynonymResult | null>(null);
  const [usedIds, setUsedIds] = useState<string[]>([]);
  const [entries, setEntries] = useState<RoundEntry[]>([]);

  const activeTeam = teams[activeTeamIndex] ?? teams[0];

  const drawNextWord = useCallback(
    (alreadyUsed: string[]): VocabItem => {
      const available = vocab.filter((v) => !alreadyUsed.includes(v.id));
      const pool = available.length > 0 ? available : vocab;
      return pool[Math.floor(Math.random() * pool.length)];
    },
    [vocab],
  );

  // Fetch synonym clues in background for teammates
  useEffect(() => {
    if (phase !== 'playing' || !currentWord || !showSynClues) {
      setSynData(null);
      return;
    }
    let cancelled = false;
    lookupSynonyms(currentWord).then((res) => {
      if (!cancelled) setSynData(res);
    });
    return () => {
      cancelled = true;
    };
  }, [phase, currentWord, showSynClues]);

  const finishRound = useCallback(
    (finalEntries: RoundEntry[]) => {
      setPhase('summary');
      setPausedHidden(false);
      soundFx.timeUp();
      const earned = finalEntries.filter((e) => e.status === 'correct').length;
      if (earned > 0 && activeTeam) {
        addScore(activeTeam.id, earned);
      }
    },
    [activeTeam, addScore],
  );

  useEffect(() => {
    if (phase !== 'playing' || pausedHidden) return;
    if (timeLeft <= 0) {
      finishRound(entries);
      return;
    }
    const timer = window.setTimeout(() => {
      const next = timeLeft - 1;
      setTimeLeft(next);
      if (next <= 10 && next > 0) {
        soundFx.urgentTick();
      }
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [phase, pausedHidden, timeLeft, entries, finishRound]);

  const startTurn = () => {
    const first = drawNextWord(usedIds);
    soundFx.draw();
    setCurrentWord(first);
    setUsedIds((prev) => [...prev, first.id]);
    setEntries([]);
    setTimeLeft(duration);
    setPausedHidden(false);
    setPhase('playing');
  };

  const handleAction = useCallback(
    (status: 'correct' | 'skipped') => {
      if (phase !== 'playing' || pausedHidden || !currentWord) return;
      if (status === 'correct') {
        soundFx.correct();
      } else {
        soundFx.wrong();
      }
      const nextEntries = [...entries, { item: currentWord, status }];
      setEntries(nextEntries);

      const nextUsed = [...usedIds, currentWord.id];
      const nextWord = drawNextWord(nextUsed);
      setUsedIds([...nextUsed, nextWord.id]);
      setCurrentWord(nextWord);
    },
    [phase, pausedHidden, currentWord, entries, usedIds, drawNextWord],
  );

  useEffect(() => {
    if (phase !== 'playing') return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
        e.preventDefault();
        handleAction('correct');
      } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
        e.preventDefault();
        handleAction('skipped');
      } else if (e.code === 'Space') {
        e.preventDefault();
        setPausedHidden((p) => !p);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [phase, handleAction]);

  const correctCount = entries.filter((e) => e.status === 'correct').length;
  const clueChips = [...(synData?.synonyms ?? []), ...(synData?.nearSynonyms ?? [])].slice(0, 6);

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-md sm:p-10">
      {/* READY SCREEN */}
      {phase === 'ready' && (
        <div className="mx-auto max-w-xl space-y-6 py-6 text-center">
          <div className="inline-flex items-center gap-2 rounded-full bg-rose-50 px-4 py-1.5 text-sm font-bold text-rose-700">
            <Flame className="h-4 w-4" />
            <span>Hot Seat — Ghế nóng trình chiếu</span>
          </div>

          <h2 className="text-3xl font-extrabold text-slate-900 sm:text-4xl">
            Ghế nóng:{' '}
            <span style={{ color: activeTeam?.color ?? '#e11d48' }}>
              {activeTeam?.name ?? 'Đội 1'}
            </span>
          </h2>

          <p className="text-sm text-slate-600">
            Mời 1 học sinh ngồi quay lưng lại màn hình. Các thành viên cùng đội nhìn từ trên màn chiếu và giải thích bằng lời (không được nói ra từ gốc) để bạn đoán đúng càng nhiều càng tốt!
          </p>

          <div className="flex flex-wrap items-center justify-center gap-4 rounded-2xl bg-slate-50 p-4">
            <div className="flex items-center gap-2">
              <Clock className="h-4 w-4 text-slate-500" />
              <span className="text-xs font-bold text-slate-600 uppercase">Thời gian:</span>
              {[60, 90, 120].map((sec) => (
                <button
                  key={sec}
                  onClick={() => setDuration(sec)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-bold cursor-pointer ${
                    duration === sec
                      ? 'bg-rose-600 text-white'
                      : 'bg-white text-slate-700 ring-1 ring-slate-200'
                  }`}
                >
                  {sec}s
                </button>
              ))}
            </div>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showVnMeaning}
                onChange={(e) => setShowVnMeaning(e.target.checked)}
                className="h-4 w-4 rounded accent-rose-600"
              />
              <span>Hiện nghĩa Việt</span>
            </label>

            <label className="flex items-center gap-2 text-xs font-semibold text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={showSynClues}
                onChange={(e) => setShowSynClues(e.target.checked)}
                className="h-4 w-4 rounded accent-rose-600"
              />
              <span>Gợi ý đồng nghĩa cho đội</span>
            </label>
          </div>

          <button
            onClick={startTurn}
            className="inline-flex items-center gap-2 rounded-2xl bg-gradient-to-r from-rose-600 to-orange-500 px-8 py-4 text-lg font-extrabold text-white shadow-lg shadow-rose-200 transition hover:opacity-95 active:scale-[0.98] cursor-pointer"
          >
            <Play className="h-5 w-5" />
            <span>Bắt đầu Ghế Nóng!</span>
          </button>
        </div>
      )}

      {/* PLAYING SCREEN */}
      {phase === 'playing' && currentWord && (
        <div className="space-y-6 text-center">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span
              className="rounded-xl px-4 py-2 text-sm font-extrabold text-white"
              style={{ backgroundColor: activeTeam?.color ?? '#e11d48' }}
            >
              {activeTeam?.name} • +{correctCount} điểm
            </span>

            <div
              className={`flex items-center gap-2 rounded-2xl px-5 py-2 text-2xl font-black ${
                timeLeft <= 10
                  ? 'animate-urgent bg-rose-100 text-rose-600'
                  : 'bg-slate-100 text-slate-900'
              }`}
            >
              <Clock className="h-6 w-6" />
              <span>{timeLeft}s</span>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={() => setPausedHidden((p) => !p)}
                className="flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
              >
                {pausedHidden ? <Eye className="h-4 w-4" /> : <EyeOff className="h-4 w-4" />}
                <span>{pausedHidden ? 'Tiếp tục' : 'Tạm ẩn'}</span>
              </button>
              <button
                onClick={() => finishRound(entries)}
                className="rounded-xl border border-slate-200 px-3 py-2 text-xs font-bold text-slate-500 hover:bg-slate-50 cursor-pointer"
              >
                Kết thúc
              </button>
            </div>
          </div>

          {pausedHidden ? (
            <div className="rounded-3xl border-2 border-dashed border-slate-300 bg-slate-50 py-20 text-center">
              <p className="text-xl font-extrabold text-slate-600">Đã tạm ẩn từ & dừng đồng hồ</p>
              <button
                onClick={() => setPausedHidden(false)}
                className="mt-4 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-bold text-white cursor-pointer"
              >
                Hiện lại & tiếp tục
              </button>
            </div>
          ) : (
            <div
              key={currentWord.id}
              className="animate-pop-in rounded-3xl bg-gradient-to-br from-rose-50 via-orange-50 to-amber-50 px-6 py-12 ring-2 ring-rose-200"
            >
              <h2 className="text-5xl font-black tracking-tight text-slate-950 sm:text-7xl">
                {currentWord.word}
              </h2>

              {currentWord.wordForm && (
                <span className="mt-4 inline-block rounded-xl bg-white px-4 py-1.5 text-lg font-extrabold text-rose-700 shadow-sm">
                  {currentWord.wordForm}
                </span>
              )}

              {showVnMeaning && currentWord.vietnameseMeaning && (
                <p className="mt-4 text-2xl font-bold text-slate-800 sm:text-3xl">
                  {currentWord.vietnameseMeaning}
                </p>
              )}

              {showSynClues && clueChips.length > 0 && (
                <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
                  <span className="inline-flex items-center gap-1 text-xs font-bold text-orange-700 uppercase">
                    <Sparkles className="h-3.5 w-3.5" />
                    Gợi ý cho đội:
                  </span>
                  {clueChips.map((chip) => (
                    <span
                      key={chip}
                      className="rounded-xl bg-white/90 px-3 py-1 text-sm font-bold text-slate-700 shadow-sm ring-1 ring-orange-200"
                    >
                      {chip}
                    </span>
                  ))}
                </div>
              )}
            </div>
          )}

          <div className="grid grid-cols-2 gap-4">
            <button
              disabled={pausedHidden}
              onClick={() => handleAction('skipped')}
              className="flex items-center justify-center gap-2 rounded-2xl bg-amber-100 py-5 text-lg font-extrabold text-amber-800 transition hover:bg-amber-200 disabled:opacity-50 cursor-pointer"
            >
              <SkipForward className="h-6 w-6" />
              <span>Bỏ qua (←)</span>
            </button>
            <button
              disabled={pausedHidden}
              onClick={() => handleAction('correct')}
              className="flex items-center justify-center gap-2 rounded-2xl bg-emerald-600 py-5 text-lg font-extrabold text-white shadow-lg shadow-emerald-200 transition hover:bg-emerald-700 disabled:opacity-50 cursor-pointer"
            >
              <Check className="h-6 w-6" />
              <span>Đoán đúng +1 (→)</span>
            </button>
          </div>
        </div>
      )}

      {/* SUMMARY SCREEN */}
      {phase === 'summary' && (
        <div className="animate-pop-in mx-auto max-w-2xl space-y-6 text-center">
          <div className="inline-flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
            <Trophy className="h-8 w-8" />
          </div>
          <div>
            <h2 className="text-3xl font-extrabold text-slate-900">
              Hết giờ! {activeTeam?.name} đạt +{correctCount} điểm
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Điểm đã được tự động cập nhật lên bảng điểm.
            </p>
          </div>

          {entries.length > 0 && (
            <div className="max-h-64 divide-y divide-slate-100 overflow-auto rounded-2xl border border-slate-200 text-left">
              {entries.map((entry, idx) => (
                <div key={idx} className="flex items-center justify-between px-4 py-2.5 text-sm">
                  <div>
                    <span className="font-bold text-slate-900">{entry.item.word}</span>
                    <span className="ml-2 text-slate-500">— {entry.item.vietnameseMeaning}</span>
                  </div>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${
                      entry.status === 'correct'
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}
                  >
                    {entry.status === 'correct' ? 'Đúng' : 'Bỏ qua'}
                  </span>
                </div>
              ))}
            </div>
          )}

          <button
            onClick={() => {
              nextTeamTurn();
              setPhase('ready');
            }}
            className="inline-flex items-center gap-2 rounded-2xl bg-indigo-600 px-7 py-3.5 text-base font-extrabold text-white shadow-md hover:bg-indigo-700 cursor-pointer"
          >
            <RotateCcw className="h-5 w-5" />
            <span>Chuyển lượt đội tiếp theo</span>
          </button>
        </div>
      )}
    </div>
  );
}
