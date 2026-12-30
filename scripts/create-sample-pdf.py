#!/usr/bin/env python3
"""Create a valid, lightweight 3-page sample Korean starter PDF (zero deps)."""

from pathlib import Path

OUT = Path(__file__).resolve().parents[1] / "data" / "resources" / "pdf" / "korean-starter-guide.pdf"

PAGES = [
    [
        "Triolingo: Korean Starter Study Sheet (Page 1 / 3)",
        "------------------------------------------------------------",
        "1. Hangul Structure: Initial + Vowel + Optional Batchim",
        "   Example: han = h (initial) + a (vowel) + n (batchim)",
        "   Example: geul = g + eu + l",
        "",
        "2. Speech Levels (Politeness)",
        "   - Hasipsioche (Formal): -mnida / -seumnida (boss, news)",
        "   - Haeyoche (Standard Polite): -ayo / -eoyo (daily life)",
        "   - Banmal (Casual): drop -yo (close friends only)",
        "",
        "3. Essential Seoul Phrases",
        "   - Annyeonghaseyo : Hello (polite)",
        "   - Gamsahamnida   : Thank you (formal)",
        "   - Joesonghamnida : I am sorry (formal)",
        "   - Eolmayeyo?     : How much is it?",
        "   - Yeogi juseyo   : Please give me this",
    ],
    [
        "Triolingo: Core Korean Particles (Page 2 / 3)",
        "------------------------------------------------------------",
        "1. Topic Markers: eun / neun",
        "   - After consonant -> eun   (ireum-eun)",
        "   - After vowel     -> neun  (jeo-neun)",
        "",
        "2. Subject Markers: i / ga",
        "   - After consonant -> i     (chaek-i)",
        "   - After vowel     -> ga    (keopi-ga)",
        "",
        "3. Object Markers: eul / reul",
        "   - After consonant -> eul   (bap-eul)",
        "   - After vowel     -> reul  (mul? No: mul-eul / yeonghwa-reul)",
        "",
        "4. Location Markers: e vs eseo",
        "   - e    : destination / existence (gonghang-e gayo)",
        "   - eseo : action location (kape-eseo gongbuhaeyo)",
    ],
    [
        "Triolingo: Sound Rules & Irregulars (Page 3 / 3)",
        "------------------------------------------------------------",
        "1. Key Sound-Change Rules",
        "   - Liaison (yeon-eum)      : hangukeo -> hangugeo",
        "   - Nasalization (bi-eumhwa): gamsahabnida -> gamsahamnida",
        "   - Tensification           : hakgyo -> hak-kkyo",
        "   - Palatalization          : gati -> gachi",
        "   - Aspiration              : johda -> jota",
        "",
        "2. Four Everyday Irregular Verbs",
        "   - d irregular : deutda (listen) -> deureoyo",
        "   - b irregular : chupda (cold)   -> chuwoyo",
        "   - eu drop     : bappeuda (busy) -> bappayo",
        "   - reu split   : moreuda (unsure)-> mollayo",
        "",
        "Tip: Use the highlighter, pen, or note tools above to mark",
        "grammar rules you want to drill later in Hangame.",
    ],
]


def pdf_escape(text: str) -> str:
    return text.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")


def build_pdf(pages: list[list[str]]) -> bytes:
    objects: list[bytes] = []

    def add_obj(body: bytes) -> int:
        objects.append(body)
        return len(objects)

    catalog_id = add_obj(b"")  # placeholder
    pages_id = add_obj(b"")    # placeholder
    font_id = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    bold_id = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>")

    page_ids: list[int] = []
    for lines in pages:
        stream_parts = ["BT", "/F2 15 Tf", "54 740 Td", f"({pdf_escape(lines[0])}) Tj", "/F1 11 Tf", "0 -22 Td"]
        for line in lines[1:]:
            stream_parts.append(f"({pdf_escape(line)}) Tj")
            stream_parts.append("0 -18 Td")
        stream_parts.append("ET")
        stream_bytes = "\n".join(stream_parts).encode("latin-1")
        content_id = add_obj(
            f"<< /Length {len(stream_bytes)} >>\nstream\n".encode("ascii")
            + stream_bytes
            + b"\nendstream"
        )
        page_id = add_obj(
            (
                f"<< /Type /Page /Parent {pages_id} 0 R /MediaBox [0 0 612 792] "
                f"/Resources << /Font << /F1 {font_id} 0 R /F2 {bold_id} 0 R >> >> "
                f"/Contents {content_id} 0 R >>"
            ).encode("ascii")
        )
        page_ids.append(page_id)

    kids = " ".join(f"{pid} 0 R" for pid in page_ids)
    objects[pages_id - 1] = f"<< /Type /Pages /Kids [{kids}] /Count {len(page_ids)} >>".encode("ascii")
    objects[catalog_id - 1] = f"<< /Type /Catalog /Pages {pages_id} 0 R >>".encode("ascii")

    out = bytearray(b"%PDF-1.4\n")
    offsets: list[int] = [0]
    for idx, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out.extend(f"{idx} 0 obj\n".encode("ascii"))
        out.extend(obj)
        out.extend(b"\nendobj\n")

    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objects) + 1}\n".encode("ascii"))
    out.extend(b"0000000000 65535 f \n")
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode("ascii"))

    out.extend(
        (
            f"trailer\n<< /Size {len(objects) + 1} /Root {catalog_id} 0 R >>\n"
            f"startxref\n{xref_pos}\n%%EOF\n"
        ).encode("ascii")
    )
    return bytes(out)


def main() -> None:
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_bytes(build_pdf(PAGES))
    print(f"Wrote sample PDF: {OUT} ({OUT.stat().st_size} bytes)")


if __name__ == "__main__":
    main()
