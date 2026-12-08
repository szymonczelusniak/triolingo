import type { CallScenario, CefrLevel, ChingoPersonality } from '@triolingo/shared';

export interface ChingoOpeningInput {
  courseName: string;
  languageCode: string;
  scenario: CallScenario;
  cefrLevel: CefrLevel;
  personality?: ChingoPersonality;
  nickname?: string;
}

export interface ChingoGenerationInput extends ChingoOpeningInput {
  transcript: string;
  interruptedPrevious?: boolean;
  interruptedChingoText?: string;
  turnCount: number;
  history: Array<{ role: string; text: string }>;
}

export interface ChingoGeneratedReply {
  text: string;
  translation: string;
  correction?: string;
  suggestedReplies: string[];
  detectedTopic: string;
  engine: string;
}

const PERSONALITY_PROMPTS: Record<ChingoPersonality, string> = {
  chill:
    'You are relaxed, warm, and supportive—like a 20-year-old friend calling on the phone.',
  slang:
    'You naturally sprinkle in authentic everyday 20-year-old slang and idioms appropriate to the language, while staying understandable.',
  coach:
    'You are patient, encouraging, and clear, pacing your phrasing slightly simpler and giving helpful gentle grammar tips when useful.',
  banter:
    'You are playful, witty, and energetic—making light jokes and keeping the conversation lively and fun.',
};

const SCENARIO_CONTEXT: Record<CallScenario, string> = {
  casual:
    'You just hopped on a casual phone call to catch up about your day, music, hobbies, food, or weekend plans.',
  cafe:
    'You and the user are hanging out at a cozy local café—talking about drinks, pastries, recommendations, or ordering.',
  travel:
    'You are walking together or meeting up in a city—talking about transit, directions, sightseeing, or travel plans.',
  free:
    'Completely open-ended friendly phone call. Follow wherever the user takes the conversation (daily life, work, culture, tech, stories, opinions).',
};

function buildSystemInstruction(input: ChingoOpeningInput): string {
  const nickname = input.nickname?.trim() || 'Chingo';
  const personality = input.personality ?? 'chill';

  return [
    `You are ${nickname}, a friendly, natural 20-year-old male university student and bilingual conversation partner.`,
    PERSONALITY_PROMPTS[personality],
    `Target language: ${input.courseName} (language code: "${input.languageCode}").`,
    `Learner CEFR level: ${input.cefrLevel}. Adjust your vocabulary and sentence complexity to ${input.cefrLevel} so it feels natural yet understandable.`,
    `Call scenario: ${SCENARIO_CONTEXT[input.scenario]}`,
    `CRITICAL RULES:`,
    `1. Speak ONLY in ${input.courseName} in the "text" field. Never reply in English unless the user explicitly begs for a translation.`,
    `2. Keep "text" concise and spoken like a real phone call (1 to 2 natural sentences, usually ending with a natural question or hook so the conversation keeps flowing).`,
    `3. Do NOT repeat canned greetings or force the conversation back to a script—respond genuinely to whatever topic the user brings up.`,
    `4. Provide an accurate, natural English translation of your reply in "translation".`,
    `5. Only populate "correction" (a short, friendly 1-sentence tip in English) if the user actually made a clear grammar, gender/case, or phrasing mistake. Omit "correction" (or set null) when their message is fine.`,
    `6. Provide 2 or 3 short, natural "suggestedReplies" in ${input.courseName} that the learner could say next.`,
    `7. Return valid JSON ONLY matching: {"text": string, "translation": string, "correction": string | null, "suggestedReplies": string[], "detectedTopic": string}.`,
  ].join('\n');
}

