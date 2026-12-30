import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bookmark,
  BookOpen,
  CheckCircle2,
  Keyboard,
  Trash2,
  Volume2,
} from 'lucide-react';
import {
  BATCHIM_RULES,
  CONJUGATION_DRILLS,
  CURATED_DECONSTRUCTIONS,
  HANGUL_FINAL_JAMO,
  HANGUL_INITIAL_JAMO,
  HANGUL_JAMO_CHART,
  HANGUL_MEDIAL_JAMO,
  HANJA_ROOTS,
  SPEECH_LEVEL_PACKS,
  analyzeKoreanPronunciation,
  composeHangulSyllable,
  deconstructKoreanSentence,
  diffKoreanCharacters,
  type BookmarkPinDTO,
  type HangulJamoEntry,
  type HangulMasteryDTO,
  type JamoCategory,
  type MorphologyRole,
} from '@triolingo/shared';
import { api } from '../lib/api';
import { onAudioFallback, playKoreanAudio, speakText } from '../lib/speech';
import { HangulKeyboard } from './HangulKeyboard';
import { HangulStrokeCanvas } from './HangulStrokeCanvas';

type LabTab = 'chart' | 'sound' | 'grammar' | 'drills' | 'deck';

const CATEGORY_LABELS: Record<JamoCategory, string> = {
  basic_consonant: 'Basic Consonants',
  aspirated_consonant: 'Aspirated',
  tense_consonant: 'Tense (Double)',
  basic_vowel: 'Basic Vowels',
  compound_vowel: 'Compound Vowels',
};

const ROLE_CLASS: Record<MorphologyRole, string> = {
  topic_subject: 'morph-topic',
  object: 'morph-object',
  verb_stem: 'morph-verb',
  honorific: 'morph-honorific',
  ending_tense: 'morph-ending',
  connector: 'morph-ending',
  noun: 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-primary)]',
};

const ROLE_LEGEND: Array<{ role: MorphologyRole; label: string }> = [
  { role: 'topic_subject', label: 'Topic/Subject (은/는/이/가)' },
  { role: 'object', label: 'Object (을/를)' },
  { role: 'verb_stem', label: 'Verb Stem' },
  { role: 'honorific', label: 'Honorific (-(으)시-)' },
  { role: 'ending_tense', label: 'Tense/Ending' },
];

const DICTATION_SAMPLES = [
  { ko: '안녕하세요', meaning: 'Hello (polite)', rom: 'annyeonghaseyo' },
  { ko: '감사합니다', meaning: 'Thank you (formal)', rom: 'gamsahamnida' },
  { ko: '커피 한 잔 주세요', meaning: 'One coffee please', rom: 'keopi han jan juseyo' },
  { ko: '지하철역이 어디예요?', meaning: 'Where is the subway station?', rom: 'jihacheollyeogi eodiyeyo?' },
  { ko: '한국어를 공부해요', meaning: 'I study Korean', rom: 'hangugeoreul gongbuhaeyo' },
];

const TYPING_TARGETS = ['안녕하세요', '한국어', '서울역', '아메리카노', '편의점', '도서관'];

interface HangulLabPageProps {
  brushStyle?: string;
}

