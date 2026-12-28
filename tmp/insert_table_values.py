from pathlib import Path
from PyPDF2 import PdfReader, PdfWriter

root = Path(__file__).resolve().parents[1]
main = PdfReader(str(root / "output/pdf/Supabase_Database_Optimization_final_order.pdf"))
tables = PdfReader(str(root / "output/pdf/supabase-table-values-pages.pdf"))
out = root / "output/pdf/Supabase_Database_Optimization_complete.pdf"
writer = PdfWriter()
for i in range(9): writer.add_page(main.pages[i])
for page in tables.pages: writer.add_page(page)
for i in range(9, len(main.pages)): writer.add_page(main.pages[i])
with out.open("wb") as handle: writer.write(handle)
print(out)
