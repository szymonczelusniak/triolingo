import {
  detectHangulRatio,
  evaluateKoreanAnswer,
  evaluateTypedAnswer,
  KOREAN_COURSE_ID,
  normalizeAnswer,
  normalizeKoreanText,
  type BossScenarioDTO,
  type BossTurnInput,
  type BossTurnResponseDTO,
  type CefrLevel,
  type CourseExamDTO,
  type ErrorChallengeDTO,
  type ErrorChallengeResultDTO,
  type ExerciseDTO,
  type ExerciseType,
  type UnitTestDTO,
  type WritingTaskDTO,
} from '@triolingo/shared';
import type { PrismaClient } from '@prisma/client';
import { safeJsonParse } from './services.js';

export const UNIT_TEST_PASS_THRESHOLD = 70;
export const COURSE_EXAM_PASS_THRESHOLD = 75;

const BOSS_SCENARIOS: BossScenarioDTO[] = [
  {
    id: 'boss-es-market',
    courseId: 'course-es',
    languageCode: 'es',
    languageName: 'Spanish',
    title: 'El Mercado Price Negotiation',
    bossName: 'Don Carlos',
    bossRole: 'Artisan Ceramic Vendor in Madrid',
    avatarEmoji: '🏺',
    cefrLevel: 'A2',
    goalDescription:
      'Politely ask about a hand-painted mug, negotiate a discount from 30€ to 20€, and close the deal warmly.',
    openingLine:
      '¡Buenas! Esta taza pintada a mano cuesta treinta euros. Es única en el mercado.',
    openingTranslation:
      'Hello! This hand-painted mug costs thirty euros. It is one of a kind in the market.',
    requiredKeywords: ['quisiera', 'por favor', 'descuento', 'veinte', 'gracias'],
    maxTurns: 5,
    xpReward: 45,
  },
  {
    id: 'boss-es-hotel',
    courseId: 'course-es',
    languageCode: 'es',
    languageName: 'Spanish',
    title: 'Hotel Room Upgrade & Late Checkout',
    bossName: 'Lucía',
    bossRole: 'Boutique Hotel Manager in Seville',
    avatarEmoji: '🏨',
    cefrLevel: 'B1',
    goalDescription:
      'Confirm your reservation, ask politely for a quieter room with a balcony, and request a 2 PM checkout.',
    openingLine:
      'Buenas tardes, bienvenido al Hotel Sol. Tenemos mucha ocupación hoy, ¿en qué puedo ayudarle?',
    openingTranslation:
      'Good afternoon, welcome to Hotel Sol. We are quite busy today—how can I help you?',
    requiredKeywords: ['reserva', 'habitación', 'tranquila', 'tarde', 'gracias'],
    maxTurns: 5,
    xpReward: 50,
  },
  {
    id: 'boss-pl-market',
    courseId: 'course-pl',
    languageCode: 'pl',
    languageName: 'Polish',
    title: 'Kraków Sukiennice Bargaining',
    bossName: 'Pan Marek',
    bossRole: 'Amber Craft Merchant in Kraków',
    avatarEmoji: 'amber'.replace('amber', '🪙'),
    cefrLevel: 'A2',
    goalDescription:
      'Politely ask the price, negotiate a bundle discount for two gifts, and agree politely in Polish.',
    openingLine:
      'Dzień dobry! Ten ręcznie robiony bursztyn kosztuje sto dwadzieścia złotych.',
    openingTranslation:
      'Good day! This handmade amber piece costs one hundred twenty zlotys.',
    requiredKeywords: ['poproszę', 'kosztuje', 'zniżka', 'dziękuję', 'zgoda'],
    maxTurns: 5,
    xpReward: 45,
  },
  {
    id: 'boss-pl-bistro',
    courseId: 'course-pl',
    languageCode: 'pl',
    languageName: 'Polish',
    title: 'Bistro Order Mix-Up Resolution',
    bossName: 'Pani Zofia',
    bossRole: 'Bistro Shift Manager in Warsaw',
    avatarEmoji: '🥟',
    cefrLevel: 'B1',
    goalDescription:
      'Explain politely that your order had meat instead of cheese pierogi, negotiate a swap + card payment.',
    openingLine:
      'Przepraszam najmocniej, czy wszystko w porządku przy państwa stoliku?',
    openingTranslation:
      'I am terribly sorry, is everything alright at your table?',
    requiredKeywords: ['przepraszam', 'pierogi', 'czy mogę', 'kartą', 'dziękuję'],
    maxTurns: 5,
    xpReward: 50,
  },
  {
    id: 'boss-sv-fika',
    courseId: 'course-sv',
    languageCode: 'sv',
    languageName: 'Swedish',
    title: 'Södermalm Fika Catering Deal',
    bossName: 'Astrid',
    bossRole: 'Head Baker in Stockholm',
    avatarEmoji: '🥐',
    cefrLevel: 'A2',
    goalDescription:
      'Order 12 cinnamon buns for your office fika and politely negotiate a small group discount.',
    openingLine:
      'Hej och välkommen! Vi har nybakade kanelbullar idag. Hur många behöver du?',
    openingTranslation:
      'Hi and welcome! We have freshly baked cinnamon buns today. How many do you need?',
    requiredKeywords: ['skulle vilja', 'kanelbullar', 'rabatt', 'snälla', 'tack'],
    maxTurns: 5,
    xpReward: 45,
  },
  {
    id: 'boss-ko-office',
    courseId: KOREAN_COURSE_ID,
    languageCode: 'ko',
    languageName: 'Korean',
    title: 'Quarterly Schedule Review',
    bossName: '팀장님 박지훈',
    bossRole: 'Team Lead in Yeouido, Seoul',
    avatarEmoji: '',
    cefrLevel: 'A2',
    goalDescription:
      'Greet your team lead formally (하십시오체), report your schedule update politely, confirm the meeting time, and close respectfully.',
    openingLine:
      '안녕하세요, 오늘 오후 회의 전에 이번 주 일정 확인해 주실 수 있습니까?',
    openingTranslation:
      'Hello, could you confirm this week’s schedule before this afternoon’s meeting?',
    requiredKeywords: ['안녕하세요', '일정', '회의', '확인', '감사합니다'],
    maxTurns: 5,
    xpReward: 55,
  },
  {
    id: 'boss-ko-cafe',
    courseId: KOREAN_COURSE_ID,
    languageCode: 'ko',
    languageName: 'Korean',
    title: 'Hongdae Café Rush Order',
    bossName: '사장님 김민지',
    bossRole: 'Café Owner in Hongdae, Seoul',
    avatarEmoji: '',
    cefrLevel: 'A1',
    goalDescription:
      'Greet the owner politely (해요체), order an iced Americano with less ice, ask to pay by card, and thank her warmly.',
    openingLine:
      '어서 오세요! 지금 손님이 많아서 바로 주문 받을게요. 어떤 음료 드릴까요?',
    openingTranslation:
      'Welcome! It is busy right now so I will take your order directly. What drink can I get you?',
    requiredKeywords: ['안녕하세요', '아메리카노', '얼음', '주세요', '감사합니다'],
    maxTurns: 5,
    xpReward: 45,
  },
  {
    id: 'boss-ko-subway',
    courseId: KOREAN_COURSE_ID,
    languageCode: 'ko',
    languageName: 'Korean',
    title: 'Seoul Station Transfer Challenge',
    bossName: '역무원 이서연',
    bossRole: 'Subway Station Officer at Seoul Station',
    avatarEmoji: '',
    cefrLevel: 'A2',
    goalDescription:
      'Politely ask which exit leads to the airport transfer, confirm the Line 2 platform, and thank the officer.',
    openingLine:
      '실례합니다, 찾으시는 노선이나 출구가 있으신가요?',
    openingTranslation:
      'Excuse me, are you looking for a particular subway line or exit?',
    requiredKeywords: ['지하철', '환승', '출구', '어디', '감사합니다'],
    maxTurns: 5,
    xpReward: 50,
  },
  {
    id: 'boss-ko-interview',
    courseId: KOREAN_COURSE_ID,
    languageCode: 'ko',
    languageName: 'Korean',
    title: 'Seoul Startup Job Interview',
    bossName: '면접관 정우성',
    bossRole: 'Hiring Director in Gangnam',
    avatarEmoji: '',
    cefrLevel: 'B1',
    goalDescription:
      'Introduce yourself formally (하십시오체), mention your Korean study effort and company interest, and close politely.',
    openingLine:
      '반갑습니다. 먼저 간단하게 자기소개와 지원 동기를 말씀해 주십시오.',
    openingTranslation:
      'Nice to meet you. Please briefly introduce yourself and tell us why you applied.',
    requiredKeywords: ['저는', '한국어', '회사', '잘', '감사합니다'],
    maxTurns: 5,
    xpReward: 60,
  },
];

