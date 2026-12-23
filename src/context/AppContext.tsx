import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import type { AppTab, SheetConfig, SheetTab, SyncStatus, Team, VocabItem } from '../types/vocab';
import { discoverSheetTabs, fetchGoogleSheetVocab, parseGoogleSheetUrl } from '../services/sheetService';
import { setSoundMuted } from '../services/soundService';

const STORAGE_KEYS = {
  CONFIG: 'vocab_classroom_sheet_config_v1',
  VOCAB: 'vocab_classroom_vocab_cache_v1',
  TABS: 'vocab_classroom_sheet_tabs_v1',
  TEAMS: 'vocab_classroom_teams_v1',
  MUTED: 'vocab_classroom_muted_v1',
};

const TEAM_COLORS = [
  '#4f46e5', // indigo
  '#e11d48', // rose
  '#059669', // emerald
  '#d97706', // amber
  '#0284c7', // sky
  '#7c3aed', // violet
];

const DEFAULT_TEAMS: Team[] = [
  { id: 'team-1', name: 'Đội 1', score: 0, color: TEAM_COLORS[0] },
  { id: 'team-2', name: 'Đội 2', score: 0, color: TEAM_COLORS[1] },
];

interface AppContextValue {
  activeTab: AppTab;
  setActiveTab: (tab: AppTab) => void;
  sheetConfig: SheetConfig | null;
  sheetTabs: SheetTab[];
  vocab: VocabItem[];
  syncStatus: SyncStatus;
  connectSheet: (url: string, overrideGid?: string) => Promise<boolean>;
  switchSheetTab: (gid: string, tabName?: string) => Promise<boolean>;
  refreshSheet: (silent?: boolean) => Promise<boolean>;
  setAutoRefreshSeconds: (seconds: number) => void;
  dismissUpdateNotice: () => void;
  teams: Team[];
  activeTeamIndex: number;
  setActiveTeamIndex: (idx: number) => void;
  nextTeamTurn: () => void;
  addScore: (teamId: string, delta: number) => void;
  addTeam: () => void;
  removeTeam: (teamId: string) => void;
  renameTeam: (teamId: string, name: string) => void;
  resetScores: () => void;
  muted: boolean;
  toggleMute: () => void;
  isFullscreen: boolean;
  toggleFullscreen: () => void;
}

