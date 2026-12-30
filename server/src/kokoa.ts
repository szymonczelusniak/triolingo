import type {
  CefrLevel,
  KokoaGrammarTipDTO,
  KokoaPersonality,
  KokoaScenario,
  KoreanSpeechLevel,
} from '@triolingo/shared';

export interface KokoaSuggestedReply {
  text: string;
  romanization: string;
  translation: string;
}

export interface KokoaOpeningInput {
  scenario: KokoaScenario;
  cefrLevel: CefrLevel;
  speechLevel: KoreanSpeechLevel;
  personality?: KokoaPersonality;
  nickname?: string;
}

export interface KokoaGenerationInput extends KokoaOpeningInput {
  transcript: string;
  interruptedPrevious?: boolean;
  interruptedKokoaText?: string;
  turnCount: number;
  history: Array<{ role: string; text: string }>;
}

export interface KokoaGeneratedReply {
  text: string;
  romanization: string;
  translation: string;
  correction?: string;
  grammarTips?: KokoaGrammarTipDTO[];
  speechLevelFeedback?: string;
  suggestedReplies: KokoaSuggestedReply[];
  detectedTopic: string;
  engine: string;
}

const PERSONALITY_PROMPTS: Record<KokoaPersonality, string> = {
  chill:
    'You are relaxed, warm, and encouraging—like a friendly 20-year-old Korean buddy in Seoul.',
  slang:
    'You naturally sprinkle in light everyday Seoul expressions and natural fillers while staying easy to understand.',
  coach:
    'You are patient, clear, and coaching-focused—pointing out gentle particle and speech-level tips.',
  banter:
    'You are playful, witty, and upbeat—keeping the Korean chat lively and fun.',
};

const SCENARIO_CONTEXT: Record<KokoaScenario, string> = {
  casual: 'Casual phone call catching up about the day, food, hobbies, music, or weekend plans.',
  cafe: 'Ordering drinks and chatting at a cozy Seoul café (iced Americano, lattes, pastries).',
  travel: 'Getting around Seoul—subway lines, exits, directions, neighborhoods, and sightseeing.',
  convenience_store:
    'Checking out at a Korean convenience store (GS25 / CU): snacks, ramyeon, bag, card payment, receipt.',
  free: 'Open-ended friendly Korean conversation following whatever topic the learner raises.',
};

const SPEECH_LEVEL_GUIDE: Record<KoreanSpeechLevel, string> = {
  banmal: '반말 (banmal — casual/intimate endings like -야, -아/어, -지). Never use -요 or -습니다.',
  haeyoche: '해요체 (haeyoche — polite everyday endings like -아요/-어요, -세요, -예요).',
  hasipsioche:
    '하십시오체 (hasipsioche — formal polite endings like -습니다/-ㅂ니다, -습니까, -십시오).',
};

const SPEECH_LEVEL_LABELS: Record<KoreanSpeechLevel, string> = {
  banmal: '반말 (casual)',
  haeyoche: '해요체 (polite)',
  hasipsioche: '하십시오체 (formal polite)',
};

function buildSystemInstruction(input: KokoaOpeningInput): string {
  const nickname = input.nickname?.trim() || 'Kokoa';
  const personality = input.personality ?? 'chill';

  return [
    `You are ${nickname}, a Korean conversation partner in Triolingo Korean Edition.`,
    PERSONALITY_PROMPTS[personality],
    `Target language: Korean (ko-KR). Use natural Hangul in "text".`,
    `Target speech level: ${SPEECH_LEVEL_GUIDE[input.speechLevel]}`,
    `Learner CEFR level: ${input.cefrLevel}. Keep phrasing concise (1-2 natural spoken sentences ending with a light follow-up).`,
    `Scenario: ${SCENARIO_CONTEXT[input.scenario]}`,
    `Return valid JSON ONLY with shape:`,
    `{`,
    `  "text": string,`,
    `  "romanization": string,`,
    `  "translation": string,`,
    `  "correction": string | null,`,
    `  "grammarTips": [{ "original": string, "corrected": string, "explanation": string, "speechLevelNote"?: string }],`,
    `  "speechLevelFeedback": string | null,`,
    `  "suggestedReplies": [{ "text": string, "romanization": string, "translation": string }],`,
    `  "detectedTopic": string`,
    `}`,
    `Always include 2-3 natural suggestedReplies matching ${input.speechLevel}.`,
  ].join('\n');
}

