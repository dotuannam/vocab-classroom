import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  BookOpen,
  CheckCircle2,
  Clock,
  CloudUpload,
  Loader2,
  Play,
  RefreshCw,
  Send,
  Trophy,
  Volume2,
  XCircle,
} from 'lucide-react';
import { fetchGoogleSheetVocab } from '../../services/sheetService';
import {
  fetchQuizSessionClosure,
  formatDurationVietnamese,
  generateQuizQuestions,
  getValidQuizPool,
  submitQuizScore,
} from '../../services/quizService';
import { soundFx, speakEnglish } from '../../services/soundService';
import type {
  QuizConfigPayload,
  QuizQuestion,
  QuizSessionClosure,
  QuizSubmissionDetail,
  VocabItem,
} from '../../types/vocab';

interface StudentQuizRunnerProps {
  config: QuizConfigPayload;
  preloadedVocab?: VocabItem[];
  isPreview?: boolean;
  onExitPreview?: () => void;
}

type RunnerPhase = 'loading' | 'error' | 'entry' | 'testing' | 'submitted';

const LETTERS = ['A', 'B', 'C', 'D'];

export function StudentQuizRunner({
  config,
  preloadedVocab,
  isPreview = false,
  onExitPreview,
}: StudentQuizRunnerProps) {
  const [phase, setPhase] = useState<RunnerPhase>(preloadedVocab ? 'entry' : 'loading');
  const [loadError, setLoadError] = useState<string | null>(null);
  const [vocab, setVocab] = useState<VocabItem[]>(preloadedVocab ?? []);

  const [studentName, setStudentName] = useState('');
  const [nameError, setNameError] = useState('');

  const [questions, setQuestions] = useState<QuizQuestion[]>([]);
  const [answers, setAnswers] = useState<Record<number, number>>({});
  const [secondsLeft, setSecondsLeft] = useState(config.m * 60);
  const [startedAt, setStartedAt] = useState<number>(Date.now());
  const [elapsedSeconds, setElapsedSeconds] = useState(0);

  const [syncState, setSyncState] = useState<'idle' | 'sending' | 'sent' | 'failed'>('idle');
  const [syncError, setSyncError] = useState<string | null>(null);
  const [submissionId, setSubmissionId] = useState<string | null>(null);
  const [closure, setClosure] = useState<QuizSessionClosure | null>(null);

  const submittedOnceRef = useRef(false);
  const announcedBoardRef = useRef(false);

  const loadSheetData = useCallback(async () => {
    if (preloadedVocab && preloadedVocab.length > 0) {
      setVocab(preloadedVocab);
      setPhase('entry');
      return;
    }
    setPhase('loading');
    setLoadError(null);
    try {
      const res = await fetchGoogleSheetVocab(config.sid, config.gid);
      setVocab(res.items);
      setPhase('entry');
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không tải được dữ liệu từ vựng từ Google Sheet.');
      setPhase('error');
    }
  }, [config.sid, config.gid, preloadedVocab]);

  useEffect(() => {
    loadSheetData();
  }, [loadSheetData]);

  const poolInRange = useMemo(
    () => getValidQuizPool(vocab, config.rs, config.re),
    [vocab, config.rs, config.re],
  );

  const actualQuestionCount = Math.min(config.n, poolInRange.length);

  const handleStartQuiz = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = studentName.trim();
    if (trimmed.length < 2) {
      setNameError('Vui lòng nhập họ và tên (tối thiểu 2 ký tự).');
      return;
    }
    setNameError('');

    const generated = generateQuizQuestions(poolInRange, vocab, {
      n: config.n,
      qMode: config.qMode,
      shuf: config.shuf,
      seed: config.seed,
    });

    if (generated.length === 0) {
      setLoadError('Nguồn từ vựng không đủ ít nhất 4 nghĩa Tiếng Việt khác nhau để tạo câu hỏi 4 lựa chọn.');
      setPhase('error');
      return;
    }

    submittedOnceRef.current = false;
    announcedBoardRef.current = false;
    setSubmissionId(null);
    setClosure(null);
    setQuestions(generated);
    setAnswers({});
    setSecondsLeft(Math.max(10, Math.round(config.m * 60)));
    setStartedAt(Date.now());
    setSyncState('idle');
    setSyncError(null);
    setPhase('testing');
  };

  const resultsSummary = useMemo(() => {
    let score = 0;
    const details: QuizSubmissionDetail[] = questions.map((q) => {
      const chosenIdx = answers[q.index];
      const isCorrect = chosenIdx === q.correctOptionIndex;
      if (isCorrect) score += 1;
      return {
        q: q.index,
        word: q.word,
        chosen: chosenIdx !== undefined ? q.options[chosenIdx] : 'Chưa chọn',
        correct: q.correctMeaning,
        isCorrect,
      };
    });
    const total = questions.length;
    const percentage = total > 0 ? Math.round((score / total) * 100) : 0;
    return { score, total, percentage, details };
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

  // Poll for class quiz closure ("MỜI BẠN LÊN XÓA BẢNG") after submission
  const checkClassResult = useCallback(async () => {
    if (isPreview) return;
    const status = await fetchQuizSessionClosure(config.seed);
    if (status) {
      setClosure(status);
    }
  }, [config.seed, isPreview]);

  useEffect(() => {
    if (phase !== 'submitted' || isPreview || syncState !== 'sent') return;
    if (closure?.ended) return;

    checkClassResult();
    const timer = window.setInterval(() => {
      checkClassResult();
    }, 5000);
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

  const handleSubmitQuiz = useCallback(
    (autoSubmitted = false) => {
      if (submittedOnceRef.current) return;

      const answeredCount = Object.keys(answers).length;
      if (!autoSubmitted && answeredCount < questions.length) {
        const confirmSubmit = window.confirm(
          `Bạn mới trả lời ${answeredCount}/${questions.length} câu. Bạn có chắc muốn nộp bài ngay?`,
        );
        if (!confirmSubmit) return;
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
    [answers, questions.length, startedAt, resultsSummary, isPreview, sendScoreToCloud],
  );

  // Countdown Timer during testing
  useEffect(() => {
    if (phase !== 'testing') return;
    if (secondsLeft <= 0) {
      handleSubmitQuiz(true);
      return;
    }

    const timer = window.setTimeout(() => {
      setSecondsLeft((s) => s - 1);
    }, 1000);
    return () => window.clearTimeout(timer);
  }, [phase, secondsLeft, handleSubmitQuiz]);

  const formatClock = (sec: number) => {
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
  };

  const answeredCount = Object.keys(answers).length;

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Preview Banner if Teacher is testing inside App */}
      {isPreview && (
        <div className="bg-amber-500 px-4 py-2 text-center text-xs font-bold text-white sm:text-sm">
          <span>Chế độ Xem thử của Giáo viên (Điểm xem thử sẽ KHÔNG gửi lên Google Sheet)</span>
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

      {/* LOADING */}
      {phase === 'loading' && (
        <div className="flex min-h-[80vh] flex-col items-center justify-center gap-3 p-6 text-center">
          <Loader2 className="h-10 w-10 animate-spin text-indigo-600" />
          <p className="text-base font-bold text-slate-700">Đang tải bộ đề từ Google Sheet...</p>
        </div>
      )}

      {/* ERROR */}
      {phase === 'error' && (
        <div className="mx-auto max-w-md p-6 pt-16 text-center">
          <div className="rounded-3xl border border-rose-200 bg-white p-8 shadow-sm">
            <AlertCircle className="mx-auto h-12 w-12 text-rose-500" />
            <h2 className="mt-4 text-xl font-extrabold text-slate-900">Không mở được bài kiểm tra</h2>
            <p className="mt-2 text-sm text-slate-600">{loadError}</p>
            <button
              onClick={loadSheetData}
              className="mt-6 inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white hover:bg-indigo-700 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
              <span>Thử tải lại</span>
            </button>
          </div>
        </div>
      )}

      {/* ENTRY MODAL / CARD */}
      {phase === 'entry' && (
        <div className="mx-auto max-w-lg px-4 py-10 sm:py-16">
          <div className="rounded-3xl border border-slate-200 bg-white p-6 shadow-lg sm:p-8">
            <div className="flex items-center gap-3">
              <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-indigo-100 text-indigo-600">
                <BookOpen className="h-6 w-6" />
              </div>
              <div>
                <span className="text-xs font-extrabold tracking-wider text-indigo-600 uppercase">
                  Kiểm tra Từ vựng Tiếng Anh
                </span>
                <h1 className="text-xl font-extrabold text-slate-900 sm:text-2xl">{config.t}</h1>
              </div>
            </div>

            <div className="mt-6 grid grid-cols-2 gap-3 rounded-2xl bg-slate-50 p-4 text-center">
              <div>
                <div className="text-xs font-bold text-slate-500 uppercase">Số câu hỏi</div>
                <div className="mt-1 text-2xl font-black text-indigo-700">{actualQuestionCount} câu</div>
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
                  className="mt-1.5 w-full rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-base font-medium text-slate-900 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200 focus:outline-none"
                />
                {nameError && <p className="mt-1.5 text-xs font-semibold text-rose-600">{nameError}</p>}
              </div>

              <button
                type="submit"
                className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-4 text-base font-extrabold text-white shadow-lg shadow-indigo-200 transition hover:bg-indigo-700 active:scale-[0.99] cursor-pointer"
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
          {/* Sticky Header with Timer */}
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
                    : 'bg-indigo-50 text-indigo-700'
                }`}
              >
                <Clock className="h-4 w-4" />
                <span>{formatClock(secondsLeft)}</span>
              </div>
            </div>

            {/* Quick Question Pills */}
            <div className="mx-auto flex max-w-3xl gap-1.5 overflow-x-auto px-4 pb-2.5">
              {questions.map((q) => {
                const done = answers[q.index] !== undefined;
                return (
                  <a
                    key={q.index}
                    href={`#quiz-q-${q.index}`}
                    className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-bold transition ${
                      done
                        ? 'bg-indigo-600 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {q.index}
                  </a>
                );
              })}
            </div>
          </header>

          {/* Questions List */}
          <div className="mx-auto max-w-3xl space-y-4 px-4 pt-5">
            {questions.map((q) => {
              const selectedOpt = answers[q.index];
              return (
                <article
                  key={q.index}
                  id={`quiz-q-${q.index}`}
                  className="scroll-mt-28 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-extrabold text-slate-600">
                      Câu {q.index} / {questions.length}
                    </span>
                    <button
                      type="button"
                      onClick={() => speakEnglish(q.word)}
                      className="inline-flex items-center gap-1 rounded-lg bg-indigo-50 px-2.5 py-1 text-xs font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                    >
                      <Volume2 className="h-3.5 w-3.5" />
                      <span>Nghe</span>
                    </button>
                  </div>

                  <div className="mt-3 flex flex-wrap items-baseline gap-2.5">
                    <h2 className="text-2xl font-extrabold text-slate-950 sm:text-3xl">{q.word}</h2>
                    {q.wordForm && (
                      <span className="rounded-lg bg-indigo-100 px-2.5 py-0.5 text-xs font-extrabold text-indigo-700">
                        {q.wordForm}
                      </span>
                    )}
                  </div>

                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2">
                    {q.options.map((optText, optIdx) => {
                      const isChosen = selectedOpt === optIdx;
                      return (
                        <button
                          key={optIdx}
                          type="button"
                          onClick={() => setAnswers((prev) => ({ ...prev, [q.index]: optIdx }))}
                          className={`flex items-center gap-3 rounded-xl border-2 px-4 py-3 text-left text-sm font-semibold transition cursor-pointer sm:text-base ${
                            isChosen
                              ? 'border-indigo-600 bg-indigo-50 text-indigo-950 shadow-sm'
                              : 'border-slate-200 bg-white text-slate-800 hover:border-indigo-300 hover:bg-slate-50'
                          }`}
                        >
                          <span
                            className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-xs font-extrabold ${
                              isChosen
                                ? 'bg-indigo-600 text-white'
                                : 'bg-slate-100 text-slate-600'
                            }`}
                          >
                            {LETTERS[optIdx]}
                          </span>
                          <span className="leading-snug">{optText}</span>
                        </button>
                      );
                    })}
                  </div>
                </article>
              );
            })}
          </div>

          {/* Sticky Submit Bar */}
          <div className="fixed right-0 bottom-0 left-0 z-30 border-t border-slate-200 bg-white/95 p-3 backdrop-blur">
            <div className="mx-auto flex max-w-3xl items-center justify-between gap-3">
              <span className="text-sm font-bold text-slate-600">
                Đã chọn <strong className="text-indigo-700">{answeredCount}</strong> / {questions.length} câu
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
          {/* Lowest Percentage Alert: "MỜI BẠN LÊN XÓA BẢNG" */}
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

            <p className="mt-3 text-xs font-extrabold tracking-wider text-indigo-600 uppercase">
              Kết quả bài kiểm tra • {config.t}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-slate-900">{studentName}</h2>

            <div className="mt-5 grid grid-cols-3 gap-3 rounded-2xl bg-slate-50 p-4">
              <div>
                <div className="text-xs font-bold text-slate-500">ĐIỂM SỐ</div>
                <div className="mt-1 text-2xl font-black text-indigo-700 sm:text-3xl">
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

            {/* Cloud Sync Status */}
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
                    <p className="font-bold">Chưa gửi được điểm lên Google Sheet ({syncError})</p>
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

          {/* Detailed Question Breakdown */}
          <div className="space-y-3">
            <h3 className="text-base font-extrabold text-slate-800">
              Chi tiết đáp án ({resultsSummary.score} đúng / {resultsSummary.total - resultsSummary.score} sai)
            </h3>

            {questions.map((q) => {
              const chosenIdx = answers[q.index];
              const isCorrect = chosenIdx === q.correctOptionIndex;

              return (
                <div
                  key={q.index}
                  className={`rounded-2xl border p-4 ${
                    isCorrect ? 'border-emerald-200 bg-emerald-50/50' : 'border-rose-200 bg-rose-50/50'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-xs font-bold text-slate-500">Câu {q.index}</span>
                      <div className="flex items-baseline gap-2">
                        <span className="text-lg font-extrabold text-slate-900">{q.word}</span>
                        {q.wordForm && (
                          <span className="text-xs font-bold text-indigo-700">({q.wordForm})</span>
                        )}
                      </div>
                    </div>
                    {isCorrect ? (
                      <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-extrabold text-emerald-700">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        Đúng
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2.5 py-1 text-xs font-extrabold text-rose-700">
                        <XCircle className="h-3.5 w-3.5" />
                        Sai
                      </span>
                    )}
                  </div>

                  <div className="mt-2 space-y-1 text-sm">
                    {!isCorrect && (
                      <p className="text-rose-700">
                        Bạn chọn:{' '}
                        <strong>{chosenIdx !== undefined ? q.options[chosenIdx] : 'Chưa chọn'}</strong>
                      </p>
                    )}
                    <p className="text-emerald-800">
                      Đáp án đúng: <strong>{q.correctMeaning}</strong>
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
