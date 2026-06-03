'use client';
import React, { useState, useMemo, useEffect } from 'react';
import { TrendingUp, Target, Zap, Flame, Trophy, Brain, Clock, BarChart3, Calendar, ChevronUp, ChevronDown, Minus, Star, BookOpen, Activity, ArrowRight, AlertTriangle, Lightbulb, Crosshair } from 'lucide-react';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';
import Badge from '@/components/ui/Badge';
import { createClient } from '@/lib/supabase/client';

// ─── Static Fallback Data ─────────────────────────────────────────────────────

const TOPIC_MASTERY = [
  { topic: 'Algorithms', mastery: 82, questions: 48 },
  { topic: 'Data Structures', mastery: 76, questions: 36 },
  { topic: 'DBMS', mastery: 68, questions: 29 },
  { topic: 'Operating Systems', mastery: 61, questions: 41 },
  { topic: 'Computer Networks', mastery: 55, questions: 22 },
  { topic: 'Theory of Computation', mastery: 48, questions: 18 },
  { topic: 'Compiler Design', mastery: 43, questions: 14 },
  { topic: 'Discrete Mathematics', mastery: 71, questions: 25 },
];

const STATIC_ACTIVITY_COUNTS = [
  3, 1, 2, 0, 4, 2, 1,
  0, 3, 2, 1, 4, 0, 2,
  1, 3, 0, 2, 4, 1, 3,
  2, 0, 1, 3, 2, 4, 1,
  0, 2, 3, 1, 4, 2, 1,
];

function generateActivityData(): { date: string; count: number }[] {
  const data: { date: string; count: number }[] = [];
  const baseDate = new Date('2026-06-02T00:00:00.000Z');
  for (let i = 34; i >= 0; i--) {
    const d = new Date(baseDate);
    d.setUTCDate(baseDate.getUTCDate() - i);
    const dateStr = d.toISOString().split('T')[0];
    data.push({ date: dateStr, count: STATIC_ACTIVITY_COUNTS[34 - i] ?? 0 });
  }
  return data;
}

const ACTIVITY_DATA = generateActivityData();

const RANK_TIERS = [
  { name: 'Bronze', min: 0, max: 499, color: '#CD7F32', badgeClass: 'rank-badge-bronze' },
  { name: 'Silver', min: 500, max: 999, color: '#A8B8C8', badgeClass: 'rank-badge-silver' },
  { name: 'Gold', min: 1000, max: 1499, color: '#F59E0B', badgeClass: 'rank-badge-gold' },
  { name: 'Platinum', min: 1500, max: 1999, color: '#06B6D4', badgeClass: 'rank-badge-platinum' },
  { name: 'Diamond', min: 2000, max: 2499, color: '#818CF8', badgeClass: 'rank-badge-diamond' },
  { name: 'Grandmaster', min: 2500, max: Infinity, color: '#EC4899', badgeClass: 'rank-badge-grandmaster' },
];

function getRankForLP(lp: number) {
  return RANK_TIERS.find((r) => lp >= r.min && lp <= r.max) || RANK_TIERS[0];
}

// ─── Types ────────────────────────────────────────────────────────────────────

interface UserProfile {
  lp: number;
  rank: string;
  overall_accuracy: number;
  avg_answer_speed_seconds: number;
  daily_streak: number;
  longest_streak: number;
  total_sessions: number;
  total_ranked_sessions: number;
  total_practice_sessions: number;
  total_questions_answered: number;
  total_correct: number;
}

interface RankedSession {
  id: string;
  session_date: string;
  questions_total: number;
  questions_correct: number;
  accuracy: number;
  avg_speed_seconds: number;
  lp_change: number;
  lp_before: number;
  lp_after: number;
  rank_before: string;
  rank_after: string;
  topics_played: string[];
}

interface PracticeSession {
  id: string;
  session_date: string;
  questions_total: number;
  questions_correct: number;
  accuracy: number;
  avg_speed_seconds: number;
  topics_practiced: string[];
  difficulty: string;
}

// ─── Custom Tooltip ───────────────────────────────────────────────────────────

