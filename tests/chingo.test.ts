import { afterEach, describe, expect, it, vi } from 'vitest';
import { generateChingoOpening, generateChingoReply } from '../server/src/chingo.js';

describe('Chingo Dynamic Gemini 3.5 Flash Lite Engine', () => {
  const originalKey = process.env.GEMINI_API_KEY;
  const originalModel = process.env.GEMINI_MODEL;
  const originalTestGemini = process.env.CHINGO_TEST_GEMINI;

  afterEach(() => {
    vi.restoreAllMocks();
    if (originalKey === undefined) delete process.env.GEMINI_API_KEY;
    else process.env.GEMINI_API_KEY = originalKey;
    if (originalModel === undefined) delete process.env.GEMINI_MODEL;
    else process.env.GEMINI_MODEL = originalModel;
    if (originalTestGemini === undefined) delete process.env.CHINGO_TEST_GEMINI;
    else process.env.CHINGO_TEST_GEMINI = originalTestGemini;
  });

  it('calls gemini-3.5-flash-lite with full multi-turn history and any target language', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite';
    process.env.CHINGO_TEST_GEMINI = 'true';

    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      json: async () => ({
        candidates: [
          {
            content: {
              parts: [
                {
                  text: JSON.stringify({
                    text: '¡Ah perdona! Claro, me encanta hablar de astrofísica contigo. ¿Qué planeta te fascina más?',
                    translation:
                      'Oh sorry! Sure, I love talking about astrophysics with you. Which planet fascinates you most?',
                    correction: null,
                    suggestedReplies: ['Me fascina Marte.', 'Prefiero Júpiter.'],
                    detectedTopic: 'astrophysics',
                  }),
                },
              ],
            },
          },
        ],
      }),
    });
    vi.stubGlobal('fetch', fetchMock);

    const reply = await generateChingoReply({
      courseName: 'Spanish',
      languageCode: 'es',
      scenario: 'free',
      cefrLevel: 'B1',
      personality: 'banter',
      nickname: 'Chingo',
      transcript: 'Quiero hablar de astrofísica y agujeros negros',
      interruptedPrevious: true,
      interruptedChingoText: '¡Hola! ¿Qué tal...',
      turnCount: 2,
      history: [
        { role: 'chingo', text: '¡Hola! ¿Qué tal el día?' },
        { role: 'user', text: 'Bien, estudiando ciencia.' },
      ],
    });

    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [calledUrl, calledInit] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(calledUrl).toContain('models/gemini-3.5-flash-lite:generateContent');
    const body = JSON.parse(String(calledInit.body));
    expect(body.systemInstruction.parts[0].text).toContain('Spanish');
    expect(body.contents.length).toBe(3);
    expect(body.contents[2].parts[0].text).toContain('INTERRUPTED');

    expect(reply.engine).toBe('gemini-3.5-flash-lite');
    expect(reply.detectedTopic).toBe('astrophysics');
    expect(reply.text).toContain('astrofísica');
  });

  it('generates dynamic openings via Gemini 3.5 Flash Lite for any imported language', async () => {
    process.env.GEMINI_API_KEY = 'test-key';
    process.env.GEMINI_MODEL = 'gemini-3.5-flash-lite';
    process.env.CHINGO_TEST_GEMINI = 'true';

    vi.stubGlobal(
      'fetch',
      vi.fn().mockResolvedValue({
        ok: true,
        json: async () => ({
          candidates: [
            {
              content: {
                parts: [
                  {
                    text: JSON.stringify({
                      text: 'Salut ! C’est Mateo. Tu fais quoi de beau aujourd’hui ?',
                      translation: "Hey! It's Mateo. What are you up to today?",
                      suggestedReplies: ['Salut Mateo ! Ça va bien.'],
                      detectedTopic: 'greeting',
                    }),
                  },
                ],
              },
            },
          ],
        }),
      })
    );

    const opening = await generateChingoOpening({
      courseName: 'French',
      languageCode: 'fr',
      scenario: 'casual',
      cefrLevel: 'A2',
      personality: 'slang',
      nickname: 'Mateo',
    });

    expect(opening.engine).toBe('gemini-3.5-flash-lite');
    expect(opening.text).toContain('Mateo');
  });

  it('falls back cleanly when GEMINI_API_KEY is unset', async () => {
    delete process.env.GEMINI_API_KEY;

    const opening = await generateChingoOpening({
      courseName: 'Polish',
      languageCode: 'pl',
      scenario: 'casual',
      cefrLevel: 'A1',
      nickname: 'Chingo',
    });
    expect(opening.engine).toBe('local-fallback');
    expect(opening.text).toContain('Chingo');

    const interrupted = await generateChingoReply({
      courseName: 'Spanish',
      languageCode: 'es',
      scenario: 'free',
      cefrLevel: 'A1',
      transcript: 'Hablemos de música',
      interruptedPrevious: true,
      turnCount: 1,
      history: [],
    });
    expect(interrupted.engine).toBe('local-fallback');
    expect(interrupted.text).toContain('perdona');
  });
});
