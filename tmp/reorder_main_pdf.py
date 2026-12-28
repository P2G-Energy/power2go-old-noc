from pathlib import Path
from PyPDF2 import PdfReader, PdfWriter

root = Path(__file__).resolve().parents[1]
source = root / "output/pdf/Supabase_Database_Optimization_updated.pdf"
extra = root / "output/local-collections/opl-residence-last-5min-needed-values.pdf"
target = root / "output/pdf/Supabase_Database_Optimization_final.pdf"
reader = PdfReader(str(source))
extra_reader = PdfReader(str(extra))
# Put requested pages 8, 11 and 12 immediately after page 3; omit conclusion page 10.
order = [1, 2, 3, 8, 11, 12, 4, 5, 6, 7, 9]
writer = PdfWriter()
for page_number in order:
    writer.add_page(reader.pages[page_number - 1])
writer.add_page(extra_reader.pages[0])
with target.open("wb") as handle:
    writer.write(handle)
print(target)