const ERROR_CHALLENGES: ErrorChallengeDTO[] = [
  {
    id: 'err-es-1',
    courseId: 'course-es',
    languageCode: 'es',
    languageName: 'Spanish',
    title: "Student Paper #1: Elena's First Morning in Madrid",
    cefrLevel: 'A1',
    contextNote:
      'Elena wrote a short diary paragraph about visiting a café and finding the metro. Click ONLY the erroneous spans and type the fix.',
    xpReward: 35,
    spans: [
      { id: 's1', text: '¡Buenos días!', isError: false },
      { id: 's2', text: 'Hoy', isError: false },
      {
        id: 's3',
        text: 'soy en Madrid',
        isError: true,
        expectedFix: 'estoy en Madrid',
        explanation: 'Physical location always uses "estar" (estoy), never "ser" (soy).',
      },
      { id: 's4', text: 'y quiero desayunar.', isError: false },
      { id: 's5', text: 'En la cafetería,', isError: false },
      { id: 's6', text: 'pedí un café con leche', isError: false },
      { id: 's7', text: 'y', isError: false },
      {
        id: 's8',
        text: 'un tostada',
        isError: true,
        expectedFix: 'una tostada',
        explanation: '"Tostada" is feminine (-a), so it takes "una", not "un".',
      },
      { id: 's9', text: 'con tomate.', isError: false },
      { id: 's10', text: 'Después pregunté:', isError: false },
      {
        id: 's11',
        text: '«¿Dónde es la estación de metro?»',
        isError: true,
        expectedFix: '«¿Dónde está la estación de metro?»',
        explanation: 'Asking where a place is located requires "está" (estar).',
      },
      { id: 's12', text: 'El agente dijo:', isError: false },
      { id: 's13', text: '«Gire a la derecha».', isError: false },
    ],
  },
  {
    id: 'err-es-2',
    courseId: 'course-es',
    languageCode: 'es',
    languageName: 'Spanish',
    title: "Student Paper #2: Mateo's Job & Weekend Essay",
    cefrLevel: 'A2',
    contextNote:
      'Mateo wrote about his profession and yesterday’s museum trip. Find the 3 grammar mistakes.',
    xpReward: 40,
    spans: [
      { id: 's1', text: 'Hola, me llamo Mateo y', isError: false },
      {
        id: 's2',
        text: 'soy un ingeniero',
        isError: true,
        expectedFix: 'soy ingeniero',
        explanation: 'Omit "un/una" when stating a profession directly after "ser".',
      },
      { id: 's3', text: 'en un equipo internacional.', isError: false },
      {
        id: 's4',
        text: 'Ayer visito el museo',
        isError: true,
        expectedFix: 'Ayer visité el museo',
        explanation: 'Completed past action with "Ayer" requires the preterite: "visité".',
      },
      { id: 's5', text: 'con Sofía.', isError: false },
      { id: 's6', text: 'La exposición me encantó.', isError: false },
      {
        id: 's7',
        text: 'Mañana vamos cenar',
        isError: true,
        expectedFix: 'Mañana vamos a cenar',
        explanation: 'Near future uses "ir + a + infinitive": "vamos a cenar".',
      },
      { id: 's8', text: 'en el centro.', isError: false },
    ],
  },
  {
    id: 'err-pl-1',
    courseId: 'course-pl',
    languageCode: 'pl',
    languageName: 'Polish',
    title: "Student Paper #1: Alex's Kraków Café Note",
    cefrLevel: 'A1',
    contextNote:
      'Alex wrote a quick note practicing Polish cases. Spot and correct the 3 case/form errors.',
    xpReward: 35,
    spans: [
      { id: 's1', text: 'Dzień dobry!', isError: false },
      {
        id: 's2',
        text: 'Jestem student',
        isError: true,
        expectedFix: 'Jestem studentem',
        explanation: 'After "Jestem", professions take the Instrumental case (-em / -ą): "studentem".',
      },
      { id: 's3', text: 'i mieszkam w Krakowie.', isError: false },
      { id: 's4', text: 'Rano w kawiarni powiedziałem:', isError: false },
      {
        id: 's5',
        text: '«Poproszę czarna kawa».',
        isError: true,
        expectedFix: '«Poproszę czarną kawę».',
        explanation: '"Poproszę" requires Accusative (-ą / -ę): "czarną kawę".',
      },
      { id: 's6', text: 'Potem poszedłem na rynek.', isError: false },
      { id: 's7', text: 'Zapytałem turystę:', isError: false },
      {
        id: 's8',
        text: '«Przepraszam, gdzie jest dworcu?»',
        isError: true,
        expectedFix: '«Przepraszam, gdzie jest dworzec?»',
        explanation: 'After "Gdzie jest", keep the noun in Nominative: "dworzec".',
      },
    ],
  },
  {
    id: 'err-sv-1',
    courseId: 'course-sv',
    languageCode: 'sv',
    languageName: 'Swedish',
    title: "Student Paper #1: Sara's Stockholm Fika Journal",
    cefrLevel: 'A1',
    contextNote:
      'Sara practiced Swedish word order and en/ett gender. Click the 3 flawed segments and correct them.',
    xpReward: 35,
    spans: [
      { id: 's1', text: 'Hej!', isError: false },
      {
        id: 's2',
        text: 'Idag jag dricker kaffe',
        isError: true,
        expectedFix: 'Idag dricker jag kaffe',
        explanation: 'Swedish follows the V2 rule: the verb ("dricker") must stay in 2nd position after "Idag".',
      },
      { id: 's3', text: 'på ett mysigt kafé.', isError: false },
      {
        id: 's4',
        text: 'Jag skulle vilja ha ett kanelbulle,',
        isError: true,
        expectedFix: 'Jag skulle vilja ha en kanelbulle,',
        explanation: '"Kanelbulle" is an en-word ("en kanelbulle"), not "ett".',
      },
      { id: 's5', text: 'tack.', isError: false },
      {
        id: 's6',
        text: 'Igår jag gick till museet.',
        isError: true,
        expectedFix: 'Igår gick jag till museet.',
        explanation: 'V2 inversion after "Igår": verb "gick" comes before subject "jag".',
      },
    ],
  },
  {
    id: 'err-ko-1',
    courseId: KOREAN_COURSE_ID,
    languageCode: 'ko',
    languageName: 'Korean',
    title: "Student Paper #1: Jihoon's First Morning in Seoul",
    cefrLevel: 'A1',
    contextNote:
      'Jihoon practiced Korean topic, subject, and location particles. Click ONLY the 3 erroneous spans and enter the corrected Hangul.',
    xpReward: 35,
    spans: [
      { id: 's1', text: '안녕하세요!', isError: false },
      {
        id: 's2',
        text: '저은 학생이에요.',
        isError: true,
        expectedFix: '저는 학생이에요.',
        explanation: '저 ends in a vowel (ㅓ), so use topic particle 는 instead of 은.',
      },
      { id: 's3', text: '오늘 아침에', isError: false },
      {
        id: 's4',
        text: '카페에 커피를 마셔요.',
        isError: true,
        expectedFix: '카페에서 커피를 마셔요.',
        explanation: 'Use 에서 (not 에) to mark where an action verb like 마시다 (drink) takes place.',
      },
      {
        id: 's5',
        text: '커피이 정말 맛있어요.',
        isError: true,
        expectedFix: '커피가 정말 맛있어요.',
        explanation: '커피 ends in a vowel (ㅣ), so attach subject particle 가 instead of 이.',
      },
      { id: 's6', text: '감사합니다!', isError: false },
    ],
  },
];

