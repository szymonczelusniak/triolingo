import { randomUUID } from 'node:crypto';
import type { PrismaClient } from '@prisma/client';
import {
  decomposeHangulSyllable,
  HANGAME_GAME_TYPE,
  HANGAME_MODES,
  HANGUL_INITIAL_JAMO,
  HANGUL_MEDIAL_JAMO,
  KOREAN_COURSE_ID,
  type HangameDifficulty,
  type HangameLeaderboardEntryDTO,
  type HangameMode,
  type HangamePromptDTO,
  type HangameScoreDTO,
  type HangameScoresResponseDTO,
  type HangameSessionResponseDTO,
} from '@triolingo/shared';
import { safeJsonParse } from './services.js';

interface HangameMetadata {
  mode?: HangameMode;
  difficulty?: HangameDifficulty;
  accuracyPercent?: number;
  durationSeconds?: number;
  sessionId?: string;
}

interface VocabSeed {
  term: string;
  phonetic: string;
  translation: string;
}

const FALLBACK_KO_VOCAB: VocabSeed[] = [
  { term: '안녕', phonetic: 'annyeong', translation: 'hi / peace' },
  { term: '한글', phonetic: 'hangeul', translation: 'Hangul' },
  { term: '서울', phonetic: 'seoul', translation: 'Seoul' },
  { term: '커피', phonetic: 'keopi', translation: 'coffee' },
  { term: '친구', phonetic: 'chingu', translation: 'friend' },
  { term: '한국', phonetic: 'hanguk', translation: 'Korea' },
  { term: '학생', phonetic: 'haksaeng', translation: 'student' },
  { term: '물', phonetic: 'mul', translation: 'water' },
  { term: '밥', phonetic: 'bap', translation: 'rice / meal' },
  { term: '집', phonetic: 'jip', translation: 'home' },
  { term: '책', phonetic: 'chaek', translation: 'book' },
  { term: '사랑', phonetic: 'sarang', translation: 'love' },
  { term: '라떼', phonetic: 'ratte', translation: 'latte' },
  { term: '편의점', phonetic: 'pyeonuijeom', translation: 'convenience store' },
  { term: '지하철', phonetic: 'jihacheol', translation: 'subway' },
];

interface ParticleItem {
  id: string;
  difficulty: HangameDifficulty;
  prompt: string;
  targetHangul: string;
  romanization: string;
  translation: string;
  options: string[];
  correctAnswer: string;
  hint: string;
}

