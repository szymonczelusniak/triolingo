import type { SeedUnit } from '../types.js';
import { buildSwedishLesson } from './helpers.js';

export const swedishUnit3: SeedUnit = {
  id: 'sv-u3',
  order: 3,
  title: 'City Transit, Shopping & Dining',
  description:
    'Navigate Swedish cities by tunnelbana and bus, shop in SEK, learn plural endings, use modal verbs, and dine out with confidence.',
  cefrLevel: 'A1',
  theme: 'Travel',
  lessons: [
    buildSwedishLesson(3, {
      order: 1,
      title: 'Asking Directions: Var ligger...?',
      subtitle: 'Using "ligger" for buildings and places on a map',
      theme: 'Travel',
      estimatedMinutes: 11,
      xpReward: 30,
      lessonGuide: {
        title: 'Asking Where Places Are Located: "Var ligger...?"',
        paragraphs: [
          'When asking where a building, street, or landmark is located in Swedish, use the verb "ligger" (literally "lies / is situated") instead of "är": "Ursäkta, var ligger centralstationen?".',
          'To follow directions, learn four core navigation phrases: rakt fram (straight ahead), till höger (to the right), till vänster (to the left), and nära (near / close).',
        ],
        contrastPair: {
          title: '"Var ligger...?" vs. "Var är...?"',
          left: {
            sentence: 'Var ligger museet?',
            explanation: 'Natural for fixed places like museums, stations, and cafés.',
          },
          right: {
            sentence: 'Var är min nyckel?',
            explanation: '"är" is used for movable objects or people.',
          },
        },
        table: {
          caption: 'Directions & Map Vocabulary',
          headers: ['Swedish', 'Pronunciation', 'English'],
          rows: [
            ['Var ligger...?', '/vɑːr ˈlɪɡːɛr/', 'Where is ... located?'],
            ['rakt fram', '/rɑːkt framː/', 'straight ahead'],
            ['till höger', '/tɪl ˈhøːɡɛr/', 'to the right'],
            ['till vänster', '/tɪl ˈvɛnːstɛr/', 'to the left'],
            ['nära', '/ˈnɛːra/', 'near / close'],
          ],
        },
        tip: 'Notice "höger" (right) starts with "h" and "vänster" (left) starts with "v"—an easy memory trick!',
      },
      grammar: {
        title: '"Var ligger...?" vs. "Var är...?"',
        summary: 'Use "ligger" (lies/is situated) for geographical places, streets, and buildings.',
        explanation:
          'While "Var är..." works in a pinch, Swedes naturally say "Var ligger stationen?" or "Var ligger museet?" for fixed locations.',
        examples: [
          { target: 'Ursäkta, var ligger centralstationen?', translation: 'Excuse me, where is the central station?', highlight: 'ligger' },
        ],
      },
      vocab: [
        {
          term: 'Var ligger...?',
          translation: 'Where is ... located?',
          phonetic: '/vɑːr ˈlɪɡːɛr/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Var ligger närmaste apotek?',
          exampleTranslation: 'Where is the nearest pharmacy?',
        },
        {
          term: 'Till höger',
          translation: 'To the right',
          phonetic: '/tɪl ˈhøːɡɛr/',
          partOfSpeech: 'adverb',
          exampleSentence: 'Sväng till höger efter korsningen.',
          exampleTranslation: 'Turn right after the intersection.',
        },
        {
          term: 'Rakt fram',
          translation: 'Straight ahead',
          phonetic: '/rɑːkt framː/',
          partOfSpeech: 'adverb',
          exampleSentence: 'Gå rakt fram hundra meter.',
          exampleTranslation: 'Walk straight ahead one hundred meters.',
        },
      ],
      mc: {
        prompt: 'How do Swedes naturally ask where the central station is located?',
        instruction: 'Pick the idiomatic verb for buildings',
        options: [
          'Var ligger centralstationen?',
          'Var heter centralstationen?',
          'Vem ligger centralstationen?',
          'Var fika centralstationen?',
        ],
        correctAnswer: 'Var ligger centralstationen?',
      },
      fill: {
        prompt: 'Complete "Turn to the right":',
        targetText: 'Sväng till _____ vid gatan.',
        translation: 'Turn right at the street.',
        correctAnswer: 'höger',
        acceptedAnswers: ['höger', 'hoger'],
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Walk straight ahead"',
        translation: 'Walk straight ahead',
        wordBank: ['Gå', 'rakt', 'fram', 'höger', 'vänster'],
        correctAnswer: 'Gå rakt fram',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match Swedish directions',
        pairs: [
          { id: 'dr1', left: 'rakt fram', right: 'straight ahead' },
          { id: 'dr2', left: 'till höger', right: 'to the right' },
          { id: 'dr3', left: 'till vänster', right: 'to the left' },
          { id: 'dr4', left: 'nära', right: 'near / close' },
        ],
      },
    }),

    buildSwedishLesson(3, {
      order: 2,
      title: 'Prepositions of Place (På, I, Bredvid)',
      subtitle: 'Describing where places sit relative to landmarks',
      theme: 'Travel',
      estimatedMinutes: 11,
      xpReward: 30,
      lessonGuide: {
        title: 'Describing Locations with Prepositions',
        paragraphs: [
          'Once you find a landmark, you often explain where it sits in relation to another building. Swedish uses "bredvid" (next to), "mittemot" (across from / opposite), "mellan" (between), and "bakom" (behind).',
          'When naming streets and squares, Swedish uses "på" ("på Drottninggatan"), whereas cities and countries take "i" ("i Stockholm", "i Sverige").',
        ],
        contrastPair: {
          title: '"Bredvid" vs. "Mittemot"',
          left: {
            sentence: 'Hotellet ligger bredvid stationen.',
            explanation: 'Side-by-side: next to the station.',
          },
          right: {
            sentence: 'Museet ligger mittemot parken.',
            explanation: 'Across the street: opposite the park.',
          },
        },
        table: {
          caption: 'Prepositions of Place',
          headers: ['Swedish', 'English', 'Example'],
          rows: [
            ['bredvid', 'next to', 'Banken ligger bredvid hotellet.'],
            ['mittemot', 'across from / opposite', 'Kaféet ligger mittemot parken.'],
            ['mellan', 'between', 'Mellan bageriet och biblioteket.'],
            ['bakom', 'behind', 'Bakom centralstationen.'],
          ],
        },
        tip: 'Note the pronunciation of "bredvid" (/breːdˈviːd/)—stress falls on the second syllable.',
      },
      grammar: {
        title: 'Key Location Prepositions',
        summary: 'Use "bredvid" (next to), "mittemot" (across from), "bakom" (behind), and "framför" (in front of).',
        explanation:
          'Swedish also pairs "på" with streets/squares ("på Drottninggatan") and "i" with cities/countries ("i Sverige").',
        examples: [
          { target: 'Kaféet ligger mittemot stationen.', translation: 'The café is across from the station.', highlight: 'mittemot' },
        ],
      },
      vocab: [
        {
          term: 'Bredvid',
          translation: 'Next to',
          phonetic: '/breːdˈviːd/',
          partOfSpeech: 'preposition',
          exampleSentence: 'Banken ligger bredvid hotellet.',
          exampleTranslation: 'The bank is next to the hotel.',
        },
        {
          term: 'Mittemot',
          translation: 'Across from / Opposite',
          phonetic: '/ˈmɪtːɛˌmuːt/',
          partOfSpeech: 'preposition',
          exampleSentence: 'Busskuren är mittemot parken.',
          exampleTranslation: 'The bus shelter is opposite the park.',
        },
        {
          term: 'Mellan',
          translation: 'Between',
          phonetic: '/ˈmɛlːan/',
          partOfSpeech: 'preposition',
          exampleSentence: 'Apoteket ligger mellan bageriet och biblioteket.',
          exampleTranslation: 'The pharmacy is between the bakery and the library.',
        },
      ],
      mc: {
        prompt: 'Which preposition means "next to"?',
        instruction: 'Select the right preposition of place',
        options: ['bredvid', 'mittemot', 'mellan', 'bakom'],
        correctAnswer: 'bredvid',
      },
      fill: {
        prompt: 'Complete "The museum is across from the park":',
        targetText: 'Museet ligger _____ parken.',
        translation: 'The museum is across from the park.',
        correctAnswer: 'mittemot',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "The hotel is next to the station"',
        translation: 'The hotel is next to the station',
        wordBank: ['Hotellet', 'ligger', 'bredvid', 'stationen', 'mellan'],
        correctAnswer: 'Hotellet ligger bredvid stationen',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match prepositions of place',
        pairs: [
          { id: 'pr1', left: 'bredvid', right: 'next to' },
          { id: 'pr2', left: 'mittemot', right: 'opposite' },
          { id: 'pr3', left: 'mellan', right: 'between' },
          { id: 'pr4', left: 'bakom', right: 'behind' },
        ],
      },
    }),

    buildSwedishLesson(3, {
      order: 3,
      title: 'Stockholm Tunnelbana & Buses',
      subtitle: 'Buying tickets, platforms, and transit announcements',
      theme: 'Travel',
      estimatedMinutes: 12,
      xpReward: 30,
      lessonGuide: {
        title: 'Riding Public Transit in Sweden',
        paragraphs: [
          'In Swedish, you do NOT "take" a bus or train literally—you use the verb "åker" (travel/ride) directly with the mode of transport without an article: "Jag åker tunnelbana" (I ride the subway), "Vi åker buss" (We take the bus), "Hon åker tåg" (She takes the train).',
          'Key transit terms include "en biljett" (a ticket), "tunnelbana" (subway—marked with a blue "T" in Stockholm!), and "nästa hållplats" (next stop).',
        ],
        contrastPair: {
          title: 'Riding Transit vs. Walking',
          left: {
            sentence: 'Vi åker tunnelbana till centrum.',
            explanation: 'Use "åker + transit" without "en/ett" for vehicles.',
          },
          right: {
            sentence: 'Vi går till fots.',
            explanation: 'Use "går" only when walking on foot!',
          },
        },
        table: {
          caption: 'Swedish Transit Essentials',
          headers: ['Swedish', 'Pronunciation', 'English'],
          rows: [
            ['tunnelbana', '/ˈtɵnːɛlˌbɑːna/', 'subway / metro'],
            ['åker buss / tåg', '/ˈoːkɛr/', 'take the bus / train'],
            ['en biljett', '/ɛn bɪlˈjɛtː/', 'a ticket'],
            ['nästa hållplats', '/ˈnɛsːta ˈhɔlːplats/', 'next stop'],
          ],
        },
        tip: 'In Stockholm, look for the big blue "T" sign on buildings—it marks every "Tunnelbana" entrance.',
      },
      grammar: {
        title: '"Åker" for Taking Transit',
        summary: 'Use "åker + transit" (åker tunnelbana, åker buss, åker tåg) without an article!',
        explanation:
          'Swedes say "Jag åker buss till jobbet" (I take the bus to work) and "Jag går till fots" (I walk).',
        examples: [
          { target: 'Vi åker tunnelbana till Gamla Stan.', translation: 'We are taking the metro to Old Town.', highlight: 'åker tunnelbana' },
        ],
      },
      vocab: [
        {
          term: 'Tunnelbana',
          translation: 'Subway / Metro',
          phonetic: '/ˈtɵnːɛlˌbɑːna/',
          partOfSpeech: 'noun',
          exampleSentence: 'Tunnelbanan kommer om tre minuter.',
          exampleTranslation: 'The subway arrives in three minutes.',
        },
        {
          term: 'En biljett',
          translation: 'A ticket',
          phonetic: '/ɛn bɪlˈjɛtː/',
          partOfSpeech: 'noun',
          exampleSentence: 'Jag behöver köpa en enkelbiljett.',
          exampleTranslation: 'I need to buy a single ticket.',
        },
        {
          term: 'Nästa hållplats',
          translation: 'Next stop',
          phonetic: '/ˈnɛsːta ˈhɔlːplats/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Nästa hållplats är T-Centralen.',
          exampleTranslation: 'Next stop is T-Centralen.',
        },
      ],
      mc: {
        prompt: 'How do you say "We are taking the subway"?',
        instruction: 'Use the Swedish transit verb',
        options: [
          'Vi åker tunnelbana.',
          'Vi arbetar tunnelbana.',
          'Vi läser tunnelbana.',
          'Vi heter tunnelbana.',
        ],
        correctAnswer: 'Vi åker tunnelbana.',
      },
      fill: {
        prompt: 'Complete "Next stop is Slussen":',
        targetText: 'Nästa _____ är Slussen.',
        translation: 'Next stop is Slussen.',
        correctAnswer: 'hållplats',
        acceptedAnswers: ['hållplats', 'hallplats'],
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "I need to buy a ticket"',
        translation: 'I need to buy a ticket',
        wordBank: ['Jag', 'behöver', 'köpa', 'en', 'biljett', 'tåg'],
        correctAnswer: 'Jag behöver köpa en biljett',
      },
      fourth: {
        kind: 'listening',
        prompt: 'Listen and transcribe the transit announcement',
        audioText: 'Nästa hållplats är Centralen',
        phonetic: '/ˈnɛsːta ˈhɔlːplats æːr sɛnˈtrɑːlɛn/',
        correctAnswer: 'Nästa hållplats är Centralen',
        acceptedAnswers: ['Nasta hallplats ar Centralen'],
      },
    }),

    buildSwedishLesson(3, {
      order: 4,
      title: 'Prices in Kronor & Numbers 21–1000',
      subtitle: 'Asking "Hur mycket kostar det?" and paying by card/Swish',
      theme: 'Shopping',
      estimatedMinutes: 12,
      xpReward: 30,
      lessonGuide: {
        title: 'Numbers 20–100 & Paying in Swedish Kronor',
        paragraphs: [
          'Swedish tens follow a clean pattern: tjugo (20), trettio (30), fyrtio (40), femtio (50), sextio (60), sjuttio (70), åttio (80), nittio (90), hundra (100). Compound numbers simply join them together: trettiofem (35).',
          'To ask a price, ask "Hur mycket kostar det?" (How much does it cost?). Sweden’s currency is "krona" (singular) / "kronor" (plural). Because Sweden is nearly cashless, "Kan jag betala med kort?" (Can I pay by card?) is essential.',
        ],
        contrastPair: {
          title: 'Singular vs. Plural Currency',
          left: {
            sentence: 'Det kostar en krona.',
            explanation: '1 krona uses singular "-a".',
          },
          right: {
            sentence: 'Det kostar femtio kronor.',
            explanation: '2 or more kronor uses plural "-or".',
          },
        },
        table: {
          caption: 'Tens & Checkout Phrases',
          headers: ['Number / Phrase', 'Swedish', 'English'],
          rows: [
            ['20 / 30', 'tjugo / trettio', 'twenty / thirty'],
            ['50 / 100', 'femtio / hundra', 'fifty / one hundred'],
            ['Hur mycket kostar...?', '—', 'How much does ... cost?'],
            ['Kan jag betala med kort?', '—', 'Can I pay by card?'],
          ],
        },
        tip: 'Notice that in everyday speech, "tjugo" sounds like "shoo-go" and "trettio/femtio" drop the final -o ("tretti", "femti").',
      },
      grammar: {
        title: 'Asking Prices & Swedish Currency (SEK)',
        summary: '1 krona, 50 kronor. Say "Hur mycket kostar den här?" (How much does this cost?)',
        explanation:
          'Sweden is largely cashless—cards ("kort") and "Swish" are everywhere! Numbers above 20 combine tens + units cleanly: tjugoett (21), trettiofem (35), hundra (100).',
        examples: [
          { target: 'Den kostar femtio kronor.', translation: 'It costs fifty kronor.', highlight: 'kostar' },
        ],
      },
      vocab: [
        {
          term: 'Hur mycket kostar...?',
          translation: 'How much does ... cost?',
          phonetic: '/hʉːr ˈmʏkːɛ ˈkɔsːtar/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Hur mycket kostar den här jackan?',
          exampleTranslation: 'How much does this jacket cost?',
        },
        {
          term: 'Kronor',
          translation: 'Swedish kronor (plural)',
          phonetic: '/ˈkruːnʊr/',
          partOfSpeech: 'noun',
          exampleSentence: 'En bulle kostar trettiofem kronor.',
          exampleTranslation: 'A bun costs thirty-five kronor.',
        },
        {
          term: 'Med kort',
          translation: 'By card',
          phonetic: '/meːd kuːʈ/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Kan jag betala med kort?',
          exampleTranslation: 'Can I pay by card?',
        },
      ],
      mc: {
        prompt: 'How do you ask "Can I pay by card?"',
        instruction: 'Pick the standard checkout question',
        options: [
          'Kan jag betala med kort?',
          'Kan jag kosta med kort?',
          'Var ligger kortet?',
          'Hur mycket bor kort?',
        ],
        correctAnswer: 'Kan jag betala med kort?',
      },
      fill: {
        prompt: 'Complete "How much does it cost?":',
        targetText: 'Hur mycket _____ det?',
        translation: 'How much does it cost?',
        correctAnswer: 'kostar',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "It costs fifty kronor"',
        translation: 'It costs fifty kronor',
        wordBank: ['Det', 'kostar', 'femtio', 'kronor', 'hundra', 'kort'],
        correctAnswer: 'Det kostar femtio kronor',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match larger Swedish numbers',
        pairs: [
          { id: 'bn1', left: 'tjugo', right: '20' },
          { id: 'bn2', left: 'trettio', right: '30' },
          { id: 'bn3', left: 'femtio', right: '50' },
          { id: 'bn4', left: 'hundra', right: '100' },
        ],
      },
    }),

    buildSwedishLesson(3, {
      order: 5,
      title: 'At the Grocery Store (Mataffär)',
      subtitle: 'Shopping for bread, cheese, fruit, and asking for a bag',
      theme: 'Shopping',
      estimatedMinutes: 11,
      xpReward: 30,
      lessonGuide: {
        title: 'Shopping at a Swedish Supermarket (Mataffär)',
        paragraphs: [
          'Core grocery staples are easy to spot: bröd (bread), ost (cheese), mjölk (milk), and färsk frukt (fresh fruit). Notice "bröd" is an ett-word, so "fresh bread" takes -t: "färskt bröd".',
          'At checkout, the cashier will ask two classic questions: "Vill du ha en påse?" (Do you want a bag?) and "Vill du ha kvitto?" (Would you like a receipt?).',
        ],
        contrastPair: {
          title: 'Bag vs. Receipt at Checkout',
          left: {
            sentence: 'Jag vill ha en påse, tack.',
            explanation: '"en påse" is a shopping bag.',
          },
          right: {
            sentence: 'Nej tack, jag behöver inget kvitto.',
            explanation: '"kvitto" is the paper receipt.',
          },
        },
        table: {
          caption: 'Supermarket Vocabulary',
          headers: ['Swedish', 'Gender', 'English'],
          rows: [
            ['bröd (färskt bröd)', 'ett-word', 'bread (fresh bread)'],
            ['ost', 'en-word', 'cheese'],
            ['mjölk', 'en-word', 'milk'],
            ['en påse', 'en-word', 'a bag'],
            ['ett kvitto', 'ett-word', 'a receipt'],
          ],
        },
        tip: 'In Sweden you usually pack your own groceries at the end of the belt, and bags cost a few kronor each.',
      },
      grammar: {
        title: 'Using "En påse" & Countable Groceries',
        summary: 'In Swedish supermarkets, cashiers often ask "Vill du ha kvitto?" (Would you like a receipt?).',
        explanation:
          '"En påse" is a bag, "kvitto" is a receipt, and "färsk" means fresh.',
        examples: [
          { target: 'Nej tack, jag behöver inget kvitto.', translation: 'No thanks, I do not need a receipt.', highlight: 'kvitto' },
        ],
      },
      vocab: [
        {
          term: 'Bröd',
          translation: 'Bread',
          phonetic: '/brøːd/',
          partOfSpeech: 'noun',
          exampleSentence: 'Vi köper färskt bröd och ost.',
          exampleTranslation: 'We are buying fresh bread and cheese.',
        },
        {
          term: 'Ost',
          translation: 'Cheese',
          phonetic: '/ʊst/',
          partOfSpeech: 'noun',
          exampleSentence: 'Svensk ost är jättegod.',
          exampleTranslation: 'Swedish cheese is super tasty.',
        },
        {
          term: 'Kvitto',
          translation: 'Receipt',
          phonetic: '/ˈkvɪtːʊ/',
          partOfSpeech: 'noun',
          exampleSentence: 'Vill du ha kvitto?',
          exampleTranslation: 'Would you like a receipt?',
        },
      ],
      mc: {
        prompt: 'What is the cashier offering when they ask "Vill du ha kvitto?"',
        instruction: 'Identify the grocery store noun',
        options: ['A receipt', 'A shopping bag', 'Milk', 'A discount'],
        correctAnswer: 'A receipt',
      },
      fill: {
        prompt: 'Complete "We are buying fresh bread":',
        targetText: 'Vi köper färskt _____ i affären.',
        translation: 'We are buying fresh bread in the store.',
        correctAnswer: 'bröd',
        acceptedAnswers: ['bröd', 'brod'],
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "I would like a bag, please"',
        translation: 'I would like a bag, please',
        wordBank: ['Jag', 'vill', 'ha', 'en', 'påse,', 'tack'],
        correctAnswer: 'Jag vill ha en påse, tack',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match grocery vocabulary',
        pairs: [
          { id: 'gr1', left: 'bröd', right: 'bread' },
          { id: 'gr2', left: 'ost', right: 'cheese' },
          { id: 'gr3', left: 'mjölk', right: 'milk' },
          { id: 'gr4', left: 'kvitto', right: 'receipt' },
        ],
      },
    }),

    buildSwedishLesson(3, {
      order: 6,
      title: 'Swedish Plurals (-or, -ar, -er, -n, 0)',
      subtitle: 'How Swedish nouns form plurals cleanly',
      theme: 'Everyday',
      estimatedMinutes: 13,
      xpReward: 35,
      lessonGuide: {
        title: 'How Swedish Nouns Form Plurals (The 5 Groups)',
        paragraphs: [
          'Just as English adds -s (boy → boys, house → houses), Swedish uses five predictable plural patterns based on gender and ending:',
          '1) En-words ending in -a replace -a with -or (en krona → kronor). 2) Many en-words add -ar (en bulle → bullar). 3) Loanwords and stressed en-words add -er (en biljett → biljetter). 4) Ett-words ending in a vowel add -n (ett äpple → äpplen). 5) Ett-words ending in a consonant stay unchanged (ett hus → två hus)!',
        ],
        contrastPair: {
          title: 'Vowel Ett-word vs. Consonant Ett-word',
          left: {
            sentence: 'ett äpple → tre äpplen',
            explanation: 'Ends in a vowel (-e), so plural adds -n.',
          },
          right: {
            sentence: 'ett hus → två hus',
            explanation: 'Ends in a consonant (-s), so plural adds nothing!',
          },
        },
        table: {
          caption: 'The 5 Swedish Plural Patterns',
          headers: ['Group', 'Singular', 'Plural', 'Rule'],
          rows: [
            ['1 (-or)', 'en krona', 'kronor', 'en-words ending in -a'],
            ['2 (-ar)', 'en bulle', 'bullar', 'many en-words (drop -e + -ar)'],
            ['3 (-er)', 'en biljett', 'biljetter', 'many en-words & loanwords'],
            ['4 (-n)', 'ett äpple', 'äpplen', 'ett-words ending in a vowel'],
            ['5 (0)', 'ett hus', 'hus', 'ett-words ending in a consonant'],
          ],
        },
        tip: 'Notice that en-words ending in -a ALWAYS belong to Group 1 (-or): en krona → kronor, en flicka → flickor!',
      },
      grammar: {
        title: 'The 5 Swedish Plural Patterns',
        summary: 'En-words ending in -a take -or (flicka → flickor); most other en-words take -ar or -er; ett-words ending in a vowel take -n (äpple → äpplen); ett-words ending in a consonant stay unchanged (ett hus → två hus)!',
        explanation:
          'Knowing these 5 patterns unlocks almost every noun in Swedish: en bulle → bullar, en krona → kronor, en biljett → biljetter, ett äpple → äpplen, ett bord → bord.',
        examples: [
          { target: 'Två kanelbullar och tre äpplen.', translation: 'Two cinnamon buns and three apples.', highlight: 'bullar' },
        ],
      },
      vocab: [
        {
          term: 'Bullar',
          translation: 'Buns (plural)',
          phonetic: '/ˈbɵlːar/',
          partOfSpeech: 'noun',
          exampleSentence: 'Vi bakar tio bullar.',
          exampleTranslation: 'We are baking ten buns.',
        },
        {
          term: 'Äpplen',
          translation: 'Apples (plural)',
          phonetic: '/ˈɛpːlɛn/',
          partOfSpeech: 'noun',
          exampleSentence: 'Fyra röda äpplen ligger i skålen.',
          exampleTranslation: 'Four red apples are in the bowl.',
        },
        {
          term: 'Biljetter',
          translation: 'Tickets (plural)',
          phonetic: '/bɪlˈjɛtːɛr/',
          partOfSpeech: 'noun',
          exampleSentence: 'Jag köpte två biljetter till tåget.',
          exampleTranslation: 'I bought two tickets for the train.',
        },
      ],
      mc: {
        prompt: 'What is the plural of "ett hus" (ett-word ending in consonant)?',
        instruction: 'Remember Group 5 ett-nouns',
        options: ['två hus', 'två husar', 'två husor', 'två husen'],
        correctAnswer: 'två hus',
      },
      fill: {
        prompt: 'Write the plural of "en krona" (ends in -a -> -or):',
        targetText: 'Kaffet kostar fyrtio _____.',
        translation: 'The coffee costs forty kronor.',
        correctAnswer: 'kronor',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Two tickets and three apples"',
        translation: 'Two tickets and three apples',
        wordBank: ['Två', 'biljetter', 'och', 'tre', 'äpplen', 'hus'],
        correctAnswer: 'Två biljetter och tre äpplen',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match singular to plural forms',
        pairs: [
          { id: 'pl1', left: 'en bulle', right: 'bullar' },
          { id: 'pl2', left: 'en krona', right: 'kronor' },
          { id: 'pl3', left: 'en biljett', right: 'biljetter' },
          { id: 'pl4', left: 'ett äpple', right: 'äpplen' },
        ],
      },
    }),

    buildSwedishLesson(3, {
      order: 7,
      title: 'Modal Verbs: Kan, Vill & Måste',
      subtitle: 'Expressing ability, desire, and necessity without "att"',
      theme: 'Everyday',
      estimatedMinutes: 12,
      xpReward: 35,
      lessonGuide: {
        title: 'Using Modal Verbs: Kan, Vill & Måste',
        paragraphs: [
          'Modal verbs express ability, desire, or necessity: kan (can / be able to), vill (want to), måste (must / have to), and behöver (need to). Be careful: Swedish "vill" means "want to", NOT English "will"!',
          'Rule to remember: after kan, vill, måste, and ska, you NEVER use the infinitive marker "att" (to). Say "Jag vill lära mig svenska" (NOT "Jag vill att lära mig"). Also note the verb after a modal stays in its -a infinitive form ("Jag måste gå", not "går").',
        ],
        contrastPair: {
          title: 'Modal Verb (No "att") vs. Regular Verb',
          left: {
            sentence: 'Jag vill lära mig svenska.',
            explanation: 'Modal "vill" connects directly to infinitive "lära"—NO "att"!',
          },
          right: {
            sentence: 'Jag kan prata lite långsammare.',
            explanation: 'Modal "kan" connects directly to infinitive "prata".',
          },
        },
        table: {
          caption: 'Core Swedish Modal Verbs',
          headers: ['Modal', 'Meaning', 'Followed By', 'Example'],
          rows: [
            ['kan', 'can / able to', 'bare infinitive (no att)', 'Kan du tala långsammare?'],
            ['vill', 'want to', 'bare infinitive (no att)', 'Jag vill besöka Skansen.'],
            ['måste', 'must / have to', 'bare infinitive (no att)', 'Jag måste gå hem nu.'],
          ],
        },
        tip: 'Memorize "Kan du tala lite långsammare?" (Can you speak a bit slower?)—it is a superpower phrase in real conversations!',
      },
      grammar: {
        title: 'Modal + Infinitive (Drop "att"!)',
        summary: 'After kan (can), vill (want), måste (must), and ska (will/shall), use the bare infinitive WITHOUT "att".',
        explanation:
          'Say "Jag kan prata svenska" (NOT "kan att prata") and "Jag måste gå nu" (I must go now). Note: "vill" means "want to", NOT English "will"!',
        examples: [
          { target: 'Vi måste skynda oss till tåget.', translation: 'We must hurry to the train.', highlight: 'måste skynda' },
        ],
      },
      vocab: [
        {
          term: 'Kan',
          translation: 'Can / Be able to',
          phonetic: '/kanː/',
          partOfSpeech: 'verb',
          exampleSentence: 'Kan du tala lite långsammare?',
          exampleTranslation: 'Can you speak a little slower?',
        },
        {
          term: 'Vill',
          translation: 'Want to',
          phonetic: '/vɪlː/',
          partOfSpeech: 'verb',
          exampleSentence: 'Jag vill besöka Skansen i dag.',
          exampleTranslation: 'I want to visit Skansen today.',
        },
        {
          term: 'Måste',
          translation: 'Must / Have to',
          phonetic: '/ˈmɔsːtɛ/',
          partOfSpeech: 'verb',
          exampleSentence: 'Jag måste gå hem nu.',
          exampleTranslation: 'I have to go home now.',
        },
      ],
      mc: {
        prompt: 'Which sentence correctly uses a Swedish modal verb?',
        instruction: 'Remember to omit "att" after modal verbs',
        options: [
          'Jag vill lära mig svenska.',
          'Jag vill att lära mig svenska.',
          'Jag kan pratar svenska.',
          'Vi måste går nu.',
        ],
        correctAnswer: 'Jag vill lära mig svenska.',
      },
      fill: {
        prompt: 'Complete "I have to go now":',
        targetText: 'Förlåt, jag _____ gå nu.',
        translation: 'Sorry, I have to go now.',
        correctAnswer: 'måste',
        acceptedAnswers: ['måste', 'maste'],
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "Can you speak a little slower?"',
        translation: 'Can you speak a little slower?',
        wordBank: ['Kan', 'du', 'tala', 'lite', 'långsammare?', 'måste'],
        correctAnswer: 'Kan du tala lite långsammare?',
      },
      fourth: {
        kind: 'pronunciation',
        prompt: 'Ask someone politely to speak slower',
        targetText: 'Ursäkta, kan du prata lite långsammare?',
        translation: 'Excuse me, can you speak a little slower?',
        phonetic: '/ʉːˈʂɛkːta kan dʉː ˈprɑːta ˈliːtɛ ˈlɔŋːsamːarɛ/',
      },
    }),

    buildSwedishLesson(3, {
      order: 8,
      title: 'Dining Out & Dietary Preferences',
      subtitle: 'Ordering meatballs, vegetarian dishes, and asking about ingredients',
      theme: 'Dining',
      estimatedMinutes: 12,
      xpReward: 35,
      lessonGuide: {
        title: 'Dining Out & Customizing Your Order',
        paragraphs: [
          'At a Swedish restaurant, use "Jag tar..." (I’ll have...) to order dishes like "köttbullar med potatis" (meatballs with potatoes). Use "med" for "with" and "utan" for "without" (e.g., "En kaffe utan mjölk").',
          'To compliment the chef or waiter, say "Maten smakar jättegott!" (The food tastes super delicious!). Remember "jätte-" means "super / really" and attaches to the front of adjectives!',
        ],
        contrastPair: {
          title: '"Med" (With) vs. "Utan" (Without)',
          left: {
            sentence: 'Köttbullar med potatis, tack.',
            explanation: '"med" adds an ingredient or side.',
          },
          right: {
            sentence: 'En kaffe utan mjölk, tack.',
            explanation: '"utan" removes an ingredient.',
          },
        },
        table: {
          caption: 'Restaurant Essentials',
          headers: ['Swedish', 'English', 'Example'],
          rows: [
            ['köttbullar', 'meatballs', 'Jag tar köttbullar med potatis.'],
            ['med / utan', 'with / without', 'En sallad utan ost, tack.'],
            ['jättegott', 'super delicious (neuter)', 'Det smakar jättegott!'],
            ['notan', 'the bill / check', 'Kan vi få notan?'],
          ],
        },
        tip: 'Why "jättegott" instead of "jättegod"? Because "maten" takes "jättegod" (en-word), while "det smakar..." uses neuter "jättegott"!',
      },
      grammar: {
        title: 'Using "Utan" (Without) & "Med" (With)',
        summary: 'Specify dietary needs cleanly: "utan laktos", "utan nötter", "vegetarisk".',
        explanation:
          'Swedish restaurants are very allergy-friendly. Use "Jag är allergisk mot..." (I am allergic to...) or "Har ni något vegetariskt?".',
        examples: [
          { target: 'Jag tar köttbullar med potatismos, tack.', translation: 'I will have meatballs with mashed potatoes, please.', highlight: 'med' },
        ],
      },
      vocab: [
        {
          term: 'Köttbullar',
          translation: 'Meatballs',
          phonetic: '/ˈɕœtːˌbɵlːar/',
          partOfSpeech: 'noun',
          exampleSentence: 'Svenska köttbullar serveras ofta med lingonsylt.',
          exampleTranslation: 'Swedish meatballs are often served with lingonberry jam.',
        },
        {
          term: 'Utan',
          translation: 'Without',
          phonetic: '/ˈʉːtan/',
          partOfSpeech: 'preposition',
          exampleSentence: 'En sallad utan ost, tack.',
          exampleTranslation: 'A salad without cheese, please.',
        },
        {
          term: 'Jättegott',
          translation: 'Super delicious',
          phonetic: '/ˈjɛtːɛˌɡɔtː/',
          partOfSpeech: 'adjective',
          exampleSentence: 'Maten var jättegod!',
          exampleTranslation: 'The food was super delicious!',
        },
      ],
      mc: {
        prompt: 'How do you order a coffee "without milk"?',
        instruction: 'Use the preposition for "without"',
        options: ['En kaffe utan mjölk, tack.', 'En kaffe med mjölk, tack.', 'En kaffe bredvid mjölk.', 'Inte kaffe mjölk.'],
        correctAnswer: 'En kaffe utan mjölk, tack.',
      },
      fill: {
        prompt: 'Type the word for "delicious" (neuter: Det smakar ___):',
        targetText: 'Tack, maten smakar _____!',
        translation: 'Thanks, the food tastes super delicious!',
        correctAnswer: 'jättegott',
        acceptedAnswers: ['jättegott', 'jattegott', 'gott'],
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "I would like meatballs with potatoes"',
        translation: 'I would like meatballs with potatoes',
        wordBank: ['Jag', 'tar', 'köttbullar', 'med', 'potatis', 'utan'],
        correctAnswer: 'Jag tar köttbullar med potatis',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match Swedish restaurant terms',
        pairs: [
          { id: 'dn1', left: 'köttbullar', right: 'meatballs' },
          { id: 'dn2', left: 'utan', right: 'without' },
          { id: 'dn3', left: 'med', right: 'with' },
          { id: 'dn4', left: 'notan', right: 'the bill' },
        ],
      },
    }),

    buildSwedishLesson(3, {
      order: 9,
      title: 'Weather & the Four Seasons',
      subtitle: 'Small talk about sun, snow, rain, and summer',
      theme: 'Culture',
      estimatedMinutes: 11,
      xpReward: 30,
      lessonGuide: {
        title: 'Weather Small Talk & Dummy Subject "Det"',
        paragraphs: [
          'Weather expressions in Swedish use the impersonal pronoun "det" (it): "Det regnar" (It is raining), "Det snöar" (It is snowing), and "Solen skiner" (The sun is shining).',
          'Because "det" is grammatically neuter (like an ett-word), any adjective describing the weather MUST take the -t ending: "Det är kallt" (It is cold) and "Det är varmt" (It is warm). Use "på vintern" (in winter) and "på sommaren" (in summer).',
        ],
        contrastPair: {
          title: 'Active Verb vs. Adjective with "Det"',
          left: {
            sentence: 'Det regnar i dag.',
            explanation: 'Weather verb "regnar" follows "Det".',
          },
          right: {
            sentence: 'På vintern är det kallt.',
            explanation: 'Adjective "kallt" takes -t to agree with "det" (and V2 puts "är" in slot 2!).',
          },
        },
        table: {
          caption: 'Weather & Seasons',
          headers: ['Swedish', 'English', 'Season / Phrase', 'English'],
          rows: [
            ['Det regnar', 'It is raining', 'sommar', 'summer'],
            ['Det snöar', 'It is snowing', 'vinter', 'winter'],
            ['Solen skiner', 'The sun is shining', 'Det är kallt', 'It is cold'],
          ],
        },
        tip: 'When starting with "På vintern", remember V2 inversion: "På vintern är det kallt" (NOT "På vintern det är kallt").',
      },
      grammar: {
        title: '"Det regnar / Det snöar" (Impersonal "Det")',
        summary: 'Weather verbs use dummy subject "Det": "Det regnar", "Det blåser", "Det är kallt".',
        explanation:
          'Talking about weather ("vädret") is Sweden’s #1 icebreaker! Notice "kallt" (cold) and "varmt" (warm) end in -t because "det" is neuter.',
        examples: [
          { target: 'På vintern snöar det och är kallt.', translation: 'In winter it snows and is cold.', highlight: 'kallt' },
        ],
      },
      vocab: [
        {
          term: 'Solen skiner',
          translation: 'The sun is shining',
          phonetic: '/ˈsuːlɛn ˈɧiːnɛr/',
          partOfSpeech: 'phrase',
          exampleSentence: 'I dag skiner solen!',
          exampleTranslation: 'Today the sun is shining!',
        },
        {
          term: 'Det regnar',
          translation: 'It is raining',
          phonetic: '/deː ˈrɛŋːnar/',
          partOfSpeech: 'phrase',
          exampleSentence: 'Ta ett paraply, det regnar.',
          exampleTranslation: 'Take an umbrella, it is raining.',
        },
        {
          term: 'Sommar / Vinter',
          translation: 'Summer / Winter',
          phonetic: '/ˈsɔmːar / ˈvɪnːtɛr/',
          partOfSpeech: 'noun',
          exampleSentence: 'Svensk sommar är ljus och varm.',
          exampleTranslation: 'Swedish summer is bright and warm.',
        },
      ],
      mc: {
        prompt: 'Why does "Det är kallt" end in -t?',
        instruction: 'Check adjective agreement with dummy subject "det"',
        options: [
          '"Det" is neuter, so adjectives take -t.',
          'Because winter is plural.',
          'Because all weather words end in -t.',
          'It is past tense.',
        ],
        correctAnswer: '"Det" is neuter, so adjectives take -t.',
      },
      fill: {
        prompt: 'Complete "It is raining today":',
        targetText: 'Det _____ i dag.',
        translation: 'It is raining today.',
        correctAnswer: 'regnar',
      },
      third: {
        kind: 'word_bank',
        prompt: 'Build: "In winter it is cold"',
        translation: 'In winter it is cold',
        wordBank: ['På', 'vintern', 'är', 'det', 'kallt', 'sommaren'],
        correctAnswer: 'På vintern är det kallt',
      },
      fourth: {
        kind: 'matching_pairs',
        prompt: 'Match weather & seasons',
        pairs: [
          { id: 'w1', left: 'det regnar', right: 'it is raining' },
          { id: 'w2', left: 'det snöar', right: 'it is snowing' },
          { id: 'w3', left: 'sommar', right: 'summer' },
          { id: 'w4', left: 'vinter', right: 'winter' },
        ],
      },
    }),

    buildSwedishLesson(3, {
      order: 10,
      title: 'Unit 3 Checkpoint: Out in Gothenburg',
      subtitle: 'Navigate, shop, and order dinner using A1.3 skills',
      theme: 'Travel',
      estimatedMinutes: 14,
      xpReward: 40,
      lessonGuide: {
        title: 'Unit 3 Review: Navigating Gothenburg',
        paragraphs: [
          'In Gothenburg ("Göteborg"), Sweden’s second-largest city, the iconic blue-and-white tram is called "spårvagn". Just like "tunnelbana", you ride it with "åker": "Vi åker spårvagn till centrum."',
          'Before starting the Unit 3 Checkpoint, review three essential phrases you will use in the dialogue: "hitta" (to find), "med kort" (by card), and the warm thank-you "Vad snällt av dig!" (How kind of you!).',
        ],
        contrastPair: {
          title: 'Asking for Help vs. Thanking',
          left: {
            sentence: 'Kan du hjälpa mig att hitta stationen?',
            explanation: '"hitta" means to find one’s way to a place.',
          },
          right: {
            sentence: 'Tack, vad snällt av dig!',
            explanation: '"Vad snällt av dig!" means "How kind of you!".',
          },
        },
        table: {
          caption: 'Unit 3 Checkpoint Expressions',
          headers: ['Swedish', 'Pronunciation', 'English'],
          rows: [
            ['spårvagn', '/ˈspoːrˌvaŋːn/', 'tram / streetcar'],
            ['hitta', '/ˈhɪtːa/', 'find'],
            ['Vad snällt av dig!', '/vɑːd snɛlːt ɑːv dɛj/', 'How kind of you!'],
            ['med kort', '/meːd kuːʈ/', 'by card'],
          ],
        },
        tip: 'Notice "snällt" ends in -t after "Vad..." in exclamations: "Vad snällt!", "Vad fint!", "Vad kul!".',
      },
      grammar: {
        title: 'A1.3 City & Transit Mastery',
        summary: 'Combine directions, plurals, modals (kan/måste), and restaurant requests.',
        explanation:
          'You can now handle real errands across Sweden: asking where places sit, riding transit, reading prices, and dining out.',
        examples: [
          { target: 'Ursäkta, kan vi betala notan med kort?', translation: 'Excuse me, can we pay the bill by card?', highlight: 'betala' },
        ],
      },
      vocab: [
        {
          term: 'Spårvagn',
          translation: 'Tram (famous in Gothenburg!)',
          phonetic: '/ˈspoːrˌvaŋːn/',
          partOfSpeech: 'noun',
          exampleSentence: 'I Göteborg åker man ofta spårvagn.',
          exampleTranslation: 'In Gothenburg people often ride the tram.',
        },
        {
          term: 'Hitta',
          translation: 'Find',
          phonetic: '/ˈhɪtːa/',
          partOfSpeech: 'verb',
          exampleSentence: 'Kan du hjälpa mig att hitta stationen?',
          exampleTranslation: 'Can you help me find the station?',
        },
        {
          term: 'Snällt',
          translation: 'Kind',
          phonetic: '/snɛlːt/',
          partOfSpeech: 'adjective',
          exampleSentence: 'Tack, vad snällt av dig!',
          exampleTranslation: 'Thanks, how kind of you!',
        },
      ],
      mc: {
        prompt: 'How do you thank someone by saying "How kind of you!"?',
        instruction: 'Pick the natural Swedish compliment',
        options: ['Vad snällt av dig!', 'Hur mycket kostar dig?', 'Var ligger snällt?', 'Måste du gå!'],
        correctAnswer: 'Vad snällt av dig!',
      },
      fill: {
        prompt: 'Complete "Can you help me find the museum?":',
        targetText: 'Kan du hjälpa mig att _____ museet?',
        translation: 'Can you help me find the museum?',
        correctAnswer: 'hitta',
      },
      third: {
        kind: 'dialogue_builder',
        prompt: 'Ask for tram directions & restaurant tips in Gothenburg',
        correctAnswer: 'ligger|med kort',
        dialogueLines: [
          {
            id: 'u3c-1',
            speaker: 'Du',
            avatarColor: '#FF6B4A',
            avatarInitials: 'DU',
            text: 'Ursäkta, var _____ närmaste spårvagnshållplats?',
            translation: 'Excuse me, where is the nearest tram stop located?',
            isBlank: true,
            blankAnswer: 'ligger',
            blankOptions: ['ligger', 'heter', 'kostar'],
          },
          {
            id: 'u3c-2',
            speaker: 'Klara',
            avatarColor: '#4F46E5',
            avatarInitials: 'KL',
            text: 'Gå rakt fram och sväng till vänster, den är bredvid kaféet!',
            translation: 'Go straight ahead and turn left, it is next to the café!',
          },
          {
            id: 'u3c-3',
            speaker: 'Du',
            avatarColor: '#FF6B4A',
            avatarInitials: 'DU',
            text: 'Tack! Kan man betala biljetten _____?',
            translation: 'Thanks! Can one pay for the ticket by card?',
            isBlank: true,
            blankAnswer: 'med kort',
            blankOptions: ['med kort', 'utan bröd', 'till höger'],
          },
        ],
      },
      fourth: {
        kind: 'listening',
        prompt: 'Listen and write the Gothenburg sentence',
        audioText: 'Vi åker spårvagn till centrum',
        phonetic: '/viː ˈoːkɛr ˈspoːrˌvaŋːn tɪl ˈsɛnːtrɵm/',
        correctAnswer: 'Vi åker spårvagn till centrum',
        acceptedAnswers: ['Vi aker sparvagn till centrum'],
      },
    }),
  ],
};
