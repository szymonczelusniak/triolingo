#!/usr/bin/env python3
"""Generate pre-rendered neural Korean MP3 clips via edge-tts (no API key).

Outputs into apps/web/public/media/audio/ko/{category}/{id}.mp3 so the exact
folder structure can be uploaded straight to Cloudflare R2 later:
  - jamo/{slug}.mp3      (40 Hangul jamo using Korean names / carrier syllables)
  - words/{vocabId}.mp3  (seeded course-ko vocabulary words)
  - sentences/{vocabId}.mp3 (seeded course-ko natural example sentences)
  - manifest.json        (text -> relative media key lookup for instant playback)

Idempotent by default: skips files that already exist unless --force is passed.
"""

from __future__ import annotations

import argparse
import asyncio
import json
import sqlite3
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DB_PATH = ROOT / "prisma" / "buckets" / "dev.db"
OUT_ROOT = ROOT / "apps" / "web" / "public" / "media" / "audio" / "ko"
DEFAULT_VOICE = "ko-KR-SunHiNeural"
MALE_VOICE = "ko-KR-InJoonNeural"

# All 40 Hangul jamo with R2-safe ASCII slugs and natural spoken Korean text
# (names for consonants, full carrier syllables for vowels so audio never clips).
JAMO_ITEMS: list[tuple[str, str, str]] = [
    # Basic consonants (10)
    ("ㄱ", "giyeok", "기역"),
    ("ㄴ", "nieun", "니은"),
    ("ㄷ", "digeut", "디귿"),
    ("ㄹ", "rieul", "리을"),
    ("ㅁ", "mieum", "미음"),
    ("ㅂ", "bieup", "비읍"),
    ("ㅅ", "siot", "시옷"),
    ("ㅇ", "ieung", "이응"),
    ("ㅈ", "jieut", "지읒"),
    ("ㅎ", "hieut", "히읗"),
    # Aspirated consonants (4)
    ("ㅊ", "chieut", "치읓"),
    ("ㅋ", "kieuk", "키읔"),
    ("ㅌ", "tieut", "티읕"),
    ("ㅍ", "pieup", "피읖"),
    # Tense consonants (5)
    ("ㄲ", "ssang-giyeok", "쌍기역"),
    ("ㄸ", "ssang-digeut", "쌍디귿"),
    ("ㅃ", "ssang-bieup", "쌍비읍"),
    ("ㅆ", "ssang-siot", "쌍시옷"),
    ("ㅉ", "ssang-jieut", "쌍지읒"),
    # Basic vowels (10)
    ("ㅏ", "a", "아"),
    ("ㅑ", "ya", "야"),
    ("ㅓ", "eo", "어"),
    ("ㅕ", "yeo", "여"),
    ("ㅗ", "o", "오"),
    ("ㅛ", "yo", "요"),
    ("ㅜ", "u", "우"),
    ("ㅠ", "yu", "유"),
    ("ㅡ", "eu", "으"),
    ("ㅣ", "i", "이"),
    # Compound vowels (11)
    ("ㅐ", "ae", "애"),
    ("ㅒ", "yae", "얘"),
    ("ㅔ", "e", "에"),
    ("ㅖ", "ye", "예"),
    ("ㅘ", "wa", "와"),
    ("ㅙ", "wae", "왜"),
    ("ㅚ", "oe", "외"),
    ("ㅝ", "wo", "워"),
    ("ㅞ", "we", "웨"),
    ("ㅟ", "wi", "위"),
    ("ㅢ", "ui", "의"),
]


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

    for glyph, slug, spoken in JAMO_ITEMS:
        rel_key = f"audio/ko/jamo/{slug}.mp3"
        out_path = OUT_ROOT / "jamo" / f"{slug}.mp3"
        jobs.append((glyph, spoken, args.voice, out_path, rel_key))
        manifest[glyph] = rel_key
        manifest[spoken] = rel_key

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

    if args.limit is not None:
        jobs = jobs[: args.limit]

    semaphore = asyncio.Semaphore(args.concurrency)
    generated = 0
    skipped = 0
    failed = 0

    print(
        f"Processing {len(jobs)} Korean neural clips (voice={args.voice}, out={OUT_ROOT})..."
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

    # Only include entries whose MP3 actually exists on disk
    verified_manifest: dict[str, str] = {}
    for text_key, rel_key in manifest.items():
        local_file = ROOT / "apps" / "web" / "public" / "media" / rel_key
        if local_file.exists() and local_file.stat().st_size > 0:
            verified_manifest[text_key] = rel_key

    manifest_path = OUT_ROOT / "manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                "voice": args.voice,
                "maleVoice": args.male_voice if args.alternate_male else None,
                "entries": verified_manifest,
            },
            ensure_ascii=False,
            indent=2,
        ),
        encoding="utf-8",
    )

    print(
        f"Done: generated={generated}, skipped={skipped}, failed={failed}, manifest_entries={len(verified_manifest)}"
    )
    if failed > 0 and generated == 0 and skipped == 0:
        sys.exit(1)


def main() -> None:
    parser = argparse.ArgumentParser(description="Pre-generate neural Korean MP3 clips with edge-tts")
    parser.add_argument("--voice", default=DEFAULT_VOICE, help=f"Primary voice (default: {DEFAULT_VOICE})")
    parser.add_argument("--male-voice", default=MALE_VOICE, help=f"Secondary male voice (default: {MALE_VOICE})")
    parser.add_argument("--alternate-male", action="store_true", help="Use male voice for example sentences")
    parser.add_argument("--force", action="store_true", help="Regenerate MP3 files even if they already exist")
    parser.add_argument("--concurrency", type=int, default=4, help="Max concurrent edge-tts requests")
    parser.add_argument("--limit", type=int, default=None, help="Optional cap for smoke testing")
    args = parser.parse_args()
    asyncio.run(run(args))


if __name__ == "__main__":
    main()
