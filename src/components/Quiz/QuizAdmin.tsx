import { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  BookOpen,
  Check,
  ClipboardCheck,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Flag,
  Lock,
  Maximize2,
  QrCode,
  RefreshCw,
  Settings2,
  Sparkles,
  Table2,
  Trophy,
  X,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import {
  buildQuizUrl,
  computeLowestScoreSummary,
  countDistinctMeanings,
  DEFAULT_QUIZ_HOST_URL,
  DEFAULT_SCORE_TAB,
  fetchQuizResultsFromSheet,
  getValidQuizPool,
  publishQuizSessionClosure,
  SHARED_SCORES_SPREADSHEET_URL,
} from '../../services/quizService';
import type {
  QuizConfigPayload,
  QuizQuestionMode,
  QuizScoreRecord,
  QuizSessionClosure,
} from '../../types/vocab';
import { StudentQuizRunner } from './StudentQuizRunner';

const HOST_STORAGE_KEY = 'vocab_classroom_quiz_host_url_v1';
const ACTIVE_SESSION_KEY = 'vocab_classroom_active_quiz_session_v1';

interface SavedSession {
  payload: QuizConfigPayload;
  createdAt: number;
}

function loadSavedSession(): SavedSession | null {
  try {
    const raw = localStorage.getItem(ACTIVE_SESSION_KEY);
    return raw ? (JSON.parse(raw) as SavedSession) : null;
  } catch {
    return null;
  }
}

export function QuizAdmin() {
  const { sheetConfig, vocab, setActiveTab } = useApp();

  const savedSession = useMemo(() => loadSavedSession(), []);

  const [title, setTitle] = useState(() =>
    savedSession?.payload.t ??
    (sheetConfig?.tabName ? `Kiểm tra Từ vựng - ${sheetConfig.tabName}` : 'Kiểm tra Từ vựng'),
  );
  const [questionCount, setQuestionCount] = useState(savedSession?.payload.n ?? 10);
  const [durationMinutes, setDurationMinutes] = useState(savedSession?.payload.m ?? 5);
  const [rangeStart, setRangeStart] = useState(savedSession?.payload.rs ?? 1);
  const [rangeEnd, setRangeEnd] = useState(savedSession?.payload.re ?? (vocab.length || 100));
  const [qMode, setQMode] = useState<QuizQuestionMode>(savedSession?.payload.qMode ?? 'fixed');
  const [shuffleOrder, setShuffleOrder] = useState(savedSession?.payload.shuf ?? true);
  const [targetSheetTab, setTargetSheetTab] = useState(
    savedSession?.payload.dest ?? DEFAULT_SCORE_TAB,
  );
  const [hostUrl, setHostUrl] = useState(
    () => localStorage.getItem(HOST_STORAGE_KEY) || DEFAULT_QUIZ_HOST_URL,
  );
  const [showAdvancedHost, setShowAdvancedHost] = useState(false);

  const [activePayload, setActivePayload] = useState<QuizConfigPayload | null>(
    savedSession?.payload ?? null,
  );
  const [sessionCreatedAt, setSessionCreatedAt] = useState<number>(
    savedSession?.createdAt ?? Date.now(),
  );
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [zoomQr, setZoomQr] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Live Scoreboard & Session Closure ("MỜI BẠN LÊN XÓA BẢNG")
  const [passcode, setPasscode] = useState('');
  const [unlockedPasscode, setUnlockedPasscode] = useState('');
  const [loadingResults, setLoadingResults] = useState(false);
  const [resultsError, setResultsError] = useState<string | null>(null);
  const [scores, setScores] = useState<QuizScoreRecord[]>([]);
  const [closingQuiz, setClosingQuiz] = useState(false);
  const [closureStatus, setClosureStatus] = useState<QuizSessionClosure | null>(null);
  const [closureError, setClosureError] = useState<string | null>(null);
  const [autoCloseOnEnd, setAutoCloseOnEnd] = useState(false);
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    if (vocab.length > 0 && !savedSession) {
      setRangeStart(1);
      setRangeEnd(vocab.length);
    }
  }, [vocab.length, savedSession]);

  useEffect(() => {
    if (sheetConfig?.tabName && !savedSession) {
      setTitle(`Kiểm tra Từ vựng - ${sheetConfig.tabName}`);
    }
  }, [sheetConfig?.tabName, savedSession]);

  const validPool = useMemo(
    () => getValidQuizPool(vocab, rangeStart, rangeEnd),
    [vocab, rangeStart, rangeEnd],
  );
  const fullDistinctMeanings = useMemo(
    () => countDistinctMeanings(vocab.filter((v) => v.word && v.vietnameseMeaning)),
    [vocab],
  );

  const quizUrl = useMemo(() => {
    if (!activePayload) return '';
    return buildQuizUrl(hostUrl, activePayload);
  }, [activePayload, hostUrl]);

  useEffect(() => {
    if (!quizUrl) {
      setQrDataUrl('');
      return;
    }
    QRCode.toDataURL(quizUrl, {
      width: 520,
      margin: 2,
      errorCorrectionLevel: 'M',
      color: {
        dark: '#0f172a',
        light: '#ffffff',
      },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [quizUrl]);

  const handleGenerateQr = (e: React.FormEvent) => {
    e.preventDefault();
    if (!sheetConfig || validPool.length === 0 || fullDistinctMeanings < 4) return;

    localStorage.setItem(HOST_STORAGE_KEY, hostUrl.trim() || DEFAULT_QUIZ_HOST_URL);

    const payload: QuizConfigPayload = {
      v: 1,
      t: title.trim() || 'Kiểm tra Từ vựng',
      sid: sheetConfig.sheetId,
      gid: sheetConfig.gid,
      rs: Math.max(1, rangeStart),
      re: Math.max(rangeStart, rangeEnd),
      n: Math.min(Math.max(1, questionCount), validPool.length),
      m: Math.max(1, durationMinutes),
      qMode,
      shuf: shuffleOrder,
      seed: Math.floor(100000 + Math.random() * 900000),
      dest: targetSheetTab.trim() || DEFAULT_SCORE_TAB,
    };

    const createdAt = Date.now();
    setActivePayload(payload);
    setSessionCreatedAt(createdAt);
    setClosureStatus(null);
    setClosureError(null);
    setCopiedUrl(false);

    localStorage.setItem(ACTIVE_SESSION_KEY, JSON.stringify({ payload, createdAt }));
  };

  const handleCopyUrl = async () => {
    if (!quizUrl) return;
    await navigator.clipboard.writeText(quizUrl).catch(() => {});
    setCopiedUrl(true);
    window.setTimeout(() => setCopiedUrl(false), 2000);
  };

  const handleDownloadQr = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `QR-Kiem-Tra-${targetSheetTab.trim() || 'Vocab'}.png`;
    link.click();
  };

  const handleFetchResults = useCallback(
    async (codeToUse: string, silent = false) => {
      const cleanCode = codeToUse.trim();
      if (!cleanCode) return null;
      if (!silent) {
        setLoadingResults(true);
        setResultsError(null);
      }
      const tabName = activePayload?.dest || targetSheetTab.trim() || DEFAULT_SCORE_TAB;
      const res = await fetchQuizResultsFromSheet(tabName, cleanCode);
      if (!silent) setLoadingResults(false);
      if (!res.ok) {
        if (!silent) setResultsError(res.error || 'Không tải được điểm.');
        return null;
      }
      setUnlockedPasscode(cleanCode);
      setScores(res.results);
      return res.results;
    },
    [activePayload?.dest, targetSheetTab],
  );

  // Filter submissions belonging to the currently active QR quiz session
  const sessionScores = useMemo(() => {
    if (!activePayload) return [];
    return scores.filter((row) => {
      const matchTitle = !row.testTitle || row.testTitle === activePayload.t;
      const ts = row.timestamp ? Date.parse(row.timestamp) : NaN;
      const matchTime = Number.isNaN(ts) || ts >= sessionCreatedAt - 15000;
      return matchTitle && matchTime;
    });
  }, [scores, activePayload, sessionCreatedAt]);

  const liveLowestPreview = useMemo(
    () => computeLowestScoreSummary(sessionScores),
    [sessionScores],
  );

  // Auto-poll live scores every 5 seconds while unlocked & quiz is active
  useEffect(() => {
    if (!unlockedPasscode || !activePayload || closureStatus?.ended) return;
    const timer = window.setInterval(() => {
      handleFetchResults(unlockedPasscode, true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [unlockedPasscode, activePayload, closureStatus?.ended, handleFetchResults]);

  // Class session countdown clock (for optional auto-close)
  useEffect(() => {
    if (!activePayload || closureStatus?.ended) return;
    const timer = window.setInterval(() => {
      setNowMs(Date.now());
    }, 1000);
    return () => window.clearInterval(timer);
  }, [activePayload, closureStatus?.ended]);

  const sessionEndMs = activePayload ? sessionCreatedAt + activePayload.m * 60 * 1000 : 0;
  const sessionSecondsRemaining = activePayload
    ? Math.max(0, Math.ceil((sessionEndMs - nowMs) / 1000))
    : 0;

  const handleCloseQuizAndAnnounce = useCallback(async () => {
    if (!activePayload || !unlockedPasscode || closingQuiz) return;
    setClosingQuiz(true);
    setClosureError(null);

    // Pull freshest rows from Google Sheet before computing lowest student
    const fresh = (await handleFetchResults(unlockedPasscode, true)) ?? scores;
    const latestSessionScores = fresh.filter((row) => {
      const matchTitle = !row.testTitle || row.testTitle === activePayload.t;
      const ts = row.timestamp ? Date.parse(row.timestamp) : NaN;
      const matchTime = Number.isNaN(ts) || ts >= sessionCreatedAt - 15000;
      return matchTitle && matchTime;
    });

    const summary = computeLowestScoreSummary(latestSessionScores);
    if (!summary) {
      setClosingQuiz(false);
      setClosureError('Chưa có học viên nào nộp bài cho đợt kiểm tra này.');
      return;
    }

    const closure: QuizSessionClosure = {
      ended: true,
      seed: activePayload.seed,
      title: activePayload.t,
      minPercentage: summary.minPercentage,
      lowestIds: summary.lowestIds,
      lowestNames: summary.lowestNames,
      totalStudents: summary.totalStudents,
      closedAt: new Date().toISOString(),
    };

    const pub = await publishQuizSessionClosure(closure, unlockedPasscode);
    setClosingQuiz(false);
    if (!pub.ok) {
      setClosureError(pub.error || 'Không gửi được thông báo lên Google Sheet.');
      return;
    }
    setClosureStatus(closure);
  }, [activePayload, unlockedPasscode, closingQuiz, handleFetchResults, scores, sessionCreatedAt]);

  // Auto-close when timer expires if enabled
  useEffect(() => {
    if (
      autoCloseOnEnd &&
      unlockedPasscode &&
      activePayload &&
      !closureStatus?.ended &&
      !closingQuiz &&
      sessionSecondsRemaining === 0 &&
      sessionScores.length > 0
    ) {
      handleCloseQuizAndAnnounce();
    }
  }, [
    autoCloseOnEnd,
    unlockedPasscode,
    activePayload,
    closureStatus?.ended,
    closingQuiz,
    sessionSecondsRemaining,
    sessionScores.length,
    handleCloseQuizAndAnnounce,
  ]);

  if (previewOpen && activePayload) {
    return (
      <StudentQuizRunner
        config={activePayload}
        preloadedVocab={vocab}
        isPreview
        onExitPreview={() => setPreviewOpen(false)}
      />
    );
  }

  if (vocab.length === 0 || !sheetConfig) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <BookOpen className="mx-auto h-12 w-12 text-slate-300" />
        <h3 className="mt-3 text-lg font-bold text-slate-800">Chưa có dữ liệu từ vựng</h3>
        <p className="mt-1 text-sm text-slate-500">
          Hãy kết nối Google Sheet từ vựng trước khi tạo bài kiểm tra QR cho học viên.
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

  const insufficientMeanings = fullDistinctMeanings < 4;

  return (
    <div className="space-y-6">
      {/* Admin Config + QR Generator Grid */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Admin Quiz Builder */}
        <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-7">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900">
                <ClipboardCheck className="h-5 w-5 text-indigo-600" />
                <span>Tạo bài kiểm tra QR (Admin)</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
                Mỗi câu hiển thị 1 từ tiếng Anh kèm 4 lựa chọn Tiếng Việt lấy từ Google Sheet hiện tại.
              </p>
            </div>

            <button
              type="button"
              onClick={() => setShowAdvancedHost((v) => !v)}
              className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <Settings2 className="h-3.5 w-3.5" />
              <span>Cấu hình Link</span>
            </button>
          </div>

          {insufficientMeanings && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
              <span>
                Sheet cần tối thiểu 4 từ có nghĩa Tiếng Việt khác nhau để tạo đáp án 4 lựa chọn.
              </span>
            </div>
          )}

          <form onSubmit={handleGenerateQr} className="space-y-4">
            {/* Title */}
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase">Tên bài kiểm tra</label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="VD: Kiểm tra Từ vựng Tuần 1"
                className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
              />
            </div>

            {/* Question Count & Time Limit */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase">
                  Số lượng câu hỏi (tối đa {validPool.length})
                </label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {[10, 15, 20, 30].map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() => setQuestionCount(Math.min(preset, Math.max(1, validPool.length)))}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                        questionCount === preset
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {preset} câu
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={Math.max(1, validPool.length)}
                    value={questionCount}
                    onChange={(e) =>
                      setQuestionCount(
                        Math.min(Math.max(1, Number(e.target.value) || 1), Math.max(1, validPool.length)),
                      )
                    }
                    className="w-20 rounded-lg border border-slate-200 px-2.5 py-1 text-center text-sm font-bold text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="flex items-center gap-1 text-xs font-bold text-slate-600 uppercase">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span>Thời gian làm bài (phút)</span>
                </label>
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {[3, 5, 10, 15].map((mins) => (
                    <button
                      key={mins}
                      type="button"
                      onClick={() => setDurationMinutes(mins)}
                      className={`rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                        durationMinutes === mins
                          ? 'bg-rose-600 text-white'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {mins}p
                    </button>
                  ))}
                  <input
                    type="number"
                    min={1}
                    max={120}
                    value={durationMinutes}
                    onChange={(e) => setDurationMinutes(Math.max(1, Number(e.target.value) || 1))}
                    className="w-20 rounded-lg border border-slate-200 px-2.5 py-1 text-center text-sm font-bold text-slate-900"
                  />
                </div>
              </div>
            </div>

            {/* Vocab Range & Question Distribution Mode */}
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase">
                  Phạm vi từ vựng (STT)
                </label>
                <div className="mt-1.5 flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={vocab.length}
                    value={rangeStart}
                    onChange={(e) => setRangeStart(Math.max(1, Number(e.target.value) || 1))}
                    className="w-20 rounded-lg border border-slate-200 px-2.5 py-1.5 text-center text-sm font-bold"
                  />
                  <span className="text-slate-400">đến</span>
                  <input
                    type="number"
                    min={1}
                    max={vocab.length}
                    value={rangeEnd}
                    onChange={(e) => setRangeEnd(Math.min(vocab.length, Number(e.target.value) || vocab.length))}
                    className="w-20 rounded-lg border border-slate-200 px-2.5 py-1.5 text-center text-sm font-bold"
                  />
                  <span className="text-xs font-semibold text-slate-500">({validPool.length} từ hợp lệ)</span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 uppercase">
                  Phân phối câu hỏi khi quét QR
                </label>
                <div className="mt-1.5 flex gap-2">
                  <button
                    type="button"
                    onClick={() => setQMode('fixed')}
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                      qMode === 'fixed'
                        ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Cùng 1 bộ đề cả lớp
                  </button>
                  <button
                    type="button"
                    onClick={() => setQMode('random')}
                    className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold transition cursor-pointer ${
                      qMode === 'random'
                        ? 'border-violet-600 bg-violet-50 text-violet-700'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50'
                    }`}
                  >
                    Ngẫu nhiên từng máy
                  </button>
                </div>
                {qMode === 'fixed' && (
                  <label className="mt-2 flex items-center gap-2 text-xs font-semibold text-slate-600 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={shuffleOrder}
                      onChange={(e) => setShuffleOrder(e.target.checked)}
                      className="h-4 w-4 rounded accent-indigo-600"
                    />
                    <span>Xáo thứ tự câu hỏi &amp; 4 đáp án trên mỗi điện thoại</span>
                  </label>
                )}
              </div>
            </div>

            {/* Destination Tab in Shared Spreadsheet */}
            <div>
              <label className="block text-xs font-bold text-slate-600 uppercase">
                Tab lưu điểm trong Google Sheet chung
              </label>
              <div className="mt-1.5 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={targetSheetTab}
                  onChange={(e) => setTargetSheetTab(e.target.value)}
                  placeholder="Vocab_Quiz"
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-bold text-slate-900 focus:border-indigo-500 focus:bg-white focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setTargetSheetTab('Vocab_Quiz')}
                  className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  Vocab_Quiz
                </button>
                <button
                  type="button"
                  onClick={() => setTargetSheetTab('Results')}
                  className="rounded-lg bg-slate-100 px-2.5 py-1.5 text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  Results
                </button>
              </div>
            </div>

            {showAdvancedHost && (
              <div className="rounded-2xl border border-slate-200 bg-slate-50 p-3">
                <label className="block text-xs font-bold text-slate-600 uppercase">
                  URL trang web làm bài (GitHub Pages)
                </label>
                <input
                  type="url"
                  value={hostUrl}
                  onChange={(e) => setHostUrl(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-mono text-slate-800"
                />
              </div>
            )}

            <button
              type="submit"
              disabled={insufficientMeanings || validPool.length === 0}
              className="flex w-full items-center justify-center gap-2 rounded-2xl bg-indigo-600 py-3.5 text-base font-extrabold text-white shadow-md shadow-indigo-200 transition hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              <QrCode className="h-5 w-5" />
              <span>{activePayload ? 'Tạo lại mã QR mới (đổi mã đề)' : 'Tạo mã QR Kiểm Tra'}</span>
            </button>
          </form>
        </section>

        {/* Right: QR Code Display */}
        <section className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5">
          {!activePayload || !qrDataUrl ? (
            <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
              <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-indigo-50 text-indigo-400">
                <QrCode className="h-10 w-10" />
              </div>
              <h3 className="mt-4 text-base font-extrabold text-slate-800">Chưa tạo mã QR</h3>
              <p className="mt-1 max-w-xs text-xs text-slate-500">
                Chọn số câu hỏi và thời gian bên trái, sau đó bấm <strong>Tạo mã QR Kiểm Tra</strong> để chiếu cho học viên quét.
              </p>
            </div>
          ) : (
            <div className="animate-pop-in space-y-4 text-center">
              <div>
                <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-extrabold text-emerald-700">
                  Sẵn sàng quét QR • {activePayload.n} câu • {activePayload.m} phút
                </span>
                <h3 className="mt-2 text-lg font-extrabold text-slate-900">{activePayload.t}</h3>
                <p className="text-xs text-slate-500">
                  Đổ điểm về tab: <strong className="text-indigo-700">{activePayload.dest}</strong>
                </p>
              </div>

              <div className="mx-auto inline-block rounded-2xl border-2 border-slate-200 bg-white p-3 shadow-inner">
                <img src={qrDataUrl} alt="QR Code Kiểm tra" className="h-56 w-56 sm:h-64 sm:w-64" />
              </div>

              <div className="flex flex-wrap justify-center gap-2">
                <button
                  type="button"
                  onClick={() => setZoomQr(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-bold text-white hover:bg-slate-800 cursor-pointer"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Phóng to QR</span>
                </button>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                >
                  {copiedUrl ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedUrl ? 'Đã sao chép!' : 'Copy link'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadQr}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-slate-100 px-3.5 py-2 text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Tải ảnh QR</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPreviewOpen(true)}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-50 px-3.5 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100 cursor-pointer"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Làm thử đề này</span>
                </button>
              </div>
            </div>
          )}
        </section>
      </div>

      {/* End Quiz & Announce "MỜI BẠN LÊN XÓA BẢNG" Control */}
      {activePayload && (
        <section className="rounded-3xl border border-rose-200 bg-gradient-to-br from-rose-50/70 via-white to-amber-50/50 p-5 shadow-sm sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
                <Sparkles className="h-5 w-5 text-rose-600" />
                <span>Kết thúc bài kiểm tra &amp; &ldquo;MỜI BẠN LÊN XÓA BẢNG&rdquo;</span>
              </h3>
              <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                Khi bấm kết thúc (hoặc hết thời gian), hệ thống tìm học viên có <strong>tỉ lệ % thấp nhất lớp</strong> và tự động hiển thị{' '}
                <strong className="text-rose-600">&ldquo;MỜI BẠN LÊN XÓA BẢNG&rdquo;</strong> trên thiết bị của học viên đó.
              </p>
            </div>

            {!closureStatus?.ended && (
              <div className="flex items-center gap-2 rounded-xl bg-white px-3.5 py-2 text-xs font-bold text-slate-700 ring-1 ring-slate-200">
                <Clock className="h-4 w-4 text-rose-500" />
                <span>
                  {sessionSecondsRemaining > 0
                    ? `Thời gian đợt thi: ${Math.floor(sessionSecondsRemaining / 60)}:${String(sessionSecondsRemaining % 60).padStart(2, '0')}`
                    : 'Đã hết thời gian đợt thi'}
                </span>
              </div>
            )}
          </div>

          {!unlockedPasscode ? (
            <p className="mt-3 text-xs font-semibold text-amber-700">
              * Vui lòng nhập <strong>Passcode Admin</strong> ở khung Bảng điểm bên dưới để theo dõi học viên nộp bài và phát lệnh kết thúc bài kiểm tra.
            </p>
          ) : (
            <div className="mt-4 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                <div className="space-y-1 text-sm">
                  <div>
                    Số học viên đã nộp đợt này:{' '}
                    <strong className="text-indigo-700">{sessionScores.length}</strong>
                  </div>
                  {liveLowestPreview && (
                    <div className="text-xs text-slate-600">
                      Thấp nhất hiện tại:{' '}
                      <strong className="text-rose-600">
                        {liveLowestPreview.minPercentage}% ({liveLowestPreview.lowestNames.join(', ')})
                      </strong>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-3">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoCloseOnEnd}
                      onChange={(e) => setAutoCloseOnEnd(e.target.checked)}
                      className="h-4 w-4 rounded accent-rose-600"
                    />
                    <span>Tự động chốt khi hết giờ</span>
                  </label>

                  <button
                    type="button"
                    disabled={closingQuiz || sessionScores.length === 0}
                    onClick={handleCloseQuizAndAnnounce}
                    className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-5 py-2.5 text-sm font-extrabold text-white shadow-sm transition hover:bg-rose-700 disabled:opacity-50 cursor-pointer"
                  >
                    <Flag className="h-4 w-4" />
                    <span>
                      {closingQuiz
                        ? 'Đang công bố...'
                        : closureStatus?.ended
                          ? 'Cập nhật lại kết quả xóa bảng'
                          : 'Kết thúc & Gửi lệnh Xóa bảng'}
                    </span>
                  </button>
                </div>
              </div>

              {closureError && (
                <p className="text-xs font-bold text-rose-600">{closureError}</p>
              )}

              {closureStatus?.ended && (
                <div className="animate-pop-in rounded-2xl border-2 border-rose-400 bg-rose-600 p-4 text-center text-white shadow-md">
                  <p className="text-xs font-bold tracking-wider text-rose-100 uppercase">
                    Đã gửi thông báo tới máy học viên ({closureStatus.totalStudents} bài nộp)
                  </p>
                  <p className="mt-1 text-lg font-black sm:text-xl">
                    🧽 MỜI BẠN LÊN XÓA BẢNG: {closureStatus.lowestNames.join(', ')} ({closureStatus.minPercentage}%)
                  </p>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* Live Scores from Shared Spreadsheet */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
              <Trophy className="h-5 w-5 text-amber-500" />
              <span>Bảng điểm học viên (Google Sheet chung)</span>
            </h3>
            <p className="text-xs text-slate-500">
              Điểm số học viên nộp sẽ chảy trực tiếp về tab{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 font-bold text-indigo-700">
                {targetSheetTab || DEFAULT_SCORE_TAB}
              </code>
              .
            </p>
          </div>

          <a
            href={SHARED_SCORES_SPREADSHEET_URL}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-700 hover:bg-emerald-100"
          >
            <Table2 className="h-4 w-4" />
            <span>Mở Google Sheet điểm</span>
            <ExternalLink className="h-3.5 w-3.5" />
          </a>
        </div>

        {/* Optional Passcode Unlock to view live scores inside App */}
        {!unlockedPasscode ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              handleFetchResults(passcode);
            }}
            className="mt-4 flex flex-wrap items-center gap-2 rounded-2xl bg-slate-50 p-4"
          >
            <Lock className="h-4 w-4 text-slate-400" />
            <span className="text-xs font-semibold text-slate-600">
              Nhập mã Admin (Passcode) để xem bảng điểm trực tiếp tại đây:
            </span>
            <input
              type="password"
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder="Passcode Admin..."
              className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-indigo-400 focus:outline-none"
            />
            <button
              type="submit"
              disabled={loadingResults || !passcode.trim()}
              className="rounded-xl bg-indigo-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
            >
              {loadingResults ? 'Đang tải...' : 'Xem bảng điểm'}
            </button>
            {resultsError && <span className="text-xs font-semibold text-rose-600">{resultsError}</span>}
          </form>
        ) : (
          <div className="mt-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-500">
                Tổng số bài nộp trong tab: <strong className="text-slate-900">{scores.length}</strong>
              </span>
              <div className="flex gap-2">
                <button
                  onClick={() => handleFetchResults(unlockedPasscode)}
                  disabled={loadingResults}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-1.5 text-xs font-bold text-indigo-700 hover:bg-indigo-100 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${loadingResults ? 'animate-spin' : ''}`} />
                  <span>Cập nhật điểm</span>
                </button>
                <button
                  onClick={() => {
                    setUnlockedPasscode('');
                    setPasscode('');
                    setScores([]);
                  }}
                  className="rounded-xl border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-600 hover:bg-slate-50 cursor-pointer"
                >
                  Khóa
                </button>
              </div>
            </div>

            {scores.length === 0 ? (
              <p className="rounded-2xl bg-slate-50 py-6 text-center text-sm text-slate-500">
                Chưa có học viên nào nộp bài vào tab &ldquo;{targetSheetTab}&rdquo;.
              </p>
            ) : (
              <div className="max-h-80 overflow-auto rounded-2xl border border-slate-200">
                <table className="w-full text-left text-sm">
                  <thead className="sticky top-0 bg-slate-50 text-xs font-bold text-slate-500 uppercase">
                    <tr>
                      <th className="px-4 py-2.5">Học viên</th>
                      <th className="px-4 py-2.5">Điểm</th>
                      <th className="px-4 py-2.5">%</th>
                      <th className="px-4 py-2.5">Thời lượng</th>
                      <th className="px-4 py-2.5">Bài thi</th>
                      <th className="px-4 py-2.5">Thời gian nộp</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {scores.map((row, idx) => (
                      <tr key={row.id || idx} className="hover:bg-slate-50">
                        <td className="px-4 py-2 font-bold text-slate-900">{row.name}</td>
                        <td className="px-4 py-2 font-extrabold text-indigo-700">
                          {row.score}/{row.total}
                        </td>
                        <td className="px-4 py-2">
                          <span
                            className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                              row.percentage >= 80
                                ? 'bg-emerald-100 text-emerald-700'
                                : row.percentage >= 50
                                  ? 'bg-amber-100 text-amber-700'
                                  : 'bg-rose-100 text-rose-700'
                            }`}
                          >
                            {row.percentage}%
                          </span>
                        </td>
                        <td className="px-4 py-2 text-xs text-slate-600">{row.durationFormatted || '—'}</td>
                        <td className="px-4 py-2 text-xs text-slate-600">{row.testTitle || '—'}</td>
                        <td className="px-4 py-2 text-xs text-slate-500">
                          {row.timestamp ? new Date(row.timestamp).toLocaleString('vi-VN') : '—'}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </section>

      {/* Fullscreen QR Lightbox for Projector */}
      {zoomQr && qrDataUrl && activePayload && (
        <div
          onClick={() => setZoomQr(false)}
          className="fixed inset-0 z-50 flex flex-col items-center justify-center bg-slate-950/90 p-6 text-center backdrop-blur"
        >
          <button
            onClick={() => setZoomQr(false)}
            className="absolute top-5 right-5 rounded-full bg-white/10 p-3 text-white hover:bg-white/20 cursor-pointer"
          >
            <X className="h-6 w-6" />
          </button>
          <h2 className="text-2xl font-extrabold text-white sm:text-3xl">{activePayload.t}</h2>
          <p className="mt-1 text-sm font-semibold text-indigo-200">
            Quét mã QR để làm bài ({activePayload.n} câu • {activePayload.m} phút)
          </p>
          <div
            onClick={(e) => e.stopPropagation()}
            className="mt-6 rounded-3xl bg-white p-6 shadow-2xl"
          >
            <img src={qrDataUrl} alt="QR Phóng to" className="h-72 w-72 sm:h-96 sm:w-96" />
          </div>
          <p className="mt-4 max-w-xl break-all font-mono text-xs text-slate-400">{quizUrl}</p>
        </div>
      )}
    </div>
  );
}
