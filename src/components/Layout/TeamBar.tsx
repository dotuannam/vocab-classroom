import { useState } from 'react';
import { Minus, Plus, RotateCcw, Trophy, UserPlus, X } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import { soundFx } from '../../services/soundService';

export function TeamBar() {
  const {
    teams,
    activeTeamIndex,
    setActiveTeamIndex,
    addScore,
    addTeam,
    removeTeam,
    renameTeam,
    resetScores,
  } = useApp();

  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftName, setDraftName] = useState('');

  const startEdit = (id: string, currentName: string) => {
    setEditingId(id);
    setDraftName(currentName);
  };

  const commitEdit = (id: string) => {
    if (draftName.trim()) {
      renameTeam(id, draftName.trim());
    }
    setEditingId(null);
  };

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-3 shadow-sm">
      <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-xs font-bold tracking-wide text-slate-500 uppercase">
          <Trophy className="h-4 w-4 text-amber-500" />
          <span>Bảng điểm lớp học</span>
          <span className="hidden text-[11px] font-normal normal-case text-slate-400 sm:inline">
            (Nhấn vào đội để chọn lượt, nhấp đúp tên để đổi)
          </span>
        </div>

        <div className="flex items-center gap-1.5">
          {teams.length < 6 && (
            <button
              onClick={addTeam}
              className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Thêm đội</span>
            </button>
          )}
          <button
            onClick={resetScores}
            title="Đặt lại điểm về 0"
            className="flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1 text-xs font-semibold text-slate-600 transition hover:bg-slate-50 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Reset điểm</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {teams.map((team, idx) => {
          const isActive = idx === activeTeamIndex;
          return (
            <div
              key={team.id}
              onClick={() => setActiveTeamIndex(idx)}
              style={{
                borderColor: isActive ? team.color : undefined,
              }}
              className={`group relative flex items-center justify-between gap-2 rounded-xl border-2 px-3 py-2 transition cursor-pointer ${
                isActive ? 'bg-slate-50 shadow-sm' : 'border-slate-100 bg-white hover:border-slate-200'
              }`}
            >
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5">
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-full"
                    style={{ backgroundColor: team.color }}
                  />
                  {editingId === team.id ? (
                    <input
                      autoFocus
                      value={draftName}
                      onClick={(e) => e.stopPropagation()}
                      onChange={(e) => setDraftName(e.target.value)}
                      onBlur={() => commitEdit(team.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter') commitEdit(team.id);
                        if (e.key === 'Escape') setEditingId(null);
                      }}
                      className="w-full rounded border border-indigo-300 bg-white px-1 text-xs font-bold text-slate-800 outline-none"
                    />
                  ) : (
                    <span
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        startEdit(team.id, team.name);
                      }}
                      className="truncate text-xs font-bold text-slate-700"
                    >
                      {team.name}
                    </span>
                  )}
                </div>

                <div className="mt-1 flex items-center gap-1">
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      addScore(team.id, -1);
                    }}
                    className="rounded-md bg-slate-100 p-1 text-slate-500 transition hover:bg-slate-200 cursor-pointer"
                    title="Trừ 1 điểm"
                  >
                    <Minus className="h-3 w-3" />
                  </button>
                  <span
                    className="min-w-[2ch] text-center text-lg font-extrabold"
                    style={{ color: team.color }}
                  >
                    {team.score}
                  </span>
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      soundFx.correct();
                      addScore(team.id, 1);
                    }}
                    className="rounded-md bg-slate-100 p-1 text-slate-700 transition hover:bg-emerald-100 hover:text-emerald-700 cursor-pointer"
                    title="Cộng 1 điểm"
                  >
                    <Plus className="h-3 w-3" />
                  </button>
                </div>
              </div>

              {teams.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    removeTeam(team.id);
                  }}
                  title="Xóa đội"
                  className="absolute -top-1.5 -right-1.5 hidden rounded-full bg-slate-200 p-0.5 text-slate-600 hover:bg-rose-500 hover:text-white group-hover:block cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