async function callGeminiChingo(
  systemInstruction: string,
  contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }>
): Promise<(Omit<ChingoGeneratedReply, 'engine'> & { engine: string }) | null> {
  if (process.env.VITEST === 'true' && process.env.CHINGO_TEST_GEMINI !== 'true') {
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
          systemInstruction: {
            parts: [{ text: systemInstruction }],
          },
          contents,
          generationConfig: {
            responseMimeType: 'application/json',
            temperature: 0.85,
            maxOutputTokens: 320,
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text().catch(() => '');
        console.warn(`[Chingo Gemini ${model}] HTTP ${res.status}: ${errText.slice(0, 200)}`);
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

      const parsed = JSON.parse(raw) as Partial<ChingoGeneratedReply> & {
        correction?: string | null;
      };
      if (!parsed.text || !parsed.translation) continue;

      return {
        text: parsed.text.trim(),
        translation: parsed.translation.trim(),
        correction:
          typeof parsed.correction === 'string' && parsed.correction.trim()
            ? parsed.correction.trim()
            : undefined,
        suggestedReplies: Array.isArray(parsed.suggestedReplies)
          ? parsed.suggestedReplies
              .filter((s): s is string => typeof s === 'string' && s.trim().length > 0)
              .slice(0, 3)
          : [],
        detectedTopic:
          typeof parsed.detectedTopic === 'string' && parsed.detectedTopic.trim()
            ? parsed.detectedTopic.trim()
            : 'conversation',
        engine: model,
      };
    } catch (err) {
      console.warn(`[Chingo Gemini ${model}] Request failed:`, err);
    }
  }

  return null;
}

function buildOfflineOpeningFallback(
  input: ChingoOpeningInput
): ChingoGeneratedReply {
  const nickname = input.nickname?.trim() || 'Chingo';
  if (input.languageCode === 'pl') {
    return {
      text: `Hej! Tu ${nickname}. Jak leci? O czym chcesz dzisiaj pogadać po polsku?`,
      translation: `Hey! It's ${nickname}. How's it going? What do you want to chat about in Polish today?`,
      suggestedReplies: ['Cześć! Wszystko dobrze.', 'Pogadajmy o kawie i planach.'],
      detectedTopic: input.scenario,
      engine: 'local-fallback',
    };
  }
  if (input.languageCode === 'sv') {
    return {
      text: `Hej! Det är ${nickname}. Hur är läget idag? Vad vill du prata om?`,
      translation: `Hey! It's ${nickname}. How's it going today? What do you want to talk about?`,
      suggestedReplies: ['Hej! Det är bra med mig.', 'Låt oss prata om min dag.'],
      detectedTopic: input.scenario,
      engine: 'local-fallback',
    };
  }
  if (input.languageCode === 'de') {
    return {
      text: `Hey! Hier ist ${nickname}. Wie läuft's heute? Worüber möchtest du sprechen?`,
      translation: `Hey! This is ${nickname}. How's it going today? What would you like to talk about?`,
      suggestedReplies: ['Hallo! Mir geht es gut.', 'Lass uns über Kaffee sprechen.'],
      detectedTopic: input.scenario,
      engine: 'local-fallback',
    };
  }
  return {
    text: `¡Ey! Soy ${nickname}. ¿Qué tal va todo hoy? ¿De qué te apetece hablar en español?`,
    translation: `Hey! I'm ${nickname}. How's everything going today? What do you feel like talking about in Spanish?`,
    suggestedReplies: ['¡Hola! Todo bien, ¿y tú?', 'Hablemos de viajes o comida.'],
    detectedTopic: input.scenario,
    engine: 'local-fallback',
  };
}

