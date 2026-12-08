import { describe, expect, it } from 'vitest';
import {
  extractMatchedVocabulary,
  findLexiconSegments,
  type KnownWordStatus,
  type VocabularyItemDTO,
} from '../packages/shared/src/index.js';

function makeVocab(
  id: string,
  term: string,
  translation: string,
  knownStatus: KnownWordStatus
): VocabularyItemDTO {
  return {
    id,
    courseId: 'course-es',
    lessonId: 'es-u1-l2',
    term,
    translation,
    phonetic: '/test/',
    partOfSpeech: 'phrase',
    exampleSentence: term,
    exampleTranslation: translation,
    audioLang: 'es-ES',
    srsState: null,
    knownStatus,
  };
}

describe('Lexicon Discovery Matcher (First-Time vs Learning)', () => {
  const vocab = [
    makeVocab('v1', '¡Buenos días!', 'Good morning!', 'learning'),
    makeVocab('v2', 'el andén', 'the platform', 'unseen'),
    makeVocab('v3', 'la salida', 'the exit', 'unseen'),
    makeVocab('v4', 'en', 'in / on', 'known'),
  ];

  it('matches multi-word phrases and Unicode boundaries without matching inside other words', () => {
    const segments = findLexiconSegments(
      '¡Buenos días! Busco el andén y la salida por favor.',
      vocab
    );

    const matched = segments.filter((s) => s.vocab);
    expect(matched.map((m) => m.vocab!.id)).toEqual(['v1', 'v2', 'v3']);
    // Must not falsely match `"en"` inside `"andén"`
    expect(matched.some((m) => m.vocab?.id === 'v4')).toBe(false);
  });

  it('strips outer Spanish punctuation when term appears inside longer sentence', () => {
    const segments = findLexiconSegments('Hola, buenos días amigo.', vocab);
    expect(segments.some((s) => s.vocab?.id === 'v1')).toBe(true);
  });

  it('filters extracted items strictly by unseen vs learning status for popups vs decorations', () => {
    const texts = ['¡Buenos días! ¿Dónde está el andén?'];
    const unseenOnly = extractMatchedVocabulary(texts, vocab, 'unseen');
    const learningOnly = extractMatchedVocabulary(texts, vocab, 'learning');

    expect(unseenOnly.map((v) => v.id)).toEqual(['v2']);
    expect(learningOnly.map((v) => v.id)).toEqual(['v1']);
  });
});