const AppContext = createContext<AppContextValue | null>(null);

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function AppProvider({ children }: { children: React.ReactNode }) {
  const [sheetConfig, setSheetConfig] = useState<SheetConfig | null>(() =>
    readJson<SheetConfig | null>(STORAGE_KEYS.CONFIG, null),
  );
  const [sheetTabs, setSheetTabs] = useState<SheetTab[]>(() =>
    readJson<SheetTab[]>(STORAGE_KEYS.TABS, []),
  );
  const [vocab, setVocab] = useState<VocabItem[]>(() =>
    readJson<VocabItem[]>(STORAGE_KEYS.VOCAB, []),
  );
  const [activeTab, setActiveTab] = useState<AppTab>(() =>
    readJson<VocabItem[]>(STORAGE_KEYS.VOCAB, []).length > 0 ? 'picker' : 'sheet',
  );
  const [syncStatus, setSyncStatus] = useState<SyncStatus>({
    loading: false,
    lastSyncedAt: null,
    contentHash: '',
    error: null,
    updateNotice: null,
  });

  const [teams, setTeams] = useState<Team[]>(() => readJson<Team[]>(STORAGE_KEYS.TEAMS, DEFAULT_TEAMS));
  const [activeTeamIndex, setActiveTeamIndex] = useState(0);
  const [muted, setMuted] = useState<boolean>(() => readJson<boolean>(STORAGE_KEYS.MUTED, false));
  const [isFullscreen, setIsFullscreen] = useState(false);

  const hashRef = useRef<string>('');
  const countRef = useRef<number>(vocab.length);

  useEffect(() => {
    setSoundMuted(muted);
    localStorage.setItem(STORAGE_KEYS.MUTED, JSON.stringify(muted));
  }, [muted]);

  useEffect(() => {
    localStorage.setItem(STORAGE_KEYS.TEAMS, JSON.stringify(teams));
  }, [teams]);

  useEffect(() => {
    countRef.current = vocab.length;
  }, [vocab.length]);

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  const connectSheet = useCallback(async (url: string, overrideGid?: string): Promise<boolean> => {
    const parsed = parseGoogleSheetUrl(url);
    if (!parsed) {
      setSyncStatus((prev) => ({
        ...prev,
        error: 'Link Google Sheet không hợp lệ. Hãy dán link dạng https://docs.google.com/spreadsheets/d/...',
      }));
      return false;
    }

    const gid = overrideGid ?? parsed.gid;
    setSyncStatus((prev) => ({ ...prev, loading: true, error: null, updateNotice: null }));

    try {
      const [result, tabs] = await Promise.all([
        fetchGoogleSheetVocab(parsed.sheetId, gid),
        discoverSheetTabs(parsed.sheetId, gid),
      ]);

      const activeTabObj = tabs.find((t) => t.gid === gid);
      const newConfig: SheetConfig = {
        url: url.trim(),
        sheetId: parsed.sheetId,
        gid,
        tabName: activeTabObj?.name ?? (gid === '0' ? 'Trang tính mặc định' : `Tab #${gid}`),
        autoRefreshSeconds: sheetConfig?.autoRefreshSeconds ?? 60,
      };

      setSheetConfig(newConfig);
      setSheetTabs(tabs);
      setVocab(result.items);
      hashRef.current = result.hash;

      localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(newConfig));
      localStorage.setItem(STORAGE_KEYS.TABS, JSON.stringify(tabs));
      localStorage.setItem(STORAGE_KEYS.VOCAB, JSON.stringify(result.items));

      setSyncStatus({
        loading: false,
        lastSyncedAt: result.fetchedAt,
        contentHash: result.hash,
        error: null,
        updateNotice: `Đã tải thành công ${result.items.length} từ vựng từ "${newConfig.tabName}".`,
      });
      return true;
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Lỗi không xác định khi tải Sheet.';
      setSyncStatus((prev) => ({ ...prev, loading: false, error: msg }));
      return false;
    }
  }, [sheetConfig?.autoRefreshSeconds]);

  const switchSheetTab = useCallback(
    async (gid: string, tabName?: string): Promise<boolean> => {
      if (!sheetConfig) return false;
      setSyncStatus((prev) => ({ ...prev, loading: true, error: null, updateNotice: null }));
      try {
        const result = await fetchGoogleSheetVocab(sheetConfig.sheetId, gid);
        const updated: SheetConfig = {
          ...sheetConfig,
          gid,
          tabName: tabName ?? sheetTabs.find((t) => t.gid === gid)?.name ?? `Tab #${gid}`,
        };
        setSheetConfig(updated);
        setVocab(result.items);
        hashRef.current = result.hash;

        localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(updated));
        localStorage.setItem(STORAGE_KEYS.VOCAB, JSON.stringify(result.items));

        setSyncStatus({
          loading: false,
          lastSyncedAt: result.fetchedAt,
          contentHash: result.hash,
          error: null,
          updateNotice: `Đã chuyển sang "${updated.tabName}" (${result.items.length} từ).`,
        });
        return true;
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Không tải được tab này.';
        setSyncStatus((prev) => ({ ...prev, loading: false, error: msg }));
        return false;
      }
    },
    [sheetConfig, sheetTabs],
  );

  const refreshSheet = useCallback(
    async (silent = false): Promise<boolean> => {
      if (!sheetConfig) return false;
      if (!silent) {
        setSyncStatus((prev) => ({ ...prev, loading: true, error: null }));
      }
      try {
        const result = await fetchGoogleSheetVocab(sheetConfig.sheetId, sheetConfig.gid);
        const prevHash = hashRef.current;
        const prevCount = countRef.current;
        const changed = prevHash !== '' && prevHash !== result.hash;

        hashRef.current = result.hash;
        setVocab(result.items);
        localStorage.setItem(STORAGE_KEYS.VOCAB, JSON.stringify(result.items));

        let notice: string | null = null;
        if (changed) {
          const diff = result.items.length - prevCount;
          const diffText = diff > 0 ? ` (+${diff} từ mới)` : diff < 0 ? ` (${diff} từ)` : ' (đã chỉnh sửa nội dung)';
          notice = `Sheet vừa có cập nhật! Hiện có ${result.items.length} từ${diffText}.`;
        } else if (!silent) {
          notice = `Đã làm mới — dữ liệu mới nhất (${result.items.length} từ).`;
        }

        setSyncStatus((prev) => ({
          loading: false,
          lastSyncedAt: result.fetchedAt,
          contentHash: result.hash,
          error: null,
          updateNotice: notice ?? prev.updateNotice,
        }));
        return true;
      } catch (err) {
        if (!silent) {
          const msg = err instanceof Error ? err.message : 'Không thể làm mới Sheet.';
          setSyncStatus((prev) => ({ ...prev, loading: false, error: msg }));
        }
        return false;
      }
    },
    [sheetConfig],
  );

  const setAutoRefreshSeconds = useCallback((seconds: number) => {
    setSheetConfig((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, autoRefreshSeconds: seconds };
      localStorage.setItem(STORAGE_KEYS.CONFIG, JSON.stringify(updated));
      return updated;
    });
  }, []);

  // Auto-refresh polling when sheet is connected and interval > 0
  useEffect(() => {
    if (!sheetConfig || sheetConfig.autoRefreshSeconds <= 0) return;
    const timer = window.setInterval(() => {
      refreshSheet(true);
    }, sheetConfig.autoRefreshSeconds * 1000);
    return () => window.clearInterval(timer);
  }, [sheetConfig, refreshSheet]);

  // Initial background sync on startup if a sheet was previously saved
  useEffect(() => {
    if (sheetConfig && !syncStatus.lastSyncedAt) {
      refreshSheet(true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const dismissUpdateNotice = useCallback(() => {
    setSyncStatus((prev) => ({ ...prev, updateNotice: null }));
  }, []);

  const addScore = useCallback((teamId: string, delta: number) => {
    setTeams((prev) =>
      prev.map((t) => (t.id === teamId ? { ...t, score: Math.max(0, t.score + delta) } : t)),
    );
  }, []);

  const addTeam = useCallback(() => {
    setTeams((prev) => {
      if (prev.length >= 6) return prev;
      const idx = prev.length;
      return [
        ...prev,
        {
          id: `team-${Date.now()}`,
          name: `Đội ${idx + 1}`,
          score: 0,
          color: TEAM_COLORS[idx % TEAM_COLORS.length],
        },
      ];
    });
  }, []);

  const removeTeam = useCallback((teamId: string) => {
    setTeams((prev) => {
      if (prev.length <= 1) return prev;
      return prev.filter((t) => t.id !== teamId);
    });
    setActiveTeamIndex(0);
  }, []);

  const renameTeam = useCallback((teamId: string, name: string) => {
    setTeams((prev) => prev.map((t) => (t.id === teamId ? { ...t, name } : t)));
  }, []);

  const resetScores = useCallback(() => {
    setTeams((prev) => prev.map((t) => ({ ...t, score: 0 })));
  }, []);

  const nextTeamTurn = useCallback(() => {
    setActiveTeamIndex((prev) => (teams.length > 0 ? (prev + 1) % teams.length : 0));
  }, [teams.length]);

  const toggleMute = useCallback(() => {
    setMuted((prev) => !prev);
  }, []);

  const toggleFullscreen = useCallback(async () => {
    if (window.electronAPI?.toggleFullscreen) {
      const fs = await window.electronAPI.toggleFullscreen();
      setIsFullscreen(fs);
      return;
    }
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      await document.exitFullscreen?.().catch(() => {});
    }
  }, []);

  return (
    <AppContext.Provider
      value={{
        activeTab,
        setActiveTab,
        sheetConfig,
        sheetTabs,
        vocab,
        syncStatus,
        connectSheet,
        switchSheetTab,
        refreshSheet,
        setAutoRefreshSeconds,
        dismissUpdateNotice,
        teams,
        activeTeamIndex,
        setActiveTeamIndex,
        nextTeamTurn,
        addScore,
        addTeam,
        removeTeam,
        renameTeam,
        resetScores,
        muted,
        toggleMute,
        isFullscreen,
        toggleFullscreen,
      }}
    >
      {children}
    </AppContext.Provider>
  );
}

export function useApp() {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp must be used inside AppProvider');
  return ctx;
}