export function getBossScenarios(courseId?: string): BossScenarioDTO[] {
  const koBosses = BOSS_SCENARIOS.filter((b) => b.courseId === KOREAN_COURSE_ID);
  if (!courseId || courseId === KOREAN_COURSE_ID) return koBosses;
  const matched = BOSS_SCENARIOS.filter((b) => b.courseId === courseId);
  return matched.length > 0 ? matched : koBosses;
}

export function getBossById(bossId: string): BossScenarioDTO | undefined {
  return BOSS_SCENARIOS.find((b) => b.id === bossId);
}

export function getErrorChallenges(courseId?: string): ErrorChallengeDTO[] {
  const koErrors = ERROR_CHALLENGES.filter((c) => c.courseId === KOREAN_COURSE_ID);
  if (!courseId || courseId === KOREAN_COURSE_ID) return koErrors;
  const matched = ERROR_CHALLENGES.filter((c) => c.courseId === courseId);
  return matched.length > 0 ? matched : koErrors;
}

export function getErrorChallengeById(id: string): ErrorChallengeDTO | undefined {
  return ERROR_CHALLENGES.find((c) => c.id === id);
}

export function evaluateWritingHeuristic(params: {
  text: string;
  minWords: number;
  requiredKeywords: string[];
  languageName: string;
}): {
  writingScore: number;
  feedback: string;
  matchedKeywords: string[];
} {
  const clean = params.text.trim();
  const words = clean ? clean.split(/\s+/).filter(Boolean) : [];
  const hasHangul =
    detectHangulRatio(clean) > 0 ||
    params.requiredKeywords.some((kw) => detectHangulRatio(kw) > 0);
  const normText = hasHangul ? normalizeKoreanText(clean) : normalizeAnswer(clean, true);

  const matchedKeywords = params.requiredKeywords.filter((kw) =>
    normText.includes(hasHangul ? normalizeKoreanText(kw) : normalizeAnswer(kw, true))
  );

  if (words.length === 0) {
    return {
      writingScore: 0,
      feedback: `No response written yet. Aim for at least ${params.minWords} words in ${params.languageName}.`,
      matchedKeywords: [],
    };
  }

  const lengthRatio = Math.min(1, words.length / Math.max(1, params.minWords));
  const keywordRatio =
    params.requiredKeywords.length > 0
      ? matchedKeywords.length / params.requiredKeywords.length
      : 1;
  const hasSentenceEnding = /[.!?]/.test(clean) ? 1 : 0.7;

  const rawScore = Math.round(
    (lengthRatio * 45 + keywordRatio * 45 + hasSentenceEnding * 10)
  );
  const writingScore = Math.max(10, Math.min(100, rawScore));

  const missing = params.requiredKeywords.filter(
    (kw) => !matchedKeywords.includes(kw)
  );
  const feedback =
    writingScore >= 80
      ? `Strong ${params.languageName} letter! You met the length target (${words.length} words) and naturally included key phrases (${matchedKeywords.join(', ')}).`
      : writingScore >= 60
        ? `Good effort (${words.length}/${params.minWords} words). To boost your score, try weaving in: ${missing.join(', ') || 'full sentences'}.`
        : `Needs expansion (${words.length}/${params.minWords} words). Try writing complete sentences using: ${params.requiredKeywords.join(', ')}.`;

  return { writingScore, feedback, matchedKeywords };
}