async function callGeminiKokoa(
  systemInstruction: string,
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>
): Promise<KokoaGeneratedReply | null> {
  if (process.env.VITEST === 'true' && process.env.KOKOA_TEST_GEMINI !== 'true') {
    return null;
  }
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;

  const primaryModel = process.env.GEMINI_MODEL?.trim() || 'gemini-3.5-flash-lite';
  const candidateModels =
    primaryModel === 'gemini-2.5-flash-lite'
      ? [primaryModel]
      : [primaryModel, 'gemini-2.5-flash-lite'];

  for (const model of candidateModels) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      model
    )}:generateContent?key=${encodeURIComponent(apiKey)}`;

    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemInstruction }] },
          contents,
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.75,
            maxOutputTokens: 480,
          },
        }),
      });

      if (!res.ok) {
        if (res.status === 503 || res.status === 429 || res.status === 404) {
          continue;
        }
        return null;
      }

      const data = (await res.json()) as {
        candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
      };
      const raw = data.candidates?.[0]?.content?.parts?.[0]?.text;
      if (!raw) continue;

      const parsed = JSON.parse(raw) as Partial<KokoaGeneratedReply> & {
        correction?: string | null;
        speechLevelFeedback?: string | null;
      };
      if (!parsed.text || !parsed.translation || !parsed.romanization) continue;

      const suggestedReplies = Array.isArray(parsed.suggestedReplies)
        ? parsed.suggestedReplies
            .filter(
              (r): r is KokoaSuggestedReply =>
                Boolean(r) &&
                typeof r.text === 'string' &&
                typeof r.romanization === 'string' &&
                typeof r.translation === 'string'
            )
            .slice(0, 3)
        : [];

      const grammarTips = Array.isArray(parsed.grammarTips)
        ? parsed.grammarTips
            .filter(
              (t): t is KokoaGrammarTipDTO =>
                Boolean(t) &&
                typeof t.original === 'string' &&
                typeof t.corrected === 'string' &&
                typeof t.explanation === 'string'
            )
            .slice(0, 3)
        : undefined;

      return {
        text: parsed.text.trim(),
        romanization: parsed.romanization.trim(),
        translation: parsed.translation.trim(),
        correction:
          typeof parsed.correction === 'string' && parsed.correction.trim()
            ? parsed.correction.trim()
            : undefined,
        grammarTips: grammarTips && grammarTips.length > 0 ? grammarTips : undefined,
        speechLevelFeedback:
          typeof parsed.speechLevelFeedback === 'string' &&
          parsed.speechLevelFeedback.trim()
            ? parsed.speechLevelFeedback.trim()
            : undefined,
        suggestedReplies,
        detectedTopic:
          typeof parsed.detectedTopic === 'string' && parsed.detectedTopic.trim()
            ? parsed.detectedTopic.trim()
            : 'conversation',
        engine: model,
      };
    } catch {
      // Fall through to next candidate or offline fallback
    }
  }

  return null;
}

function detectUserSpeechLevel(transcript: string): KoreanSpeechLevel | null {
  const t = transcript.trim();
  if (!t) return null;

  if (/(습니다|습니까|십시오|입니다|감사합니다|죄송합니다|고맙습니다)/.test(t)) {
    return 'hasipsioche';
  }
  if (/(해요|세요|아요|어요|예요|이에요|주세요|고마워요|미안해요|괜찮아요|있어요|없어요)/.test(t)) {
    return 'haeyoche';
  }
  if (
    /(^|\s)(안녕|고마워|미안해|응|아니|뭐해|좋아|알았어|그래|잘자)(\s|[!?.]|$)/.test(t) ||
    /(줘|가자|먹자|하자|야)[!?.]?$/.test(t)
  ) {
    return 'banmal';
  }
  return null;
}

function buildOfflineOpeningFallback(input: KokoaOpeningInput): KokoaGeneratedReply {
  const { scenario, speechLevel } = input;
  const nickname = input.nickname?.trim() || 'Kokoa';

  const openings: Record<
    KokoaScenario,
    Record<KoreanSpeechLevel, Omit<KokoaGeneratedReply, 'detectedTopic' | 'engine'>>
  > = {
    casual: {
      banmal: {
        text: `안녕! 나 ${nickname}야. 오늘 하루 어땠어?`,
        romanization: `Annyeong! Na ${nickname}-ya. Oneul haru eottaesseo?`,
        translation: `Hey! It's ${nickname}. How was your day today?`,
        suggestedReplies: [
          { text: '안녕! 오늘 정말 좋았어.', romanization: 'Annyeong! Oneul jeongmal joasseo.', translation: 'Hey! Today was really good.' },
          { text: '조금 피곤해. 너는 어때?', romanization: 'Jogeum pigonhae. Neoneun eottae?', translation: "I'm a bit tired. How about you?" },
        ],
      },
      haeyoche: {
        text: `안녕하세요! 저는 ${nickname}예요. 오늘 하루 어땠어요?`,
        romanization: `Annyeonghaseyo! Jeoneun ${nickname}-yeyo. Oneul haru eottaesseoyo?`,
        translation: `Hello! I'm ${nickname}. How was your day today?`,
        suggestedReplies: [
          { text: '안녕하세요! 오늘 좋았어요.', romanization: 'Annyeonghaseyo! Oneul joasseoyo.', translation: 'Hello! Today was good.' },
          { text: '조금 바빴어요. 요즘 어떻게 지내세요?', romanization: 'Jogeum bappasseoyo. Yojeum eotteoke jinaeseyo?', translation: 'I was a bit busy. How have you been lately?' },
        ],
      },
      hasipsioche: {
        text: `안녕하십니까! 저는 ${nickname}입니다. 오늘 하루 어떠셨습니까?`,
        romanization: `Annyeonghasimnikka! Jeoneun ${nickname}-imnida. Oneul haru eotteosyeotseumnikka?`,
        translation: `Hello! I am ${nickname}. How was your day today?`,
        suggestedReplies: [
          { text: '안녕하십니까! 잘 지내고 있습니다.', romanization: 'Annyeonghasimnikka! Jal jinaego itseumnida.', translation: 'Hello! I am doing well.' },
          { text: '오늘 정말 좋은 하루였습니다.', romanization: 'Oneul jeongmal joeun haruyeotseumnida.', translation: 'Today was a very good day.' },
        ],
      },
    },
    cafe: {
      banmal: {
        text: '여기 카페 분위기 진짜 좋다! 뭐 마실 거야?',
        romanization: 'Yeogi kape bunwigi jinjja jota! Mwo masil geoya?',
        translation: "The vibe at this café is really nice! What are you going to drink?",
        suggestedReplies: [
          { text: '아이스 아메리카노 마실래.', romanization: 'Aiseu amerikano masillae.', translation: "I'll drink an iced Americano." },
          { text: '따뜻한 라떼가 좋아.', romanization: 'Ttatteutan rattega joa.', translation: 'I like a warm latte.' },
        ],
      },
      haeyoche: {
        text: '어서 오세요! 카페에 오셨네요. 어떤 음료 주문하시겠어요?',
        romanization: 'Eoseo oseyo! Kapee osyeotneyo. Eotteon eumnyo jumunhasigesseoyo?',
        translation: 'Welcome! Glad you made it to the café. What drink would you like to order?',
        suggestedReplies: [
          { text: '아이스 아메리카노 한 잔 주세요.', romanization: 'Aiseu amerikano han jan juseyo.', translation: 'One iced Americano, please.' },
          { text: '따뜻한 라떼 있어요?', romanization: 'Ttatteutan ratte isseoyo?', translation: 'Do you have a warm latte?' },
        ],
      },
      hasipsioche: {
        text: '안녕하십니까, 손님. 어떤 음료를 주문하시겠습니까?',
        romanization: 'Annyeonghasimnikka, sonnim. Eotteon eumnyoreul jumunhasigetseumnikka?',
        translation: 'Welcome, guest. Which beverage would you like to order?',
        suggestedReplies: [
          { text: '아메리카노 한 잔 부탁드립니다.', romanization: 'Amerikano han jan butakdeurimnida.', translation: 'One Americano, please.' },
          { text: '추천 메뉴가 무엇입니까?', romanization: 'Chucheon menyuga mueosimnikka?', translation: 'What is your recommended menu item?' },
        ],
      },
    },
    travel: {
      banmal: {
        text: '우리 오늘 서울 어디부터 갈까? 지하철 타고 갈래?',
        romanization: 'Uri oneul seoul eodibuteo galkka? Jihacheol tago gallae?',
        translation: 'Where in Seoul should we go first today? Want to take the subway?',
        suggestedReplies: [
          { text: '응, 강남역으로 가자!', romanization: 'Eung, gangnamyeogeuro gaja!', translation: "Yeah, let's go to Gangnam Station!" },
          { text: '버스가 더 편하지 않아?', romanization: 'Beoseuga deo pyeonhaji ana?', translation: "Isn't the bus more comfortable?" },
        ],
      },
      haeyoche: {
        text: '서울 여행 오신 걸 환영해요! 지금 어느 역으로 가고 싶으세요?',
        romanization: 'Seoul yeohaeng osin geol hwanyeonghaeyo! Jigeum eoneu yeogeuro gago sipeuseyo?',
        translation: 'Welcome to Seoul! Which station would you like to go to right now?',
        suggestedReplies: [
          { text: '명동역이 어디예요?', romanization: 'Myeongdongyeogi eodiyeyo?', translation: 'Where is Myeongdong Station?' },
          { text: '지하철 타고 홍대에 가고 싶어요.', romanization: 'Jihacheol tago hongdaee gago sipeoyo.', translation: 'I want to take the subway to Hongdae.' },
        ],
      },
      hasipsioche: {
        text: '안녕하십니까. 어느 목적지로 이동하십니까? 길을 안내해 드리겠습니다.',
        romanization: 'Annyeonghasimnikka. Eoneu mokjeokjiro idonghasimnikka? Gireul annaehae deurigetseumnida.',
        translation: 'Hello. Which destination are you heading to? I will guide you.',
        suggestedReplies: [
          { text: '서울역 가는 길을 알려 주십시오.', romanization: 'Seouryeok ganeun gireul allyeo jusipsio.', translation: 'Please tell me the way to Seoul Station.' },
          { text: '버스로 얼마나 걸립니까?', romanization: 'Beoseuro eolmana geollimnikka?', translation: 'How long does it take by bus?' },
        ],
      },
    },
    convenience_store: {
      banmal: {
        text: '야, 편의점 왔어! 삼각김밥이랑 라면 중에 뭐 고를 거야?',
        romanization: 'Ya, pyeonuijeom wasseo! Samgakgimbabirang ramyeon junge mwo goreul geoya?',
        translation: "Hey, we're at the convenience store! Are you picking triangle kimbap or ramyeon?",
        suggestedReplies: [
          { text: '삼각김밥 하나 살래!', romanization: 'Samgakgimbap hana sallae!', translation: "I'll buy one triangle kimbap!" },
          { text: '컵라면이랑 물도 사자.', romanization: 'Keomnamyeonirang muldo saja.', translation: "Let's buy cup ramyeon and water too." },
        ],
      },
      haeyoche: {
        text: '어서 오세요! 봉투 필요하세요? 계산은 카드로 하실 거예요?',
        romanization: 'Eoseo oseyo! Bongtu piryohaseyo? Gyesaneun kadeuro hasil geoyeyo?',
        translation: 'Welcome! Do you need a bag? Will you pay by card?',
        suggestedReplies: [
          { text: '네, 봉투 하나 주세요. 카드로 할게요.', romanization: 'Ne, bongtu hana juseyo. Kadeuro halgeyo.', translation: 'Yes, one bag please. I will pay by card.' },
          { text: '아니요, 괜찮아요. 영수증은 버려 주세요.', romanization: 'Aniyo, gwaenchanayo. Yeongsujeungeun beoryeo juseyo.', translation: "No, I'm fine. Please discard the receipt." },
        ],
      },
      hasipsioche: {
        text: '어서 오십시오! 삼각김밥과 음료 모두 준비되어 있습니다. 봉투가 필요하십니까?',
        romanization: 'Eoseo osipsio! Samgakgimbapgwa eumnyo modu junbidoeeo itseumnida. Bongtuga piryohasimnikka?',
        translation: 'Welcome! Triangle kimbap and drinks are ready. Do you need a bag?',
        suggestedReplies: [
          { text: '네, 봉투 한 장 부탁드립니다.', romanization: 'Ne, bongtu han jang butakdeurimnida.', translation: 'Yes, one bag please.' },
          { text: '카드로 결제하겠습니다.', romanization: 'Kadeuro gyeoljehagetseumnida.', translation: 'I will pay by card.' },
        ],
      },
    },
    free: {
      banmal: {
        text: `안녕! 나 ${nickname}야. 오늘 무슨 얘기 해 볼까?`,
        romanization: `Annyeong! Na ${nickname}-ya. Oneul museun yaegi hae bolkka?`,
        translation: `Hey! It's ${nickname}. What should we chat about today?`,
        suggestedReplies: [
          { text: '요즘 좋아하는 음악 얘기하자!', romanization: 'Yojeum joahaneun eumak yaegihaja!', translation: "Let's talk about music we like lately!" },
          { text: '한국 음식 추천해 줘.', romanization: 'Hanguk eumsik chucheonhae jwo.', translation: 'Recommend some Korean food for me.' },
        ],
      },
      haeyoche: {
        text: `안녕하세요! 저는 ${nickname}예요. 오늘은 어떤 이야기로 시작해 볼까요?`,
        romanization: `Annyeonghaseyo! Jeoneun ${nickname}-yeyo. Oneureun eotteon iyagiro sijakhae bolkkayo?`,
        translation: `Hello! I'm ${nickname}. What topic should we start with today?`,
        suggestedReplies: [
          { text: '한국 여행에 대해 이야기해요.', romanization: 'Hanguk yeohaenge daehae iyagihaeyo.', translation: "Let's talk about traveling in Korea." },
          { text: '제가 좋아하는 음식을 소개할게요.', romanization: 'Jega joahaneun eumsigeul sogaehalgeyo.', translation: 'I will introduce my favorite food.' },
        ],
      },
      hasipsioche: {
        text: `안녕하십니까! 저는 ${nickname}입니다. 오늘 어떤 주제로 대화하시겠습니까?`,
        romanization: `Annyeonghasimnikka! Jeoneun ${nickname}-imnida. Oneul eotteon jujero daehwahasigetseumnikka?`,
        translation: `Hello! I am ${nickname}. What topic would you like to discuss today?`,
        suggestedReplies: [
          { text: '한국 문화에 대해 알고 싶습니다.', romanization: 'Hanguk munhwae daehae algo sipseumnida.', translation: 'I would like to learn about Korean culture.' },
          { text: '일상 표현을 연습하고 싶습니다.', romanization: 'Ilsang pyohyeoneul yeonseupago sipseumnida.', translation: 'I want to practice everyday expressions.' },
        ],
      },
    },
  };

  const chosen = openings[scenario][speechLevel];
  return {
    ...chosen,
    detectedTopic: scenario,
    engine: 'local-fallback',
  };
}

