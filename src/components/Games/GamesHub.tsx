import { useState } from 'react';
import { ArrowLeft, BookOpen, Flame, Hand, HelpCircle } from 'lucide-react';
import { useApp } from '../../context/AppContext';
import type { MiniGameId } from '../../types/vocab';
import { HangmanGame } from './HangmanGame';
import { CharadesGame } from './CharadesGame';
import { HotSeatGame } from './HotSeatGame';

const GAME_CARDS: Array<{
  id: MiniGameId;
  title: string;
  subtitle: string;
  description: string;
  badge: string;
  gradient: string;
  icon: typeof HelpCircle;
}> = [
  {
    id: 'hangman',
    title: 'Hangman',
    subtitle: 'Người treo cổ',
    description:
      'Cả lớp đoán từng chữ cái để tìm từ tiếng Anh bí mật trước khi hết 6 lượt. Hỗ trợ gợi ý loại từ, nghĩa Tiếng Việt và mở chữ cái.',
    badge: 'Đoán chữ cái',
    gradient: 'from-indigo-600 to-blue-600',
    icon: HelpCircle,
  },
  {
    id: 'charades',
    title: 'Charades',
    subtitle: 'Đoán từ qua hành động',
    description:
      '1 thành viên xem từ và diễn tả bằng cử chỉ/hành động không lời để đồng đội đoán trong thời gian đếm ngược.',
    badge: 'Diễn tả hình thể',
    gradient: 'from-emerald-600 to-teal-600',
    icon: Hand,
  },
  {
    id: 'hotseat',
    title: 'Hot Seat',
    subtitle: 'Ghế nóng trình chiếu',
    description:
      '1 học sinh ngồi quay lưng về bảng/máy chiếu. Cả đội nhìn từ lớn trên màn hình và mô tả bằng tiếng Anh (có gợi ý từ đồng nghĩa) để bạn đoán.',
    badge: 'Trình chiếu lớp học',
    gradient: 'from-rose-600 to-orange-500',
    icon: Flame,
  },
];

export function GamesHub() {
  const { vocab, setActiveTab } = useApp();
  const [selectedGame, setSelectedGame] = useState<MiniGameId | null>(null);

  if (vocab.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <BookOpen className="mx-auto h-12 w-12 text-slate-300" />
        <h3 className="mt-3 text-lg font-bold text-slate-800">Chưa có từ vựng để chơi Mini Games</h3>
        <p className="mt-1 text-sm text-slate-500">
          Hãy kết nối Google Sheet trước để nạp bộ từ vựng cho lớp học.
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

  if (selectedGame) {
    return (
      <div className="space-y-4">
        <button
          onClick={() => setSelectedGame(null)}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-bold text-slate-700 shadow-sm transition hover:bg-slate-50 cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay lại chọn Mini Game</span>
        </button>

        {selectedGame === 'hangman' && <HangmanGame />}
        {selectedGame === 'charades' && <CharadesGame />}
        {selectedGame === 'hotseat' && <HotSeatGame />}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div>
        <h2 className="text-xl font-extrabold text-slate-900">Chọn Mini Game lớp học</h2>
        <p className="text-sm text-slate-500">
          Tất cả trò chơi tự động lấy ngẫu nhiên từ {vocab.length} từ vựng trong Google Sheet của bạn.
        </p>
      </div>

      <div className="grid gap-5 md:grid-cols-3">
        {GAME_CARDS.map((card) => {
          const Icon = card.icon;
          return (
            <button
              key={card.id}
              onClick={() => setSelectedGame(card.id)}
              className="group flex flex-col overflow-hidden rounded-3xl border border-slate-200 bg-white text-left shadow-sm transition hover:-translate-y-1 hover:shadow-lg cursor-pointer"
            >
              <div className={`bg-gradient-to-br ${card.gradient} p-6 text-white`}>
                <div className="flex items-center justify-between">
                  <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white/20 backdrop-blur">
                    <Icon className="h-6 w-6" />
                  </div>
                  <span className="rounded-full bg-white/20 px-3 py-1 text-xs font-bold">
                    {card.badge}
                  </span>
                </div>
                <h3 className="mt-4 text-2xl font-extrabold">{card.title}</h3>
                <p className="text-sm font-medium text-white/85">{card.subtitle}</p>
              </div>

              <div className="flex flex-1 flex-col justify-between p-5">
                <p className="text-sm leading-relaxed text-slate-600">{card.description}</p>
                <span className="mt-5 inline-flex items-center font-bold text-indigo-600 transition group-hover:translate-x-1">
                  Bắt đầu chơi →
                </span>
              </div>
            </button>
          );
        })}
      </div>
    </div>
  );
}