export async function evaluateBossTurn(
  boss: BossScenarioDTO,
  input: BossTurnInput
): Promise<BossTurnResponseDTO> {
  const isKorean =
    boss.languageCode === 'ko' ||
    detectHangulRatio(input.message) > 0 ||
    boss.requiredKeywords.some((kw) => detectHangulRatio(kw) > 0);
  const normMsg = isKorean
    ? normalizeKoreanText(input.message)
    : normalizeAnswer(input.message, true);
  const newlyMatched = boss.requiredKeywords.filter((kw) =>
    normMsg.includes(isKorean ? normalizeKoreanText(kw) : normalizeAnswer(kw, true))
  );
  const allMatched = Array.from(
    new Set([...input.matchedKeywordsSoFar, ...newlyMatched])
  );

  const keywordRatio =
    boss.requiredKeywords.length > 0
      ? allMatched.length / boss.requiredKeywords.length
      : 0.5;
  const keywordScore = Math.round(keywordRatio * 100);

  const politePattern =
    /(por favor|gracias|quisiera|disculpe|buenos|buenas|poprosz|dziękuj|przepraszam|czy mog|tack|snälla|skulle vilja|ursäkta|bitte|danke|hätte gern|안녕하세요|주세요|감사합니다|죄송합니다|고맙습니다|부탁|괜찮아요|해요|세요|아요|어요|습니다|입니다)/i;
  const politenessScore = politePattern.test(normMsg) ? 88 : 55;

  const wordCount = input.message.trim().split(/\s+/).length;
  const persuasionScore = Math.min(
    100,
    Math.round(35 + Math.min(40, wordCount * 4) + newlyMatched.length * 15)
  );

  const deltaProgress = Math.round(
    newlyMatched.length * 18 +
      (politenessScore >= 80 ? 12 : 4) +
      (wordCount >= 5 ? 10 : 3)
  );
  const goalProgress = Math.min(
    100,
    Math.round(Math.max(input.currentGoalProgress + deltaProgress, keywordRatio * 85))
  );

  const patienceDelta =
    wordCount < 3 && newlyMatched.length === 0
      ? -25
      : politenessScore >= 80
        ? -8
        : -15;
  const patience = Math.max(0, Math.min(100, input.currentPatience + patienceDelta));

  let status: 'active' | 'won' | 'lost' = 'active';
  if (goalProgress >= 75) status = 'won';
  else if (patience <= 0 || input.turnNumber >= boss.maxTurns) status = 'lost';

  let bossReply = '';
  let bossTranslation = '';
  let coachFeedback =
    newlyMatched.length > 0
      ? `Great! You hit target keywords: ${newlyMatched.join(', ')}.`
      : `Try including key negotiation words: ${boss.requiredKeywords
          .filter((k) => !allMatched.includes(k))
          .slice(0, 2)
          .join(', ')}.`;

  // Optional Gemini 3.5 Flash Lite dynamic boss dialogue (skip live network in Vitest)
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (apiKey && process.env.VITEST !== 'true') {
    const model = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
    try {
      const prompt = `You are ${boss.bossName} (${boss.bossRole}) in a language negotiation game speaking ${boss.languageName} at CEFR ${boss.cefrLevel}.
Scenario goal for player: ${boss.goalDescription}
Current status: ${status} (goalProgress: ${goalProgress}%, turn ${input.turnNumber}/${boss.maxTurns}).
User just said: "${input.message}".
Respond in character in ${boss.languageName} (1-2 natural sentences). If status is "won", agree happily to the deal! If "lost", politely decline and wrap up. Return strict JSON: {"bossReply":"...", "bossTranslation":"...", "coachFeedback":"short English tip"}.`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
          model
        )}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              ...input.history.slice(-8).map((h) => ({
                role: h.role === 'user' ? 'user' : 'model',
                parts: [{ text: h.text }],
              })),
              { role: 'user', parts: [{ text: prompt }] },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.75,
              maxOutputTokens: 220,
            },
          }),
        }
      );
      if (res.ok) {
        const data = (await res.json()) as {
          candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
        };
        const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
        if (raw) {
          const parsed = JSON.parse(raw) as {
            bossReply?: string;
            bossTranslation?: string;
            coachFeedback?: string;
          };
          if (parsed.bossReply && parsed.bossTranslation) {
            bossReply = parsed.bossReply;
            bossTranslation = parsed.bossTranslation;
            if (parsed.coachFeedback) coachFeedback = parsed.coachFeedback;
          }
        }
      }
    } catch {
      // Fall back to deterministic reply
    }
  }

  if (!bossReply) {
    if (boss.languageCode === 'ko') {
      bossReply =
        status === 'won'
          ? '완벽해요! 정중하게 잘 말씀해 주셨어요. 바로 준비해 드릴게요. 감사합니다!'
          : status === 'lost'
            ? '죄송하지만 오늘은 어려울 것 같아요. 다음에 다시 도전해 주세요!'
            : '네, 좋아요! 조금만 더 자세히, 정중한 표현(해요체)으로 말씀해 주시겠어요?';
      bossTranslation =
        status === 'won'
          ? 'Perfect! You spoke very politely. I will prepare it right away. Thank you!'
          : status === 'lost'
            ? 'Sorry, that will not work today. Please try again next time!'
            : 'Yes, good! Could you share a bit more using polite endings (haeyoche)?';
    } else if (boss.languageCode === 'pl') {
      bossReply =
        status === 'won'
          ? 'Świetnie rozmawiasz! Zgoda, robię dla ciebie dobrą zniżkę. Dziękuję bardzo!'
          : status === 'lost'
            ? 'Niestety tym razem nie możemy się dogadać. Spróbujmy jeszcze raz innym razem!'
            : 'Hmm, rozumiem twoją propozycję. Powiedz jeszcze trochę więcej i użyj grzecznych zwrotów!';
      bossTranslation =
        status === 'won'
          ? 'You speak great! Deal, I will give you a nice discount. Thank you very much!'
          : status === 'lost'
            ? 'Unfortunately we cannot make a deal this time. Let us try again another time!'
            : 'Hmm, I understand your offer. Tell me a bit more using polite phrases!';
    } else if (boss.languageCode === 'sv') {
      bossReply =
        status === 'won'
          ? 'Toppen! Du är väldigt trevlig — vi säger så med en fin rabatt. Tack!'
          : status === 'lost'
            ? 'Tyvärr kan jag inte gå med på det idag. Försök gärna igen!'
            : 'Okej, jag lyssnar! Vad mer kan du erbjuda eller fråga snällt om?';
      bossTranslation =
        status === 'won'
          ? 'Awesome! You are very polite — deal with a nice discount. Thanks!'
          : status === 'lost'
            ? 'Unfortunately I cannot agree to that today. Feel free to try again!'
            : 'Okay, I am listening! What else can you offer or politely ask for?';
    } else {
      bossReply =
        status === 'won'
          ? '¡Trato hecho! Hablas con mucha educación, te hago ese descuento con gusto. ¡Gracias!'
          : status === 'lost'
            ? 'Lo siento, hoy no puedo aceptar esa oferta. ¡Inténtalo de nuevo pronto!'
            : 'Mmm, interesante oferta... pero necesito un poco más de cortesía o detalles para aceptar.';
      bossTranslation =
        status === 'won'
          ? 'Deal! You speak very politely, I will gladly give you that discount. Thanks!'
          : status === 'lost'
            ? 'Sorry, I cannot accept that offer today. Try again soon!'
            : 'Hmm, interesting offer... but I need a bit more politeness or detail to agree.';
    }
  }

  const xpEarned = status === 'won' ? boss.xpReward : status === 'lost' ? 10 : 0;

  return {
    bossReply,
    bossTranslation,
    turnNumber: input.turnNumber,
    goalProgress,
    patience,
    matchedKeywords: newlyMatched,
    allMatchedKeywords: allMatched,
    breakdown: {
      keywordScore,
      politenessScore,
      persuasionScore,
    },
    coachFeedback,
    status,
    xpEarned,
  };
}

