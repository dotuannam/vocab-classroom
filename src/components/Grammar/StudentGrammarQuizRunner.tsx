import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  CloudUpload,
  GraduationCap,
  Loader2,
  Play,
  RotateCcw,
  Send,
  Trophy,
  XCircle,
} from 'lucide-react';
import { generateGrammarQuizQuestions } from '../../services/grammarQuizService';
import {
  fetchQuizSessionClosure,
  formatDurationVietnamese,
  submitQuizScore,
} from '../../services/quizService';
import { soundFx } from '../../services/soundService';
import type {
  GrammarQuestion,
  GrammarQuizConfigPayload,
  QuizSessionClosure,
  QuizSubmissionDetail,
} from '../../types/vocab';

interface StudentGrammarQuizRunnerProps {
  config: GrammarQuizConfigPayload;
  isPreview?: boolean;
  onExitPreview?: () => void;
}

type RunnerPhase = 'entry' | 'testing' | 'submitted';
type StudentAnswer =
  | { kind: 'mcq' | 'context'; selectedIndex: number }
  | { kind: 'builder'; sequence: string[] }
  | { kind: 'grid'; filledByCol: Record<string, string> };

const LETTERS = ['A', 'B', 'C', 'D'];

function isQuestionAnswered(q: GrammarQuestion, ans: StudentAnswer | undefined): boolean {
  if (!ans) return false;
  if (q.kind === 'mcq' || q.kind === 'context') {
    return (ans.kind === 'mcq' || ans.kind === 'context') && ans.selectedIndex >= 0;
  }
  if (q.kind === 'builder') {
    return ans.kind === 'builder' && ans.sequence.length > 0;
  }
  if (q.kind === 'grid') {
    if (ans.kind !== 'grid') return false;
    return Object.keys(q.correctByCol).every((col) => Boolean(ans.filledByCol[col]));
  }
  return false;
}

function evaluateQuestion(
  q: GrammarQuestion,
  ans: StudentAnswer | undefined,
): { isCorrect: boolean; chosenText: string; correctText: string } {
  if (q.kind === 'mcq' || q.kind === 'context') {
    const idx = ans && (ans.kind === 'mcq' || ans.kind === 'context') ? ans.selectedIndex : -1;
    const isCorrect = idx === q.correctOptionIndex;
    return {
      isCorrect,
      chosenText: idx >= 0 ? q.options[idx] : 'Chưa chọn',
      correctText: q.options[q.correctOptionIndex],
    };
  }

  if (q.kind === 'builder') {
    const seq = ans && ans.kind === 'builder' ? ans.sequence : [];
    const isCorrect =
      seq.length === q.correctSequence.length &&
      seq.every((tok, i) => tok === q.correctSequence[i]);
    return {
      isCorrect,
      chosenText: seq.length > 0 ? seq.join(' + ') : 'Chưa ghép',
      correctText: q.correctFormulaText,
    };
  }

  if (q.kind === 'grid') {
    const filled = ans && ans.kind === 'grid' ? ans.filledByCol : {};
    const hiddenCols = Object.keys(q.correctByCol);
    const isCorrect =
      hiddenCols.length > 0 &&
      hiddenCols.every(
        (col) => (filled[col] ?? '').toLowerCase() === q.correctByCol[col].toLowerCase(),
      );
    return {
      isCorrect,
      chosenText:
        hiddenCols.map((c) => `${c}: ${filled[c] || '?'}`).join(', ') || 'Chưa điền',
      correctText: hiddenCols.map((c) => `${c}: ${q.correctByCol[c]}`).join(', '),
    };
  }

  return { isCorrect: false, chosenText: 'Chưa chọn', correctText: '' };
}

