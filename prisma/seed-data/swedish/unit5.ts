import type { SeedUnit } from '../types.js';
import { buildSwedishLesson } from './helpers.js';

export const swedishUnit5: SeedUnit = {
  id: 'sv-u5',
  order: 5,
  title: 'Past Stories, Culture & A1 Mastery',
  description:
    'Bridge from A1 to A2: tell past stories with essential preterite verbs, book hotels, compare things, express opinions, and explore Swedish traditions.',
  cefrLevel: 'A1',
  theme: 'Culture',
  lessons: [
    buildSwedishLesson(5, {
      order: 1,
      title: 'Essential Past Tense: Var, Hade & Gick',
      subtitle: 'Telling what you did yesterday using core irregular past verbs',
      theme: 'Everyday',
      estimatedMinutes: 12,
      xpReward: 35,
      lessonGuide: {
        title: 'Talking About Yesterday with Irregular Past Verbs',
        paragraphs: [
          'To tell simple stories about the past ("i går" = yesterday), learn five high-frequency irregular past-tense (preteritum) verbs: är → var (was/were), har → hade (had), går → gick (went/walked), äter → åt (ate), and ser → såg (saw).',
          'Just like the present tense, Swedish past tense NEVER conjugates by person! "Jag var", "du var", "vi var", and "de var" all use the exact same form. Remember V2 inversion when starting with "I går": "I går var vi på museet."',
        ],
        contrastPair: {
          title: 'Present ("Today") vs. Past ("Yesterday")',
          left: {
            sentence: 'I dag är jag på kaféet.',
            explanation: 'Present tense "är" with "I dag".',
          },
          right: {
            sentence: 'I går var jag på museet.',
            explanation: 'Past tense "var" with "I går" (verb still stays in slot 2!).',
          },
        },
        table: {
          caption: 'Core Present → Past Verbs',
          headers: ['Present', 'Past (Preteritum)', 'English'],
          rows: [
            ['är', 'var', 'was / were'],
            ['har', 'hade', 'had'],
            ['går', 'gick', 'went / walked'],
            ['äter', 'åt', 'ate'],
            ['ser', 'såg', 'saw'],
          ],
        },
        tip: 'Note that "var" also means "where" at the start of a question ("Var ligger...?"), whereas in slot 2 it means "was/were" ("Jag var där").',
      },
      grammar: {
        title: 'Most Common A1 Past Verbs (Preteritum)',
        summary: 'är → var (was/were), har → hade (had), går → gick (went), äter → åt (ate), ser → såg (saw).',
        explanation:
          'Just like present tense, Swedish past tense never conjugates by person! "Jag var", "du var", "vi var" are all identical.',
        examples: [
          { target: 'I går var jag på ett museum i Stockholm.', translation: 'Yesterday I was at a museum in Stockholm.', highlight: 'var' },
          { target: 'Vi åt middag och hade jättekul.', translation: 'We ate dinner and had super fun.', highlight: 'åt' },
        ],
      },
      vocab: [
        {
          term: 'I går',
          translation: 'Yesterday',
          phonetic: '/iː ɡoːr/',
          partOfSpeech: 'adverb',
          exampleSentence: 'I går gick jag en lång promenad.',
          exampleTranslation: 'Yesterday I went for a long walk.',
        },
        {
          term: 'Var',
          translation: 'Was / Were',
          phonetic: '/vɑːr/',
          partOfSpeech: 'verb',
          exampleSentence: 'Filmen var riktigt bra!',
          exampleTranslation: 'The movie was really good!',
        },
        {
          term: 'Hade',
          translation: 'Had',
          phonetic: '/ˈhadːɛ/',
          partOfSpeech: 'verb',
          exampleSentence: 'Vi hade fint väder hela helgen.',
          exampleTranslation: 'We had nice weather all weekend.',
        },
      ],
      mc: {
        prompt: 'What is the past tense of "är" (is/am/are)?',
        instruction: 'Pick the essential preterite form',
        options: ['var', 'hade', 'gick', 'åt'],
        correctAnswer: 'var',
      },
      fill: {
        prompt: 'Complete "Yesterday I had a great day":',
        targetText: 'I går _____ jag en fantastisk dag.',
        translation: 'Yesterday I had a fantastic day.',
        correctAnswer: 'hade',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Yesterday we were at the museum"',
        translation: 'Yesterday we were at the museum',
        wordBank: ['I', 'går', 'var', 'vi', 'på', 'museet', 'hade'],
        correctAnswer: 'I går var vi på museet',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match present to past tense verbs',
        pairs: [
          { id: 'pt1', left: 'är → var', right: 'was / were' },
          { id: 'pt2', left: 'har → hade', right: 'had' },
          { id: 'pt3', left: 'går → gick', right: 'went / walked' },
          { id: 'pt4', left: 'äter → åt', right: 'ate' },
        ],
      },
    }),

    buildSwedishLesson(5, {
      order: 2,
      title: 'Regular Past Tense (-de / -te) & Förra Veckan',
      subtitle: 'Talking about last weekend with regular past verbs',
      theme: 'Culture',
      estimatedMinutes: 12,
      xpReward: 35,
      lessonGuide: {
        title: 'Regular Past Verbs (-de & -te) + "Förra veckan"',
        paragraphs: [
          'Most regular Swedish verbs form the past tense by adding -de to the stem: jobbar → jobbade (worked), pratar → pratade (talked), träffar → träffade (met), bor → bodde (lived).',
          'When the verb stem ends in a voiceless consonant (k, p, t, s), the ending sharpens from -de to -te for easier pronunciation: köper → köpte (bought), läser → läste (read), besöker → besökte (visited). Pair these with "förra veckan" (last week)!',
        ],
        contrastPair: {
          title: 'Voiced (-de) vs. Voiceless (-te)',
          left: {
            sentence: 'I går träffade jag min bror.',
            explanation: 'Stem "träffa-" takes "-de" → träffade.',
          },
          right: {
            sentence: 'Förra veckan köpte jag en jacka.',
            explanation: 'Stem "köp-" ends in -p, so it takes "-te" → köpte.',
          },
        },
        table: {
          caption: 'Regular Past-Tense Patterns',
          headers: ['Present', 'Past', 'English'],
          rows: [
            ['jobbar', 'jobbade', 'worked'],
            ['träffar', 'träffade', 'met'],
            ['köper', 'köpte', 'bought'],
            ['besöker', 'besökte', 'visited'],
          ],
        },
        tip: 'Compare "förra veckan" (last week) with "nästa vecka" (next week) from Unit 4!',
      },
      grammar: {
        title: 'Regular Past Endings: -de & -te',
        summary: 'Many verbs add -de (pratade, jobbade, bodde) or -te after voiceless consonants k/p/t/s (köpte, läste).',
        explanation:
          '"Jag jobbade i går" (I worked yesterday), "Vi köpte biljetter förra veckan" (We bought tickets last week).',
        examples: [
          { target: 'Förra veckan besökte vi Gamla Stan.', translation: 'Last week we visited Old Town.', highlight: 'besökte' },
        ],
      },
      vocab: [
        {
          term: 'Förra veckan',
          translation: 'Last week',
          phonetic: '/ˈfœrːa ˈvɛkːan/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Förra veckan åkte jag till Malmö.',
          exampleTranslation: 'Last week I went to Malmö.',
        },
        {
          term: 'Köpte',
          translation: 'Bought',
          phonetic: '/ˈɕœpːtɛ/',
          partOfSpeech: 'verb',
          exampleSentence: 'Jag köpte en ny bok i går.',
          exampleTranslation: 'I bought a new book yesterday.',
        },
        {
          term: 'Träffade',
          translation: 'Met',
          phonetic: '/ˈtrɛfːadɛ/',
          partOfSpeech: 'verb',
          exampleSentence: 'I lördags träffade jag mina vänner.',
          exampleTranslation: 'Last Saturday I met my friends.',
        },
      ],
      mc: {
        prompt: 'How do you say "Last week I bought a jacket"?',
        instruction: 'Watch V2 order + regular -te past tense',
        options: [
          'Förra veckan köpte jag en jacka.',
          'Förra veckan jag köpa en jacka.',
          'Nästa veckan köpte jag en jacka.',
          'Förra veckan köper jag en jacka.',
        ],
        correctAnswer: 'Förra veckan köpte jag en jacka.',
      },
      fill: {
        prompt: 'Complete with the past tense of "träffar" (met):',
        targetText: 'I går _____ jag min bror på stan.',
        translation: 'Yesterday I met my brother downtown.',
        correctAnswer: 'träffade',
        acceptedAnswers: ['träffade', 'traffade'],
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Yesterday I worked at the office"',
        translation: 'Yesterday I worked at the office',
        wordBank: ['I', 'går', 'jobbade', 'jag', 'på', 'kontoret'],
        correctAnswer: 'I går jobbade jag på kontoret',
      },
      fourth: {
        kind: 'listening',
        prompt: 'Listen and transcribe the past-tense story',
        audioText: 'Förra veckan köpte vi biljetter',
        phonetic: '/ˈfœrːa ˈvɛkːan ˈɕœpːtɛ viː bɪlˈjɛtːɛr/',
        correctAnswer: 'Förra veckan köpte vi biljetter',
        acceptedAnswers: ['Forra veckan kopte vi biljetter'],
      },
    }),

    buildSwedishLesson(5, {
      order: 3,
      title: 'Checking Into a Hotel & Travel Bookings',
      subtitle: 'Confirming reservations, room keys, and breakfast hours',
      theme: 'Travel',
      estimatedMinutes: 12,
      xpReward: 35,
      lessonGuide: {
        title: 'Hotel Check-In & Confirming Your Booking',
        paragraphs: [
          'At a Swedish hotel reception ("incheckning"), confirm your reservation with "Jag har bokat ett rum i mitt namn" (I have booked a room under my name). Remember "ett hotellrum" (hotel room) is an ett-word—and its plural is also "rum" ("två rum")!',
          'To ask whether breakfast or Wi-Fi is part of the price, ask "Ingår frukost?" (Is breakfast included?). When the receptionist hands you the key, they say "Här är nyckeln till ditt rum" (Here is the key to your room).',
        ],
        contrastPair: {
          title: 'Indefinite "Ett rum" vs. Definite "Rummet"',
          left: {
            sentence: 'Jag har bokat ett hotellrum för två nätter.',
            explanation: 'Indefinite "ett hotellrum" when stating you booked a room.',
          },
          right: {
            sentence: 'Här är nyckeln till rummet.',
            explanation: 'Definite "nyckeln" (the key) and "rummet" (the room) refer to your specific room.',
          },
        },
        table: {
          caption: 'Hotel Check-In Vocabulary',
          headers: ['Swedish', 'English', 'Example'],
          rows: [
            ['ett (hotell)rum', 'a (hotel) room', 'Jag har bokat ett rum.'],
            ['nyckeln', 'the key', 'Här är nyckeln till ditt rum.'],
            ['ingår', 'is included', 'Ingår frukost i priset?'],
            ['två nätter', 'two nights', 'Vi stannar två nätter.'],
          ],
        },
        tip: 'Notice "en natt" (one night) has an umlaut shift in plural: "två nätter" (two nights)!',
      },
      grammar: {
        title: 'Hotel Essentials in Swedish',
        summary: '"Jag har bokat ett rum" (I have booked a room) + "Ingår frukost?" (Is breakfast included?).',
        explanation:
          '"Bokning" / "reservation" works at any Swedish hotel reception, and "nyckelkort" is a keycard.',
        examples: [
          { target: 'Ingår frukost i priset?', translation: 'Is breakfast included in the price?', highlight: 'Ingår' },
        ],
      },
      vocab: [
        {
          term: 'Ett hotellrum',
          translation: 'A hotel room',
          phonetic: '/ɛt hʊˈtɛlːrɵm/',
          partOfSpeech: 'noun',
          exampleSentence: 'Jag har bokat ett hotellrum för två nätter.',
          exampleTranslation: 'I have booked a hotel room for two nights.',
        },
        {
          term: 'Ingår',
          translation: 'Is included',
          phonetic: '/ˈɪnːɡoːr/',
          partOfSpeech: 'verb',
          exampleSentence: 'Ingår wifi och frukost?',
          exampleTranslation: 'Are Wi-Fi and breakfast included?',
        },
        {
          term: 'Incheckning',
          translation: 'Check-in',
          phonetic: '/ˈɪnːˌɕɛkːnɪŋ/',
          partOfSpeech: 'noun',
          exampleSentence: 'Incheckning öppnar klockan tre.',
          exampleTranslation: 'Check-in opens at three o’clock.',
        },
      ],
      mc: {
        prompt: 'How do you ask at reception "Is breakfast included?"',
        instruction: 'Pick the natural hotel question',
        options: [
          'Ingår frukost?',
          'Ligger frukost?',
          'Kostar frukost bredvid?',
          'Heter frukost?',
        ],
        correctAnswer: 'Ingår frukost?',
      },
      fill: {
        prompt: 'Complete "I have booked a room":',
        targetText: 'Hej, jag har _____ ett rum i mitt namn.',
        translation: 'Hi, I have booked a room under my name.',
        correctAnswer: 'bokat',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Here is the key to your room"',
        translation: 'Here is the key to your room',
        wordBank: ['Här', 'är', 'nyckeln', 'till', 'ditt', 'rum'],
        correctAnswer: 'Här är nyckeln till ditt rum',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match hotel vocabulary',
        pairs: [
          { id: 'ht1', left: 'ett rum', right: 'a room' },
          { id: 'ht2', left: 'nyckeln', right: 'the key' },
          { id: 'ht3', left: 'frukost', right: 'breakfast' },
          { id: 'ht4', left: 'två nätter', right: 'two nights' },
        ],
      },
    }),

    buildSwedishLesson(5, {
      order: 4,
      title: 'Swedish Culture: Lagom, Midsommar & Allemansrätten',
      subtitle: 'Core cultural concepts every Swedish speaker knows',
      theme: 'Culture',
      estimatedMinutes: 12,
      xpReward: 35,
      lessonGuide: {
        title: 'Three Pillars of Swedish Culture',
        paragraphs: [
          'Language and culture go hand in hand. "Lagom" means "just the right amount—neither too much nor too little" (e.g., "Kaffet är lagom varmt"). "Midsommar" is Sweden’s beloved June celebration with strawberries ("jordgubbar") and dancing.',
          '"Allemansrätten" (the Right to Roam) is protected by Swedish law, allowing everyone to hike, pick berries, and camp responsibly in the forest ("skogen") as long as you leave nature untouched.',
        ],
        contrastPair: {
          title: 'Using "Lagom" in Everyday Speech',
          left: {
            sentence: 'Vattnet är alldeles för varmt.',
            explanation: '"för varmt" = too hot.',
          },
          right: {
            sentence: 'Vattnet är alldeles lagom varmt.',
            explanation: '"lagom varmt" = just the right temperature!',
          },
        },
        table: {
          caption: 'Swedish Cultural Keywords',
          headers: ['Swedish', 'Pronunciation', 'Meaning'],
          rows: [
            ['lagom', '/ˈlɑːɡɔm/', 'just right / in moderation'],
            ['midsommar', '/ˈmɪdːˌsɔmːar/', 'Midsummer celebration'],
            ['allemansrätten', '/ˈalːɛmansˌrɛtːɛn/', 'right to roam in nature'],
            ['skogen', '/ˈskuːɡɛn/', 'the forest'],
          ],
        },
        tip: 'Notice "sk-" before "o" stays a hard /sk/ sound in "skogen" (/ˈskuːɡɛn/), unlike before e/i/y/ä/ö!',
      },
      grammar: {
        title: 'Understanding "Lagom"',
        summary: '"Lagom" means "just the right amount—not too much, not too little".',
        explanation:
          'Along with "Allemansrätten" (freedom to roam nature responsibly) and "Midsommar" (June solstice celebration), "lagom" shapes everyday Swedish speech.',
        examples: [
          { target: 'Det är alldeles lagom!', translation: 'That is just right!', highlight: 'lagom' },
        ],
      },
      vocab: [
        {
          term: 'Lagom',
          translation: 'Just right / In moderation',
          phonetic: '/ˈlɑːɡɔm/',
          partOfSpeech: 'adverb',
          exampleSentence: 'Vattnet i sjön är lagom varmt.',
          exampleTranslation: 'The water in the lake is just warm enough.',
        },
        {
          term: 'Allemansrätten',
          translation: 'Right to roam in nature',
          phonetic: '/ˈalːɛmansˌrɛtːɛn/',
          partOfSpeech: 'noun',
          exampleSentence: 'Tack vare allemansrätten får man tälta i skogen.',
          exampleTranslation: 'Thanks to the right to roam, you can camp in the forest.',
        },
        {
          term: 'Midsommar',
          translation: 'Midsummer celebration',
          phonetic: '/ˈmɪdːˌsɔmːar/',
          partOfSpeech: 'noun',
          exampleSentence: 'På midsommar äter vi jordgubbar och dansar.',
          exampleTranslation: 'On Midsummer we eat strawberries and dance.',
        },
      ],
      mc: {
        prompt: 'What does the Swedish word "lagom" express?',
        instruction: 'Choose the cultural meaning',
        options: [
          'Just the right amount—neither too much nor too little',
          'Extremely expensive',
          'Always running late',
          'Only during winter',
        ],
        correctAnswer: 'Just the right amount—neither too much nor too little',
      },
      fill: {
        prompt: 'Complete "The coffee is just the right temperature":',
        targetText: 'Kaffet är alldeles _____ varmt.',
        translation: 'The coffee is just warm enough.',
        correctAnswer: 'lagom',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "On Midsummer we eat strawberries"',
        translation: 'On Midsummer we eat strawberries',
        wordBank: ['På', 'midsommar', 'äter', 'vi', 'jordgubbar', 'köttbullar'],
        correctAnswer: 'På midsommar äter vi jordgubbar',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match Swedish cultural terms',
        pairs: [
          { id: 'cu1', left: 'lagom', right: 'just right' },
          { id: 'cu2', left: 'fika', right: 'coffee & pastry break' },
          { id: 'cu3', left: 'midsommar', right: 'Midsummer' },
          { id: 'cu4', left: 'skogen', right: 'the forest' },
        ],
      },
    }),

    buildSwedishLesson(5, {
      order: 5,
      title: 'Simple Comparisons (Bättre än / Större än)',
      subtitle: 'Comparing cities, prices, and options naturally',
      theme: 'Shopping',
      estimatedMinutes: 12,
      xpReward: 35,
      lessonGuide: {
        title: 'Comparing Two Things with "-are ... än"',
        paragraphs: [
          'To compare two things in Swedish, add "-are" to most adjectives followed by "än" (than): billig → billigare än (cheaper than), snabb → snabbare än (faster than), dyr → dyrare än (more expensive than).',
          'Two super-important irregular comparatives you must memorize: bra → bättre än (better than) and stor → större än (bigger than). Unlike base adjectives, comparatives in "-are/-re" NEVER change for en/ett/plural!',
        ],
        contrastPair: {
          title: 'Regular (-are) vs. Irregular Comparative',
          left: {
            sentence: 'Tåget är snabbare än bussen.',
            explanation: 'Regular: "snabb" + "-are" + "än".',
          },
          right: {
            sentence: 'Stockholm är större än Malmö.',
            explanation: 'Irregular: "stor" shifts vowel to "större" + "än".',
          },
        },
        table: {
          caption: 'Key A1 Comparatives',
          headers: ['Base Adjective', 'Comparative (+ än)', 'English'],
          rows: [
            ['bra', 'bättre än', 'better than'],
            ['stor', 'större än', 'bigger than'],
            ['billig', 'billigare än', 'cheaper than'],
            ['snabb', 'snabbare än', 'faster than'],
          ],
        },
        tip: 'Good news: you never have to worry about -t or -a endings on comparatives—"bättre" and "snabbare" stay the same for all nouns!',
      },
      grammar: {
        title: 'Comparing with "-are ... än" & Irregulars',
        summary: 'Most adjectives add -are + än (billigare än = cheaper than). Key irregulars: bra → bättre (better), stor → större (bigger).',
        explanation:
          'Unlike English ("more expensive"), Swedish almost always uses the -are suffix even on longer adjectives: "intressantare", "dyrare".',
        examples: [
          { target: 'Tåget är snabbare än bussen.', translation: 'The train is faster than the bus.', highlight: 'snabbare än' },
        ],
      },
      vocab: [
        {
          term: 'Bättre än',
          translation: 'Better than',
          phonetic: '/ˈbɛtːrɛ ɛn/',
          partOfSpeech: 'phrase',
          exampleSentence: 'I dag är vädret bättre än i går.',
          exampleTranslation: 'Today the weather is better than yesterday.',
        },
        {
          term: 'Större',
          translation: 'Bigger',
          phonetic: '/ˈstœrːɛ/',
          partOfSpeech: 'adjective',
          exampleSentence: 'Stockholm är större än Uppsala.',
          exampleTranslation: 'Stockholm is bigger than Uppsala.',
        },
        {
          term: 'Snabbare',
          translation: 'Faster',
          phonetic: '/ˈsnabːarɛ/',
          partOfSpeech: 'adjective',
          exampleSentence: 'Tunnelbanan går snabbare än att gå.',
          exampleTranslation: 'The subway is faster than walking.',
        },
      ],
      mc: {
        prompt: 'How do you say "better than" in Swedish?',
        instruction: 'Use the irregular comparative of "bra"',
        options: ['bättre än', 'braare än', 'större än', 'dyrare än'],
        correctAnswer: 'bättre än',
      },
      fill: {
        prompt: 'Complete "Stockholm is bigger than Malmö":',
        targetText: 'Stockholm är _____ än Malmö.',
        translation: 'Stockholm is bigger than Malmö.',
        correctAnswer: 'större',
        acceptedAnswers: ['större', 'storre'],
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "The train is faster than the bus"',
        translation: 'The train is faster than the bus',
        wordBank: ['Tåget', 'är', 'snabbare', 'än', 'bussen', 'bättre'],
        correctAnswer: 'Tåget är snabbare än bussen',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match comparatives',
        pairs: [
          { id: 'cm1', left: 'bättre', right: 'better' },
          { id: 'cm2', left: 'större', right: 'bigger' },
          { id: 'cm3', left: 'billigare', right: 'cheaper' },
          { id: 'cm4', left: 'snabbare', right: 'faster' },
        ],
      },
    }),

    buildSwedishLesson(5, {
      order: 6,
      title: 'Sharing Opinions: Jag tycker att...',
      subtitle: 'Agreeing, disagreeing politely, and giving simple reasons',
      theme: 'Culture',
      estimatedMinutes: 12,
      xpReward: 35,
      lessonGuide: {
        title: 'Giving Opinions: "Tycker" vs. "Tror"',
        paragraphs: [
          'English uses "think" for both opinions and guesses, whereas Swedish separates them strictly: use "tycker" for personal opinions/tastes ("Jag tycker att svenska är kul"), and "tror" for beliefs or guesses about facts ("Jag tror att tåget kommer nu").',
          'To agree with someone, say "Jag håller med dig!" (I agree with you!). To explain why, connect clauses with "därför att" (because).',
        ],
        contrastPair: {
          title: 'Opinion ("Tycker") vs. Guess ("Tror")',
          left: {
            sentence: 'Jag tycker att fika är bäst.',
            explanation: 'Personal value judgment/opinion -> use "tycker".',
          },
          right: {
            sentence: 'Jag tror att kaféet öppnar klockan åtta.',
            explanation: 'Factual guess/belief -> use "tror".',
          },
        },
        table: {
          caption: 'Opinion & Agreement Phrases',
          headers: ['Swedish', 'English', 'Example'],
          rows: [
            ['Jag tycker att...', 'I think that (opinion)', 'Jag tycker att svenska är kul.'],
            ['Jag håller med (dig)', 'I agree (with you)', 'Jag håller helt med dig!'],
            ['därför att', 'because', 'Därför att sommaren är ljus.'],
          ],
        },
        tip: 'Notice "tycker" without "om" means "think/opine", while "tycker om" means "like"!',
      },
      grammar: {
        title: 'Tycker (Opinion) vs. Tror (Fact/Guess) vs. Tänker (Thinking)',
        summary: 'Swedish splits English "think" into 3 verbs: tycker (opinion), tror (belief/guess), tänker (pondering).',
        explanation:
          'When giving an opinion ("I think Swedish is fun"), ALWAYS use "tycker": "Jag tycker att svenska är kul." Use "tror" for predictions ("Jag tror att det regnar i morgon").',
        examples: [
          { target: 'Jag håller med dig, det är en bra idé!', translation: 'I agree with you, that is a good idea!', highlight: 'håller med' },
        ],
      },
      vocab: [
        {
          term: 'Jag tycker att',
          translation: 'I think that (opinion)',
          phonetic: '/jɑːɡ ˈtʏkːɛr at/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Jag tycker att fika är bäst.',
          exampleTranslation: 'I think fika is the best.',
        },
        {
          term: 'Håller med',
          translation: 'Agree',
          phonetic: '/ˈhɔlːɛr meːd/',
          partOfSpeech: 'verb',
          exampleSentence: 'Jag håller helt med dig!',
          exampleTranslation: 'I completely agree with you!',
        },
        {
          term: 'Därför att',
          translation: 'Because',
          phonetic: '/ˈdærfœr at/',
          partOfSpeech: 'conjunction',
          exampleSentence: 'Jag gillar sommaren därför att den är ljus.',
          exampleTranslation: 'I like summer because it is bright.',
        },
      ],
      mc: {
        prompt: 'Which verb expresses an opinion like "I think the movie is good"?',
        instruction: 'Choose between tycker / tror / tänker',
        options: [
          'Jag tycker att filmen är bra.',
          'Jag bor att filmen är bra.',
          'Jag ligger att filmen är bra.',
          'Jag måste att filmen är bra.',
        ],
        correctAnswer: 'Jag tycker att filmen är bra.',
      },
      fill: {
        prompt: 'Complete "I agree with you":',
        targetText: 'Jag _____ med dig!',
        translation: 'I agree with you!',
        correctAnswer: 'håller',
        acceptedAnswers: ['håller', 'haller'],
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "I think that Swedish is fun"',
        translation: 'I think that Swedish is fun',
        wordBank: ['Jag', 'tycker', 'att', 'svenska', 'är', 'kul'],
        correctAnswer: 'Jag tycker att svenska är kul',
      },
      fourth: {
        kind: 'pronunciation',
        prompt: 'Share a polite opinion out loud',
        targetText: 'Jag håller med dig, det är en jättebra idé',
        translation: 'I agree with you, that is a super good idea',
        phonetic: '/jɑːɡ ˈhɔlːɛr meːd dɛj deː æːr ɛn ˈjɛtːɛbrɑː ɪˈdeː/',
      },
    }),

    buildSwedishLesson(5, {
      order: 7,
      title: 'Inviting Friends & Declining Gracefully',
      subtitle: 'Accepting invitations warmly or suggesting another day',
      theme: 'Culture',
      estimatedMinutes: 11,
      xpReward: 35,
      lessonGuide: {
        title: 'Invitations: "Vill du följa med?" & "Jättegärna!"',
        paragraphs: [
          'To invite someone to join an activity, ask "Vill du följa med?" (Do you want to come along?). To accept enthusiastically, reply "Ja, gärna!" (Yes, gladly!) or "Ja, jättegärna!" (Yes, I would love to!).',
          'If you cannot make it, soften the refusal with "Kanske en annan gång!" (Maybe another time!) or "Tyvärr kan jag inte i dag."',
        ],
        contrastPair: {
          title: 'Accepting vs. Suggesting Another Time',
          left: {
            sentence: 'Ja, jättegärna! Vilken tid ses vi?',
            explanation: '"jättegärna" shows warm enthusiasm.',
          },
          right: {
            sentence: 'Tyvärr inte i dag, kanske en annan gång!',
            explanation: '"kanske en annan gång" declines politely.',
          },
        },
        table: {
          caption: 'Social Invitation Phrases',
          headers: ['Swedish', 'Pronunciation', 'English'],
          rows: [
            ['följa med', '/ˈfœlːja meːd/', 'come along / join'],
            ['gärna / jättegärna', '/ˈjæːɳa/', 'gladly / with pleasure'],
            ['kanske', '/ˈkanːɧɛ/', 'maybe / perhaps'],
            ['en annan gång', '/ɛn ˈanːan ɡɔŋː/', 'another time'],
          ],
        },
        tip: 'Remember "g" before "ä" in "gärna" is pronounced like a soft "y": /ˈjæːɳa/!',
      },
      grammar: {
        title: 'Warm Invitations with "Vill du följa med?"',
        summary: '"Vill du följa med?" (Do you want to come along?) and "Gärna!" (Gladly!).',
        explanation:
          'To decline softly in Sweden, say "Tyvärr kan jag inte i dag, men gärna en annan gång!" (Unfortunately I cannot today, but gladly another time!).',
        examples: [
          { target: 'Ja, jättegärna! Vilken tid ses vi?', translation: 'Yes, gladly! What time are we meeting?', highlight: 'jättegärna' },
        ],
      },
      vocab: [
        {
          term: 'Följa med',
          translation: 'Come along / Join',
          phonetic: '/ˈfœlːja meːd/',
          partOfSpeech: 'verb',
          exampleSentence: 'Vill du följa med på konsert?',
          exampleTranslation: 'Do you want to come along to a concert?',
        },
        {
          term: 'Gärna',
          translation: 'Gladly / Sure',
          phonetic: '/ˈjæːɳa/',
          partOfSpeech: 'adverb',
          exampleSentence: 'Ja, jag följer gärna med!',
          exampleTranslation: 'Yes, I would gladly join!',
        },
        {
          term: 'En annan gång',
          translation: 'Another time',
          phonetic: '/ɛn ˈanːan ɡɔŋː/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Kanske en annan gång!',
          exampleTranslation: 'Maybe another time!',
        },
      ],
      mc: {
        prompt: 'How do you enthusiastically say "Yes, gladly!" to an invitation?',
        instruction: 'Choose the warm Swedish response',
        options: ['Ja, jättegärna!', 'Tyvärr inte!', 'Aldrig i livet!', 'En annan gång!'],
        correctAnswer: 'Ja, jättegärna!',
      },
      fill: {
        prompt: 'Complete "Do you want to come along?":',
        targetText: 'Vill du _____ med oss på fika?',
        translation: 'Do you want to come along with us for fika?',
        correctAnswer: 'följa',
        acceptedAnswers: ['följa', 'folja'],
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Maybe another time!"',
        translation: 'Maybe another time!',
        wordBank: ['Kanske', 'en', 'annan', 'gång', 'gärna'],
        correctAnswer: 'Kanske en annan gång',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match social invitation phrases',
        pairs: [
          { id: 'in1', left: 'följa med', right: 'come along' },
          { id: 'in2', left: 'gärna', right: 'gladly' },
          { id: 'in3', left: 'kanske', right: 'maybe' },
          { id: 'in4', left: 'en annan gång', right: 'another time' },
        ],
      },
    }),

    buildSwedishLesson(5, {
      order: 8,
      title: 'Problem Solving & Getting Help',
      subtitle: 'Handling lost items, Wi-Fi issues, and urgent help',
      theme: 'Travel',
      estimatedMinutes: 12,
      xpReward: 35,
      lessonGuide: {
        title: 'Solving Problems & Present Perfect ("Har tappat")',
        paragraphs: [
          'When something goes wrong—like losing your key or phone—use "har + supine verb" (just like English "have lost"): "Jag har tappat min nyckel" (I have lost my key) or "Jag har tappat min biljett" (I have lost my ticket).',
          'To ask for assistance, say "Kan du hjälpa mig, tack?" (Can you help me, please?). When someone reassures you, they say "Lugn, inget problem!" (Relax, no problem!).',
        ],
        contrastPair: {
          title: 'Asking for Help vs. Reassuring',
          left: {
            sentence: 'Åh nej, jag har tappat min nyckel!',
            explanation: '"har tappat" describes a recent loss affecting the present.',
          },
          right: {
            sentence: 'Lugn, inget problem!',
            explanation: '"Lugn" = calm/relax; "inget problem" = no problem.',
          },
        },
        table: {
          caption: 'Problem-Solving Phrases',
          headers: ['Swedish', 'Pronunciation', 'English'],
          rows: [
            ['hjälp / hjälpa', '/jɛlːp / ˈjɛlːpa/', 'help / to help'],
            ['har tappat', '/hɑːr ˈtapːat/', 'have lost / dropped'],
            ['inget problem', '/ˈɪŋːɛt prʊˈbleːm/', 'no problem'],
            ['lugn', '/lɵŋːn/', 'calm / relax'],
          ],
        },
        tip: 'Note the silent "h" in "hjälpa" (/ˈjɛlːpa/)—just like "h" is silent before "j" in "hjärta"!',
      },
      grammar: {
        title: 'Asking for Help Calmly: "Jag har tappat..."',
        summary: '"Jag har tappat min..." (I have lost my...) and "Kan någon hjälpa mig?" (Can someone help me?).',
        explanation:
          'Notice how Swedish uses "har + past participle" (present perfect) for recent events like losing keys or missing a train: "Jag har missat tåget."',
        examples: [
          { target: 'Ursäkta, jag har tappat min biljett.', translation: 'Excuse me, I have lost my ticket.', highlight: 'tappat' },
        ],
      },
      vocab: [
        {
          term: 'Hjälp',
          translation: 'Help',
          phonetic: '/jɛlːp/',
          partOfSpeech: 'noun',
          exampleSentence: 'Tack för all hjälp!',
          exampleTranslation: 'Thanks for all the help!',
        },
        {
          term: 'Tappat',
          translation: 'Lost / Dropped',
          phonetic: '/ˈtapːat/',
          partOfSpeech: 'verb',
          exampleSentence: 'Jag har tappat min telefon.',
          exampleTranslation: 'I have lost my phone.',
        },
        {
          term: 'Inget problem',
          translation: 'No problem',
          phonetic: '/ˈɪŋːɛt prʊˈbleːm/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Lugn, inget problem alls!',
          exampleTranslation: 'Relax, no problem at all!',
        },
      ],
      mc: {
        prompt: 'How do you reassure someone by saying "No problem!"?',
        instruction: 'Pick the calm Swedish reassurance',
        options: ['Inget problem!', 'Jag tappat!', 'Vad kostar problem?', 'Hejdå hjälp!'],
        correctAnswer: 'Inget problem!',
      },
      fill: {
        prompt: 'Complete "I have lost my key":',
        targetText: 'Åh nej, jag har _____ min nyckel!',
        translation: 'Oh no, I have lost my key!',
        correctAnswer: 'tappat',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Can you help me, please?"',
        translation: 'Can you help me, please?',
        wordBank: ['Kan', 'du', 'hjälpa', 'mig,', 'tack?', 'tappat'],
        correctAnswer: 'Kan du hjälpa mig, tack?',
      },
      fourth: {
        kind: 'listening',
        prompt: 'Listen and write the reassurance phrase',
        audioText: 'Lugn, inget problem!',
        phonetic: '/lɵŋːn ˈɪŋːɛt prʊˈbleːm/',
        correctAnswer: 'Lugn, inget problem!',
        acceptedAnswers: ['Lugn inget problem', 'inget problem'],
      },
    }),

    buildSwedishLesson(5, {
      order: 9,
      title: 'Natural Conversation: Faktiskt, Precis & Jättebra',
      subtitle: 'Sounding fluid with everyday Swedish filler & reaction words',
      theme: 'Culture',
      estimatedMinutes: 11,
      xpReward: 35,
      lessonGuide: {
        title: 'Conversational Glue: Faktiskt, Precis & Verkligen',
        paragraphs: [
          'Small reaction words make your Swedish immediately sound natural: "Precis!" (Exactly!), "Verkligen?" (Really?), "Vad spännande!" (How exciting!), and "Faktiskt" (Actually).',
          'Remember that "faktiskt" is a sentence adverb (just like "inte" and "alltid")—so in a main statement it goes directly AFTER the conjugated verb: "Det är faktiskt ganska lätt" (It is actually quite easy).',
        ],
        contrastPair: {
          title: 'Reacting vs. Modifying a Statement',
          left: {
            sentence: 'Verkligen? Vad spännande!',
            explanation: 'Quick conversational reaction ("Really? How exciting!").',
          },
          right: {
            sentence: 'Det är faktiskt ganska lätt.',
            explanation: '"faktiskt" sits right after the verb "är".',
          },
        },
        table: {
          caption: 'Natural Reaction Words',
          headers: ['Swedish', 'Pronunciation', 'English'],
          rows: [
            ['faktiskt', '/ˈfakːtɪst/', 'actually'],
            ['precis', '/prɛˈsiːs/', 'exactly'],
            ['verkligen', '/ˈværːklɪɡɛn/', 'really'],
            ['spännande', '/ˈspɛnːandɛ/', 'exciting'],
          ],
        },
        tip: 'Use "Precis!" whenever you want to nod enthusiastically along with someone in Swedish.',
      },
      grammar: {
        title: 'Sounding Natural with Reaction Words',
        summary: 'Use "Precis!" (Exactly!), "Faktiskt" (Actually), "Verkligen?" (Really?), and "Jättebra!" (Super good!).',
        explanation:
          'Sprinkling "faktiskt" right after the verb ("Det är faktiskt jättekul") makes A1 Swedish sound immediately natural.',
        examples: [
          { target: 'Det är faktiskt ganska enkelt!', translation: 'It is actually quite simple!', highlight: 'faktiskt' },
        ],
      },
      vocab: [
        {
          term: 'Faktiskt',
          translation: 'Actually',
          phonetic: '/ˈfakːtɪst/',
          partOfSpeech: 'adverb',
          exampleSentence: 'Jag bor faktiskt i Lund nu.',
          exampleTranslation: 'I actually live in Lund now.',
        },
        {
          term: 'Precis',
          translation: 'Exactly',
          phonetic: '/prɛˈsiːs/',
          partOfSpeech: 'adverb',
          exampleSentence: 'Ja, precis så menar jag!',
          exampleTranslation: 'Yes, that is exactly what I mean!',
        },
        {
          term: 'Verkligen',
          translation: 'Really',
          phonetic: '/ˈværːklɪɡɛn/',
          partOfSpeech: 'adverb',
          exampleSentence: 'Verkligen? Vad spännande!',
          exampleTranslation: 'Really? How exciting!',
        },
      ],
      mc: {
        prompt: 'Which Swedish word means "Exactly!"?',
        instruction: 'Choose the conversation reaction word',
        options: ['Precis!', 'Tyvärr!', 'Aldrig!', 'Lagom!'],
        correctAnswer: 'Precis!',
      },
      fill: {
        prompt: 'Complete "It is actually quite easy":',
        targetText: 'Det är _____ ganska lätt.',
        translation: 'It is actually quite easy.',
        correctAnswer: 'faktiskt',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Really? How exciting!"',
        translation: 'Really? How exciting!',
        wordBank: ['Verkligen?', 'Vad', 'spännande!', 'precis', 'faktiskt'],
        correctAnswer: 'Verkligen? Vad spännande!',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match conversational reaction words',
        pairs: [
          { id: 'rx1', left: 'faktiskt', right: 'actually' },
          { id: 'rx2', left: 'precis', right: 'exactly' },
          { id: 'rx3', left: 'verkligen', right: 'really' },
          { id: 'rx4', left: 'spännande', right: 'exciting' },
        ],
      },
    }),

    buildSwedishLesson(5, {
      order: 10,
      title: 'A1 Graduation: Complete Story & Future Bridge',
      subtitle: 'Combine past, present, future, and opinions in a full dialogue',
      theme: 'Culture',
      estimatedMinutes: 15,
      xpReward: 45,
      lessonGuide: {
        title: 'A1 Graduation: Bringing Everything Together',
        paragraphs: [
          'Congratulations—you have reached Lesson 50 of the Swedish A1 pathway! Across Units 1–5 you mastered V2 word order, en/ett and -en/-et definite nouns, plurals, modals, "inte"/adverb placement, "ska" future plans, preteritum past stories, and opinions.',
          'Before completing your A1 capstone quiz, review three milestone words: "framsteg" (progress), "fortsätta" (to continue), and "stolt" (proud).',
        ],
        contrastPair: {
          title: 'Past Reflection vs. Future Goal',
          left: {
            sentence: 'I går var jag på ett mysigt kafé.',
            explanation: 'Past tense "var" + V2 inversion after "I går".',
          },
          right: {
            sentence: 'Jag vill fortsätta till nivå A2!',
            explanation: 'Modal "vill" + bare infinitive "fortsätta" (no "att").',
          },
        },
        table: {
          caption: 'A1 Graduation Vocabulary',
          headers: ['Swedish', 'Pronunciation', 'English'],
          rows: [
            ['framsteg', '/ˈframːsteːɡ/', 'progress'],
            ['fortsätta', '/ˈfuːʈˌsɛtːa/', 'continue'],
            ['stolt', '/stɔlːt/', 'proud'],
            ['Jag tycker att...', '/jɑːɡ ˈtʏkːɛr at/', 'I think that...'],
          ],
        },
        tip: 'Notice "framsteg" is an ett-word with unchanged plural: "ett framsteg", "stora framsteg" (big progress)!',
      },
      grammar: {
        title: 'Complete A1 Swedish Unlocked — Ready for A2!',
        summary: 'You now master A1.1–A1.5: V2 order, en/ett, -en/-et, plurals, modals, ska future, past verbs, and opinions.',
        explanation:
          'You can now introduce yourself, order food, ride transit, talk about home/work/health, share yesterday’s stories, and express simple opinions—a complete A1 foundation ready for A2!',
        examples: [
          { target: 'I går besökte jag Stockholm, och i morgon ska jag lära mig ännu mer svenska!', translation: 'Yesterday I visited Stockholm, and tomorrow I am going to learn even more Swedish!', highlight: 'besökte' },
        ],
      },
      vocab: [
        {
          term: 'Framsteg',
          translation: 'Progress',
          phonetic: '/ˈframːsteːɡ/',
          partOfSpeech: 'noun',
          exampleSentence: 'Du gör stora framsteg i svenska!',
          exampleTranslation: 'You are making great progress in Swedish!',
        },
        {
          term: 'Fortsätta',
          translation: 'Continue',
          phonetic: '/ˈfuːʈˌsɛtːa/',
          partOfSpeech: 'verb',
          exampleSentence: 'Jag vill fortsätta till nivå A2.',
          exampleTranslation: 'I want to continue to level A2.',
        },
        {
          term: 'Stolt',
          translation: 'Proud',
          phonetic: '/stɔlːt/',
          partOfSpeech: 'adjective',
          exampleSentence: 'Du kan vara riktigt stolt!',
          exampleTranslation: 'You can be really proud!',
        },
      ],
      mc: {
        prompt: 'How do you say "I want to continue to level A2"?',
        instruction: 'Use modal "vill" + bare infinitive',
        options: [
          'Jag vill fortsätta till nivå A2.',
          'Jag vill att fortsätter till nivå A2.',
          'Jag var fortsätta till nivå A2.',
          'Jag ska fortsatte till nivå A2.',
        ],
        correctAnswer: 'Jag vill fortsätta till nivå A2.',
      },
      fill: {
        prompt: 'Complete "You are making big progress!":',
        targetText: 'Du gör stora _____!',
        translation: 'You are making big progress!',
        correctAnswer: 'framsteg',
      },
      third: {
        kind: 'dialogue_builder',
        prompt: 'Celebrate finishing Swedish A1 with your friend Maja',
        correctAnswer: 'var|tycker',
        dialogueLines: [
          {
            id: 'u5c-1',
            speaker: 'Maja',
            avatarColor: '#4F46E5',
            avatarInitials: 'MA',
            text: 'Hej! Vad gjorde du i går efter jobbet?',
            translation: 'Hi! What did you do yesterday after work?',
          },
          {
            id: 'u5c-2',
            speaker: 'Du',
            avatarColor: '#FF6B4A',
            avatarInitials: 'DU',
            text: 'I går _____ jag på ett mysigt kafé och övade svenska!',
            translation: 'Yesterday I was at a cozy café and practiced Swedish!',
            isBlank: true,
            blankAnswer: 'var',
            blankOptions: ['var', 'är', 'ska'],
          },
          {
            id: 'u5c-3',
            speaker: 'Maja',
            avatarColor: '#4F46E5',
            avatarInitials: 'MA',
            text: 'Vad kul! Jag _____ att du gör stora framsteg. Vi ses på nästa nivå!',
            translation: 'How cool! I think you are making great progress. See you at the next level!',
            isBlank: true,
            blankAnswer: 'tycker',
            blankOptions: ['tycker', 'heter', 'kostar'],
          },
        ],
      },
      fourth: {
        kind: 'pronunciation',
        prompt: 'Deliver your final A1 Swedish graduation statement',
        targetText: 'Jag pratar svenska nu och vill fortsätta lära mig mer!',
        translation: 'I speak Swedish now and want to continue learning more!',
        phonetic: '/jɑːɡ ˈprɑːtar ˈsvɛnːska nʉː ɔ vɪlː ˈfuːʈˌsɛtːa ˈlɛːra mɛj meːr/',
      },
    }),
  ],
};
