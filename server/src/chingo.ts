import type { CallScenario, CefrLevel, ChingoPersonality } from '@triolingo/shared';

export interface ChingoGenerationInput {
  languageCode: string;
  scenario: CallScenario;
  cefrLevel: CefrLevel;
  personality?: ChingoPersonality;
  nickname?: string;
  transcript: string;
  interruptedPrevious?: boolean;
  turnCount: number;
  history: Array<{ role: string; text: string }>;
}

export interface ChingoGeneratedReply {
  text: string;
  translation: string;
  correction?: string;
  suggestedReplies: string[];
  detectedTopic: string;
}

export function getChingoOpening(
  languageCode: string,
  scenario: CallScenario,
  personality: ChingoPersonality = 'chill',
  nickname = 'Chingo'
): ChingoGeneratedReply {
  const vibeTag =
    personality === 'slang'
      ? languageCode === 'pl'
        ? ' Ale sztos, że dzwonisz!'
        : ' ¡Qué pasada hablar contigo!'
      : personality === 'banter'
        ? languageCode === 'pl'
          ? ' Gotowy na mały challenge?'
          : ' ¿Listo para el reto de hoy?'
        : personality === 'coach'
          ? languageCode === 'pl'
            ? ' Będziemy ćwiczyć spokojnie krok po kroku.'
            : ' Vamos a practicar paso a paso.'
          : '';

  if (languageCode === 'pl') {
    const openings: Record<CallScenario, ChingoGeneratedReply> = {
      casual: {
        text: `Hej, cześć! Tu ${nickname}. Jak leci? Co dzisiaj robisz ciekawego?${vibeTag}`,
        translation: `Hey, hi! It's ${nickname}. How's it going? What cool stuff are you up to today?`,
        suggestedReplies: [
          `Cześć ${nickname}! Wszystko dobrze.`,
          'Idę na kawę ze znajomymi.',
          'Uczę się dzisiaj polskiego!',
        ],
        detectedTopic: 'greeting',
      },
      cafe: {
        text: `Cześć! Tu ${nickname}, jesteśmy w małej kawiarni w Krakowie. Na co masz dzisiaj ochotę?${vibeTag}`,
        translation: `Hi! It's ${nickname}, we're in a cozy café in Kraków. What are you in the mood for today?`,
        suggestedReplies: [
          'Poproszę kawę z mlekiem.',
          'Chciałbym herbatę z cytryną.',
          'Co polecasz tutaj do jedzenia?',
        ],
        detectedTopic: 'cafe',
      },
      travel: {
        text: `Hej! Tu ${nickname}. Właśnie wysiadłem z tramwaju pod dworcem. Gdzie idziemy dalej?${vibeTag}`,
        translation: `Hey! It's ${nickname}. I just got off the tram near the station. Where are we going next?`,
        suggestedReplies: [
          'Idziemy na Stare Miasto.',
          'Przepraszam, gdzie jest dworzec?',
          'Muszę kupić bilet na tramwaj.',
        ],
        detectedTopic: 'travel',
      },
      free: {
        text: `Siema! Jestem ${nickname}, mam dwadzieścia lat i mieszkam w Krakowie. A skąd ty jesteś?${vibeTag}`,
        translation: `Hey! I'm ${nickname}, I'm twenty and I live in Kraków. Where are you from?`,
        suggestedReplies: [
          'Cześć! Jestem z Polski.',
          'Mieszkam w Warszawie i pracuję w IT.',
          'Lubię muzykę i podróże.',
        ],
        detectedTopic: 'intro',
      },
    };
    return openings[scenario];
  }

  const esOpenings: Record<CallScenario, ChingoGeneratedReply> = {
    casual: {
      text: `¡Ey, qué pasa! Soy ${nickname}. ¿Qué tal tu día? ¿Tienes algún plan guay hoy?${vibeTag}`,
      translation: `Hey, what's up! I'm ${nickname}. How's your day going? Got any cool plans today?`,
      suggestedReplies: [
        `¡Hola ${nickname}! Todo bien, ¿y tú?`,
        'Voy a tomar un café con amigos.',
        'Hoy estoy practicando español contigo.',
      ],
      detectedTopic: 'greeting',
    },
    cafe: {
      text: `¡Buenas! Soy ${nickname}, estamos en mi cafetería favorita de Madrid. ¿Qué vas a pedir hoy?${vibeTag}`,
      translation: `Hey there! It's ${nickname}, we're at my favorite café in Madrid. What are you ordering today?`,
      suggestedReplies: [
        'Quisiera un café con leche, por favor.',
        '¿Me recomiendas algo para desayunar?',
        'Una tostada con tomate, por favor.',
      ],
      detectedTopic: 'cafe',
    },
    travel: {
      text: `¡Hola! Soy ${nickname}. Acabo de salir del metro en el centro. ¿Adónde vamos primero?${vibeTag}`,
      translation: `Hi! It's ${nickname}. I just came out of the metro downtown. Where are we going first?`,
      suggestedReplies: [
        '¿Dónde está el museo del Prado?',
        'Vamos a caminar por el centro.',
        'Necesito comprar un billete de metro.',
      ],
      detectedTopic: 'travel',
    },
    free: {
      text: `¡Qué tal! Soy ${nickname}, tengo veinte años y estudio aquí en Madrid. ¿De dónde eres tú?${vibeTag}`,
      translation: `How's it going! I'm ${nickname}, I'm twenty and studying here in Madrid. Where are you from?`,
      suggestedReplies: [
        'Soy de Polonia, pero vivo aquí.',
        'Me llamo Alex y me gusta viajar.',
        '¿Qué estudias en la universidad?',
      ],
      detectedTopic: 'intro',
    },
  };
  return esOpenings[scenario];
}

