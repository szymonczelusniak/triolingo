import React, { useCallback, useEffect, useState } from 'react';
import {
  BarChart3,
  Brain,
  Compass,
  Flame,
  Gamepad2,
  Library,
  Moon,
  PhoneCall,
  Shield,
  Sun,
  User,
  Zap,
} from 'lucide-react';
import type {
  AuthSessionResponse,
  CourseDTO,
  DataBucket,
  LessonDetailDTO,
  LessonSummaryDTO,
  UserProfileDTO,
  UserStatsDTO,
} from '@triolingo/shared';
import { api, clearStoredSession, getStoredToken, setStoredBucket } from './lib/api';
import { TriolingoLogo } from './components/TriolingoLogo';
import { AuthScreen } from './components/AuthScreen';
import { CoursePathView } from './components/CoursePathView';
import { LessonPlayer } from './components/LessonPlayer';
import { SrsReviewHub } from './components/SrsReviewHub';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { ProfileView } from './components/ProfileView';
import { ChingoCallStudio } from './components/ChingoCallStudio';
import { WriterGame } from './components/WriterGame';
import { LibraryView } from './components/LibraryView';

type AppTab = 'learn' | 'call' | 'writer' | 'review' | 'library' | 'analytics' | 'profile';

export const App: React.FC = () => {
  const [tab, setTab] = useState<AppTab>('learn');
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('triolingo-theme') === 'dark';
  });

  const [user, setUser] = useState<UserProfileDTO | null>(null);
  const [courses, setCourses] = useState<CourseDTO[]>([]);
  const [stats, setStats] = useState<UserStatsDTO | null>(null);
  const [activeLesson, setActiveLesson] = useState<LessonDetailDTO | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('triolingo-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const loadAuthenticatedWorkspace = useCallback(async () => {
    const [me, coursesData] = await Promise.all([api.getMe(), api.getCourses()]);
    setUser(me.user);
    setStats(me.stats);
    setCourses(coursesData);
  }, []);

  useEffect(() => {
    const boot = async () => {
      if (!getStoredToken()) {
        setInitializing(false);
        return;
      }
      try {
        await loadAuthenticatedWorkspace();
      } catch {
        clearStoredSession(true);
        setUser(null);
        setStats(null);
      } finally {
        setInitializing(false);
      }
    };
    boot();
  }, [loadAuthenticatedWorkspace]);

  const handleAuthenticated = async (session: AuthSessionResponse) => {
    setUser(session.user);
    setStats(session.stats);
    setDarkMode(session.user.preferredTheme === 'dark');
    setTab('learn');
    setActiveLesson(null);
    setError(null);
    const coursesData = await api.getCourses();
    setCourses(coursesData);
  };

  const handleLogout = async (nextBucket?: DataBucket) => {
    await api.logout();
    if (nextBucket) {
      setStoredBucket(nextBucket);
    }
    setUser(null);
    setStats(null);
    setCourses([]);
    setActiveLesson(null);
    setTab('learn');
  };

  const handleSelectCourse = async (courseId: string) => {
    const updated = await api.updateSettings({ activeCourseId: courseId });
    setStats(updated);
    if (user) {
      setUser({ ...user, activeCourseId: courseId });
    }
  };

  const handleStartLesson = async (lessonSummary: LessonSummaryDTO) => {
    const detail = await api.getLesson(lessonSummary.id);
    setActiveLesson(detail);
  };

  const handleLessonComplete = async (res: { stats: UserStatsDTO }) => {
    setStats(res.stats);
    const updatedCourses = await api.getCourses();
    setCourses(updatedCourses);
  };

  const handleToggleTheme = async () => {
    const nextDark = !darkMode;
    setDarkMode(nextDark);
    if (user) {
      try {
        const res = await api.updateProfile({
          preferredTheme: nextDark ? 'dark' : 'light',
        });
        setUser(res.user);
      } catch {
        // ignore theme sync errors
      }
    }
  };

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6">
        <div className="tactile-card rounded-3xl p-8 text-center space-y-3">
          <TriolingoLogo size={40} />
          <p className="text-sm text-slate-500">Restoring your session...</p>
        </div>
      </div>
    );
  }

  if (!user || !stats) {
    return (
      <div className="min-h-screen flex flex-col">
        <div className="fixed top-4 right-4 z-50">
          <button
            type="button"
            onClick={handleToggleTheme}
            className="p-2.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 shadow-sm cursor-pointer"
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
          </button>
        </div>
        <AuthScreen onAuthenticated={handleAuthenticated} />
      </div>
    );
  }

  const navItems: Array<{
    id: AppTab;
    label: string;
    icon: React.ElementType;
    badge?: number;
  }> = [
    { id: 'learn', label: 'Learn', icon: Compass },
    { id: 'call', label: 'Call Chingo', icon: PhoneCall },
    { id: 'writer', label: 'Writer', icon: Gamepad2 },
    { id: 'review', label: 'Anki', icon: Brain, badge: stats.dueSrsCount },
    { id: 'library', label: 'Library', icon: Library },
    { id: 'analytics', label: 'Analytics', icon: BarChart3 },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const userInitials =
    user.displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'TR';

  return (
    <div className="min-h-screen flex flex-col">
      {/* Top Navigation */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 dark:border-slate-800 bg-white/85 dark:bg-slate-900/85 backdrop-blur-md">
        <div className="max-w-6xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => {
                setActiveLesson(null);
                setTab('learn');
              }}
              className="text-left cursor-pointer"
            >
              <TriolingoLogo size={36} />
            </button>
            <span
              className={`hidden sm:inline-flex px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                user.bucket === 'live'
                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                  : 'bg-indigo-100 text-indigo-800 dark:bg-indigo-950/70 dark:text-indigo-300'
              }`}
              title={`Active data bucket: ${user.bucket}`}
            >
              {user.bucket === 'live' ? 'LIVE' : 'DEV'}
            </span>
          </div>

          {/* Desktop Navigation Pills */}
          {!activeLesson && (
            <nav className="hidden md:flex items-center gap-1 bg-slate-100 dark:bg-slate-800 p-1 rounded-2xl">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = tab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setTab(item.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-bold inline-flex items-center gap-2 transition cursor-pointer ${
                      active
                        ? 'bg-white dark:bg-slate-700 text-indigo-700 dark:text-indigo-300 shadow-sm'
                        : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span>{item.label}</span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded-full text-[10px] bg-[#FF6B4A] text-white font-phonetic">
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Live Habit Telemetry + User Pill + Theme Toggle */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            <div
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 text-xs font-bold"
              title={`Account Level ${stats.accountLevel.level}: ${stats.accountLevel.title} (Informational only)`}
            >
              <span className="font-phonetic">Lv.{stats.accountLevel.level}</span>
            </div>

            <div
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-orange-50 dark:bg-orange-950/50 text-[#FF6B4A] text-xs font-bold"
              title="Daily Streak"
            >
              <Flame className="w-4 h-4 fill-current" />
              <span>{stats.streakDays}</span>
            </div>

            <div
              className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 text-xs font-bold"
              title="Daily XP Progress"
            >
              <Zap className="w-4 h-4 fill-current" />
              <span className="font-phonetic">
                {stats.dailyXp}/{stats.dailyXpGoal} XP
              </span>
            </div>

            <div
              className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-sky-50 dark:bg-sky-950/50 text-sky-700 dark:text-sky-300 text-xs font-bold"
              title="Streak Freezes Available"
            >
              <Shield className="w-3.5 h-3.5" />
              <span>{stats.streakFreezes}</span>
            </div>

            <button
              type="button"
              onClick={() => {
                setActiveLesson(null);
                setTab('profile');
              }}
              className="inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-400 transition cursor-pointer"
              title={`Signed in as ${user.displayName} (${user.bucket})`}
            >
              <span
                className="w-6 h-6 rounded-lg text-white font-display font-bold text-[10px] flex items-center justify-center"
                style={{ backgroundColor: user.avatarColor }}
              >
                {userInitials}
              </span>
              <span className="hidden xl:inline text-xs font-bold text-slate-700 dark:text-slate-200">
                @{user.username}
              </span>
            </button>

            <button
              type="button"
              onClick={handleToggleTheme}
              className="p-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:border-indigo-400 transition cursor-pointer"
              aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {darkMode ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
            </button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 py-6 sm:py-8 pb-24 md:pb-12">
        {error ? (
          <div className="tactile-card rounded-3xl p-8 text-center space-y-3 border-rose-300">
            <p className="font-display font-bold text-rose-600">{error}</p>
            <button
              type="button"
              onClick={loadAuthenticatedWorkspace}
              className="px-4 py-2 rounded-xl bg-indigo-600 text-white text-sm font-bold cursor-pointer"
            >
              Retry
            </button>
          </div>
        ) : activeLesson ? (
          <LessonPlayer
            lesson={activeLesson}
            onExit={() => setActiveLesson(null)}
            onComplete={handleLessonComplete}
          />
        ) : tab === 'learn' ? (
          <CoursePathView
            courses={courses}
            activeCourseId={stats.activeCourseId}
            onSelectCourse={handleSelectCourse}
            onStartLesson={handleStartLesson}
            dueSrsCount={stats.dueSrsCount}
            onOpenReview={() => setTab('review')}
          />
        ) : tab === 'call' ? (
          <ChingoCallStudio
            courses={courses}
            activeCourseId={stats.activeCourseId}
            chingoConfig={user.chingoConfig}
            onChingoConfigUpdated={(cfg) =>
              setUser((prev) => (prev ? { ...prev, chingoConfig: cfg } : prev))
            }
            onStatsUpdated={setStats}
          />
        ) : tab === 'writer' ? (
          <WriterGame
            courses={courses}
            activeCourseId={stats.activeCourseId}
            onStatsUpdated={setStats}
          />
        ) : tab === 'review' ? (
          <SrsReviewHub
            courses={courses}
            activeCourseId={stats.activeCourseId}
            onStatsUpdated={setStats}
          />
        ) : tab === 'library' ? (
          <LibraryView
            onCourseImported={async () => {
              const updatedCourses = await api.getCourses();
              setCourses(updatedCourses);
            }}
          />
        ) : tab === 'analytics' ? (
          <AnalyticsDashboard
            stats={stats}
            courses={courses}
            onStatsUpdated={setStats}
          />
        ) : (
          <ProfileView
            user={user}
            stats={stats}
            courses={courses}
            onProfileUpdated={(updatedUser, updatedStats) => {
              setUser(updatedUser);
              setStats(updatedStats);
            }}
            onLogout={handleLogout}
          />
        )}
      </main>

      {/* Mobile Bottom Nav */}
      {!activeLesson && (
        <nav className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur-md flex justify-around py-2">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`flex flex-col items-center gap-0.5 px-3 py-1 text-[11px] font-bold cursor-pointer ${
                  active
                    ? 'text-indigo-600 dark:text-indigo-400'
                    : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                <Icon className="w-5 h-5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>
      )}
    </div>
  );
};

export default App;