export function evaluateErrorChallenge(
  challenge: ErrorChallengeDTO,
  selections: Array<{ spanId: string; proposedFix: string }>
): Omit<ErrorChallengeResultDTO, 'stats'> {
  const selectionMap = new Map(
    selections.map((s) => [s.spanId, s.proposedFix.trim()])
  );

  let totalErrors = 0;
  let foundErrors = 0;
  let falsePositives = 0;
  let fixedCount = 0;

  const annotations = challenge.spans.map((span) => {
    const userFix = selectionMap.get(span.id);
    const userFlagged = selectionMap.has(span.id);

    if (span.isError) {
      totalErrors += 1;
      if (userFlagged) foundErrors += 1;
    } else if (userFlagged) {
      falsePositives += 1;
    }

    let fixCorrect = false;
    if (span.isError && userFlagged && span.expectedFix) {
      if (userFix) {
        const useKorean =
          detectHangulRatio(userFix) > 0 || detectHangulRatio(span.expectedFix) > 0;
        const matched = useKorean
          ? evaluateKoreanAnswer(userFix, span.expectedFix).isCorrect
          : evaluateTypedAnswer(userFix, span.expectedFix).isCorrect;
        if (matched) {
          fixCorrect = true;
          fixedCount += 1;
        }
      }
    }

    return {
      spanId: span.id,
      text: span.text,
      isError: span.isError,
      userFlagged,
      userFix,
      correctFix: span.expectedFix,
      fixCorrect,
      explanation: span.explanation,
    };
  });

  const detectionRatio = totalErrors > 0 ? foundErrors / totalErrors : 1;
  const fixRatio = totalErrors > 0 ? fixedCount / totalErrors : 1;
  const penalty = falsePositives * 12;

  const score = Math.max(
    0,
    Math.min(100, Math.round(detectionRatio * 50 + fixRatio * 50 - penalty))
  );
  const xpEarned = Math.max(8, Math.round(challenge.xpReward * (score / 100)));

  return {
    score,
    foundErrors,
    totalErrors,
    falsePositives,
    fixedCount,
    xpEarned,
    annotations,
  };
}