function detectCorrection(languageCode: string, lower: string): string | undefined {
  if (languageCode === 'pl') {
    if (lower.includes('poproszę kawa') || lower.includes('poprosze kawa')) {
      return 'Tip: After "Poproszę", use the Accusative case (-ę): "Poproszę kawę".';
    }
    if (lower.includes('poproszę herbata') || lower.includes('poprosze herbata')) {
      return 'Tip: After "Poproszę", feminine -a nouns shift to -ę: "Poproszę herbatę".';
    }
    if (/\bjestem (student|inżynier|programista)\b/.test(lower)) {
      return 'Tip: Professions after "Jestem" take the Instrumental (-em / -ą): e.g. "Jestem studentem".';
    }
    if (lower.includes('gdzie jest dworcu')) {
      return 'Tip: Use Nominative after "Gdzie jest": "Gdzie jest dworzec?"';
    }
    return undefined;
  }

  // Spanish gentle coaching
  if (/\b(soy|es) en (madrid|el centro|la estación|el museo)\b/.test(lower)) {
    return 'Tip: Always use "estar" (estoy / está) for physical locations, e.g. "Estoy en Madrid".';
  }
  if (/\bsoy un (ingeniero|profesor|estudiante|diseñador)\b/.test(lower)) {
    return 'Tip: Omit "un/una" before professions after "ser": say "Soy ingeniero".';
  }
  if (lower.includes('quiero un café') || lower.includes('quiero una')) {
    return 'Polite tip: In cafés, "Quisiera un café" sounds even warmer than "Quiero".';
  }
  return undefined;
}

