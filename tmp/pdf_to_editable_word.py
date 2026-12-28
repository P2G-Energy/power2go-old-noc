from pathlib import Path
import pdfplumber
from docx import Document
from docx.shared import Inches, Pt, RGBColor
from docx.enum.section import WD_ORIENT
from docx.enum.text import WD_BREAK, WD_ALIGN_PARAGRAPH
from docx.oxml import OxmlElement
from docx.oxml.ns import qn

root = Path(__file__).resolve().parents[1]
source = root / "output/pdf/Supabase_Database_Optimization_complete.pdf"
target = root / "output/pdf/Supabase_Database_Optimization_editable_presentation.docx"
doc = Document()
styles = doc.styles
styles["Normal"].font.name = "Aptos"
styles["Normal"].font.size = Pt(9)
styles["Normal"].font.color.rgb = RGBColor(15, 23, 42)
for name, size, color in [("Title", 24, "0F172A"), ("Heading 1", 19, "0F172A"), ("Heading 2", 13, "2563EB")]:
    styles[name].font.name = "Aptos Display"
    styles[name].font.size = Pt(size)
    styles[name].font.bold = True
    styles[name].font.color.rgb = RGBColor.from_string(color)
section = doc.sections[0]
section.orientation = WD_ORIENT.LANDSCAPE
section.page_width = Inches(13.333); section.page_height = Inches(7.5)
section.left_margin = Inches(.65); section.right_margin = Inches(.65); section.top_margin = Inches(.5); section.bottom_margin = Inches(.5)

with pdfplumber.open(str(source)) as pdf:
    included = [i for i in range(len(pdf.pages)) if i not in {3, 4}]
    for out_i, page_index in enumerate(included):
        page = pdf.pages[page_index]
        if out_i:
            doc.add_page_break()
        text = page.extract_text() or ""
        lines = [line.strip() for line in text.splitlines() if line.strip()]
        if lines:
            p = doc.add_paragraph()
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            run = p.add_run(lines[0]); run.bold = True; run.font.size = Pt(20); run.font.color.rgb = RGBColor(15, 23, 42)
            for line in lines[1:]:
                p = doc.add_paragraph(line)
                if len(line) < 100 and (line.endswith(":") or line.lower().startswith(("source", "values", "the system", "current status"))):
                    p.runs[0].bold = True
                    p.runs[0].font.color.rgb = RGBColor(37, 99, 235)
                p.paragraph_format.space_after = Pt(3)
                for run in p.runs: run.font.size = Pt(9)
        tables = page.extract_tables()
        for rows in tables:
            clean = [[cell or "" for cell in row] for row in rows if row]
            if not clean: continue
            table = doc.add_table(rows=len(clean), cols=max(len(row) for row in clean))
            table.style = "Table Grid"
            table.alignment = WD_ALIGN_PARAGRAPH.CENTER
            for r, row in enumerate(clean):
                for c, value in enumerate(row):
                    table.cell(r, c).text = value.replace("\n", " ")
                    for paragraph in table.cell(r, c).paragraphs:
                        for run in paragraph.runs: run.font.size = Pt(8)
                    if r == 0:
                        tcPr = table.cell(r, c)._tc.get_or_add_tcPr()
                        shd = OxmlElement("w:shd"); shd.set(qn("w:fill"), "0F172A"); tcPr.append(shd)
                        for run in table.cell(r, c).paragraphs[0].runs:
                            run.font.bold = True; run.font.color.rgb = RGBColor(255, 255, 255)
            doc.add_paragraph()

doc.save(str(target))
print(target)