const PARTICLE_QUIZ_BANK: ParticleItem[] = [
  {
    id: 'pq-1',
    difficulty: 'beginner',
    prompt: '저___ 학생이에요.',
    targetHangul: '저는 학생이에요.',
    romanization: 'Jeoneun haksaengieyo.',
    translation: 'I am a student.',
    options: ['는', '은'],
    correctAnswer: '는',
    hint: '저 ends in a vowel (ㅓ) → 는',
  },
  {
    id: 'pq-2',
    difficulty: 'beginner',
    prompt: '이름___ 민수예요.',
    targetHangul: '이름은 민수예요.',
    romanization: 'Ireumeun Minsuyeyo.',
    translation: 'My name is Minsu.',
    options: ['은', '는'],
    correctAnswer: '은',
    hint: '이름 ends in a consonant (ㅁ) → 은',
  },
  {
    id: 'pq-3',
    difficulty: 'beginner',
    prompt: '커피___ 맛있어요.',
    targetHangul: '커피가 맛있어요.',
    romanization: 'Keopiga masisseoyo.',
    translation: 'The coffee is delicious.',
    options: ['가', '이'],
    correctAnswer: '가',
    hint: '커피 ends in a vowel (ㅣ) → 가',
  },
  {
    id: 'pq-4',
    difficulty: 'beginner',
    prompt: '시간___ 있어요?',
    targetHangul: '시간이 있어요?',
    romanization: 'Sigani isseoyo?',
    translation: 'Do you have time?',
    options: ['이', '가'],
    correctAnswer: '이',
    hint: '시간 ends in a consonant (ㄴ) → 이',
  },
  {
    id: 'pq-5',
    difficulty: 'beginner',
    prompt: '물___ 마셔요.',
    targetHangul: '물을 마셔요.',
    romanization: 'Mureul masyeoyo.',
    translation: 'I drink water.',
    options: ['을', '를'],
    correctAnswer: '을',
    hint: '물 ends in a consonant (ㄹ) → 을',
  },
  {
    id: 'pq-6',
    difficulty: 'beginner',
    prompt: '한국어___ 공부해요.',
    targetHangul: '한국어를 공부해요.',
    romanization: 'Hangugeoreul gongbuhaeyo.',
    translation: 'I study Korean.',
    options: ['를', '을'],
    correctAnswer: '를',
    hint: '한국어 ends in a vowel (ㅓ) → 를',
  },
  {
    id: 'pq-7',
    difficulty: 'intermediate',
    prompt: '카페___ 커피를 마셔요.',
    targetHangul: '카페에서 커피를 마셔요.',
    romanization: 'Kapeeseo keopireul masyeoyo.',
    translation: 'I drink coffee at the café.',
    options: ['에서', '에', '을', '는'],
    correctAnswer: '에서',
    hint: 'Action happens at a place → 에서',
  },
  {
    id: 'pq-8',
    difficulty: 'intermediate',
    prompt: '지하철역___ 가요.',
    targetHangul: '지하철역에 가요.',
    romanization: 'Jihacheolyeoge gayo.',
    translation: 'I am going to the subway station.',
    options: ['에', '에서', '이', '를'],
    correctAnswer: '에',
    hint: 'Destination with 가다 → 에',
  },
  {
    id: 'pq-9',
    difficulty: 'intermediate',
    prompt: '책___ 재미있어요.',
    targetHangul: '책이 재미있어요.',
    romanization: 'Chaegi jaemiisseoyo.',
    translation: 'The book is interesting.',
    options: ['이', '가', '을', '에'],
    correctAnswer: '이',
    hint: '책 ends in consonant (ㄱ) → 이',
  },
  {
    id: 'pq-10',
    difficulty: 'intermediate',
    prompt: '삼각김밥___ 먹어요.',
    targetHangul: '삼각김밥을 먹어요.',
    romanization: 'Samgakgimbabeul meogeoyo.',
    translation: 'I eat triangle kimbap.',
    options: ['을', '를', '은', '가'],
    correctAnswer: '을',
    hint: '삼각김밥 ends in consonant (ㅂ) → 을',
  },
  {
    id: 'pq-11',
    difficulty: 'advanced',
    prompt: '오른쪽___ 가세요.',
    targetHangul: '오른쪽으로 가세요.',
    romanization: 'Oreunjjogeuro gaseyo.',
    translation: 'Please go to the right.',
    options: ['으로', '로', '에서', '은'],
    correctAnswer: '으로',
    hint: 'Consonant other than ㄹ takes 으로',
  },
  {
    id: 'pq-12',
    difficulty: 'advanced',
    prompt: '카드___ 계산할게요.',
    targetHangul: '카드로 계산할게요.',
    romanization: 'Kadeuro gyesanhalgeyo.',
    translation: 'I will pay by card.',
    options: ['로', '으로', '에', '가'],
    correctAnswer: '로',
    hint: 'Vowel ending takes 로',
  },
  {
    id: 'pq-13',
    difficulty: 'advanced',
    prompt: '저___ 한국에 가고 싶어요.',
    targetHangul: '저도 한국에 가고 싶어요.',
    romanization: 'Jeodo hanguge gago sipeoyo.',
    translation: 'I also want to go to Korea.',
    options: ['도', '만', '을', '에'],
    correctAnswer: '도',
    hint: '"Also / too" particle is 도',
  },
  {
    id: 'pq-14',
    difficulty: 'advanced',
    prompt: '커피___ 마셔요, 차는 안 마셔요.',
    targetHangul: '커피만 마셔요, 차는 안 마셔요.',
    romanization: 'Keopiman masyeoyo, chaneun an masyeoyo.',
    translation: 'I only drink coffee, not tea.',
    options: ['만', '도', '은', '에'],
    correctAnswer: '만',
    hint: '"Only" particle is 만',
  },
];

function shuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function getRequiredJamo(text: string): string[] {
  const pieces: string[] = [];
  for (const ch of text.normalize('NFC')) {
    const parts = decomposeHangulSyllable(ch);
    if (!parts) continue;
    pieces.push(parts.initial, parts.medial);
    if (parts.final) pieces.push(parts.final);
  }
  return pieces;
}

