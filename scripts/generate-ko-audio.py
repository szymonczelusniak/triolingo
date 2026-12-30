#!/usr/bin/env python3
"""Generate pre-rendered neural Korean MP3 clips via edge-tts (no API key).

Outputs into apps/web/public/media/audio/ko/{category}/{id}.mp3 so the exact
folder structure can be uploaded straight to Cloudflare R2 later:
  - jamo/{slug}.mp3           (40 Hangul jamo names / full vowel syllables)
  - jamo/{slug}-syllable.mp3  (19 consonant carrier syllables: 가, 나, 다, ...)
  - words/{vocabId}.mp3       (seeded course-ko vocabulary words)
  - sentences/{vocabId}.mp3   (seeded course-ko natural example sentences)
  - lab/{slug}.mp3            (Hangul Lab examples, sound rules, speech levels, Hanja, drills)
  - bosses/{bossId}.mp3       (Korean Boss Fight opening lines — male InJoon / female SunHi)
  - manifest.json             (text -> relative MP3 key + carrierEntries for consonant sounds)

Idempotent by default: skips files that already exist unless --force is passed.
"""

from __future__ import annotations

import argparse
import asyncio
import hashlib
import json
import re
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "prisma" / "buckets" / "dev.db"
OUT_ROOT = ROOT / "apps" / "web" / "public" / "media" / "audio" / "ko"
KOREAN_LAB_TS = ROOT / "packages" / "shared" / "src" / "koreanLab.ts"
CHALLENGES_TS = ROOT / "server" / "src" / "challenges.ts"
DEFAULT_VOICE = "ko-KR-SunHiNeural"
MALE_VOICE = "ko-KR-InJoonNeural"

# All 40 Hangul jamo: (glyph, slug, name_or_vowel_spoken, optional_carrier_syllable)
JAMO_ITEMS: list[tuple[str, str, str, str | None]] = [
    # Basic consonants (10)
    ("ㄱ", "giyeok", "기역", "가"),
    ("ㄴ", "nieun", "니은", "나"),
    ("ㄷ", "digeut", "디귿", "다"),
    ("ㄹ", "rieul", "리을", "라"),
    ("ㅁ", "mieum", "미음", "마"),
    ("ㅂ", "bieup", "비읍", "바"),
    ("ㅅ", "siot", "시옷", "사"),
    ("ㅇ", "ieung", "이응", "아"),
    ("ㅈ", "jieut", "지읒", "자"),
    ("ㅎ", "hieut", "히읗", "하"),
    # Aspirated consonants (4)
    ("ㅊ", "chieut", "치읓", "차"),
    ("ㅋ", "kieuk", "키읔", "카"),
    ("ㅌ", "tieut", "티읕", "타"),
    ("ㅍ", "pieup", "피읖", "파"),
    # Tense consonants (5)
    ("ㄲ", "ssang-giyeok", "쌍기역", "까"),
    ("ㄸ", "ssang-digeut", "쌍디귿", "따"),
    ("ㅃ", "ssang-bieup", "쌍비읍", "빠"),
    ("ㅆ", "ssang-siot", "쌍시옷", "싸"),
    ("ㅉ", "ssang-jieut", "쌍지읒", "짜"),
    # Basic vowels (10)
    ("ㅏ", "a", "아", None),
    ("ㅑ", "ya", "야", None),
    ("ㅓ", "eo", "어", None),
    ("ㅕ", "yeo", "여", None),
    ("ㅗ", "o", "오", None),
    ("ㅛ", "yo", "요", None),
    ("ㅜ", "u", "우", None),
    ("ㅠ", "yu", "유", None),
    ("ㅡ", "eu", "으", None),
    ("ㅣ", "i", "이", None),
    # Compound vowels (11)
    ("ㅐ", "ae", "애", None),
    ("ㅒ", "yae", "얘", None),
    ("ㅔ", "e", "에", None),
    ("ㅖ", "ye", "예", None),
    ("ㅘ", "wa", "와", None),
    ("ㅙ", "wae", "왜", None),
    ("ㅚ", "oe", "외", None),
    ("ㅝ", "wo", "워", None),
    ("ㅞ", "we", "웨", None),
    ("ㅟ", "wi", "위", None),
    ("ㅢ", "ui", "의", None),
]

SOUND_RULE_PRESETS = [
    "한국어", "감사합니다", "학교", "학생", "같이", "국물", "좋아요", "좋다", "입학", "음악",
    "죄송합니다", "먹어요", "학년",
]

