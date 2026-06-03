'use client';
import React, { useEffect, useState } from 'react';
import { User, Star, Zap, Flame, Target, BookOpen, Trophy, Edit2, Settings, Mail, LogOut, ChevronRight, X, Check, Shield, Camera } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import Badge from '@/components/ui/Badge';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/contexts/AuthContext';

interface UserProfile {
  display_name: string;
  email: string;
  rank: string;
  lp: number;
  daily_streak: number;
  longest_streak: number;
  overall_accuracy: number;
  total_questions_answered: number;
  total_correct: number;
  total_sessions: number;
  total_ranked_sessions: number;
  total_practice_sessions: number;
  avg_answer_speed_seconds: number;
  auth_method: string;
  avatar_url?: string;
  created_at?: string;
}

const DEFAULT_PROFILE: UserProfile = {
  display_name: 'User',
  email: '',
  rank: 'Silver',
  lp: 0,
  daily_streak: 0,
  longest_streak: 0,
  overall_accuracy: 0,
  total_questions_answered: 0,
  total_correct: 0,
  total_sessions: 0,
  total_ranked_sessions: 0,
  total_practice_sessions: 0,
  avg_answer_speed_seconds: 0,
  auth_method: 'email_otp',
  avatar_url: '',
};

const RANK_ORDER = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond', 'Grandmaster'];
const LP_TO_NEXT: Record<string, number> = {
  Bronze: 1000,
  Silver: 1000,
  Gold: 1000,
  Platinum: 1000,
  Diamond: 1000,
  Grandmaster: 0,
};

function getRankColor(rank: string) {
  switch (rank) {
    case 'Gold': return 'text-rank-gold';
    case 'Silver': return 'text-rank-silver';
    case 'Bronze': return 'text-rank-bronze';
    case 'Grandmaster': return 'text-danger';
    default: return 'text-rank-silver';
  }
}

function getRankBadgeVariant(rank: string): 'silver' | 'warning' | 'danger' | 'success' | 'info' {
  switch (rank) {
    case 'Gold': return 'warning';
    case 'Silver': return 'silver';
    case 'Bronze': return 'warning';
    case 'Grandmaster': return 'danger';
    default: return 'silver';
  }
}

// ── Edit Profile Modal ────────────────────────────────────────────────────────
interface EditProfileModalProps {
  profile: UserProfile;
  onClose: () => void;
  onSave: (displayName: string) => Promise<void>;
}

