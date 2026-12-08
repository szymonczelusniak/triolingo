import type {
  AuthSessionResponse,
  BossScenarioDTO,
  BossTurnResponseDTO,
  CallScenario,
  CallSessionDTO,
  CefrLevel,
  ChingoConfigDTO,
  ChingoTurnResponse,
  CourseDTO,
  CourseExamDTO,
  CourseExamResultDTO,
  DataBucket,
  DemoAccountPreset,
  ErrorChallengeDTO,
  ErrorChallengeResultDTO,
  GameScoreDTO,
  ImportCourseInput,
  KnownWordStatus,
  LessonDetailDTO,
  LibraryCourseDTO,
  SrsReviewMode,
  SrsStateDTO,
  UnitTestDTO,
  UnitTestResultDTO,
  UserProfileDTO,
  UserStatsDTO,
  VocabularyItemDTO,
} from '@triolingo/shared';

const API_BASE = import.meta.env.VITE_API_URL ?? '/api';
const TOKEN_KEY = 'triolingo-auth-token';
const BUCKET_KEY = 'triolingo-data-bucket';

export function getStoredToken(): string | null {
  if (typeof window === 'undefined') return null;
  return localStorage.getItem(TOKEN_KEY);
}

export function getStoredBucket(): DataBucket {
  if (typeof window === 'undefined') return 'live';
  const raw = localStorage.getItem(BUCKET_KEY);
  return raw === 'dev' ? 'dev' : 'live';
}

export function setStoredSession(token: string, bucket: DataBucket) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(BUCKET_KEY, bucket);
}

export function clearStoredSession(keepBucket = true) {
  localStorage.removeItem(TOKEN_KEY);
  if (!keepBucket) localStorage.removeItem(BUCKET_KEY);
}

export function setStoredBucket(bucket: DataBucket) {
  localStorage.setItem(BUCKET_KEY, bucket);
}