export const HangulLabPage: React.FC<HangulLabPageProps> = ({
  brushStyle = 'brush-classic-ink',
}) => {
  const [tab, setTab] = useState<LabTab>('chart');
  const [speed, setSpeed] = useState<0.6 | 0.8 | 1.0>(0.8);

  // Jamo & Stroke Trainer
  const [selectedJamo, setSelectedJamo] = useState<HangulJamoEntry>(HANGUL_JAMO_CHART[0]);
  const [masteryMap, setMasteryMap] = useState<Record<string, HangulMasteryDTO>>({});
  const [blockInit, setBlockInit] = useState('ㅎ');
  const [blockMed, setBlockMed] = useState('ㅏ');
  const [blockFin, setBlockFin] = useState('ㄴ');

  // Sound Rules Engine
  const [soundInput, setSoundInput] = useState('한국어');

  // Speech Level, Hanja & Grammar Deconstructor
  const [activeSpeechLevel, setActiveSpeechLevel] = useState<'formal' | 'polite' | 'casual'>('polite');
  const [showMorphologyColors, setShowMorphologyColors] = useState(true);
  const [morphInput, setMorphInput] = useState(CURATED_DECONSTRUCTIONS[0].sentence);
  const [selectedHanjaIdx, setSelectedHanjaIdx] = useState(0);

  // Conjugation Rapid-Fire & Dictation & Typing Practice
  const [conjIdx, setConjIdx] = useState(0);
  const [conjSelected, setConjSelected] = useState<string | null>(null);
  const [conjStreak, setConjStreak] = useState(0);
  const [dictIdx, setDictIdx] = useState(0);
  const [dictInput, setDictInput] = useState('');
  const [dictChecked, setDictChecked] = useState(false);
  const [showDictKb, setShowDictKb] = useState(true);
  const [typingIdx, setTypingIdx] = useState(0);
  const [typingInput, setTypingInput] = useState('');

  // Bookmarks / Note Pins
  const [bookmarks, setBookmarks] = useState<BookmarkPinDTO[]>([]);
  const [bmLoading, setBmLoading] = useState(false);
  const [bmError, setBmError] = useState<string | null>(null);
  const [bmTerm, setBmTerm] = useState('');
  const [bmTranslation, setBmTranslation] = useState('');
  const [bmNote, setBmNote] = useState('');
  const [notice, setNotice] = useState<string | null>(null);
  const [fallbackWarning, setFallbackWarning] = useState<string | null>(null);

  useEffect(() => {
    return onAudioFallback(({ text }) => {
      setFallbackWarning(`Using browser TTS fallback for "${text}" (no pre-generated MP3).`);
    });
  }, []);

  const loadMastery = useCallback(async () => {
    try {
      const list = await api.getHangulMastery();
      const map: Record<string, HangulMasteryDTO> = {};
      for (const item of list) map[item.jamo] = item;
      setMasteryMap(map);
    } catch {
      // non-fatal on initial load
    }
  }, []);

  const loadBookmarks = useCallback(async () => {
    setBmLoading(true);
    setBmError(null);
    try {
      const rows = await api.getBookmarks();
      setBookmarks(rows);
    } catch (err) {
      setBmError(err instanceof Error ? err.message : 'Could not load saved notes');
    } finally {
      setBmLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadMastery();
    void loadBookmarks();
  }, [loadMastery, loadBookmarks]);

  const handleTraceScored = async (accuracy: number) => {
    try {
      const res = await api.upsertHangulMastery({
        jamo: selectedJamo.glyph,
        category: selectedJamo.category,
        accuracy,
      });
      setMasteryMap((prev) => ({ ...prev, [res.entry.jamo]: res.entry }));
    } catch {
      // local score still displays
    }
  };

  const handlePinWord = async (term: string, translation: string, romanization = '', note = '') => {
    try {
      const res = await api.saveBookmark({
        itemType: 'phrase',
        itemKey: `ko:${term}`,
        term,
        translation,
        romanization,
        note,
      });
      setBookmarks((prev) => {
        const rest = prev.filter((b) => b.id !== res.bookmark.id);
        return [res.bookmark, ...rest];
      });
      setNotice(`Pinned "${term}" to Saved Deck.`);
      window.setTimeout(() => setNotice(null), 2400);
    } catch (err) {
      setNotice(err instanceof Error ? err.message : 'Unable to save pin.');
    }
  };

  const handleCreateBookmark = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!bmTerm.trim() || !bmTranslation.trim()) return;
    await handlePinWord(bmTerm.trim(), bmTranslation.trim(), '', bmNote.trim());
    setBmTerm('');
    setBmTranslation('');
    setBmNote('');
  };

  const handleDeleteBookmark = async (id: string) => {
    try {
      await api.deleteBookmark(id);
      setBookmarks((prev) => prev.filter((b) => b.id !== id));
    } catch (err) {
      setBmError(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const builtSyllable = useMemo(
    () => composeHangulSyllable(blockInit, blockMed, blockFin) ?? '?',
    [blockInit, blockMed, blockFin]
  );

  const soundAnalysis = useMemo(
    () => analyzeKoreanPronunciation(soundInput),
    [soundInput]
  );

  const morphTokens = useMemo(
    () => deconstructKoreanSentence(morphInput),
    [morphInput]
  );

  const conjItem = CONJUGATION_DRILLS[conjIdx % CONJUGATION_DRILLS.length];
  const dictItem = DICTATION_SAMPLES[dictIdx % DICTATION_SAMPLES.length];
  const dictDiff = useMemo(
    () => diffKoreanCharacters(dictInput, dictItem.ko, { ignorePunctuation: true }),
    [dictInput, dictItem.ko]
  );
  const typingTarget = TYPING_TARGETS[typingIdx % TYPING_TARGETS.length];

  const categories: JamoCategory[] = [
    'basic_consonant',
    'aspirated_consonant',
    'tense_consonant',
    'basic_vowel',
    'compound_vowel',
  ];

  const masteredCount = Object.values(masteryMap).filter((m) => m.mastered).length;
  const selectedHanja = HANJA_ROOTS[selectedHanjaIdx];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)]">
            Hangul Lab & Kokoa Toolkit
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Stroke order, sound rules, speech levels, Hanja roots, morphology, and typing drills.
          </p>
        </div>

        <div className="flex items-center gap-1.5 text-xs">
          <span className="text-[var(--text-secondary)] mr-1">Audio speed:</span>
          {([0.6, 0.8, 1.0] as const).map((rate) => (
            <button
              key={rate}
              type="button"
              onClick={() => setSpeed(rate)}
              className={`min-h-[38px] px-2.5 rounded-lg border font-mono-num font-medium transition ${
                speed === rate
                  ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)]'
              }`}
            >
              {rate}x
            </button>
          ))}
        </div>
      </div>

      {fallbackWarning && (
        <div
          role="status"
          className="px-4 py-2 rounded-lg border border-[var(--accent-ochre)] bg-[var(--accent-ochre-soft)] text-xs font-medium text-[var(--accent-ochre)] flex items-center justify-between gap-2"
        >
          <span>{fallbackWarning}</span>
          <button type="button" onClick={() => setFallbackWarning(null)} className="underline text-[11px]">
            Dismiss
          </button>
        </div>
      )}

      {notice && (
        <div
          role="status"
          className="px-4 py-2.5 rounded-lg border border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] text-xs font-medium text-[var(--accent-jade)]"
        >
          {notice}
        </div>
      )}

      {/* Sub-navigation */}
      <div
        role="tablist"
        aria-label="Hangul Lab sections"
        className="flex flex-wrap gap-1.5"
      >
        {(
          [
            { id: 'chart', label: `Chart & Strokes (${masteredCount}/40)` },
            { id: 'sound', label: 'Sound Rules' },
            { id: 'grammar', label: 'Speech, Hanja & Grammar' },
            { id: 'drills', label: 'Drills, Dictation & Typing' },
            { id: 'deck', label: `Saved Deck (${bookmarks.length})` },
          ] as Array<{ id: LabTab; label: string }>
        ).map((item) => (
          <button
            key={item.id}
            type="button"
            role="tab"
            aria-selected={tab === item.id}
            onClick={() => setTab(item.id)}
            className={`min-h-[42px] px-3.5 rounded-lg border text-xs font-semibold transition ${
              tab === item.id
                ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-fill)] text-white'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {item.label}
          </button>
        ))}
      </div>

      {/* TAB 1: Full 40 Jamo Chart, Stroke Canvas, Syllable Builder & Batchim */}
      {tab === 'chart' && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <div className="editorial-card p-5 space-y-5">
              {categories.map((cat) => {
                const items = HANGUL_JAMO_CHART.filter((j) => j.category === cat);
                return (
                  <div key={cat} className="space-y-2">
                    <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                      {CATEGORY_LABELS[cat]}
                    </h2>
                    <div className="grid grid-cols-5 sm:grid-cols-7 gap-2">
                      {items.map((j) => {
                        const active = selectedJamo.glyph === j.glyph;
                        const isMastered = masteryMap[j.glyph]?.mastered;
                        return (
                          <button
                            key={j.glyph}
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedJamo(j);
                              setFallbackWarning(null);
                              playKoreanAudio(j.glyph, { rate: speed });
                            }}
                            className={`min-h-[56px] rounded-lg border flex flex-col items-center justify-center transition relative ${
                              active
                                ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                                : isMastered
                                  ? 'border-[var(--accent-jade)]/50 bg-[var(--accent-jade-soft)] text-[var(--text-primary)]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                            }`}
                          >
                            <span className="font-hangul text-xl font-bold leading-none">
                              {j.glyph}
                            </span>
                            <span className="font-mono-num text-[10px] text-[var(--text-secondary)] mt-1">
                              {j.romanization}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="editorial-card p-5 space-y-4">
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="font-hangul text-3xl font-bold text-[var(--text-primary)]">
                    {selectedJamo.glyph}
                  </p>
                  <p className="text-sm font-medium text-[var(--text-primary)]">
                    {selectedJamo.name}
                  </p>
                  <p className="text-xs font-mono-num text-[var(--text-secondary)]">
                    {selectedJamo.romanization} {selectedJamo.ipa}
                  </p>
                </div>
                <div className="flex flex-wrap justify-end gap-1.5">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFallbackWarning(null);
                      playKoreanAudio(selectedJamo.glyph, { rate: speed });
                    }}
                    className="min-h-[38px] inline-flex items-center gap-1 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium hover:border-[var(--accent-indigo)]"
                    aria-label={`Play Korean name for ${selectedJamo.glyph}`}
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>Name</span>
                  </button>
                  {selectedJamo.category.includes('consonant') && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setFallbackWarning(null);
                        playKoreanAudio(selectedJamo.glyph, { rate: speed, variant: 'syllable' });
                      }}
                      className="min-h-[38px] inline-flex items-center gap-1 px-2.5 rounded-lg border border-[var(--accent-indigo)]/50 bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)] text-xs font-semibold"
                      aria-label={`Play carrier syllable for ${selectedJamo.glyph}`}
                    >
                      <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Sound</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setFallbackWarning(null);
                      playKoreanAudio(selectedJamo.exampleWord, { rate: speed });
                    }}
                    className="min-h-[38px] inline-flex items-center gap-1 px-2.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium hover:border-[var(--border-strong)]"
                    aria-label={`Play example word ${selectedJamo.exampleWord}`}
                  >
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span className="font-hangul">{selectedJamo.exampleWord}</span>
                  </button>
                </div>
              </div>
              <p className="text-xs text-[var(--text-secondary)]">
                Example: <span className="font-hangul font-semibold text-[var(--text-primary)]">{selectedJamo.exampleWord}</span> ({selectedJamo.exampleMeaning})
              </p>

              <HangulStrokeCanvas
                jamo={selectedJamo}
                bestAccuracy={masteryMap[selectedJamo.glyph]?.bestAccuracy ?? 0}
                mastered={masteryMap[selectedJamo.glyph]?.mastered ?? false}
                brushStyle={brushStyle}
                onScored={(score) => void handleTraceScored(score)}
              />
            </div>
          </div>

          {/* Syllable Block Builder */}
          <div className="editorial-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Syllable Block Builder (초성 + 중성 + 종성)
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Combine initial consonant, vowel, and optional final batchim into one live block.
                </p>
              </div>
              <button
                type="button"
                onClick={() => speakText(builtSyllable, 'ko-KR', speed)}
                className="min-h-[44px] inline-flex items-center gap-2 px-4 rounded-lg bg-[var(--accent-indigo-fill)] text-white text-sm font-semibold"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span className="font-hangul text-xl">{builtSyllable}</span>
              </button>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
              <label className="space-y-1 text-xs font-medium text-[var(--text-secondary)]">
                <span>Initial (초성)</span>
                <select
                  value={blockInit}
                  onChange={(e) => setBlockInit(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-hangul text-base text-[var(--text-primary)]"
                >
                  {HANGUL_INITIAL_JAMO.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs font-medium text-[var(--text-secondary)]">
                <span>Medial Vowel (중성)</span>
                <select
                  value={blockMed}
                  onChange={(e) => setBlockMed(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-hangul text-base text-[var(--text-primary)]"
                >
                  {HANGUL_MEDIAL_JAMO.map((v) => (
                    <option key={v} value={v}>{v}</option>
                  ))}
                </select>
              </label>

              <label className="space-y-1 text-xs font-medium text-[var(--text-secondary)]">
                <span>Final Batchim (종성, optional)</span>
                <select
                  value={blockFin}
                  onChange={(e) => setBlockFin(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-hangul text-base text-[var(--text-primary)]"
                >
                  {HANGUL_FINAL_JAMO.map((f) => (
                    <option key={f || 'none'} value={f}>{f || 'None'}</option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          {/* Batchim Reference Table */}
          <div className="editorial-card p-5 space-y-3 overflow-x-auto">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              7 Representative Batchim Sounds (받침)
            </h2>
            <table className="w-full text-sm border-collapse min-w-[560px]">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-left text-xs text-[var(--text-secondary)]">
                  <th className="py-2 pr-3 font-medium">Sound</th>
                  <th className="py-2 pr-3 font-medium">Batchim Letters</th>
                  <th className="py-2 pr-3 font-medium">Written / Spoken</th>
                  <th className="py-2 font-medium">Rule</th>
                </tr>
              </thead>
              <tbody>
                {BATCHIM_RULES.map((rule) => (
                  <tr key={rule.representative} className="border-b border-[var(--border-subtle)] last:border-b-0">
                    <td className="py-2.5 pr-3 font-hangul font-bold text-[var(--accent-indigo)]">
                      {rule.representative}{' '}
                      <span className="font-mono-num text-[11px] font-normal text-[var(--text-secondary)]">
                        {rule.soundLabel}
                      </span>
                    </td>
                    <td className="py-2.5 pr-3 font-hangul">{rule.letters.join(', ')}</td>
                    <td className="py-2.5 pr-3 font-hangul">
                      {rule.example} <span className="text-[var(--text-secondary)]">→</span>{' '}
                      <strong className="text-[var(--accent-jade)]">{rule.spoken}</strong>
                    </td>
                    <td className="py-2.5 text-xs text-[var(--text-secondary)]">{rule.rule}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: Sound Rules Engine */}
      {tab === 'sound' && (
        <div className="editorial-card p-5 sm:p-6 space-y-5">
          <div className="space-y-1">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Korean Sound Rules Engine (Written vs Spoken)
            </h2>
            <p className="text-xs text-[var(--text-secondary)]">
              Detects liaison (연음), nasalization (비음화), aspiration (격음화), tensification (경음화), palatalization (구개음화), and ㅎ weakening.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {['한국어', '감사합니다', '학교', '학생', '같이', '국물', '좋아요', '좋다', '입학', '음악'].map((word) => (
              <button
                key={word}
                type="button"
                onClick={() => {
                  setSoundInput(word);
                  speakText(word, 'ko-KR', speed);
                }}
                className={`min-h-[38px] px-3 rounded-lg border font-hangul text-sm transition ${
                  soundInput === word
                    ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)] font-semibold'
                    : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                }`}
              >
                {word}
              </button>
            ))}
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <label htmlFor="sound-input" className="sr-only">Enter Korean text to analyze pronunciation</label>
            <input
              id="sound-input"
              type="text"
              value={soundInput}
              onChange={(e) => setSoundInput(e.target.value)}
              placeholder="Type Korean word or phrase..."
              className="flex-1 min-h-[44px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-hangul text-base text-[var(--text-primary)]"
            />
            <button
              type="button"
              onClick={() => speakText(soundAnalysis.written, 'ko-KR', speed)}
              className="min-h-[44px] inline-flex items-center justify-center gap-2 px-4 rounded-lg bg-[var(--accent-indigo-fill)] text-white text-sm font-semibold"
            >
              <Volume2 className="w-4 h-4" aria-hidden="true" />
              <span>Play ({speed}x)</span>
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div className="editorial-subcard p-4 space-y-1">
              <p className="text-xs font-medium text-[var(--text-secondary)]">Written Hangul</p>
              <p className="font-hangul text-3xl font-bold text-[var(--text-primary)]">
                {soundAnalysis.written || '...'}
              </p>
            </div>
            <div className="editorial-subcard p-4 space-y-1 border-[var(--accent-jade)]/40">
              <p className="text-xs font-medium text-[var(--text-secondary)]">Actual Spoken Sound</p>
              <p className="font-hangul text-3xl font-bold text-[var(--accent-jade)]">
                {soundAnalysis.spoken || '...'}
              </p>
            </div>
          </div>

          <p className="text-xs text-[var(--text-secondary)]">
            Intonation guide: <span className="text-[var(--text-primary)] font-medium">{soundAnalysis.intonationHint}</span>
          </p>

          <div className="space-y-2">
            {soundAnalysis.rules.length === 0 ? (
              <p className="text-sm text-[var(--text-secondary)]">
                Pronounced directly as written with no consonant assimilation triggered.
              </p>
            ) : (
              soundAnalysis.rules.map((rule, idx) => (
                <div
                  key={`${rule.type}-${idx}`}
                  className="p-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex flex-wrap items-center gap-3"
                >
                  <span className="px-2 py-0.5 rounded text-xs font-semibold border border-[var(--accent-ochre)]/40 bg-[var(--accent-ochre-soft)] text-[var(--accent-ochre)]">
                    {rule.label} ({rule.koreanLabel})
                  </span>
                  <span className="text-sm text-[var(--text-primary)]">{rule.detail}</span>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Speech-Level Switcher, Grammar Deconstructor & Hanja Root Explorer */}
      {tab === 'grammar' && (
        <div className="space-y-6">
          {/* Speech-Level Switcher */}
          <div className="editorial-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Speech-Level & Politeness Switcher (존댓말 vs 반말)
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Switch core phrases across Formal Polite, Standard Polite, and Casual.
                </p>
              </div>
              <div className="flex gap-1.5">
                {(
                  [
                    { id: 'formal', label: '하십시오체 (Formal)' },
                    { id: 'polite', label: '해요체 (Polite)' },
                    { id: 'casual', label: '반말 (Casual)' },
                  ] as const
                ).map((lvl) => (
                  <button
                    key={lvl.id}
                    type="button"
                    onClick={() => setActiveSpeechLevel(lvl.id)}
                    className={`min-h-[38px] px-3 rounded-lg border text-xs font-semibold transition ${
                      activeSpeechLevel === lvl.id
                        ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                        : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                    }`}
                  >
                    {lvl.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-2">
              {SPEECH_LEVEL_PACKS.map((entry) => {
                const variant = entry[activeSpeechLevel];
                return (
                  <div
                    key={entry.id}
                    className="p-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-start justify-between gap-3"
                  >
                    <div className="space-y-1">
                      <p className="text-xs text-[var(--text-secondary)]">
                        {entry.meaning} ({entry.verbRoot})
                      </p>
                      <p className="font-hangul text-xl font-bold text-[var(--text-primary)]">
                        {variant.ko}
                      </p>
                      <p className="font-mono-num text-xs text-[var(--text-secondary)]">
                        {variant.romanization}
                      </p>
                      <p className="text-[11px] text-[var(--accent-ochre)] font-medium">
                        Use with: {variant.context} | Ending: {variant.highlight}
                      </p>
                    </div>
                    <div className="flex flex-col gap-1.5">
                      <button
                        type="button"
                        onClick={() => speakText(variant.ko, 'ko-KR', speed)}
                        aria-label={`Play ${variant.ko}`}
                        className="min-h-[38px] min-w-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handlePinWord(variant.ko, entry.meaning, variant.romanization, variant.context)}
                        aria-label={`Bookmark ${variant.ko}`}
                        className="min-h-[38px] min-w-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center"
                      >
                        <Bookmark className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Grammar Deconstructor */}
          <div className="editorial-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Grammar Morphology Deconstructor
              </h2>
              <button
                type="button"
                onClick={() => setShowMorphologyColors((v) => !v)}
                aria-pressed={showMorphologyColors}
                className="min-h-[38px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-semibold text-[var(--text-primary)]"
              >
                {showMorphologyColors ? 'Hide Color Coding' : 'Show Color Coding'}
              </button>
            </div>

            <div className="flex flex-wrap gap-2">
              {CURATED_DECONSTRUCTIONS.map((d) => (
                <button
                  key={d.sentence}
                  type="button"
                  onClick={() => setMorphInput(d.sentence)}
                  className={`min-h-[38px] px-3 rounded-lg border font-hangul text-xs transition ${
                    morphInput === d.sentence
                      ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)]'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                  }`}
                >
                  {d.sentence}
                </button>
              ))}
            </div>

            <label htmlFor="morph-input" className="sr-only">Sentence to deconstruct</label>
            <input
              id="morph-input"
              type="text"
              value={morphInput}
              onChange={(e) => setMorphInput(e.target.value)}
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-hangul text-base text-[var(--text-primary)]"
            />

            <div className="flex flex-wrap gap-2 pt-1">
              {morphTokens.map((tok, i) => (
                <div
                  key={`${tok.text}-${i}`}
                  className={`px-3 py-2 rounded-lg border text-center ${
                    showMorphologyColors
                      ? ROLE_CLASS[tok.role]
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                  }`}
                >
                  <p className="font-hangul text-lg font-semibold leading-tight">{tok.text}</p>
                  <p className="text-[10px] font-medium opacity-90 mt-0.5">{tok.label}</p>
                </div>
              ))}
            </div>

            <div className="flex flex-wrap gap-2 pt-2 border-t border-[var(--border-subtle)]">
              {ROLE_LEGEND.map((item) => (
                <span
                  key={item.role}
                  className={`px-2 py-0.5 rounded border text-[11px] font-medium ${ROLE_CLASS[item.role]}`}
                >
                  {item.label}
                </span>
              ))}
            </div>
          </div>

          {/* Hanja Root Explorer */}
          <div className="editorial-card p-5 space-y-4">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)] flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-[var(--accent-indigo)]" aria-hidden="true" />
              <span>Hanja Root Explorer (Contextual Etymology)</span>
            </h2>
            <div className="flex flex-wrap gap-2">
              {HANJA_ROOTS.map((entry, idx) => (
                <button
                  key={entry.word}
                  type="button"
                  onClick={() => setSelectedHanjaIdx(idx)}
                  className={`min-h-[40px] px-3 rounded-lg border font-hangul text-sm transition ${
                    idx === selectedHanjaIdx
                      ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)] font-semibold'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)]'
                  }`}
                >
                  {entry.word} ({entry.hanja})
                </button>
              ))}
            </div>

            <div className="grid gap-4 md:grid-cols-2">
              <div className="editorial-subcard p-4 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="font-hangul text-2xl font-bold text-[var(--text-primary)]">
                      {selectedHanja.word}{' '}
                      <span className="text-[var(--text-secondary)] font-normal">
                        {selectedHanja.hanja}
                      </span>
                    </p>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {selectedHanja.romanization}: {selectedHanja.meaning}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => speakText(selectedHanja.word, 'ko-KR', speed)}
                    className="min-h-[40px] min-w-[40px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] flex items-center justify-center"
                    aria-label={`Play ${selectedHanja.word}`}
                  >
                    <Volume2 className="w-4 h-4" aria-hidden="true" />
                  </button>
                </div>

                <div className="flex flex-wrap gap-2">
                  {selectedHanja.roots.map((r) => (
                    <div key={r.hanja} className="px-3 py-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)]">
                      <p className="font-hangul text-lg font-bold text-[var(--accent-indigo)]">
                        {r.hanja} <span className="text-sm text-[var(--text-primary)]">({r.hangul})</span>
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">{r.meaning}</p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="editorial-subcard p-4 space-y-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-[var(--text-secondary)]">
                  Linked Family Words
                </p>
                {selectedHanja.familyWords.map((fw) => (
                  <div
                    key={fw.word}
                    className="flex items-center justify-between gap-2 py-1.5 border-b border-[var(--border-subtle)] last:border-b-0 text-sm"
                  >
                    <span className="font-hangul font-semibold text-[var(--text-primary)]">
                      {fw.word}{' '}
                      <span className="text-xs font-normal text-[var(--text-secondary)]">{fw.hanja}</span>
                    </span>
                    <span className="text-xs text-[var(--text-secondary)]">{fw.meaning}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: Conjugation Rapid-Fire, Dictation & 2-Set Keyboard Practice */}
      {tab === 'drills' && (
        <div className="space-y-6">
          {/* Irregular Verb Conjugation Trainer */}
          <div className="editorial-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Irregular Verb & Conjugation Rapid-Fire
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Rule focus: {conjItem.ruleGroup}
                </p>
              </div>
              <span className="font-mono-num text-xs font-semibold px-2.5 py-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                Streak: {conjStreak}
              </span>
            </div>

            <div className="editorial-subcard p-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <p className="font-hangul text-2xl font-bold text-[var(--text-primary)]">
                  {conjItem.dictionaryForm}
                </p>
                <p className="text-xs text-[var(--text-secondary)]">
                  {conjItem.meaning} / Target: {conjItem.targetPrompt}
                </p>
              </div>
              <button
                type="button"
                onClick={() => speakText(conjItem.correctAnswer, 'ko-KR', speed)}
                className="min-h-[40px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-xs font-medium inline-flex items-center gap-1.5"
              >
                <Volume2 className="w-4 h-4" aria-hidden="true" />
                <span>Hear target</span>
              </button>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {conjItem.options.map((opt) => {
                const picked = conjSelected === opt;
                const isRight = opt === conjItem.correctAnswer;
                return (
                  <button
                    key={opt}
                    type="button"
                    disabled={conjSelected !== null}
                    onClick={() => {
                      setConjSelected(opt);
                      setConjStreak((s) => (opt === conjItem.correctAnswer ? s + 1 : 0));
                    }}
                    className={`min-h-[48px] px-3 rounded-lg border font-hangul text-base font-semibold transition ${
                      conjSelected !== null && isRight
                        ? 'border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] text-[var(--accent-jade)]'
                        : picked && !isRight
                          ? 'border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-primary)] hover:border-[var(--border-strong)]'
                    }`}
                  >
                    {opt}
                  </button>
                );
              })}
            </div>

            {conjSelected && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-[var(--border-subtle)]">
                <p className="text-xs text-[var(--text-secondary)]">{conjItem.explanation}</p>
                <button
                  type="button"
                  onClick={() => {
                    setConjSelected(null);
                    setConjIdx((i) => i + 1);
                  }}
                  className="min-h-[40px] px-4 rounded-lg bg-[var(--accent-indigo-fill)] text-white text-xs font-semibold"
                >
                  Next Verb
                </button>
              </div>
            )}
          </div>

          {/* Dictation & Listening-Only (받아쓰기) */}
          <div className="editorial-card p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                  Dictation (받아쓰기)
                </h2>
                <p className="text-xs text-[var(--text-secondary)]">
                  Hangul stays hidden until you type what you hear.
                </p>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => speakText(dictItem.ko, 'ko-KR', speed)}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-[var(--accent-indigo-fill)] text-white text-xs font-semibold"
                >
                  <Volume2 className="w-4 h-4" aria-hidden="true" />
                  <span>Play Audio</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDictKb((v) => !v)}
                  className="min-h-[42px] inline-flex items-center gap-1.5 px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium"
                >
                  <Keyboard className="w-4 h-4" aria-hidden="true" />
                  <span>2-Set Keys</span>
                </button>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <label htmlFor="dictation-input" className="sr-only">Type what you heard in Korean</label>
              <input
                id="dictation-input"
                type="text"
                value={dictInput}
                onChange={(e) => {
                  setDictInput(e.target.value);
                  setDictChecked(false);
                }}
                placeholder="Type what you hear..."
                className="flex-1 min-h-[46px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-hangul text-lg text-[var(--text-primary)]"
              />
              <button
                type="button"
                onClick={() => setDictChecked(true)}
                className="min-h-[46px] px-4 rounded-lg border border-[var(--accent-indigo)] bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)] text-sm font-semibold"
              >
                Reveal & Check
              </button>
              <button
                type="button"
                onClick={() => {
                  setDictIdx((i) => i + 1);
                  setDictInput('');
                  setDictChecked(false);
                }}
                className="min-h-[46px] px-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] text-sm font-medium"
              >
                Next
              </button>
            </div>

            {dictChecked && (
              <div className="editorial-subcard p-4 space-y-2">
                <p className="text-xs text-[var(--text-secondary)]">
                  Target: <strong className="font-hangul text-base text-[var(--text-primary)]">{dictItem.ko}</strong> ({dictItem.meaning}) / Accuracy: <span className="font-mono-num font-bold">{dictDiff.accuracyPercent}%</span>
                </p>
                <div className="flex flex-wrap gap-1 font-hangul text-xl">
                  {dictDiff.cells.map((cell, i) => (
                    <span
                      key={i}
                      className={`px-2 py-0.5 rounded border ${
                        cell.status === 'match'
                          ? 'border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] text-[var(--accent-jade)]'
                          : cell.status === 'space'
                            ? 'border-transparent px-1.5'
                            : 'border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
                      }`}
                    >
                      {cell.status === 'space' ? ' ' : cell.actual || cell.expected}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {showDictKb && (
              <HangulKeyboard
                value={dictInput}
                onChange={(next) => {
                  setDictInput(next);
                  setDictChecked(false);
                }}
                onSubmit={() => setDictChecked(true)}
              />
            )}
          </div>

          {/* Daily 2-Set Typing Practice */}
          <div className="editorial-card p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
                Daily 2-Set (두벌식) Typing Practice
              </h2>
              <button
                type="button"
                onClick={() => {
                  setTypingIdx((i) => i + 1);
                  setTypingInput('');
                }}
                className="min-h-[38px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-xs font-medium"
              >
                Next Word
              </button>
            </div>
            <p className="font-hangul text-3xl font-bold text-[var(--text-primary)] tracking-wide">
              {typingTarget}
              {typingInput === typingTarget && (
                <CheckCircle2 className="inline w-5 h-5 ml-2 text-[var(--accent-jade)]" aria-hidden="true" />
              )}
            </p>
            <input
              type="text"
              value={typingInput}
              onChange={(e) => setTypingInput(e.target.value)}
              placeholder={`Type ${typingTarget}`}
              aria-label="Daily Hangul typing practice input"
              className="w-full min-h-[44px] px-3.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-hangul text-lg text-[var(--text-primary)]"
            />
            <HangulKeyboard value={typingInput} onChange={setTypingInput} />
          </div>
        </div>
      )}

      {/* TAB 5: Saved Vocabulary Deck & Custom Note Pins */}
      {tab === 'deck' && (
        <div className="space-y-5">
          <form onSubmit={handleCreateBookmark} className="editorial-card p-5 space-y-3">
            <h2 className="font-display text-lg font-semibold text-[var(--text-primary)]">
              Pin a Custom Word or Mnemonic
            </h2>
            <div className="grid gap-3 sm:grid-cols-3">
              <input
                type="text"
                required
                value={bmTerm}
                onChange={(e) => setBmTerm(e.target.value)}
                placeholder="Korean word (e.g. 편의점)"
                aria-label="Korean term"
                className="min-h-[44px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] font-hangul text-sm"
              />
              <input
                type="text"
                required
                value={bmTranslation}
                onChange={(e) => setBmTranslation(e.target.value)}
                placeholder="Meaning"
                aria-label="English meaning"
                className="min-h-[44px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
              />
              <input
                type="text"
                value={bmNote}
                onChange={(e) => setBmNote(e.target.value)}
                placeholder="Memory mnemonic or note"
                aria-label="Memory note"
                className="min-h-[44px] px-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-sm"
              />
            </div>
            <button
              type="submit"
              className="min-h-[44px] px-4 rounded-lg bg-[var(--accent-indigo-fill)] text-white text-sm font-semibold"
            >
              Save Pin
            </button>
          </form>

          {bmLoading ? (
            <p className="text-sm text-[var(--text-secondary)]">Loading saved notes...</p>
          ) : bmError ? (
            <p role="alert" className="text-sm text-[var(--accent-coral)]">{bmError}</p>
          ) : bookmarks.length === 0 ? (
            <div className="editorial-card p-6 text-sm text-[var(--text-secondary)]">
              No saved pins yet. Bookmark phrases from Speech Levels or add your own above.
            </div>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {bookmarks.map((bm) => (
                <div key={bm.id} className="editorial-card p-4 space-y-2">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-hangul text-xl font-bold text-[var(--text-primary)]">
                        {bm.term}
                      </p>
                      <p className="text-xs text-[var(--text-secondary)]">
                        {bm.translation} {bm.romanization ? `(${bm.romanization})` : ''}
                      </p>
                    </div>
                    <div className="flex gap-1">
                      <button
                        type="button"
                        onClick={() => speakText(bm.term, 'ko-KR', speed)}
                        aria-label={`Play ${bm.term}`}
                        className="min-h-[38px] min-w-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-center"
                      >
                        <Volume2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteBookmark(bm.id)}
                        aria-label={`Remove ${bm.term}`}
                        className="min-h-[38px] min-w-[38px] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-center text-[var(--accent-coral)]"
                      >
                        <Trash2 className="w-4 h-4" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                  {bm.note && (
                    <p className="text-xs px-2.5 py-1.5 rounded bg-[var(--bg-subtle)] text-[var(--text-secondary)]">
                      {bm.note}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