function filterVocabByDifficulty(
  vocab: VocabSeed[],
  difficulty: HangameDifficulty
): VocabSeed[] {
  const noSpaces = vocab.filter((v) => !v.term.includes(' ') && getRequiredJamo(v.term).length >= 2);
  if (difficulty === 'beginner') {
    const short = noSpaces.filter((v) => v.term.length <= 2);
    return short.length >= 4 ? short : noSpaces;
  }
  if (difficulty === 'intermediate') {
    const mid = noSpaces.filter((v) => v.term.length >= 2 && v.term.length <= 4);
    return mid.length >= 4 ? mid : noSpaces;
  }
  const long = noSpaces.filter((v) => v.term.length >= 3);
  return long.length >= 4 ? long : noSpaces;
}

export async function generateHangameSession(
  prisma: PrismaClient,
  mode: HangameMode,
  difficulty: HangameDifficulty,
  limit: number
): Promise<HangameSessionResponseDTO> {
  const timeLimitSeconds =
    difficulty === 'advanced' ? 60 : difficulty === 'intermediate' ? 75 : 90;
  const baseXpPerCorrect =
    difficulty === 'advanced' ? 5 : difficulty === 'intermediate' ? 4 : 3;

  const dbVocab = await prisma.vocabularyItem.findMany({
    where: { courseId: KOREAN_COURSE_ID },
    select: { term: true, phonetic: true, translation: true },
  });

  const vocabPool: VocabSeed[] =
    dbVocab.length >= 6
      ? dbVocab
      : [...dbVocab, ...FALLBACK_KO_VOCAB.filter((f) => !dbVocab.some((d) => d.term === f.term))];

  const prompts: HangamePromptDTO[] = [];

  if (mode === 'particle_quiz') {
    const exact = PARTICLE_QUIZ_BANK.filter((p) => p.difficulty === difficulty);
    const others = PARTICLE_QUIZ_BANK.filter((p) => p.difficulty !== difficulty);
    const ordered = [...shuffle(exact), ...shuffle(others)];
    for (let i = 0; i < limit; i++) {
      const item = ordered[i % ordered.length];
      prompts.push({
        id: `${item.id}-${i + 1}`,
        mode,
        difficulty,
        prompt: item.prompt,
        targetHangul: item.targetHangul,
        romanization: item.romanization,
        translation: item.translation,
        options: shuffle(item.options),
        correctAnswer: item.correctAnswer,
        hint: item.hint,
      });
    }
  } else if (mode === 'jamo_rush') {
    const pool = shuffle(filterVocabByDifficulty(vocabPool, difficulty));
    const distractorPool = [...HANGUL_INITIAL_JAMO.slice(0, 14), ...HANGUL_MEDIAL_JAMO.slice(0, 10)];

    for (let i = 0; i < limit; i++) {
      const item = pool[i % pool.length];
      const required = getRequiredJamo(item.term);
      const distractorCount = difficulty === 'advanced' ? 4 : difficulty === 'intermediate' ? 3 : 2;
      const distractors: string[] = [];
      for (const candidate of shuffle(distractorPool)) {
        if (distractors.length >= distractorCount) break;
        if (!required.includes(candidate)) {
          distractors.push(candidate);
        }
      }
      prompts.push({
        id: `jr-${i + 1}`,
        mode,
        difficulty,
        prompt: `Build "${item.translation}" (${item.phonetic})`,
        targetHangul: item.term,
        romanization: item.phonetic,
        translation: item.translation,
        jamoPieces: shuffle([...required, ...distractors]),
        correctAnswer: item.term,
        hint: `${item.term.length} syllable(s) · ${item.phonetic}`,
      });
    }
  } else {
    // hangul_blaster
    const pool = shuffle(filterVocabByDifficulty(vocabPool, difficulty));
    for (let i = 0; i < limit; i++) {
      const item = pool[i % pool.length];
      const wrongChoices = shuffle(
        vocabPool.filter((v) => v.translation !== item.translation)
      )
        .slice(0, 3)
        .map((v) => v.translation);
      while (wrongChoices.length < 3) {
        wrongChoices.push(`choice-${wrongChoices.length + 1}`);
      }
      prompts.push({
        id: `hb-${i + 1}`,
        mode,
        difficulty,
        prompt: item.term,
        targetHangul: item.term,
        romanization: item.phonetic,
        translation: item.translation,
        options: shuffle([item.translation, ...wrongChoices]),
        correctAnswer: item.translation,
        acceptedAnswers: [item.phonetic, item.term],
        hint: item.phonetic,
      });
    }
  }

  return {
    sessionId: randomUUID(),
    courseId: KOREAN_COURSE_ID,
    mode,
    difficulty,
    timeLimitSeconds,
    baseXpPerCorrect,
    prompts,
  };
}

