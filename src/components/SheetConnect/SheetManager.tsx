import { useMemo, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Link2,
  RefreshCw,
  Search,
  Sparkles,
  Volume2,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { SAMPLE_SHEET_URL } from '../../services/sheetService';
import { speakEnglish } from '../../services/soundService';

export function SheetManager() {
  const {
    sheetConfig,
    sheetTabs,
    vocab,
    syncStatus,
    connectSheet,
    switchSheetTab,
    refreshSheet,
    setAutoRefreshSeconds,
    setActiveTab,
  } = useApp();

  const [urlInput, setUrlInput] = useState(sheetConfig?.url ?? '');
  const [customGid, setCustomGid] = useState('');
  const [search, setSearch] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const ok = await connectSheet(urlInput, customGid.trim() || undefined);
    if (ok) {
      setCustomGid('');
    }
  };

  const handleLoadSample = async () => {
    setUrlInput(SAMPLE_SHEET_URL);
    await connectSheet(SAMPLE_SHEET_URL);
  };

  const filteredVocab = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return vocab;
    return vocab.filter(
      (v) =>
        v.word.toLowerCase().includes(q) ||
        v.vietnameseMeaning.toLowerCase().includes(q) ||
        v.wordForm.toLowerCase().includes(q) ||
        v.sheetSynonyms.some((s) => s.toLowerCase().includes(q)),
    );
  }, [vocab, search]);

  return (
    <div className="space-y-6">
      {/* Connection Card */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
        <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="flex items-center gap-2 text-xl font-extrabold text-slate-900">
              <Link2 className="h-5 w-5 text-indigo-600" />
              <span>Kết nối Google Sheet từ vựng</span>
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Dán link Google Sheet có quyền <strong>Xem (Anyone with the link → Viewer)</strong>. Hỗ trợ các cột{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">WORD</code>,{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">WORD FORM</code>,{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">VIETNAMESE MEANING</code> và tùy chọn{' '}
              <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">SYNONYMS</code>.
            </p>
          </div>

          <button
            type="button"
            onClick={handleLoadSample}
            disabled={syncStatus.loading}
            className="flex items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50 px-3.5 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 cursor-pointer"
          >
            <Sparkles className="h-4 w-4" />
            <span>Dùng Sheet mẫu</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col gap-3 sm:flex-row">
          <input
            type="text"
            value={urlInput}
            onChange={(e) => setUrlInput(e.target.value)}
            placeholder="https://docs.google.com/spreadsheets/d/.../edit"
            className="flex-1 rounded-xl border border-slate-300 bg-slate-50 px-4 py-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:bg-white focus:ring-2 focus:ring-indigo-200 focus:outline-none"
          />
          <button
            type="submit"
            disabled={syncStatus.loading || !urlInput.trim()}
            className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white shadow-sm transition hover:bg-indigo-700 disabled:opacity-50 cursor-pointer"
          >
            <RefreshCw className={`h-4 w-4 ${syncStatus.loading ? 'animate-spin' : ''}`} />
            <span>{syncStatus.loading ? 'Đang tải...' : 'Tải dữ liệu'}</span>
          </button>
        </form>

        {/* Error banner */}
        {syncStatus.error && (
          <div className="mt-4 flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-sm text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{syncStatus.error}</span>
          </div>
        )}

        {/* Sync Controls & Tabs */}
        {sheetConfig && (
          <div className="mt-5 space-y-4 border-t border-slate-100 pt-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              {/* Sheet Tabs */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-bold text-slate-500 uppercase">Trang tính:</span>
                {sheetTabs.map((tab) => {
                  const active = tab.gid === sheetConfig.gid;
                  return (
                    <button
                      key={tab.gid}
                      onClick={() => switchSheetTab(tab.gid, tab.name)}
                      disabled={syncStatus.loading}
                      className={`rounded-lg px-3 py-1.5 text-xs font-bold transition cursor-pointer ${
                        active
                          ? 'bg-indigo-600 text-white shadow-sm'
                          : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                      }`}
                    >
                      {tab.name}
                    </button>
                  );
                })}

                {/* Manual GID input for web contexts where htmlview CORS blocks tab discovery */}
                {sheetTabs.length <= 1 && (
                  <div className="flex items-center gap-1.5">
                    <input
                      type="text"
                      value={customGid}
                      onChange={(e) => setCustomGid(e.target.value.replace(/\D/g, ''))}
                      placeholder="Nhập gid khác..."
                      className="w-32 rounded-lg border border-slate-200 px-2.5 py-1 text-xs focus:border-indigo-400 focus:outline-none"
                    />
                    {customGid && (
                      <button
                        type="button"
                        onClick={() => switchSheetTab(customGid, `Tab #${customGid}`)}
                        className="rounded-lg bg-slate-800 px-2.5 py-1 text-xs font-semibold text-white hover:bg-slate-900 cursor-pointer"
                      >
                        Đổi tab
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Auto-refresh interval & manual refresh */}
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-600">
                  <Clock className="h-3.5 w-3.5 text-slate-400" />
                  <span>Tự làm mới:</span>
                  <select
                    value={sheetConfig.autoRefreshSeconds}
                    onChange={(e) => setAutoRefreshSeconds(Number(e.target.value))}
                    className="rounded-lg border border-slate-200 bg-white px-2 py-1 text-xs font-bold text-slate-800 focus:border-indigo-400 focus:outline-none"
                  >
                    <option value={0}>Tắt</option>
                    <option value={30}>Mỗi 30 giây</option>
                    <option value={60}>Mỗi 1 phút</option>
                    <option value={300}>Mỗi 5 phút</option>
                  </select>
                </label>

                <button
                  onClick={() => refreshSheet(false)}
                  disabled={syncStatus.loading}
                  className="flex items-center gap-1.5 rounded-lg bg-emerald-50 px-3 py-1.5 text-xs font-bold text-emerald-700 ring-1 ring-emerald-200 transition hover:bg-emerald-100 cursor-pointer"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${syncStatus.loading ? 'animate-spin' : ''}`} />
                  <span>Kiểm tra cập nhật</span>
                </button>
              </div>
            </div>

            {syncStatus.lastSyncedAt && (
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span className="flex items-center gap-1.5">
                  <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                  Đồng bộ lần cuối lúc {new Date(syncStatus.lastSyncedAt).toLocaleTimeString('vi-VN')} •{' '}
                  <strong className="text-slate-700">{vocab.length} từ hợp lệ</strong>
                </span>
                {vocab.length > 0 && (
                  <div className="flex flex-wrap gap-3">
                    <button
                      onClick={() => setActiveTab('picker')}
                      className="font-bold text-indigo-600 hover:underline cursor-pointer"
                    >
                      Đi tới Bốc Từ →
                    </button>
                    <button
                      onClick={() => setActiveTab('games')}
                      className="font-bold text-emerald-600 hover:underline cursor-pointer"
                    >
                      Chơi Mini Games →
                    </button>
                    <button
                      onClick={() => setActiveTab('quiz')}
                      className="font-bold text-violet-600 hover:underline cursor-pointer"
                    >
                      Tạo bài kiểm tra QR →
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      {/* Vocabulary Table Preview */}
      {vocab.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 p-4 sm:px-6">
            <h3 className="text-base font-extrabold text-slate-900">
              Danh sách từ vựng ({filteredVocab.length}/{vocab.length})
            </h3>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Tìm từ tiếng Anh hoặc nghĩa..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2 pr-3 pl-9 text-sm focus:border-indigo-400 focus:bg-white focus:outline-none"
              />
            </div>
          </div>

          <div className="max-h-[460px] overflow-auto">
            <table className="w-full text-left text-sm">
              <thead className="sticky top-0 bg-slate-50 text-xs font-bold tracking-wide text-slate-500 uppercase">
                <tr>
                  <th className="px-4 py-3 w-14">STT</th>
                  <th className="px-4 py-3">Từ / Cụm từ</th>
                  <th className="px-4 py-3 w-24">Loại từ</th>
                  <th className="px-4 py-3">Nghĩa Tiếng Việt</th>
                  <th className="px-4 py-3 w-28 text-right">Tiện ích</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredVocab.map((item) => (
                  <tr key={item.id} className="hover:bg-indigo-50/40">
                    <td className="px-4 py-2.5 text-xs font-semibold text-slate-400">{item.no}</td>
                    <td className="px-4 py-2.5 font-bold text-slate-900">
                      {item.word}
                      {item.sheetSynonyms.length > 0 && (
                        <div className="mt-0.5 text-xs font-normal text-indigo-600">
                          ≈ {item.sheetSynonyms.join(', ')}
                        </div>
                      )}
                    </td>
                    <td className="px-4 py-2.5">
                      {item.wordForm ? (
                        <span className="inline-block rounded-md bg-indigo-50 px-2 py-0.5 text-xs font-bold text-indigo-700">
                          {item.wordForm}
                        </span>
                      ) : (
                        <span className="text-slate-300">—</span>
                      )}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700">{item.vietnameseMeaning || '—'}</td>
                    <td className="px-4 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          onClick={() => speakEnglish(item.word)}
                          title="Nghe phát âm"
                          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-indigo-100 hover:text-indigo-700 cursor-pointer"
                        >
                          <Volume2 className="h-4 w-4" />
                        </button>
                        <a
                          href={item.cambridgeUrl}
                          target="_blank"
                          rel="noreferrer"
                          title="Tra từ điển Cambridge"
                          className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-800"
                        >
                          <ExternalLink className="h-4 w-4" />
                        </a>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
