import { describe, expect, it } from 'vitest';
import { EDITION_ROUTES } from '@triolingo/shared';
import {
  pathFromRouteKey,
  routeKeyFromPathname,
} from '../apps/web/src/lib/router';
import {
  appendDubeolsikJamo,
  backspaceDubeolsik,
} from '../apps/web/src/lib/hangul-keyboard';

describe('Edition router helpers', () => {
  it('maps every EDITION_ROUTES path accurately', () => {
    expect(routeKeyFromPathname(EDITION_ROUTES.home)).toBe('learn');
    expect(routeKeyFromPathname(EDITION_ROUTES.learn)).toBe('learn');
    expect(routeKeyFromPathname(EDITION_ROUTES.kokoa)).toBe('kokoa');
    expect(routeKeyFromPathname(EDITION_ROUTES.stats)).toBe('stats');
    expect(routeKeyFromPathname(EDITION_ROUTES.hangame)).toBe('hangame');
    expect(routeKeyFromPathname(EDITION_ROUTES.review)).toBe('review');
    expect(routeKeyFromPathname(EDITION_ROUTES.library)).toBe('library');
    expect(routeKeyFromPathname(EDITION_ROUTES.arena)).toBe('arena');
    expect(routeKeyFromPathname(EDITION_ROUTES.profile)).toBe('profile');
  });

  it('normalizes trailing slashes and falls back safely', () => {
    expect(routeKeyFromPathname('/kokoa/')).toBe('kokoa');
    expect(routeKeyFromPathname('/hangame///')).toBe('hangame');
    expect(routeKeyFromPathname('/unknown-path')).toBe('learn');
    expect(pathFromRouteKey('stats')).toBe('/stats');
    expect(pathFromRouteKey('hangame')).toBe('/hangame');
  });
});

describe('2-Set Dubeolsik Hangul virtual keyboard composer', () => {
  it('composes basic CV and CVC syllables (한글)', () => {
    let text = '';
    for (const j of ['ㅎ', 'ㅏ', 'ㄴ', 'ㄱ', 'ㅡ', 'ㄹ']) {
      text = appendDubeolsikJamo(text, j);
    }
    expect(text).toBe('한글');
  });

  it('splits final consonant into next syllable when followed by vowel (하나)', () => {
    let text = '';
    for (const j of ['ㅎ', 'ㅏ', 'ㄴ', 'ㅏ']) {
      text = appendDubeolsikJamo(text, j);
    }
    expect(text).toBe('하나');
  });

  it('composes compound vowels and compound finals (과, 값, 갑서)', () => {
    let gwa = '';
    for (const j of ['ㄱ', 'ㅗ', 'ㅏ']) {
      gwa = appendDubeolsikJamo(gwa, j);
    }
    expect(gwa).toBe('과');

    let gap = '';
    for (const j of ['ㄱ', 'ㅏ', 'ㅂ', 'ㅅ']) {
      gap = appendDubeolsikJamo(gap, j);
    }
    expect(gap).toBe('값');
    expect(appendDubeolsikJamo(gap, 'ㅓ')).toBe('갑서');
  });

  it('backspaces one Jamo step at a time including compounds', () => {
    expect(backspaceDubeolsik('값')).toBe('갑');
    expect(backspaceDubeolsik('갑')).toBe('가');
    expect(backspaceDubeolsik('과')).toBe('고');
    expect(backspaceDubeolsik('고')).toBe('ㄱ');
    expect(backspaceDubeolsik('ㄱ')).toBe('');
    expect(backspaceDubeolsik('')).toBe('');
  });
});