export function calculateHangameXp(input: {
  difficulty: HangameDifficulty;
  itemsCleared: number;
  maxCombo: number;
  accuracyPercent: number;
  score: number;
}): number {
  if (input.itemsCleared === 0 && input.score === 0) return 5;
  const diffMult =
    input.difficulty === 'advanced' ? 1.3 : input.difficulty === 'intermediate' ? 1.15 : 1.0;
  const raw =
    5 +
    input.itemsCleared * 2.5 +
    input.maxCombo * 1.2 +
    (input.accuracyPercent / 100) * 8;
  return Math.max(5, Math.min(60, Math.round(raw * diffMult)));
}

export function mapHangameScoreRow(row: {
  id: string;
  courseId: string;
  score: number;
  maxCombo: number;
  wordsCleared: number;
  xpEarned: number;
  metadataJson: string;
  playedAt: Date;
}): HangameScoreDTO {
  const meta = safeJsonParse<HangameMetadata>(row.metadataJson, {});
  const mode: HangameMode = (HANGAME_MODES as readonly string[]).includes(meta.mode ?? '')
    ? (meta.mode as HangameMode)
    : 'jamo_rush';
  const difficulty: HangameDifficulty =
    meta.difficulty === 'intermediate' || meta.difficulty === 'advanced'
      ? meta.difficulty
      : 'beginner';

  return {
    id: row.id,
    gameType: HANGAME_GAME_TYPE,
    courseId: KOREAN_COURSE_ID,
    mode,
    difficulty,
    score: row.score,
    maxCombo: row.maxCombo,
    itemsCleared: row.wordsCleared,
    accuracyPercent:
      typeof meta.accuracyPercent === 'number' && Number.isFinite(meta.accuracyPercent)
        ? Math.max(0, Math.min(100, Math.round(meta.accuracyPercent)))
        : 0,
    durationSeconds:
      typeof meta.durationSeconds === 'number' && meta.durationSeconds > 0
        ? Math.round(meta.durationSeconds)
        : 60,
    xpEarned: row.xpEarned,
    playedAt: row.playedAt.toISOString(),
  };
}

export async function buildHangameScoresResponse(
  prisma: PrismaClient,
  userId: string
): Promise<HangameScoresResponseDTO> {
  const [userRows, allBucketRows] = await Promise.all([
    prisma.gameScore.findMany({
      where: {
        userId,
        courseId: KOREAN_COURSE_ID,
        gameType: HANGAME_GAME_TYPE,
      },
      orderBy: { playedAt: 'desc' },
    }),
    prisma.gameScore.findMany({
      where: {
        courseId: KOREAN_COURSE_ID,
        gameType: HANGAME_GAME_TYPE,
      },
      include: {
        user: {
          select: {
            id: true,
            displayName: true,
            username: true,
            avatarColor: true,
          },
        },
      },
      orderBy: [{ score: 'desc' }, { playedAt: 'asc' }],
    }),
  ]);

  const modeHighScores: Record<HangameMode, number> = {
    jamo_rush: 0,
    hangul_blaster: 0,
    particle_quiz: 0,
  };
  let highScore = 0;

  const mappedUserRows = userRows.map(mapHangameScoreRow);
  for (const s of mappedUserRows) {
    highScore = Math.max(highScore, s.score);
    modeHighScores[s.mode] = Math.max(modeHighScores[s.mode], s.score);
  }

  // Top 10 unique users by highest single-run Hangame score
  const seenUsers = new Set<string>();
  const leaderboard: HangameLeaderboardEntryDTO[] = [];
  for (const row of allBucketRows) {
    if (seenUsers.has(row.userId)) continue;
    seenUsers.add(row.userId);
    const dto = mapHangameScoreRow(row);
    leaderboard.push({
      rank: leaderboard.length + 1,
      userId: row.user.id,
      displayName: row.user.displayName,
      username: row.user.username,
      avatarColor: row.user.avatarColor,
      score: dto.score,
      mode: dto.mode,
      maxCombo: dto.maxCombo,
      playedAt: dto.playedAt,
    });
    if (leaderboard.length >= 10) break;
  }

  return {
    courseId: KOREAN_COURSE_ID,
    highScore,
    modeHighScores,
    recentScores: mappedUserRows.slice(0, 10),
    leaderboard,
  };
}