function EditProfileModal({ profile, onClose, onSave }: EditProfileModalProps) {
  const [displayName, setDisplayName] = useState(profile.display_name);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  const handleSave = async () => {
    if (!displayName.trim()) { setError('Display name cannot be empty.'); return; }
    if (displayName.trim().length < 2) { setError('Display name must be at least 2 characters.'); return; }
    setSaving(true);
    setError('');
    try {
      await onSave(displayName.trim());
      setSuccess(true);
      setTimeout(onClose, 800);
    } catch (e: any) {
      setError(e?.message || 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Edit2 size={16} className="text-primary" />
            <h2 className="text-sm font-bold text-foreground">Edit Profile</h2>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-lg hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors">
            <X size={14} />
          </button>
        </div>

        {/* Body */}
        <div className="px-6 py-5 flex flex-col gap-5">
          {/* Avatar preview */}
          <div className="flex flex-col items-center gap-3">
            <div className="relative">
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary to-info flex items-center justify-center text-3xl font-bold text-white">
                {displayName.charAt(0).toUpperCase() || 'U'}
              </div>
              <div className="absolute -bottom-1 -right-1 w-7 h-7 rounded-full bg-muted border border-border flex items-center justify-center">
                <Camera size={12} className="text-muted-foreground" />
              </div>
            </div>
            <p className="text-xs text-muted-foreground">Avatar uses your display name initial</p>
          </div>

          {/* Display Name */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-foreground">Display Name</label>
            <input
              type="text"
              value={displayName}
              onChange={(e) => { setDisplayName(e.target.value); setError(''); }}
              placeholder="Enter your display name"
              maxLength={32}
              className="input-field text-sm"
            />
            <div className="flex items-center justify-between">
              {error ? <p className="text-xs text-danger">{error}</p> : <span />}
              <span className="text-[11px] text-muted-foreground">{displayName.length}/32</span>
            </div>
          </div>

          {/* Email (read-only) */}
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-semibold text-foreground">Email</label>
            <input
              type="email"
              value={profile.email}
              readOnly
              className="input-field text-sm opacity-60 cursor-not-allowed"
            />
            <p className="text-[11px] text-muted-foreground">Email cannot be changed</p>
          </div>
        </div>

        {/* Footer */}
        <div className="flex items-center gap-3 px-6 py-4 border-t border-border">
          <button onClick={onClose} className="flex-1 px-4 py-2.5 rounded-xl border border-border text-sm font-semibold text-muted-foreground hover:text-foreground hover:bg-muted transition-colors">
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving || success}
            className="flex-1 px-4 py-2.5 rounded-xl bg-primary text-white text-sm font-semibold hover:bg-primary/90 transition-colors disabled:opacity-60 flex items-center justify-center gap-2"
          >
            {success ? <><Check size={14} /> Saved!</> : saving ? 'Saving…' : 'Save Changes'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Profile Settings Modal ────────────────────────────────────────────────────
interface ProfileSettingsModalProps {
  onClose: () => void;
}

function ProfileSettingsModal({ onClose }: ProfileSettingsModalProps) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Settings size={16} className="text-info" />
            <h2 className="text-sm font-bold text-foreground">Profile Settings</h2>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-lg hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors">
            <X size={14} />
          </button>
        </div>

        <div className="px-6 py-6 flex flex-col gap-4">
          <div className="flex flex-col items-center gap-3 text-center py-4">
            <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center">
              <Settings size={20} className="text-muted-foreground" />
            </div>
            <p className="text-sm font-semibold text-foreground">No additional settings available</p>
            <p className="text-xs text-muted-foreground max-w-xs">
              Profile settings are managed automatically. Use &quot;Edit Profile&quot; to update your display name.
            </p>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-border">
          <button onClick={onClose} className="w-full px-4 py-2.5 rounded-xl bg-muted text-sm font-semibold text-foreground hover:bg-muted/80 transition-colors">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Account Details Modal ─────────────────────────────────────────────────────
interface AccountDetailsModalProps {
  profile: UserProfile;
  onClose: () => void;
}

function AccountDetailsModal({ profile, onClose }: AccountDetailsModalProps) {
  const joinedDate = profile.created_at
    ? new Date(profile.created_at).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' })
    : 'N/A';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm px-4">
      <div className="bg-card border border-border rounded-2xl w-full max-w-md shadow-2xl">
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <Shield size={16} className="text-muted-foreground" />
            <h2 className="text-sm font-bold text-foreground">Account Details</h2>
          </div>
          <button onClick={onClose} className="w-7 h-7 rounded-lg hover:bg-muted flex items-center justify-center text-muted-foreground hover:text-foreground transition-colors">
            <X size={14} />
          </button>
        </div>

        <div className="px-6 py-5 flex flex-col gap-3">
          {[
            { label: 'Email Address', value: profile.email || 'Not set' },
            { label: 'Sign-in Method', value: profile.auth_method === 'google' ? 'Google OAuth' : 'Email OTP' },
            { label: 'Account Type', value: 'Authenticated User' },
            { label: 'Member Since', value: joinedDate },
            { label: 'Current Rank', value: profile.rank },
            { label: 'Total LP', value: `${profile.lp} LP` },
          ].map((item) => (
            <div key={item.label} className="flex items-center justify-between py-2.5 border-b border-border/50 last:border-0">
              <span className="text-xs text-muted-foreground">{item.label}</span>
              <span className="text-sm font-semibold text-foreground">{item.value}</span>
            </div>
          ))}

          <div className="mt-2 p-3 rounded-xl bg-info/10 border border-info/20">
            <p className="text-xs text-info font-medium">
              🔐 Signed in via {profile.auth_method === 'google' ? 'Google OAuth' : 'Email OTP'}. Your account is secure.
            </p>
          </div>
        </div>

        <div className="px-6 py-4 border-t border-border">
          <button onClick={onClose} className="w-full px-4 py-2.5 rounded-xl bg-muted text-sm font-semibold text-foreground hover:bg-muted/80 transition-colors">
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Main Profile Page ─────────────────────────────────────────────────────────
export default function ProfilePage() {
  const router = useRouter();
  const { signOut, signOutGuest, isGuest, guestSession } = useAuth();
  const [profile, setProfile] = useState<UserProfile>(DEFAULT_PROFILE);
  const [mounted, setMounted] = useState(false);
  const [loading, setLoading] = useState(true);
  const [activeModal, setActiveModal] = useState<'edit' | 'settings' | 'account' | null>(null);

  const loadProfile = async () => {
    // If guest, show guest name directly
    if (isGuest && guestSession) {
      setProfile({
        ...DEFAULT_PROFILE,
        display_name: guestSession.name,
        auth_method: 'guest',
      });
      setLoading(false);
      return;
    }

    const supabase = createClient();
    if (!supabase) { setLoading(false); return; }
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setLoading(false); return; }
    const { data } = await supabase
      .from('user_profiles')
      .select('*')
      .eq('id', user.id)
      .single();
    if (data) {
      setProfile({
        ...DEFAULT_PROFILE,
        ...data,
        email: data.email || user.email || '',
        display_name: data.display_name || user.email?.split('@')[0] || 'User',
      });
    }
    setLoading(false);
  };

  useEffect(() => {
    setMounted(true);
    loadProfile();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isGuest, guestSession]);

  const handleSaveDisplayName = async (newName: string) => {
    const supabase = createClient();
    if (!supabase) throw new Error('Supabase not available');
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) throw new Error('Not authenticated');
    const { error } = await supabase
      .from('user_profiles')
      .update({ display_name: newName })
      .eq('id', user.id);
    if (error) throw new Error(error.message);
    setProfile((prev) => ({ ...prev, display_name: newName }));
  };

  const handleSignOut = async () => {
    try {
      if (isGuest) {
        signOutGuest();
      } else {
        await signOut();
      }
    } catch {
      // fallback cleanup
      localStorage.removeItem('gm_guest_session');
    }
    router.push('/sign-up-login-screen');
  };

  const rankIdx = RANK_ORDER.indexOf(profile.rank);
  const nextRank = rankIdx >= 0 && rankIdx < RANK_ORDER.length - 1 ? RANK_ORDER[rankIdx + 1] : null;
  const lpToNext = LP_TO_NEXT[profile.rank] || 1000;
  const lpProgress = Math.min((profile.lp / lpToNext) * 100, 100);
  const rankColor = getRankColor(profile.rank);
  const rankBadgeVariant = getRankBadgeVariant(profile.rank);

  const stats = [
    { id: 'st-rank', label: 'Current Rank', value: mounted ? profile.rank : '—', color: rankColor, icon: Trophy },
    { id: 'st-lp', label: 'League Points', value: mounted ? `${profile.lp} LP` : '—', color: 'text-accent', icon: Zap },
    { id: 'st-streak', label: 'Daily Streak', value: mounted ? `${profile.daily_streak} days` : '—', color: 'text-warning', icon: Flame },
    { id: 'st-accuracy', label: 'Overall Accuracy', value: mounted ? `${Number(profile.overall_accuracy).toFixed(1)}%` : '—', color: 'text-success', icon: Target },
    { id: 'st-questions', label: 'Questions Answered', value: mounted ? `${profile.total_questions_answered}` : '—', color: 'text-foreground', icon: BookOpen },
    { id: 'st-sessions', label: 'Total Sessions', value: mounted ? `${profile.total_sessions}` : '—', color: 'text-info', icon: Star },
  ];

  const accountOptions = [
    {
      id: 'opt-edit',
      icon: Edit2,
      label: 'Edit Profile',
      description: 'Update your display name and avatar',
      color: 'text-primary',
      modal: 'edit' as const,
    },
    {
      id: 'opt-account',
      icon: Mail,
      label: 'Account Details',
      description: `Signed in via ${profile.auth_method === 'google' ? 'Google' : 'Email OTP'}`,
      color: 'text-muted-foreground',
      modal: 'account' as const,
    },
  ];

  return (
    <div className="w-full px-4 py-4 lg:p-6 lg:max-w-screen-2xl lg:mx-auto">
      {/* Modals */}
      {activeModal === 'edit' && (
        <EditProfileModal
          profile={profile}
          onClose={() => setActiveModal(null)}
          onSave={handleSaveDisplayName}
        />
      )}
      {activeModal === 'settings' && (
        <ProfileSettingsModal onClose={() => setActiveModal(null)} />
      )}
      {activeModal === 'account' && (
        <AccountDetailsModal profile={profile} onClose={() => setActiveModal(null)} />
      )}

      {/* Profile Hero */}
      <div className="card-elevated p-6 mb-6 relative overflow-hidden">
        <div className="absolute top-0 right-0 w-64 h-full opacity-5 pointer-events-none">
          <div className="absolute top-4 right-8 w-32 h-32 rounded-full bg-primary blur-3xl" />
        </div>
        <div className="relative flex items-start gap-5">
          {/* Avatar */}
          <div className="relative flex-shrink-0">
            <div className="w-16 h-16 rounded-full bg-gradient-to-br from-primary to-info flex items-center justify-center text-2xl font-bold text-white">
              {mounted ? profile.display_name.charAt(0).toUpperCase() : 'U'}
            </div>
            <div className="absolute -bottom-1 -right-1 w-6 h-6 rounded-full rank-badge-silver flex items-center justify-center">
              <Star size={10} />
            </div>
          </div>

          {/* Info */}
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap mb-1">
              <h1 className="text-xl font-bold text-foreground">
                {mounted ? profile.display_name : '—'}
              </h1>
              <Badge variant={rankBadgeVariant} size="sm">
                {mounted ? profile.rank : 'Silver'}
              </Badge>
            </div>
            <p className="text-sm text-muted-foreground mb-3">
              {mounted ? profile.email : '—'}
            </p>

            {/* Rank Progress */}
            {nextRank && (
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs text-muted-foreground">
                    Progress to <span className={`font-semibold ${getRankColor(nextRank)}`}>{nextRank}</span>
                  </span>
                  <span className="text-xs font-mono-data text-accent">
                    {mounted ? profile.lp : 0} / {lpToNext} LP
                  </span>
                </div>
                <div className="w-full h-2 progress-bar-bg">
                  <div
                    className="progress-bar-fill transition-all duration-700"
                    style={{ width: `${mounted ? lpProgress : 0}%`, height: '8px' }}
                  />
                </div>
                <p className="text-[11px] text-muted-foreground mt-1">
                  {mounted ? Math.max(0, lpToNext - profile.lp) : lpToNext} LP to {nextRank}
                </p>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-3 gap-3 mb-6">
        {stats.map((stat) => {
          const StatIcon = stat.icon;
          return (
            <div key={stat.id} className="card-elevated p-4">
              <div className="flex items-center justify-between mb-2">
                <p className="text-xs text-muted-foreground">{stat.label}</p>
                <StatIcon size={14} className={stat.color} />
              </div>
              <p className={`text-xl font-bold font-mono-data ${stat.color}`}>{stat.value}</p>
            </div>
          );
        })}
      </div>

      {/* Account Options */}
      <div className="card-elevated p-5 mb-6">
        <h2 className="text-sm font-semibold text-foreground mb-4">Account & Settings</h2>
        <div className="flex flex-col gap-1">
          {accountOptions.map((opt) => {
            const OptIcon = opt.icon;
            return (
              <button
                key={opt.id}
                onClick={() => setActiveModal(opt.modal)}
                className="flex items-center gap-4 p-3 rounded-xl hover:bg-muted/60 transition-colors text-left w-full group"
              >
                <div className={`w-9 h-9 rounded-lg bg-muted flex items-center justify-center ${opt.color}`}>
                  <OptIcon size={16} />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-sm font-semibold text-foreground">{opt.label}</p>
                  <p className="text-xs text-muted-foreground">{opt.description}</p>
                </div>
                <ChevronRight size={16} className="text-muted-foreground group-hover:text-foreground transition-colors" />
              </button>
            );
          })}
        </div>
      </div>

      {/* Sign Out */}
      <button
        onClick={handleSignOut}
        className="flex items-center gap-3 px-4 py-3 rounded-xl border border-danger/30 bg-danger/5 text-danger hover:bg-danger/10 transition-colors w-full"
      >
        <LogOut size={16} />
        <span className="text-sm font-semibold">Sign Out</span>
      </button>
    </div>
  );
}