function buildOfflineTurnFallback(input: KokoaGenerationInput): KokoaGeneratedReply {
  const { scenario, speechLevel, transcript, interruptedPrevious } = input;
  const detectedLevel = detectUserSpeechLevel(transcript);

  let speechLevelFeedback: string | undefined;
  let grammarTips: KokoaGrammarTipDTO[] | undefined;
  let correction: string | undefined;

  if (detectedLevel && detectedLevel !== speechLevel) {
    speechLevelFeedback = `You used ${SPEECH_LEVEL_LABELS[detectedLevel]}, while this session is set to ${SPEECH_LEVEL_LABELS[speechLevel]}. Try keeping your sentence endings consistent!`;
    correction = speechLevelFeedback;
    grammarTips = [
      {
        original: transcript.slice(0, 60),
        corrected:
          speechLevel === 'haeyoche'
            ? 'Use -아요 / -어요 / -세요 endings'
            : speechLevel === 'hasipsioche'
            ? 'Use -습니다 / -입니다 / -십시오 endings'
            : 'Use casual -아 / -어 / -야 endings',
        explanation: `Match your ending to ${SPEECH_LEVEL_LABELS[speechLevel]} for this conversation.`,
        speechLevelNote: `Detected ${detectedLevel} vs target ${speechLevel}`,
      },
    ];
  }

  const interruptPrefix: Record<KoreanSpeechLevel, { text: string; rom: string; en: string }> = {
    banmal: { text: '어, 미안! 말해 봐. ', rom: 'Eo, mian! Malhae bwa. ', en: 'Oh sorry, go ahead! ' },
    haeyoche: { text: '아, 죄송해요! 말씀하세요. ', rom: 'A, joesonghaeyo! Malsseumhaseyo. ', en: 'Oh sorry, please go ahead! ' },
    hasipsioche: { text: '죄송합니다, 먼저 말씀하십시오. ', rom: 'Joesonghamnida, meonjeo malsseumhasipsio. ', en: 'Apologies, please speak first. ' },
  };

  const prefix = interruptedPrevious ? interruptPrefix[speechLevel] : { text: '', rom: '', en: '' };

  if (scenario === 'cafe' || /(커피|아메리카노|라떼|차|주문|얼음)/.test(transcript)) {
    const replies: Record<KoreanSpeechLevel, Omit<KokoaGeneratedReply, 'detectedTopic' | 'engine'>> = {
      banmal: {
        text: `${prefix.text}좋아! 아이스로 줄까, 따뜻하게 줄까?`,
        romanization: `${prefix.rom}Joa! Aiseuro julkka, ttatteutage julkka?`,
        translation: `${prefix.en}Nice! Should I make it iced or hot?`,
        suggestedReplies: [
          { text: '아이스로 줘!', romanization: 'Aiseuro jwo!', translation: 'Make it iced!' },
          { text: '따뜻한 걸로 부탁해.', romanization: 'Ttatteutan geollo butakhae.', translation: 'Warm, please.' },
        ],
      },
      haeyoche: {
        text: `${prefix.text}좋은 선택이에요! 아이스로 드릴까요, 따뜻하게 드릴까요?`,
        romanization: `${prefix.rom}Joeun seontaegieyo! Aiseuro deurilkkayo, ttatteutage deurilkkayo?`,
        translation: `${prefix.en}Great choice! Would you like it iced or hot?`,
        suggestedReplies: [
          { text: '아이스로 주세요.', romanization: 'Aiseuro juseyo.', translation: 'Iced, please.' },
          { text: '따뜻하게 주세요. 감사합니다!', romanization: 'Ttatteutage juseyo. Gamsahamnida!', translation: 'Hot, please. Thank you!' },
        ],
      },
      hasipsioche: {
        text: `${prefix.text}알겠습니다. 아이스로 준비해 드릴까요, 따뜻한 음료로 드릴까요?`,
        romanization: `${prefix.rom}Algetseumnida. Aiseuro junbihae deurilkkayo, ttatteutan eumnyoro deurilkkayo?`,
        translation: `${prefix.en}Understood. Shall I prepare it iced or warm?`,
        suggestedReplies: [
          { text: '아이스로 부탁드립니다.', romanization: 'Aiseuro butakdeurimnida.', translation: 'Iced, please.' },
          { text: '따뜻한 것으로 주십시오.', romanization: 'Ttatteutan geoseuro jusipsio.', translation: 'Please give me the warm one.' },
        ],
      },
    };
    return {
      ...replies[speechLevel],
      correction,
      grammarTips,
      speechLevelFeedback,
      detectedTopic: 'cafe_order',
      engine: 'local-fallback',
    };
  }

  if (scenario === 'convenience_store' || /(봉투|영수증|카드|삼각김밥|라면|편의점|얼마)/.test(transcript)) {
    const replies: Record<KoreanSpeechLevel, Omit<KokoaGeneratedReply, 'detectedTopic' | 'engine'>> = {
      banmal: {
        text: `${prefix.text}오, 맛있겠다! 영수증도 챙길 거야?`,
        romanization: `${prefix.rom}O, masitgetda! Yeongsujeungdo chaenggil geoya?`,
        translation: `${prefix.en}Ooh, sounds tasty! Are you keeping the receipt too?`,
        suggestedReplies: [
          { text: '아니, 괜찮아!', romanization: 'Ani, gwaenchana!', translation: "No, it's okay!" },
          { text: '응, 줘서 고마워.', romanization: 'Eung, jwoseo gomawo.', translation: 'Yeah, thanks for giving it.' },
        ],
      },
      haeyoche: {
        text: `${prefix.text}네, 확인했어요! 영수증 드릴까요?`,
        romanization: `${prefix.rom}Ne, hwaginhaesseoyo! Yeongsujeung deurilkkayo?`,
        translation: `${prefix.en}Got it! Would you like the receipt?`,
        suggestedReplies: [
          { text: '아니요, 괜찮아요. 감사합니다!', romanization: 'Aniyo, gwaenchanayo. Gamsahamnida!', translation: "No, I'm fine. Thank you!" },
          { text: '네, 영수증 주세요.', romanization: 'Ne, yeongsujeung juseyo.', translation: 'Yes, please give me the receipt.' },
        ],
      },
      hasipsioche: {
        text: `${prefix.text}결제가 완료되었습니다. 영수증이 필요하십니까?`,
        romanization: `${prefix.rom}Gyeoljega wallyodoeeotseumnida. Yeongsujeungi piryohasimnikka?`,
        translation: `${prefix.en}Your payment is complete. Do you need a receipt?`,
        suggestedReplies: [
          { text: '아니요, 괜찮습니다. 감사합니다.', romanization: 'Aniyo, gwaenchanseumnida. Gamsahamnida.', translation: 'No, that is fine. Thank you.' },
          { text: '네, 영수증을 주십시오.', romanization: 'Ne, yeongsujeungeul jusipsio.', translation: 'Yes, please give me the receipt.' },
        ],
      },
    };
    return {
      ...replies[speechLevel],
      correction,
      grammarTips,
      speechLevelFeedback,
      detectedTopic: 'convenience_store',
      engine: 'local-fallback',
    };
  }

  const generic: Record<KoreanSpeechLevel, Omit<KokoaGeneratedReply, 'detectedTopic' | 'engine'>> = {
    banmal: {
      text: `${prefix.text}오, 재미있다! 그거 조금 더 말해 줘.`,
      romanization: `${prefix.rom}O, jaemiitda! Geugeo jogeum deo malhae jwo.`,
      translation: `${prefix.en}Ooh, interesting! Tell me a little more about that.`,
      suggestedReplies: [
        { text: '응, 내가 제일 좋아하는 거야.', romanization: 'Eung, naega jeil joahaneun geoya.', translation: "Yeah, it's my favorite." },
        { text: '너는 어떻게 생각해?', romanization: 'Neoneun eotteoke saenggakhae?', translation: 'What do you think?' },
      ],
    },
    haeyoche: {
      text: `${prefix.text}정말 재미있네요! 조금 더 자세히 이야기해 주실 수 있어요?`,
      romanization: `${prefix.rom}Jeongmal jaemiitneyo! Jogeum deo jasehi iyagihae jusil su isseoyo?`,
      translation: `${prefix.en}That sounds really interesting! Could you tell me a bit more?`,
      suggestedReplies: [
        { text: '네, 제가 정말 좋아해요.', romanization: 'Ne, jega jeongmal joahaeyo.', translation: 'Yes, I really like it.' },
        { text: '보통 주말에 자주 해요.', romanization: 'Botong jumare jaju haeyo.', translation: 'I usually do it often on weekends.' },
      ],
    },
    hasipsioche: {
      text: `${prefix.text}아주 흥미롭습니다. 조금 더 자세히 설명해 주시겠습니까?`,
      romanization: `${prefix.rom}Aju heungmiropseumnida. Jogeum deo jasehi seolmyeonghae jusigetseumnikka?`,
      translation: `${prefix.en}That is very interesting. Could you explain in a little more detail?`,
      suggestedReplies: [
        { text: '네, 더 말씀드리겠습니다.', romanization: 'Ne, deo malsseumdeurigetseumnida.', translation: 'Yes, I will tell you more.' },
        { text: '매일 연습하고 있습니다.', romanization: 'Maeil yeonseupago itseumnida.', translation: 'I practice every day.' },
      ],
    },
  };

  return {
    ...generic[speechLevel],
    correction,
    grammarTips,
    speechLevelFeedback,
    detectedTopic: scenario === 'free' ? 'conversation' : scenario,
    engine: 'local-fallback',
  };
}

