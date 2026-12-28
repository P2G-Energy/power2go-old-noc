from pathlib import Path
from PyPDF2 import PdfReader, PdfWriter

root = Path(__file__).resolve().parents[1]
main = PdfReader(str(root / "output/pdf/Supabase_Database_Optimization_reordered.pdf"))
snapshot = PdfReader(str(root / "output/pdf/opl-null-columns-snapshot-page.pdf"))
values = PdfReader(str(root / "output/local-collections/opl-residence-supabase-values-reference.pdf"))
out = root / "output/pdf/Supabase_Database_Optimization_with_OPL_reference.pdf"
writer = PdfWriter()
for page_number in range(1, 6): writer.add_page(main.pages[page_number-1])
writer.add_page(snapshot.pages[0])
writer.add_page(values.pages[0]); writer.add_page(values.pages[1])
for page_number in range(6, len(main.pages) + 1): writer.add_page(main.pages[page_number-1])
with out.open("wb") as handle: writer.write(handle)
print(out)
