import { useCallback, useEffect, useMemo, useState } from 'react';
import { Award, Lightbulb, RefreshCw, Sparkles, Volume2 } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { soundFx, speakEnglish } from '../../services/soundService';
import type { VocabItem } from '../../types/vocab';

const MAX_WRONG = 6;
const ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');

function HangmanSvg({ wrongCount }: { wrongCount: number }) {
  return (
    <svg viewBox="0 0 220 220" className="mx-auto h-48 w-48 sm:h-56 sm:w-56">
      {/* Gallows */}
      <line x1="20" y1="205" x2="140" y2="205" stroke="#334155" strokeWidth="6" strokeLinecap="round" />
      <line x1="55" y1="205" x2="55" y2="20" stroke="#334155" strokeWidth="6" strokeLinecap="round" />
      <line x1="55" y1="20" x2="145" y2="20" stroke="#334155" strokeWidth="6" strokeLinecap="round" />
      <line x1="55" y1="50" x2="85" y2="20" stroke="#334155" strokeWidth="5" strokeLinecap="round" />
      <line x1="145" y1="20" x2="145" y2="48" stroke="#64748b" strokeWidth="4" strokeLinecap="round" />

      {/* 1. Head */}
      {wrongCount >= 1 && (
        <circle cx="145" cy="68" r="20" fill="none" stroke="#e11d48" strokeWidth="5" />
      )}
      {/* 2. Body */}
      {wrongCount >= 2 && (
        <line x1="145" y1="88" x2="145" y2="142" stroke="#e11d48" strokeWidth="5" strokeLinecap="round" />
      )}
      {/* 3. Left Arm */}
      {wrongCount >= 3 && (
        <line x1="145" y1="102" x2="118" y2="126" stroke="#e11d48" strokeWidth="5" strokeLinecap="round" />
      )}
      {/* 4. Right Arm */}
      {wrongCount >= 4 && (
        <line x1="145" y1="102" x2="172" y2="126" stroke="#e11d48" strokeWidth="5" strokeLinecap="round" />
      )}
      {/* 5. Left Leg */}
      {wrongCount >= 5 && (
        <line x1="145" y1="142" x2="122" y2="176" stroke="#e11d48" strokeWidth="5" strokeLinecap="round" />
      )}
      {/* 6. Right Leg + X eyes */}
      {wrongCount >= 6 && (
        <>
          <line x1="145" y1="142" x2="168" y2="176" stroke="#e11d48" strokeWidth="5" strokeLinecap="round" />
          <line x1="136" y1="62" x2="142" y2="68" stroke="#e11d48" strokeWidth="2.5" />
          <line x1="142" y1="62" x2="136" y2="68" stroke="#e11d48" strokeWidth="2.5" />
          <line x1="148" y1="62" x2="154" y2="68" stroke="#e11d48" strokeWidth="2.5" />
          <line x1="154" y1="62" x2="148" y2="68" stroke="#e11d48" strokeWidth="2.5" />
        </>
      )}
    </svg>
  );
}