DICTATION_SAMPLES = [
    "안녕하세요",
    "감사합니다",
    "커피 한 잔 주세요",
    "지하철역이 어디예요?",
    "한국어를 공부해요",
]

TYPING_TARGETS = ["안녕하세요", "한국어", "서울역", "아메리카노", "편의점", "도서관"]

# Boss voice gender mapping (InJoonNeural for male bosses, SunHiNeural for female)
MALE_BOSS_IDS = {"boss-ko-office", "boss-ko-interview"}


def short_hash(text: str) -> str:
    return hashlib.sha1(text.encode("utf-8")).hexdigest()[:12]


def load_korean_vocab_from_db(db_path: Path) -> list[tuple[str, str, str]]:
    if not db_path.exists():
        print(f"[error] Database not found: {db_path}", file=sys.stderr)
        sys.exit(1)

    conn = sqlite3.connect(str(db_path))
    try:
        cur = conn.execute(
            """
            SELECT id, term, exampleSentence
            FROM VocabularyItem
            WHERE courseId = 'course-ko'
            ORDER BY id ASC
            """
        )
        return [(row[0], (row[1] or "").strip(), (row[2] or "").strip()) for row in cur.fetchall()]
    finally:
        conn.close()


def extract_lab_phrases() -> list[str]:
    phrases: set[str] = set(SOUND_RULE_PRESETS) | set(DICTATION_SAMPLES) | set(TYPING_TARGETS)
    if KOREAN_LAB_TS.exists():
        src = KOREAN_LAB_TS.read_text(encoding="utf-8")
        for pat in [
            r"exampleWord:\s*'([^']+)'",
            r"word:\s*'([^']+)'",
            r"ko:\s*'([^']+)'",
            r"sentence:\s*'([^']+)'",
            r"correctAnswer:\s*'([^']+)'",
            r"dictionaryForm:\s*'([^']+)'",
        ]:
            for match in re.findall(pat, src):
                if re.search(r"[\uac00-\ud7a3]", match):
                    phrases.add(match.strip())
    return sorted(phrases)


def extract_korean_boss_lines() -> list[tuple[str, str, str]]:
    if not CHALLENGES_TS.exists():
        return []
    src = CHALLENGES_TS.read_text(encoding="utf-8")
    blocks = re.findall(
        r"id:\s*'(boss-ko-[^']+)'.*?openingLine:\s*'([^']+)'",
        src,
        flags=re.DOTALL,
    )
    results: list[tuple[str, str, str]] = []
    for boss_id, line in blocks:
        voice = MALE_VOICE if boss_id in MALE_BOSS_IDS else DEFAULT_VOICE
        results.append((boss_id, line.strip(), voice))
    return results


async def synthesize_one(
    edge_tts,
    semaphore: asyncio.Semaphore,
    text: str,
    voice: str,
    out_path: Path,
    force: bool,
) -> tuple[bool, str]:
    if out_path.exists() and out_path.stat().st_size > 0 and not force:
        return False, "skipped"

    out_path.parent.mkdir(parents=True, exist_ok=True)
    async with semaphore:
        communicate = edge_tts.Communicate(text=text, voice=voice)
        await communicate.save(str(out_path))
    return True, "generated"


