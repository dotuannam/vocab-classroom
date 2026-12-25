import { useMemo, useState } from 'react';
import { Eye, EyeOff, Shuffle } from 'lucide-react';
import {
  ACTIVE_VOICE_ROWS,
  PASSIVE_VOICE_ROWS,
  PRONOUN_COLUMNS,
  PRONOUN_ROWS,
  TENSE_COLUMNS,
  type TenseRowDef,
} from '../../data/grammarTables';
import { soundFx } from '../../services/soundService';
import type { GrammarTableSelection } from '../../types/vocab';

interface GrammarFlashGridProps {
  selection: GrammarTableSelection;
}

export function GrammarFlashGrid({ selection }: GrammarFlashGridProps) {
  const [hiddenKeys, setHiddenKeys] = useState<Set<string>>(() => new Set());

  const allCellKeys = useMemo(() => {
    const keys: string[] = [];
    for (const row of PRONOUN_ROWS) {
      for (const cIdx of selection.pronouns) {
        keys.push(`p:${row.key}:${cIdx}`);
      }
    }
    for (const row of ACTIVE_VOICE_ROWS) {
      for (const cIdx of selection.active) {
        keys.push(`a:${row.key}:${cIdx}`);
      }
    }
    for (const row of PASSIVE_VOICE_ROWS) {
      for (const cIdx of selection.passive) {
        keys.push(`pv:${row.key}:${cIdx}`);
      }
    }
    return keys;
  }, [selection]);

  const hideRandomPercent = (percent: number) => {
    soundFx.draw();
    if (percent >= 100) {
      setHiddenKeys(new Set(allCellKeys));
      return;
    }
    const shuffled = [...allCellKeys].sort(() => Math.random() - 0.5);
    const count = Math.max(1, Math.round((allCellKeys.length * percent) / 100));
    setHiddenKeys(new Set(shuffled.slice(0, count)));
  };

  const revealAll = () => {
    setHiddenKeys(new Set());
  };

  const toggleCell = (key: string) => {
    setHiddenKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
        soundFx.correct();
      } else {
        next.add(key);
      }
      return next;
    });
  };

  const renderTenseTable = (
    prefix: 'a' | 'pv',
    title: string,
    cornerColor: string,
    rows: TenseRowDef[],
    enabledCols: number[],
  ) => {
    if (enabledCols.length === 0) return null;

    return (
      <div className="overflow-x-auto rounded-2xl border border-slate-300 bg-white shadow-sm">
        <table className="w-full min-w-[600px] border-collapse text-center text-sm sm:text-base">
          <thead>
            <tr>
              <th
                className={`w-36 border border-slate-400 px-3 py-2.5 text-sm font-black tracking-wide text-white sm:text-base ${cornerColor}`}
              >
                {title}
              </th>
              {enabledCols.map((cIdx) => (
                <th
                  key={cIdx}
                  className="border border-slate-400 bg-blue-600 px-3 py-2.5 text-xs font-extrabold tracking-wide text-white sm:text-sm"
                >
                  {TENSE_COLUMNS[cIdx].label}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.key}>
                <td className="border border-slate-400 bg-amber-400 px-3 py-3 text-xs font-black text-slate-950 sm:text-sm">
                  {row.label}
                </td>
                {enabledCols.map((cIdx) => {
                  const cell = row.cells[cIdx];
                  const cellKey = `${prefix}:${row.key}:${cIdx}`;
                  const isHidden = hiddenKeys.has(cellKey);

                  return (
                    <td
                      key={cIdx}
                      onClick={() => toggleCell(cellKey)}
                      title={isHidden ? 'Nhấn để mở đáp án' : 'Nhấn để che ô này'}
                      className={`cursor-pointer border border-slate-400 px-3 py-3 font-bold transition select-none ${
                        isHidden
                          ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                          : cell.muted
                            ? 'bg-slate-200/80 text-slate-800 hover:bg-slate-200'
                            : 'bg-white text-slate-950 hover:bg-blue-50'
                      }`}
                    >
                      {isHidden ? (
                        <span className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1 text-xs font-black text-white shadow-sm">
                          ?
                        </span>
                      ) : (
                        <div>
                          <span>{cell.formula}</span>
                          {cell.note && (
                            <span className="ml-1.5 rounded bg-slate-300/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-600">
                              {cell.note}
                            </span>
                          )}
                        </div>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    );
  };

  const hasAny = allCellKeys.length > 0;

  return (
    <div className="space-y-5">
      {/* Classroom Projector Controls */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <h3 className="text-base font-extrabold text-slate-900">
            Bảng trình chiếu &amp; Che ô kiểm tra miệng trên lớp
          </h3>
          <p className="text-xs text-slate-500">
            Nhấn các nút bên phải để che ngẫu nhiên, sau đó nhấn từng ô <strong className="text-indigo-700">?</strong> trên bảng để mở đáp án.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {[30, 50, 75, 100].map((pct) => (
            <button
              key={pct}
              type="button"
              disabled={!hasAny}
              onClick={() => hideRandomPercent(pct)}
              className="inline-flex items-center gap-1 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 transition hover:bg-indigo-100 disabled:opacity-40 cursor-pointer"
            >
              {pct === 100 ? <EyeOff className="h-3.5 w-3.5" /> : <Shuffle className="h-3.5 w-3.5" />}
              <span>{pct === 100 ? 'Che tất cả' : `Che ${pct}%`}</span>
            </button>
          ))}
          <button
            type="button"
            disabled={hiddenKeys.size === 0}
            onClick={revealAll}
            className="inline-flex items-center gap-1 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-40 cursor-pointer"
          >
            <Eye className="h-3.5 w-3.5" />
            <span>Hiện tất cả</span>
          </button>
        </div>
      </div>

      {!hasAny && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
          Hãy bật ít nhất 1 bảng và 1 cột ở phía trên để hiển thị.
        </div>
      )}

      {/* Table 1: Pronouns */}
      {selection.pronouns.length > 0 && (
        <div className="overflow-x-auto rounded-2xl border border-slate-300 bg-white shadow-sm">
          <table className="w-full min-w-[540px] border-collapse text-center text-sm sm:text-base">
            <thead>
              <tr>
                {selection.pronouns.map((cIdx) => (
                  <th
                    key={cIdx}
                    className="border border-slate-400 bg-blue-600 px-3 py-2.5 text-xs font-extrabold text-white sm:text-sm"
                  >
                    {PRONOUN_COLUMNS[cIdx].label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {PRONOUN_ROWS.map((row) => (
                <tr key={row.key}>
                  {selection.pronouns.map((cIdx) => {
                    const cellKey = `p:${row.key}:${cIdx}`;
                    const isHidden = hiddenKeys.has(cellKey);
                    return (
                      <td
                        key={cIdx}
                        onClick={() => toggleCell(cellKey)}
                        title={isHidden ? 'Nhấn để mở đáp án' : 'Nhấn để che ô này'}
                        className={`cursor-pointer border border-slate-400 px-3 py-2.5 font-semibold transition select-none ${
                          isHidden
                            ? 'bg-indigo-100 text-indigo-700 hover:bg-indigo-200'
                            : 'bg-white text-slate-900 hover:bg-blue-50'
                        }`}
                      >
                        {isHidden ? (
                          <span className="inline-flex items-center rounded-lg bg-indigo-600 px-3 py-0.5 text-xs font-black text-white shadow-sm">
                            ?
                          </span>
                        ) : (
                          row.cells[cIdx]
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* Table 2: Active Voice */}
      {renderTenseTable('a', 'CHỦ ĐỘNG', 'bg-red-600', ACTIVE_VOICE_ROWS, selection.active)}

      {/* Table 3: Passive Voice */}
      {renderTenseTable('pv', 'BỊ ĐỘNG', 'bg-purple-700', PASSIVE_VOICE_ROWS, selection.passive)}
    </div>
  );
}
