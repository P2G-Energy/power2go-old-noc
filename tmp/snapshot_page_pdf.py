from pathlib import Path
from reportlab.lib.pagesizes import landscape, A4
from reportlab.pdfgen import canvas
from reportlab.lib.utils import ImageReader

root = Path(__file__).resolve().parents[1]
out = root / "output/pdf/opl-null-columns-snapshot-page.pdf"
img = ImageReader("C:/Users/izhar/AppData/Local/Temp/codex-clipboard-9201bc4e-8f4d-4a8e-afe3-cafa281ec6a3.png")
w, h = landscape(A4)
c = canvas.Canvas(str(out), pagesize=(w, h))
c.setFillColorRGB(0.06, 0.09, 0.16); c.setFont("Helvetica-Bold", 22); c.drawString(40, h-48, "Supabase snapshot - unused summary and raw_data")
c.setFillColorRGB(0.35, 0.42, 0.52); c.setFont("Helvetica", 9); c.drawString(40, h-66, "OPL Residence table view • both JSON payload columns are NULL")
iw, ih = 1062, 768
maxw, maxh = w-80, h-115
scale = min(maxw/iw, maxh/ih)
dw, dh = iw*scale, ih*scale
c.drawImage(img, (w-dw)/2, 35, width=dw, height=dh, preserveAspectRatio=True, mask="auto")
c.setFillColorRGB(0.55, 0.59, 0.65); c.setFont("Helvetica", 7); c.drawString(40, 18, "Power2Go NOC • OPL Residence local snapshot")
c.save()
print(out)
