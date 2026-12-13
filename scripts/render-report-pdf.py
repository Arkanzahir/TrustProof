from __future__ import annotations

import html
import re
from pathlib import Path

from reportlab.lib import colors
from reportlab.lib.enums import TA_CENTER, TA_LEFT
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.pdfbase import pdfmetrics
from reportlab.pdfbase.ttfonts import TTFont
from reportlab.platypus import (
    Flowable,
    KeepTogether,
    PageBreak,
    Paragraph,
    Preformatted,
    SimpleDocTemplate,
    Spacer,
    Table,
    TableStyle,
)


ROOT = Path(__file__).resolve().parents[1]
SOURCE = ROOT / "LAPORAN.md"
OUTPUT = ROOT / "output" / "pdf" / "LAPORAN.pdf"
TEAL = colors.HexColor("#0D9488")
DARK = colors.HexColor("#0F172A")
MUTED = colors.HexColor("#475569")
PALE = colors.HexColor("#F0FDFA")
BORDER = colors.HexColor("#CBD5E1")


def register_fonts() -> tuple[str, str, str]:
    regular = Path(r"C:\Windows\Fonts\arial.ttf")
    bold = Path(r"C:\Windows\Fonts\arialbd.ttf")
    italic = Path(r"C:\Windows\Fonts\ariali.ttf")
    if regular.exists() and bold.exists():
        pdfmetrics.registerFont(TTFont("TrustSans", str(regular)))
        pdfmetrics.registerFont(TTFont("TrustSans-Bold", str(bold)))
        if italic.exists():
            pdfmetrics.registerFont(TTFont("TrustSans-Italic", str(italic)))
        pdfmetrics.registerFontFamily(
            "TrustSans", normal="TrustSans", bold="TrustSans-Bold",
            italic="TrustSans-Italic" if italic.exists() else "TrustSans",
            boldItalic="TrustSans-Bold",
        )
        return "TrustSans", "TrustSans-Bold", "TrustSans-Italic" if italic.exists() else "TrustSans"
    return "Helvetica", "Helvetica-Bold", "Helvetica-Oblique"


FONT, FONT_BOLD, FONT_ITALIC = register_fonts()
PAGE_W, PAGE_H = A4
CONTENT_W = PAGE_W - 36 * mm

styles = getSampleStyleSheet()
styles.add(ParagraphStyle(
    name="ReportTitle", fontName=FONT_BOLD, fontSize=24, leading=30,
    textColor=TEAL, alignment=TA_LEFT, spaceAfter=8 * mm,
))
styles.add(ParagraphStyle(
    name="ReportSubtitle", fontName=FONT_BOLD, fontSize=15, leading=20,
    textColor=DARK, spaceAfter=9 * mm,
))
styles.add(ParagraphStyle(
    name="ReportH1", fontName=FONT_BOLD, fontSize=15, leading=19,
    textColor=TEAL, spaceBefore=6 * mm, spaceAfter=3 * mm, keepWithNext=True,
))
styles.add(ParagraphStyle(
    name="ReportH2", fontName=FONT_BOLD, fontSize=11.5, leading=15,
    textColor=DARK, spaceBefore=4 * mm, spaceAfter=2 * mm, keepWithNext=True,
))
styles.add(ParagraphStyle(
    name="ReportBody", fontName=FONT, fontSize=9.4, leading=13.4,
    textColor=DARK, spaceAfter=2.2 * mm, alignment=TA_LEFT,
))
styles.add(ParagraphStyle(
    name="ReportMeta", fontName=FONT, fontSize=10, leading=15,
    textColor=MUTED, spaceAfter=2.3 * mm,
))
styles.add(ParagraphStyle(
    name="ReportList", fontName=FONT, fontSize=9.3, leading=13,
    textColor=DARK, leftIndent=5 * mm, firstLineIndent=-4 * mm,
    spaceAfter=1.2 * mm,
))
styles.add(ParagraphStyle(
    name="ReportCode", fontName="Courier", fontSize=8.2, leading=11,
    textColor=DARK, leftIndent=4 * mm, rightIndent=4 * mm,
))
styles.add(ParagraphStyle(
    name="ReportCell", fontName=FONT, fontSize=7.7, leading=10.2,
    textColor=DARK,
))
styles.add(ParagraphStyle(
    name="ReportCellHead", fontName=FONT_BOLD, fontSize=7.8, leading=10.2,
    textColor=colors.white,
))
styles.add(ParagraphStyle(
    name="ReportQuote", fontName=FONT, fontSize=9, leading=13,
    textColor=DARK, leftIndent=2 * mm, rightIndent=2 * mm,
    spaceBefore=3 * mm, spaceAfter=4 * mm,
))


def inline_markup(text: str) -> str:
    safe = html.escape(text, quote=True)
    safe = re.sub(r"\[([^\]]+)\]\(([^)]+)\)", r'<link href="\2" color="#0D7A73">\1</link>', safe)
    safe = re.sub(r"\*\*(.+?)\*\*", r"<b>\1</b>", safe)
    safe = re.sub(r"`([^`]+)`", r'<font name="Courier">\1</font>', safe)
    safe = re.sub(r"(?<!\*)\*([^*]+)\*(?!\*)", r"<i>\1</i>", safe)
    return safe


def split_table_row(line: str) -> list[str]:
    return [cell.strip() for cell in line.strip().strip("|").split("|")]


