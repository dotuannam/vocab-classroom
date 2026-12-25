import { useMemo } from 'react';
import { CheckCircle2, X } from 'lucide-react';
import { AppProvider, useApp } from './context/AppContext';
import { Sidebar } from './components/Layout/Sidebar';
import { TeamBar } from './components/Layout/TeamBar';
import { SheetManager } from './components/SheetConnect/SheetManager';
import { WordPicker } from './components/Picker/WordPicker';
import { GamesHub } from './components/Games/GamesHub';
import { QuizAdmin } from './components/Quiz/QuizAdmin';
import { StudentQuizRunner } from './components/Quiz/StudentQuizRunner';
import { GrammarHub } from './components/Grammar/GrammarHub';
import { StudentGrammarQuizRunner } from './components/Grammar/StudentGrammarQuizRunner';
import { decodeQuizPayload } from './services/quizService';
import { decodeGrammarQuizPayload } from './services/grammarQuizService';

function AppShell() {
  const { activeTab, syncStatus, dismissUpdateNotice, vocab } = useApp();

  return (
    <div className="min-h-screen bg-slate-50 pb-20 md:pb-8">
      <Sidebar />

      <main className="mx-auto max-w-7xl space-y-5 px-4 py-5 sm:px-6">
        {/* Sheet Update Toast */}
        {syncStatus.updateNotice && (
          <div className="animate-pop-in flex items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-semibold text-emerald-800 shadow-sm">
            <div className="flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-600" />
              <span>{syncStatus.updateNotice}</span>
            </div>
            <button
              onClick={dismissUpdateNotice}
              className="rounded-lg p-1 text-emerald-600 hover:bg-emerald-100 cursor-pointer"
              title="Đóng thông báo"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Shared Classroom Team Scoreboard on Picker & Games views */}
        {(activeTab === 'picker' || activeTab === 'games') && vocab.length > 0 && <TeamBar />}

        {activeTab === 'sheet' && <SheetManager />}
        {activeTab === 'picker' && <WordPicker />}
        {activeTab === 'games' && <GamesHub />}
        {activeTab === 'quiz' && <QuizAdmin />}
        {activeTab === 'grammar' && <GrammarHub />}
      </main>
    </div>
  );
}

export default function App() {
  const { studentVocabQuiz, studentGrammarQuiz } = useMemo(() => {
    if (typeof window === 'undefined') {
      return { studentVocabQuiz: null, studentGrammarQuiz: null };
    }
    const params = new URLSearchParams(window.location.search);
    const rawVocab = params.get('quiz');
    const rawGrammar = params.get('gquiz');
    return {
      studentVocabQuiz: rawVocab ? decodeQuizPayload(rawVocab) : null,
      studentGrammarQuiz: rawGrammar ? decodeGrammarQuizPayload(rawGrammar) : null,
    };
  }, []);

  if (studentGrammarQuiz) {
    return <StudentGrammarQuizRunner config={studentGrammarQuiz} />;
  }

  if (studentVocabQuiz) {
    return <StudentQuizRunner config={studentVocabQuiz} />;
  }

  return (
    <AppProvider>
      <AppShell />
    </AppProvider>
  );
}
