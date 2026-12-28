from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.pagesizes import landscape, A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak

root = Path(__file__).resolve().parents[1]
out = root / "output/pdf/supabase-table-values-pages.pdf"
styles = getSampleStyleSheet(); styles.add(ParagraphStyle(name="Small", parent=styles["BodyText"], fontSize=8, leading=10, textColor=colors.HexColor("#475569")))
doc = SimpleDocTemplate(str(out), pagesize=landscape(A4), rightMargin=14*mm, leftMargin=14*mm, topMargin=12*mm, bottomMargin=12*mm)
story = []

def page(title, subtitle, rows):
    story.extend([Paragraph(title, styles["Title"]), Spacer(1, 3*mm), Paragraph(subtitle, styles["Small"]), Spacer(1, 5*mm)])
    cell = ParagraphStyle("Cell", parent=styles["BodyText"], fontSize=7.2, leading=8.3)
    data = [[Paragraph("Table / column", cell), Paragraph("Stored value", cell), Paragraph("Meaning / example for OPL Residence", cell)]] + [[Paragraph(str(a), cell), Paragraph(str(b), cell), Paragraph(str(c), cell)] for a,b,c in rows]
    t = Table(data, colWidths=[62*mm, 54*mm, 136*mm], repeatRows=1)
    t.setStyle(TableStyle([("BACKGROUND", (0,0), (-1,0), colors.HexColor("#0f172a")), ("TEXTCOLOR", (0,0), (-1,0), colors.white), ("GRID", (0,0), (-1,-1), .3, colors.HexColor("#cbd5e1")), ("FONTSIZE", (0,0), (-1,-1), 7.2), ("PADDING", (0,0), (-1,-1), 4), ("VALIGN", (0,0), (-1,-1), "TOP")]))
    story.extend([t, PageBreak()])

page("Supabase table values: battery and inverter curves", "These rows preserve time-series values used by charts and history. OPL Residence station_id: 1298491919450958553.", [
    ("solis_battery_power_curve.station_id / curve_date / time_str", "text / date / time", "Plant identity and 5-minute point key"), ("timestamp_epoch", "integer epoch", "Original point timestamp"), ("battery_power_w / battery_power_kw", "watts / kW", "Battery charge/discharge power"), ("battery_state", "state code", "Charging/discharging state"), ("battery_soc", "%", "Battery state of charge"), ("solar_power_w / solar_power_kw", "watts / kW", "PV and AC-coupled solar power"), ("grid_power_w / grid_power_kw", "watts / kW", "Grid import/export power"), ("load_power_w / load_power_kw", "watts / kW", "House/load power"),
    ("solis_inverter_day_curve.inverter_sn / curve_date / time_str", "text / date / time", "Inverter and point identity"), ("pac_kw", "kW", "Inverter AC output"), ("battery_power_kw / battery_soc / battery_voltage", "kW / % / V", "Battery values at inverter point"), ("inverter_temp_c", "C", "Inverter temperature"), ("e_today", "kWh", "Inverter daily yield"), ("bypass_load_kw", "kW", "Bypass load power"), ("u_ac1..u_ac3 / i_ac1..i_ac3", "V / A", "Three-phase AC voltages and currents"),
])
page("Supabase table values: BMS and battery telemetry", "The edge function writes typed BMS values from /api/inverter/detail; NULL raw payloads are excluded.", [
    ("station_id / inverter_sn / battery_sn / recorded_at", "identity + timestamp", "OPL: inverter 1053050258110159; battery 1053050258110159BAT01"), ("soc_percent / soh_percent", "%", "100 / 100 in latest OPL sample"), ("bms_state / bms_alarm", "integer flags", "0 / 0"), ("loop_cycles", "count", "42"), ("battery_voltage / battery_current / bms_power_kw", "V / A / kW", "721.3 / 0 / 0"), ("charging_voltage_target", "V", "788.4"), ("charge_current_limit / discharge_current_limit", "A", "0 / 69"), ("discharge_cutoff_voltage", "V", "583.2"), ("min_cell_voltage / max_cell_voltage", "V", "3.334 / 3.342"), ("cell_voltage_delta_mv", "mV", "8"), ("min_cell_location / max_cell_location", "text location", "0-0-50 / 0-0-169"), ("avg_temp_c / min_temp_c / max_temp_c", "C", "27.1 / 22 / 24.2"), ("min_temp_location / max_temp_location", "text location", "0-0-220 / 0-0-1"), ("module_count / string_count", "count", "9 / 24"), ("capacity_ah / rated_kwh", "Ah / kWh", "100 / NULL"), ("battery_type", "text", "PYLON_HV"), ("discharge_cutoff_soc / charge_reserve_soc", "%", "30 / 10"), ("uvp_protection_v / ovp_protection_v", "V", "150 / 800"), ("fcv_float_v / acv_absorption_v", "V", "600 / 800"),
])
page("Supabase table values: telemetry, energy and alarms", "These tables support the live dashboard, daily reports and O&M alarm screens.", [
    ("solis_telemetry.station_id / recorded_at", "identity + timestamp", "Plant and collection time"), ("station_name / location / installed_capacity_kw", "text / text / kWp", "OPL Residence / Gharo / 55.5"), ("inverter_model / datalogger_sn", "text", "Device identity"), ("inverter_temp_c / inverter_dc_bus_voltage", "C / V", "Inverter thermal and DC bus values"), ("inverter_pac_output_kw / solar_power_kw", "kW", "AC output and solar power"), ("solar_yield_today_kwh", "kWh", "Today solar generation"), ("grid_power_factor / grid_frequency_hz", "factor / Hz", "Grid quality"), ("battery_power_kw / battery_soc / battery_voltage", "kW / % / V", "Live battery state"), ("pv1..pv4 voltage/current/power", "V / A / W", "PV string measurements"), ("phase_a..c voltage/current/power", "V / A / kW", "AC phase measurements"), ("inverter_state / inverter_alarm_state", "text state", "Operating and alarm status"),
    ("solis_telemetry_latest", "latest typed station row", "Current power, SOC, directions and display summary"), ("solis_daily_energy", "date + energy totals", "Solar, house load, charge, discharge, grid buy/sell and backup energy"), ("solis_alarm_logs", "alarm identity + event", "Code, message, level, begin/end time, advice and category"),
])
if story and isinstance(story[-1], PageBreak): story.pop()
doc.build(story)
print(out)