function generatePolishReply(input: ChingoGenerationInput): ChingoGeneratedReply {
  const lower = input.transcript.toLowerCase();
  const correction = detectCorrection('pl', lower);
  const interruptPrefix = input.interruptedPrevious
    ? 'Okej, jasne, mów śmiało! '
    : '';
  const interruptTranslation = input.interruptedPrevious
    ? 'Okay, sure, go ahead! '
    : '';

  if (/(kaw|herbat|pierog|głod|jeść|pić|rachun|pysz|zamów)/.test(lower)) {
    return {
      text: `${interruptPrefix}Super wybór! Ja zawsze biorę czarną kawę i coś słodkiego. A lubisz bardziej espresso czy kawę z mlekiem?`,
      translation: `${interruptTranslation}Great choice! I always get a black coffee and something sweet. Do you prefer espresso or coffee with milk?`,
      correction,
      suggestedReplies: [
        'Wolę kawę z mlekiem.',
        'Poproszę jeszcze rachunek.',
        'Te pierogi są naprawdę pyszne!',
      ],
      detectedTopic: 'cafe',
    };
  }

  if (/(dworzec|tramwaj|bilet|stare miasto|kraków|warszaw|gdzie|prawo|lewo|hotel|muzeum)/.test(lower)) {
    return {
      text: `${interruptPrefix}Spokojnie, znam tu każdą ulicę! Idź prosto dwie minuty i skręć w prawo przy przystanku. Chcesz tam pójść pieszo czy tramwajem?`,
      translation: `${interruptTranslation}No worries, I know every street around here! Go straight for two minutes and turn right by the stop. Wanna walk or take the tram?`,
      correction,
      suggestedReplies: [
        'Chodźmy pieszo, jest ładna pogoda.',
        'Gdzie mogę kupić bilet na tramwaj?',
        'Dziękuję bardzo za pomoc!',
      ],
      detectedTopic: 'travel',
    };
  }

  if (/(woln|powoli|powtórz|nie rozumiem|jeszcze raz|słucham)/.test(lower)) {
    return {
      text: `${interruptPrefix}Jasne, będę mówił trochę wolniej! Powiedz mi tylko: co lubisz robić w wolnym czasie?`,
      translation: `${interruptTranslation}Sure, I'll speak a bit slower! Just tell me: what do you like doing in your free time?`,
      correction,
      suggestedReplies: [
        'Lubię słuchać muzyki i spacerować.',
        'Uczę się polskiego codziennie.',
        'W weekend spotykam się ze znajomymi.',
      ],
      detectedTopic: 'clarification',
    };
  }

  if (/(kim jesteś|ile masz lat|chingo|studiujesz|skąd jesteś|muzyk|sport|piłk)/.test(lower)) {
    return {
      text: `${interruptPrefix}Haha, mam dwadzieścia lat, studiuję informatykę w Krakowie i gram na gitarze po zajęciach. A ty czym się zajmujesz?`,
      translation: `${interruptTranslation}Haha, I'm twenty, studying computer science in Kraków and playing guitar after class. What do you do?`,
      correction,
      suggestedReplies: [
        'Pracuję w technologii i uczę się języków.',
        'Jestem studentem i lubię podróże.',
        'Fajnie! Jakiej muzyki słuchasz?',
      ],
      detectedTopic: 'persona',
    };
  }

  if (/(cześć|hej|siema|dzień dobry|dobrze|świetnie|super|ok)/.test(lower) && input.turnCount <= 2) {
    return {
      text: `${interruptPrefix}Cieszę się! Pogoda dzisiaj całkiem niezła, co nie? Masz jakieś plany na wieczór albo na weekend?`,
      translation: `${interruptTranslation}Glad to hear it! The weather's pretty nice today, right? Got any plans for tonight or the weekend?`,
      correction,
      suggestedReplies: [
        'Wieczorem idę na kolację.',
        'W weekend jadę zwiedzać muzeum.',
        'Jeszcze nie wiem, może pójdę na kawę.',
      ],
      detectedTopic: 'smalltalk',
    };
  }

  if (/(pa|na razie|do zobaczenia|dzięki|dziękuję|muszę kończyć|cześć)/.test(lower) && input.turnCount >= 3) {
    return {
      text: `${interruptPrefix}Jasne, super się rozmawiało! Ćwiczysz świetnie — zadzwoń znowu jutro, na razie!`,
      translation: `${interruptTranslation}Sure, it was awesome chatting! You're practicing great — call again tomorrow, see ya!`,
      correction,
      suggestedReplies: ['Do zobaczenia, Chingo!', 'Dzięki za rozmowę!'],
      detectedTopic: 'farewell',
    };
  }

  const fallbacks: ChingoGeneratedReply[] = [
    {
      text: `${interruptPrefix}O, ciekawie! Powiedz coś więcej — brzmisz po polsku coraz pewniej. Jak wyglądał twój wczorajszy dzień?`,
      translation: `${interruptTranslation}Oh, interesting! Tell me more — you're sounding more confident in Polish. How was your day yesterday?`,
      correction,
      suggestedReplies: [
        'Wczoraj byłem w pracy, a potem w kawiarni.',
        'Wczoraj zwiedzałem Stare Miasto.',
        'Było super, spotkałem się z przyjaciółmi.',
      ],
      detectedTopic: 'story',
    },
    {
      text: `${interruptPrefix}Rozumiem w stu procentach! A gdybyś mógł teraz polecieć w dowolne miejsce na świecie, dokąd byś pojechał?`,
      translation: `${interruptTranslation}I totally get it! And if you could fly anywhere in the world right now, where would you go?`,
      correction,
      suggestedReplies: [
        'Chciałbym pojechać do Hiszpanii.',
        'Poleciałbym do Krakowa albo Gdańska.',
        'Moim zdaniem góry są najlepsze!',
      ],
      detectedTopic: 'travel_dream',
    },
  ];

  return fallbacks[input.turnCount % fallbacks.length];
}

