from pathlib import Path
import fitz

root = Path(__file__).resolve().parents[1]
source = root / "output/pdf/Supabase_Database_Optimization_with_OPL_reference.pdf"
target = root / "output/pdf/Supabase_Database_Optimization_final_order.pdf"
src = fitz.open(str(source))
out = fitz.open()
order = list(range(0, 4)) + list(range(5, len(src))) + [4]
for index in order:
    page = out.new_page(width=960, height=540)
    source_page = src[index]
    rect = fitz.Rect(0, 0, 960, 540)
    source_rect = source_page.rect
    scale = min(rect.width / source_rect.width, rect.height / source_rect.height) * 0.94
    w, h = source_rect.width * scale, source_rect.height * scale
    dest = fitz.Rect((960-w)/2, (540-h)/2, (960+w)/2, (540+h)/2)
    page.show_pdf_page(dest, src, index)
out.save(str(target))
src.close(); out.close()
print(target)
