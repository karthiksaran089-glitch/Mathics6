'use client';
import React, { useState } from 'react';
import Toast from '@/components/ui/Toast';
import PracticeConfigPhase from './PracticeConfigPhase';
import PracticeQuestionPhase from './PracticeQuestionPhase';
import PracticeSummaryPhase from './PracticeSummaryPhase';
import { createClient } from '@/lib/supabase/client';

export type PracticePhase = 'config' | 'question' | 'feedback' | 'summary';

export interface PracticeConfig {
  selectedTopics: string[];
  difficulty: 'Easy' | 'Medium' | 'Hard' | 'Mixed';
  questionCount: number;
}

export interface PracticeQuestionResult {
  questionId: string;
  questionNum: number;
  topic: string;
  difficulty: 'Easy' | 'Medium' | 'Hard';
  correct: boolean | 'timeout';
  timeUsed: number;
  hintUsed: boolean;
}

export interface PracticeSessionState {
  phase: PracticePhase;
  config: PracticeConfig;
  currentQuestion: number;
  results: PracticeQuestionResult[];
}

const DEFAULT_CONFIG: PracticeConfig = {
  selectedTopics: [],
  difficulty: 'Mixed',
  questionCount: 10,
};

// Save completed practice session to Supabase and update user profile stats
async function savePracticeSession(session: PracticeSessionState) {
  const supabase = createClient();
  if (!supabase) return;
  const { data: { user } } = await supabase.auth.getUser();
  if (!user) return;

  const results = session.results;
  const correct = results.filter((r) => r.correct === true).length;
  const incorrect = results.filter((r) => r.correct === false).length;
  const timeout = results.filter((r) => r.correct === 'timeout').length;
  const total = results.length;
  if (total === 0) return;

  const accuracy = Math.round((correct / total) * 100 * 100) / 100;
  const avgSpeed = Math.round((results.reduce((s, r) => s + r.timeUsed, 0) / total) * 100) / 100;
  const hintsUsed = results.filter((r) => r.hintUsed).length;

  // Insert practice session record
  await supabase.from('practice_sessions').insert({
    user_id: user.id,
    questions_total: total,
    questions_correct: correct,
    questions_incorrect: incorrect,
    questions_timeout: timeout,
    accuracy,
    avg_speed_seconds: avgSpeed,
    hints_used: hintsUsed,
    topics_practiced: session.config.selectedTopics,
    difficulty: session.config.difficulty,
  });

  // Fetch current profile stats and update
  const { data: profile } = await supabase
    .from('user_profiles')
    .select('total_questions_answered, total_correct, total_incorrect, total_timeout, total_sessions, total_practice_sessions, avg_answer_speed_seconds, daily_streak, longest_streak')
    .eq('id', user.id)
    .single();

  if (profile) {
    const newTotalQ = (profile.total_questions_answered || 0) + total;
    const newTotalCorrect = (profile.total_correct || 0) + correct;
    const newTotalIncorrect = (profile.total_incorrect || 0) + incorrect;
    const newTotalTimeout = (profile.total_timeout || 0) + timeout;
    const newOverallAccuracy = newTotalQ > 0 ? Math.round((newTotalCorrect / newTotalQ) * 100 * 100) / 100 : 0;
    const newAvgSpeed = profile.avg_answer_speed_seconds
      ? Math.round(((Number(profile.avg_answer_speed_seconds) + avgSpeed) / 2) * 100) / 100
      : avgSpeed;

    // Update streak: increment daily_streak (simple increment; a real streak would check last_played_date)
    const newStreak = (profile.daily_streak || 0) + 1;
    const newLongestStreak = Math.max(profile.longest_streak || 0, newStreak);

    await supabase.from('user_profiles').update({
      total_questions_answered: newTotalQ,
      total_correct: newTotalCorrect,
      total_incorrect: newTotalIncorrect,
      total_timeout: newTotalTimeout,
      overall_accuracy: newOverallAccuracy,
      avg_answer_speed_seconds: newAvgSpeed,
      total_sessions: (profile.total_sessions || 0) + 1,
      total_practice_sessions: (profile.total_practice_sessions || 0) + 1,
      daily_streak: newStreak,
      longest_streak: newLongestStreak,
    }).eq('id', user.id);
  }
}

