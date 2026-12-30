import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Brain,
  Compass,
  FileText,
  Flame,
  Gamepad2,
  Library,
  Moon,
  PenTool,
  PhoneCall,
  Shield,
  ShoppingBag,
  Sun,
  Swords,
  User,
  X,
  Zap,
} from 'lucide-react';
import {
  DEFAULT_EQUIPPED_COSMETICS,
  KOREAN_COURSE_ID,
  SHOP_CATALOG,
  type AccountLevelDTO,
  type AuthSessionResponse,
  type CourseDTO,
  type CourseExamDTO,
  type DataBucket,
  type EquippedCosmeticsDTO,
  type LessonDetailDTO,
  type LessonSummaryDTO,
  type UnitDTO,
  type UnitTestDTO,
  type UserProfileDTO,
  type UserStatsDTO,
} from '@triolingo/shared';
import { api, clearStoredSession, getStoredToken, setStoredBucket } from './lib/api';
import { pathFromRouteKey, useEditionRouter, type AppRouteKey } from './lib/router';
import { TriolingoLogo } from './components/TriolingoLogo';
import { AuthScreen } from './components/AuthScreen';
import { CoursePathView } from './components/CoursePathView';
import { LessonPlayer } from './components/LessonPlayer';
import { SrsReviewHub } from './components/SrsReviewHub';
import { StatsPage } from './components/StatsPage';
import { ProfileView } from './components/ProfileView';
import { KokoaCallStudio } from './components/KokoaCallStudio';
import { HangulLabPage } from './components/HangulLabPage';
import { HangamePage } from './components/HangamePage';
import { ShopPage } from './components/ShopPage';
import { ResourcesPage } from './components/ResourcesPage';
import { LibraryView } from './components/LibraryView';
import { UnitTestRunner } from './components/UnitTestRunner';
import { CourseExamRunner } from './components/CourseExamRunner';
import { ArenaView } from './components/ArenaView';
import { LevelUpModal } from './components/LevelUpModal';

