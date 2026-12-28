from pathlib import Path
from PyPDF2 import PdfReader, PdfWriter

root = Path(__file__).resolve().parents[1]
source = PdfReader(str(root / "output/pdf/Supabase_Database_Optimization_final.pdf"))
snapshot = PdfReader(str(root / "output/pdf/opl-json-snapshot-page.pdf"))
out = root / "output/pdf/Supabase_Database_Optimization_reordered.pdf"
writer = PdfWriter()
for page_number in [1, 2, 3]: writer.add_page(source.pages[page_number-1])
writer.add_page(snapshot.pages[0])
for page_number in [5, 6, 7, 8, 9, 10]: writer.add_page(source.pages[page_number-1])
with out.open("wb") as handle: writer.write(handle)
print(out)