export async function buildUnitTest(
  prisma: PrismaClient,
  unitId: string
): Promise<UnitTestDTO | null> {
  const unit = await prisma.unit.findUnique({
    where: { id: unitId },
    include: {
      course: true,
      lessons: {
        orderBy: { order: 'asc' },
        include: {
          exercises: {
            orderBy: { order: 'asc' },
            include: { grammarNote: true },
          },
          vocabulary: true,
        },
      },
    },
  });

  if (!unit) return null;

  const allExercises = unit.lessons.flatMap((l) => l.exercises);
  // Select up to 5 objective questions (multiple_choice, fill_blank, word_bank, matching_pairs)
  const objectiveCandidates = allExercises.filter((ex) =>
    ['multiple_choice', 'fill_blank', 'word_bank', 'matching_pairs'].includes(ex.type)
  );
  const picked = objectiveCandidates.slice(0, 5);

  const questions: ExerciseDTO[] = picked.map((ex, idx) => ({
    id: `ut-${unit.id}-q${idx + 1}`,
    order: idx + 1,
    type: ex.type as ExerciseType,
    prompt: ex.prompt,
    instruction: ex.instruction,
    targetText: ex.targetText ?? undefined,
    translation: ex.translation ?? undefined,
    phonetic: ex.phonetic ?? undefined,
    options: ex.optionsJson ? safeJsonParse<string[]>(ex.optionsJson, []) : undefined,
    correctAnswer: ex.correctAnswer,
    acceptedAnswers: ex.acceptedAnswersJson
      ? safeJsonParse<string[]>(ex.acceptedAnswersJson, [])
      : undefined,
    wordBank: ex.wordBankJson ? safeJsonParse<string[]>(ex.wordBankJson, []) : undefined,
    pairs: ex.pairsJson ? safeJsonParse(ex.pairsJson, []) : undefined,
    diacriticHelpers: ex.diacriticHelpersJson
      ? safeJsonParse<string[]>(ex.diacriticHelpersJson, [])
      : undefined,
    audioText: ex.audioText ?? undefined,
    hint: ex.hint ?? undefined,
  }));

  const unitVocabTerms = unit.lessons
    .flatMap((l) => l.vocabulary)
    .slice(0, 4)
    .map((v) => v.term.replace(/[¡¿!?.,]/g, '').trim())
    .filter(Boolean);

  const diacritics = safeJsonParse<string[]>(unit.course.diacriticsJson, []);
  const writingTask: WritingTaskDTO = {
    id: `ut-write-${unit.id}`,
    title: `Unit ${unit.order} Writing Task: Short Letter / Message`,
    scenario: `Write a short friendly message or mini-letter in ${unit.course.name} related to "${unit.title}" (${unit.theme}).`,
    prompt: `Write at least 12 words in ${unit.course.name} incorporating vocabulary from this unit.`,
    minWords: 12,
    requiredKeywords:
      unitVocabTerms.length >= 2
        ? unitVocabTerms.slice(0, 3)
        : [unit.course.code === 'pl' ? 'Dzień dobry' : 'Buenos días'],
    sampleHint: unit.lessons
      .flatMap((l) => l.vocabulary)
      .slice(0, 2)
      .map((v) => v.exampleSentence)
      .join(' '),
    diacritics,
  };

  return {
    unitId: unit.id,
    courseId: unit.course.id,
    languageCode: unit.course.code,
    languageName: unit.course.name,
    speechLocale: unit.course.speechLocale,
    unitOrder: unit.order,
    unitTitle: unit.title,
    cefrLevel: unit.cefrLevel as CefrLevel,
    passThreshold: UNIT_TEST_PASS_THRESHOLD,
    questions,
    writingTask,
  };
}

