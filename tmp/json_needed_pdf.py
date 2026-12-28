import json
from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.pagesizes import landscape, A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

root = Path(__file__).resolve().parents[1]
source = root / "output/local-collections/opl-residence-last-5min-1798283299294.json"
target = root / "output/local-collections/opl-residence-last-5min-needed-values.pdf"
data = json.loads(source.read_text(encoding="utf-8"))
live = data.get("live") or {}
styles = getSampleStyleSheet()
styles.add(ParagraphStyle(name="Small", parent=styles["BodyText"], fontSize=8, leading=10, textColor=colors.HexColor("#475569")))
doc = SimpleDocTemplate(str(target), pagesize=landscape(A4), rightMargin=15*mm, leftMargin=15*mm, topMargin=12*mm, bottomMargin=12*mm)
story = [Paragraph("OPL Residence - Required Typed Values", styles["Title"]), Spacer(1, 4*mm), Paragraph("Filtered local export of values relevant to Supabase typed telemetry and curve records. Raw JSON, user/contact details and unused payload fields are excluded.", styles["Small"]), Spacer(1, 7*mm)]

def table(rows, widths):
    t = Table(rows, colWidths=widths)
    t.setStyle(TableStyle([("BACKGROUND", (0,0), (-1,0), colors.HexColor("#0f172a")), ("TEXTCOLOR", (0,0), (-1,0), colors.white), ("GRID", (0,0), (-1,-1), .3, colors.HexColor("#cbd5e1")), ("FONTSIZE", (0,0), (-1,-1), 8), ("PADDING", (0,0), (-1,-1), 6), ("VALIGN", (0,0), (-1,-1), "TOP")]))
    return t

story += [Paragraph("Record context", styles["Heading2"]), table([["Field", "Value"], ["station_id", data.get("stationId", "")], ["station_name", data.get("stationName", "")], ["collected_at", data.get("collectedAt", "")], ["curve_date", data.get("date", "")], ["persisted_to_supabase", str(data.get("persistedToSupabase", False))]], [55*mm, 129*mm]), Spacer(1, 7*mm)]

live_fields = [("station_name", "stationName"), ("data_timestamp", "dataTimestampStr"), ("installed_capacity_kw", "capacity"), ("battery_soc", "batteryCapacitySoc"), ("battery_power_kw", "batteryPowerV2"), ("solar_power_kw", "powerV2"), ("grid_power_kw", "psumV2"), ("load_power_kw", "totalAndSmartLoadPowerOrigin"), ("solar_yield_today_kwh", "dayEnergy"), ("battery_charge_today_kwh", "batteryTodayChargeEnergyOriginal"), ("battery_discharge_today_kwh", "batteryTodayDischargeEnergyOriginal"), ("inverter_state", "state")]
live_rows = [["Typed field", "Value"]] + [[field, str(live.get(key, ""))] for field, key in live_fields]
story += [Paragraph("Live telemetry values", styles["Heading2"]), table(live_rows, [75*mm, 109*mm]), Spacer(1, 7*mm)]

curve_fields = [["curve_date", data.get("date", "")], ["station_id", data.get("stationId", "")]]
story += [Paragraph("Recent curve values", styles["Heading2"])]
points = data.get("curvePoints", [])
curve_rows = [["timestamp", "battery_power_w", "battery_soc", "solar_power_w", "grid_power_w", "load_power_w"]]
curve_rows += [[p.get("timestamp", ""), p.get("batteryPower", ""), p.get("soc", ""), p.get("solarPower", ""), p.get("gridPower", ""), p.get("loadPower", "")] for p in points]
story.append(table(curve_rows, [39*mm, 28*mm, 22*mm, 28*mm, 28*mm, 29*mm]))
story += [Spacer(1, 6*mm), Paragraph("Excluded: raw_data, summary, raw payloads, contact/user information, installer metadata, and display-only strings.", styles["Small"])]
doc.build(story)
print(target)
