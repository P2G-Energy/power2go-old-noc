from pathlib import Path
from PyPDF2 import PdfReader, PdfWriter

root = Path(__file__).resolve().parents[1]
main = root / "output/pdf/Supabase_Database_Optimization_updated.pdf"
extra = root / "output/local-collections/opl-residence-last-5min-needed-values.pdf"
out = root / "output/pdf/Supabase_Database_Optimization_with_OPL_values.pdf"
writer = PdfWriter()
for source in (main, extra):
    for page in PdfReader(str(source)).pages:
        writer.add_page(page)
with out.open("wb") as handle:
    writer.write(handle)
print(out)