export async function buildCourseExam(
  prisma: PrismaClient,
  courseId: string
): Promise<CourseExamDTO | null> {
  const course = await prisma.course.findUnique({
    where: { id: courseId },
    include: {
      units: { orderBy: { order: 'asc' } },
      vocabulary: { take: 8 },
    },
  });
  if (!course) return null;

  const diacritics = safeJsonParse<string[]>(course.diacriticsJson, []);
  const errorChallenge = getErrorChallenges(courseId)[0];

  if (course.code === 'pl') {
    return {
      courseId: course.id,
      languageCode: 'pl',
      languageName: 'Polish',
      cefrRange: 'A1–B1',
      passThreshold: COURSE_EXAM_PASS_THRESHOLD,
      readingPassage: {
        title: 'Weekend w Krakowie i Spotkanie w Biurze',
        text: 'Wczoraj przyjechałem na dworzec główny w Krakowie. Rano poszedłem do małej kawiarni i powiedziałem: «Poproszę czarną kawę oraz śniadanie». Później zwiedzałem Stare Miasto i muzeum. Moim zdaniem to miasto jest przepiękne, jednak w poniedziałek wracam do biura na ważne spotkanie z zespołem.',
        translation:
          'Yesterday I arrived at the main train station in Kraków. In the morning I went to a small café and said: "A black coffee and breakfast, please." Later I toured the Old Town and a museum. In my opinion this city is gorgeous; however, on Monday I return to the office for an important meeting with the team.',
        questions: [
          {
            id: 'exam-pl-r1',
            question: 'What did the narrator order at the café?',
            options: [
              'Black coffee and breakfast',
              'Tea with lemon and pierogi',
              'Coffee with milk only',
            ],
            correctAnswer: 'Black coffee and breakfast',
          },
          {
            id: 'exam-pl-r2',
            question: 'Why is the narrator returning to the office on Monday?',
            options: [
              'For an important meeting with the team',
              'To buy a tram ticket',
              'To visit the museum again',
            ],
            correctAnswer: 'For an important meeting with the team',
          },
        ],
      },
      errorChallenge,
      clozeTask: {
        title: 'Contextual Grammar Synthesis',
        passage: 'Complete each sentence with the right Polish case or connector:',
        blanks: [
          {
            id: 'exam-pl-c1',
            prompt: 'Jestem _____ w międzynarodowej firmie. (Instrumental)',
            correctAnswer: 'programistą',
            options: ['programistą', 'programista', 'programistę'],
          },
          {
            id: 'exam-pl-c2',
            prompt: 'Plan jest świetny, _____ potrzebujemy więcej czasu.',
            correctAnswer: 'jednak',
            options: ['jednak', 'dworzec', 'smacznego'],
          },
        ],
      },
      writingTask: {
        id: 'exam-pl-write',
        title: 'Final Exam Letter: Reply to a Polish Friend',
        scenario:
          'Your friend Marek invited you to Kraków next weekend. Write a short letter thanking him, mentioning what you did yesterday, and ordering coffee together.',
        prompt: 'Write at least 18 words in Polish.',
        minWords: 18,
        requiredKeywords: ['Dzień dobry', 'wczoraj', 'poproszę', 'dziękuję'],
        sampleHint:
          'Dzień dobry Marku! Wczoraj zwiedzałem Stare Miasto. W weekend poproszę kawę z mlekiem. Bardzo dziękuję za zaproszenie!',
        diacritics,
      },
    };
  }

  if (course.code === 'sv') {
    return {
      courseId: course.id,
      languageCode: 'sv',
      languageName: 'Swedish',
      cefrRange: 'A1',
      passThreshold: COURSE_EXAM_PASS_THRESHOLD,
      readingPassage: {
        title: 'En dag i Stockholm',
        text: 'Igår åkte jag tåg till Stockholm. På morgonen gick jag till ett kafé och sa: «Jag skulle vilja ha en kaffe och en kanelbulle, tack.» Efter fikat frågade jag var museet ligger. Det var en fantastisk dag!',
        translation:
          'Yesterday I took the train to Stockholm. In the morning I went to a café and said: "I would like a coffee and a cinnamon bun, please." After fika I asked where the museum is located. It was a fantastic day!',
        questions: [
          {
            id: 'exam-sv-r1',
            question: 'How did the narrator travel to Stockholm?',
            options: ['By train', 'By bus', 'By bicycle'],
            correctAnswer: 'By train',
          },
          {
            id: 'exam-sv-r2',
            question: 'What did the narrator order at the café?',
            options: [
              'A coffee and a cinnamon bun',
              'Tea and a sandwich',
              'Only orange juice',
            ],
            correctAnswer: 'A coffee and a cinnamon bun',
          },
        ],
      },
      errorChallenge,
      clozeTask: {
        title: 'Swedish V2 & Gender Synthesis',
        passage: 'Select the accurate Swedish phrase:',
        blanks: [
          {
            id: 'exam-sv-c1',
            prompt: 'Imorgon _____ vi till museet. (V2 word order)',
            correctAnswer: 'går',
            options: ['går', 'vi går', 'gå'],
          },
          {
            id: 'exam-sv-c2',
            prompt: 'Ursäkta, var ligger _____? (the station)',
            correctAnswer: 'stationen',
            options: ['stationen', 'stationet', 'kaffe'],
          },
        ],
      },
      writingTask: {
        id: 'exam-sv-write',
        title: 'Final Exam Postcard in Swedish',
        scenario:
          'Write a short postcard to your Swedish friend Astrid about your fika and plans for tomorrow.',
        prompt: 'Write at least 16 words in Swedish.',
        minWords: 16,
        requiredKeywords: ['Hej', 'kaffe', 'igår', 'tack'],
        sampleHint:
          'Hej Astrid! Igår drack jag kaffe och åt en kanelbulle i Stockholm. Tack för en trevlig dag!',
        diacritics,
      },
    };
  }

  // Spanish / generic fallback
  const isSpanish = course.code === 'es';
  return {
    courseId: course.id,
    languageCode: course.code,
    languageName: course.name,
    cefrRange: 'A1–B1',
    passThreshold: COURSE_EXAM_PASS_THRESHOLD,
    readingPassage: isSpanish
      ? {
          title: 'Un Fin de Semana en Madrid',
          text: 'Ayer visité el Museo del Prado por la mañana y me encantó. Después fui a una cafetería cerca de la estación y dije: «Buenos días, quisiera un café con leche y una tostada, por favor». En mi opinión, Madrid es una ciudad increíble; sin embargo, mañana tengo una reunión importante con mi equipo.',
          translation:
            'Yesterday I visited the Prado Museum in the morning and loved it. Afterward I went to a café near the station and said: "Good morning, I would like a coffee with milk and a toast, please." In my opinion, Madrid is an incredible city; however, tomorrow I have an important meeting with my team.',
          questions: [
            {
              id: 'exam-es-r1',
              question: 'Where did the narrator go right after the museum?',
              options: [
                'To a café near the station',
                'To the airport',
                'Straight to an office meeting',
              ],
              correctAnswer: 'To a café near the station',
            },
            {
              id: 'exam-es-r2',
              question: 'What is happening tomorrow?',
              options: [
                'An important meeting with the team',
                'A museum opening',
                'A train trip to Barcelona',
              ],
              correctAnswer: 'An important meeting with the team',
            },
          ],
        }
      : {
          title: `${course.name} Reading Comprehension`,
          text: course.vocabulary
            .slice(0, 4)
            .map((v) => v.exampleSentence)
            .join(' '),
          translation: course.vocabulary
            .slice(0, 4)
            .map((v) => v.exampleTranslation)
            .join(' '),
          questions: [
            {
              id: `exam-${course.code}-r1`,
              question: `Which phrase means "${course.vocabulary[0]?.translation ?? 'greeting'}"?`,
              options: [
                course.vocabulary[0]?.term ?? 'Hello',
                course.vocabulary[1]?.term ?? 'Ticket',
                course.vocabulary[2]?.term ?? 'Coffee',
              ],
              correctAnswer: course.vocabulary[0]?.term ?? 'Hello',
            },
          ],
        },
    errorChallenge,
    clozeTask: isSpanish
      ? {
          title: 'Spanish Grammar & Subjunctive Synthesis',
          passage: 'Choose the grammatically accurate Spanish form:',
          blanks: [
            {
              id: 'exam-es-c1',
              prompt: '¿Dónde _____ la estación de metro?',
              correctAnswer: 'está',
              options: ['está', 'es', 'son'],
            },
            {
              id: 'exam-es-c2',
              prompt: 'No creo que _____ buena idea llegar tarde.',
              correctAnswer: 'sea',
              options: ['sea', 'es', 'soy'],
            },
          ],
        }
      : {
          title: `${course.name} Vocabulary Cloze`,
          passage: 'Select the best vocabulary match:',
          blanks: [
            {
              id: `exam-${course.code}-c1`,
              prompt: `Select "${course.vocabulary[0]?.translation ?? 'Hello'}":`,
              correctAnswer: course.vocabulary[0]?.term ?? 'Hello',
              options: [
                course.vocabulary[0]?.term ?? 'Hello',
                course.vocabulary[1]?.term ?? 'Bye',
              ],
            },
          ],
        },
    writingTask: isSpanish
      ? {
          id: 'exam-es-write',
          title: 'Final Exam Letter: Message to a Colleague in Madrid',
          scenario:
            'Write a short email/letter to your Spanish colleague Sofía telling her what you did yesterday, expressing an opinion, and suggesting coffee.',
          prompt: 'Write at least 18 words in Spanish.',
          minWords: 18,
          requiredKeywords: ['Buenos días', 'ayer', 'quisiera', 'gracias'],
          sampleHint:
            'Buenos días Sofía, ayer visité el museo y me encantó. En mi opinión fue increíble. Hoy quisiera tomar un café contigo. ¡Muchas gracias!',
          diacritics,
        }
      : {
          id: `exam-${course.code}-write`,
          title: `${course.name} Final Writing Letter`,
          scenario: `Write a short friendly letter in ${course.name} using key expressions from the course.`,
          prompt: `Write at least 12 words in ${course.name}.`,
          minWords: 12,
          requiredKeywords: course.vocabulary.slice(0, 3).map((v) => v.term),
          sampleHint: course.vocabulary
            .slice(0, 2)
            .map((v) => v.exampleSentence)
            .join(' '),
          diacritics,
        },
  };
}