export async function generateKokoaOpening(
  input: KokoaOpeningInput
): Promise<KokoaGeneratedReply> {
  const systemInstruction = buildSystemInstruction(input);
  const geminiResult = await callGeminiKokoa(systemInstruction, [
    {
      role: 'user',
      parts: [
        {
          text: `Start a "${input.scenario}" Korean conversation at CEFR ${input.cefrLevel} using ${input.speechLevel}. Greet the learner warmly as "${input.nickname || 'Kokoa'}".`,
        },
      ],
    },
  ]);

  return geminiResult ?? buildOfflineOpeningFallback(input);
}

export async function generateKokoaReply(
  input: KokoaGenerationInput
): Promise<KokoaGeneratedReply> {
  const systemInstruction = buildSystemInstruction(input);
  const recentHistory = input.history.slice(-14).map((h) => ({
    role: (h.role === 'user' ? 'user' : 'model') as 'user' | 'model',
    parts: [{ text: h.text }],
  }));

  const currentMessage = input.interruptedPrevious
    ? `[USER INTERRUPTED YOU${
        input.interruptedKokoaText ? ` after: "${input.interruptedKokoaText}"` : ''
      }] Learner said: "${input.transcript}"\nRespond briefly to the interruption and continue naturally in ${input.speechLevel}.`
    : input.transcript;

  const geminiResult = await callGeminiKokoa(systemInstruction, [
    ...recentHistory,
    { role: 'user', parts: [{ text: currentMessage }] },
  ]);

  return geminiResult ?? buildOfflineTurnFallback(input);
}