function CustomTooltip({ active, payload, label }: { active?: boolean; payload?: { value: number }[]; label?: string }) {
  if (active && payload && payload.length) {
    return (
      <div className="card-elevated px-3 py-2 text-xs">
        <p className="text-muted-foreground mb-0.5">{label}</p>
        <p className="font-mono-data font-bold text-foreground">{payload[0].value}</p>
      </div>
    );
  }
  return null;
}

// ─── Activity Cell ────────────────────────────────────────────────────────────

function ActivityCell({ count }: { count: number }) {
  const bg =
    count === 0 ? 'bg-muted/40' :
    count === 1 ? 'bg-primary/30' :
    count === 2 ? 'bg-primary/55' :
    count === 3 ? 'bg-primary/75' : 'bg-primary';
  return <div className={`w-4 h-4 rounded-sm ${bg} transition-colors`} title={`${count} session${count !== 1 ? 's' : ''}`} />;
}

// ─── Suggested Next Steps ─────────────────────────────────────────────────────

interface SuggestedStep {
  id: string;
  icon: React.ElementType;
  iconColor: string;
  bgColor: string;
  borderColor: string;
  title: string;
  description: string;
  href: string;
  cta: string;
}

function SuggestedNextSteps({ profile, sessions }: { profile: UserProfile | null; sessions: RankedSession[] }) {
  const steps: SuggestedStep[] = useMemo(() => {
    const list: SuggestedStep[] = [];

    // Weak topic suggestion
    const weakTopics = TOPIC_MASTERY.filter((t) => t.mastery < 55);
    if (weakTopics.length > 0) {
      list.push({
        id: 'sug-practice',
        icon: AlertTriangle,
        iconColor: 'text-warning',
        bgColor: 'bg-warning/10',
        borderColor: 'border-warning/20',
        title: `Practice ${weakTopics[0].topic}`,
        description: `Your mastery in ${weakTopics[0].topic} is ${weakTopics[0].mastery}%. A focused practice session will boost your score.`,
        href: '/practice',
        cta: 'Start Practice',
      });
    }

    // LP-based rank push
    if (profile) {
      const rank = getRankForLP(profile.lp);
      const nextRank = RANK_TIERS[RANK_TIERS.indexOf(rank) + 1];
      if (nextRank) {
        const lpNeeded = nextRank.min - profile.lp;
        list.push({
          id: 'sug-ranked',
          icon: Trophy,
          iconColor: 'text-primary',
          bgColor: 'bg-primary/10',
          borderColor: 'border-primary/20',
          title: `Push to ${nextRank.name}`,
          description: `You need ${lpNeeded} more LP to reach ${nextRank.name}. Play a ranked match to close the gap!`,
          href: '/ranked-mode-screen',
          cta: 'Play Ranked',
        });
      }
    }

    // Streak suggestion
    if (profile && profile.daily_streak < 3) {
      list.push({
        id: 'sug-streak',
        icon: Flame,
        iconColor: 'text-accent',
        bgColor: 'bg-accent/10',
        borderColor: 'border-accent/20',
        title: 'Build Your Streak',
        description: `Your current streak is ${profile?.daily_streak ?? 0} days. Play today to keep it going and unlock streak bonuses.`,
        href: '/practice',
        cta: 'Play Now',
      });
    }

    // Analytics review
    list.push({
      id: 'sug-analytics',
      icon: Lightbulb,
      iconColor: 'text-info',
      bgColor: 'bg-info/10',
      borderColor: 'border-info/20',
      title: 'Review Your Weak Topics',
      description: 'Check Topic Mastery above and focus your next session on topics below 60% mastery for maximum GATE score improvement.',
      href: '/analytics',
      cta: 'View Analytics',
    });

    return list.slice(0, 3);
  }, [profile, sessions]);

  return (
    <div className="card-elevated p-5">
      <div className="flex items-center gap-2 mb-4">
        <Crosshair size={15} className="text-primary" />
        <h2 className="text-sm font-semibold text-foreground">Suggested Next Steps</h2>
      </div>
      <div className="flex flex-col gap-3">
        {steps.map((step) => {
          const StepIcon = step.icon;
          return (
            <a
              key={step.id}
              href={step.href}
              className={`flex items-start gap-3 p-3 rounded-xl border ${step.bgColor} ${step.borderColor} hover:opacity-90 transition-opacity group`}
            >
              <div className={`w-8 h-8 rounded-lg bg-white/10 flex items-center justify-center flex-shrink-0 mt-0.5`}>
                <StepIcon size={15} className={step.iconColor} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-foreground">{step.title}</p>
                <p className="text-xs text-muted-foreground leading-relaxed mt-0.5">{step.description}</p>
              </div>
              <div className="flex items-center gap-1 flex-shrink-0 mt-1">
                <span className={`text-xs font-semibold ${step.iconColor}`}>{step.cta}</span>
                <ArrowRight size={12} className={`${step.iconColor} group-hover:translate-x-0.5 transition-transform`} />
              </div>
            </a>
          );
        })}
      </div>
    </div>
  );
}

