import type { SheetTab, VocabItem } from '../types/vocab';
import { computeVocabHash, parseSheetCsvToVocab } from './csvParser';

export const SAMPLE_SHEET_URL =
  'https://docs.google.com/spreadsheets/d/1X0WvqwqPVE5hRmNmVT_26vUHmzIxXWZ0-1P_1OCYA9o/edit';

export interface ParsedSheetUrl {
  sheetId: string;
  gid: string;
}

/**
 * Extracts Google Spreadsheet ID and optional GID from any share/view/edit URL or raw ID.
 */
export function parseGoogleSheetUrl(input: string): ParsedSheetUrl | null {
  const trimmed = input.trim();
  if (!trimmed) return null;

  // Match /spreadsheets/d/<ID>
  const idMatch = trimmed.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  let sheetId = idMatch ? idMatch[1] : '';

  // Also allow pasting a raw Google Sheet ID directly (usually 25-60 chars)
  if (!sheetId && /^[a-zA-Z0-9-_]{20,}$/.test(trimmed)) {
    sheetId = trimmed;
  }

  if (!sheetId) return null;

  const gidMatch = trimmed.match(/[?&#]gid=(\d+)/);
  const gid = gidMatch ? gidMatch[1] : '0';

  return { sheetId, gid };
}

async function fetchRemoteText(url: string): Promise<string> {
  // Prefer Electron IPC fetcher when available (completely bypasses CORS)
  if (typeof window !== 'undefined' && window.electronAPI?.fetchText) {
    const res = await window.electronAPI.fetchText(url);
    if (!res.ok) {
      throw new Error(res.error || `HTTP ${res.status}`);
    }
    return res.text;
  }

  const res = await fetch(url, {
    method: 'GET',
    cache: 'no-store',
  });
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  return res.text();
}

export interface SheetFetchResult {
  items: VocabItem[];
  hash: string;
  fetchedAt: number;
}

/**
 * Fetches a public view-only Google Sheet tab as CSV and parses it into VocabItem[].
 * Uses `gviz/tq?tqx=out:csv` first (supports CORS in browsers/WebViews) with fallback to `export?format=csv`.
 */
export async function fetchGoogleSheetVocab(sheetId: string, gid: string): Promise<SheetFetchResult> {
  const cacheBust = Date.now();
  const gvizUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&gid=${gid}&_cb=${cacheBust}`;
  const exportUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}&_cb=${cacheBust}`;

  let csvText = '';
  let lastError: unknown = null;

  for (const url of [gvizUrl, exportUrl]) {
    try {
      const text = await fetchRemoteText(url);
      // Google returns an HTML login page if the sheet is private (not shared with view access)
      if (/^\s*<!doctype html/i.test(text) || /^\s*<html/i.test(text)) {
        throw new Error(
          'Sheet đang ở chế độ riêng tư. Hãy mở Google Sheet → Chia sẻ (Share) → "Bất kỳ ai có đường liên kết" với quyền "Người xem".',
        );
      }
      csvText = text;
      break;
    } catch (err) {
      lastError = err;
      // If we specifically detected a private sheet, stop immediately
      if (err instanceof Error && err.message.includes('riêng tư')) {
        throw err;
      }
    }
  }

  if (!csvText) {
    const detail = lastError instanceof Error ? lastError.message : 'Không thể kết nối';
    throw new Error(`Không tải được Google Sheet (${detail}). Kiểm tra lại link và quyền xem công khai.`);
  }

  const items = parseSheetCsvToVocab(csvText);
  if (items.length === 0) {
    throw new Error('Không tìm thấy từ vựng nào trong trang tính này. Kiểm tra lại cột WORD / VIETNAMESE MEANING.');
  }

  return {
    items,
    hash: computeVocabHash(items),
    fetchedAt: Date.now(),
  };
}

/**
 * Discovers sheet tab names and GIDs from Google Sheet htmlview.
 * Works seamlessly in Electron; in browsers/Android WebView, gracefully falls back if CORS blocks htmlview.
 */
export async function discoverSheetTabs(sheetId: string, fallbackGid = '0'): Promise<SheetTab[]> {
  try {
    const html = await fetchRemoteText(`https://docs.google.com/spreadsheets/d/${sheetId}/htmlview`);
    const regex = /items\.push\(\{name:\s*"([^"]+)",[^}]*gid:\s*"(\d+)"/g;
    const tabs: SheetTab[] = [];
    let match: RegExpExecArray | null;

    while ((match = regex.exec(html)) !== null) {
      const name = match[1].replace(/\\u([0-9a-fA-F]{4})/g, (_, hex) =>
        String.fromCharCode(parseInt(hex, 16)),
      );
      const gid = match[2];
      if (!tabs.some((t) => t.gid === gid)) {
        tabs.push({ name, gid });
      }
    }

    if (tabs.length > 0) {
      return tabs;
    }
  } catch {
    // Expected in pure browser contexts due to CORS on htmlview — silently fall back
  }

  return [{ name: fallbackGid === '0' ? 'Trang tính mặc định' : `Tab (gid=${fallbackGid})`, gid: fallbackGid }];
}