export function HangmanGame() {
  const { vocab, teams, activeTeamIndex, addScore, nextTeamTurn } = useApp();

  const pickRandom = useCallback(
    (excludeId?: string): VocabItem => {
      const pool = vocab.length > 1 && excludeId ? vocab.filter((v) => v.id !== excludeId) : vocab;
      return pool[Math.floor(Math.random() * pool.length)];
    },
    [vocab],
  );

  const [target, setTarget] = useState<VocabItem>(() => pickRandom());
  const [guessed, setGuessed] = useState<string[]>([]);
  const [showFormHint, setShowFormHint] = useState(false);
  const [showMeaningHint, setShowMeaningHint] = useState(false);
  const [pointAwarded, setPointAwarded] = useState(false);

  const targetUpper = target.word.toUpperCase();
  const uniqueLetters = useMemo(() => {
    const set = new Set<string>();
    for (const ch of targetUpper) {
      if (/[A-Z]/.test(ch)) set.add(ch);
    }
    return Array.from(set);
  }, [targetUpper]);

  const wrongLetters = useMemo(
    () => guessed.filter((l) => !uniqueLetters.includes(l)),
    [guessed, uniqueLetters],
  );

  const isWon = uniqueLetters.length > 0 && uniqueLetters.every((l) => guessed.includes(l));
  const isLost = wrongLetters.length >= MAX_WRONG;
  const isGameOver = isWon || isLost;

  const startNewRound = useCallback(() => {
    soundFx.draw();
    setTarget((prev) => pickRandom(prev.id));
    setGuessed([]);
    setShowFormHint(false);
    setShowMeaningHint(false);
    setPointAwarded(false);
  }, [pickRandom]);

  const guessLetter = useCallback(
    (letter: string) => {
      if (isGameOver || guessed.includes(letter)) return;
      const nextGuessed = [...guessed, letter];
      setGuessed(nextGuessed);

      if (uniqueLetters.includes(letter)) {
        const wonNow = uniqueLetters.every((l) => nextGuessed.includes(l));
        if (wonNow) {
          soundFx.victory();
        } else {
          soundFx.correct();
        }
      } else {
        const wrongNow = nextGuessed.filter((l) => !uniqueLetters.includes(l)).length;
        if (wrongNow >= MAX_WRONG) {
          soundFx.timeUp();
        } else {
          soundFx.wrong();
        }
      }
    },
    [isGameOver, guessed, uniqueLetters],
  );

  const revealRandomLetter = () => {
    if (isGameOver) return;
    const unrevealed = uniqueLetters.filter((l) => !guessed.includes(l));
    if (unrevealed.length === 0) return;
    const pick = unrevealed[Math.floor(Math.random() * unrevealed.length)];
    guessLetter(pick);
  };

  // Physical keyboard support
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const el = e.target as HTMLElement | null;
      if (el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return;
      const key = e.key.toUpperCase();
      if (/^[A-Z]$/.test(key)) {
        guessLetter(key);
      } else if (e.key === 'Enter' && isGameOver) {
        startNewRound();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [guessLetter, isGameOver, startNewRound]);

  const activeTeam = teams[activeTeamIndex] ?? teams[0];

  const handleAwardWin = () => {
    if (!activeTeam || pointAwarded) return;
    soundFx.correct();
    addScore(activeTeam.id, 1);
    setPointAwarded(true);
    nextTeamTurn();
  };

  const wordTokens = targetUpper.split(' ');

  return (
    <div className="rounded-3xl border border-slate-200 bg-white p-5 shadow-md sm:p-8">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-2xl font-extrabold text-slate-900">Hangman — Người treo cổ</h2>
          <p className="text-sm text-slate-500">
            Còn lại <strong className="text-rose-600">{MAX_WRONG - wrongLetters.length}</strong> / {MAX_WRONG} mạng
            {activeTeam && (
              <>
                {' '}• Lượt hiện tại:{' '}
                <strong style={{ color: activeTeam.color }}>{activeTeam.name}</strong>
              </>
            )}
          </p>
        </div>

        {/* Teacher Hint Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {target.wordForm && (
            <button
              onClick={() => setShowFormHint(true)}
              disabled={showFormHint || isGameOver}
              className="flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-50 cursor-pointer"
            >
              <Lightbulb className="h-3.5 w-3.5" />
              <span>Gợi ý loại từ</span>
            </button>
          )}
          <button
            onClick={() => setShowMeaningHint(true)}
            disabled={showMeaningHint || isGameOver}
            className="flex items-center gap-1.5 rounded-xl bg-amber-50 px-3 py-2 text-xs font-bold text-amber-700 transition hover:bg-amber-100 disabled:opacity-50 cursor-pointer"
          >
            <Lightbulb className="h-3.5 w-3.5" />
            <span>Gợi ý nghĩa Việt</span>
          </button>
          <button
            onClick={revealRandomLetter}
            disabled={isGameOver}
            className="flex items-center gap-1.5 rounded-xl bg-violet-50 px-3 py-2 text-xs font-bold text-violet-700 transition hover:bg-violet-100 disabled:opacity-50 cursor-pointer"
          >
            <Sparkles className="h-3.5 w-3.5" />
            <span>Mở 1 chữ cái</span>
          </button>
        </div>
      </div>

      {/* Main Layout */}
      <div className="grid items-center gap-6 lg:grid-cols-12">
        {/* Gallows SVG */}
        <div className="rounded-2xl bg-slate-50 p-4 lg:col-span-4">
          <HangmanSvg wrongCount={wrongLetters.length} />
        </div>

        {/* Word Slots & Hints */}
        <div className="space-y-6 lg:col-span-8">
          {/* Active Hints */}
          {(showFormHint || showMeaningHint) && (
            <div className="flex flex-wrap justify-center gap-2">
              {showFormHint && target.wordForm && (
                <span className="rounded-xl bg-indigo-100 px-3.5 py-1.5 text-sm font-bold text-indigo-800">
                  Loại từ: {target.wordForm}
                </span>
              )}
              {showMeaningHint && (
                <span className="rounded-xl bg-amber-100 px-3.5 py-1.5 text-sm font-bold text-amber-900">
                  Nghĩa: {target.vietnameseMeaning || '(Không có)'}
                </span>
              )}
            </div>
          )}

          {/* Letter Blanks grouped by word */}
          <div className="flex flex-wrap items-center justify-center gap-x-6 gap-y-4 py-4">
            {wordTokens.map((token, wIdx) => (
              <div key={wIdx} className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
                {token.split('').map((ch, cIdx) => {
                  const isAlpha = /[A-Z]/.test(ch);
                  const revealed = !isAlpha || guessed.includes(ch) || isGameOver;
                  const missed = isLost && isAlpha && !guessed.includes(ch);

                  return (
                    <span
                      key={cIdx}
                      className={`flex h-12 w-9 items-center justify-center rounded-xl border-b-4 text-2xl font-extrabold sm:h-14 sm:w-12 sm:text-3xl ${
                        !isAlpha
                          ? 'border-transparent text-slate-500'
                          : missed
                            ? 'border-rose-400 bg-rose-50 text-rose-600'
                            : revealed
                              ? 'border-indigo-500 bg-indigo-50 text-indigo-950'
                              : 'border-slate-300 bg-slate-100 text-transparent'
                      }`}
                    >
                      {revealed ? ch : '_'}
                    </span>
                  );
                })}
              </div>
            ))}
          </div>

          {/* Result Banner or On-Screen Keyboard */}
          {isGameOver ? (
            <div
              className={`animate-pop-in rounded-2xl border p-5 text-center ${
                isWon
                  ? 'border-emerald-200 bg-emerald-50 text-emerald-950'
                  : 'border-rose-200 bg-rose-50 text-rose-950'
              }`}
            >
              <h3 className="text-2xl font-extrabold">
                {isWon ? '🎉 Chính xác! Đoán trúng rồi!' : '💀 Hết lượt rồi!'}
              </h3>
              <p className="mt-2 text-lg font-bold">
                {target.word}{' '}
                {target.wordForm && <span className="text-indigo-700">({target.wordForm})</span>} —{' '}
                <span className="text-emerald-800">{target.vietnameseMeaning}</span>
              </p>

              <div className="mt-4 flex flex-wrap items-center justify-center gap-3">
                <button
                  onClick={() => speakEnglish(target.word)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-white px-4 py-2.5 text-sm font-bold text-slate-700 ring-1 ring-slate-200 hover:bg-slate-50 cursor-pointer"
                >
                  <Volume2 className="h-4 w-4" />
                  <span>Nghe phát âm</span>
                </button>

                {isWon && activeTeam && !pointAwarded && (
                  <button
                    onClick={handleAwardWin}
                    style={{ backgroundColor: activeTeam.color }}
                    className="inline-flex items-center gap-1.5 rounded-xl px-5 py-2.5 text-sm font-bold text-white shadow-sm hover:opacity-90 cursor-pointer"
                  >
                    <Award className="h-4 w-4" />
                    <span>+1 điểm cho {activeTeam.name}</span>
                  </button>
                )}

                <button
                  onClick={startNewRound}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-6 py-2.5 text-sm font-extrabold text-white shadow-sm hover:bg-indigo-700 cursor-pointer"
                >
                  <RefreshCw className="h-4 w-4" />
                  <span>Từ tiếp theo</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="flex flex-wrap justify-center gap-1.5 sm:gap-2">
              {ALPHABET.map((letter) => {
                const isUsed = guessed.includes(letter);
                const isHit = isUsed && uniqueLetters.includes(letter);
                const isMiss = isUsed && !uniqueLetters.includes(letter);

                return (
                  <button
                    key={letter}
                    disabled={isUsed}
                    onClick={() => guessLetter(letter)}
                    className={`h-11 w-10 rounded-xl text-base font-extrabold transition sm:h-12 sm:w-11 cursor-pointer ${
                      isHit
                        ? 'bg-emerald-500 text-white'
                        : isMiss
                          ? 'bg-rose-100 text-rose-400 line-through'
                          : 'bg-slate-100 text-slate-800 hover:bg-indigo-600 hover:text-white active:scale-95'
                    }`}
                  >
                    {letter}
                  </button>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
