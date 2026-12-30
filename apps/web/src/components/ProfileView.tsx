import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Database,
  FlaskConical,
  HardDrive,
  LogOut,
  Moon,
  Save,
  Sun,
} from 'lucide-react';
import type {
  CefrLevel,
  CourseDTO,
  DataBucket,
  MediaStorageStatusDTO,
  UserProfileDTO,
  UserStatsDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';

interface ProfileViewProps {
  user: UserProfileDTO;
  stats: UserStatsDTO;
  courses: CourseDTO[];
  darkMode: boolean;
  onToggleTheme: () => void;
  onProfileUpdated: (user: UserProfileDTO, stats: UserStatsDTO) => void;
  onLogout: (nextBucket?: DataBucket) => void;
}

const AVATAR_COLORS = ['#3B4CCA', '#B63D2D', '#176B56', '#8A5C0F', '#2E2E2A', '#5A4A7A'];

export const ProfileView: React.FC<ProfileViewProps> = ({
  user,
  stats,
  courses,
  darkMode,
  onToggleTheme,
  onProfileUpdated,
  onLogout,
}) => {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [username, setUsername] = useState(user.username);
  const [bio, setBio] = useState(user.bio);
  const [nativeLanguage, setNativeLanguage] = useState(user.nativeLanguage);
  const [cefrGoal, setCefrGoal] = useState<CefrLevel>(user.cefrGoal);
  const [activeCourseId, setActiveCourseId] = useState(user.activeCourseId);
  const [dailyXpGoal, setDailyXpGoal] = useState(user.dailyXpGoal);
  const [avatarColor, setAvatarColor] = useState(user.avatarColor);

  const [mediaStatus, setMediaStatus] = useState<MediaStorageStatusDTO | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api
      .getMediaStatus()
      .then((status) => {
        if (active) {
          setMediaStatus(status);
          setMediaError(null);
        }
      })
      .catch((err) => {
        if (active) {
          setMediaError(
            err instanceof Error ? err.message : 'Unable to check audio storage status.'
          );
        }
      });
    return () => {
      active = false;
    };
  }, []);

  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'KR';

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSavedNotice(null);
    setError(null);
    try {
      const res = await api.updateProfile({
        displayName,
        username,
        bio,
        nativeLanguage,
        cefrGoal,
        activeCourseId,
        dailyXpGoal,
        avatarColor,
      });
      onProfileUpdated(res.user, res.stats);
      setSavedNotice('Profile saved.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  };

  const otherBucket: DataBucket = user.bucket === 'live' ? 'dev' : 'live';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-5">
        <div className="space-y-1">
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Learner Profile
          </h1>
          <p className="text-sm text-[var(--text-secondary)]">
            Identity, daily study target, appearance, and audio storage status.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onLogout(otherBucket)}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium text-[var(--text-primary)] hover:border-[var(--border-strong)]"
          >
            {otherBucket === 'dev' ? (
              <FlaskConical className="w-3.5 h-3.5 text-[var(--accent-indigo)]" aria-hidden="true" />
            ) : (
              <Database className="w-3.5 h-3.5 text-[var(--accent-jade)]" aria-hidden="true" />
            )}
            <span>Switch to {otherBucket === 'dev' ? 'Dev' : 'Live'} bucket</span>
          </button>

          <button
            type="button"
            onClick={() => onLogout()}
            className="min-h-[44px] inline-flex items-center gap-1.5 px-3.5 rounded-lg border border-[var(--accent-coral)]/50 bg-[var(--accent-coral-soft)] text-xs font-semibold text-[var(--accent-coral)]"
          >
            <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Sign out</span>
          </button>
        </div>
      </div>

      {/* Identity Overview */}
      <div className="editorial-card p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4 min-w-0">
          <div
            className="w-14 h-14 rounded-xl text-white font-display font-bold text-lg flex items-center justify-center shrink-0"
            style={{ backgroundColor: avatarColor }}
          >
            {initials}
          </div>
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-bold text-[var(--text-primary)] truncate">
                {user.displayName}
              </h2>
              <span
                className={`px-2 py-0.5 rounded border text-[10px] font-mono-num font-semibold uppercase ${
                  user.bucket === 'live'
                    ? 'border-[var(--accent-jade)]/40 bg-[var(--accent-jade-soft)] text-[var(--accent-jade)]'
                    : 'border-[var(--accent-indigo)]/40 bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                }`}
              >
                {user.bucket === 'live' ? 'LIVE' : 'DEV'}
              </span>
            </div>
            <p className="font-mono-num text-xs text-[var(--text-secondary)] mt-0.5 truncate">
              @{user.username} | {user.email}
            </p>
            <p className="text-xs text-[var(--text-secondary)] mt-1">
              Member since {new Date(user.createdAt).toLocaleDateString()} | Role: {user.role}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center shrink-0">
          <div className="editorial-subcard px-3 py-2">
            <p className="text-[11px] text-[var(--text-secondary)]">Level</p>
            <p className="font-mono-num font-bold text-base text-[var(--accent-ochre)]">
              Lv.{stats.accountLevel.level}
            </p>
          </div>
          <div className="editorial-subcard px-3 py-2">
            <p className="text-[11px] text-[var(--text-secondary)]">Total XP</p>
            <p className="font-mono-num font-bold text-base text-[var(--accent-indigo)]">
              {stats.totalXp}
            </p>
          </div>
          <div className="editorial-subcard px-3 py-2">
            <p className="text-[11px] text-[var(--text-secondary)]">Streak</p>
            <p className="font-mono-num font-bold text-base text-[var(--accent-coral)]">
              {stats.streakDays}d
            </p>
          </div>
          <div className="editorial-subcard px-3 py-2">
            <p className="text-[11px] text-[var(--text-secondary)]">Words</p>
            <p className="font-mono-num font-bold text-base text-[var(--accent-jade)]">
              {stats.wordsLearned}
            </p>
          </div>
        </div>
      </div>

      {/* Account Level Bar */}
      <div className="editorial-card p-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-display font-bold text-sm text-[var(--text-primary)]">
              Level {stats.accountLevel.level}: {stats.accountLevel.title}
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Informational milestone only. Lessons and tools are never level-gated.
            </p>
          </div>
          <span className="font-mono-num text-xs font-semibold text-[var(--accent-indigo)]">
            {stats.accountLevel.xpToNextLevel} XP to Level {stats.accountLevel.level + 1}
          </span>
        </div>
        <div className="h-2 rounded-full bg-[var(--bg-subtle)] overflow-hidden">
          <div
            className="h-full rounded-full bg-[var(--accent-indigo-fill)] transition-all"
            style={{ width: `${stats.accountLevel.progressPercent}%` }}
          />
        </div>
      </div>

      {/* Appearance & Media Storage Status */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="editorial-card p-5 flex items-center justify-between gap-4">
          <div>
            <p className="font-display font-bold text-sm text-[var(--text-primary)]">
              Appearance
            </p>
            <p className="text-xs text-[var(--text-secondary)]">
              Editorial paper (light) or matte charcoal (dark).
            </p>
          </div>
          <div className="inline-flex items-center gap-1 p-1 rounded-lg bg-[var(--bg-subtle)] border border-[var(--border-subtle)] shrink-0">
            <button
              type="button"
              aria-pressed={!darkMode}
              onClick={() => {
                if (darkMode) onToggleTheme();
              }}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-md text-xs font-medium transition ${
                !darkMode
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                  : 'text-[var(--text-secondary)] border border-transparent'
              }`}
            >
              <Sun className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Light</span>
            </button>
            <button
              type="button"
              aria-pressed={darkMode}
              onClick={() => {
                if (!darkMode) onToggleTheme();
              }}
              className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 rounded-md text-xs font-medium transition ${
                darkMode
                  ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] border border-[var(--border-subtle)]'
                  : 'text-[var(--text-secondary)] border border-transparent'
              }`}
            >
              <Moon className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Dark</span>
            </button>
          </div>
        </div>

        {/* Media Storage Status Row (FE-08) */}
        <div className="editorial-card p-5 space-y-2">
          <div className="flex items-center justify-between gap-2">
            <p className="font-display font-bold text-sm text-[var(--text-primary)] inline-flex items-center gap-2">
              <HardDrive className="w-4 h-4 text-[var(--accent-indigo)]" aria-hidden="true" />
              <span>Audio Media Storage</span>
            </p>
            {mediaStatus && (
              <span
                className={`px-2 py-0.5 rounded border text-[10px] font-mono-num font-semibold uppercase ${
                  mediaStatus.provider === 'r2'
                    ? 'border-[var(--accent-jade)]/40 bg-[var(--accent-jade-soft)] text-[var(--accent-jade)]'
                    : 'border-[var(--border-strong)] bg-[var(--bg-subtle)] text-[var(--text-primary)]'
                }`}
              >
                {mediaStatus.provider}
              </span>
            )}
          </div>
          {mediaError ? (
            <p className="text-xs text-[var(--accent-coral)]">
              Status unavailable ({mediaError}). Browser ko-KR speech remains active.
            </p>
          ) : mediaStatus ? (
            <div className="text-xs text-[var(--text-secondary)] space-y-1">
              <p>
                Key pattern:{' '}
                <code className="font-mono-num text-[11px] text-[var(--text-primary)]">
                  {mediaStatus.keyPattern}
                </code>
              </p>
              <p>
                Fallback: <span className="font-mono-num text-[11px]">{mediaStatus.fallback}</span>
                {mediaStatus.provider === 'r2' && (
                  <span>
                    {' '}
                    | Bucket: {mediaStatus.bucketConfigured ? 'configured' : 'missing'}
                  </span>
                )}
              </p>
            </div>
          ) : (
            <p className="text-xs text-[var(--text-secondary)]">Checking media storage...</p>
          )}
        </div>
      </div>

      {/* Profile Details Form */}
      <form onSubmit={(e) => void handleSave(e)} className="editorial-card p-6 sm:p-7 space-y-5">
        <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
          Profile details
        </h2>

        {savedNotice && (
          <div
            role="status"
            className="p-3 rounded-lg border border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] text-xs font-medium text-[var(--accent-jade)] flex items-center gap-2"
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{savedNotice}</span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="p-3 rounded-lg border border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-xs font-medium text-[var(--accent-coral)] flex items-center gap-2"
          >
            <AlertCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label htmlFor="profile-display-name" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Display name
            </label>
            <input
              id="profile-display-name"
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="profile-username" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Username
            </label>
            <input
              id="profile-username"
              type="text"
              required
              minLength={3}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm font-mono-num text-[var(--text-primary)]"
            />
          </div>

          <div>
            <label htmlFor="profile-email" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Email (bucket-bound identity)
            </label>
            <input
              id="profile-email"
              type="email"
              disabled
              value={user.email}
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-sm text-[var(--text-secondary)]"
            />
          </div>

          <div>
            <label htmlFor="profile-native-lang" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
              Native language
            </label>
            <input
              id="profile-native-lang"
              type="text"
              required
              value={nativeLanguage}
              onChange={(e) => setNativeLanguage(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
            />
          </div>

          {courses.length > 1 && (
            <div>
              <label htmlFor="profile-course" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Active course
              </label>
              <select
                id="profile-course"
                value={activeCourseId}
                onChange={(e) => setActiveCourseId(e.target.value)}
                className="w-full min-h-[44px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              >
                {courses.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.nativeName})
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="profile-cefr" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Target CEFR
              </label>
              <select
                id="profile-cefr"
                value={cefrGoal}
                onChange={(e) => setCefrGoal(e.target.value as CefrLevel)}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              >
                <option value="A1">A1</option>
                <option value="A2">A2</option>
                <option value="B1">B1</option>
                <option value="B2">B2</option>
              </select>
            </div>
            <div>
              <label htmlFor="profile-goal" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
                Daily XP goal
              </label>
              <select
                id="profile-goal"
                value={dailyXpGoal}
                onChange={(e) => setDailyXpGoal(Number(e.target.value))}
                className="w-full min-h-[44px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
              >
                <option value={20}>20 XP</option>
                <option value={30}>30 XP</option>
                <option value={40}>40 XP</option>
                <option value={50}>50 XP</option>
                <option value={60}>60 XP</option>
                <option value={100}>100 XP</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="profile-bio" className="block text-xs font-medium text-[var(--text-secondary)] mb-1.5">
            Bio and learning notes
          </label>
          <textarea
            id="profile-bio"
            rows={2}
            maxLength={240}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-3.5 py-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm text-[var(--text-primary)]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-[var(--border-subtle)]">
          <div className="flex items-center gap-2">
            <span className="text-xs font-medium text-[var(--text-secondary)] mr-1">
              Avatar color
            </span>
            {AVATAR_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                aria-pressed={avatarColor === color}
                onClick={() => setAvatarColor(color)}
                className={`w-7 h-7 rounded-full border-2 transition ${
                  avatarColor === color
                    ? 'border-[var(--text-primary)] scale-110'
                    : 'border-[var(--border-subtle)]'
                }`}
                style={{ backgroundColor: color }}
                aria-label={`Avatar color ${color}`}
              />
            ))}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="min-h-[44px] px-5 rounded-lg bg-[var(--accent-indigo-fill)] hover:opacity-90 disabled:opacity-50 text-white dark:text-[#121211] font-semibold text-sm inline-flex items-center gap-2"
          >
            <Save className="w-4 h-4" aria-hidden="true" />
            <span>{saving ? 'Saving...' : 'Save profile'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
