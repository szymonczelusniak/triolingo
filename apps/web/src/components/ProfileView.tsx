import React, { useState } from 'react';
import {
  CheckCircle2,
  Database,
  FlaskConical,
  LogOut,
  Moon,
  Save,
  Sun,
  User,
  AlertCircle,
} from 'lucide-react';
import type {
  CefrLevel,
  CourseDTO,
  DataBucket,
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

const AVATAR_COLORS = ['#4F46E5', '#FF6B4A', '#10B981', '#0EA5E9', '#8B5CF6', '#F59E0B'];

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

  const [saving, setSaving] = useState(false);
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const initials = displayName
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('') || 'TR';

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
      setSavedNotice('Profile saved to database.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile');
    } finally {
      setSaving(false);
    }
  };

  const otherBucket: DataBucket = user.bucket === 'live' ? 'dev' : 'live';

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <User className="w-4 h-4" />
            Account & Profile
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
            Learner Profile
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onLogout(otherBucket)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-xs font-bold text-slate-700 dark:text-slate-200 hover:border-indigo-400 cursor-pointer"
          >
            {otherBucket === 'dev' ? (
              <FlaskConical className="w-3.5 h-3.5 text-indigo-500" />
            ) : (
              <Database className="w-3.5 h-3.5 text-emerald-500" />
            )}
            <span>
              Switch to {otherBucket === 'dev' ? 'Testing & Dev' : 'Personal Real'} Bucket
            </span>
          </button>

          <button
            type="button"
            onClick={() => onLogout()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-bold text-rose-700 dark:text-rose-300 hover:bg-rose-100 dark:hover:bg-rose-900/60 cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Sign Out</span>
          </button>
        </div>
      </div>

      {/* Identity Overview Card */}
      <div className="tactile-card rounded-3xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-4">
          <div
            className="w-16 h-16 rounded-2xl text-white font-display font-extrabold text-xl flex items-center justify-center shadow-md shrink-0"
            style={{ backgroundColor: avatarColor }}
          >
            {initials}
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                {user.displayName}
              </h2>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[11px] font-bold uppercase ${
                  user.bucket === 'live'
                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                    : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300'
                }`}
              >
                {user.bucket === 'live' ? 'Live / Personal Bucket' : 'Testing & Dev Bucket'}
              </span>
            </div>
            <p className="font-phonetic text-xs text-slate-500 dark:text-slate-400 mt-0.5">
              @{user.username} • {user.email}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Member since {new Date(user.createdAt).toLocaleDateString()} • Role: {user.role}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-center">
          <div
            className="px-3 py-2 rounded-2xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200/70 dark:border-amber-800/50"
            title="Informational account level based on total XP"
          >
            <p className="text-[11px] text-amber-700 dark:text-amber-300 font-semibold">
              Account Level
            </p>
            <p className="font-display font-extrabold text-base text-amber-600 dark:text-amber-400">
              Lv. {stats.accountLevel.level}
            </p>
          </div>
          <div className="px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-900/60">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Total XP</p>
            <p className="font-display font-extrabold text-base text-indigo-600 dark:text-indigo-400">
              {stats.totalXp}
            </p>
          </div>
          <div className="px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-900/60">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Streak</p>
            <p className="font-display font-extrabold text-base text-[#FF6B4A]">
              {stats.streakDays}d
            </p>
          </div>
          <div className="px-3 py-2 rounded-2xl bg-slate-50 dark:bg-slate-900/60">
            <p className="text-[11px] text-slate-500 dark:text-slate-400">Words</p>
            <p className="font-display font-extrabold text-base text-emerald-600 dark:text-emerald-400">
              {stats.wordsLearned}
            </p>
          </div>
        </div>
      </div>

      {/* Informational Account Level Progress Bar */}
      <div className="tactile-card rounded-2xl p-5 space-y-2.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
              Level {stats.accountLevel.level} — {stats.accountLevel.title}
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Informational XP badge only — does not gate or alter any lessons or features.
            </p>
          </div>
          <span className="font-phonetic text-xs font-bold text-indigo-600 dark:text-indigo-400">
            {stats.accountLevel.xpToNextLevel} XP to Level {stats.accountLevel.level + 1}
          </span>
        </div>
        <div className="h-2.5 rounded-full bg-slate-200 dark:bg-slate-700 overflow-hidden">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 via-[#FF6B4A] to-indigo-600 transition-all duration-500"
            style={{ width: `${stats.accountLevel.progressPercent}%` }}
          />
        </div>
      </div>

      {/* Appearance / Light & Dark Theme Switch */}
      <div className="tactile-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
            Appearance & Theme
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Switch between Light (Alabaster) and Dark (Obsidian) themes. Saved to your profile.
          </p>
        </div>
        <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700">
          <button
            type="button"
            onClick={() => {
              if (darkMode) onToggleTheme();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              !darkMode
                ? 'bg-white text-amber-600 shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-white'
            }`}
          >
            <Sun className="w-3.5 h-3.5" />
            <span>Light</span>
          </button>
          <button
            type="button"
            onClick={() => {
              if (!darkMode) onToggleTheme();
            }}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              darkMode
                ? 'bg-slate-700 text-indigo-300 shadow-sm'
                : 'text-slate-500 hover:text-slate-900'
            }`}
          >
            <Moon className="w-3.5 h-3.5" />
            <span>Dark</span>
          </button>
        </div>
      </div>

      {/* Exact Profile Data Form */}
      <form onSubmit={handleSave} className="tactile-card rounded-3xl p-6 sm:p-8 space-y-5">
        <h3 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
          Exact Profile Details
        </h3>

        {savedNotice && (
          <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedNotice}</span>
          </div>
        )}

        {error && (
          <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-800 dark:text-rose-200 flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              Display Name
            </label>
            <input
              type="text"
              required
              minLength={2}
              value={displayName}
              onChange={(e) => setDisplayName(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              Username
            </label>
            <input
              type="text"
              required
              minLength={3}
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-phonetic focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              Email (Bucket-Bound Identity)
            </label>
            <input
              type="email"
              disabled
              value={user.email}
              className="w-full px-4 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 text-sm text-slate-500 cursor-not-allowed"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              Native Language
            </label>
            <input
              type="text"
              required
              value={nativeLanguage}
              onChange={(e) => setNativeLanguage(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-indigo-500"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
              Active Course
            </label>
            <select
              value={activeCourseId}
              onChange={(e) => setActiveCourseId(e.target.value)}
              className="w-full px-4 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
            >
              {courses.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.flagEmoji} {c.name} ({c.nativeName})
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                Target CEFR Level
              </label>
              <select
                value={cefrGoal}
                onChange={(e) => setCefrGoal(e.target.value as CefrLevel)}
                className="w-full px-3 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value="A1">A1</option>
                <option value="A2">A2</option>
                <option value="B1">B1</option>
                <option value="B2">B2</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                Daily XP Goal
              </label>
              <select
                value={dailyXpGoal}
                onChange={(e) => setDailyXpGoal(Number(e.target.value))}
                className="w-full px-3 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
              >
                <option value={30}>30 XP</option>
                <option value={50}>50 XP</option>
                <option value={100}>100 XP</option>
              </select>
            </div>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
            Bio & Learning Notes
          </label>
          <textarea
            rows={2}
            maxLength={240}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="w-full px-4 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-indigo-500"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-300 mr-1">
              Avatar Color:
            </span>
            {AVATAR_COLORS.map((color) => (
              <button
                key={color}
                type="button"
                onClick={() => setAvatarColor(color)}
                className={`w-7 h-7 rounded-full transition cursor-pointer ${
                  avatarColor === color
                    ? 'ring-2 ring-offset-2 ring-indigo-500 scale-110'
                    : 'opacity-80 hover:opacity-100'
                }`}
                style={{ backgroundColor: color }}
                aria-label={`Avatar color ${color}`}
              />
            ))}
          </div>

          <button
            type="submit"
            disabled={saving}
            className="tactile-btn px-6 py-3 rounded-2xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-display font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
          >
            <Save className="w-4 h-4" />
            <span>{saving ? 'Saving...' : 'Save Profile'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
