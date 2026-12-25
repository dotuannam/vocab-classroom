import { useCallback, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertCircle,
  Check,
  Clock,
  Copy,
  Download,
  ExternalLink,
  Eye,
  Flag,
  GraduationCap,
  Lock,
  Maximize2,
  QrCode,
  RefreshCw,
  SlidersHorizontal,
  Sparkles,
  Table2,
  TableProperties,
  Trophy,
  X,
} from 'lucide-react';
import {
  DEFAULT_GRAMMAR_SELECTION,
  PRONOUN_COLUMNS,
  TENSE_COLUMNS,
} from '../../data/grammarTables';
import {
  buildGrammarQuizUrl,
  DEFAULT_GRAMMAR_SCORE_TAB,
  generateGrammarQuizQuestions,
} from '../../services/grammarQuizService';
import {
  computeLowestScoreSummary,
  DEFAULT_QUIZ_HOST_URL,
  fetchQuizResultsFromSheet,
  publishQuizSessionClosure,
  SHARED_SCORES_SPREADSHEET_URL,
} from '../../services/quizService';
import type {
  GrammarQuestionType,
  GrammarQuizConfigPayload,
  GrammarTableId,
  GrammarTableSelection,
  QuizQuestionMode,
  QuizScoreRecord,
  QuizSessionClosure,
} from '../../types/vocab';
import { GrammarFlashGrid } from './GrammarFlashGrid';
import { StudentGrammarQuizRunner } from './StudentGrammarQuizRunner';

const HOST_STORAGE_KEY = 'vocab_classroom_quiz_host_url_v1';
const ACTIVE_GRAMMAR_SESSION_KEY = 'vocab_classroom_active_grammar_session_v1';

const QUESTION_TYPE_LABELS: Array<{ id: GrammarQuestionType; label: string; desc: string }> = [
  { id: 'mcq', label: 'Trắc nghiệm 4 lựa chọn', desc: 'Tọa độ chéo, phân loại cột, công thức thì' },
  { id: 'context', label: 'Điền câu ngữ cảnh', desc: 'Câu ngắn ứng dụng thực tế' },
  { id: 'builder', label: 'Ghép mảnh công thức', desc: 'Chạm ghép thẻ S + trợ động từ + V' },
  { id: 'grid', label: 'Điền bảng che ô', desc: 'Hoàn thành các ô ? trong hàng bị che' },
];

interface SavedGrammarSession {
  payload: GrammarQuizConfigPayload;
  createdAt: number;
}

function loadSavedSession(): SavedGrammarSession | null {
  try {
    const raw = localStorage.getItem(ACTIVE_GRAMMAR_SESSION_KEY);
    return raw ? (JSON.parse(raw) as SavedGrammarSession) : null;
  } catch {
    return null;
  }
}

