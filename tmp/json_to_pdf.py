import json
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, Preformatted

root = Path(__file__).resolve().parents[1]
source = root / "output/local-collections/opl-residence-last-5min-1798283299294.json"
target = root / "output/local-collections/opl-residence-last-5min-1798283299294.pdf"
data = json.loads(source.read_text(encoding="utf-8"))
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="Small", parent=styles["BodyText"], fontSize=8, leading=10, textColor=colors.HexColor("#475569")))
doc = SimpleDocTemplate(str(target), pagesize=A4, rightMargin=15*mm, leftMargin=15*mm, topMargin=15*mm, bottomMargin=15*mm)
story = [Paragraph("OPL Residence - Local SolisCloud Collection", styles["Title"]), Spacer(1, 5*mm), Paragraph("Local-only export. No records were written to Supabase.", styles["Small"]), Spacer(1, 8*mm)]
meta = [["Station", data.get("stationName", ""), "Station ID", data.get("stationId", "")], ["Collected at", data.get("collectedAt", ""), "Data date", data.get("date", "")], ["Window", f"{data.get('windowMinutes', 5)} minutes", "Curve points", str(len(data.get("curvePoints", [])))], ["Source", data.get("source", ""), "Persisted to Supabase", str(data.get("persistedToSupabase", False))]]
t = Table(meta, colWidths=[32*mm, 58*mm, 42*mm, 52*mm])
t.setStyle(TableStyle([("BACKGROUND", (0,0), (0,-1), colors.HexColor("#e2e8f0")), ("BACKGROUND", (2,0), (2,-1), colors.HexColor("#e2e8f0")), ("GRID", (0,0), (-1,-1), .3, colors.HexColor("#cbd5e1")), ("FONTSIZE", (0,0), (-1,-1), 8), ("PADDING", (0,0), (-1,-1), 6)]))
story += [t, Spacer(1, 8*mm), Paragraph("Live station snapshot", styles["Heading2"])]
live = data.get("live") or {}
keys = [("stationName", "Station"), ("dataTimestampStr", "Data timestamp"), ("power", "Current power"), ("capacity", "Capacity"), ("state", "State"), ("cityStr", "City"), ("timeZoneName", "Time zone"), ("fullHour", "Full-hour energy"), ("powerV2", "Power V2"), ("psumV2", "Grid power V2"), ("batteryPowerV2", "Battery power V2")]
live_rows = [[label, str(live.get(key, ""))] for key, label in keys]
lt = Table(live_rows, colWidths=[55*mm, 129*mm]); lt.setStyle(TableStyle([("BACKGROUND", (0,0), (0,-1), colors.HexColor("#f1f5f9")), ("GRID", (0,0), (-1,-1), .3, colors.HexColor("#cbd5e1")), ("FONTSIZE", (0,0), (-1,-1), 8), ("PADDING", (0,0), (-1,-1), 5)])); story += [lt, Spacer(1, 8*mm), Paragraph("Curve points in requested window", styles["Heading2"])]
points = data.get("curvePoints", [])
rows = [["Timestamp", "Battery", "SOC", "Solar", "Grid", "Load"]] + [[p.get("timestamp", ""), str(p.get("batteryPower", "")), str(p.get("soc", "")), str(p.get("solarPower", "")), str(p.get("gridPower", "")), str(p.get("loadPower", ""))] for p in points]
pt = Table(rows, colWidths=[45*mm, 25*mm, 18*mm, 25*mm, 25*mm, 25*mm]); pt.setStyle(TableStyle([("BACKGROUND", (0,0), (-1,0), colors.HexColor("#0f172a")), ("TEXTCOLOR", (0,0), (-1,0), colors.white), ("GRID", (0,0), (-1,-1), .3, colors.HexColor("#cbd5e1")), ("FONTSIZE", (0,0), (-1,-1), 8), ("PADDING", (0,0), (-1,-1), 5)])); story.append(pt)
story += [Spacer(1, 8*mm), Paragraph("Raw local JSON appendix", styles["Heading2"]), Preformatted(json.dumps(data, indent=2, ensure_ascii=False), styles["Code"])]
doc.build(story)
print(target)
