import type { SeedCourse } from './types.js';

/**
 * Starter Course Template (German A1 example).
 * Duplicate this file, customize IDs/content, and register it in `prisma/seed.ts`
 * OR paste the JSON form directly into Triolingo's Library -> "Course Template & Import" modal.
 */
export const courseTemplate: SeedCourse = {
  id: 'course-de',
  code: 'de',
  name: 'German',
  nativeName: 'Deutsch',
  flagEmoji: '🇩🇪',
  speechLocale: 'de-DE',
  description:
    'Starter template course for German speakers-in-training: café greetings, polite requests, and travel basics.',
  diacritics: ['ä', 'ö', 'ü', 'ß', 'Ä', 'Ö', 'Ü'],
  units: [
    {
      id: 'de-u1',
      order: 1,
      title: 'Berlin Café & Greetings',
      description: 'Greet locals politely and order your morning coffee in Berlin.',
      cefrLevel: 'A1',
      theme: 'Travel',
      lessons: [
        {
          id: 'de-u1-l1',
          order: 1,
          title: 'Polite Ordering with "Ich hätte gern"',
          subtitle: 'Saying hello and ordering coffee naturally',
          theme: 'Dining',
          estimatedMinutes: 10,
          xpReward: 25,
          cefrLevel: 'A1',
          grammarNotes: [
            {
              id: 'de-gn-1',
              title: 'Polite Requests with "Ich hätte gern"',
              summary: '"Ich hätte gern..." (I would like) sounds warmer than "Ich will".',
              explanation:
                'Use "Ich hätte gern + Accusative" in cafés and bakeries. Masculine nouns shift from "ein" to "einen" (einen Kaffee).',
              cefrLevel: 'A1',
              examples: [
                {
                  target: 'Guten Morgen, ich hätte gern einen Kaffee.',
                  translation: 'Good morning, I would like a coffee.',
                  highlight: 'einen Kaffee',
                },
              ],
            },
          ],
          vocabulary: [
            {
              id: 'de-v1',
              term: 'Guten Morgen',
              translation: 'Good morning',
              phonetic: '/ˈɡuːtn̩ ˈmɔʁɡn̩/',
              partOfSpeech: 'phrase',
              exampleSentence: 'Guten Morgen, wie geht es Ihnen?',
              exampleTranslation: 'Good morning, how are you?',
            },
            {
              id: 'de-v2',
              term: 'Ich hätte gern',
              translation: 'I would like',
              phonetic: '/ɪç ˈhɛtə ɡɛʁn/',
              partOfSpeech: 'phrase',
              exampleSentence: 'Ich hätte gern einen Tee mit Zitrone.',
              exampleTranslation: 'I would like a tea with lemon.',
            },
            {
              id: 'de-v3',
              term: 'Die Rechnung',
              translation: 'The bill',
              phonetic: '/diː ˈʁɛçnʊŋ/',
              partOfSpeech: 'noun',
              exampleSentence: 'Die Rechnung, bitte.',
              exampleTranslation: 'The bill, please.',
            },
          ],
          exercises: [
            {
              id: 'de-u1-l1-e1',
              order: 1,
              type: 'multiple_choice',
              prompt: 'How do you politely order a coffee in German?',
              instruction: 'Choose the most natural café phrase',
              options: [
                'Ich hätte gern einen Kaffee, bitte.',
                'Ich bin ein Kaffee.',
                'Wo ist der Kaffee?',
                'Guten Abend, Rechnung.',
              ],
              correctAnswer: 'Ich hätte gern einen Kaffee, bitte.',
              grammarNoteId: 'de-gn-1',
              audioText: 'Ich hätte gern einen Kaffee, bitte.',
            },
            {
              id: 'de-u1-l1-e2',
              order: 2,
              type: 'fill_blank',
              prompt: 'Complete the polite request (remember masculine Accusative):',
              instruction: 'Type "einen"',
              targetText: 'Ich hätte gern _____ Kaffee mit Milch.',
              translation: 'I would like a coffee with milk.',
              correctAnswer: 'einen',
              acceptedAnswers: ['einen'],
              grammarNoteId: 'de-gn-1',
              diacriticHelpers: ['ä', 'ö', 'ü', 'ß'],
            },
            {
              id: 'de-u1-l1-e3',
              order: 3,
              type: 'matching_pairs',
              prompt: 'Match German café basics',
              instruction: 'Pair each term',
              correctAnswer: 'matched',
              pairs: [
                { id: 'dp1', left: 'Guten Morgen', right: 'Good morning' },
                { id: 'dp2', left: 'Bitte', right: 'Please' },
                { id: 'dp3', left: 'Die Rechnung', right: 'The bill' },
                { id: 'dp4', left: 'Danke schön', right: 'Thank you very much' },
              ],
            },
          ],
        },
      ],
    },
  ],
};