export default function PracticeModeClient() {
  const [session, setSession] = useState<PracticeSessionState>({
    phase: 'config',
    config: DEFAULT_CONFIG,
    currentQuestion: 0,
    results: [],
  });

  const [currentFeedback, setCurrentFeedback] = useState<{
    correct: boolean | 'timeout';
    selectedOption: number | null;
    correctOption: number;
    explanation: string;
    questionText: string;
    options: string[];
    topic: string;
    difficulty: 'Easy' | 'Medium' | 'Hard';
    timeUsed: number;
    hintUsed: boolean;
  } | null>(null);

  const startSession = (config: PracticeConfig) => {
    setSession({
      phase: 'question',
      config,
      currentQuestion: 1,
      results: [],
    });
    setCurrentFeedback(null);
  };

  const submitAnswer = (
    selectedOption: number | null,
    correctOption: number,
    isCorrect: boolean | 'timeout',
    questionText: string,
    options: string[],
    explanation: string,
    topic: string,
    difficulty: 'Easy' | 'Medium' | 'Hard',
    timeUsed: number,
    hintUsed: boolean
  ) => {
    const result: PracticeQuestionResult = {
      questionId: `pq-${session.currentQuestion}`,
      questionNum: session.currentQuestion,
      topic,
      difficulty,
      correct: isCorrect,
      timeUsed,
      hintUsed,
    };

    setCurrentFeedback({
      correct: isCorrect,
      selectedOption,
      correctOption,
      explanation,
      questionText,
      options,
      topic,
      difficulty,
      timeUsed,
      hintUsed,
    });

    setSession((prev) => ({
      ...prev,
      phase: 'feedback',
      results: [...prev.results, result],
    }));
  };

  const nextQuestion = () => {
    if (session.currentQuestion >= session.config.questionCount) {
      setSession((prev) => {
        const finalSession = { ...prev, phase: 'summary' as PracticePhase };
        // Save practice session to DB
        savePracticeSession(finalSession);
        return finalSession;
      });
    } else {
      setSession((prev) => ({
        ...prev,
        phase: 'question',
        currentQuestion: prev.currentQuestion + 1,
      }));
      setCurrentFeedback(null);
    }
  };

  const playAgain = () => {
    setSession({
      phase: 'question',
      config: session.config,
      currentQuestion: 1,
      results: [],
    });
    setCurrentFeedback(null);
  };

  const tryNewQuestions = () => {
    setSession({
      phase: 'config',
      config: DEFAULT_CONFIG,
      currentQuestion: 0,
      results: [],
    });
    setCurrentFeedback(null);
  };

  return (
    <div className="min-h-screen bg-background">
      {/* Practice Header */}
      <div className="sticky top-0 z-10 bg-card/80 backdrop-blur-sm border-b border-border">
        <div className="max-w-screen-xl mx-auto px-4 lg:px-8 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <span className="text-sm font-bold text-foreground">Practice Mode</span>
            {session.phase !== 'config' && (
              <>
                <div className="w-px h-4 bg-border" />
                <span className="text-xs text-muted-foreground font-mono-data">
                  {session.phase === 'summary' ? 'Complete'
                    : `Q${session.currentQuestion} / ${session.config.questionCount}`}
                </span>
              </>
            )}
          </div>
          {session.phase !== 'config' && session.phase !== 'summary' && (
            <div className="flex items-center gap-2">
              {/* Progress bar */}
              <div className="w-32 h-1.5 bg-muted rounded-full overflow-hidden">
                <div
                  className="h-full bg-primary rounded-full transition-all duration-500"
                  style={{
                    width: `${((session.currentQuestion - 1) / session.config.questionCount) * 100}%`,
                  }}
                />
              </div>
              <span className="text-[11px] font-mono-data text-muted-foreground">
                {Math.round(((session.currentQuestion - 1) / session.config.questionCount) * 100)}%
              </span>
            </div>
          )}
        </div>
      </div>

      <div className="max-w-screen-xl mx-auto px-4 lg:px-8 py-6">
        {session.phase === 'config' && (
          <PracticeConfigPhase onStart={startSession} />
        )}
        {(session.phase === 'question' || session.phase === 'feedback') && (
          <PracticeQuestionPhase
            session={session}
            feedback={currentFeedback}
            onSubmit={submitAnswer}
            onNext={nextQuestion}
          />
        )}
        {session.phase === 'summary' && (
          <PracticeSummaryPhase
            session={session}
            onPlayAgain={playAgain}
            onTryNew={tryNewQuestions}
          />
        )}
      </div>
      <Toast />
    </div>
  );
}
