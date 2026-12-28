from pathlib import Path
import fitz
from docx import Document
from docx.shared import Inches
from docx.enum.section import WD_SECTION

root = Path(__file__).resolve().parents[1]
source = root / "output/pdf/Supabase_Database_Optimization_complete.pdf"
target = root / "output/pdf/Supabase_Database_Optimization_no_snapshots.docx"
render_dir = root / "tmp/word-render"
render_dir.mkdir(parents=True, exist_ok=True)
pdf = fitz.open(str(source))
doc = Document()
section = doc.sections[0]
section.orientation = 1
section.page_width = Inches(13.333)
section.page_height = Inches(7.5)
section.left_margin = Inches(0.2); section.right_margin = Inches(0.2); section.top_margin = Inches(0.2); section.bottom_margin = Inches(0.2)

included = [(i, page) for i, page in enumerate(pdf) if i not in {3, 4}]
for output_index, (i, page) in enumerate(included):
    image_path = render_dir / f"page-no-snapshot-{output_index+1:02d}.png"
    pix = page.get_pixmap(matrix=fitz.Matrix(1.6, 1.6), alpha=False)
    pix.save(str(image_path))
    if output_index:
        doc.add_page_break()
    doc.add_picture(str(image_path), width=Inches(12.9))

doc.save(str(target))
print(target)
