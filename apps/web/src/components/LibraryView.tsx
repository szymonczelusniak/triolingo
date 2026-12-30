import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronRight,
  Code2,
  Copy,
  Download,
  FileJson,
  FolderPlus,
  Layers,
  Library as LibraryIcon,
  Plus,
  Search,
  Sparkles,
  Upload,
} from 'lucide-react';
import type {
  KnownWordStatus,
  LibraryCourseDTO,
  LibraryLessonDTO,
  UserStatsDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';
import { AudioWaveform } from './AudioWaveform';

interface LibraryViewProps {
  onCourseImported?: () => void;
  onStatsUpdated?: (stats: UserStatsDTO) => void;
}

const STARTER_COURSE_TEMPLATE = {
  id: 'course-de',
  code: 'de',
  name: 'German',
  nativeName: 'Deutsch',
  flagEmoji: '🇩🇪',
  speechLocale: 'de-DE',
  description:
    'Starter template course for German: café greetings, polite requests, and travel basics.',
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
                'Use "Ich hätte gern + Accusative" in cafés. Masculine nouns shift from "ein" to "einen" (einen Kaffee).',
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
              ],
              correctAnswer: 'Ich hätte gern einen Kaffee, bitte.',
              grammarNoteId: 'de-gn-1',
              audioText: 'Ich hätte gern einen Kaffee, bitte.',
            },
          ],
        },
      ],
    },
  ],
};

