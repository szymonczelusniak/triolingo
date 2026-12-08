import { describe, expect, it, beforeEach, afterEach } from 'vitest';
import {
  evaluateBossTurn,
  evaluateErrorChallenge,
  evaluateWritingHeuristic,
  getBossById,
  getErrorChallengeById,
} from '../server/src/challenges.js';

describe('Challenges Engine (Writing, Boss Fights & Error Detection)', () => {
  const prevApiKey = process.env.GEMINI_API_KEY;

  beforeEach(() => {
    delete process.env.GEMINI_API_KEY;
  });

  afterEach(() => {
    if (prevApiKey !== undefined) {
      process.env.GEMINI_API_KEY = prevApiKey;
    } else {
      delete process.env.GEMINI_API_KEY;
    }
  });

  it('scores writing letters via length, keywords, and punctuation', () => {
    const empty = evaluateWritingHeuristic({
      text: '   ',
      minWords: 15,
      requiredKeywords: ['hola', 'gracias'],
      languageName: 'Spanish',
    });
    expect(empty.writingScore).toBe(0);
    expect(empty.matchedKeywords).toEqual([]);

    const strong = evaluateWritingHeuristic({
      text: 'Hola amigo! Me llamo Ana y quiero reservar una mesa para dos personas. Muchas gracias por su ayuda hoy.',
      minWords: 15,
      requiredKeywords: ['hola', 'gracias'],
      languageName: 'Spanish',
    });
    expect(strong.writingScore).toBe(100);
    expect(strong.matchedKeywords).toEqual(['hola', 'gracias']);

    const partial = evaluateWritingHeuristic({
      text: 'Hola solo cinco palabras',
      minWords: 15,
      requiredKeywords: ['hola', 'gracias'],
      languageName: 'Spanish',
    });
    expect(partial.writingScore).toBeGreaterThan(20);
    expect(partial.writingScore).toBeLessThan(80);
    expect(partial.matchedKeywords).toEqual(['hola']);
  });

  it('evaluates Boss Fight turns across keywords, politeness, patience, win and loss conditions', async () => {
    const boss = getBossById('boss-es-market');
    expect(boss).toBeDefined();
    if (!boss) return;

    // Strong polite negotiation hitting multiple required keywords reaches >= 75 and wins
    const winRes = await evaluateBossTurn(boss, {
      message:
        'Buenos días Don Carlos, quisiera esta taza por favor. ¿Me puede hacer un descuento a veinte euros? ¡Muchas gracias!',
      history: [],
      turnNumber: 1,
      matchedKeywordsSoFar: [],
      currentPatience: 100,
      currentGoalProgress: 10,
    });

    expect(winRes.allMatchedKeywords).toEqual(
      expect.arrayContaining(['quisiera', 'por favor', 'descuento', 'veinte', 'gracias'])
    );
    expect(winRes.breakdown.keywordScore).toBe(100);
    expect(winRes.breakdown.politenessScore).toBe(88);
    expect(winRes.goalProgress).toBeGreaterThanOrEqual(75);
    expect(winRes.status).toBe('won');
    expect(winRes.xpEarned).toBe(boss.xpReward);

    // Weak / abrupt turn at maxTurns loses
    const lossRes = await evaluateBossTurn(boss, {
      message: 'No.',
      history: [],
      turnNumber: boss.maxTurns,
      matchedKeywordsSoFar: [],
      currentPatience: 40,
      currentGoalProgress: 20,
    });

    expect(lossRes.matchedKeywords).toEqual([]);
    expect(lossRes.patience).toBeLessThan(40);
    expect(lossRes.status).toBe('lost');
    expect(lossRes.xpEarned).toBe(10);
  });

  it('grades Error-Detection Challenges for accuracy, fixes, and false-positive penalties', () => {
    const challenge = getErrorChallengeById('err-es-1');
    expect(challenge).toBeDefined();
    if (!challenge) return;

    const errorSpans = challenge.spans.filter((s) => s.isError);
    const cleanSpan = challenge.spans.find((s) => !s.isError);
    expect(errorSpans.length).toBeGreaterThanOrEqual(3);
    expect(cleanSpan).toBeDefined();

    // Perfect detection + exact fixes
    const perfect = evaluateErrorChallenge(
      challenge,
      errorSpans.map((s) => ({ spanId: s.id, proposedFix: s.expectedFix ?? '' }))
    );
    expect(perfect.score).toBe(100);
    expect(perfect.foundErrors).toBe(errorSpans.length);
    expect(perfect.fixedCount).toBe(errorSpans.length);
    expect(perfect.falsePositives).toBe(0);
    expect(perfect.xpEarned).toBe(challenge.xpReward);

    // Flagging a non-error span incurs a false-positive penalty
    const withFalsePositive = evaluateErrorChallenge(challenge, [
      ...errorSpans.map((s) => ({ spanId: s.id, proposedFix: s.expectedFix ?? '' })),
      ...(cleanSpan ? [{ spanId: cleanSpan.id, proposedFix: 'wrong edit' }] : []),
    ]);
    expect(withFalsePositive.falsePositives).toBe(1);
    expect(withFalsePositive.score).toBeLessThan(100);
  });
});
