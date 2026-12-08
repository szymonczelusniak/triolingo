import type { SeedUnit } from '../types.js';
import { buildSwedishLesson } from './helpers.js';

export const swedishUnit4: SeedUnit = {
  id: 'sv-u4',
  order: 4,
  title: 'Work, Health & Future Plans',
  description:
    'Talk about your job and hobbies, use frequency adverbs accurately, book appointments, handle health/pharmacy visits, and make plans with "ska".',
  cefrLevel: 'A1',
  theme: 'Business',
  lessons: [
    buildSwedishLesson(4, {
      order: 1,
      title: 'Jobs & Workplaces (No "En" for Professions)',
      subtitle: 'Saying what you do for a living in Swedish',
      theme: 'Business',
      estimatedMinutes: 11,
      xpReward: 30,
      lessonGuide: {
        title: 'Professions in Swedish: Drop "En / Ett"!',
        paragraphs: [
          'When stating your profession, nationality, or role after "är" (am/is) or "jobbar som" (work as), Swedish OMITS the indefinite article "en/ett". Say "Jag är lärare" (I am a teacher) or "Jag jobbar som ingenjör" (I work as an engineer).',
          'You only add "en/ett" back if you include an adjective describing the person: "Hon är en duktig läkare" (She is a skilled doctor). Key workplace nouns: ett kontor (an office) and en kollega (a colleague).',
        ],
        contrastPair: {
          title: 'Bare Profession vs. Profession with Adjective',
          left: {
            sentence: 'Jag är lärare.',
            explanation: 'No adjective -> NO "en" before the profession!',
          },
          right: {
            sentence: 'Jag är en glad lärare.',
            explanation: 'With an adjective ("glad"), bring back "en".',
          },
        },
        table: {
          caption: 'Work & Professions Vocabulary',
          headers: ['Swedish', 'English', 'Swedish', 'English'],
          rows: [
            ['lärare', 'teacher', 'ett kontor', 'an office'],
            ['läkare', 'doctor', 'en kollega', 'a colleague'],
            ['ingenjör', 'engineer', 'jobbar som', 'work as'],
          ],
        },
        tip: 'Notice "jobbar" (everyday) and "arbetar" (slightly more formal) both mean "work".',
      },
      grammar: {
        title: 'Omit "En/Ett" Before Professions!',
        summary: 'Say "Jag är ingenjör" or "Hon är läkare"—NOT "Jag är en ingenjör".',
        explanation:
          'Just like Spanish, Swedish drops the indefinite article before professions, nationalities, and roles unless modified by an adjective ("Jag är en glad lärare").',
        examples: [
          { target: 'Jag jobbar som designer i Stockholm.', translation: 'I work as a designer in Stockholm.', highlight: 'som designer' },
        ],
      },
      vocab: [
        {
          term: 'Jobbar som',
          translation: 'Work as',
          phonetic: '/ˈjɔbːar sɔmː/',
          partOfSpeech: 'verb',
          exampleSentence: 'Jag jobbar som programmerare.',
          exampleTranslation: 'I work as a programmer.',
        },
        {
          term: 'Ett kontor',
          translation: 'An office',
          phonetic: '/ɛt kɔnˈtuːr/',
          partOfSpeech: 'noun',
          exampleSentence: 'Mitt kontor ligger i city.',
          exampleTranslation: 'My office is located downtown.',
        },
        {
          term: 'En kollega',
          translation: 'A colleague',
          phonetic: '/ɛn kɔˈleːɡa/',
          partOfSpeech: 'noun',
          exampleSentence: 'Mina kollegor är väldigt hjälpsamma.',
          exampleTranslation: 'My colleagues are very helpful.',
        },
      ],
      mc: {
        prompt: 'How do you naturally say "I am a teacher" in Swedish?',
        instruction: 'Remember the article rule for professions',
        options: [
          'Jag är lärare.',
          'Jag är en lärare.',
          'Jag heter lärare.',
          'Jag bor lärare.',
        ],
        correctAnswer: 'Jag är lärare.',
      },
      fill: {
        prompt: 'Complete "I work as an engineer":',
        targetText: 'Jag jobbar _____ ingenjör.',
        translation: 'I work as an engineer.',
        correctAnswer: 'som',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "I work at an office with nice colleagues"',
        translation: 'I work at an office with nice colleagues',
        wordBank: ['Jag', 'jobbar', 'på', 'ett', 'kontor', 'med', 'trevliga', 'kollegor'],
        correctAnswer: 'Jag jobbar på ett kontor med trevliga kollegor',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match workplace Swedish terms',
        pairs: [
          { id: 'jb1', left: 'lärare', right: 'teacher' },
          { id: 'jb2', left: 'läkare', right: 'doctor' },
          { id: 'jb3', left: 'kontor', right: 'office' },
          { id: 'jb4', left: 'kollega', right: 'colleague' },
        ],
      },
    }),

    buildSwedishLesson(4, {
      order: 2,
      title: 'Hobbies & Free Time (Gillar att...)',
      subtitle: 'Expressing what you enjoy doing after work',
      theme: 'Culture',
      estimatedMinutes: 11,
      xpReward: 30,
      lessonGuide: {
        title: 'Talking About Hobbies with "Gillar att..."',
        paragraphs: [
          'To say what you like doing in your free time ("på fritiden"), use "Jag gillar att + infinitive" or "Jag tycker om att + infinitive". Unlike modal verbs (kan/vill/måste), preference verbs KEEP "att" before the second verb!',
          'Common hobby phrases include: "att resa" (to travel), "att läsa" (to read), "att träna" (to work out), "att spela gitarr" (to play guitar), and "att lyssna på musik" (to listen to music).',
        ],
        contrastPair: {
          title: 'Modal Verb (No "att") vs. Preference Verb (Keep "att")',
          left: {
            sentence: 'Jag vill resa.',
            explanation: 'Modal "vill" skips "att".',
          },
          right: {
            sentence: 'Jag gillar att resa.',
            explanation: 'Regular verb "gillar" keeps "att" before "resa"!',
          },
        },
        table: {
          caption: 'Free-Time Activities',
          headers: ['Swedish', 'English', 'Example'],
          rows: [
            ['fritid (på fritiden)', 'free time (in free time)', 'Vad gör du på fritiden?'],
            ['träna', 'work out / train', 'Hon tränar tre gånger i veckan.'],
            ['lyssna på', 'listen to', 'Jag tycker om att lyssna på poddar.'],
            ['resa / spela gitarr', 'travel / play guitar', 'Jag gillar att resa.'],
          ],
        },
        tip: 'Remember "lyssna på" always pairs with the preposition "på" (listen ON/to music).',
      },
      grammar: {
        title: '"Gillar att + Infinitive" / "Tycker om att + Infinitive"',
        summary: 'Use "att" before an infinitive after regular verbs like "gillar" and "älskar".',
        explanation:
          'Unlike modals (kan/vill/ska), preference verbs keep "att" before the action: "Jag gillar att laga mat" or "Jag tycker om att lyssna på musik."',
        examples: [
          { target: 'På fritiden gillar jag att träna och resa.', translation: 'In my free time I like to work out and travel.', highlight: 'gillar jag att' },
        ],
      },
      vocab: [
        {
          term: 'Fritid',
          translation: 'Free time / Leisure',
          phonetic: '/ˈfriːtiːd/',
          partOfSpeech: 'noun',
          exampleSentence: 'Vad gör du på fritiden?',
          exampleTranslation: 'What do you do in your free time?',
        },
        {
          term: 'Lyssnar på',
          translation: 'Listen to',
          phonetic: '/ˈlʏsːnar poː/',
          partOfSpeech: 'verb',
          exampleSentence: 'Jag lyssnar ofta på svensk musik.',
          exampleTranslation: 'I often listen to Swedish music.',
        },
        {
          term: 'Tränar',
          translation: 'Work out / Train',
          phonetic: '/ˈtrɛːnar/',
          partOfSpeech: 'verb',
          exampleSentence: 'Hon tränar tre gånger i veckan.',
          exampleTranslation: 'She works out three times a week.',
        },
      ],
      mc: {
        prompt: 'How do you ask "What do you do in your free time?"',
        instruction: 'Pick the natural hobby question',
        options: [
          'Vad gör du på fritiden?',
          'Var ligger fritiden?',
          'Hur mycket kostar fritid?',
          'Vad heter din fritid?',
        ],
        correctAnswer: 'Vad gör du på fritiden?',
      },
      fill: {
        prompt: 'Complete with the infinitive marker "att":',
        targetText: 'Jag tycker om _____ lyssna på poddar.',
        translation: 'I like to listen to podcasts.',
        correctAnswer: 'att',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "I like to travel and read"',
        translation: 'I like to travel and read',
        wordBank: ['Jag', 'gillar', 'att', 'resa', 'och', 'läsa', 'kan'],
        correctAnswer: 'Jag gillar att resa och läsa',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match hobby verbs',
        pairs: [
          { id: 'hb1', left: 'träna', right: 'work out' },
          { id: 'hb2', left: 'resa', right: 'travel' },
          { id: 'hb3', left: 'lyssna på', right: 'listen to' },
          { id: 'hb4', left: 'spela gitarr', right: 'play guitar' },
        ],
      },
    }),

    buildSwedishLesson(4, {
      order: 3,
      title: 'Frequency Adverbs: Alltid, Ofta & Aldrig',
      subtitle: 'How often you do things—and exact V2 placement',
      theme: 'Everyday',
      estimatedMinutes: 12,
      xpReward: 30,
      lessonGuide: {
        title: 'Sentence Adverbs: Always After the Verb (Just Like "Inte"!)',
        paragraphs: [
          'Frequency adverbs—alltid (always), ofta (often), ibland (sometimes), and aldrig (never)—are "sentence adverbs" (satsadverbial). In a standard subject-first main clause, they go directly AFTER the conjugated verb, in the exact same slot as "inte"!',
          'Say "Jag dricker alltid te" (NOT "Jag alltid dricker te"). Note that "ibland" can also be placed in slot 1 for emphasis, triggering V2 inversion: "Ibland går vi på bio."',
        ],
        contrastPair: {
          title: 'English vs. Swedish Adverb Placement',
          left: {
            sentence: 'Jag dricker alltid kaffe.',
            explanation: 'Verb ("dricker") comes BEFORE "alltid" in Swedish!',
          },
          right: {
            sentence: 'Ibland går vi på bio.',
            explanation: 'If "Ibland" starts the sentence, V2 keeps "går" in slot 2.',
          },
        },
        table: {
          caption: 'Frequency Adverbs & Word Order',
          headers: ['Slot 1', 'Slot 2 (Verb)', 'Adverb', 'Rest', 'English'],
          rows: [
            ['Jag', 'tar', 'alltid', 'bussen.', 'I always take the bus.'],
            ['Vi', 'äter', 'ofta', 'lunch klockan tolv.', 'We often eat lunch at twelve.'],
            ['Ibland', 'går', 'vi', 'på bio.', 'Sometimes we go to the cinema.'],
            ['Jag', 'glömmer', 'aldrig', 'mina nycklar.', 'I never forget my keys.'],
          ],
        },
        tip: 'Whenever you learn a new sentence adverb (inte, alltid, ofta, aldrig, faktiskt), remember: Subject → Verb → Adverb!',
      },
      grammar: {
        title: 'Sentence Adverbs Go Right After the Verb (Same Spot as "Inte"!)',
        summary: 'alltid (always), ofta (often), ibland (sometimes), sällan (rarely), aldrig (never) follow the verb.',
        explanation:
          'Just like "inte", frequency adverbs sit right after the verb in main clauses: "Jag dricker alltid kaffe" / "Hon kommer aldrig för sent."',
        examples: [
          { target: 'Vi äter ofta lunch klockan tolv.', translation: 'We often eat lunch at twelve.', highlight: 'ofta' },
        ],
      },
      vocab: [
        {
          term: 'Alltid',
          translation: 'Always',
          phonetic: '/ˈalːtɪd/',
          partOfSpeech: 'adverb',
          exampleSentence: 'Jag tar alltid bussen till jobbet.',
          exampleTranslation: 'I always take the bus to work.',
        },
        {
          term: 'Ibland',
          translation: 'Sometimes',
          phonetic: '/ɪˈbland/',
          partOfSpeech: 'adverb',
          exampleSentence: 'Ibland går vi på bio på söndagar.',
          exampleTranslation: 'Sometimes we go to the cinema on Sundays.',
        },
        {
          term: 'Aldrig',
          translation: 'Never',
          phonetic: '/ˈalːdrɪɡ/',
          partOfSpeech: 'adverb',
          exampleSentence: 'Han dricker aldrig kaffe på kvällen.',
          exampleTranslation: 'He never drinks coffee in the evening.',
        },
      ],
      mc: {
        prompt: 'Where does "alltid" belong in "Jag ___ dricker ___ te"?',
        instruction: 'Place sentence adverbs right after the conjugated verb',
        options: [
          'Jag dricker alltid te.',
          'Jag alltid dricker te.',
          'Alltid jag dricker te.',
          'Jag dricker te aldrig alltid.',
        ],
        correctAnswer: 'Jag dricker alltid te.',
      },
      fill: {
        prompt: 'Type the Swedish word for "never":',
        targetText: 'Jag glömmer _____ mina nycklar.',
        translation: 'I never forget my keys.',
        correctAnswer: 'aldrig',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Sometimes we go to the cinema"',
        translation: 'Sometimes we go to the cinema',
        wordBank: ['Ibland', 'går', 'vi', 'på', 'bio', 'alltid'],
        correctAnswer: 'Ibland går vi på bio',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match frequency adverbs',
        pairs: [
          { id: 'fr1', left: 'alltid', right: 'always' },
          { id: 'fr2', left: 'ofta', right: 'often' },
          { id: 'fr3', left: 'ibland', right: 'sometimes' },
          { id: 'fr4', left: 'aldrig', right: 'never' },
        ],
      },
    }),

    buildSwedishLesson(4, {
      order: 4,
      title: 'Making Weekend Plans with "Ska"',
      subtitle: 'Talking about future intentions, cinema, and dinner',
      theme: 'Culture',
      estimatedMinutes: 12,
      xpReward: 35,
      lessonGuide: {
        title: 'Expressing Future Plans with "Ska + Infinitive"',
        paragraphs: [
          'To talk about what you are going to do tomorrow ("i morgon") or this weekend ("i helgen"), use the modal verb "ska" + the bare infinitive (without "att"): "Jag ska träffa min syster."',
          'Because "ska" is a modal verb, it takes slot 2 while the second verb goes after the subject/adverb: "Vad ska du göra i helgen?" and "I kväll ska vi äta middag."',
        ],
        contrastPair: {
          title: 'Present Action vs. Planned Future ("Ska")',
          left: {
            sentence: 'Vi äter middag nu.',
            explanation: 'Present tense: eating dinner right now.',
          },
          right: {
            sentence: 'I kväll ska vi äta middag.',
            explanation: '"ska" + infinitive "äta" expresses a plan for tonight.',
          },
        },
        table: {
          caption: 'Planning Ahead with "Ska"',
          headers: ['Swedish', 'Pronunciation', 'English'],
          rows: [
            ['ska + infinitive', '/skɑː/', 'am/are going to ...'],
            ['i morgon', '/iː ˈmɔrːɔn/', 'tomorrow'],
            ['i helgen', '/iː ˈhɛlːjɛn/', 'this weekend'],
            ['i kväll', '/iː kvɛlː/', 'tonight / this evening'],
          ],
        },
        tip: 'Remember: use "ska" for intentional future plans, and "vill" only when you mean "want to"!',
      },
      grammar: {
        title: 'Future Plans with "Ska + Infinitive"',
        summary: 'Use "ska" (am/are going to) + bare infinitive for planned actions.',
        explanation:
          '"Jag ska träffa mina vänner i morgon" expresses an active plan. Just like other modals, never put "att" after "ska".',
        examples: [
          { target: 'Vad ska du göra i helgen?', translation: 'What are you going to do this weekend?', highlight: 'ska' },
        ],
      },
      vocab: [
        {
          term: 'Ska',
          translation: 'Going to / Will (planned)',
          phonetic: '/skɑː/',
          partOfSpeech: 'verb',
          exampleSentence: 'Vi ska äta middag ute i kväll.',
          exampleTranslation: 'We are going to eat dinner out tonight.',
        },
        {
          term: 'I helgen',
          translation: 'This weekend',
          phonetic: '/iː ˈhɛlːjɛn/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Vad ska du göra i helgen?',
          exampleTranslation: 'What are you doing this weekend?',
        },
        {
          term: 'I morgon',
          translation: 'Tomorrow',
          phonetic: '/iː ˈmɔrːɔn/',
          partOfSpeech: 'adverb',
          exampleSentence: 'I morgon ska vi åka tåg.',
          exampleTranslation: 'Tomorrow we are going to take the train.',
        },
      ],
      mc: {
        prompt: 'How do you ask "What are you going to do this weekend?"',
        instruction: 'Use "ska" + infinitive',
        options: [
          'Vad ska du göra i helgen?',
          'Vad vill att göra i helgen?',
          'Var ska du bor i helgen?',
          'Hur mycket ska helgen?',
        ],
        correctAnswer: 'Vad ska du göra i helgen?',
      },
      fill: {
        prompt: 'Complete the planned future sentence:',
        targetText: 'I morgon _____ jag träffa min syster.',
        translation: 'Tomorrow I am going to meet my sister.',
        correctAnswer: 'ska',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Tonight we are going to eat dinner"',
        translation: 'Tonight we are going to eat dinner',
        wordBank: ['I', 'kväll', 'ska', 'vi', 'äta', 'middag', 'frukost'],
        correctAnswer: 'I kväll ska vi äta middag',
      },
      fourth: {
        kind: 'listening',
        prompt: 'Listen and transcribe the weekend question',
        audioText: 'Vad ska du göra i helgen?',
        phonetic: '/vɑːd skɑː dʉː ˈjøːra iː ˈhɛlːjɛn/',
        correctAnswer: 'Vad ska du göra i helgen?',
        acceptedAnswers: ['Vad ska du göra i helgen', 'Vad ska du gora i helgen'],
      },
    }),

    buildSwedishLesson(4, {
      order: 5,
      title: 'Months, Dates & Booking Appointments',
      subtitle: 'Scheduling meetings, dentist visits, and birthdays',
      theme: 'Business',
      estimatedMinutes: 12,
      xpReward: 30,
      lessonGuide: {
        title: 'Scheduling Dates, Appointments & Birthdays',
        paragraphs: [
          'Just like weekdays and languages, Swedish months (januari, februari, mars, april, maj...) are ALWAYS lowercase. Key calendar units are: en vecka (a week), en månad (a month), ett år (a year), and en tid (a time / appointment).',
          'To schedule a meeting or dentist visit, use "boka en tid" (book an appointment) with "nästa vecka" (next week). And to celebrate a friend’s birthday ("födelsedag"), say "Grattis på födelsedagen!" (Happy birthday!).',
        ],
        contrastPair: {
          title: 'Booking vs. Celebrating',
          left: {
            sentence: 'Kan jag boka en tid nästa vecka?',
            explanation: 'Polite phrase for scheduling at a clinic, salon, or office.',
          },
          right: {
            sentence: 'Grattis på födelsedagen!',
            explanation: 'Warm birthday greeting ("Congratulations on the birthday!").',
          },
        },
        table: {
          caption: 'Calendar & Appointment Vocabulary',
          headers: ['Swedish', 'English', 'Swedish', 'English'],
          rows: [
            ['en vecka', 'a week', 'nästa vecka', 'next week'],
            ['en månad', 'a month', 'boka en tid', 'book an appointment'],
            ['ett år', 'a year', 'en födelsedag', 'a birthday'],
          ],
        },
        tip: 'In Swedish, "tid" means both "time" in general and "an appointment slot" ("Jag har en tid klockan tio").',
      },
      grammar: {
        title: 'Lowercase Months & "Boka en tid"',
        summary: 'Months (januari, maj, oktober) are lowercase in Swedish; "boka en tid" = book an appointment.',
        explanation:
          'Dates use ordinal numbers + month without "of": "den femtonde maj" (May 15th).',
        examples: [
          { target: 'Jag skulle vilja boka en tid på tisdag.', translation: 'I would like to book an appointment on Tuesday.', highlight: 'boka en tid' },
        ],
      },
      vocab: [
        {
          term: 'Boka en tid',
          translation: 'Book an appointment',
          phonetic: '/ˈbuːka ɛn tiːd/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Kan jag boka en tid nästa vecka?',
          exampleTranslation: 'Can I book an appointment next week?',
        },
        {
          term: 'Nästa vecka',
          translation: 'Next week',
          phonetic: '/ˈnɛsːta ˈvɛkːa/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Vi ses nästa vecka på kontoret.',
          exampleTranslation: 'See you next week at the office.',
        },
        {
          term: 'Födelsedag',
          translation: 'Birthday',
          phonetic: '/ˈføːdɛlsɛˌdɑːɡ/',
          partOfSpeech: 'noun',
          exampleSentence: 'Grattis på födelsedagen!',
          exampleTranslation: 'Happy birthday!',
        },
      ],
      mc: {
        prompt: 'How do you wish someone "Happy birthday!" in Swedish?',
        instruction: 'Pick the authentic celebration phrase',
        options: [
          'Grattis på födelsedagen!',
          'Trevlig månad!',
          'Boka en tid!',
          'God kväll nästa vecka!',
        ],
        correctAnswer: 'Grattis på födelsedagen!',
      },
      fill: {
        prompt: 'Complete "I want to book an appointment":',
        targetText: 'Jag vill _____ en tid hos tandläkaren.',
        translation: 'I want to book an appointment at the dentist.',
        correctAnswer: 'boka',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Can we meet next week?"',
        translation: 'Can we meet next week?',
        wordBank: ['Kan', 'vi', 'träffas', 'nästa', 'vecka?', 'månad'],
        correctAnswer: 'Kan vi träffas nästa vecka?',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match calendar terms',
        pairs: [
          { id: 'cal1', left: 'vecka', right: 'week' },
          { id: 'cal2', left: 'månad', right: 'month' },
          { id: 'cal3', left: 'år', right: 'year' },
          { id: 'cal4', left: 'tid', right: 'time / appointment' },
        ],
      },
    }),

    buildSwedishLesson(4, {
      order: 6,
      title: 'Health & Body: Jag har ont i...',
      subtitle: 'Describing headaches, sore throats, and common symptoms',
      theme: 'Health',
      estimatedMinutes: 12,
      xpReward: 35,
      lessonGuide: {
        title: 'Describing Pain: "Jag har ont i + Definite Noun"',
        paragraphs: [
          'To say where something hurts in Swedish, use "Jag har ont i..." followed by the DEFINITE form of the body part (-et or -en), NOT "my": "Jag har ont i huvudet" (literally "I have hurt in THE head" = I have a headache).',
          'Other essential health phrases: "ont i halsen" (sore throat), "feber" (fever), and the warm get-well wish "Krya på dig!" (Get well soon!).',
        ],
        contrastPair: {
          title: 'English "My" vs. Swedish Definite Body Part',
          left: {
            sentence: 'Jag har ont i huvudet.',
            explanation: 'Uses definite "huvudet" (the head) after "ont i".',
          },
          right: {
            sentence: 'Jag har ont i halsen.',
            explanation: 'Uses definite "halsen" (the throat) after "ont i".',
          },
        },
        table: {
          caption: 'Body & Symptom Expressions',
          headers: ['Swedish', 'Pronunciation', 'English'],
          rows: [
            ['ont i huvudet', '/ʊnːt iː ˈhʉːvɵdɛt/', 'headache'],
            ['ont i halsen', '/ʊnːt iː ˈhalːsɛn/', 'sore throat'],
            ['feber', '/ˈfeːbɛr/', 'fever'],
            ['Krya på dig!', '/ˈkryːa poː dɛj/', 'Get well soon!'],
          ],
        },
        tip: 'Notice "krya på dig" literally encourages someone to "heal up on yourself"—use it whenever a friend feels unwell.',
      },
      grammar: {
        title: '"Har ont i + Definite Body Part"',
        summary: 'Say "Jag har ont i huvudet" (my head hurts)—use THE head, not "my head"!',
        explanation:
          'In Swedish, body parts take the definite suffix (-et/-en) after "ont i": ont i huvudet (headache), ont i halsen (sore throat), ont i magen (stomach ache).',
        examples: [
          { target: 'Jag har ont i halsen och feber.', translation: 'I have a sore throat and a fever.', highlight: 'ont i halsen' },
        ],
      },
      vocab: [
        {
          term: 'Ont i huvudet',
          translation: 'Headache',
          phonetic: '/ʊnːt iː ˈhʉːvɵdɛt/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Jag har tyvärr ont i huvudet i dag.',
          exampleTranslation: 'Unfortunately I have a headache today.',
        },
        {
          term: 'Ont i halsen',
          translation: 'Sore throat',
          phonetic: '/ʊnːt iː ˈhalːsɛn/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Drick varmt te om du har ont i halsen.',
          exampleTranslation: 'Drink hot tea if you have a sore throat.',
        },
        {
          term: 'Krya på dig',
          translation: 'Get well soon',
          phonetic: '/ˈkryːa poː dɛj/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Oj då, krya på dig snabbt!',
          exampleTranslation: 'Oh no, get well soon!',
        },
      ],
      mc: {
        prompt: 'How do you say "Get well soon!" to a sick friend?',
        instruction: 'Pick the warm Swedish idiom',
        options: ['Krya på dig!', 'Grattis!', 'Trevlig helg!', 'Varsågod!'],
        correctAnswer: 'Krya på dig!',
      },
      fill: {
        prompt: 'Complete "I have a headache":',
        targetText: 'Jag har _____ i huvudet.',
        translation: 'I have a headache.',
        correctAnswer: 'ont',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "I have a sore throat today"',
        translation: 'I have a sore throat today',
        wordBank: ['Jag', 'har', 'ont', 'i', 'halsen', 'dag'],
        correctAnswer: 'Jag har ont i halsen i dag',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match health & body vocabulary',
        pairs: [
          { id: 'hl1', left: 'huvudet', right: 'the head' },
          { id: 'hl2', left: 'halsen', right: 'the throat' },
          { id: 'hl3', left: 'feber', right: 'fever' },
          { id: 'hl4', left: 'krya på dig', right: 'get well soon' },
        ],
      },
    }),

    buildSwedishLesson(4, {
      order: 7,
      title: 'At the Pharmacy (Apoteket)',
      subtitle: 'Asking for medicine, pain relievers, and advice',
      theme: 'Health',
      estimatedMinutes: 11,
      xpReward: 30,
      lessonGuide: {
        title: 'Visiting a Swedish Pharmacy (Apoteket)',
        paragraphs: [
          'At a Swedish pharmacy ("apotek", definite "apoteket"), pharmacists speak helpful, clear Swedish. To ask for medicine ("medicin") for a specific symptom, use the preposition "mot" (against): "Har ni något mot huvudvärk?" (Do you have anything for a headache?) or "mot förkylning" (for a cold).',
          'To explain that you caught a cold, say "Jag är förkyld" (I have a cold). Notice "förkyld" is an adjective in Swedish!',
        ],
        contrastPair: {
          title: 'Preposition "Mot" for Remedies',
          left: {
            sentence: 'Har ni något mot förkylning?',
            explanation: '"mot" means "against/for" when asking for remedies.',
          },
          right: {
            sentence: 'Jag behöver medicin mot huvudvärk.',
            explanation: 'Links the remedy directly to the symptom ("huvudvärk" = headache).',
          },
        },
        table: {
          caption: 'At the Pharmacy',
          headers: ['Swedish', 'Pronunciation', 'English'],
          rows: [
            ['ett apotek / apoteket', '/apʊˈteːk/', 'a pharmacy / the pharmacy'],
            ['medicin', '/mɛdɪˈsiːn/', 'medicine'],
            ['förkyld', '/fœˈʂʏlːd/', 'having a cold'],
            ['mot huvudvärk', '/muːt ˈhʉːvɵdˌværːk/', 'for a headache'],
          ],
        },
        tip: 'Remember "k" before "y" is soft in Swedish—so "förkyld" sounds like "fur-shyld" (/fœˈʂʏlːd/)!',
      },
      grammar: {
        title: 'Asking for Help at a Pharmacy',
        summary: 'Use "Har ni något mot...?" (Do you have something against/for...?).',
        explanation:
          'When asking for remedies in Swedish, use "mot" (against): "Har ni något mot huvudvärk?" or "Jag behöver tabletter mot förkylning."',
        examples: [
          { target: 'Har ni något mot hosta?', translation: 'Do you have anything for a cough?', highlight: 'mot' },
        ],
      },
      vocab: [
        {
          term: 'Apotek',
          translation: 'Pharmacy',
          phonetic: '/apʊˈteːk/',
          partOfSpeech: 'noun',
          exampleSentence: 'Jag måste gå till apoteket.',
          exampleTranslation: 'I have to go to the pharmacy.',
        },
        {
          term: 'Medicin',
          translation: 'Medicine',
          phonetic: '/mɛdɪˈsiːn/',
          partOfSpeech: 'noun',
          exampleSentence: 'Ta den här medicinen två gånger om dagen.',
          exampleTranslation: 'Take this medicine twice a day.',
        },
        {
          term: 'Förkyld',
          translation: 'Having a cold',
          phonetic: '/fœˈʂʏlːd/',
          partOfSpeech: 'adjective',
          exampleSentence: 'Jag är lite förkyld i dag.',
          exampleTranslation: 'I have a slight cold today.',
        },
      ],
      mc: {
        prompt: 'Which preposition asks for medicine FOR a symptom ("against" a cold)?',
        instruction: 'Choose the Swedish preposition',
        options: ['Har ni något mot förkylning?', 'Har ni något bredvid förkylning?', 'Har ni något utan förkylning?', 'Har ni något halv förkylning?'],
        correctAnswer: 'Har ni något mot förkylning?',
      },
      fill: {
        prompt: 'Complete "I have a cold today":',
        targetText: 'Tyvärr är jag lite _____ i dag.',
        translation: 'Unfortunately I have a slight cold today.',
        correctAnswer: 'förkyld',
        acceptedAnswers: ['förkyld', 'forkyld'],
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Do you have something for a headache?"',
        translation: 'Do you have something for a headache?',
        wordBank: ['Har', 'ni', 'något', 'mot', 'huvudvärk?', 'feber'],
        correctAnswer: 'Har ni något mot huvudvärk?',
      },
      fourth: {
        kind: 'listening',
        prompt: 'Listen and transcribe the pharmacy sentence',
        audioText: 'Jag behöver medicin mot förkylning',
        phonetic: '/jɑːɡ bɛˈhøːvɛr mɛdɪˈsiːn muːt fœˈʂʏlːnɪŋ/',
        correctAnswer: 'Jag behöver medicin mot förkylning',
        acceptedAnswers: ['Jag behover medicin mot forkylning'],
      },
    }),

    buildSwedishLesson(4, {
      order: 8,
      title: 'Phone Calls & Texting Friends',
      subtitle: 'Answering calls, texting "sms", and suggesting times',
      theme: 'Everyday',
      estimatedMinutes: 11,
      xpReward: 30,
      lessonGuide: {
        title: 'Phone Calls & Messaging in Sweden',
        paragraphs: [
          'Core communication verbs in Swedish are "ringer" (call: "Jag ringer dig senare") and "skickar ett meddelande" (send a message). Notice "ett samtal" is a phone call, so "Tack för samtalet!" means "Thanks for the call!".',
          'When wrapping up a call or chat, Swedes warmly say "Vi hörs senare!" (literally "We hear each other later!" = Talk to you later!).',
        ],
        contrastPair: {
          title: 'Calling Now vs. Signing Off',
          left: {
            sentence: 'Kan jag ringa dig i morgon?',
            explanation: 'Modal "Kan" + infinitive "ringa" ("Can I call you tomorrow?").',
          },
          right: {
            sentence: 'Tack för samtalet, vi hörs senare!',
            explanation: 'Natural phone sign-off ("Thanks for the call, talk later!").',
          },
        },
        table: {
          caption: 'Phone & Texting Essentials',
          headers: ['Swedish', 'English', 'Example'],
          rows: [
            ['ringer (att ringa)', 'call / ring', 'Jag ringer dig senare.'],
            ['ett meddelande', 'a message', 'Tack för ditt meddelande!'],
            ['senare', 'later', 'Vi pratar mer senare.'],
            ['vi hörs', 'talk to you soon', 'Vi hörs i morgon!'],
          ],
        },
        tip: 'Notice "dig" (you, object form) is spelled d-i-g but pronounced "dej" (/dɛj/)!',
      },
      grammar: {
        title: '"Ringer till" vs. "Skickar ett sms"',
        summary: 'Use "ringer" (call), "svarar" (answer), and "skickar ett meddelande" (send a message).',
        explanation:
          'When answering the phone in Sweden, people simply say their first name or "Hej, det är [Name]!"',
        examples: [
          { target: 'Jag ringer dig senare i kväll!', translation: 'I will call you later tonight!', highlight: 'ringer' },
        ],
      },
      vocab: [
        {
          term: 'Ringer',
          translation: 'Call / Calls',
          phonetic: '/ˈrɪŋːɛr/',
          partOfSpeech: 'verb',
          exampleSentence: 'Kan jag ringa dig om fem minuter?',
          exampleTranslation: 'Can I call you in five minutes?',
        },
        {
          term: 'Ett meddelande',
          translation: 'A message',
          phonetic: '/ɛt ˈmeːdɛˌlandɛ/',
          partOfSpeech: 'noun',
          exampleSentence: 'Tack för ditt meddelande!',
          exampleTranslation: 'Thanks for your message!',
        },
        {
          term: 'Senare',
          translation: 'Later',
          phonetic: '/ˈseːnarɛ/',
          partOfSpeech: 'adverb',
          exampleSentence: 'Vi pratar mer senare!',
          exampleTranslation: 'We will talk more later!',
        },
      ],
      mc: {
        prompt: 'How do you say "I will call you later"?',
        instruction: 'Pick the natural phone phrase',
        options: [
          'Jag ringer dig senare.',
          'Jag fika dig senare.',
          'Jag ligger dig senare.',
          'Jag sover dig senare.',
        ],
        correctAnswer: 'Jag ringer dig senare.',
      },
      fill: {
        prompt: 'Complete "Thanks for your message":',
        targetText: 'Tack för ditt _____!',
        translation: 'Thanks for your message!',
        correctAnswer: 'meddelande',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Can I call you tomorrow?"',
        translation: 'Can I call you tomorrow?',
        wordBank: ['Kan', 'jag', 'ringa', 'dig', 'i', 'morgon?', 'senare'],
        correctAnswer: 'Kan jag ringa dig i morgon?',
      },
      fourth: {
        kind: 'pronunciation',
        prompt: 'Say this phone wrap-up aloud',
        targetText: 'Tack för samtalet, vi hörs senare i dag!',
        translation: 'Thanks for the call, talk to you later today!',
        phonetic: '/tak fœr ˈsamˌtɑːlɛt viː høːʂ ˈseːnarɛ iː dɑːɡ/',
      },
    }),

    buildSwedishLesson(4, {
      order: 9,
      title: 'Feelings & States (Hungrig, Trött, Glad)',
      subtitle: 'Saying how you feel physically and emotionally',
      theme: 'Everyday',
      estimatedMinutes: 11,
      xpReward: 30,
      lessonGuide: {
        title: 'Expressing Physical & Emotional States with "Är"',
        paragraphs: [
          'Unlike Spanish ("tengo hambre") or French, Swedish expresses hunger, thirst, fatigue, and happiness with the verb "är" (am/is/are) + an adjective: "Jag är hungrig" (I am hungry), "Jag är törstig" (I am thirsty), "Jag är trött" (I am tired), "Jag är glad" (I am happy).',
          'You can intensify any adjective in everyday speech by attaching "jätte-" to the front: "jättetrött" (super tired), "jätteglad" (super happy).',
        ],
        contrastPair: {
          title: 'Swedish "Är" vs. "Har"',
          left: {
            sentence: 'Jag är hungrig och trött.',
            explanation: 'Physical states use "är" + adjective in Swedish.',
          },
          right: {
            sentence: 'Jag har ont i huvudet.',
            explanation: 'Only pain ("ont") uses "har" in Swedish!',
          },
        },
        table: {
          caption: 'Feelings & Physical States',
          headers: ['Swedish', 'Pronunciation', 'English'],
          rows: [
            ['hungrig', '/ˈhɵŋːrɪɡ/', 'hungry'],
            ['törstig', '/ˈtœʂːtɪɡ/', 'thirsty'],
            ['trött', '/trœtː/', 'tired'],
            ['glad', '/ɡlɑːd/', 'happy / glad'],
          ],
        },
        tip: 'Note the spelling of "jättetrött"—putting "jätte-" directly onto "trött" forms a single compound word!',
      },
      grammar: {
        title: '"Jag är hungrig / trött" (Use "Är", Not "Har"!)',
        summary: 'Unlike Spanish ("tengo hambre"), Swedish uses "Jag är hungrig / törstig / trött".',
        explanation:
          'English and Swedish match here! Use "är" + adjective: "Jag är jättehungrig" (I am super hungry), "Jag är lite trött" (I am a bit tired).',
        examples: [
          { target: 'Jag är så glad att se dig!', translation: 'I am so happy to see you!', highlight: 'glad' },
        ],
      },
      vocab: [
        {
          term: 'Hungrig',
          translation: 'Hungry',
          phonetic: '/ˈhɵŋːrɪɡ/',
          partOfSpeech: 'adjective',
          exampleSentence: 'Är du hungrig? Ska vi äta?',
          exampleTranslation: 'Are you hungry? Shall we eat?',
        },
        {
          term: 'Trött',
          translation: 'Tired',
          phonetic: '/trœtː/',
          partOfSpeech: 'adjective',
          exampleSentence: 'Jag är trött efter jobbet.',
          exampleTranslation: 'I am tired after work.',
        },
        {
          term: 'Glad',
          translation: 'Happy / Glad',
          phonetic: '/ɡlɑːd/',
          partOfSpeech: 'adjective',
          exampleSentence: 'Hon blev väldigt glad över presenten.',
          exampleTranslation: 'She was very happy about the gift.',
        },
      ],
      mc: {
        prompt: 'How do you say "I am hungry" in Swedish?',
        instruction: 'Use "är" + adjective',
        options: ['Jag är hungrig.', 'Jag har hungrig.', 'Jag bor hungrig.', 'Det finns hungrig.'],
        correctAnswer: 'Jag är hungrig.',
      },
      fill: {
        prompt: 'Complete "I am very tired today":',
        targetText: 'Jag är jätte_____ i dag.',
        translation: 'I am super tired today.',
        correctAnswer: 'trött',
        acceptedAnswers: ['trött', 'trott'],
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "I am so happy to see you"',
        translation: 'I am so happy to see you',
        wordBank: ['Jag', 'är', 'så', 'glad', 'att', 'se', 'dig'],
        correctAnswer: 'Jag är så glad att se dig',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match feelings & states',
        pairs: [
          { id: 'fl1', left: 'hungrig', right: 'hungry' },
          { id: 'fl2', left: 'törstig', right: 'thirsty' },
          { id: 'fl3', left: 'trött', right: 'tired' },
          { id: 'fl4', left: 'glad', right: 'happy' },
        ],
      },
    }),

    buildSwedishLesson(4, {
      order: 10,
      title: 'Unit 4 Checkpoint: Work & Weekend Call',
      subtitle: 'Reschedule plans because of a cold and discuss hobbies',
      theme: 'Business',
      estimatedMinutes: 14,
      xpReward: 40,
      lessonGuide: {
        title: 'Unit 4 Synthesis: Rescheduling Plans Politely',
        paragraphs: [
          'Before starting the Unit 4 Checkpoint, review three essential conversational words: "ledig" (free / off work), "tyvärr" (unfortunately), and "vi hörs" (talk to you soon).',
          'In the checkpoint dialogue, you will combine health vocabulary ("förkyld", "ont i halsen"), polite declining ("Tyvärr inte i dag"), and future planning with "ska" ("Vi ska träffas nästa vecka i stället").',
        ],
        contrastPair: {
          title: 'Available vs. Declining Politely',
          left: {
            sentence: 'Är du ledig på lördag?',
            explanation: '"ledig" asks whether someone is free / off work.',
          },
          right: {
            sentence: 'Tyvärr är jag förkyld i dag.',
            explanation: '"Tyvärr" softens bad news ("Unfortunately...").',
          },
        },
        table: {
          caption: 'Unit 4 Checkpoint Expressions',
          headers: ['Swedish', 'Pronunciation', 'English'],
          rows: [
            ['ledig', '/ˈleːdɪɡ/', 'free / available'],
            ['tyvärr', '/tʏˈværː/', 'unfortunately'],
            ['vi hörs', '/viː høːʂ/', 'talk to you soon'],
            ['i stället', '/iː ˈstɛlːɛt/', 'instead'],
          ],
        },
        tip: 'Notice V2 inversion when starting with "Tyvärr": "Tyvärr är jag förkyld" (verb "är" in slot 2!).',
      },
      grammar: {
        title: 'A1.4 Fluency Check',
        summary: 'Combine professions, frequency adverbs, "ska" future plans, and health phrases.',
        explanation:
          'You can now handle workplace small talk, cancel or book appointments politely, and express how you feel.',
        examples: [
          { target: 'Jag kan tyvärr inte komma i dag, men vi ses nästa vecka.', translation: 'Unfortunately I cannot come today, but see you next week.', highlight: 'tyvärr' },
        ],
      },
      vocab: [
        {
          term: 'Tyvärr',
          translation: 'Unfortunately',
          phonetic: '/tʏˈværː/',
          partOfSpeech: 'adverb',
          exampleSentence: 'Tyvärr hinner jag inte i dag.',
          exampleTranslation: 'Unfortunately I do not have time today.',
        },
        {
          term: 'Vi hörs',
          translation: 'Talk to you soon',
          phonetic: '/viː høːʂ/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Ha det bra, vi hörs i morgon!',
          exampleTranslation: 'Take care, talk to you tomorrow!',
        },
        {
          term: 'Ledig',
          translation: 'Free / Off work',
          phonetic: '/ˈleːdɪɡ/',
          partOfSpeech: 'adjective',
          exampleSentence: 'Är du ledig på lördag?',
          exampleTranslation: 'Are you free on Saturday?',
        },
      ],
      mc: {
        prompt: 'Which phrase means "Talk to you soon!" when ending a call?',
        instruction: 'Choose the natural Swedish sign-off',
        options: ['Vi hörs!', 'Ont i halsen!', 'Aldrig!', 'Varsågod!'],
        correctAnswer: 'Vi hörs!',
      },
      fill: {
        prompt: 'Complete "Are you free on Saturday?":',
        targetText: 'Är du _____ på lördag?',
        translation: 'Are you free on Saturday?',
        correctAnswer: 'ledig',
      },
      third: {
        kind: 'dialogue_builder',
        prompt: 'Reschedule a coworking meetup with Lukas',
        correctAnswer: 'förkyld|ska',
        dialogueLines: [
          {
            id: 'u4c-1',
            speaker: 'Lukas',
            avatarColor: '#4F46E5',
            avatarInitials: 'LU',
            text: 'Hej! Är du ledig för lunch efter jobbet i dag?',
            translation: 'Hi! Are you free for lunch after work today?',
          },
          {
            id: 'u4c-2',
            speaker: 'Du',
            avatarColor: '#FF6B4A',
            avatarInitials: 'DU',
            text: 'Tyvärr inte i dag, jag är lite _____ och har ont i halsen.',
            translation: 'Unfortunately not today, I have a slight cold and a sore throat.',
            isBlank: true,
            blankAnswer: 'förkyld',
            blankOptions: ['förkyld', 'hungrig', 'billig'],
          },
          {
            id: 'u4c-3',
            speaker: 'Lukas',
            avatarColor: '#4F46E5',
            avatarInitials: 'LU',
            text: 'Oj, krya på dig! Vi _____ träffas nästa vecka i stället. Vi hörs!',
            translation: 'Oh, get well soon! We will meet next week instead. Talk soon!',
            isBlank: true,
            blankAnswer: 'ska',
            blankOptions: ['ska', 'heter', 'kostar'],
          },
        ],
      },
      fourth: {
        kind: 'pronunciation',
        prompt: 'Practice rescheduling politely in Swedish',
        targetText: 'Tyvärr är jag förkyld i dag, men vi hörs nästa vecka',
        translation: 'Unfortunately I have a cold today, but talk to you next week',
        phonetic: '/tʏˈværː æːr jɑːɡ fœˈʂʏlːd iː dɑːɡ mɛn viː høːʂ ˈnɛsːta ˈvɛkːa/',
      },
    }),
  ],
};