export function GrammarHub() {
  const saved = useMemo(() => loadSavedSession(), []);

  const [subTab, setSubTab] = useState<'quiz' | 'grid'>('quiz');
  const [selection, setSelection] = useState<GrammarTableSelection>(
    saved?.payload.tables ?? DEFAULT_GRAMMAR_SELECTION,
  );
  const [questionTypes, setQuestionTypes] = useState<GrammarQuestionType[]>(
    saved?.payload.types ?? ['mcq', 'context', 'builder', 'grid'],
  );

  const [title, setTitle] = useState(saved?.payload.t ?? 'Kiểm tra Ngữ pháp — Đại từ & Thì');
  const [questionCount, setQuestionCount] = useState(saved?.payload.n ?? 16);
  const [durationMinutes, setDurationMinutes] = useState(saved?.payload.m ?? 5);
  const [qMode, setQMode] = useState<QuizQuestionMode>(saved?.payload.qMode ?? 'fixed');
  const [shuffleOrder, setShuffleOrder] = useState(saved?.payload.shuf ?? true);
  const [targetSheetTab, setTargetSheetTab] = useState(
    saved?.payload.dest ?? DEFAULT_GRAMMAR_SCORE_TAB,
  );
  const [hostUrl] = useState(
    () => localStorage.getItem(HOST_STORAGE_KEY) || DEFAULT_QUIZ_HOST_URL,
  );

  const [activePayload, setActivePayload] = useState<GrammarQuizConfigPayload | null>(
    saved?.payload ?? null,
  );
  const [sessionCreatedAt, setSessionCreatedAt] = useState<number>(
    saved?.createdAt ?? Date.now(),
  );
  const [qrDataUrl, setQrDataUrl] = useState('');
  const [zoomQr, setZoomQr] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [previewOpen, setPreviewOpen] = useState(false);

  // Live Scoreboard & Wipe-Board Closure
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

  const toggleTable = (tableId: GrammarTableId) => {
    setSelection((prev) => {
      const isOn = prev[tableId].length > 0;
      if (isOn) {
        return { ...prev, [tableId]: [] };
      }
      if (tableId === 'pronouns') return { ...prev, pronouns: [0, 1, 2, 3, 4] };
      if (tableId === 'active') return { ...prev, active: [0, 1, 2, 3] };
      return { ...prev, passive: [0, 1, 2] };
    });
  };

  const toggleColumn = (tableId: GrammarTableId, colIdx: number) => {
    setSelection((prev) => {
      const current = prev[tableId];
      const next = current.includes(colIdx)
        ? current.filter((c) => c !== colIdx)
        : [...current, colIdx].sort((a, b) => a - b);
      return { ...prev, [tableId]: next };
    });
  };

  const toggleQuestionType = (typeId: GrammarQuestionType) => {
    setQuestionTypes((prev) => {
      if (prev.includes(typeId)) {
        if (prev.length === 1) return prev; // Keep at least 1
        return prev.filter((t) => t !== typeId);
      }
      return [...prev, typeId];
    });
  };

  const availablePreviewCount = useMemo(
    () =>
      generateGrammarQuizQuestions({
        n: 60,
        qMode: 'fixed',
        shuf: false,
        seed: 1,
        tables: selection,
        types: questionTypes,
      }).length,
    [selection, questionTypes],
  );

  const quizUrl = useMemo(() => {
    if (!activePayload) return '';
    return buildGrammarQuizUrl(hostUrl, activePayload);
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
      color: { dark: '#0f172a', light: '#ffffff' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [quizUrl]);

  const handleGenerateQr = (e: React.FormEvent) => {
    e.preventDefault();
    if (availablePreviewCount === 0) return;

    const payload: GrammarQuizConfigPayload = {
      v: 1,
      t: title.trim() || 'Kiểm tra Ngữ pháp',
      n: Math.min(Math.max(1, questionCount), availablePreviewCount),
      m: Math.max(1, durationMinutes),
      qMode,
      shuf: shuffleOrder,
      seed: Math.floor(100000 + Math.random() * 900000),
      dest: targetSheetTab.trim() || DEFAULT_GRAMMAR_SCORE_TAB,
      tables: selection,
      types: questionTypes,
    };

    const createdAt = Date.now();
    setActivePayload(payload);
    setSessionCreatedAt(createdAt);
    setClosureStatus(null);
    setClosureError(null);
    setCopiedUrl(false);

    localStorage.setItem(ACTIVE_GRAMMAR_SESSION_KEY, JSON.stringify({ payload, createdAt }));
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
    link.download = `QR-Ngu-Phap-${targetSheetTab.trim() || 'Grammar'}.png`;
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
      const tabName = activePayload?.dest || targetSheetTab.trim() || DEFAULT_GRAMMAR_SCORE_TAB;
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

  useEffect(() => {
    if (!unlockedPasscode || !activePayload || closureStatus?.ended) return;
    const timer = window.setInterval(() => {
      handleFetchResults(unlockedPasscode, true);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [unlockedPasscode, activePayload, closureStatus?.ended, handleFetchResults]);

  useEffect(() => {
    if (!activePayload || closureStatus?.ended) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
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
      <StudentGrammarQuizRunner
        config={activePayload}
        isPreview
        onExitPreview={() => setPreviewOpen(false)}
      />
    );
  }

  return (
    <div className="space-y-6">
      {/* Header + Mode Switcher */}
      <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900">
              <GraduationCap className="h-6 w-6 text-violet-600" />
              <span>Chế độ Kiểm tra Ngữ pháp (3 Bảng chuẩn)</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 sm:text-sm">
              Gồm <strong>Bảng Đại từ</strong>, <strong>12 Thì Chủ động</strong> và <strong>12 Thì Bị động (Passive Voice)</strong> — bật tắt linh hoạt từng bảng hoặc từng cột.
            </p>
          </div>

          <div className="inline-flex rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setSubTab('quiz')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition sm:text-sm cursor-pointer ${
                subTab === 'quiz'
                  ? 'bg-violet-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <QrCode className="h-4 w-4" />
              <span>Kiểm tra QR (4 dạng)</span>
            </button>
            <button
              type="button"
              onClick={() => setSubTab('grid')}
              className={`flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-bold transition sm:text-sm cursor-pointer ${
                subTab === 'grid'
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <TableProperties className="h-4 w-4" />
              <span>Bảng trình chiếu &amp; Che ô</span>
            </button>
          </div>
        </div>

        {/* Flexible Table & Column Selector */}
        <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="flex items-center gap-1.5 text-xs font-extrabold tracking-wide text-slate-500 uppercase">
              <SlidersHorizontal className="h-3.5 w-3.5 text-violet-600" />
              <span>Chọn Bảng &amp; Cột kiểm tra:</span>
            </span>
            <div className="flex flex-wrap gap-1.5">
              <button
                type="button"
                onClick={() => setSelection({ pronouns: [0, 1, 2, 3, 4], active: [0, 1, 2, 3], passive: [0, 1, 2, 3] })}
                className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700 hover:bg-slate-200 cursor-pointer"
              >
                Tất cả 3 bảng
              </button>
              <button
                type="button"
                onClick={() => setSelection({ pronouns: [0, 1, 2, 3, 4], active: [], passive: [] })}
                className="rounded-lg bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-700 hover:bg-blue-100 cursor-pointer"
              >
                Chỉ Đại từ
              </button>
              <button
                type="button"
                onClick={() => setSelection({ pronouns: [], active: [0, 1, 2, 3], passive: [] })}
                className="rounded-lg bg-rose-50 px-2.5 py-1 text-xs font-bold text-rose-700 hover:bg-rose-100 cursor-pointer"
              >
                Chỉ Chủ động
              </button>
              <button
                type="button"
                onClick={() => setSelection({ pronouns: [], active: [], passive: [0, 1, 2] })}
                className="rounded-lg bg-purple-50 px-2.5 py-1 text-xs font-bold text-purple-700 hover:bg-purple-100 cursor-pointer"
              >
                Chỉ Bị động
              </button>
              <button
                type="button"
                onClick={() => setSelection({ pronouns: [], active: [0, 1, 2, 3], passive: [0, 1, 2] })}
                className="rounded-lg bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800 hover:bg-amber-100 cursor-pointer"
              >
                Chủ động + Bị động
              </button>
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-3">
            {/* Table 1: Pronouns */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-sm font-extrabold text-blue-700">1. Bảng Đại từ (35 ô)</span>
                <input
                  type="checkbox"
                  checked={selection.pronouns.length > 0}
                  onChange={() => toggleTable('pronouns')}
                  className="h-4 w-4 rounded accent-blue-600"
                />
              </label>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {PRONOUN_COLUMNS.map((col) => {
                  const active = selection.pronouns.includes(col.index);
                  return (
                    <button
                      key={col.index}
                      type="button"
                      onClick={() => toggleColumn('pronouns', col.index)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'bg-blue-600 text-white shadow-sm'
                          : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:text-slate-800'
                      }`}
                    >
                      {col.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Table 2: Active Voice */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-sm font-extrabold text-rose-700">2. Bảng Chủ động (12 thì)</span>
                <input
                  type="checkbox"
                  checked={selection.active.length > 0}
                  onChange={() => toggleTable('active')}
                  className="h-4 w-4 rounded accent-rose-600"
                />
              </label>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {TENSE_COLUMNS.map((col) => {
                  const active = selection.active.includes(col.index);
                  return (
                    <button
                      key={col.index}
                      type="button"
                      onClick={() => toggleColumn('active', col.index)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'bg-rose-600 text-white shadow-sm'
                          : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:text-slate-800'
                      }`}
                    >
                      {col.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Table 3: Passive Voice */}
            <div className="rounded-2xl border border-slate-200 bg-slate-50/70 p-3.5">
              <label className="flex items-center justify-between gap-2 cursor-pointer">
                <span className="text-sm font-extrabold text-purple-700">3. Bảng Bị động (Passive)</span>
                <input
                  type="checkbox"
                  checked={selection.passive.length > 0}
                  onChange={() => toggleTable('passive')}
                  className="h-4 w-4 rounded accent-purple-600"
                />
              </label>
              <div className="mt-2.5 flex flex-wrap gap-1.5">
                {TENSE_COLUMNS.map((col) => {
                  const active = selection.passive.includes(col.index);
                  return (
                    <button
                      key={col.index}
                      type="button"
                      onClick={() => toggleColumn('passive', col.index)}
                      className={`rounded-lg px-2.5 py-1 text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'bg-purple-700 text-white shadow-sm'
                          : 'bg-white text-slate-500 ring-1 ring-slate-200 hover:text-slate-800'
                      }`}
                    >
                      {col.shortLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SUB-MODE 1: CLASSROOM FLASH GRID */}
      {subTab === 'grid' && <GrammarFlashGrid selection={selection} />}

      {/* SUB-MODE 2: QR QUIZ ADMIN */}
      {subTab === 'quiz' && (
        <>
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Left Config */}
            <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-7">
              <h3 className="text-lg font-extrabold text-slate-900">
                Cấu hình đề kiểm tra Ngữ pháp
              </h3>

              {availablePreviewCount === 0 && (
                <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs font-semibold text-rose-700">
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    Hãy bật ít nhất 1 bảng (nếu chọn Đại từ nên bật từ 2 cột trở lên) để tạo câu hỏi.
                  </span>
                </div>
              )}

              <form onSubmit={handleGenerateQr} className="mt-4 space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase">
                    Tên bài kiểm tra
                  </label>
                  <input
                    type="text"
                    value={title}
                    onChange={(e) => setTitle(e.target.value)}
                    className="mt-1 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-sm font-semibold text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none"
                  />
                </div>

                {/* 4 Question Types Selector */}
                <div>
                  <label className="block text-xs font-bold text-slate-600 uppercase">
                    Các dạng câu hỏi kết hợp trong đề
                  </label>
                  <div className="mt-1.5 grid gap-2 sm:grid-cols-2">
                    {QUESTION_TYPE_LABELS.map((qt) => {
                      const active = questionTypes.includes(qt.id);
                      return (
                        <button
                          key={qt.id}
                          type="button"
                          onClick={() => toggleQuestionType(qt.id)}
                          className={`rounded-xl border p-2.5 text-left transition cursor-pointer ${
                            active
                              ? 'border-violet-600 bg-violet-50 text-violet-950'
                              : 'border-slate-200 bg-white text-slate-500 hover:bg-slate-50'
                          }`}
                        >
                          <div className="flex items-center justify-between text-xs font-extrabold">
                            <span>{qt.label}</span>
                            {active && <Check className="h-3.5 w-3.5 text-violet-700" />}
                          </div>
                          <p className="mt-0.5 text-[11px] opacity-80">{qt.desc}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Count & Time */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase">
                      Số lượng câu hỏi (tối đa {availablePreviewCount})
                    </label>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {[10, 16, 20, 30].map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() =>
                            setQuestionCount(Math.min(preset, Math.max(1, availablePreviewCount)))
                          }
                          className={`rounded-lg px-2.5 py-1.5 text-xs font-bold cursor-pointer ${
                            questionCount === preset
                              ? 'bg-violet-600 text-white'
                              : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                          }`}
                        >
                          {preset} câu
                        </button>
                      ))}
                      <input
                        type="number"
                        min={1}
                        max={Math.max(1, availablePreviewCount)}
                        value={questionCount}
                        onChange={(e) =>
                          setQuestionCount(
                            Math.min(
                              Math.max(1, Number(e.target.value) || 1),
                              Math.max(1, availablePreviewCount),
                            ),
                          )
                        }
                        className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-center text-sm font-bold"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="flex items-center gap-1 text-xs font-bold text-slate-600 uppercase">
                      <Clock className="h-3.5 w-3.5 text-slate-400" />
                      <span>Thời gian (phút)</span>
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
                        className="w-20 rounded-lg border border-slate-200 px-2 py-1 text-center text-sm font-bold"
                      />
                    </div>
                  </div>
                </div>

                {/* Distribution & Target Sheet Tab */}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase">
                      Phân phối câu hỏi
                    </label>
                    <div className="mt-1.5 flex gap-2">
                      <button
                        type="button"
                        onClick={() => setQMode('fixed')}
                        className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                          qMode === 'fixed'
                            ? 'border-violet-600 bg-violet-50 text-violet-700'
                            : 'border-slate-200 text-slate-600'
                        }`}
                      >
                        Cùng 1 bộ đề
                      </button>
                      <button
                        type="button"
                        onClick={() => setQMode('random')}
                        className={`flex-1 rounded-xl border px-3 py-2 text-xs font-bold cursor-pointer ${
                          qMode === 'random'
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                            : 'border-slate-200 text-slate-600'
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
                          className="h-4 w-4 rounded accent-violet-600"
                        />
                        <span>Xáo thứ tự câu hỏi mỗi điện thoại</span>
                      </label>
                    )}
                  </div>

                  <div>
                    <label className="block text-xs font-bold text-slate-600 uppercase">
                      Tab lưu điểm trên Google Sheet
                    </label>
                    <input
                      type="text"
                      value={targetSheetTab}
                      onChange={(e) => setTargetSheetTab(e.target.value)}
                      className="mt-1.5 w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm font-bold text-slate-900 focus:border-violet-500 focus:bg-white focus:outline-none"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  disabled={availablePreviewCount === 0}
                  className="flex w-full items-center justify-center gap-2 rounded-2xl bg-violet-600 py-3.5 text-base font-extrabold text-white shadow-md shadow-violet-200 transition hover:bg-violet-700 disabled:opacity-50 cursor-pointer"
                >
                  <QrCode className="h-5 w-5" />
                  <span>{activePayload ? 'Tạo mã QR Ngữ pháp mới' : 'Tạo mã QR Kiểm tra Ngữ pháp'}</span>
                </button>
              </form>
            </section>

            {/* Right QR Panel */}
            <section className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 lg:col-span-5">
              {!activePayload || !qrDataUrl ? (
                <div className="flex flex-1 flex-col items-center justify-center py-10 text-center">
                  <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-violet-50 text-violet-400">
                    <QrCode className="h-10 w-10" />
                  </div>
                  <h3 className="mt-4 text-base font-extrabold text-slate-800">Chưa tạo mã QR Ngữ pháp</h3>
                  <p className="mt-1 max-w-xs text-xs text-slate-500">
                    Chọn bảng/cột và dạng câu hỏi bên trái, sau đó bấm <strong>Tạo mã QR Kiểm tra Ngữ pháp</strong>.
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
                      Đổ điểm về tab: <strong className="text-violet-700">{activePayload.dest}</strong>
                    </p>
                  </div>

                  <div className="mx-auto inline-block rounded-2xl border-2 border-slate-200 bg-white p-3 shadow-inner">
                    <img src={qrDataUrl} alt="QR Ngữ pháp" className="h-56 w-56 sm:h-64 sm:w-64" />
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
                      className="inline-flex items-center gap-1.5 rounded-xl bg-violet-50 px-3.5 py-2 text-xs font-bold text-violet-700 hover:bg-violet-100 cursor-pointer"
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

          {/* Wipe-Board Closure Panel */}
          {activePayload && (
            <section className="rounded-3xl border border-rose-200 bg-gradient-to-br from-rose-50/70 via-white to-amber-50/50 p-5 shadow-sm sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
                    <Sparkles className="h-5 w-5 text-rose-600" />
                    <span>Kết thúc kiểm tra &amp; &ldquo;MỜI BẠN LÊN XÓA BẢNG&rdquo;</span>
                  </h3>
                  <p className="mt-1 text-xs text-slate-600 sm:text-sm">
                    Học viên có <strong>tỉ lệ % thấp nhất lớp</strong> sẽ nhận thông báo lớn{' '}
                    <strong className="text-rose-600">&ldquo;MỜI BẠN LÊN XÓA BẢNG&rdquo;</strong> trên thiết bị của mình.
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
                  * Nhập <strong>Passcode Admin</strong> ở khung Bảng điểm bên dưới để theo dõi học viên nộp bài và gửi lệnh lên xóa bảng.
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white p-4 ring-1 ring-slate-200">
                    <div className="space-y-1 text-sm">
                      <div>
                        Số học viên đã nộp đợt này:{' '}
                        <strong className="text-violet-700">{sessionScores.length}</strong>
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

                  {closureError && <p className="text-xs font-bold text-rose-600">{closureError}</p>}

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

          {/* Live Scores Table */}
          <section className="rounded-3xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="flex items-center gap-2 text-lg font-extrabold text-slate-900">
                  <Trophy className="h-5 w-5 text-amber-500" />
                  <span>Bảng điểm Ngữ pháp (Google Sheet chung)</span>
                </h3>
                <p className="text-xs text-slate-500">
                  Dữ liệu chảy về tab{' '}
                  <code className="rounded bg-slate-100 px-1.5 py-0.5 font-bold text-violet-700">
                    {targetSheetTab || DEFAULT_GRAMMAR_SCORE_TAB}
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
                  Nhập mã Admin (Passcode) để xem bảng điểm trực tiếp:
                </span>
                <input
                  type="password"
                  value={passcode}
                  onChange={(e) => setPasscode(e.target.value)}
                  placeholder="Passcode Admin..."
                  className="rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-sm focus:border-violet-400 focus:outline-none"
                />
                <button
                  type="submit"
                  disabled={loadingResults || !passcode.trim()}
                  className="rounded-xl bg-violet-600 px-4 py-1.5 text-xs font-bold text-white hover:bg-violet-700 disabled:opacity-50 cursor-pointer"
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
                      className="inline-flex items-center gap-1.5 rounded-xl bg-violet-50 px-3 py-1.5 text-xs font-bold text-violet-700 hover:bg-violet-100 cursor-pointer"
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
                            <td className="px-4 py-2 font-extrabold text-violet-700">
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
        </>
      )}

      {/* Zoomed QR Lightbox */}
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
          <p className="mt-1 text-sm font-semibold text-violet-200">
            Quét mã QR để làm bài ({activePayload.n} câu • {activePayload.m} phút)
          </p>
          <div onClick={(e) => e.stopPropagation()} className="mt-6 rounded-3xl bg-white p-6 shadow-2xl">
            <img src={qrDataUrl} alt="QR Phóng to" className="h-72 w-72 sm:h-96 sm:w-96" />
          </div>
          <p className="mt-4 max-w-xl break-all font-mono text-xs text-slate-400">{quizUrl}</p>
        </div>
      )}
    </div>
  );
}
