import type { KnownWordStatus, VocabularyItemDTO } from './types.js';

export interface LexiconSegment {
  text: string;
  vocab?: VocabularyItemDTO;
}

const WORD_CHAR_RE = /[\p{L}\p{M}\p{N}]/u;
const EDGE_PUNCT_RE = /^[\s¡¿"'«»()[\].,!?;:—-]+|[\s"'«»()[\].,!?;:—-]+$/gu;

function statusRank(status?: KnownWordStatus): number {
  if (status === 'unseen') return 3;
  if (status === 'learning') return 2;
  return 1;
}

interface MatchCandidate {
  vocab: VocabularyItemDTO;
  needleLower: string;
}

function buildCandidates(vocabulary: VocabularyItemDTO[]): MatchCandidate[] {
  const candidates: MatchCandidate[] = [];
  const seenNeedles = new Set<string>();

  for (const vocab of vocabulary) {
    const raw = vocab.term.trim();
    if (!raw) continue;

    const stripped = raw.replace(EDGE_PUNCT_RE, '').trim();
    const forms = stripped && stripped.toLowerCase() !== raw.toLowerCase()
      ? [raw, stripped]
      : [raw];

    for (const form of forms) {
      const lower = form.toLowerCase();
      if (lower.length < 2 && !WORD_CHAR_RE.test(lower)) continue;
      const key = `${vocab.id}::${lower}`;
      if (seenNeedles.has(key)) continue;
      seenNeedles.add(key);
      candidates.push({ vocab, needleLower: lower });
    }
  }

  candidates.sort((a, b) => {
    if (b.needleLower.length !== a.needleLower.length) {
      return b.needleLower.length - a.needleLower.length;
    }
    return statusRank(b.vocab.knownStatus) - statusRank(a.vocab.knownStatus);
  });

  return candidates;
}

/**
 * Splits `text` into plain segments and vocabulary-matched segments using Unicode
 * word-boundary rules so Spanish/Polish/Swedish diacritics match accurately.
 */
export function findLexiconSegments(
  text: string,
  vocabulary: VocabularyItemDTO[]
): LexiconSegment[] {
  if (!text || vocabulary.length === 0) {
    return text ? [{ text }] : [];
  }

  const lower = text.toLowerCase();
  const candidates = buildCandidates(vocabulary);
  const intervals: Array<{ start: number; end: number; vocab: VocabularyItemDTO }> = [];

  for (const { vocab, needleLower } of candidates) {
    let searchFrom = 0;
    while (searchFrom < lower.length) {
      const idx = lower.indexOf(needleLower, searchFrom);
      if (idx === -1) break;
      const end = idx + needleLower.length;

      const needleStartsWord = WORD_CHAR_RE.test(needleLower[0] ?? '');
      const needleEndsWord = WORD_CHAR_RE.test(needleLower[needleLower.length - 1] ?? '');

      const prevChar = idx > 0 ? text[idx - 1] : '';
      const nextChar = end < text.length ? text[end] : '';

      const leftOk = !needleStartsWord || !prevChar || !WORD_CHAR_RE.test(prevChar);
      const rightOk = !needleEndsWord || !nextChar || !WORD_CHAR_RE.test(nextChar);

      if (leftOk && rightOk) {
        const overlaps = intervals.some(
          (iv) => !(end <= iv.start || idx >= iv.end)
        );
        if (!overlaps) {
          intervals.push({ start: idx, end, vocab });
        }
      }
      searchFrom = idx + Math.max(1, needleLower.length);
    }
  }

  if (intervals.length === 0) {
    return [{ text }];
  }

  intervals.sort((a, b) => a.start - b.start);

  const segments: LexiconSegment[] = [];
  let cursor = 0;
  for (const iv of intervals) {
    if (iv.start > cursor) {
      segments.push({ text: text.slice(cursor, iv.start) });
    }
    segments.push({
      text: text.slice(iv.start, iv.end),
      vocab: iv.vocab,
    });
    cursor = iv.end;
  }
  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor) });
  }

  return segments;
}

/**
 * Returns unique matched VocabularyItemDTO items found across one or more strings.
 */
export function extractMatchedVocabulary(
  texts: Array<string | undefined | null>,
  vocabulary: VocabularyItemDTO[],
  statusFilter?: KnownWordStatus
): VocabularyItemDTO[] {
  if (vocabulary.length === 0) return [];
  const filtered = statusFilter
    ? vocabulary.filter((v) => (v.knownStatus ?? 'unseen') === statusFilter)
    : vocabulary;
  if (filtered.length === 0) return [];

  const matchedById = new Map<string, VocabularyItemDTO>();
  for (const t of texts) {
    if (!t) continue;
    for (const seg of findLexiconSegments(t, filtered)) {
      if (seg.vocab && !matchedById.has(seg.vocab.id)) {
        matchedById.set(seg.vocab.id, seg.vocab);
      }
    }
  }

  return Array.from(matchedById.values());
}