// ─── Main Component ───────────────────────────────────────────────────────────

export default function AnalyticsScreen() {
  const [sessionFilter, setSessionFilter] = useState<'All' | 'Ranked' | 'Practice'>('All');
  const [mounted, setMounted] = useState(false);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [rankedSessions, setRankedSessions] = useState<RankedSession[]>([]);
  const [practiceSessions, setPracticeSessions] = useState<PracticeSession[]>([]);
  const [loadingProfile, setLoadingProfile] = useState(true);

  useEffect(() => {
    setMounted(true);
    const loadData = async () => {
      const supabase = createClient();
      if (!supabase) { setLoadingProfile(false); return; }
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoadingProfile(false); return; }

      // Load profile
      const { data: profileData } = await supabase
        .from('user_profiles')
        .select('lp, rank, overall_accuracy, avg_answer_speed_seconds, daily_streak, longest_streak, total_sessions, total_ranked_sessions, total_practice_sessions, total_questions_answered, total_correct')
        .eq('id', user.id)
        .single();

      if (profileData) setProfile(profileData);

      // Load ranked sessions (last 20)
      const { data: sessionsData } = await supabase
        .from('ranked_sessions')
        .select('id, session_date, questions_total, questions_correct, accuracy, avg_speed_seconds, lp_change, lp_before, lp_after, rank_before, rank_after, topics_played')
        .eq('user_id', user.id)
        .order('session_date', { ascending: false })
        .limit(20);

      if (sessionsData) setRankedSessions(sessionsData);

      // Load practice sessions (last 20)
      const { data: practiceData } = await supabase
        .from('practice_sessions')
        .select('id, session_date, questions_total, questions_correct, accuracy, avg_speed_seconds, topics_practiced, difficulty')
        .eq('user_id', user.id)
        .order('session_date', { ascending: false })
        .limit(20);

      if (practiceData) setPracticeSessions(practiceData);

      setLoadingProfile(false);
    };
    loadData();
  }, []);

  // Derive stats from real profile or use defaults
  const totalLP = profile?.lp ?? 0;
  const rank = getRankForLP(totalLP);
  const nextRank = RANK_TIERS[RANK_TIERS.indexOf(rank) + 1];
  const lpToNext = nextRank ? nextRank.min - totalLP : 0;
  const rankProgress = nextRank
    ? Math.round(((totalLP - rank.min) / (nextRank.min - rank.min)) * 100)
    : 100;

  const overallAccuracy = profile ? Math.round(Number(profile.overall_accuracy) * 10) / 10 : 0;
  const avgAnswerSpeed = profile ? Math.round(Number(profile.avg_answer_speed_seconds)) : 0;
  const dailyStreak = profile?.daily_streak ?? 0;
  const longestStreak = profile?.longest_streak ?? 0;
  const totalProblemsSolved = profile?.total_questions_answered ?? 0;

  // Build LP trend from ranked sessions (last 7)
  const lpTrendData = useMemo(() => {
    if (rankedSessions.length === 0) {
      return [
        { day: 'Mon', lp: 0 }, { day: 'Tue', lp: 0 }, { day: 'Wed', lp: 0 },
        { day: 'Thu', lp: 0 }, { day: 'Fri', lp: 0 }, { day: 'Sat', lp: 0 },
        { day: 'Sun', lp: totalLP },
      ];
    }
    const last7 = [...rankedSessions].reverse().slice(-7);
    return last7.map((s) => ({
      day: new Date(s.session_date).toLocaleDateString('en-US', { weekday: 'short' }),
      lp: s.lp_after,
    }));
  }, [rankedSessions, totalLP]);

  // Build speed chart from all sessions
  const speedData = useMemo(() => {
    const allSessions = [
      ...rankedSessions.map((s) => ({ avg_speed_seconds: s.avg_speed_seconds, session_date: s.session_date })),
      ...practiceSessions.map((s) => ({ avg_speed_seconds: s.avg_speed_seconds, session_date: s.session_date })),
    ].sort((a, b) => new Date(a.session_date).getTime() - new Date(b.session_date).getTime()).slice(-7);

    if (allSessions.length === 0) {
      return [
        { session: 'S1', avg: 0 }, { session: 'S2', avg: 0 }, { session: 'S3', avg: 0 },
        { session: 'S4', avg: 0 }, { session: 'S5', avg: 0 }, { session: 'S6', avg: 0 },
        { session: 'S7', avg: 0 },
      ];
    }
    return allSessions.map((s, i) => ({
      session: `S${i + 1}`,
      avg: Math.round(Number(s.avg_speed_seconds)),
    }));
  }, [rankedSessions, practiceSessions]);

  // Session history rows — combine ranked + practice sessions
  const sessionHistoryRows = useMemo(() => {
    const ranked = rankedSessions.map((s) => ({
      id: s.id,
      date: s.session_date.slice(0, 10),
      mode: 'Ranked' as const,
      questions: s.questions_total,
      correct: s.questions_correct,
      accuracy: Math.round(Number(s.accuracy)),
      avgSpeed: Math.round(Number(s.avg_speed_seconds)),
      lpChange: s.lp_change,
      rankBefore: s.rank_before,
      rankAfter: s.rank_after,
      topics: s.topics_played,
    }));

    const practice = practiceSessions.map((s) => ({
      id: s.id,
      date: s.session_date.slice(0, 10),
      mode: 'Practice' as const,
      questions: s.questions_total,
      correct: s.questions_correct,
      accuracy: Math.round(Number(s.accuracy)),
      avgSpeed: Math.round(Number(s.avg_speed_seconds)),
      lpChange: 0,
      rankBefore: '',
      rankAfter: '',
      topics: s.topics_practiced || [],
    }));

    const combined = [...ranked, ...practice].sort((a, b) => b.date.localeCompare(a.date));

    // If no real data, show empty state (no fake data)
    return combined;
  }, [rankedSessions, practiceSessions]);

  const filteredSessions = useMemo(() =>
    sessionFilter === 'All' ? sessionHistoryRows : sessionHistoryRows.filter((s) => s.mode === sessionFilter),
    [sessionFilter, sessionHistoryRows]
  );

  // Compute session stats for high-fidelity progress
  const sessionStats = useMemo(() => {
    const ranked = sessionHistoryRows.filter((s) => s.mode === 'Ranked');
    const wins = ranked.filter((s) => s.lpChange > 0).length;
    const losses = ranked.filter((s) => s.lpChange < 0).length;
    const winRate = ranked.length > 0 ? Math.round((wins / ranked.length) * 100) : 0;
    const totalLPGained = ranked.reduce((sum, s) => sum + (s.lpChange > 0 ? s.lpChange : 0), 0);
    const totalLPLost = ranked.reduce((sum, s) => sum + (s.lpChange < 0 ? Math.abs(s.lpChange) : 0), 0);
    const bestAccuracy = ranked.length > 0 ? Math.max(...ranked.map((s) => s.accuracy)) : 0;
    const avgAccuracy = ranked.length > 0 ? Math.round(ranked.reduce((s, r) => s + r.accuracy, 0) / ranked.length) : 0;
    return { wins, losses, winRate, totalLPGained, totalLPLost, bestAccuracy, avgAccuracy, totalRanked: ranked.length };
  }, [sessionHistoryRows]);

  const activityWeeks: { date: string; count: number }[][] = [];
  for (let i = 0; i < ACTIVITY_DATA.length; i += 7) {
    activityWeeks.push(ACTIVITY_DATA.slice(i, i + 7));
  }

  const AI_INSIGHTS = useMemo(() => {
    const insights = [];
    const weakTopics = TOPIC_MASTERY.filter((t) => t.mastery < 55);
    const strongTopics = TOPIC_MASTERY.filter((t) => t.mastery >= 75);

    if (strongTopics.length > 0) {
      insights.push({ id: 'ai-1', type: 'strength', icon: '🔥', text: `Your ${strongTopics[0].topic} mastery is at ${strongTopics[0].mastery}% — keep up the momentum!` });
    }
    if (weakTopics.length > 0) {
      insights.push({ id: 'ai-2', type: 'weakness', icon: '⚠️', text: `${weakTopics[0].topic} needs attention. Focus your next practice session here.` });
    }
    insights.push({ id: 'ai-3', type: 'tip', icon: '💡', text: 'Your fastest answers come in the first 10 minutes of a session. Consider shorter, focused sessions.' });
    if (profile) {
      const nextR = RANK_TIERS[RANK_TIERS.indexOf(getRankForLP(profile.lp)) + 1];
      if (nextR) {
        insights.push({ id: 'ai-4', type: 'goal', icon: '🎯', text: `You're ${nextR.min - profile.lp} LP away from ${nextR.name}. At your current pace, you'll reach it soon!` });
      }
    }
    return insights.slice(0, 4);
  }, [profile]);

  return (
    <div className="min-h-screen bg-background">
      {/* Header */}
      <div className="sticky top-0 z-10 bg-card/80 backdrop-blur-sm border-b border-border">
        <div className="max-w-screen-xl mx-auto px-4 lg:px-8 h-14 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <BarChart3 size={18} className="text-primary" />
            <span className="text-sm font-bold text-foreground">Analytics</span>
          </div>
          <span className="text-xs text-muted-foreground">
            {loadingProfile ? 'Loading…' : 'Live data'}
          </span>
        </div>
      </div>

      <div className="max-w-screen-xl mx-auto px-4 lg:px-8 py-6 space-y-6">

        {/* ── Row 1: 6 Stat Cards ─────────────────────────────────────────── */}
        <div className="grid grid-cols-2 lg:grid-cols-6 gap-4">
          {/* Total LP */}
          <div className="card-elevated p-4 lg:col-span-1">
            <div className="flex items-center justify-between mb-3">
              <div className="w-8 h-8 rounded-lg bg-primary/20 flex items-center justify-center">
                <Star size={15} className="text-primary" />
              </div>
              <span className="text-[10px] font-semibold text-success flex items-center gap-0.5">
                <TrendingUp size={10} /> Live
              </span>
            </div>
            <p className="font-mono-data text-3xl font-extrabold text-foreground">{mounted ? totalLP : '—'}</p>
            <p className="text-xs text-muted-foreground mt-1">Total LP</p>
          </div>

          {/* Current Rank */}
          <div className="card-elevated p-4 lg:col-span-1">
            <div className="flex items-center justify-between mb-3">
              <div className="w-8 h-8 rounded-lg flex items-center justify-center" style={{ background: `${rank.color}22` }}>
                <Trophy size={15} style={{ color: rank.color }} />
              </div>
              {nextRank && (
                <span className="text-[10px] text-muted-foreground">{lpToNext} LP to {nextRank.name}</span>
              )}
            </div>
            <p className="text-2xl font-extrabold" style={{ color: rank.color }}>{mounted ? rank.name : '—'}</p>
            <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
              <div className="h-full rounded-full transition-all duration-700" style={{ width: `${mounted ? rankProgress : 0}%`, background: rank.color }} />
            </div>
            <p className="text-xs text-muted-foreground mt-1">Current Rank</p>
          </div>

          {/* Overall Accuracy */}
          <div className="card-elevated p-4 lg:col-span-1">
            <div className="flex items-center justify-between mb-3">
              <div className="w-8 h-8 rounded-lg bg-success/20 flex items-center justify-center">
                <Target size={15} className="text-success" />
              </div>
              <span className="text-[10px] font-semibold text-success flex items-center gap-0.5">
                <TrendingUp size={10} /> Live
              </span>
            </div>
            <p className="font-mono-data text-3xl font-extrabold text-success">{mounted ? `${overallAccuracy}%` : '—'}</p>
            <p className="text-xs text-muted-foreground mt-1">Accuracy Rate</p>
          </div>

          {/* Total Problems Solved */}
          <div className="card-elevated p-4 lg:col-span-1">
            <div className="flex items-center justify-between mb-3">
              <div className="w-8 h-8 rounded-lg bg-info/20 flex items-center justify-center">
                <BookOpen size={15} className="text-info" />
              </div>
              <span className="text-[10px] font-semibold text-info flex items-center gap-0.5">
                <TrendingUp size={10} /> Live
              </span>
            </div>
            <p className="font-mono-data text-3xl font-extrabold text-info">{mounted ? totalProblemsSolved : '—'}</p>
            <p className="text-xs text-muted-foreground mt-1">Problems Solved</p>
          </div>

          {/* Avg Answer Speed */}
          <div className="card-elevated p-4 lg:col-span-1">
            <div className="flex items-center justify-between mb-3">
              <div className="w-8 h-8 rounded-lg bg-warning/20 flex items-center justify-center">
                <Zap size={15} className="text-warning" />
              </div>
              <span className="text-[10px] font-semibold text-muted-foreground flex items-center gap-0.5">
                avg/Q
              </span>
            </div>
            <p className="font-mono-data text-3xl font-extrabold text-warning">{mounted ? `${avgAnswerSpeed}s` : '—'}</p>
            <p className="text-xs text-muted-foreground mt-1">Avg Answer Speed</p>
          </div>

          {/* Daily Streak */}
          <div className="card-elevated p-4 lg:col-span-1">
            <div className="flex items-center justify-between mb-3">
              <div className="w-8 h-8 rounded-lg bg-accent/20 flex items-center justify-center">
                <Flame size={15} className="text-accent streak-flame" />
              </div>
              <span className="text-[10px] text-muted-foreground">Best: {longestStreak}</span>
            </div>
            <p className="font-mono-data text-3xl font-extrabold text-accent">{mounted ? dailyStreak : '—'}</p>
            <p className="text-xs text-muted-foreground mt-1">Day Streak 🔥</p>
          </div>
        </div>

        {/* ── Row 2: LP Trend + Answer Speed ──────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* LP Trend Chart */}
          <div className="card-elevated p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <TrendingUp size={15} className="text-primary" />
                <h2 className="text-sm font-semibold text-foreground">LP Trend</h2>
              </div>
              <span className="text-xs text-muted-foreground">Last 7 sessions</span>
            </div>
            {mounted && (
              <ResponsiveContainer width="100%" height={180}>
                <AreaChart data={lpTrendData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <defs>
                    <linearGradient id="lpGrad" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#7C3AED" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#7C3AED" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="day" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Area type="monotone" dataKey="lp" stroke="#7C3AED" strokeWidth={2} fill="url(#lpGrad)" dot={{ fill: '#7C3AED', r: 3 }} activeDot={{ r: 5 }} />
                </AreaChart>
              </ResponsiveContainer>
            )}
            {!mounted && <div className="h-[180px] bg-muted/20 rounded-lg animate-pulse" />}
          </div>

          {/* Answer Speed by Session */}
          <div className="card-elevated p-5">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Clock size={15} className="text-info" />
                <h2 className="text-sm font-semibold text-foreground">Answer Speed by Session</h2>
              </div>
              <span className="text-xs text-muted-foreground">Avg seconds/Q</span>
            </div>
            {mounted && (
              <ResponsiveContainer width="100%" height={180}>
                <BarChart data={speedData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="session" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} axisLine={false} tickLine={false} />
                  <Tooltip content={<CustomTooltip />} />
                  <Bar dataKey="avg" fill="#06B6D4" radius={[4, 4, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            )}
            {!mounted && <div className="h-[180px] bg-muted/20 rounded-lg animate-pulse" />}
          </div>
        </div>

        {/* ── Row 3: Topic Mastery + AI Coach ─────────────────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          {/* Topic Mastery */}
          <div className="card-elevated p-5">
            <div className="flex items-center gap-2 mb-4">
              <BookOpen size={15} className="text-primary" />
              <h2 className="text-sm font-semibold text-foreground">Topic Mastery</h2>
            </div>
            <div className="flex flex-col gap-3">
              {TOPIC_MASTERY.map((t) => (
                <div key={`tm-${t.topic}`} className="flex items-center gap-3">
                  <div className="w-36 text-xs text-foreground font-medium truncate flex-shrink-0">{t.topic}</div>
                  <div className="flex-1 h-2 bg-muted rounded-full overflow-hidden">
                    <div
                      className="h-full rounded-full transition-all duration-700"
                      style={{
                        width: `${t.mastery}%`,
                        background: t.mastery >= 75 ? 'var(--success)' : t.mastery >= 55 ? 'var(--warning)' : 'var(--danger)',
                      }}
                    />
                  </div>
                  <span className={`font-mono-data text-xs font-bold w-9 text-right flex-shrink-0 ${
                    t.mastery >= 75 ? 'text-success' : t.mastery >= 55 ? 'text-warning' : 'text-danger'
                  }`}>{t.mastery}%</span>
                  <span className="text-[10px] text-muted-foreground w-10 text-right flex-shrink-0">{t.questions}Q</span>
                </div>
              ))}
            </div>
          </div>

          {/* AI Coach Insights */}
          <div className="card-elevated p-5">
            <div className="flex items-center gap-2 mb-4">
              <Brain size={15} className="text-accent" />
              <h2 className="text-sm font-semibold text-foreground">AI Coach Insights</h2>
            </div>
            <div className="flex flex-col gap-3">
              {AI_INSIGHTS.map((insight) => (
                <div
                  key={insight.id}
                  className={`flex items-start gap-3 p-3 rounded-xl border ${
                    insight.type === 'strength' ? 'bg-success/8 border-success/20' :
                    insight.type === 'weakness' ? 'bg-warning/8 border-warning/20' :
                    insight.type === 'goal' ? 'bg-primary/8 border-primary/20' : 'bg-muted/40 border-border'
                  }`}
                >
                  <span className="text-base flex-shrink-0 mt-0.5">{insight.icon}</span>
                  <p className="text-xs text-foreground leading-relaxed">{insight.text}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* ── Row 4: Session History + Activity Calendar ───────────────────── */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
          {/* Session History Table — Enhanced */}
          <div className="card-elevated p-5 lg:col-span-2">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center gap-2">
                <Activity size={15} className="text-primary" />
                <h2 className="text-sm font-semibold text-foreground">Session History</h2>
                {sessionHistoryRows.length > 0 && (
                  <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-success/20 text-success font-semibold">Live</span>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                {(['All', 'Ranked', 'Practice'] as const).map((f) => (
                  <button
                    key={`sf-${f}`}
                    onClick={() => setSessionFilter(f)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-medium transition-colors ${
                      sessionFilter === f
                        ? 'bg-primary/20 text-primary border border-primary/30' : 'text-muted-foreground hover:text-foreground hover:bg-muted'
                    }`}
                  >
                    {f}
                  </button>
                ))}
              </div>
            </div>

            {/* High-fidelity stats bar */}
            {sessionStats.totalRanked > 0 && (
              <div className="grid grid-cols-4 gap-2 mb-4 p-3 rounded-xl bg-muted/30">
                <div className="text-center">
                  <p className="font-mono-data text-sm font-bold text-success">{sessionStats.wins}W</p>
                  <p className="text-[10px] text-muted-foreground">Wins</p>
                </div>
                <div className="text-center">
                  <p className="font-mono-data text-sm font-bold text-danger">{sessionStats.losses}L</p>
                  <p className="text-[10px] text-muted-foreground">Losses</p>
                </div>
                <div className="text-center">
                  <p className="font-mono-data text-sm font-bold text-primary">{sessionStats.winRate}%</p>
                  <p className="text-[10px] text-muted-foreground">Win Rate</p>
                </div>
                <div className="text-center">
                  <p className="font-mono-data text-sm font-bold text-accent">{sessionStats.bestAccuracy}%</p>
                  <p className="text-[10px] text-muted-foreground">Best Acc.</p>
                </div>
              </div>
            )}

            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-border">
                    {['Date', 'Mode', 'Q', 'Correct', 'Accuracy', 'Speed', 'LP Δ'].map((h) => (
                      <th key={`sh-h-${h}`} className="text-left text-[11px] font-semibold text-muted-foreground pb-2 pr-3 last:pr-0">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {filteredSessions.map((s) => (
                    <tr key={s.id} className="border-b border-border/40 hover:bg-muted/30 transition-colors">
                      <td className="py-2.5 pr-3 text-xs text-muted-foreground font-mono-data">{s.date.slice(5)}</td>
                      <td className="py-2.5 pr-3">
                        <Badge variant={s.mode === 'Ranked' ? 'primary' : 'default'} size="sm">{s.mode}</Badge>
                      </td>
                      <td className="py-2.5 pr-3 font-mono-data text-xs text-foreground">{s.questions}</td>
                      <td className="py-2.5 pr-3 font-mono-data text-xs text-success">{s.correct}</td>
                      <td className="py-2.5 pr-3">
                        <span className={`font-mono-data text-xs font-bold ${
                          s.accuracy >= 80 ? 'text-success' : s.accuracy >= 60 ? 'text-warning' : 'text-danger'
                        }`}>{s.accuracy}%</span>
                      </td>
                      <td className="py-2.5 pr-3 font-mono-data text-xs text-info">{s.avgSpeed}s</td>
                      <td className="py-2.5">
                        {s.lpChange === 0 ? (
                          <span className="text-xs text-muted-foreground flex items-center gap-0.5"><Minus size={10} />—</span>
                        ) : s.lpChange > 0 ? (
                          <span className="text-xs text-success font-mono-data font-bold flex items-center gap-0.5">
                            <ChevronUp size={12} />+{s.lpChange}
                          </span>
                        ) : (
                          <span className="text-xs text-danger font-mono-data font-bold flex items-center gap-0.5">
                            <ChevronDown size={12} />{s.lpChange}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {filteredSessions.length === 0 && (
                    <tr>
                      <td colSpan={7} className="py-8 text-center text-xs text-muted-foreground">
                        No sessions yet. Play a ranked or practice session to see your history here.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>

          {/* Activity Streak Calendar */}
          <div className="card-elevated p-5">
            <div className="flex items-center gap-2 mb-4">
              <Calendar size={15} className="text-accent" />
              <h2 className="text-sm font-semibold text-foreground">Activity Streak</h2>
            </div>
            <div className="flex flex-col gap-1.5">
              {activityWeeks.map((week, wi) => (
                <div key={`week-${wi}`} className="flex gap-1.5">
                  {week.map((day, di) => (
                    <ActivityCell key={`day-${wi}-${di}`} count={day.count} />
                  ))}
                </div>
              ))}
            </div>
            <div className="flex items-center gap-2 mt-4 pt-3 border-t border-border">
              <span className="text-[10px] text-muted-foreground">Less</span>
              {[0, 1, 2, 3, 4].map((c) => (
                <ActivityCell key={`legend-${c}`} count={c} />
              ))}
              <span className="text-[10px] text-muted-foreground">More</span>
            </div>
            <div className="mt-3 flex flex-col gap-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Current streak</span>
                <span className="font-mono-data font-bold text-accent">{mounted ? dailyStreak : '—'} days 🔥</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Problems solved</span>
                <span className="font-mono-data font-bold text-info">{mounted ? totalProblemsSolved : '—'}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Total sessions</span>
                <span className="font-mono-data font-bold text-foreground">{mounted ? (profile?.total_sessions ?? 0) : '—'}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Ranked sessions</span>
                <span className="font-mono-data font-bold text-foreground">{mounted ? (profile?.total_ranked_sessions ?? 0) : '—'}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Practice sessions</span>
                <span className="font-mono-data font-bold text-foreground">{mounted ? (profile?.total_practice_sessions ?? 0) : '—'}</span>
              </div>
              <div className="flex items-center justify-between text-xs">
                <span className="text-muted-foreground">Best streak</span>
                <span className="font-mono-data font-bold text-warning">{mounted ? longestStreak : '—'} days</span>
              </div>
            </div>
          </div>
        </div>

        {/* ── Row 5: Suggested Next Steps ─────────────────────────────────── */}
        <SuggestedNextSteps profile={profile} sessions={rankedSessions} />

      </div>
    </div>
  );
}