export const LibraryView: React.FC<LibraryViewProps> = ({
  onCourseImported,
  onStatsUpdated,
}) => {
  const [library, setLibrary] = useState<LibraryCourseDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Gallery vs single-course inspector
  const [selectedCourseId, setSelectedCourseId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [viewMode, setViewMode] = useState<'structured' | 'known' | 'json'>('structured');
  const [knownFilter, setKnownFilter] = useState<'all' | KnownWordStatus>('all');
  const [expandedUnits, setExpandedUnits] = useState<Record<string, boolean>>({});
  const [expandedLessons, setExpandedLessons] = useState<Record<string, boolean>>({});
  const [lessonJsonOpen, setLessonJsonOpen] = useState<Record<string, boolean>>({});
  const [copiedId, setCopiedId] = useState<string | null>(null);

  // Course Template & Importer drawer
  const [templateOpen, setTemplateOpen] = useState(false);
  const [templateText, setTemplateText] = useState(() =>
    JSON.stringify(STARTER_COURSE_TEMPLATE, null, 2)
  );
  const [importing, setImporting] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [importSuccess, setImportSuccess] = useState<string | null>(null);

  const loadLibrary = async () => {
    setLoading(true);
    try {
      const data = await api.getLibrary();
      setLibrary(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load course library');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLibrary();
  }, []);

  const selectedCourse = useMemo(
    () => library.find((c) => c.id === selectedCourseId) ?? null,
    [library, selectedCourseId]
  );

  // Expand first unit/lesson when entering a specific course
  const handleSelectCourse = (course: LibraryCourseDTO) => {
    setSelectedCourseId(course.id);
    setSearchQuery('');
    setViewMode('structured');
    if (course.units[0]) {
      setExpandedUnits({ [course.units[0].id]: true });
      if (course.units[0].lessons[0]) {
        setExpandedLessons({ [course.units[0].lessons[0].id]: true });
      }
    }
  };

  const filteredUnits = useMemo(() => {
    if (!selectedCourse) return [];
    const q = searchQuery.trim().toLowerCase();
    if (!q) return selectedCourse.units;

    return selectedCourse.units
      .map((unit) => {
        const lessons = unit.lessons.filter((lesson) => {
          const haystack = [
            lesson.title,
            lesson.subtitle,
            lesson.theme,
            ...lesson.grammarNotes.map((g) => `${g.title} ${g.summary}`),
            ...lesson.vocabulary.map((v) => `${v.term} ${v.translation}`),
            ...lesson.exercises.map((e) => `${e.prompt} ${e.correctAnswer}`),
          ]
            .join(' ')
            .toLowerCase();
          return haystack.includes(q);
        });
        return { ...unit, lessons };
      })
      .filter((u) => u.lessons.length > 0);
  }, [searchQuery, selectedCourse]);

  const handleCopyJson = async (id: string, data: unknown) => {
    try {
      const text = typeof data === 'string' ? data : JSON.stringify(data, null, 2);
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleDownloadTemplate = () => {
    const blob = new Blob([templateText], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'triolingo-course-template.json';
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportCourse = async () => {
    setImporting(true);
    setImportError(null);
    setImportSuccess(null);
    try {
      const parsed = JSON.parse(templateText);
      const imported = await api.importLibraryCourse(parsed);
      await loadLibrary();
      onCourseImported?.();
      setImportSuccess(
        `Course "${imported.name}" (${imported.totalLessons} lessons, ${imported.totalVocabulary} words) imported into your active bucket!`
      );
      setSelectedCourseId(imported.id);
      setTemplateOpen(false);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Invalid JSON or course schema'
      );
    } finally {
      setImporting(false);
    }
  };

  const toggleUnit = (unitId: string) =>
    setExpandedUnits((prev) => ({ ...prev, [unitId]: !prev[unitId] }));

  const toggleLesson = (lessonId: string) =>
    setExpandedLessons((prev) => ({ ...prev, [lessonId]: !prev[lessonId] }));

  const handleToggleKnown = async (
    vocabularyId: string,
    currentStatus?: KnownWordStatus
  ) => {
    const nextKnown = currentStatus !== 'known';
    const res = await api.markWordKnown(vocabularyId, nextKnown);
    onStatsUpdated?.(res.stats);
    setLibrary((prev) =>
      prev.map((course) => ({
        ...course,
        units: course.units.map((unit) => ({
          ...unit,
          lessons: unit.lessons.map((lesson) => ({
            ...lesson,
            vocabulary: lesson.vocabulary.map((v) =>
              v.id === vocabularyId ? { ...v, knownStatus: res.knownStatus } : v
            ),
          })),
        })),
      }))
    );
  };

  const courseVocabFlat = useMemo(() => {
    if (!selectedCourse) return [];
    const q = searchQuery.trim().toLowerCase();
    return selectedCourse.units
      .flatMap((u) =>
        u.lessons.flatMap((l) =>
          l.vocabulary.map((v) => ({
            ...v,
            unitTitle: `Unit ${u.order}: ${u.title}`,
            lessonTitle: l.title,
          }))
        )
      )
      .filter((v) => {
        const status = v.knownStatus ?? 'unseen';
        if (knownFilter !== 'all' && status !== knownFilter) return false;
        if (!q) return true;
        return (
          v.term.toLowerCase().includes(q) ||
          v.translation.toLowerCase().includes(q)
        );
      });
  }, [knownFilter, searchQuery, selectedCourse]);

  const renderLessonStructured = (lesson: LibraryLessonDTO, speechLocale: string) => {
    const showRaw = Boolean(lessonJsonOpen[lesson.id]);
    return (
      <div className="mt-3 pt-4 border-t border-slate-200/80 dark:border-slate-700/80 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="font-phonetic px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300">
              id: {lesson.id}
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300 font-semibold">
              {lesson.grammarNotes.length} grammar notes
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 font-semibold">
              {lesson.vocabulary.length} vocab items
            </span>
            <span className="px-2.5 py-1 rounded-lg bg-orange-50 dark:bg-orange-950/60 text-[#FF6B4A] font-semibold">
              {lesson.exercises.length} exercises
            </span>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                setLessonJsonOpen((prev) => ({ ...prev, [lesson.id]: !prev[lesson.id] }))
              }
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Code2 className="w-3.5 h-3.5 text-indigo-500" />
              <span>{showRaw ? 'Hide Lesson JSON' : 'Raw Lesson JSON'}</span>
            </button>
            <button
              type="button"
              onClick={() => handleCopyJson(lesson.id, lesson)}
              className="px-3 py-1.5 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
            >
              {copiedId === lesson.id ? (
                <Check className="w-3.5 h-3.5 text-emerald-500" />
              ) : (
                <Copy className="w-3.5 h-3.5 text-slate-500" />
              )}
              <span>{copiedId === lesson.id ? 'Copied' : 'Copy JSON'}</span>
            </button>
          </div>
        </div>

        {showRaw && (
          <pre className="p-4 rounded-2xl bg-slate-950 text-slate-100 text-xs font-phonetic overflow-x-auto max-h-96 border border-slate-800">
            {JSON.stringify(lesson, null, 2)}
          </pre>
        )}

        {/* Teaching Pages (Textbook Lesson Content) */}
        {lesson.teachingPages && lesson.teachingPages.length > 0 && (
          <div className="space-y-2">
            <h5 className="text-xs font-bold uppercase tracking-wider text-sky-600 dark:text-sky-400 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              Textbook Lesson Pages ({lesson.teachingPages.length})
            </h5>
            <div className="grid gap-3 md:grid-cols-2">
              {lesson.teachingPages.map((tp) => (
                <div
                  key={tp.id}
                  className="p-3.5 rounded-2xl bg-sky-50/50 dark:bg-sky-950/25 border border-sky-200/80 dark:border-sky-800/60 space-y-1.5 text-xs"
                >
                  <span className="font-phonetic text-[10px] font-bold text-sky-700 dark:text-sky-300 uppercase">
                    {tp.badge}
                  </span>
                  <p className="font-display font-bold text-slate-900 dark:text-white">
                    {tp.title}
                  </p>
                  {tp.body.map((p, idx) => (
                    <p key={idx} className="text-slate-600 dark:text-slate-300 leading-relaxed">
                      {p}
                    </p>
                  ))}
                  {tp.table && (
                    <p className="font-phonetic text-[11px] text-indigo-600 dark:text-indigo-400">
                      Table: {tp.table.caption ?? tp.table.headers.join(' | ')} ({tp.table.rows.length} rows)
                    </p>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Grammar Notes */}
        {lesson.grammarNotes.length > 0 && (
          <div className="space-y-2">
            <h5 className="text-xs font-bold uppercase tracking-wider text-amber-600 dark:text-amber-400 flex items-center gap-1.5">
              <Sparkles className="w-3.5 h-3.5" />
              Grammar Notes
            </h5>
            <div className="grid gap-3 md:grid-cols-2">
              {lesson.grammarNotes.map((note) => (
                <div
                  key={note.id}
                  className="p-3.5 rounded-2xl bg-amber-50/60 dark:bg-amber-950/25 border border-amber-200/80 dark:border-amber-800/60 space-y-1.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <p className="font-display font-bold text-xs text-slate-900 dark:text-white">
                      {note.title}
                    </p>
                    <span className="font-phonetic text-[10px] text-amber-700 dark:text-amber-300">
                      {note.id} • {note.cefrLevel}
                    </span>
                  </div>
                  <p className="text-xs font-semibold text-indigo-700 dark:text-indigo-300">
                    {note.summary}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                    {note.explanation}
                  </p>
                  {note.examples.map((ex, i) => (
                    <div key={i} className="text-[11px] bg-white/80 dark:bg-slate-900/60 p-2 rounded-lg">
                      <p className="font-semibold text-slate-900 dark:text-white">{ex.target}</p>
                      <p className="text-slate-500 dark:text-slate-400">{ex.translation}</p>
                    </div>
                  ))}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Vocabulary Table */}
        {lesson.vocabulary.length > 0 && (
          <div className="space-y-2">
            <h5 className="text-xs font-bold uppercase tracking-wider text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
              <BookOpen className="w-3.5 h-3.5" />
              Vocabulary Lexicon
            </h5>
            <div className="overflow-x-auto rounded-2xl border border-slate-200 dark:border-slate-700">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 dark:bg-slate-900/70 text-slate-500 dark:text-slate-400 uppercase text-[10px]">
                  <tr>
                    <th className="py-2.5 px-3">Term</th>
                    <th className="py-2.5 px-3">Phonetic (IPA)</th>
                    <th className="py-2.5 px-3">POS</th>
                    <th className="py-2.5 px-3">Translation</th>
                    <th className="py-2.5 px-3">Example</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Audio</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {lesson.vocabulary.map((v) => {
                    const status = v.knownStatus ?? 'unseen';
                    return (
                      <tr key={v.id} className="bg-white dark:bg-slate-800/40">
                        <td className="py-2.5 px-3 font-bold text-slate-900 dark:text-white">
                          {v.term}
                        </td>
                        <td className="py-2.5 px-3 font-phonetic text-indigo-600 dark:text-indigo-400">
                          {v.phonetic}
                        </td>
                        <td className="py-2.5 px-3 font-phonetic text-slate-500">
                          {v.partOfSpeech}
                        </td>
                        <td className="py-2.5 px-3 font-medium text-slate-700 dark:text-slate-200">
                          {v.translation}
                        </td>
                        <td className="py-2.5 px-3 text-slate-500 dark:text-slate-400">
                          <span className="block text-slate-800 dark:text-slate-200">
                            {v.exampleSentence}
                          </span>
                          <span>{v.exampleTranslation}</span>
                        </td>
                        <td className="py-2.5 px-3">
                          <button
                            type="button"
                            onClick={() => handleToggleKnown(v.id, status)}
                            className={`px-2 py-1 rounded-lg text-[10px] font-bold uppercase cursor-pointer ${
                              status === 'known'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/60 dark:text-emerald-300'
                                : status === 'learning'
                                  ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300'
                                  : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                            }`}
                            title="Click to toggle Known status"
                          >
                            {status === 'known'
                              ? '✓ Known'
                              : status === 'learning'
                                ? 'Learning'
                                : 'Unseen'}
                          </button>
                        </td>
                        <td className="py-2.5 px-3">
                          <AudioWaveform
                            text={v.term}
                            lang={speechLocale}
                            compact
                            showSpeedToggle={false}
                          />
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* Exercises & Dialogues */}
        {lesson.exercises.length > 0 && (
          <div className="space-y-2">
            <h5 className="text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400 flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5" />
              Structured Exercises & Dialogues
            </h5>
            <div className="space-y-2.5">
              {lesson.exercises.map((ex) => (
                <div
                  key={ex.id}
                  className="p-3.5 rounded-2xl bg-slate-50 dark:bg-slate-900/60 border border-slate-200/80 dark:border-slate-700/80 text-xs space-y-1.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-phonetic font-bold text-indigo-600 dark:text-indigo-400">
                      #{ex.order} • {ex.type}
                    </span>
                    <span className="font-phonetic text-[10px] text-slate-400">
                      {ex.id}
                    </span>
                  </div>
                  <p className="font-semibold text-slate-900 dark:text-white">
                    {ex.prompt}
                  </p>
                  <p className="text-slate-600 dark:text-slate-300">
                    <strong className="text-emerald-600 dark:text-emerald-400">Answer:</strong>{' '}
                    <code className="px-1.5 py-0.5 rounded bg-white dark:bg-slate-800">
                      {ex.correctAnswer}
                    </code>
                    {ex.acceptedAnswers && ex.acceptedAnswers.length > 0 && (
                      <span className="ml-2 text-slate-500">
                        (Accepted: {ex.acceptedAnswers.join(', ')})
                      </span>
                    )}
                  </p>
                  {ex.options && (
                    <p className="text-slate-500 dark:text-slate-400">
                      Options: {ex.options.join(' | ')}
                    </p>
                  )}
                  {ex.wordBank && (
                    <p className="text-slate-500 dark:text-slate-400">
                      Word Bank: [{ex.wordBank.join(', ')}]
                    </p>
                  )}
                  {ex.pairs && (
                    <p className="text-slate-500 dark:text-slate-400">
                      Pairs: {ex.pairs.map((p) => `${p.left} ↔ ${p.right}`).join(' • ')}
                    </p>
                  )}
                  {ex.dialogueLines && (
                    <div className="pt-1 space-y-1 pl-3 border-l-2 border-indigo-300 dark:border-indigo-700">
                      {ex.dialogueLines.map((dl) => (
                        <p key={dl.id} className="text-[11px] text-slate-700 dark:text-slate-300">
                          <strong>{dl.speaker}:</strong> {dl.text}{' '}
                          <span className="opacity-70">({dl.translation})</span>
                        </p>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <span className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
            <LibraryIcon className="w-4 h-4" />
            Course Gallery & Curriculum Studio
          </span>
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-slate-900 dark:text-white mt-1">
            {selectedCourse
              ? `${selectedCourse.flagEmoji} ${selectedCourse.name} Inspector`
              : 'Course Library Gallery'}
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {selectedCourse
              ? `Inspecting structured units, grammar notes, vocabulary, and raw JSON for ${selectedCourse.name}.`
              : 'Select a course from the gallery to inspect its full curriculum, or use the Course Template to add a new language.'}
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setTemplateOpen((v) => !v);
            setImportError(null);
            setImportSuccess(null);
          }}
          className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-xs font-bold border-2 transition cursor-pointer self-start sm:self-auto ${
            templateOpen
              ? 'border-indigo-600 bg-indigo-600 text-white'
              : 'border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 text-slate-700 dark:text-slate-200 hover:border-indigo-400'
          }`}
        >
          <FolderPlus className="w-4 h-4" />
          <span>{templateOpen ? 'Close Course Template' : 'New Course Template / Import'}</span>
        </button>
      </div>

      {importSuccess && (
        <div className="p-3.5 rounded-2xl bg-emerald-50 dark:bg-emerald-950/50 border border-emerald-200 dark:border-emerald-800 text-xs font-semibold text-emerald-800 dark:text-emerald-200 flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{importSuccess}</span>
        </div>
      )}

      {/* COURSE TEMPLATE & IMPORTER PANEL */}
      {templateOpen && (
        <div className="tactile-card rounded-3xl p-6 space-y-4 border-indigo-200 dark:border-indigo-800/70">
          <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-100 dark:border-slate-700">
            <div>
              <h2 className="font-display text-lg font-extrabold text-slate-900 dark:text-white">
                Course Authoring Template & Live Importer
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Edit the starter template (or see{' '}
                <code className="font-phonetic">prisma/seed-data/course-template.ts</code>) and import directly into your active bucket.
              </p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => handleCopyJson('course-template', templateText)}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                {copiedId === 'course-template' ? (
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                ) : (
                  <Copy className="w-3.5 h-3.5" />
                )}
                <span>{copiedId === 'course-template' ? 'Copied' : 'Copy Template'}</span>
              </button>

              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Download .json</span>
              </button>
            </div>
          </div>

          {importError && (
            <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/50 border border-rose-200 dark:border-rose-800 text-xs font-semibold text-rose-800 dark:text-rose-200 flex items-center gap-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{importError}</span>
            </div>
          )}

          <textarea
            value={templateText}
            onChange={(e) => setTemplateText(e.target.value)}
            rows={14}
            spellCheck={false}
            className="w-full p-4 rounded-2xl bg-slate-950 text-slate-100 text-xs font-phonetic border border-slate-800 focus:outline-none focus:border-indigo-500"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() =>
                setTemplateText(JSON.stringify(STARTER_COURSE_TEMPLATE, null, 2))
              }
              className="text-xs font-semibold text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 cursor-pointer"
            >
              Reset to German Starter Template
            </button>

            <button
              type="button"
              disabled={importing}
              onClick={handleImportCourse}
              className="tactile-btn px-5 py-2.5 rounded-2xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-display font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
            >
              <Upload className="w-4 h-4" />
              <span>{importing ? 'Importing Course...' : 'Import Course into Bucket'}</span>
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div className="tactile-card rounded-3xl p-12 text-center text-slate-500">
          Loading course gallery...
        </div>
      ) : error ? (
        <div className="tactile-card rounded-3xl p-8 text-center text-rose-600 font-bold">
          {error}
        </div>
      ) : !selectedCourse ? (
        /* STEP 1: COURSE GALLERY (must select one course to inspect) */
        <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
          {library.map((course) => (
            <div
              key={course.id}
              className="editorial-card p-6 flex flex-col justify-between gap-5 hover:border-[var(--accent-indigo)] transition"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="px-2.5 py-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] font-mono-num text-xs font-bold uppercase text-[var(--text-primary)]">
                      {course.code}
                    </span>
                    <div>
                      <h2 className="font-display text-xl font-bold text-[var(--text-primary)]">
                        {course.name}
                      </h2>
                      <p className="font-hangul text-xs font-medium text-[var(--text-secondary)]">
                        {course.nativeName} | <span className="font-mono-num">{course.speechLocale}</span>
                      </p>
                    </div>
                  </div>
                  <span className="font-phonetic text-[11px] px-2 py-0.5 rounded-lg bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                    {course.code.toUpperCase()}
                  </span>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {course.description}
                </p>

                <div className="grid grid-cols-2 gap-2 pt-1 text-xs">
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                    <p className="text-[10px] text-slate-500 uppercase font-bold">Units / Lessons</p>
                    <p className="font-display font-bold text-slate-900 dark:text-white">
                      {course.totalUnits} units • {course.totalLessons} lessons
                    </p>
                  </div>
                  <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-slate-900/60">
                    <p className="text-[10px] text-slate-500 uppercase font-bold">Content</p>
                    <p className="font-display font-bold text-indigo-600 dark:text-indigo-400">
                      {course.totalVocabulary} words • {course.totalExercises} ex
                    </p>
                  </div>
                </div>

                {course.diacritics.length > 0 && (
                  <p className="font-phonetic text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    Chars: {course.diacritics.join(' ')}
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={() => handleSelectCourse(course)}
                className="w-full tactile-btn bg-indigo-600 hover:bg-indigo-700 text-white font-display font-bold text-xs py-3 px-4 rounded-2xl inline-flex items-center justify-center gap-2 cursor-pointer"
              >
                <span>Inspect {course.name} Content</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ))}

          {/* Add Course Template Gallery Card */}
          <button
            type="button"
            onClick={() => setTemplateOpen(true)}
            className="rounded-xl p-6 border border-dashed border-[var(--border-strong)] hover:border-[var(--accent-indigo)] bg-[var(--bg-subtle)]/50 flex flex-col items-center justify-center text-center gap-3 min-h-[240px] transition"
          >
            <span className="w-12 h-12 rounded-2xl bg-indigo-100 dark:bg-indigo-950 text-indigo-600 dark:text-indigo-300 flex items-center justify-center">
              <Plus className="w-6 h-6" />
            </span>
            <div>
              <p className="font-display font-bold text-base text-slate-900 dark:text-white">
                Implement a New Course
              </p>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 max-w-[220px]">
                Open the starter template, customize units/lessons, and import it straight into your app.
              </p>
            </div>
          </button>
        </div>
      ) : (
        /* STEP 2: SINGLE COURSE INSPECTOR */
        <div className="space-y-5">
          {/* Inspector Top Controls */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setSelectedCourseId(null)}
                className="px-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 hover:border-indigo-400 text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to Course Gallery</span>
              </button>

              <div className="inline-flex p-1 rounded-2xl bg-slate-100 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => setViewMode('structured')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    viewMode === 'structured'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <BookOpen className="w-3.5 h-3.5" />
                  <span>Structured View</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('known')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    viewMode === 'known'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <Check className="w-3.5 h-3.5 text-emerald-500" />
                  <span>Known Words</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('json')}
                  className={`px-3.5 py-1.5 rounded-xl text-xs font-bold inline-flex items-center gap-1.5 transition cursor-pointer ${
                    viewMode === 'json'
                      ? 'bg-white dark:bg-slate-700 text-slate-900 dark:text-white shadow-sm'
                      : 'text-slate-500 dark:text-slate-400'
                  }`}
                >
                  <FileJson className="w-3.5 h-3.5" />
                  <span>Course Raw JSON</span>
                </button>
              </div>
            </div>

            {viewMode !== 'json' && (
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder={`Search inside ${selectedCourse.name}...`}
                  className="w-full pl-10 pr-4 py-2 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-sm focus:outline-none focus:border-indigo-500"
                />
              </div>
            )}
          </div>

          {viewMode === 'json' ? (
            <div className="tactile-card rounded-3xl p-6 space-y-4">
              <div className="flex items-center justify-between">
                <span className="font-phonetic text-xs font-bold text-indigo-600 dark:text-indigo-400">
                  {selectedCourse.id}.json ({selectedCourse.totalLessons} lessons,{' '}
                  {selectedCourse.totalVocabulary} vocab)
                </span>
                <button
                  type="button"
                  onClick={() => handleCopyJson(selectedCourse.id, selectedCourse)}
                  className="px-3.5 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold inline-flex items-center gap-1.5 cursor-pointer"
                >
                  {copiedId === selectedCourse.id ? (
                    <Check className="w-3.5 h-3.5" />
                  ) : (
                    <Copy className="w-3.5 h-3.5" />
                  )}
                  <span>
                    {copiedId === selectedCourse.id ? 'Copied JSON' : 'Copy Course JSON'}
                  </span>
                </button>
              </div>
              <pre className="p-4 rounded-2xl bg-slate-950 text-slate-100 text-xs font-phonetic overflow-auto max-h-[640px] border border-slate-800">
                {JSON.stringify(selectedCourse, null, 2)}
              </pre>
            </div>
          ) : viewMode === 'known' ? (
            <div className="editorial-card p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h2 className="font-display text-lg font-bold text-[var(--text-primary)]">
                    Known Words Library: {selectedCourse.name}
                  </h2>
                  <p className="text-xs text-[var(--text-secondary)]">
                    Already known words are marked automatically as you study and review, or toggle any word manually.
                  </p>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  {(['all', 'known', 'learning', 'unseen'] as const).map((status) => (
                    <button
                      key={status}
                      type="button"
                      onClick={() => setKnownFilter(status)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase cursor-pointer ${
                        knownFilter === status
                          ? 'bg-indigo-600 text-white'
                          : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      {status}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                {courseVocabFlat.map((v) => {
                  const status = v.knownStatus ?? 'unseen';
                  return (
                    <div
                      key={v.id}
                      className="p-4 rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/50 flex items-start justify-between gap-3"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-display font-bold text-sm text-slate-900 dark:text-white">
                            {v.term}
                          </span>
                          <span className="font-phonetic text-xs text-indigo-600 dark:text-indigo-400">
                            {v.phonetic}
                          </span>
                        </div>
                        <p className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {v.translation}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400">
                          {v.unitTitle} • {v.lessonTitle}
                        </p>
                      </div>

                      <div className="flex flex-col items-end gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => handleToggleKnown(v.id, status)}
                          className={`px-2.5 py-1 rounded-xl text-[11px] font-bold cursor-pointer ${
                            status === 'known'
                              ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950/70 dark:text-emerald-300'
                              : status === 'learning'
                                ? 'bg-amber-100 text-amber-800 dark:bg-amber-950/70 dark:text-amber-300'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {status === 'known'
                            ? '✓ Known'
                            : status === 'learning'
                              ? 'Learning'
                              : 'Mark Known'}
                        </button>
                        <AudioWaveform
                          text={v.term}
                          lang={selectedCourse.speechLocale}
                          compact
                          showSpeedToggle={false}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="tactile-card rounded-3xl p-6 space-y-5">
              {/* Single Course Summary Header */}
              <div className="flex flex-wrap items-start justify-between gap-4 pb-4 border-b border-slate-100 dark:border-slate-700/70">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-xl font-extrabold text-slate-900 dark:text-white">
                      {selectedCourse.flagEmoji} {selectedCourse.name} ({selectedCourse.nativeName})
                    </h2>
                    <span className="font-phonetic text-xs px-2.5 py-0.5 rounded-full bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300">
                      {selectedCourse.id} • {selectedCourse.speechLocale}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                    {selectedCourse.description}
                  </p>
                  <p className="font-phonetic text-[11px] text-indigo-600 dark:text-indigo-400 mt-1.5">
                    Diacritics: {selectedCourse.diacritics.join(' ')}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2 text-xs font-bold">
                  <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800">
                    {selectedCourse.totalUnits} Units
                  </span>
                  <span className="px-3 py-1.5 rounded-xl bg-slate-100 dark:bg-slate-800">
                    {selectedCourse.totalLessons} Lessons
                  </span>
                  <span className="px-3 py-1.5 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300">
                    {selectedCourse.totalVocabulary} Vocab
                  </span>
                  <span className="px-3 py-1.5 rounded-xl bg-indigo-50 dark:bg-indigo-950/60 text-indigo-700 dark:text-indigo-300">
                    {selectedCourse.totalExercises} Exercises
                  </span>
                </div>
              </div>

              {/* Units Accordion */}
              <div className="space-y-3">
                {filteredUnits.map((unit) => {
                  const unitOpen = Boolean(expandedUnits[unit.id] || searchQuery.trim());
                  return (
                    <div
                      key={unit.id}
                      className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-slate-50/60 dark:bg-slate-900/40 overflow-hidden"
                    >
                      <button
                        type="button"
                        onClick={() => toggleUnit(unit.id)}
                        className="w-full p-4 flex items-center justify-between gap-3 text-left hover:bg-slate-100/70 dark:hover:bg-slate-800/60 transition cursor-pointer"
                      >
                        <div>
                          <span className="text-[11px] font-bold uppercase tracking-wider text-indigo-600 dark:text-indigo-400">
                            Unit {unit.order} • CEFR {unit.cefrLevel} • {unit.theme}
                          </span>
                          <h3 className="font-display font-bold text-base text-slate-900 dark:text-white">
                            {unit.title}
                          </h3>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {unit.description}
                          </p>
                        </div>
                        {unitOpen ? (
                          <ChevronDown className="w-5 h-5 text-slate-400 shrink-0" />
                        ) : (
                          <ChevronRight className="w-5 h-5 text-slate-400 shrink-0" />
                        )}
                      </button>

                      {unitOpen && (
                        <div className="px-4 pb-4 space-y-2.5">
                          {unit.lessons.map((lesson) => {
                            const lessonOpen = Boolean(
                              expandedLessons[lesson.id] || searchQuery.trim()
                            );
                            return (
                              <div
                                key={lesson.id}
                                className="rounded-2xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800/70 p-4"
                              >
                                <button
                                  type="button"
                                  onClick={() => toggleLesson(lesson.id)}
                                  className="w-full flex items-center justify-between gap-3 text-left cursor-pointer"
                                >
                                  <div>
                                    <span className="text-[11px] font-bold text-slate-400 uppercase">
                                      Lesson {lesson.order} • {lesson.cefrLevel} • {lesson.theme} •{' '}
                                      {lesson.estimatedMinutes}m • +{lesson.xpReward} XP
                                    </span>
                                    <h4 className="font-display font-bold text-sm text-slate-900 dark:text-white">
                                      {lesson.title}
                                    </h4>
                                    <p className="text-xs text-slate-500 dark:text-slate-400">
                                      {lesson.subtitle}
                                    </p>
                                  </div>
                                  {lessonOpen ? (
                                    <ChevronDown className="w-4 h-4 text-slate-400 shrink-0" />
                                  ) : (
                                    <ChevronRight className="w-4 h-4 text-slate-400 shrink-0" />
                                  )}
                                </button>

                                {lessonOpen &&
                                  renderLessonStructured(lesson, selectedCourse.speechLocale)}
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
