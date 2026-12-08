import type { SeedCourse } from './types.js';
import { swedishUnit1 } from './swedish/unit1.js';
import { swedishUnit2 } from './swedish/unit2.js';
import { swedishUnit3 } from './swedish/unit3.js';
import { swedishUnit4 } from './swedish/unit4.js';
import { swedishUnit5 } from './swedish/unit5.js';

export const swedishCourse: SeedCourse = {
  id: 'course-sv',
  code: 'sv',
  name: 'Swedish',
  nativeName: 'Svenska',
  flagEmoji: '🇸🇪',
  speechLocale: 'sv-SE',
  description:
    'Complete CEFR A1 Swedish pathway (A1.1 to A1.5): 5 units and 50 lessons covering greetings, fika, V2 word order, en/ett, city transit, health, past stories, and Swedish culture.',
  diacritics: ['å', 'ä', 'ö', 'Å', 'Ä', 'Ö'],
  units: [
    swedishUnit1,
    swedishUnit2,
    swedishUnit3,
    swedishUnit4,
    swedishUnit5,
  ],
};