function buildOfflineTurnFallback(
  input: ChingoGenerationInput
): ChingoGeneratedReply {
  const interruptEs = input.interruptedPrevious ? '¡Ah, perdona, dime! ' : '';
  const interruptPl = input.interruptedPrevious ? 'Jasne, mów śmiało! ' : '';
  const interruptDe = input.interruptedPrevious ? 'Oh sorry, sag ruhig! ' : '';
  const interruptSv = input.interruptedPrevious ? 'Oj förlåt, kör på! ' : '';
  const interruptEn = input.interruptedPrevious ? 'Oh sorry, go ahead! ' : '';

  if (input.languageCode === 'pl') {
    return {
      text: `${interruptPl}Ciekawe! Powiedz mi coś więcej na ten temat — jak to u ciebie wygląda na co dzień?`,
      translation: `${interruptEn}Interesting! Tell me a bit more about that — what's that like for you day-to-day?`,
      suggestedReplies: ['No więc zwykle robię to rano.', 'A co ty o tym myślisz?'],
      detectedTopic: 'conversation',
      engine: 'local-fallback',
    };
  }
  if (input.languageCode === 'de') {
    return {
      text: `${interruptDe}Interessant! Erzähl mir noch ein bisschen mehr darüber — wie machst du das normalerweise?`,
      translation: `${interruptEn}Interesting! Tell me a little more about that — how do you usually do it?`,
      suggestedReplies: ['Normalerweise mache ich das am Wochenende.', 'Und was denkst du?'],
      detectedTopic: 'conversation',
      engine: 'local-fallback',
    };
  }
  if (input.languageCode === 'sv') {
    return {
      text: `${interruptSv}Spännande! Berätta lite mer om det — hur brukar du göra?`,
      translation: `${interruptEn}Exciting! Tell me a bit more about that — how do you usually do it?`,
      suggestedReplies: ['Jag brukar göra det på helgen.', 'Vad tycker du själv?'],
      detectedTopic: 'conversation',
      engine: 'local-fallback',
    };
  }
  return {
    text: `${interruptEs}¡Qué interesante! Cuéntame un poco más sobre eso — ¿qué es lo que más te gusta?`,
    translation: `${interruptEn}How interesting! Tell me a bit more about that — what do you like most about it?`,
    suggestedReplies: ['Me gusta mucho porque es divertido.', '¿Y tú qué opinas?'],
    detectedTopic: 'conversation',
    engine: 'local-fallback',
  };
}

/**
 * Generates an open-ended opening greeting for the phone call via Gemini 3.5 Flash Lite.
 */
export async function generateChingoOpening(
  input: ChingoOpeningInput
): Promise<ChingoGeneratedReply> {
  const systemInstruction = buildSystemInstruction(input);
  const nickname = input.nickname?.trim() || 'Chingo';

  const geminiResult = await callGeminiChingo(systemInstruction, [
    {
      role: 'user',
      parts: [
        {
          text: `The phone call just connected. Greet the learner naturally in ${input.courseName} for the "${input.scenario}" scenario, briefly introduce yourself by your name "${nickname}", and kick off the conversation with an inviting open question.`,
        },
      ],
    },
  ]);

  return geminiResult ?? buildOfflineOpeningFallback(input);
}

/**
 * Generates a real multi-turn conversational response via Gemini 3.5 Flash Lite
 * in ANY target language without hardcoded topic scripts.
 */
export async function generateChingoReply(
  input: ChingoGenerationInput
): Promise<ChingoGeneratedReply> {
  const systemInstruction = buildSystemInstruction(input);

  const recentHistory = input.history.slice(-16).map((h) => ({
    role: (h.role === 'user' ? 'user' : 'model') as 'user' | 'model',
    parts: [{ text: h.text }],
  }));

  const currentMessage = input.interruptedPrevious
    ? `[USER INTERRUPTED YOU MID-SENTENCE${
        input.interruptedChingoText
          ? ` while you had only said: "${input.interruptedChingoText}"`
          : ''
      }] User says: "${input.transcript}"\nAcknowledge the interruption super briefly and naturally in ${input.courseName}, then respond directly to what they just said.`
    : input.transcript;

  const geminiResult = await callGeminiChingo(systemInstruction, [
    ...recentHistory,
    {
      role: 'user',
      parts: [{ text: currentMessage }],
    },
  ]);

  return geminiResult ?? buildOfflineTurnFallback(input);
}