function generateSpanishReply(input: ChingoGenerationInput): ChingoGeneratedReply {
  const lower = input.transcript.toLowerCase();
  const correction = detectCorrection('es', lower);
  const interruptPrefix = input.interruptedPrevious
    ? '¡Ah, perdona, dime! '
    : '';
  const interruptTranslation = input.interruptedPrevious
    ? 'Oh, sorry, go ahead! '
    : '';

  if (/(café|cafe|leche|tostada|comer|beber|cuenta|tapas|desayun|pedir)/.test(lower)) {
    return {
      text: `${interruptPrefix}¡Buenísimo! Yo siempre pido un café con leche y una tostada con tomate. ¿Tú prefieres algo dulce o salado por la mañana?`,
      translation: `${interruptTranslation}Awesome! I always order a coffee with milk and toast with tomato. Do you prefer something sweet or savory in the morning?`,
      correction,
      suggestedReplies: [
        'Prefiero algo salado, como una tostada.',
        'Quisiera pedir la cuenta, por favor.',
        '¡Me encanta el café con leche!',
      ],
      detectedTopic: 'cafe',
    };
  }

  if (/(metro|estación|billete|museo|dónde|donde|derecha|izquierda|hotel|centro|viaj)/.test(lower)) {
    return {
      text: `${interruptPrefix}¡Tranquilo, me conozco el centro de memoria! Seguimos todo recto y giramos a la derecha. ¿Prefieres ir caminando o en metro?`,
      translation: `${interruptTranslation}Don't worry, I know downtown by heart! We go straight ahead and turn right. Would you rather walk or take the metro?`,
      correction,
      suggestedReplies: [
        'Vamos caminando, hace muy buen tiempo.',
        '¿Dónde está la estación de metro?',
        'Prefiero ir al museo primero.',
      ],
      detectedTopic: 'travel',
    };
  }

  if (/(despacio|lento|repetir|entiendo|otra vez)/.test(lower)) {
    return {
      text: `${interruptPrefix}¡Claro que sí, hablo un poco más despacio! Cuéntame, ¿qué te gusta hacer los fines de semana?`,
      translation: `${interruptTranslation}Of course, I'll speak a bit slower! Tell me, what do you like doing on weekends?`,
      correction,
      suggestedReplies: [
        'Me gusta escuchar música y caminar.',
        'Los sábados ceno con mis amigos.',
        'A veces visito un museo.',
      ],
      detectedTopic: 'clarification',
    };
  }

  if (/(quién eres|años|chingo|estudias|trabajas|música|musica|fútbol|futbol)/.test(lower)) {
    return {
      text: `${interruptPrefix}Jaja, pues tengo veinte años, estudio ingeniería en Madrid y toco la guitarra con unos colegas. ¿Y tú a qué te dedicas?`,
      translation: `${interruptTranslation}Haha, well I'm twenty, I study engineering in Madrid, and I play guitar with some friends. What do you do?`,
      correction,
      suggestedReplies: [
        'Trabajo en tecnología y aprendo idiomas.',
        'Soy estudiante y me encanta viajar.',
        '¡Qué guay! ¿Qué música te gusta?',
      ],
      detectedTopic: 'persona',
    };
  }

  if (/(hola|buenos|qué tal|que tal|bien|genial|guay)/.test(lower) && input.turnCount <= 2) {
    return {
      text: `${interruptPrefix}¡Qué bien! Oye, hace un día increíble hoy. ¿Tienes planes para esta noche o para el fin de semana?`,
      translation: `${interruptTranslation}Nice! Hey, it's an incredible day out today. Got any plans for tonight or the weekend?`,
      correction,
      suggestedReplies: [
        'Voy a cenar en el centro.',
        'El sábado quiero visitar un museo.',
        'Todavía no tengo planes.',
      ],
      detectedTopic: 'smalltalk',
    };
  }

  if (/(adiós|adios|hasta luego|nos vemos|gracias|chao)/.test(lower) && input.turnCount >= 3) {
    return {
      text: `${interruptPrefix}¡Genial hablar contigo! Vas mejorando un montón. ¡Llámame cuando quieras practicar otra vez, chao!`,
      translation: `${interruptTranslation}Awesome talking with you! You're improving tons. Call me whenever you want to practice again, bye!`,
      correction,
      suggestedReplies: ['¡Hasta luego, Chingo!', '¡Muchas gracias!'],
      detectedTopic: 'farewell',
    };
  }

  const fallbacks: ChingoGeneratedReply[] = [
    {
      text: `${interruptPrefix}¡Oye, qué interesante! Cuéntame un poco más — ¿qué hiciste ayer por la tarde?`,
      translation: `${interruptTranslation}Hey, how interesting! Tell me a bit more — what did you do yesterday afternoon?`,
      correction,
      suggestedReplies: [
        'Ayer visité el museo y me encantó.',
        'Estuve trabajando con mi equipo.',
        'Fui a tomar tapas para compartir.',
      ],
      detectedTopic: 'past_story',
    },
    {
      text: `${interruptPrefix}¡Totalmente de acuerdo! Por cierto, si pudieras viajar mañana a cualquier ciudad, ¿adónde irías?`,
      translation: `${interruptTranslation}Totally agree! By the way, if you could travel tomorrow to any city, where would you go?`,
      correction,
      suggestedReplies: [
        'Me gustaría viajar a Sevilla o Madrid.',
        'En mi opinión, prefiero la playa.',
        'Depende del tiempo y del equipo.',
      ],
      detectedTopic: 'travel_dream',
    },
  ];

  return fallbacks[input.turnCount % fallbacks.length];
}