export function StudentGrammarQuizRunner({
  config,
  isPreview = false,
  onExitPreview,
}: StudentGrammarQuizRunnerProps) {
  const [phase, setPhase] = useState<RunnerPhase>('entry');
  const [studentName, setStudentName] = useState('');
  const [nameError, setNameError] = useState('');

  const [questions, setQuestions] = useState<GrammarQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, StudentAnswer>>({});
  const [activeGridSlot, setActiveGridSlot] = useState<Record<number, string>>({});
  const [secondsLeft, setSecondsLeft] = useState(config.m * 60);
  const [startedAt, setStartedAt] = useState(Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [syncState, setSyncState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [closure, setClosure] = useState<QuizSessionClosure | null>(null);

  const submittedOnceRef = useRef(false);
  const announcedBoardRef = useRef(false);

  const previewQuestionCount = useMemo(
    () =>
      generateGrammarQuizQuestions({
        n: config.n,
        qMode: config.qMode,
        shuf: false,
        seed: config.seed,
        tables: config.tables,
        types: config.types,
      }).length,
    [config],
  );

  const handleStartQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = studentName.trim();
    if (trimmed.length < 2) {
      setNameError('Vui lòng nhập họ và tên (tối thiểu 2 ký tự).');
      return;
    }
    setNameError('');

    const generated = generateGrammarQuizQuestions({
      n: config.n,
      qMode: config.qMode,
      shuf: config.shuf,
      seed: config.seed,
      tables: config.tables,
      types: config.types,
    });

    if (generated.length === 0) return;

    const initialSlots: Record<number, string> = {};
    for (const q of generated) {
      if (q.kind === 'grid') {
        const firstHidden = q.cells.find((c) => c.hidden);
        if (firstHidden) initialSlots[q.index] = firstHidden.colLabel;
      }
    }

    submittedOnceRef.current = false;
    announcedBoardRef.current = false;
    setSubmissionId(null);
    setClosure(null);
    setQuestions(generated);
    setAnswers({});
    setActiveGridSlot(initialSlots);
    setSecondsLeft(Math.max(10, Math.round(config.m * 60)));
    setStartedAt(Date.now());
    setSyncState('idle');
    setSyncError(null);
    setPhase('testing');
  };

  const resultsSummary = useMemo(() => {
    let score = 0;
    const evaluations = questions.map((q) => {
      const ev = evaluateQuestion(q, answers[q.index]);
      if (ev.isCorrect) score += 1;
      return { q, ...ev };
    });
    const total = questions.length;
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
    const details: QuizSubmissionDetail[] = evaluations.map((ev) => ({
      q: ev.q.index,
      word: ev.q.badge,
      chosen: ev.chosenText,
      correct: ev.correctText,
      isCorrect: ev.isCorrect,
    }));
    return { score, total, percentage, evaluations, details };
  }, [questions, answers]);

  const sendScoreToCloud = useCallback(
    async (score: number, total: number, durationSec: number, details: QuizSubmissionDetail[]) => {
      setSyncState('sending');
      setSyncError(null);
      const res = await submitQuizScore({
        studentName,
        quizTitle: config.t,
        targetSheet: config.dest,
        score,
        total,
        durationSeconds: durationSec,
        details,
      });
      setSubmissionId(res.submissionId);
      if (res.ok) {
        setSyncState('sent');
      } else {
        setSyncState('failed');
        setSyncError(res.error || 'Lỗi gửi điểm');
      }
    },
    [studentName, config.t, config.dest],
  );

  const handleSubmitQuiz = useCallback(
    (autoSubmitted = false) => {
      if (submittedOnceRef.current) return;
      const answeredCount = questions.filter((q) => isQuestionAnswered(q, answers[q.index])).length;
      if (!autoSubmitted && answeredCount < questions.length) {
        const ok = window.confirm(
          `Bạn mới hoàn thành ${answeredCount}/${questions.length} câu. Bạn có chắc muốn nộp bài ngay?`,
        );
        if (!ok) return;
      }

      submittedOnceRef.current = true;
      const durationSec = Math.max(1, Math.round((Date.now() - startedAt) / 1000));
      setElapsedSeconds(durationSec);
      setPhase('submitted');

      if (resultsSummary.percentage >= 50) {
        soundFx.victory();
      } else {
        soundFx.timeUp();
      }

      if (!isPreview) {
        sendScoreToCloud(
          resultsSummary.score,
          resultsSummary.total,
          durationSec,
          resultsSummary.details,
        );
      }
    },
    [questions, answers, startedAt, resultsSummary, isPreview, sendScoreToCloud],
  );

  useEffect(() => {
    if (phase !== 'testing') return;
    if (secondsLeft <= 0) {
      handleSubmitQuiz(true);
      return;
    }
    const timer = window.setTimeout(() => setSecondsLeft((s) => s - 1), 1000);
    return () => window.clearTimeout(timer);
  }, [phase, secondsLeft, handleSubmitQuiz]);

  const checkClassResult = useCallback(async () => {
    if (isPreview) return;
    const status = await fetchQuizSessionClosure(config.seed);
    if (status) setClosure(status);
  }, [config.seed, isPreview]);

  useEffect(() => {
    if (phase !== 'submitted' || isPreview || syncState !== 'sent') return;
    if (closure?.ended) return;

    checkClassResult();
    const timer = window.setInterval(checkClassResult, 5000);
    return () => window.clearInterval(timer);
  }, [phase, isPreview, syncState, closure?.ended, checkClassResult]);

  const isLowestInClass = useMemo(() => {
    if (!closure?.ended || closure.totalStudents === 0) return false;
    if (submissionId && closure.lowestIds.includes(submissionId)) return true;
    return (
      resultsSummary.percentage <= closure.minPercentage &&
      closure.lowestNames.some((n) => n.trim().toLowerCase() === studentName.trim().toLowerCase())
    );
  }, [closure, submissionId, resultsSummary.percentage, studentName]);

  useEffect(() => {
    if (isLowestInClass && !announcedBoardRef.current) {
      announcedBoardRef.current = true;
      soundFx.wrong();
    }
  }, [isLowestInClass]);

  const formatClock = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const answeredCount = questions.filter((q) => isQuestionAnswered(q, answers[q.index])).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {isPreview && (
        <div className="bg-amber-500 px-4 py-2 text-center text-xs font-bold text-white sm:text-sm">
          <span>Chế độ Xem thử Ngữ pháp (Điểm xem thử KHÔNG gửi lên Google Sheet)</span>
          {onExitPreview && (
            <button
              onClick={onExitPreview}
              className="ml-3 rounded-lg bg-white px-3 py-1 text-xs font-extrabold text-amber-700 hover:bg-amber-50 cursor-pointer"
            >
              Thoát xem thử
            </button>
          )}
        </div>
      )}

      {previewQuestionCount === 0 && (
        <div className="mx-auto max-w-md p-6 pt-16 text-center">
          <div className="rounded-3xl border border-rose-200 bg-white p-8 shadow-sm">
            <AlertCircle className="mx-auto h-12 w-12 text-rose-500" />
            <h2 className="mt-4 text-xl font-extrabold text-slate-900">Đề ngữ pháp không hợp lệ</h2>
            <p className="mt-2 text-sm text-slate-600">
              Cấu hình bảng/cột không đủ để tạo câu hỏi. Vui lòng nhờ giáo viên chọn thêm cột hoặc dạng câu hỏi.
            </p>
          </div>
        </div>
      )}

      {/* ENTRY PHASE */}
      {previewQuestionCount > 0 && phase === 'entry' && (
        <div className="mx-auto max-w-lg px-4 py-10 sm:py-16">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-100 text-violet-600">
                <GraduationCap className="h-6 w-6" />
              </div>
              <div>
                <span className="text-xs font-extrabold tracking-wider text-violet-600 uppercase">
                  Kiểm tra Ngữ pháp Tổng hợp
                </span>
                <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">{config.t}</h1>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-4 text-center">
              <div>
                <div className="text-xs font-bold text-slate-500 uppercase">Số câu hỏi</div>
                <div className="mt-1 text-2xl font-black text-violet-700">{previewQuestionCount} câu</div>
              </div>
              <div>
                <div className="text-xs font-bold text-slate-500 uppercase">Thời gian</div>
                <div className="mt-1 text-2xl font-black text-rose-600">{config.m} phút</div>
              </div>
            </div>

            <form onSubmit={handleStartQuiz} className="mt-6 space-y-4">
              <div>
                <label className="block text-sm font-bold text-slate-700">
                  Họ và tên học viên <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  value={studentName}
                  onChange={(e) => {
                    setStudentName(e.target.value);
                    if (nameError) setNameError('');
                  }}
                  placeholder="Ví dụ: Nguyễn Văn An"
                  autoFocus
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-base font-medium text-slate-900 focus:border-violet-500 focus:bg-white focus:ring-2 focus:ring-violet-200 focus:outline-none"
                />
                {nameError && <p className="mt-1.5 text-xs font-semibold text-rose-600">{nameError}</p>}
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 py-4 text-base font-extrabold text-white shadow-lg shadow-violet-200 transition hover:bg-violet-700 active:scale-[0.99] cursor-pointer"
              >
                <Play className="h-5 w-5" />
                <span>Bắt đầu làm bài</span>
              </button>
            </form>
          </div>
        </div>
      )}

      {/* TESTING PHASE */}
      {phase === 'testing' && (
        <div className="pb-28">
          <header className="sticky top-0 z-30 border-b border-slate-200 bg-white/95 backdrop-blur">
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-3 px-4 py-3">
              <div className="min-w-0">
                <h1 className="truncate text-sm font-extrabold text-slate-900 sm:text-base">{config.t}</h1>
                <p className="text-xs font-semibold text-slate-500">
                  {studentName} • Đã làm {answeredCount}/{questions.length} câu
                </p>
              </div>
              <div
                className={`flex shrink-0 items-center gap-1.5 rounded-xl px-3.5 py-2 text-base font-black ${
                  secondsLeft <= 60
                    ? 'animate-urgent bg-rose-100 text-rose-600'
                    : 'bg-violet-50 text-violet-700'
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>{formatClock(secondsLeft)}</span>
              </div>
            </div>

            <div className="mx-auto flex max-w-3xl gap-1.5 overflow-x-auto px-4 pb-2.5">
              {questions.map((q) => {
                const done = isQuestionAnswered(q, answers[q.index]);
                return (
                  <a
                    key={q.index}
                    href={`#gquiz-q-${q.index}`}
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold transition ${
                      done
                        ? 'bg-violet-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {q.index}
                  </a>
                );
              })}
            </div>
          </header>

          <div className="mx-auto max-w-3xl space-y-4 px-4 pt-5">
            {questions.map((q) => {
              const ans = answers[q.index];

              return (
                <article
                  key={q.index}
                  id={`gquiz-q-${q.index}`}
                  className="scroll-mt-28 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-extrabold text-slate-600">
                      Câu {q.index} / {questions.length}
                    </span>
                    <span className="rounded-lg bg-violet-50 px-2.5 py-1 text-xs font-bold text-violet-700">
                      {q.badge}
                    </span>
                  </div>

                  <h2 className="mt-3 text-lg font-extrabold text-slate-950 sm:text-xl">{q.prompt}</h2>
                  {'subPrompt' in q && q.subPrompt && (
                    <p className="mt-1 text-xs font-medium text-slate-500">{q.subPrompt}</p>
                  )}

                  {/* 1. MCQ & Context Question */}
                  {(q.kind === 'mcq' || q.kind === 'context') && (
                    <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                      {q.options.map((optText, optIdx) => {
                        const isChosen =
                          ans &&
                          (ans.kind === 'mcq' || ans.kind === 'context') &&
                          ans.selectedIndex === optIdx;
                        return (
                          <button
                            key={optIdx}
                            type="button"
                            onClick={() =>
                              setAnswers((prev) => ({
                                ...prev,
                                [q.index]: { kind: q.kind, selectedIndex: optIdx },
                              }))
                            }
                            className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-semibold transition cursor-pointer ${
                              isChosen
                                ? 'border-violet-600 bg-violet-50 text-violet-950 shadow-sm'
                                : 'border-slate-200 bg-white text-slate-800 hover:border-violet-300 hover:bg-slate-50'
                            }`}
                          >
                            <span
                              className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                                isChosen
                                  ? 'bg-violet-600 text-white'
                                  : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {LETTERS[optIdx]}
                            </span>
                            <span>{optText}</span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* 2. Formula Chip Builder */}
                  {q.kind === 'builder' && (() => {
                    const seq = ans && ans.kind === 'builder' ? ans.sequence : [];
                    return (
                      <div className="mt-4 space-y-3">
                        <div className="flex min-h-[54px] flex-wrap items-center gap-2 rounded-xl border-2 border-dashed border-violet-300 bg-violet-50/40 p-3">
                          {seq.length === 0 ? (
                            <span className="text-xs font-medium text-slate-400">
                              Chạm các thẻ bên dưới để ghép công thức tại đây...
                            </span>
                          ) : (
                            seq.map((tok, tIdx) => (
                              <button
                                key={`${tok}-${tIdx}`}
                                type="button"
                                onClick={() =>
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [q.index]: {
                                      kind: 'builder',
                                      sequence: seq.filter((_, i) => i !== tIdx),
                                    },
                                  }))
                                }
                                title="Nhấn để bỏ thẻ này"
                                className="inline-flex items-center gap-1 rounded-lg bg-violet-600 px-3 py-1.5 text-sm font-extrabold text-white shadow-sm hover:bg-rose-600 cursor-pointer"
                              >
                                <span>{tok}</span>
                                <span className="text-xs opacity-75">×</span>
                              </button>
                            ))
                          )}
                        </div>

                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap gap-2">
                            {q.tokens.map((tok, tIdx) => (
                              <button
                                key={`${tok}-${tIdx}`}
                                type="button"
                                onClick={() =>
                                  setAnswers((prev) => ({
                                    ...prev,
                                    [q.index]: { kind: 'builder', sequence: [...seq, tok] },
                                  }))
                                }
                                className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm font-bold text-slate-800 shadow-sm transition hover:border-violet-500 hover:bg-violet-50 active:scale-95 cursor-pointer"
                              >
                                + {tok}
                              </button>
                            ))}
                          </div>
                          {seq.length > 0 && (
                            <button
                              type="button"
                              onClick={() =>
                                setAnswers((prev) => ({
                                  ...prev,
                                  [q.index]: { kind: 'builder', sequence: [] },
                                }))
                              }
                              className="inline-flex items-center gap-1 rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-200 cursor-pointer"
                            >
                              <RotateCcw className="h-3.5 w-3.5" />
                              <span>Xóa hết</span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  {/* 3. Mini Matrix Grid Fill */}
                  {q.kind === 'grid' && (() => {
                    const filled = ans && ans.kind === 'grid' ? ans.filledByCol : {};
                    const currentSlot = activeGridSlot[q.index];

                    return (
                      <div className="mt-4 space-y-3">
                        <div className="overflow-x-auto rounded-xl border border-slate-300">
                          <table className="w-full min-w-[440px] border-collapse text-center text-xs sm:text-sm">
                            <thead>
                              <tr>
                                <th className="border border-slate-300 bg-amber-400 px-2 py-2 font-black text-slate-950">
                                  Hàng
                                </th>
                                {q.cells.map((c) => (
                                  <th
                                    key={c.colLabel}
                                    className="border border-slate-300 bg-blue-600 px-2 py-2 font-extrabold text-white"
                                  >
                                    {c.colLabel}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody>
                              <tr>
                                <td className="border border-slate-300 bg-amber-50 px-2 py-2.5 font-extrabold text-slate-900">
                                  {q.rowLabel}
                                </td>
                                {q.cells.map((c) => {
                                  if (!c.hidden) {
                                    return (
                                      <td
                                        key={c.colLabel}
                                        className="border border-slate-300 bg-slate-50 px-2 py-2.5 font-semibold text-slate-700"
                                      >
                                        {c.value}
                                      </td>
                                    );
                                  }

                                  const val = filled[c.colLabel];
                                  const isSelectedSlot = currentSlot === c.colLabel;
                                  return (
                                    <td
                                      key={c.colLabel}
                                      onClick={() =>
                                        setActiveGridSlot((prev) => ({
                                          ...prev,
                                          [q.index]: c.colLabel,
                                        }))
                                      }
                                      className={`cursor-pointer border border-slate-300 px-2 py-2.5 font-extrabold transition ${
                                        isSelectedSlot
                                          ? 'bg-violet-100 ring-2 ring-inset ring-violet-600'
                                          : val
                                            ? 'bg-emerald-50 text-emerald-800'
                                            : 'bg-amber-50 text-amber-700'
                                      }`}
                                    >
                                      {val || '?'}
                                    </td>
                                  );
                                })}
                              </tr>
                            </tbody>
                          </table>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-bold text-slate-500">
                            Đang điền ô <strong className="text-violet-700">{currentSlot || '?'}</strong>:
                          </span>
                          {q.choices.map((choice) => (
                            <button
                              key={choice}
                              type="button"
                              onClick={() => {
                                if (!currentSlot) return;
                                const nextFilled = { ...filled, [currentSlot]: choice };
                                setAnswers((prev) => ({
                                  ...prev,
                                  [q.index]: { kind: 'grid', filledByCol: nextFilled },
                                }));

                                // Auto-advance to next empty hidden slot
                                const nextEmpty = q.cells.find(
                                  (cell) => cell.hidden && !nextFilled[cell.colLabel],
                                );
                                if (nextEmpty) {
                                  setActiveGridSlot((prev) => ({
                                    ...prev,
                                    [q.index]: nextEmpty.colLabel,
                                  }));
                                }
                              }}
                              className="rounded-xl border border-slate-300 bg-white px-3 py-1.5 text-xs font-bold text-slate-800 shadow-sm hover:border-violet-500 hover:bg-violet-50 cursor-pointer sm:text-sm"
                            >
                              {choice}
                            </button>
                          ))}
                        </div>
                      </div>
                    );
                  })()}
                </article>
              );
            })}
          </div>

          <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white/95 p-3 backdrop-blur">
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
              <span className="text-sm font-bold text-slate-600">
                Đã hoàn thành <strong className="text-violet-700">{answeredCount}</strong> / {questions.length} câu
              </span>
              <button
                type="button"
                onClick={() => handleSubmitQuiz(false)}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-6 py-3 text-sm font-extrabold text-white shadow-md shadow-emerald-200 transition hover:bg-emerald-700 cursor-pointer sm:text-base"
              >
                <Send className="h-4 w-4" />
                <span>Nộp bài</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SUBMITTED PHASE */}
      {phase === 'submitted' && (
        <div className="mx-auto max-w-3xl space-y-5 px-4 py-8">
          {!isPreview && closure?.ended && isLowestInClass && (
            <div className="animate-pop-in rounded-3xl border-4 border-rose-500 bg-gradient-to-br from-rose-600 via-red-600 to-orange-500 p-6 text-center text-white shadow-2xl sm:p-8">
              <div className="text-4xl sm:text-5xl">🧽</div>
              <h2 className="mt-2 text-2xl font-black tracking-wide uppercase sm:text-4xl">
                MỜI BẠN LÊN XÓA BẢNG
              </h2>
              <p className="mt-2 text-sm font-bold text-rose-100 sm:text-base">
                Bạn có tỉ lệ % thấp nhất cả lớp ({resultsSummary.percentage}% — {closure.totalStudents} học viên đã nộp)
              </p>
            </div>
          )}

          {!isPreview && closure?.ended && !isLowestInClass && closure.totalStudents > 0 && (
            <div className="animate-pop-in rounded-2xl border border-emerald-200 bg-emerald-50 px-5 py-3 text-center text-sm font-bold text-emerald-800">
              🎉 An toàn! Bạn không phải lên xóa bảng lần này (Tỉ lệ thấp nhất lớp: {closure.minPercentage}%).
            </div>
          )}

          {!isPreview && syncState === 'sent' && !closure?.ended && (
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-indigo-200 bg-indigo-50 px-4 py-3 text-xs font-bold text-indigo-800 sm:text-sm">
              <span className="flex items-center gap-2">
                <Loader2 className="h-4 w-4 animate-spin text-indigo-600" />
                <span>Đang chờ bài kiểm tra kết thúc để xác định người lên xóa bảng...</span>
              </span>
              <button
                type="button"
                onClick={checkClassResult}
                className="rounded-lg bg-white px-3 py-1 text-xs font-extrabold text-indigo-700 ring-1 ring-indigo-200 hover:bg-indigo-100 cursor-pointer"
              >
                Kiểm tra ngay
              </button>
            </div>
          )}

          <div className="animate-pop-in rounded-3xl border border-slate-200 bg-white p-6 text-center shadow-md sm:p-8">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-amber-100 text-amber-600">
              <Trophy className="h-8 w-8" />
            </div>
            <p className="mt-3 text-xs font-extrabold tracking-wider text-violet-600 uppercase">
              Kết quả Ngữ pháp • {config.t}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900">{studentName}</h2>

            <div className="mt-5 grid grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4">
              <div>
                <div className="text-xs font-bold text-slate-500">ĐIỂM SỐ</div>
                <div className="mt-1 text-2xl font-black text-violet-700 sm:text-3xl">
                  {resultsSummary.score}/{resultsSummary.total}
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-slate-500">TỶ LỆ ĐÚNG</div>
                <div className="mt-1 text-2xl font-black text-emerald-600 sm:text-3xl">
                  {resultsSummary.percentage}%
                </div>
              </div>
              <div>
                <div className="text-xs font-bold text-slate-500">THỜI GIAN</div>
                <div className="mt-1 text-sm font-extrabold text-slate-800 sm:text-base">
                  {formatDurationVietnamese(elapsedSeconds)}
                </div>
              </div>
            </div>

            {!isPreview && (
              <div className="mt-5">
                {syncState === 'sending' && (
                  <div className="inline-flex items-center gap-2 rounded-xl bg-indigo-50 px-4 py-2 text-sm font-bold text-indigo-700">
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Đang gửi điểm về Google Sheet chung...</span>
                  </div>
                )}
                {syncState === 'sent' && (
                  <div className="inline-flex items-center gap-2 rounded-xl bg-emerald-50 px-4 py-2 text-sm font-bold text-emerald-700 ring-1 ring-emerald-200">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Đã lưu điểm thành công vào tab &ldquo;{config.dest}&rdquo;!</span>
                  </div>
                )}
                {syncState === 'failed' && (
                  <div className="space-y-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
                    <p className="font-bold">Chưa gửi được điểm ({syncError})</p>
                    <button
                      onClick={() =>
                        sendScoreToCloud(
                          resultsSummary.score,
                          resultsSummary.total,
                          elapsedSeconds,
                          resultsSummary.details,
                        )
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-rose-700 cursor-pointer"
                    >
                      <CloudUpload className="h-3.5 w-3.5" />
                      <span>Gửi lại điểm ngay</span>
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h3 className="text-base font-extrabold text-slate-800">
              Chi tiết đáp án &amp; giải thích ({resultsSummary.score}/{resultsSummary.total})
            </h3>
            {resultsSummary.evaluations.map(({ q, isCorrect, chosenText, correctText }) => (
              <div
                key={q.index}
                className={`rounded-2xl border p-4 ${
                  isCorrect ? 'border-emerald-200 bg-emerald-50/50' : 'border-rose-200 bg-rose-50/50'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-slate-500">
                      Câu {q.index} • {q.badge}
                    </span>
                    <p className="mt-0.5 font-extrabold text-slate-900">{q.prompt}</p>
                  </div>
                  {isCorrect ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-extrabold text-emerald-700">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Đúng
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-extrabold text-rose-700">
                      <XCircle className="h-3.5 w-3.5" />
                      Sai
                    </span>
                  )}
                </div>

                <div className="mt-2 space-y-1 text-sm">
                  {!isCorrect && (
                    <p className="text-rose-700">
                      Bạn trả lời: <strong>{chosenText}</strong>
                    </p>
                  )}
                  <p className="text-emerald-800">
                    Đáp án đúng: <strong>{correctText}</strong>
                  </p>
                  <p className="text-xs text-slate-600">{q.explanation}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
