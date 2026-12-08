import React, { useEffect, useState } from 'react';
import {
  Database,
  FlaskConical,
  KeyRound,
  Lock,
  Mail,
  Sparkles,
  UserPlus,
  LogIn,
  AlertCircle,
  CheckCircle2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import type {
  AuthSessionResponse,
  CefrLevel,
  DataBucket,
  DemoAccountPreset,
} from '@triolingo/shared';
import { api, getStoredBucket, setStoredBucket } from '../lib/api';
import { TriolingoLogo } from './TriolingoLogo';

interface AuthScreenProps {
  onAuthenticated: (session: AuthSessionResponse) => void;
}

const AVATAR_COLORS = ['#4F46E5', '#FF6B4A', '#10B981', '#0EA5E9', '#8B5CF6', '#F59E0B'];

export const AuthScreen: React.FC<AuthScreenProps> = ({ onAuthenticated }) => {
  const [bucket, setBucket] = useState<DataBucket>(() => getStoredBucket());
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [demoAccounts, setDemoAccounts] = useState<DemoAccountPreset[]>([]);

  // Login state
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Register extra fields
  const [displayName, setDisplayName] = useState('');
  const [username, setUsername] = useState('');
  const [nativeLanguage, setNativeLanguage] = useState('English');
  const [cefrGoal, setCefrGoal] = useState<CefrLevel>('B1');
  const [activeCourseId, setActiveCourseId] = useState('course-es');
  const [dailyXpGoal, setDailyXpGoal] = useState(50);
  const [avatarColor, setAvatarColor] = useState('#4F46E5');
  const [bio, setBio] = useState('');

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    setStoredBucket(bucket);
    setError(null);
  }, [bucket]);

  useEffect(() => {
    api
      .getDemoAccounts()
      .then(setDemoAccounts)
      .catch(() => setDemoAccounts([]));
  }, []);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const session = await api.login({ email, password, bucket });
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Sign in failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      const session = await api.register({
        email,
        password,
        displayName,
        username,
        nativeLanguage,
        cefrGoal,
        activeCourseId,
        dailyXpGoal,
        bio,
        avatarColor,
        bucket,
      });
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Account creation failed');
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickLogin = async (presetEmail: string, presetPassword: string) => {
    setEmail(presetEmail);
    setPassword(presetPassword);
    setSubmitting(true);
    setError(null);
    try {
      const session = await api.login({
        email: presetEmail,
        password: presetPassword,
        bucket,
      });
      onAuthenticated(session);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Quick sign-in failed');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4 py-10">
      <div className="w-full max-w-5xl grid gap-8 lg:grid-cols-[1.05fr_1.15fr] items-start">
        {/* Left Column: Brand + Independent Bucket Selector */}
        <div className="space-y-6">
          <TriolingoLogo size={44} />

          <div className="space-y-2">
            <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight">
              Two isolated workspaces. One focused fluency engine.
            </h1>
            <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              Sign in or create your profile in either your{' '}
              <strong>Personal Real-Data</strong> workspace or the{' '}
              <strong>Testing & Development</strong> sandbox. Both databases are
              completely independent.
            </p>
          </div>

          {/* Bucket Switcher Cards */}
          <div className="space-y-3">
            <p className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
              Select Data Bucket
            </p>

            <button
              type="button"
              onClick={() => setBucket('live')}
              className={`w-full text-left p-4 rounded-2xl border-2 transition cursor-pointer ${
                bucket === 'live'
                  ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-950/30 shadow-sm'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-emerald-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="p-2 rounded-xl bg-emerald-100 dark:bg-emerald-900/60 text-emerald-700 dark:text-emerald-300">
                    <Database className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      Personal / Real Data Bucket
                    </p>
                    <p className="font-phonetic text-[11px] text-emerald-700 dark:text-emerald-400">
                      prisma/buckets/live.db
                    </p>
                  </div>
                </div>
                {bucket === 'live' && (
                  <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" />
                )}
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                Clean real curriculum for daily learning. Never overwritten by dev resets or tests.
              </p>
            </button>

            <button
              type="button"
              onClick={() => setBucket('dev')}
              className={`w-full text-left p-4 rounded-2xl border-2 transition cursor-pointer ${
                bucket === 'dev'
                  ? 'border-indigo-500 bg-indigo-50/70 dark:bg-indigo-950/30 shadow-sm'
                  : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/60 hover:border-indigo-300'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="p-2 rounded-xl bg-indigo-100 dark:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300">
                    <FlaskConical className="w-4 h-4" />
                  </span>
                  <div>
                    <p className="font-display font-bold text-sm text-slate-900 dark:text-white">
                      Testing & Development Bucket
                    </p>
                    <p className="font-phonetic text-[11px] text-indigo-700 dark:text-indigo-400">
                      prisma/buckets/dev.db
                    </p>
                  </div>
                </div>
                {bucket === 'dev' && (
                  <CheckCircle2 className="w-5 h-5 text-indigo-600 shrink-0" />
                )}
              </div>
              <p className="mt-2 text-xs text-slate-600 dark:text-slate-300">
                Pre-seeded QA accounts with streaks, XP telemetry, and due SM-2 cards for testing.
              </p>
            </button>
          </div>

          {/* Contextual Starter / QA Quick Login */}
          {bucket === 'live' ? (
            <div className="p-4 rounded-2xl bg-slate-100/80 dark:bg-slate-800/80 border border-slate-200 dark:border-slate-700 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-700 dark:text-slate-200 inline-flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-500" />
                  Starter Personal Profile Ready
                </span>
                <button
                  type="button"
                  onClick={() => handleQuickLogin('szymon@triolingo.app', 'triolingo2026')}
                  disabled={submitting}
                  className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold cursor-pointer"
                >
                  Sign in as Szymon
                </button>
              </div>
              <p className="text-[11px] text-slate-500 dark:text-slate-400 font-phonetic">
                szymon@triolingo.app • pass: triolingo2026 (0 XP fresh start) — or Sign Up with your own email!
              </p>
            </div>
          ) : (
            <div className="p-4 rounded-2xl bg-indigo-50/70 dark:bg-indigo-950/40 border border-indigo-200 dark:border-indigo-800/70 space-y-2.5">
              <span className="text-xs font-bold text-indigo-800 dark:text-indigo-300 inline-flex items-center gap-1.5">
                <KeyRound className="w-3.5 h-3.5" />
                QA & Developer Quick Sign-In
              </span>
              <div className="grid gap-2">
                {demoAccounts.map((acc) => {
                  const isAiAccount = acc.email === 'ai.agent@triolingo.test';
                  return (
                  <button
                    key={acc.email}
                    type="button"
                    disabled={submitting}
                    onClick={() => handleQuickLogin(acc.email, acc.password)}
                    className={`w-full text-left p-2.5 rounded-xl border transition flex items-center justify-between gap-2 cursor-pointer ${
                      isAiAccount
                        ? 'bg-violet-50/90 dark:bg-violet-950/40 border-violet-300 dark:border-violet-700 hover:border-violet-500'
                        : 'bg-white dark:bg-slate-800 border-indigo-200/80 dark:border-indigo-800 hover:border-indigo-500'
                    }`}
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-display font-bold text-xs text-slate-900 dark:text-white">
                          {acc.displayName} ({acc.role})
                        </p>
                        {isAiAccount && (
                          <span className="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase tracking-wider bg-violet-600 text-white">
                            AI Only
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {acc.description}
                      </p>
                    </div>
                    <span
                      className={`text-[11px] font-bold shrink-0 ${
                        isAiAccount
                          ? 'text-violet-700 dark:text-violet-300'
                          : 'text-indigo-600 dark:text-indigo-400'
                      }`}
                    >
                      Use →
                    </span>
                  </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Right Column: Login / Register Card */}
        <motion.div
          key={`${bucket}-${mode}`}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          className="tactile-card rounded-3xl p-6 sm:p-8 space-y-6"
        >
          <div className="flex items-center justify-between gap-3">
            <div className="inline-flex p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => {
                  setMode('login');
                  setError(null);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  mode === 'login'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <LogIn className="w-3.5 h-3.5" />
                <span>Sign In</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode('register');
                  setError(null);
                }}
                className={`px-4 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                  mode === 'register'
                    ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>Create Account</span>
              </button>
            </div>

            <span
              className={`px-2.5 py-1 rounded-full text-[11px] font-bold uppercase tracking-wider ${
                bucket === 'live'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                  : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300'
              }`}
            >
              {bucket === 'live' ? 'Real Bucket' : 'Dev Bucket'}
            </span>
          </div>

          {error && (
            <div className="p-3.5 rounded-2xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder={
                      bucket === 'live' ? 'you@example.com' : 'dev@triolingo.test'
                    }
                    className="w-full pl-10 pr-4 py-3 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                  Password
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full pl-10 pr-4 py-3 rounded-2xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full tactile-btn bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white font-display font-bold py-3.5 rounded-2xl text-sm cursor-pointer"
              >
                {submitting
                  ? 'Signing in...'
                  : `Sign In to ${bucket === 'live' ? 'Personal' : 'Testing & Dev'} Bucket`}
              </button>
            </form>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Full / Display Name
                  </label>
                  <input
                    type="text"
                    required
                    minLength={2}
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="Szymon Kowalski"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Username
                  </label>
                  <input
                    type="text"
                    required
                    minLength={3}
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder="szymon_k"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm font-phonetic focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Email
                  </label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@domain.com"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Password (min 6 chars)
                  </label>
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Create password"
                    className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-indigo-500"
                  />
                </div>
              </div>

              <div className="grid sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Starting Course
                  </label>
                  <select
                    value={activeCourseId}
                    onChange={(e) => setActiveCourseId(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value="course-es">🇪🇸 Spanish</option>
                    <option value="course-pl">🇵🇱 Polish</option>
                    <option value="course-sv">🇸🇪 Swedish</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Native Language
                  </label>
                  <input
                    type="text"
                    required
                    value={nativeLanguage}
                    onChange={(e) => setNativeLanguage(e.target.value)}
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    CEFR Goal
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
              </div>

              <div className="grid sm:grid-cols-2 gap-3 items-center">
                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                    Daily XP Goal
                  </label>
                  <select
                    value={dailyXpGoal}
                    onChange={(e) => setDailyXpGoal(Number(e.target.value))}
                    className="w-full px-3 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm"
                  >
                    <option value={30}>30 XP / day (Casual)</option>
                    <option value={50}>50 XP / day (Regular)</option>
                    <option value={100}>100 XP / day (Intense)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1.5">
                    Avatar Color
                  </label>
                  <div className="flex items-center gap-2">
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
                        aria-label={`Select avatar color ${color}`}
                      />
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-600 dark:text-slate-300 mb-1">
                  Learning Bio (Optional)
                </label>
                <input
                  type="text"
                  maxLength={240}
                  value={bio}
                  onChange={(e) => setBio(e.target.value)}
                  placeholder="Preparing for travel and everyday conversations..."
                  className="w-full px-3.5 py-2.5 rounded-xl border-2 border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="w-full tactile-btn bg-[#FF6B4A] hover:bg-[#f25a38] disabled:opacity-50 text-white font-display font-bold py-3.5 rounded-2xl text-sm cursor-pointer"
              >
                {submitting
                  ? 'Creating profile...'
                  : `Create Profile in ${bucket === 'live' ? 'Personal' : 'Testing & Dev'} Bucket`}
              </button>
            </form>
          )}
        </motion.div>
      </div>
    </div>
  );
};