export async function generateChingoReply(
  input: ChingoGenerationInput
): Promise<ChingoGeneratedReply> {
  // Optional live Gemini API upgrade if GEMINI_API_KEY is configured in environment
  const apiKey = process.env.GEMINI_API_KEY;
  if (apiKey) {
    try {
      const langName = input.languageCode === 'pl' ? 'Polish' : 'Spanish';
      const systemPrompt = `You are Chingo, a friendly, witty 20-year-old male university student and language partner speaking ${langName} at CEFR ${input.cefrLevel} (scenario: ${input.scenario}). Keep replies short (1-2 natural spoken sentences like a real phone call). ${
        input.interruptedPrevious
          ? 'The user just interrupted you mid-sentence—acknowledge briefly and naturally, then respond to what they said.'
          : ''
      } Return strict JSON: {"text": "...", "translation": "...", "correction": optional string, "suggestedReplies": ["...", "..."], "detectedTopic": "..."}.`;

      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${encodeURIComponent(
          apiKey
        )}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            contents: [
              {
                role: 'user',
                parts: [
                  {
                    text: `${systemPrompt}\nRecent history:\n${input.history
                      .slice(-4)
                      .map((h) => `${h.role}: ${h.text}`)
                      .join('\n')}\nUser said: "${input.transcript}"`,
                  },
                ],
              },
            ],
            generationConfig: {
              responseMimeType: 'application/json',
              temperature: 0.8,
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
          const parsed = JSON.parse(raw) as Partial<ChingoGeneratedReply>;
          if (parsed.text && parsed.translation) {
            return {
              text: parsed.text,
              translation: parsed.translation,
              correction: parsed.correction,
              suggestedReplies: Array.isArray(parsed.suggestedReplies)
                ? parsed.suggestedReplies.slice(0, 3)
                : [],
              detectedTopic: parsed.detectedTopic ?? 'conversation',
            };
          }
        }
      }
    } catch {
      // Seamless fallback to local Chingo engine
    }
  }

  return input.languageCode === 'pl'
    ? generatePolishReply(input)
    : generateSpanishReply(input);
}