export const App: React.FC = () => {
  const { route, navigate } = useEditionRouter();
  const [darkMode, setDarkMode] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return localStorage.getItem('triolingo-theme') === 'dark';
  });

  const [user, setUser] = useState<UserProfileDTO | null>(null);
  const [courses, setCourses] = useState<CourseDTO[]>([]);
  const [stats, setStats] = useState<UserStatsDTO | null>(null);
  const [activeLesson, setActiveLesson] = useState<LessonDetailDTO | null>(null);
  const [activeUnitTest, setActiveUnitTest] = useState<UnitTestDTO | null>(null);
  const [activeCourseExam, setActiveCourseExam] = useState<CourseExamDTO | null>(null);
  const [weakSpotTargets, setWeakSpotTargets] = useState<string[]>([]);
  const [fullscreenGame, setFullscreenGame] = useState(false);
  const [equippedCosmetics, setEquippedCosmetics] = useState<EquippedCosmeticsDTO>(
    DEFAULT_EQUIPPED_COSMETICS
  );
  const [levelUpBanner, setLevelUpBanner] = useState<{
    levelInfo: AccountLevelDTO;
    previousLevel: number;
  } | null>(null);
  const prevLevelRef = useRef<number | null>(null);
  const [initializing, setInitializing] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const handleExitFullscreenGame = useCallback(() => {
    if (window.confirm('Exit active game session and return to Triolingo navigation?')) {
      setFullscreenGame(false);
      navigate('learn');
    }
  }, [navigate]);

  useEffect(() => {
    if (!fullscreenGame) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        handleExitFullscreenGame();
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [fullscreenGame, handleExitFullscreenGame]);

  const handleStatsUpdated = useCallback((nextStats: UserStatsDTO) => {
    const prevLvl = prevLevelRef.current;
    const nextLvl = nextStats.accountLevel.level;
    if (prevLvl !== null && nextLvl > prevLvl) {
      setLevelUpBanner({
        levelInfo: nextStats.accountLevel,
        previousLevel: prevLvl,
      });
    }
    prevLevelRef.current = nextLvl;
    setStats(nextStats);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('dark', darkMode);
    localStorage.setItem('triolingo-theme', darkMode ? 'dark' : 'light');
  }, [darkMode]);

  const loadAuthenticatedWorkspace = useCallback(async () => {
    setError(null);
    const [me, coursesData] = await Promise.all([api.getMe(), api.getCourses()]);
    setUser(me.user);
    prevLevelRef.current = me.stats.accountLevel.level;
    setStats(me.stats);
    setDarkMode(me.user.preferredTheme === 'dark');
    setCourses(coursesData);
    api
      .getShop()
      .then((s) => setEquippedCosmetics(s.equipped))
      .catch(() => {});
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
    void boot();
  }, [loadAuthenticatedWorkspace]);

  const handleAuthenticated = async (session: AuthSessionResponse) => {
    setUser(session.user);
    prevLevelRef.current = session.stats.accountLevel.level;
    setStats(session.stats);
    setDarkMode(session.user.preferredTheme === 'dark');
    navigate('learn', true);
    setActiveLesson(null);
    setActiveUnitTest(null);
    setActiveCourseExam(null);
    setLevelUpBanner(null);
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
    prevLevelRef.current = null;
    setCourses([]);
    setActiveLesson(null);
    setActiveUnitTest(null);
    setActiveCourseExam(null);
    setLevelUpBanner(null);
    navigate('learn', true);
  };

  const koreanCourses = useMemo(() => {
    const koOnly = courses.filter((c) => c.id === KOREAN_COURSE_ID);
    return koOnly.length > 0 ? koOnly : courses;
  }, [courses]);

  const resolvedActiveCourseId = useMemo(() => {
    const hasKorean = koreanCourses.some((c) => c.id === KOREAN_COURSE_ID);
    if (hasKorean) return KOREAN_COURSE_ID;
    return koreanCourses[0]?.id ?? stats?.activeCourseId ?? KOREAN_COURSE_ID;
  }, [koreanCourses, stats?.activeCourseId]);

  const handleSelectCourse = async (courseId: string) => {
    const updated = await api.updateSettings({ activeCourseId: courseId });
    handleStatsUpdated(updated);
    if (user) {
      setUser({ ...user, activeCourseId: courseId });
    }
  };

  const handleStartLesson = async (lessonSummary: LessonSummaryDTO) => {
    const detail = await api.getLesson(lessonSummary.id);
    setActiveLesson(detail);
  };

  const handleLessonComplete = async (res: { stats: UserStatsDTO }) => {
    handleStatsUpdated(res.stats);
    const updatedCourses = await api.getCourses();
    setCourses(updatedCourses);
  };

  const handleStartUnitTest = async (unit: UnitDTO) => {
    const ut = await api.getUnitTest(unit.id);
    setActiveUnitTest(ut);
  };

  const handleStartCourseExam = async (course: CourseDTO) => {
    const exam = await api.getCourseExam(course.id);
    setActiveCourseExam(exam);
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

  const handleNavClick = (
    e: React.MouseEvent<HTMLAnchorElement>,
    key: AppRouteKey
  ) => {
    if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) {
      return;
    }
    e.preventDefault();
    setActiveLesson(null);
    setActiveUnitTest(null);
    setActiveCourseExam(null);
    navigate(key);
  };

  if (initializing) {
    return (
      <div className="min-h-screen flex items-center justify-center p-6 bg-[var(--bg-canvas)]">
        <div className="editorial-card rounded-2xl p-8 text-center space-y-3">
          <TriolingoLogo size={40} />
          <p className="text-sm text-[var(--text-secondary)]">
            Restoring your Korean study session...
          </p>
        </div>
      </div>
    );
  }

  if (!user || !stats) {
    return (
      <div className="min-h-screen w-full flex flex-col overflow-x-hidden bg-[var(--bg-canvas)]">
        <div className="fixed top-4 right-4 z-50">
          <button
            type="button"
            onClick={handleToggleTheme}
            className="min-h-[44px] inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-medium hover:border-[var(--border-strong)] transition"
            aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
          >
            {darkMode ? (
              <>
                <Sun className="w-4 h-4 text-[var(--accent-ochre)]" aria-hidden="true" />
                <span>Light</span>
              </>
            ) : (
              <>
                <Moon className="w-4 h-4 text-[var(--accent-indigo)]" aria-hidden="true" />
                <span>Dark</span>
              </>
            )}
          </button>
        </div>
        <AuthScreen onAuthenticated={handleAuthenticated} />
      </div>
    );
  }

  const navItems: Array<{
    id: AppRouteKey;
    label: string;
    icon: React.ElementType;
    badge?: number;
  }> = [
    { id: 'learn', label: 'Learn', icon: Compass },
    { id: 'hangul', label: 'Hangul Lab', icon: PenTool },
    { id: 'kokoa', label: 'Kokoa', icon: PhoneCall },
    { id: 'hangame', label: 'Hangame', icon: Gamepad2 },
    { id: 'review', label: 'Anki', icon: Brain, badge: stats.dueSrsCount },
    { id: 'arena', label: 'Arena', icon: Swords },
    { id: 'stats', label: 'Stats', icon: BarChart3 },
    { id: 'resources', label: 'Resources', icon: FileText },
    { id: 'shop', label: 'Shop', icon: ShoppingBag },
    { id: 'library', label: 'Library', icon: Library },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  const isDev = user.role === 'developer';
  const inModalActivity = Boolean(activeLesson || activeUnitTest || activeCourseExam);
  const hideChrome = inModalActivity || fullscreenGame;
  const activeTitleItem = SHOP_CATALOG.find((i) => i.id === equippedCosmetics.title);
  const activeFrameItem = SHOP_CATALOG.find((i) => i.id === equippedCosmetics.frame);

  const userInitials =
    user.displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((p) => p[0]?.toUpperCase() ?? '')
      .join('') || 'KR';

  return (
    <div className="min-h-[100dvh] w-full flex flex-col overflow-x-hidden bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* Minimal floating Exit HUD during distraction-free fullscreen game mode */}
      {fullscreenGame && (
        <div className="sticky top-0 z-50 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2 flex items-center justify-between gap-2">
          <span className="text-xs font-semibold text-[var(--text-secondary)]">
            Focus Game Mode
          </span>
          <button
            type="button"
            onClick={handleExitFullscreenGame}
            className="min-h-[36px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent-coral)]"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
            <span>Exit (Esc)</span>
          </button>
        </div>
      )}

      {/* Top Editorial Header (hidden during active fullscreen game) */}
      {!fullscreenGame && (
      <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]">
        <div className="max-w-6xl w-full mx-auto px-4 sm:px-6">
          <div className="h-14 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 shrink-0">
              <a
                href={pathFromRouteKey('learn')}
                onClick={(e) => handleNavClick(e, 'learn')}
                className="inline-flex items-center gap-2 text-left"
              >
                <TriolingoLogo size={32} />
                <span className="hidden sm:inline font-hangul text-xs font-medium px-2 py-0.5 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                  한국어
                </span>
              </a>
              <span
                className={`hidden sm:inline-flex px-2 py-0.5 rounded text-[10px] font-mono-num font-semibold uppercase tracking-wide border ${
                  user.bucket === 'live'
                    ? 'border-[var(--accent-jade)]/40 bg-[var(--accent-jade-soft)] text-[var(--accent-jade)]'
                    : 'border-[var(--accent-indigo)]/40 bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                }`}
                title={`Active data bucket: ${user.bucket}`}
              >
                {user.bucket === 'live' ? 'LIVE' : 'DEV'}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <div
                className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--accent-ochre)] text-xs font-mono-num font-semibold"
                title={`Account Level ${stats.accountLevel.level}: ${stats.accountLevel.title}`}
              >
                <span>Lv.{stats.accountLevel.level}</span>
              </div>

              <div
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--accent-coral)] text-xs font-mono-num font-semibold"
                title="Daily Streak"
              >
                <Flame className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{stats.streakDays}</span>
              </div>

              <div
                className="hidden sm:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--accent-indigo)] text-xs font-mono-num font-semibold"
                title="Daily XP Progress"
              >
                <Zap className="w-3.5 h-3.5" aria-hidden="true" />
                <span>
                  {stats.dailyXp}/{stats.dailyXpGoal} XP
                </span>
              </div>

              <div
                className="hidden lg:inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--accent-jade)] text-xs font-mono-num font-semibold"
                title="Streak Freezes Available"
              >
                <Shield className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{stats.streakFreezes}</span>
              </div>

              <a
                href={pathFromRouteKey('profile')}
                onClick={(e) => handleNavClick(e, 'profile')}
                className="min-h-[38px] inline-flex items-center gap-2 pl-1.5 pr-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] hover:border-[var(--border-strong)] transition"
                title={`Signed in as ${user.displayName} (${user.bucket})`}
              >
                <span
                  className="w-6 h-6 rounded text-white font-semibold text-[10px] flex items-center justify-center"
                  style={{
                    backgroundColor: user.avatarColor,
                    outline: activeFrameItem ? `2px solid ${activeFrameItem.previewValue}` : undefined,
                    outlineOffset: '1px',
                  }}
                >
                  {userInitials}
                </span>
                <span className="hidden md:inline text-xs font-medium text-[var(--text-primary)]">
                  @{user.username}
                  {activeTitleItem && (
                    <span className="ml-1.5 font-hangul text-[10px] text-[var(--accent-indigo)]">
                      {activeTitleItem.previewValue}
                    </span>
                  )}
                </span>
              </a>

              <button
                type="button"
                onClick={handleToggleTheme}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] text-xs font-medium hover:border-[var(--border-strong)] transition"
                aria-label={darkMode ? 'Switch to light mode' : 'Switch to dark mode'}
                title={darkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
              >
                {darkMode ? (
                  <>
                    <Sun className="w-4 h-4 text-[var(--accent-ochre)]" aria-hidden="true" />
                    <span className="hidden sm:inline">Light</span>
                  </>
                ) : (
                  <>
                    <Moon className="w-4 h-4 text-[var(--accent-indigo)]" aria-hidden="true" />
                    <span className="hidden sm:inline">Dark</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* Desktop Navigation Row */}
          {!inModalActivity && (
            <nav
              aria-label="Primary navigation"
              className="hidden md:flex items-center gap-1 pb-2 overflow-x-auto"
            >
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = route === item.id;
                return (
                  <a
                    key={item.id}
                    href={pathFromRouteKey(item.id)}
                    aria-current={active ? 'page' : undefined}
                    onClick={(e) => handleNavClick(e, item.id)}
                    className={`min-h-[38px] px-3 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 whitespace-nowrap border transition ${
                      active
                        ? 'bg-[var(--accent-indigo-soft)] border-[var(--accent-indigo)] text-[var(--accent-indigo)] font-semibold'
                        : 'bg-transparent border-transparent text-[var(--text-secondary)] hover:text-[var(--text-primary)] hover:bg-[var(--bg-subtle)]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>{item.label}</span>
                    {typeof item.badge === 'number' && item.badge > 0 && (
                      <span className="px-1.5 py-0.5 rounded text-[10px] font-mono-num bg-[var(--accent-coral)] text-white dark:text-[#121211]">
                        {item.badge}
                      </span>
                    )}
                  </a>
                );
              })}
            </nav>
          )}
        </div>
      </header>
      )}

      {/* Main Content */}
      <main className={`flex-1 max-w-6xl w-full mx-auto px-4 sm:px-6 ${fullscreenGame ? 'py-4 pb-6' : 'py-6 sm:py-8 pb-24 md:pb-12'}`}>
        {error ? (
          <div
            role="alert"
            className="editorial-card rounded-2xl p-8 text-center space-y-3 border-[var(--accent-coral)]"
          >
            <p className="font-semibold text-[var(--accent-coral)]">{error}</p>
            <button
              type="button"
              onClick={() => void loadAuthenticatedWorkspace()}
              className="min-h-[44px] px-4 py-2 rounded-lg bg-[var(--accent-indigo)] text-white dark:text-[#121211] text-sm font-semibold"
            >
              Retry
            </button>
          </div>
        ) : activeLesson ? (
          <LessonPlayer
            lesson={activeLesson}
            isDev={isDev}
            onExit={() => setActiveLesson(null)}
            onComplete={handleLessonComplete}
          />
        ) : activeUnitTest ? (
          <UnitTestRunner
            unitTest={activeUnitTest}
            isDev={isDev}
            onExit={() => setActiveUnitTest(null)}
            onCompleted={handleLessonComplete}
          />
        ) : activeCourseExam ? (
          <CourseExamRunner
            exam={activeCourseExam}
            isDev={isDev}
            onExit={() => setActiveCourseExam(null)}
            onCompleted={handleLessonComplete}
          />
        ) : route === 'learn' ? (
          <CoursePathView
            courses={koreanCourses}
            activeCourseId={resolvedActiveCourseId}
            isDev={isDev}
            onSelectCourse={handleSelectCourse}
            onStartLesson={handleStartLesson}
            onStartUnitTest={handleStartUnitTest}
            onStartCourseExam={handleStartCourseExam}
            dueSrsCount={stats.dueSrsCount}
            onOpenReview={() => navigate('review')}
          />
        ) : route === 'hangul' ? (
          <HangulLabPage brushStyle={equippedCosmetics.brush} />
        ) : route === 'kokoa' ? (
          <KokoaCallStudio courses={koreanCourses} onStatsUpdated={handleStatsUpdated} />
        ) : route === 'hangame' ? (
          <HangamePage
            onStatsUpdated={handleStatsUpdated}
            focusTargets={weakSpotTargets}
            onClearFocus={() => setWeakSpotTargets([])}
            onActiveGameChange={setFullscreenGame}
          />
        ) : route === 'shop' ? (
          <ShopPage onCosmeticsChanged={setEquippedCosmetics} />
        ) : route === 'resources' ? (
          <ResourcesPage />
        ) : route === 'stats' ? (
          <StatsPage
            onStatsUpdated={handleStatsUpdated}
            onDrillWeakSpots={(targets) => {
              setWeakSpotTargets(targets);
              navigate('hangame');
            }}
          />
        ) : route === 'arena' ? (
          <ArenaView
            courses={koreanCourses}
            activeCourseId={resolvedActiveCourseId}
            isDev={isDev}
            onStatsUpdated={handleStatsUpdated}
            onActiveGameChange={setFullscreenGame}
          />
        ) : route === 'review' ? (
          <SrsReviewHub
            courses={koreanCourses}
            activeCourseId={resolvedActiveCourseId}
            onStatsUpdated={handleStatsUpdated}
            onOpenHangame={() => navigate('hangame')}
            onOpenLearn={() => navigate('learn')}
          />
        ) : route === 'library' ? (
          <LibraryView
            onCourseImported={async () => {
              const updatedCourses = await api.getCourses();
              setCourses(updatedCourses);
            }}
            onStatsUpdated={handleStatsUpdated}
          />
        ) : (
          <ProfileView
            user={user}
            stats={stats}
            courses={koreanCourses}
            darkMode={darkMode}
            onToggleTheme={handleToggleTheme}
            onProfileUpdated={(updatedUser, updatedStats) => {
              setUser(updatedUser);
              handleStatsUpdated(updatedStats);
            }}
            onLogout={handleLogout}
          />
        )}
      </main>

      <LevelUpModal
        levelInfo={levelUpBanner?.levelInfo ?? null}
        previousLevel={levelUpBanner?.previousLevel ?? null}
        onClose={() => setLevelUpBanner(null)}
      />

      {/* Mobile Bottom Nav */}
      {!hideChrome && (
        <nav
          aria-label="Mobile navigation"
          className="md:hidden fixed bottom-0 inset-x-0 z-40 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex justify-start sm:justify-around overflow-x-auto px-2 py-1.5 gap-1"
        >
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = route === item.id;
            return (
              <a
                key={item.id}
                href={pathFromRouteKey(item.id)}
                aria-current={active ? 'page' : undefined}
                onClick={(e) => handleNavClick(e, item.id)}
                className={`min-h-[44px] min-w-[56px] flex flex-col items-center justify-center gap-0.5 px-2.5 py-1 rounded-lg text-[11px] font-medium shrink-0 whitespace-nowrap transition ${
                  active
                    ? 'text-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] font-semibold'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                <Icon className="w-4 h-4" aria-hidden="true" />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>
      )}
    </div>
  );
};

export default App;
