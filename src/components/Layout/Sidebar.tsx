import {
  BookOpen,
  ClipboardCheck,
  Gamepad2,
  GraduationCap,
  Maximize2,
  Minimize2,
  RefreshCw,
  Shuffle,
  Table2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { AppTab } from '../../types/vocab';

const NAV_ITEMS: Array<{ id: AppTab; label: string; shortLabel: string; icon: typeof Table2 }> = [
  { id: 'sheet', label: 'Nguồn Google Sheet', shortLabel: 'Sheet', icon: Table2 },
  { id: 'picker', label: 'Bốc Từ Giảng Dạy', shortLabel: 'Bốc từ', icon: Shuffle },
  { id: 'games', label: 'Mini Games Lớp Học', shortLabel: 'Games', icon: Gamepad2 },
  { id: 'quiz', label: 'Kiểm tra Từ vựng', shortLabel: 'KT Từ', icon: ClipboardCheck },
  { id: 'grammar', label: 'Kiểm tra Ngữ pháp', shortLabel: 'Ngữ pháp', icon: GraduationCap },
];

export function Sidebar() {
  const {
    activeTab,
    setActiveTab,
    vocab,
    sheetConfig,
    syncStatus,
    refreshSheet,
    muted,
    toggleMute,
    isFullscreen,
    toggleFullscreen,
  } = useApp();

  return (
    <>
      {/* Desktop Top Header */}
      <header className="sticky top-0 z-30 border-b border-indigo-900/20 bg-gradient-to-r from-indigo-950 via-indigo-900 to-slate-900 text-white shadow-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
          {/* Brand */}
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-500/30 ring-1 ring-indigo-300/30">
              <BookOpen className="h-5 w-5 text-indigo-200" />
            </div>
            <div>
              <h1 className="text-base font-extrabold tracking-tight sm:text-lg">Vocab Classroom</h1>
              <p className="hidden text-xs text-indigo-200/80 sm:block">
                {sheetConfig
                  ? `${sheetConfig.tabName} • ${vocab.length} từ vựng`
                  : 'Kết nối Google Sheet để bắt đầu'}
              </p>
            </div>
          </div>

          {/* Desktop Navigation Pills */}
          <nav className="hidden items-center gap-1.5 rounded-xl bg-white/10 p-1 md:flex">
            {NAV_ITEMS.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition-all cursor-pointer ${
                    isActive
                      ? 'bg-white text-indigo-950 shadow-sm'
                      : 'text-indigo-100 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span>{item.label}</span>
                  {item.id === 'sheet' && vocab.length > 0 && (
                    <span
                      className={`rounded-full px-2 py-0.5 text-xs font-bold ${
                        isActive ? 'bg-indigo-100 text-indigo-800' : 'bg-indigo-500/40 text-white'
                      }`}
                    >
                      {vocab.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>

          {/* Right Quick Actions */}
          <div className="flex items-center gap-2">
            {sheetConfig && (
              <button
                onClick={() => refreshSheet(false)}
                disabled={syncStatus.loading}
                title="Làm mới dữ liệu từ Google Sheet"
                className="flex items-center gap-1.5 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-indigo-100 transition hover:bg-white/20 disabled:opacity-50 cursor-pointer"
              >
                <RefreshCw className={`h-4 w-4 ${syncStatus.loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Làm mới</span>
              </button>
            )}

            <button
              onClick={toggleMute}
              title={muted ? 'Bật âm thanh' : 'Tắt âm thanh'}
              className="rounded-lg bg-white/10 p-2 text-indigo-100 transition hover:bg-white/20 cursor-pointer"
            >
              {muted ? <VolumeX className="h-4 w-4 text-rose-300" /> : <Volume2 className="h-4 w-4" />}
            </button>

            <button
              onClick={toggleFullscreen}
              title={isFullscreen ? 'Thoát toàn màn hình' : 'Chế độ trình chiếu toàn màn hình'}
              className="hidden rounded-lg bg-white/10 p-2 text-indigo-100 transition hover:bg-white/20 sm:inline-flex cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Tab Bar (for Android / small screens) */}
      <nav className="fixed right-0 bottom-0 left-0 z-40 border-t border-slate-200 bg-white/95 backdrop-blur md:hidden">
        <div className="grid grid-cols-5 gap-1 px-1.5 py-1.5">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex flex-col items-center justify-center gap-1 rounded-xl py-2 text-xs font-semibold transition cursor-pointer ${
                  isActive ? 'bg-indigo-50 text-indigo-700' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon className="h-5 w-5" />
                <span>{item.shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </>
  );
}