def make_table(rows: list[list[str]]) -> Table:
    converted = []
    for row_index, row in enumerate(rows):
        style = styles["ReportCellHead"] if row_index == 0 else styles["ReportCell"]
        converted.append([Paragraph(inline_markup(cell), style) for cell in row])
    count = max(len(row) for row in converted)
    widths = [CONTENT_W / count] * count
    table = Table(converted, colWidths=widths, repeatRows=1, hAlign="LEFT", splitByRow=1)
    table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), TEAL),
        ("GRID", (0, 0), (-1, -1), 0.35, BORDER),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("LEFTPADDING", (0, 0), (-1, -1), 5),
        ("RIGHTPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("ROWBACKGROUNDS", (0, 1), (-1, -1), [colors.white, colors.HexColor("#F8FAFC")]),
    ]))
    return table


def draw_page(canvas, doc) -> None:
    canvas.saveState()
    if doc.page > 1:
        canvas.setStrokeColor(BORDER)
        canvas.setLineWidth(0.5)
        canvas.line(18 * mm, PAGE_H - 15 * mm, PAGE_W - 18 * mm, PAGE_H - 15 * mm)
        canvas.setFont(FONT, 8)
        canvas.setFillColor(MUTED)
        canvas.drawString(18 * mm, PAGE_H - 12 * mm, "TrustProof · Final Project Kriptografi")
    canvas.setStrokeColor(BORDER)
    canvas.line(18 * mm, 14 * mm, PAGE_W - 18 * mm, 14 * mm)
    canvas.setFont(FONT, 8)
    canvas.setFillColor(MUTED)
    canvas.drawString(18 * mm, 9 * mm, "Prototipe akademik · 13 Desember 2026")
    canvas.drawRightString(PAGE_W - 18 * mm, 9 * mm, f"Halaman {doc.page}")
    canvas.restoreState()


def build_story(markdown_text: str) -> list[Flowable]:
    lines = markdown_text.splitlines()
    story: list[Flowable] = []
    index = 0
    cover = True
    in_code = False
    code_lines: list[str] = []

    while index < len(lines):
        line = lines[index]
        if line.startswith("## Referensi"):
            story.append(PageBreak())
        if line.startswith("```"):
            if in_code:
                story.append(Preformatted("\n".join(code_lines), styles["ReportCode"], maxLineLength=100))
                story.append(Spacer(1, 2 * mm))
                code_lines = []
                in_code = False
            else:
                in_code = True
            index += 1
            continue
        if in_code:
            code_lines.append(line)
            index += 1
            continue

        if cover and line.startswith("## Abstrak"):
            story.append(PageBreak())
            cover = False

        if not line.strip():
            index += 1
            continue

        if line.startswith("|"):
            table_lines = []
            while index < len(lines) and lines[index].startswith("|"):
                table_lines.append(lines[index])
                index += 1
            rows = [split_table_row(item) for item in table_lines]
            rows = [row for row in rows if not all(re.fullmatch(r":?-{3,}:?", cell.replace(" ", "")) for cell in row)]
            story.append(make_table(rows))
            story.append(Spacer(1, 3 * mm))
            continue

        if line.startswith("# "):
            story.append(Paragraph(inline_markup(line[2:]), styles["ReportTitle"]))
        elif line.startswith("## "):
            style = styles["ReportSubtitle"] if cover else styles["ReportH1"]
            story.append(Paragraph(inline_markup(line[3:]), style))
        elif line.startswith("### "):
            story.append(Paragraph(inline_markup(line[4:]), styles["ReportH2"]))
        elif line.startswith("> "):
            quote = inline_markup(line[2:])
            box = Table([[Paragraph(quote, styles["ReportQuote"])]], colWidths=[CONTENT_W])
            box.setStyle(TableStyle([("BACKGROUND", (0, 0), (-1, -1), PALE), ("BOX", (0, 0), (-1, -1), 0.7, TEAL), ("LEFTPADDING", (0, 0), (-1, -1), 6), ("RIGHTPADDING", (0, 0), (-1, -1), 6)]))
            story.append(box)
        elif re.match(r"^\s*[-*] ", line):
            story.append(Paragraph("• " + inline_markup(re.sub(r"^\s*[-*] ", "", line)), styles["ReportList"]))
        elif re.match(r"^\s*\d+\. ", line):
            match = re.match(r"^\s*(\d+)\. (.*)$", line)
            story.append(Paragraph(f"{match.group(1)}. {inline_markup(match.group(2))}", styles["ReportList"]))
        elif line.startswith("---"):
            story.append(Spacer(1, 3 * mm))
        else:
            paragraph_lines = [line]
            index += 1
            while index < len(lines) and lines[index].strip() and not lines[index].startswith(("#", "|", "> ", "```")) and not re.match(r"^\s*(?:[-*] |\d+\. )", lines[index]):
                paragraph_lines.append(lines[index])
                index += 1
            joined = " ".join(item.strip() for item in paragraph_lines)
            style = styles["ReportMeta"] if cover else styles["ReportBody"]
            story.append(Paragraph(inline_markup(joined), style))
            continue
        index += 1
    return story


OUTPUT.parent.mkdir(parents=True, exist_ok=True)
source = SOURCE.read_text(encoding="utf-8")
document = SimpleDocTemplate(
    str(OUTPUT), pagesize=A4,
    rightMargin=18 * mm, leftMargin=18 * mm,
    topMargin=22 * mm, bottomMargin=20 * mm,
    title="TrustProof — Laporan Final Project Kriptografi",
    author="Kelompok TrustProof",
    subject="Implementasi ECC dengan ECDSA dan ECDH",
)
document.build(build_story(source), onFirstPage=draw_page, onLaterPages=draw_page)
print(f"PDF dibuat: {OUTPUT}")
