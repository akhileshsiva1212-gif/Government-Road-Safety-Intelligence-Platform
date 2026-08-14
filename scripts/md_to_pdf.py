"""Convert NexaSecure Markdown docs to styled PDFs (pure-Python, no system deps).

Pipeline: Markdown -> HTML (python-markdown, with tables/fenced-code/toc) -> PDF (xhtml2pdf).

Usage:
    python scripts/md_to_pdf.py PROJECT_ARCHITECTURE.md TECHNICAL_DOCUMENT.md
    (no args -> converts both of the above next to this repo root)
"""

from __future__ import annotations

import sys
from pathlib import Path

import markdown
from xhtml2pdf import pisa

ROOT = Path(__file__).resolve().parent.parent

# Print-friendly stylesheet. xhtml2pdf supports a useful CSS subset; keep it simple.
CSS = """
@page { size: A4; margin: 1.8cm 1.6cm; }
body { font-family: Helvetica, Arial, sans-serif; font-size: 10pt; color: #1a2230; line-height: 1.45; }
h1 { font-size: 21pt; color: #0d9488; border-bottom: 2.5pt solid #2dd4bf; padding-bottom: 5pt; margin: 0 0 10pt 0; }
h2 { font-size: 15pt; color: #0f766e; border-bottom: 0.7pt solid #99f6e4; padding-bottom: 3pt; margin: 18pt 0 7pt 0; }
h3 { font-size: 12pt; color: #155e63; margin: 13pt 0 5pt 0; }
h4 { font-size: 10.5pt; color: #334155; margin: 10pt 0 4pt 0; }
p { margin: 4pt 0; }
a { color: #0d9488; text-decoration: none; }
strong { color: #0f172a; }
ul, ol { margin: 4pt 0 4pt 6pt; }
li { margin: 1.5pt 0; }
hr { border: none; border-top: 0.6pt solid #cbd5e1; margin: 12pt 0; }
blockquote { color: #475569; border-left: 2.5pt solid #2dd4bf; margin: 6pt 0; padding: 2pt 0 2pt 9pt; background: #f0fdfa; }
code { font-family: Courier, monospace; font-size: 8.6pt; background: #eef2f6; color: #0f172a; padding: 0 2pt; }
pre { font-family: Courier, monospace; font-size: 7.6pt; background: #0b1220; color: #d7e3ef; padding: 7pt 9pt;
      margin: 6pt 0; -pdf-keep-with-next: false; line-height: 1.25; }
pre code { background: transparent; color: #d7e3ef; padding: 0; font-size: 7.6pt; }
table { -pdf-keep-with-next: false; border: 0.6pt solid #cbd5e1; margin: 6pt 0; width: 100%; }
th { background: #0f766e; color: #ffffff; font-size: 8.8pt; padding: 4pt 5pt; text-align: left; border: 0.5pt solid #0f766e; }
td { font-size: 8.8pt; padding: 3.5pt 5pt; border: 0.5pt solid #cbd5e1; vertical-align: top; }
tr:nth-child(even) td { background: #f1f5f9; }
"""

HTML_SHELL = """<!DOCTYPE html>
<html><head><meta charset="utf-8"><style>{css}</style></head>
<body>{body}</body></html>"""


def convert(md_path: Path) -> Path:
    text = md_path.read_text(encoding="utf-8")
    body = markdown.markdown(
        text,
        extensions=["tables", "fenced_code", "toc", "sane_lists", "attr_list"],
    )
    html = HTML_SHELL.format(css=CSS, body=body)
    pdf_path = md_path.with_suffix(".pdf")
    with pdf_path.open("wb") as fh:
        result = pisa.CreatePDF(html, dest=fh, encoding="utf-8")
    if result.err:
        raise RuntimeError(f"PDF generation failed for {md_path.name} ({result.err} errors)")
    return pdf_path


def main(argv: list[str]) -> int:
    targets = argv or ["PROJECT_ARCHITECTURE.md", "TECHNICAL_DOCUMENT.md"]
    for name in targets:
        md = (ROOT / name) if not Path(name).is_absolute() else Path(name)
        if not md.exists():
            print(f"skip (not found): {md}")
            continue
        out = convert(md)
        print(f"OK  {md.name}  ->  {out.name}  ({out.stat().st_size // 1024} KB)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main(sys.argv[1:]))