async function request<T>(
  path: string,
  init?: RequestInit & { bucketOverride?: DataBucket; skipAuth?: boolean }
): Promise<T> {
  const token = getStoredToken();
  const bucket = init?.bucketOverride ?? getStoredBucket();

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Triolingo-Bucket': bucket,
    ...((init?.headers as Record<string, string>) ?? {}),
  };

  if (token && !init?.skipAuth) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...init,
    headers,
  });

  if (!res.ok) {
    if (res.status === 401 && !init?.skipAuth) {
      clearStoredSession(true);
    }
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error ?? `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export const api = {
  getDemoAccounts: async (): Promise<DemoAccountPreset[]> => {
    const data = await request<{ accounts: DemoAccountPreset[] }>(
      '/auth/demo-accounts',
      { skipAuth: true }
    );
    return data.accounts;
  },

  register: async (payload: {
    email: string;
    password: string;
    displayName: string;
    username: string;
    nativeLanguage: string;
    cefrGoal: CefrLevel;
    activeCourseId: string;
    dailyXpGoal: number;
    bio?: string;
    avatarColor?: string;
    bucket: DataBucket;
  }): Promise<AuthSessionResponse> => {
    const data = await request<AuthSessionResponse>('/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
      bucketOverride: payload.bucket,
      skipAuth: true,
    });
    setStoredSession(data.token, data.bucket);
    return data;
  },

  login: async (payload: {
    email: string;
    password: string;
    bucket: DataBucket;
  }): Promise<AuthSessionResponse> => {
    const data = await request<AuthSessionResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
      bucketOverride: payload.bucket,
      skipAuth: true,
    });
    setStoredSession(data.token, data.bucket);
    return data;
  },

  logout: async () => {
    try {
      await request('/auth/logout', { method: 'POST' });
    } catch {
      // ignore if already expired
    } finally {
      clearStoredSession(true);
    }
  },

  getMe: () =>
    request<{
      bucket: DataBucket;
      user: UserProfileDTO;
      stats: UserStatsDTO;
    }>('/auth/me'),

  updateProfile: (payload: {
    displayName?: string;
    username?: string;
    bio?: string;
    nativeLanguage?: string;
    cefrGoal?: CefrLevel;
    avatarColor?: string;
    preferredTheme?: 'light' | 'dark';
    activeCourseId?: string;
    dailyXpGoal?: number;
  }) =>
    request<{ user: UserProfileDTO; stats: UserStatsDTO }>('/auth/profile', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    }),

  getCourses: async (): Promise<CourseDTO[]> => {
    const data = await request<{ courses: CourseDTO[] }>('/courses');
    return data.courses;
  },

  getLibrary: async (): Promise<LibraryCourseDTO[]> => {
    const data = await request<{ library: LibraryCourseDTO[] }>('/library');
    return data.library;
  },

  importLibraryCourse: async (
    payload: ImportCourseInput
  ): Promise<LibraryCourseDTO> => {
    const data = await request<{ course: LibraryCourseDTO }>('/library/import', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    return data.course;
  },

  getCourseVocabulary: async (courseId: string): Promise<VocabularyItemDTO[]> => {
    const data = await request<{ vocabulary: VocabularyItemDTO[] }>(
      `/courses/${encodeURIComponent(courseId)}/vocabulary`
    );
    return data.vocabulary;
  },

  getLesson: async (lessonId: string): Promise<LessonDetailDTO> => {
    const data = await request<{ lesson: LessonDetailDTO }>(
      `/lessons/${encodeURIComponent(lessonId)}`
    );
    return data.lesson;
  },

  submitLesson: (payload: {
    lessonId: string;
    correctCount: number;
    totalCount: number;
    durationSeconds: number;
    mistakes?: string[];
  }) =>
    request<{
      scorePercent: number;
      earnedXp: number;
      newlyUnlockedVocab: number;
      stats: UserStatsDTO;
    }>('/lessons/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getSrsQueue: (courseId?: string) =>
    request<{
      courseId: string;
      dueCount: number;
      totalCount: number;
      dueItems: VocabularyItemDTO[];
      upcomingItems: VocabularyItemDTO[];
    }>(`/srs/queue${courseId ? `?courseId=${encodeURIComponent(courseId)}` : ''}`),

  submitSrsReview: (payload: {
    vocabularyId: string;
    quality: number;
    mode: SrsReviewMode;
  }) =>
    request<{
      srsState: SrsStateDTO;
      xpEarned: number;
      stats: UserStatsDTO;
    }>('/srs/review', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getStats: async (): Promise<UserStatsDTO> => {
    const data = await request<{ stats: UserStatsDTO }>('/stats');
    return data.stats;
  },

  updateSettings: async (payload: {
    displayName?: string;
    activeCourseId?: string;
    dailyXpGoal?: number;
    buyStreakFreeze?: boolean;
  }): Promise<UserStatsDTO> => {
    const data = await request<{ stats: UserStatsDTO }>('/stats/settings', {
      method: 'PATCH',
      body: JSON.stringify(payload),
    });
    return data.stats;
  },

  startChingoCall: (payload: {
    courseId: string;
    scenario: CallScenario;
    cefrLevel: CefrLevel;
  }) =>
    request<{ session: CallSessionDTO; suggestedReplies: string[]; engine?: string }>(
      '/call/start',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  sendChingoTurn: (payload: {
    sessionId: string;
    transcript: string;
    interruptedPrevious?: boolean;
    interruptedChingoText?: string;
  }) =>
    request<ChingoTurnResponse>('/call/turn', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  endChingoCall: (payload: { sessionId: string; durationSeconds: number }) =>
    request<{
      session: CallSessionDTO;
      xpEarned: number;
      stats: UserStatsDTO;
    }>('/call/end', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getChingoCallHistory: async (): Promise<CallSessionDTO[]> => {
    const data = await request<{ sessions: CallSessionDTO[] }>('/call/history');
    return data.sessions;
  },

  updateChingoConfig: (payload: ChingoConfigDTO) =>
    request<{ chingoConfig: ChingoConfigDTO; user: UserProfileDTO }>(
      '/call/chingo-config',
      {
        method: 'PATCH',
        body: JSON.stringify(payload),
      }
    ),

  getGameScores: () =>
    request<{ highScore: number; recentScores: GameScoreDTO[] }>('/game/scores'),

  submitGameScore: (payload: {
    courseId: string;
    score: number;
    maxCombo: number;
    wordsCleared: number;
  }) =>
    request<{
      gameScore: GameScoreDTO;
      xpEarned: number;
      stats: UserStatsDTO;
    }>('/game/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  markWordKnown: (vocabularyId: string, known: boolean) =>
    request<{
      vocabularyId: string;
      knownStatus: KnownWordStatus;
      stats: UserStatsDTO;
    }>(`/vocabulary/${encodeURIComponent(vocabularyId)}/mark-known`, {
      method: 'POST',
      body: JSON.stringify({ known }),
    }),

  getUnitTest: async (unitId: string): Promise<UnitTestDTO> => {
    const data = await request<{ unitTest: UnitTestDTO }>(
      `/units/${encodeURIComponent(unitId)}/test`
    );
    return data.unitTest;
  },

  submitUnitTest: (
    unitId: string,
    payload: {
      objectiveCorrect: number;
      objectiveTotal: number;
      writingText: string;
      devOverrideScore?: number;
    }
  ) =>
    request<UnitTestResultDTO>(`/units/${encodeURIComponent(unitId)}/test/submit`, {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getCourseExam: async (courseId: string): Promise<CourseExamDTO> => {
    const data = await request<{ exam: CourseExamDTO }>(
      `/courses/${encodeURIComponent(courseId)}/exam`
    );
    return data.exam;
  },

  submitCourseExam: (
    courseId: string,
    payload: {
      readingCorrect: number;
      readingTotal: number;
      errorCorrect: number;
      errorTotal: number;
      clozeCorrect: number;
      clozeTotal: number;
      writingText: string;
      devOverrideScore?: number;
    }
  ) =>
    request<CourseExamResultDTO>(
      `/courses/${encodeURIComponent(courseId)}/exam/submit`,
      {
        method: 'POST',
        body: JSON.stringify(payload),
      }
    ),

  getBosses: async (courseId?: string): Promise<BossScenarioDTO[]> => {
    const data = await request<{ bosses: BossScenarioDTO[] }>(
      `/challenges/bosses${courseId ? `?courseId=${encodeURIComponent(courseId)}` : ''}`
    );
    return data.bosses;
  },

  sendBossTurn: (payload: {
    bossId: string;
    message: string;
    turnNumber: number;
    currentGoalProgress: number;
    currentPatience: number;
    matchedKeywordsSoFar: string[];
    history: Array<{ role: 'user' | 'boss'; text: string }>;
  }) =>
    request<BossTurnResponseDTO>('/challenges/bosses/turn', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getErrorChallenges: async (courseId?: string): Promise<ErrorChallengeDTO[]> => {
    const data = await request<{ challenges: ErrorChallengeDTO[] }>(
      `/challenges/errors${courseId ? `?courseId=${encodeURIComponent(courseId)}` : ''}`
    );
    return data.challenges;
  },

  submitErrorChallenge: (payload: {
    challengeId: string;
    selections: Array<{ spanId: string; proposedFix: string }>;
  }) =>
    request<ErrorChallengeResultDTO>('/challenges/errors/submit', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
};
