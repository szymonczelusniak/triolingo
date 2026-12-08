import { describe, expect, it } from 'vitest';
import { generateChingoReply, getChingoOpening } from '../server/src/chingo.js';

describe('Chingo 20yo Conversational Partner Engine', () => {
  it('generates scenario-aware openings with custom nickname and personality', () => {
    const esCafe = getChingoOpening('es', 'cafe', 'slang', 'Mateo');
    expect(esCafe.text).toContain('Mateo');
    expect(esCafe.text).toContain('cafetería');
    expect(esCafe.text).toContain('pasada');
    expect(esCafe.suggestedReplies.length).toBeGreaterThanOrEqual(2);

    const plTravel = getChingoOpening('pl', 'travel', 'coach', 'Chingo');
    expect(plTravel.text).toContain('tramwaj');
    expect(plTravel.text).toContain('krok po kroku');
    expect(plTravel.translation).toBeTruthy();
  });

  it('acknowledges user barge-in / interruption naturally', async () => {
    const esInterrupted = await generateChingoReply({
      languageCode: 'es',
      scenario: 'casual',
      cefrLevel: 'A1',
      transcript: 'Espera, quiero un café con leche',
      interruptedPrevious: true,
      turnCount: 1,
      history: [],
    });
    expect(esInterrupted.text).toContain('perdona');
    expect(esInterrupted.detectedTopic).toBe('cafe');

    const plInterrupted = await generateChingoReply({
      languageCode: 'pl',
      scenario: 'casual',
      cefrLevel: 'A1',
      transcript: 'Gdzie jest dworzec główny?',
      interruptedPrevious: true,
      turnCount: 1,
      history: [],
    });
    expect(plInterrupted.text).toContain('mów śmiało');
    expect(plInterrupted.detectedTopic).toBe('travel');
  });

  it('provides gentle inline grammar coaching without breaking conversation', async () => {
    const plReply = await generateChingoReply({
      languageCode: 'pl',
      scenario: 'cafe',
      cefrLevel: 'A1',
      transcript: 'Poproszę kawa z mlekiem',
      interruptedPrevious: false,
      turnCount: 1,
      history: [],
    });
    expect(plReply.correction).toContain('kawę');

    const esReply = await generateChingoReply({
      languageCode: 'es',
      scenario: 'travel',
      cefrLevel: 'A1',
      transcript: 'Soy en Madrid ahora',
      interruptedPrevious: false,
      turnCount: 1,
      history: [],
    });
    expect(esReply.correction).toContain('estar');

    const svOpening = getChingoOpening('sv', 'cafe');
    expect(svOpening.text).toContain('Södermalm');

    const svReply = await generateChingoReply({
      languageCode: 'sv',
      scenario: 'casual',
      cefrLevel: 'A1',
      transcript: 'Jag vill att lära mig kaffe och fika',
      interruptedPrevious: true,
      turnCount: 1,
      history: [],
    });
    expect(svReply.text).toContain('förlåt');
    expect(svReply.correction).toContain('att');
  });
});
