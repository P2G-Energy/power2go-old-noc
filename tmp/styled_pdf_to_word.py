from pathlib import Path
import fitz
from docx import Document
from docx.shared import Inches

root = Path(__file__).resolve().parents[1]
source = root / "output/pdf/Supabase_Database_Optimization.pdf"
target = root / "output/pdf/Supabase_Database_Optimization_visual_theme.docx"
render_dir = root / "tmp/styled-word-render"; render_dir.mkdir(parents=True, exist_ok=True)
pdf = fitz.open(str(source)); doc = Document(); section = doc.sections[0]
section.orientation = 1; section.page_width = Inches(13.333); section.page_height = Inches(7.5)
section.left_margin = Inches(.2); section.right_margin = Inches(.2); section.top_margin = Inches(.2); section.bottom_margin = Inches(.2)
for i, page in enumerate(pdf):
    if i: doc.add_page_break()
    image = render_dir / f"slide-{i+1:02d}.png"
    pix = page.get_pixmap(matrix=fitz.Matrix(1.5, 1.5), alpha=False); pix.save(str(image))
    doc.add_picture(str(image), width=Inches(12.9))
doc.save(str(target)); print(target)