async def run(args: argparse.Namespace) -> None:
    try:
        import edge_tts
    except ImportError:
        print(
            "[error] edge-tts is not installed. Run: python -m pip install edge-tts",
            file=sys.stderr,
        )
        sys.exit(1)

    OUT_ROOT.mkdir(parents=True, exist_ok=True)
    vocab_rows = load_korean_vocab_from_db(DB_PATH)

    jobs: list[tuple[str, str, str, Path, str]] = []
    manifest: dict[str, str] = {}
    carrier_manifest: dict[str, str] = {}

    for glyph, slug, spoken, carrier in JAMO_ITEMS:
        rel_key = f"audio/ko/jamo/{slug}.mp3"
        out_path = OUT_ROOT / "jamo" / f"{slug}.mp3"
        jobs.append((glyph, spoken, args.voice, out_path, rel_key))
        manifest[glyph] = rel_key
        manifest[spoken] = rel_key

        if carrier:
            c_rel = f"audio/ko/jamo/{slug}-syllable.mp3"
            c_out = OUT_ROOT / "jamo" / f"{slug}-syllable.mp3"
            jobs.append((f"{glyph}-syllable", carrier, args.voice, c_out, c_rel))
            carrier_manifest[glyph] = c_rel
            manifest.setdefault(carrier, c_rel)

    for vocab_id, term, example in vocab_rows:
        if term:
            rel_key = f"audio/ko/words/{vocab_id}.mp3"
            out_path = OUT_ROOT / "words" / f"{vocab_id}.mp3"
            jobs.append((vocab_id, term, args.voice, out_path, rel_key))
            manifest[term] = rel_key

        if example:
            sent_voice = args.male_voice if args.alternate_male else args.voice
            rel_key = f"audio/ko/sentences/{vocab_id}.mp3"
            out_path = OUT_ROOT / "sentences" / f"{vocab_id}.mp3"
            jobs.append((f"{vocab_id}-sent", example, sent_voice, out_path, rel_key))
            manifest[example] = rel_key

    # Hangul Lab examples, sound rules, speech levels, Hanja, drills, dictation
    for phrase in extract_lab_phrases():
        if phrase in manifest:
            continue
        slug = f"lab-{short_hash(phrase)}"
        rel_key = f"audio/ko/lab/{slug}.mp3"
        out_path = OUT_ROOT / "lab" / f"{slug}.mp3"
        jobs.append((slug, phrase, args.voice, out_path, rel_key))
        manifest[phrase] = rel_key

    # Korean Boss Fight opening lines (male InJoon / female SunHi)
    for boss_id, line, boss_voice in extract_korean_boss_lines():
        rel_key = f"audio/ko/bosses/{boss_id}.mp3"
        out_path = OUT_ROOT / "bosses" / f"{boss_id}.mp3"
        jobs.append((boss_id, line, boss_voice, out_path, rel_key))
        manifest[line] = rel_key

    if args.limit is not None:
        jobs = jobs[: args.limit]

    semaphore = asyncio.Semaphore(args.concurrency)
    generated = 0
    skipped = 0
    failed = 0

    print(
        f"Processing {len(jobs)} Korean neural clips (voice={args.voice}, male={args.male_voice})..."
    )

    async def worker(label: str, text: str, voice: str, out_path: Path):
        nonlocal generated, skipped, failed
        try:
            did_write, _status = await synthesize_one(
                edge_tts, semaphore, text, voice, out_path, args.force
            )
            if did_write:
                generated += 1
            else:
                skipped += 1
        except Exception as exc:  # noqa: BLE001
            failed += 1
            print(f"[warn] Failed {label} ({text!r}): {exc}", file=sys.stderr)

    await asyncio.gather(*(worker(l, t, v, p) for (l, t, v, p, _) in jobs))

    verified_manifest: dict[str, str] = {}
    for text_key, rel_key in manifest.items():
        local_file = ROOT / "apps" / "web" / "public" / "media" / rel_key
        if local_file.exists() and local_file.stat().st_size > 0:
            verified_manifest[text_key] = rel_key

    verified_carriers: dict[str, str] = {}
    for glyph, rel_key in carrier_manifest.items():
        local_file = ROOT / "apps" / "web" / "public" / "media" / rel_key
        if local_file.exists() and local_file.stat().st_size > 0:
            verified_carriers[glyph] = rel_key

    manifest_path = OUT_ROOT / "manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                "voice": args.voice,
                "maleVoice": args.male_voice,
                "entries": verified_manifest,
                "carrierEntries": verified_carriers,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    print(
        f"Done: generated={generated}, skipped={skipped}, failed={failed}, "
        f"manifest_entries={len(verified_manifest)}, carrier_entries={len(verified_carriers)}"
    )
    if failed > 0 and generated == 0 and skipped == 0:
        sys.exit(1)


def main() -> None:
    parser = argparse.ArgumentParser(description="Pre-generate neural Korean MP3 clips with edge-tts")
    parser.add_argument("--voice", default=DEFAULT_VOICE, help=f"Primary voice (default: {DEFAULT_VOICE})")
    parser.add_argument("--male-voice", default=MALE_VOICE, help=f"Male voice for bosses/dialogue (default: {MALE_VOICE})")
    parser.add_argument("--alternate-male", action="store_true", help="Use male voice for example sentences")
    parser.add_argument("--force", action="store_true", help="Regenerate MP3 files even if they already exist")
    parser.add_argument("--concurrency", type=int, default=4, help="Max concurrent edge-tts requests")
    parser.add_argument("--limit", type=int, default=None, help="Optional cap for smoke testing")
    args = parser.parse_args()
    asyncio.run(run(args))


if __name__ == "__main__":
    main()
