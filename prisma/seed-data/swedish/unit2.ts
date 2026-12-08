import type { SeedUnit } from '../types.js';
import { buildSwedishLesson } from './helpers.js';

export const swedishUnit2: SeedUnit = {
  id: 'sv-u2',
  order: 2,
  title: 'Everyday Life, Family & Home',
  description:
    'Master Swedish present-tense verbs, negation with "inte", definite endings (-en/-et), family vocabulary, and daily routines.',
  cefrLevel: 'A1',
  theme: 'Everyday',
  lessons: [
    buildSwedishLesson(2, {
      order: 1,
      title: 'Present Tense Verbs (-ar / -er / -r)',
      subtitle: 'One verb form for all subjects—no person conjugation!',
      theme: 'Everyday',
      estimatedMinutes: 10,
      xpReward: 25,
      lessonGuide: {
        title: 'Present Tense Verbs: Zero Conjugation by Person',
        paragraphs: [
          'Good news: Swedish verbs NEVER change based on who is doing the action! Unlike English (I work / he works) or Spanish, Swedish uses the exact same present-tense form for jag, du, han, hon, vi, ni, and de.',
          'Almost all Swedish present-tense verbs end in -r (usually -ar, -er, or -r): arbetar (work), läser (read), skriver (write), dricker (drink).',
        ],
        contrastPair: {
          title: 'Same Verb for Every Subject',
          left: {
            sentence: 'Jag arbetar i Stockholm.',
            explanation: '1st person singular uses "arbetar".',
          },
          right: {
            sentence: 'Hon och vi arbetar i Stockholm.',
            explanation: '3rd person singular and plural STILL use "arbetar"!',
          },
        },
        table: {
          caption: 'Core Present-Tense Verbs in This Lesson',
          headers: ['Infinitive', 'Present (All Subjects)', 'English'],
          rows: [
            ['att arbeta', 'arbetar', 'work / works'],
            ['att läsa', 'läser', 'read / reads'],
            ['att skriva', 'skriver', 'write / writes'],
            ['att dricka', 'dricker', 'drink / drinks'],
          ],
        },
        tip: 'Swedish has NO continuous "-ing" form: "Jag läser" means both "I read" and "I am reading".',
      },
      grammar: {
        title: 'No Verb Conjugation by Person!',
        summary: 'jag arbetar, du arbetar, vi arbetar, de arbetar—the verb stays identical!',
        explanation:
          'Unlike Spanish or Polish, Swedish verbs NEVER change based on I/you/we/they. Present tense simply ends in -r (pratar, läser, bor).',
        examples: [
          { target: 'Jag dricker kaffe och hon läser en bok.', translation: 'I drink coffee and she reads a book.', highlight: 'dricker' },
        ],
      },
      vocab: [
        {
          term: 'Arbetar',
          translation: 'Work / Works',
          phonetic: '/ˈarːbeːtar/',
          partOfSpeech: 'verb',
          exampleSentence: 'Vi arbetar på ett kontor.',
          exampleTranslation: 'We work in an office.',
        },
        {
          term: 'Läser',
          translation: 'Read / Reads',
          phonetic: '/ˈlɛːsɛr/',
          partOfSpeech: 'verb',
          exampleSentence: 'Han läser tidningen varje morgon.',
          exampleTranslation: 'He reads the newspaper every morning.',
        },
        {
          term: 'Skriver',
          translation: 'Write / Writes',
          phonetic: '/ˈskriːvɛr/',
          partOfSpeech: 'verb',
          exampleSentence: 'Jag skriver ett mejl nu.',
          exampleTranslation: 'I am writing an email now.',
        },
      ],
      mc: {
        prompt: 'Which sentence is grammatically accurate in Swedish?',
        instruction: 'Remember verbs do not change by subject',
        options: [
          'Vi läser en bok i dag.',
          'Vi läsen en bok i dag.',
          'Jag läs en bok.',
          'De läserar en bok.',
        ],
        correctAnswer: 'Vi läser en bok i dag.',
      },
      fill: {
        prompt: 'Complete with the present tense of "write":',
        targetText: 'Hon _____ ett meddelande till sin vän.',
        translation: 'She is writing a message to her friend.',
        correctAnswer: 'skriver',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "We work in Stockholm"',
        translation: 'We work in Stockholm',
        wordBank: ['Vi', 'arbetar', 'i', 'Stockholm', 'läser', 'bor'],
        correctAnswer: 'Vi arbetar i Stockholm',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match Swedish present-tense verbs',
        pairs: [
          { id: 'v1', left: 'arbetar', right: 'works' },
          { id: 'v2', left: 'läser', right: 'reads' },
          { id: 'v3', left: 'skriver', right: 'writes' },
          { id: 'v4', left: 'dricker', right: 'drinks' },
        ],
      },
    }),

    buildSwedishLesson(2, {
      order: 2,
      title: 'Saying "No" with Inte',
      subtitle: 'Placing "inte" right after the verb in main clauses',
      theme: 'Everyday',
      estimatedMinutes: 11,
      xpReward: 25,
      lessonGuide: {
        title: 'Negating Sentences with "Inte"',
        paragraphs: [
          'To make a statement negative in Swedish, use "inte" (not). Swedish has no helper verb like English "do/does"—you simply place "inte" directly AFTER the conjugated verb.',
          'For example, "Jag vet" (I know) becomes "Jag vet inte" (I do not know), and "Jag förstår" (I understand) becomes "Jag förstår inte". In yes/no questions, "inte" follows the subject: "Förstår du inte?"',
        ],
        contrastPair: {
          title: 'Positive vs. Negative Word Order',
          left: {
            sentence: 'Jag dricker kaffe.',
            explanation: 'Positive: Subject + Verb + Object.',
          },
          right: {
            sentence: 'Jag dricker inte kaffe.',
            explanation: 'Negative: Subject + Verb + inte + Object.',
          },
        },
        table: {
          caption: 'Placing "Inte" in Main Clauses',
          headers: ['Subject', 'Verb (Pos 2)', 'Negation', 'Rest', 'English'],
          rows: [
            ['Jag', 'vet', 'inte.', '—', 'I do not know.'],
            ['Jag', 'förstår', 'inte', 'ordet.', 'I do not understand the word.'],
            ['Jag', 'dricker', 'inte', 'mjölk.', 'I do not drink milk.'],
            ['Det', 'är', 'inte', 'svårt.', 'It is not difficult.'],
          ],
        },
        tip: 'Never put "inte" BEFORE the verb in a standard statement—"Jag inte vet" is incorrect in main clauses.',
      },
      grammar: {
        title: 'Negation Placement: Subject + Verb + Inte',
        summary: 'In standard main clauses, "inte" (not) goes directly AFTER the conjugated verb.',
        explanation:
          'English says "I do not understand", while Swedish drops "do" and puts "inte" after the verb: "Jag förstår inte." In questions: "Förstår du inte?"',
        examples: [
          { target: 'Jag dricker inte mjölk.', translation: 'I do not drink milk.', highlight: 'inte' },
          { target: 'Det är inte svårt.', translation: 'It is not difficult.', highlight: 'inte' },
        ],
      },
      vocab: [
        {
          term: 'Inte',
          translation: 'Not',
          phonetic: '/ˈɪnːtɛ/',
          partOfSpeech: 'adverb',
          exampleSentence: 'Jag vet inte.',
          exampleTranslation: 'I do not know.',
        },
        {
          term: 'Vet',
          translation: 'Know (a fact)',
          phonetic: '/veːt/',
          partOfSpeech: 'verb',
          exampleSentence: 'Vet du var bussen stannar?',
          exampleTranslation: 'Do you know where the bus stops?',
        },
        {
          term: 'Tycker om',
          translation: 'Like',
          phonetic: '/ˈtʏkːɛr ɔmː/',
          partOfSpeech: 'verb',
          exampleSentence: 'Jag tycker inte om regn.',
          exampleTranslation: 'I do not like rain.',
        },
      ],
      mc: {
        prompt: 'How do you say "I do not know" in Swedish?',
        instruction: 'Place "inte" after the verb',
        options: ['Jag vet inte.', 'Jag inte vet.', 'Inte jag vet.', 'Jag vet ej inte.'],
        correctAnswer: 'Jag vet inte.',
      },
      fill: {
        prompt: 'Negate the sentence cleanly:',
        targetText: 'Jag förstår _____ det här ordet.',
        translation: 'I do not understand this word.',
        correctAnswer: 'inte',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "I do not drink coffee"',
        translation: 'I do not drink coffee',
        wordBank: ['Jag', 'dricker', 'inte', 'kaffe', 'mjölk', 'vet'],
        correctAnswer: 'Jag dricker inte kaffe',
      },
      fourth: {
        kind: 'listening',
        prompt: 'Listen and write the negative sentence',
        audioText: 'Jag vet inte',
        phonetic: '/jɑːɡ veːt ˈɪnːtɛ/',
        correctAnswer: 'Jag vet inte',
        acceptedAnswers: ['Jag vet inte.', 'jag vet inte'],
      },
    }),

    buildSwedishLesson(2, {
      order: 3,
      title: 'Family & Close Friends',
      subtitle: 'Talking about parents, siblings, partners, and friends',
      theme: 'Culture',
      estimatedMinutes: 11,
      xpReward: 30,
      lessonGuide: {
        title: 'Talking About Your Family & Friends',
        paragraphs: [
          'Key family nouns in Swedish are: en familj (a family), mamma (mom), pappa (dad), en bror (a brother), en syster (a sister), en vän (a friend), and ett barn (a child).',
          'Notice that "ett barn" stays unchanged in the plural ("ett barn", "två barn"). To say where your family lives, combine "Min familj bor i + city" (My family lives in...).',
        ],
        contrastPair: {
          title: 'Singular vs. Unchanged Plural "Barn"',
          left: {
            sentence: 'De har ett barn.',
            explanation: 'Singular neuter: one child.',
          },
          right: {
            sentence: 'De har två barn.',
            explanation: 'Plural: "barn" does not add an ending!',
          },
        },
        table: {
          caption: 'Family & Friends Vocabulary',
          headers: ['Swedish', 'Gender', 'English'],
          rows: [
            ['en familj', 'en-word', 'a family'],
            ['mamma / pappa', 'en-words', 'mom / dad'],
            ['en bror', 'en-word', 'a brother'],
            ['en syster', 'en-word', 'a sister'],
            ['ett barn', 'ett-word', 'a child / children'],
          ],
        },
        tip: 'Note the pronunciation of "familj" (/faˈmɪlj/)—stress falls on the second syllable.',
      },
      grammar: {
        title: 'Irregular Plurals: Barn & Syskon',
        summary: 'Some family words like "ett barn" (child/children) and "ett syskon" stay unchanged in plural.',
        explanation:
          'Swedish uses "ett barn" for one child and "två barn" for two children. "Mamma" and "pappa" are warm everyday words for mom and dad.',
        examples: [
          { target: 'Jag har en syster och en bror.', translation: 'I have a sister and a brother.', highlight: 'syster' },
        ],
      },
      vocab: [
        {
          term: 'En familj',
          translation: 'A family',
          phonetic: '/ɛn faˈmɪlj/',
          partOfSpeech: 'noun',
          exampleSentence: 'Min familj bor i Malmö.',
          exampleTranslation: 'My family lives in Malmö.',
        },
        {
          term: 'En bror',
          translation: 'A brother',
          phonetic: '/ɛn bruːr/',
          partOfSpeech: 'noun',
          exampleSentence: 'Min bror heter Emil.',
          exampleTranslation: 'My brother’s name is Emil.',
        },
        {
          term: 'En syster',
          translation: 'A sister',
          phonetic: '/ɛn ˈsʏsːtɛr/',
          partOfSpeech: 'noun',
          exampleSentence: 'Har du en syster?',
          exampleTranslation: 'Do you have a sister?',
        },
      ],
      mc: {
        prompt: 'Which word means "sister" in Swedish?',
        instruction: 'Pick the matching family noun',
        options: ['en syster', 'en bror', 'en vän', 'ett barn'],
        correctAnswer: 'en syster',
      },
      fill: {
        prompt: 'Type the Swedish word for "family":',
        targetText: 'Hela min _____ bor i Uppsala.',
        translation: 'My whole family lives in Uppsala.',
        correctAnswer: 'familj',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "My brother lives in Malmö"',
        translation: 'My brother lives in Malmö',
        wordBank: ['Min', 'bror', 'bor', 'i', 'Malmö', 'syster'],
        correctAnswer: 'Min bror bor i Malmö',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match family members',
        pairs: [
          { id: 'f1', left: 'mamma', right: 'mom' },
          { id: 'f2', left: 'pappa', right: 'dad' },
          { id: 'f3', left: 'bror', right: 'brother' },
          { id: 'f4', left: 'syster', right: 'sister' },
        ],
      },
    }),

    buildSwedishLesson(2, {
      order: 4,
      title: 'Possessives: Min, Mitt & Mina',
      subtitle: 'Matching "my" and "your" to en, ett, and plural nouns',
      theme: 'Everyday',
      estimatedMinutes: 12,
      xpReward: 30,
      lessonGuide: {
        title: 'Matching "My" & "Your" to Noun Gender',
        paragraphs: [
          'In Swedish, possessive pronouns ("my", "your") change form to match the gender and number of the noun they describe. Use "min" before an en-word, "mitt" before an ett-word, and "mina" before any plural noun.',
          'The exact same pattern applies to "your": din (en), ditt (ett), dina (plural). Always check the noun’s gender first: "en nyckel" → "min nyckel"; "ett hus" → "mitt hus"; "nycklar" (plural) → "mina nycklar".',
        ],
        contrastPair: {
          title: 'En-word vs. Ett-word vs. Plural',
          left: {
            sentence: 'Här är min nyckel.',
            explanation: '"nyckel" (key) is an en-word, so "my key" = min nyckel.',
          },
          right: {
            sentence: 'Här är mitt hus och mina nycklar.',
            explanation: '"hus" is an ett-word (mitt hus), while "nycklar" is plural (mina nycklar).',
          },
        },
        table: {
          caption: 'Possessive Pronoun Agreement',
          headers: ['Pronoun', 'En-word (book)', 'Ett-word (house/table)', 'Plural (books)'],
          rows: [
            ['my', 'min bok', 'mitt bord / mitt hus', 'mina böcker'],
            ['your (sg.)', 'din bok', 'ditt bord / ditt hus', 'dina böcker'],
          ],
        },
        tip: 'Think of the "-tt" in "mitt" and "ditt" as matching the "-tt" in "ett"!',
      },
      grammar: {
        title: 'Min / Mitt / Mina (My) & Din / Ditt / Dina (Your)',
        summary: 'Use "min" for en-words, "mitt" for ett-words, and "mina" for plurals.',
        explanation:
          'Possessive pronouns agree with the noun’s gender/number: "min nyckel" (en), "mitt hus" (ett), "mina vänner" (plural).',
        examples: [
          { target: 'Det här är mitt rum.', translation: 'This is my room.', highlight: 'mitt' },
          { target: 'Var är mina nycklar?', translation: 'Where are my keys?', highlight: 'mina' },
        ],
      },
      vocab: [
        {
          term: 'Min / Mitt',
          translation: 'My (en / ett)',
          phonetic: '/mɪn / mɪtː/',
          partOfSpeech: 'pronoun',
          exampleSentence: 'Det är min telefon.',
          exampleTranslation: 'That is my phone.',
        },
        {
          term: 'En nyckel',
          translation: 'A key',
          phonetic: '/ɛn ˈnʏkːɛl/',
          partOfSpeech: 'noun',
          exampleSentence: 'Här är min nyckel.',
          exampleTranslation: 'Here is my key.',
        },
        {
          term: 'Ett hus',
          translation: 'A house',
          phonetic: '/ɛt hʉːs/',
          partOfSpeech: 'noun',
          exampleSentence: 'Vårt hus ligger nära parken.',
          exampleTranslation: 'Our house is near the park.',
        },
      ],
      mc: {
        prompt: 'Since "hus" is an ett-word, how do you say "my house"?',
        instruction: 'Match the possessive pronoun to ett-gender',
        options: ['mitt hus', 'min hus', 'mina hus', 'ett mitt hus'],
        correctAnswer: 'mitt hus',
      },
      fill: {
        prompt: 'Complete with "min", "mitt", or "mina" (vänner = plural friends):',
        targetText: 'Det här är _____ vänner från skolan.',
        translation: 'These are my friends from school.',
        correctAnswer: 'mina',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Here is my key"',
        translation: 'Here is my key',
        wordBank: ['Här', 'är', 'min', 'nyckel', 'mitt', 'hus'],
        correctAnswer: 'Här är min nyckel',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Pair possessives with noun types',
        pairs: [
          { id: 'po1', left: 'min bok', right: 'my book (en)' },
          { id: 'po2', left: 'mitt bord', right: 'my table (ett)' },
          { id: 'po3', left: 'mina böcker', right: 'my books (plural)' },
          { id: 'po4', left: 'ditt hus', right: 'your house (ett)' },
        ],
      },
    }),

    buildSwedishLesson(2, {
      order: 5,
      title: 'Definite Nouns: -en & -et Suffixes',
      subtitle: 'How Swedish attaches "the" to the end of a word!',
      theme: 'Everyday',
      estimatedMinutes: 12,
      xpReward: 30,
      lessonGuide: {
        title: 'Definite vs. Indefinite Nouns in Swedish (-en / -et)',
        paragraphs: [
          'Just as English uses "a/an" for something general or unfamiliar and "the" for a particular thing you already have in mind, Swedish distinguishes indefinite and definite nouns. The big twist: Swedish glues "the" onto the END of the noun as a suffix!',
          'En-words attach -en (or -n if ending in a vowel): en bok (a book) → boken (the book); en lägenhet → lägenheten (the apartment). Ett-words attach -et (or -t if ending in a vowel): ett hus (a house) → huset (the house); ett kök → köket (the kitchen); ett bord → bordet (the table).',
        ],
        contrastPair: {
          title: 'Indefinite ("a/an") vs. Definite ("the")',
          left: {
            sentence: 'Jag vill ha ett äpple.',
            explanation: 'I do not see a specific apple—I just feel hungry for any apple.',
          },
          right: {
            sentence: 'Jag vill ha äpplet.',
            explanation: 'I am choosing the specific apple that I see right in front of me!',
          },
        },
        table: {
          caption: 'Swedish Definite & Indefinite Forms Side-by-Side',
          headers: ['Singular Indefinite', 'Singular Definite', 'Plural Indefinite', 'Plural Definite'],
          rows: [
            ['en bok (a book)', 'boken (the book)', 'böcker (books)', 'böckerna (the books)'],
            ['ett hus (a house)', 'huset (the house)', 'hus (houses)', 'husen (the houses)'],
            ['ett kök (a kitchen)', 'köket (the kitchen)', 'kök (kitchens)', 'köken (the kitchens)'],
            ['ett äpple (an apple)', 'äpplet (the apple)', 'äpplen (apples)', 'äpplena (the apples)'],
          ],
        },
        tip: 'Notice that when a noun already ends in a vowel like "kaffe" or "äpple", you simply add -t (kaffet, äpplet) instead of -et.',
      },
      grammar: {
        title: 'Attached Definite Article (-en / -et)',
        summary: 'Instead of putting "the" before a noun, Swedish glues -en (or -n) / -et (or -t) to the end!',
        explanation:
          'en stol (a chair) → stolen (the chair); en kaffe → kaffet/kaffen (wait: en bok → boken); ett hus (a house) → huset (the house); ett äpple → äpplet.',
        examples: [
          { target: 'Kaffet är varmt och bullen är färsk.', translation: 'The coffee is hot and the bun is fresh.', highlight: 'bullen' },
        ],
      },
      vocab: [
        {
          term: 'Lägenheten',
          translation: 'The apartment',
          phonetic: '/ˈlɛːɡɛnˌheːtɛn/',
          partOfSpeech: 'noun',
          exampleSentence: 'Lägenheten har två rum och kök.',
          exampleTranslation: 'The apartment has two rooms and a kitchen.',
        },
        {
          term: 'Köket',
          translation: 'The kitchen',
          phonetic: '/ˈɕøːkɛt/',
          partOfSpeech: 'noun',
          exampleSentence: 'Vi lagar mat i köket.',
          exampleTranslation: 'We cook food in the kitchen.',
        },
        {
          term: 'Bordet',
          translation: 'The table',
          phonetic: '/ˈbuːɖɛt/',
          partOfSpeech: 'noun',
          exampleSentence: 'Boken ligger på bordet.',
          exampleTranslation: 'The book is on the table.',
        },
      ],
      mc: {
        prompt: 'What is the definite form ("the house") of "ett hus"?',
        instruction: 'Attach the neuter definite suffix',
        options: ['huset', 'husen', 'det hus', 'husa'],
        correctAnswer: 'huset',
      },
      fill: {
        prompt: 'Make "ett kök" definite ("the kitchen"):',
        targetText: 'Kaffet står i _____.',
        translation: 'The coffee is in the kitchen.',
        correctAnswer: 'köket',
        acceptedAnswers: ['köket', 'koket'],
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "The book is on the table"',
        translation: 'The book is on the table',
        wordBank: ['Boken', 'ligger', 'på', 'bordet', 'köket', 'en'],
        correctAnswer: 'Boken ligger på bordet',
      },
      fourth: {
        kind: 'listening',
        prompt: 'Listen and type the definite phrase',
        audioText: 'Lägenheten har ett stort kök',
        phonetic: '/ˈlɛːɡɛnˌheːtɛn hɑːr ɛt stuːʈ ɕøːk/',
        correctAnswer: 'Lägenheten har ett stort kök',
        acceptedAnswers: ['Lagenheten har ett stort kok'],
      },
    }),

    buildSwedishLesson(2, {
      order: 6,
      title: 'Rooms & Furnishing Your Home',
      subtitle: 'Describing your apartment, bedroom, sofa, and window',
      theme: 'Everyday',
      estimatedMinutes: 11,
      xpReward: 30,
      lessonGuide: {
        title: 'Rooms, Furniture & "Det finns"',
        paragraphs: [
          'To describe what exists in a room or city, Swedish uses the phrase "Det finns..." (There is / There are). Unlike English, "Det finns" never changes between singular and plural!',
          'In this lesson you learn four core home nouns: ett sovrum (a bedroom), ett kök (a kitchen), ett fönster (a window), and en soffa (a sofa). Combine them with "Det finns": "Det finns två fönster i sovrummet."',
        ],
        contrastPair: {
          title: 'Singular vs. Plural with "Det finns"',
          left: {
            sentence: 'Det finns en soffa i vardagsrummet.',
            explanation: '"There is a sofa..." uses "Det finns".',
          },
          right: {
            sentence: 'Det finns två fönster i sovrummet.',
            explanation: '"There are two windows..." ALSO uses "Det finns"!',
          },
        },
        table: {
          caption: 'Home & Furniture Essentials',
          headers: ['Swedish', 'Definite ("the")', 'English'],
          rows: [
            ['ett sovrum', 'sovrummet', 'bedroom / the bedroom'],
            ['ett kök', 'köket', 'kitchen / the kitchen'],
            ['ett fönster', 'fönstret', 'window / the window'],
            ['en soffa', 'soffan', 'sofa / the sofa'],
          ],
        },
        tip: 'Notice "ett fönster" drops the "-e-" before adding "-et": fönstret (the window).',
      },
      grammar: {
        title: 'There is / There are with "Det finns"',
        summary: 'Use "Det finns..." for both singular "there is" and plural "there are".',
        explanation:
          'Swedish uses "Det finns" regardless of whether one or ten things exist: "Det finns en soffa i vardagsrummet."',
        examples: [
          { target: 'Det finns två fönster i sovrummet.', translation: 'There are two windows in the bedroom.', highlight: 'Det finns' },
        ],
      },
      vocab: [
        {
          term: 'Ett sovrum',
          translation: 'A bedroom',
          phonetic: '/ɛt ˈsoːvrɵm/',
          partOfSpeech: 'noun',
          exampleSentence: 'Mitt sovrum är lugnt och ljust.',
          exampleTranslation: 'My bedroom is quiet and bright.',
        },
        {
          term: 'Ett fönster',
          translation: 'A window',
          phonetic: '/ɛt ˈfœnːstɛr/',
          partOfSpeech: 'noun',
          exampleSentence: 'Öppna fönstret, tack!',
          exampleTranslation: 'Open the window, please!',
        },
        {
          term: 'En soffa',
          translation: 'A sofa',
          phonetic: '/ɛn ˈsɔfːa/',
          partOfSpeech: 'noun',
          exampleSentence: 'Vi sitter i soffan på kvällen.',
          exampleTranslation: 'We sit on the sofa in the evening.',
        },
      ],
      mc: {
        prompt: 'How do you say "There is a sofa in the living room"?',
        instruction: 'Use "Det finns"',
        options: [
          'Det finns en soffa i vardagsrummet.',
          'Det heter en soffa.',
          'Här bor en soffa.',
          'Det är finns soffa.',
        ],
        correctAnswer: 'Det finns en soffa i vardagsrummet.',
      },
      fill: {
        prompt: 'Complete "There are two windows":',
        targetText: 'Det _____ två fönster i köket.',
        translation: 'There are two windows in the kitchen.',
        correctAnswer: 'finns',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "My bedroom is quiet"',
        translation: 'My bedroom is quiet',
        wordBank: ['Mitt', 'sovrum', 'är', 'lugnt', 'min', 'soffa'],
        correctAnswer: 'Mitt sovrum är lugnt',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match home & furniture words',
        pairs: [
          { id: 'r1', left: 'sovrum', right: 'bedroom' },
          { id: 'r2', left: 'kök', right: 'kitchen' },
          { id: 'r3', left: 'fönster', right: 'window' },
          { id: 'r4', left: 'soffa', right: 'sofa' },
        ],
      },
    }),

    buildSwedishLesson(2, {
      order: 7,
      title: 'Adjectives & Agreement (Stor / Stort / Stora)',
      subtitle: 'Describing objects, rooms, and people accurately',
      theme: 'Everyday',
      estimatedMinutes: 12,
      xpReward: 30,
      lessonGuide: {
        title: 'How Swedish Adjectives Agree with Nouns',
        paragraphs: [
          'In Swedish, adjectives change ending to match the noun they describe. With indefinite en-words, use the base form ("en stor kopp", "en ny stol"). With indefinite ett-words, add -t ("ett stort bord", "ett nytt hus").',
          'With ALL plural nouns (and after definite words), add -a ("två stora bullar"). Notice "ny" (new) doubles its t in the neuter form: ny → nytt! And "liten" (small) is irregular: en liten kopp, ett litet hus.',
        ],
        contrastPair: {
          title: 'En-word vs. Ett-word Adjective Ending',
          left: {
            sentence: 'Lägenheten är stor och ljus.',
            explanation: '"lägenhet" is an en-word, so adjectives stay in base form (stor, ljus).',
          },
          right: {
            sentence: 'Huset är stort och nytt.',
            explanation: '"hus" is an ett-word, so adjectives add -t (stort, nytt).',
          },
        },
        table: {
          caption: 'Adjective Agreement Forms',
          headers: ['Base (en-word)', 'Neuter (ett-word)', 'Plural', 'English'],
          rows: [
            ['stor', 'stort', 'stora', 'big / large'],
            ['liten', 'litet', 'små', 'small / little'],
            ['ny', 'nytt', 'nya', 'new'],
            ['billig / dyr', 'billigt / dyrt', 'billiga / dyra', 'cheap / expensive'],
          ],
        },
        tip: 'Watch out for "liten" (small)—its plural form is completely different: "små" (två små katter)!',
      },
      grammar: {
        title: 'Adjective Endings: Base / -t / -a',
        summary: 'Adjectives take no ending for en-words (stor), -t for ett-words (stort), and -a for plurals/definite (stora).',
        explanation:
          'en stor kopp (a big cup), ett stort hus (a big house), två stora bullar (two big buns). The same rule applies after "är": "Huset är stort."',
        examples: [
          { target: 'Ett nytt bord och en ny stol.', translation: 'A new table and a new chair.', highlight: 'nytt' },
        ],
      },
      vocab: [
        {
          term: 'Stor / Stort',
          translation: 'Big / Large',
          phonetic: '/stuːr / stuːʈ/',
          partOfSpeech: 'adjective',
          exampleSentence: 'Göteborg är en stor stad.',
          exampleTranslation: 'Gothenburg is a big city.',
        },
        {
          term: 'Liten / Litet',
          translation: 'Small / Little',
          phonetic: '/ˈliːtɛn / ˈliːtɛt/',
          partOfSpeech: 'adjective',
          exampleSentence: 'Vi bor i ett litet hus.',
          exampleTranslation: 'We live in a small house.',
        },
        {
          term: 'Billig / Dyr',
          translation: 'Cheap / Expensive',
          phonetic: '/ˈbɪlːɪɡ / dyːr/',
          partOfSpeech: 'adjective',
          exampleSentence: 'Kaffet här är ganska billigt.',
          exampleTranslation: 'The coffee here is fairly cheap.',
        },
      ],
      mc: {
        prompt: 'Since "bord" is an ett-word, how do you say "a big table"?',
        instruction: 'Add the neuter -t ending to "stor"',
        options: ['ett stort bord', 'ett stor bord', 'ett stora bord', 'en stort bord'],
        correctAnswer: 'ett stort bord',
      },
      fill: {
        prompt: 'Adjust "ny" (new) for neuter "ett hus":',
        targetText: 'De har ett _____ hus.',
        translation: 'They have a new house.',
        correctAnswer: 'nytt',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "The apartment is big and bright"',
        translation: 'The apartment is big and bright',
        wordBank: ['Lägenheten', 'är', 'stor', 'och', 'ljus', 'stort'],
        correctAnswer: 'Lägenheten är stor och ljus',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match adjective opposites',
        pairs: [
          { id: 'a1', left: 'stor', right: 'big' },
          { id: 'a2', left: 'liten', right: 'small' },
          { id: 'a3', left: 'billig', right: 'cheap' },
          { id: 'a4', left: 'dyr', right: 'expensive' },
        ],
      },
    }),

    buildSwedishLesson(2, {
      order: 8,
      title: 'Colors & Everyday Clothing',
      subtitle: 'Describing jackets, sweaters, and favorite colors',
      theme: 'Shopping',
      estimatedMinutes: 11,
      xpReward: 30,
      lessonGuide: {
        title: 'Colors & Saying What You Are Wearing',
        paragraphs: [
          'To say what you are wearing in Swedish, use the phrasal verb "har på mig" (literally "have on me"): "Jag har på mig en svart jacka."',
          'Color adjectives follow the same -t (ett) and -a (plural) agreement rule: röd/rött/röda (red), grön/grönt/gröna (green), blå/blått/blå (blue). Note that "svart" (black) ends in -t already, so it stays "svart" for ett-words too!',
        ],
        contrastPair: {
          title: 'En-word vs. Ett-word Color',
          left: {
            sentence: 'Jag har på mig en grön tröja.',
            explanation: '"tröja" (sweater) is an en-word -> "grön".',
          },
          right: {
            sentence: 'Han äter ett grönt äpple.',
            explanation: '"äpple" (apple) is an ett-word -> "grönt".',
          },
        },
        table: {
          caption: 'Colors & Clothing',
          headers: ['Color (en / ett / pl)', 'English', 'Clothing Noun', 'English'],
          rows: [
            ['röd / rött / röda', 'red', 'en jacka', 'a jacket'],
            ['blå / blått / blå', 'blue', 'en tröja', 'a sweater'],
            ['grön / grönt / gröna', 'green', 'skor (plural)', 'shoes'],
            ['svart / svart / svarta', 'black', 'har på mig', 'am wearing'],
          ],
        },
        tip: 'Notice "blå" doubles the t in neuter ("ett blått hus"), just like "ny → nytt"!',
      },
      grammar: {
        title: 'Color Adjectives Follow the Same -t / -a Rule',
        summary: 'en blå jacka, ett blått paraply, två blåa/blå skor.',
        explanation:
          'Colors behave just like regular adjectives: röd/rött (red), grön/grönt (green), svart/svart (black stays svart in ett!).',
        examples: [
          { target: 'Jag har på mig en blå tröja.', translation: 'I am wearing a blue sweater.', highlight: 'blå' },
        ],
      },
      vocab: [
        {
          term: 'En jacka',
          translation: 'A jacket',
          phonetic: '/ɛn ˈjakːa/',
          partOfSpeech: 'noun',
          exampleSentence: 'Ta på dig en varm jacka!',
          exampleTranslation: 'Put on a warm jacket!',
        },
        {
          term: 'En tröja',
          translation: 'A sweater',
          phonetic: '/ɛn ˈtrœjːa/',
          partOfSpeech: 'noun',
          exampleSentence: 'Den gröna tröjan är mjuk.',
          exampleTranslation: 'The green sweater is soft.',
        },
        {
          term: 'Skor',
          translation: 'Shoes',
          phonetic: '/skuːr/',
          partOfSpeech: 'noun',
          exampleSentence: 'Mina nya skor är bekväma.',
          exampleTranslation: 'My new shoes are comfortable.',
        },
      ],
      mc: {
        prompt: 'How do you say "I am wearing a black jacket"?',
        instruction: 'Choose the natural clothing sentence',
        options: [
          'Jag har på mig en svart jacka.',
          'Jag bor i en svart jacka.',
          'Jag heter svart jacka.',
          'Ett svart jacka är på.',
        ],
        correctAnswer: 'Jag har på mig en svart jacka.',
      },
      fill: {
        prompt: 'Complete with the Swedish word for "green" (ett äpple -> grönt):',
        targetText: 'Han äter ett _____ äpple.',
        translation: 'He is eating a green apple.',
        correctAnswer: 'grönt',
        acceptedAnswers: ['grönt', 'gront'],
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "My new shoes are blue"',
        translation: 'My new shoes are blue',
        wordBank: ['Mina', 'nya', 'skor', 'är', 'blå', 'min'],
        correctAnswer: 'Mina nya skor är blå',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match Swedish colors',
        pairs: [
          { id: 'co1', left: 'röd', right: 'red' },
          { id: 'co2', left: 'blå', right: 'blue' },
          { id: 'co3', left: 'grön', right: 'green' },
          { id: 'co4', left: 'svart', right: 'black' },
        ],
      },
    }),

    buildSwedishLesson(2, {
      order: 9,
      title: 'Morning & Evening Daily Routines',
      subtitle: 'Waking up, eating breakfast, and going to sleep',
      theme: 'Everyday',
      estimatedMinutes: 12,
      xpReward: 30,
      lessonGuide: {
        title: 'Daily Routines & Time-First V2 Inversion',
        paragraphs: [
          'When describing your daily routine—vaknar (wake up), äter frukost (eat breakfast), läser (read), sover (sleep)—you will often start sentences with a time phrase like "På morgonen" (in the morning) or "På kvällen" (in the evening).',
          'Remember the V2 rule! Whenever a time phrase takes slot 1, the verb stays in slot 2 and the subject jumps to slot 3: "På morgonen vaknar jag" (NOT "På morgonen jag vaknar").',
        ],
        contrastPair: {
          title: 'Subject-First vs. Time-First',
          left: {
            sentence: 'Jag vaknar klockan sju.',
            explanation: 'Subject (Jag) in slot 1, verb (vaknar) in slot 2.',
          },
          right: {
            sentence: 'På morgonen vaknar jag tidigt.',
            explanation: 'Time (På morgonen) in slot 1 -> verb (vaknar) stays in slot 2!',
          },
        },
        table: {
          caption: 'Daily Routine Phrases',
          headers: ['Time / Slot 1', 'Verb (Slot 2)', 'Subject (Slot 3)', 'Rest', 'English'],
          rows: [
            ['På morgonen', 'vaknar', 'jag', 'tidigt.', 'In the morning I wake up early.'],
            ['Klockan sju', 'äter', 'jag', 'frukost.', 'At seven I eat breakfast.'],
            ['På kvällen', 'läser', 'jag', 'en bok.', 'In the evening I read a book.'],
            ['Varje natt', 'sover', 'jag', 'åtta timmar.', 'Every night I sleep eight hours.'],
          ],
        },
        tip: 'Mastering V2 inversion after "på morgonen / i dag / i går" is the single fastest way to sound natural in Swedish!',
      },
      grammar: {
        title: 'Time-First Inversion (V2 Reminder!)',
        summary: 'Start with time? Flip subject & verb: "På morgonen äter jag frukost."',
        explanation:
          'When "På morgonen" (In the morning) takes slot 1, the verb "äter" MUST stay in slot 2, pushing "jag" to slot 3.',
        examples: [
          { target: 'Klockan sju vaknar jag.', translation: 'At seven o’clock I wake up.', highlight: 'vaknar jag' },
        ],
      },
      vocab: [
        {
          term: 'Vaknar',
          translation: 'Wake up',
          phonetic: '/ˈvɑːknar/',
          partOfSpeech: 'verb',
          exampleSentence: 'Jag vaknar klockan sju.',
          exampleTranslation: 'I wake up at seven.',
        },
        {
          term: 'Frukost',
          translation: 'Breakfast',
          phonetic: '/ˈfrɵkːɔst/',
          partOfSpeech: 'noun',
          exampleSentence: 'Vad äter du till frukost?',
          exampleTranslation: 'What do you eat for breakfast?',
        },
        {
          term: 'Sover',
          translation: 'Sleep / Sleeps',
          phonetic: '/ˈsoːvɛr/',
          partOfSpeech: 'verb',
          exampleSentence: 'Jag sover åtta timmar varje natt.',
          exampleTranslation: 'I sleep eight hours every night.',
        },
      ],
      mc: {
        prompt: 'Which sentence correctly applies V2 inversion after a time phrase?',
        instruction: 'Keep the verb in position 2',
        options: [
          'På morgonen äter jag frukost.',
          'På morgonen jag äter frukost.',
          'Jag på morgonen äter frukost.',
          'Äter på morgonen jag frukost.',
        ],
        correctAnswer: 'På morgonen äter jag frukost.',
      },
      fill: {
        prompt: 'Complete with the verb for "wake up":',
        targetText: 'Varje dag _____ jag klockan sju.',
        translation: 'Every day I wake up at seven.',
        correctAnswer: 'vaknar',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "In the evening I read a book"',
        translation: 'In the evening I read a book',
        wordBank: ['På', 'kvällen', 'läser', 'jag', 'en', 'bok'],
        correctAnswer: 'På kvällen läser jag en bok',
      },
      fourth: {
        kind: 'pronunciation',
        prompt: 'Describe your morning routine aloud',
        targetText: 'På morgonen vaknar jag tidigt och äter frukost',
        translation: 'In the morning I wake up early and eat breakfast',
        phonetic: '/poː ˈmɔrːɔnɛn ˈvɑːknar jɑːɡ ˈtiːdɪt ɔ ˈɛːtɛr ˈfrɵkːɔst/',
      },
    }),

    buildSwedishLesson(2, {
      order: 10,
      title: 'Unit 2 Checkpoint: Life at Home',
      subtitle: 'Dialogue combining family, home, adjectives, and V2 inversion',
      theme: 'Everyday',
      estimatedMinutes: 14,
      xpReward: 40,
      lessonGuide: {
        title: 'Unit 2 Review: Describing Home & Everyday Life',
        paragraphs: [
          'In Unit 2 you learned present-tense verbs (all subjects take the same -r form), placing "inte" after the verb, definite noun suffixes (-en/-et), possessives (min/mitt/mina), and adjective agreement (mysig / mysigt).',
          'Before starting the Unit 2 Checkpoint dialogue, review these three useful home expressions: "lagar mat" (cook food), "tillsammans" (together), and "mysig/mysigt" (cozy).',
        ],
        contrastPair: {
          title: 'En-word vs. Ett-word "Mysig"',
          left: {
            sentence: 'Lägenheten är mysig.',
            explanation: '"lägenhet" is an en-word -> "mysig".',
          },
          right: {
            sentence: 'Köket är mysigt.',
            explanation: '"kök" is an ett-word -> "mysigt".',
          },
        },
        table: {
          caption: 'Unit 2 Checkpoint Expressions',
          headers: ['Swedish', 'Meaning', 'Example'],
          rows: [
            ['lagar mat', 'cook food', 'Vi lagar mat tillsammans.'],
            ['tillsammans', 'together', 'Vi bor tillsammans.'],
            ['mysig / mysigt', 'cozy', 'Köket är jättemysigt!'],
            ['inte ensam', 'not alone', 'Jag bor inte ensam.'],
          ],
        },
        tip: '"Mysig" is one of the warmest words in Swedish—used for rooms, cafés, evenings, and sweaters!',
      },
      grammar: {
        title: 'A1.2 Consolidation',
        summary: 'You can now describe your home, family, routines, and negate sentences with "inte".',
        explanation:
          'Combine definite suffixes (-en/-et), possessives (min/mitt/mina), and V2 word order smoothly in natural conversation.',
        examples: [
          { target: 'I mitt kök dricker vi inte te på morgonen.', translation: 'In my kitchen we do not drink tea in the morning.', highlight: 'dricker vi inte' },
        ],
      },
      vocab: [
        {
          term: 'Lagar mat',
          translation: 'Cook / Cooks food',
          phonetic: '/ˈlɑːɡar mɑːt/',
          partOfSpeech: 'verb',
          exampleSentence: 'På kvällen lagar vi mat tillsammans.',
          exampleTranslation: 'In the evening we cook food together.',
        },
        {
          term: 'Tillsammans',
          translation: 'Together',
          phonetic: '/tɪlˈsamːans/',
          partOfSpeech: 'adverb',
          exampleSentence: 'Vi bor tillsammans i en lägenhet.',
          exampleTranslation: 'We live together in an apartment.',
        },
        {
          term: 'Mysig / Mysigt',
          translation: 'Cozy',
          phonetic: '/ˈmyːsɪɡ / ˈmyːsɪt/',
          partOfSpeech: 'adjective',
          exampleSentence: 'Ditt vardagsrum är jättemysigt!',
          exampleTranslation: 'Your living room is super cozy!',
        },
      ],
      mc: {
        prompt: 'Which adjective form agrees with "ett hus"?',
        instruction: 'Use the neuter -t form',
        options: ['ett mysigt hus', 'ett mysig hus', 'en mysigt hus', 'ett mysiga hus'],
        correctAnswer: 'ett mysigt hus',
      },
      fill: {
        prompt: 'Type the Swedish word for "together":',
        targetText: 'Jag och min syster lagar mat _____.',
        translation: 'My sister and I cook food together.',
        correctAnswer: 'tillsammans',
      },
      third: {
        kind: 'dialogue_builder',
        prompt: 'Visit Astrid’s apartment in Uppsala',
        correctAnswer: 'köket|inte',
        dialogueLines: [
          {
            id: 'u2c-1',
            speaker: 'Astrid',
            avatarColor: '#4F46E5',
            avatarInitials: 'AS',
            text: 'Välkommen hem till mig! Här är vardagsrummet och _____.',
            translation: 'Welcome to my place! Here is the living room and the kitchen.',
            isBlank: true,
            blankAnswer: 'köket',
            blankOptions: ['köket', 'kök', 'nyckel'],
          },
          {
            id: 'u2c-2',
            speaker: 'Du',
            avatarColor: '#FF6B4A',
            avatarInitials: 'DU',
            text: 'Jättemysigt! Bor du ensam här?',
            translation: 'Super cozy! Do you live alone here?',
          },
          {
            id: 'u2c-3',
            speaker: 'Astrid',
            avatarColor: '#4F46E5',
            avatarInitials: 'AS',
            text: 'Nej, jag bor _____ ensam—min bror bor här också.',
            translation: 'No, I do not live alone—my brother lives here too.',
            isBlank: true,
            blankAnswer: 'inte',
            blankOptions: ['inte', 'tillsammans', 'halv'],
          },
        ],
      },
      fourth: {
        kind: 'pronunciation',
        prompt: 'Describe your home aloud in Swedish',
        targetText: 'Min lägenhet är inte stor, men köket är mysigt',
        translation: 'My apartment is not big, but the kitchen is cozy',
        phonetic: '/mɪn ˈlɛːɡɛnheːt æːr ˈɪnːtɛ stuːr mɛn ˈɕøːkɛt æːr ˈmyːsɪt/',
      },
    }),
  ],
};
