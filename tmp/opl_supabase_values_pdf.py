from pathlib import Path
from reportlab.lib import colors
from reportlab.lib.pagesizes import landscape, A4
from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
from reportlab.lib.units import mm
from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle, PageBreak

root = Path(__file__).resolve().parents[1]
out = root / "output/local-collections/opl-residence-supabase-values-reference.pdf"
styles = getSampleStyleSheet(); styles.add(ParagraphStyle(name="Small", parent=styles["BodyText"], fontSize=8, leading=10, textColor=colors.HexColor("#475569")))
doc = SimpleDocTemplate(str(out), pagesize=landscape(A4), rightMargin=14*mm, leftMargin=14*mm, topMargin=12*mm, bottomMargin=12*mm)
story = [Paragraph("OPL Residence - Supabase Values Reference", styles["Title"]), Spacer(1, 3*mm), Paragraph("Source: supabase/functions/sync-solis/index.ts and current OPL Residence rows. This documents typed values written by the edge function; raw and summary JSON payloads are excluded.", styles["Small"]), Spacer(1, 5*mm)]

def add_table(title, rows):
    story.append(Paragraph(title, styles["Heading2"]))
    cell_style = ParagraphStyle("Cell", parent=styles["BodyText"], fontSize=7, leading=8)
    converted = [[Paragraph(str(cell), cell_style) for cell in row] for row in [["Supabase column", "Source / meaning", "Current OPL example"]] + rows]
    t = Table(converted, colWidths=[55*mm, 105*mm, 92*mm], repeatRows=1)
    t.setStyle(TableStyle([("BACKGROUND", (0,0), (-1,0), colors.HexColor("#0f172a")), ("TEXTCOLOR", (0,0), (-1,0), colors.white), ("GRID", (0,0), (-1,-1), .3, colors.HexColor("#cbd5e1")), ("FONTSIZE", (0,0), (-1,-1), 7.5), ("PADDING", (0,0), (-1,-1), 4), ("VALIGN", (0,0), (-1,-1), "TOP")]))
    story.extend([t, Spacer(1, 4*mm)])

add_table("1. Inverter snapshot - solis_telemetry", [
    ["station_id / inverter_sn / recorded_at", "OPL identity and sample timestamp", "1298491919450958553 / 1053050258110159 / 2026-12-26 11:20 UTC"],
    ["inverter_model / datalogger_sn", "Inverter model and collector identity", "5305 / collected from Solis detail"],
    ["inverter_temp_c", "Inverter temperature", "34.4 C"], ["inverter_dc_bus_voltage", "DC bus voltage", "899.7 V"],
    ["inverter_pac_output_kw / solar_power_kw", "AC output and solar power", "11.5 kW / 0 kW"],
    ["solar_yield_today_kwh", "Today solar yield", "241.4 kWh"], ["grid_power_factor / grid_frequency_hz", "Grid quality values", "0 / 49.86 Hz"],
    ["battery_power_kw / battery_soc / battery_voltage", "Battery operating values", "0 kW / 100% / 721.3 V"],
    ["battery_charge_today_kwh / battery_discharge_today_kwh", "Today battery energy", "14.4 / 6.3 kWh"],
    ["inverter_state / inverter_alarm_state", "Inverter state and alarm state", "1 / 1"],
])
add_table("2. PV string and AC phase values", [
    ["pv1_voltage / pv1_current / pv1_power_w", "PV string 1 voltage, current, power", "784.1 V / 5.4 A / 4234 W"],
    ["pv2_voltage / pv2_current / pv2_power_w", "PV string 2 voltage, current, power", "818.5 V / 2.7 A / 2210 W"],
    ["pv3_voltage / pv3_current / pv3_power_w", "PV string 3 voltage, current, power", "806 V / 3.6 A / 2902 W"],
    ["pv4_voltage / pv4_current / pv4_power_w", "PV string 4 voltage, current, power", "788.3 V / 3.2 A / 2523 W"],
    ["phase_a_voltage / phase_a_current", "AC phase A voltage and current", "229.2 V / 15 A"],
    ["phase_b_voltage / phase_b_current", "AC phase B voltage and current", "226.7 V / 5.6 A"],
    ["phase_c_voltage / phase_c_current", "AC phase C voltage and current", "228.3 V / 16.7 A"],
    ["grid_power_factor / grid_frequency_hz", "Grid factor and frequency", "0 / 49.86 Hz"],
])
story.append(PageBreak())
add_table("3. BMS and battery telemetry - solis_bms_telemetry", [
    ["soc_percent / soh_percent", "Battery state and health of charge", "100% / 100%"], ["bms_state / bms_alarm", "BMS state and alarm flags", "0 / 0"], ["loop_cycles", "BMS cycle count", "42"],
    ["battery_voltage / battery_current / bms_power_kw", "Pack electrical values", "721.3 V / 0 A / 0 kW"], ["charging_voltage_target", "Charging voltage target", "788.4 V"], ["charge_current_limit / discharge_current_limit", "BMS current limits", "0 A / 69 A"], ["discharge_cutoff_voltage", "Discharge cutoff voltage", "583.2 V"],
    ["min_cell_voltage / max_cell_voltage", "Minimum and maximum cell voltage", "3.334 V / 3.342 V"], ["cell_voltage_delta_mv", "Cell voltage spread", "8 mV"], ["min_cell_location / max_cell_location", "Locations of min/max cells", "0-0-50 / 0-0-169"],
    ["avg_temp_c / min_temp_c / max_temp_c", "Average, minimum and maximum battery temperature", "27.1 / 22 / 24.2 C"], ["min_temp_location / max_temp_location", "Locations of min/max temperature", "0-0-220 / 0-0-1"],
    ["module_count / string_count", "Battery module and string counts", "9 / 24"], ["capacity_ah / rated_kwh", "Battery capacity values", "100 Ah / NULL in current row"], ["battery_type", "Battery model/type", "PYLON_HV"],
    ["discharge_cutoff_soc / charge_reserve_soc", "SOC protection settings", "30% / 10%"], ["uvp_protection_v / ovp_protection_v", "Under/over-voltage protection", "150 / 800 V"], ["fcv_float_v / acv_absorption_v", "Float and absorption voltage", "600 / 800 V"],
])
add_table("4. Curve records", [
    ["solis_battery_power_curve", "station_id, curve_date, timestamp_epoch, time_str", "Station 1298491919450958553; 5-minute station curve"], ["battery_power_w / battery_power_kw", "Battery power in watts and kW", "Written from station day curve"], ["battery_state / battery_soc", "Charging state and SOC", "Written from station day curve"], ["solar_power_w / solar_power_kw", "Solar power in watts and kW", "Written from station day curve"], ["grid_power_w / grid_power_kw", "Grid power in watts and kW", "Written from station day curve"], ["load_power_w / load_power_kw", "Load power in watts and kW", "Written from station day curve"],
    ["solis_inverter_day_curve", "inverter_sn, curve_date, time_str", "One row per inverter/time point"], ["pac_kw / battery_power_kw / battery_soc", "Inverter AC output, battery power and SOC", "Written from inverter day API"], ["battery_voltage / inverter_temp_c / e_today", "Battery voltage, inverter temp and daily yield", "Written from inverter day API"], ["u_ac1..u_ac3 / i_ac1..i_ac3", "Three-phase AC voltages and currents", "Written from inverter day API"], ["bypass_load_kw", "Bypass load power", "Written when supplied by API"],
])
story.extend([Spacer(1, 3*mm), Paragraph("Additional edge-function writes: solis_daily_energy stores daily solar/load/charge/discharge/grid energy; solis_alarm_logs stores alarm identity, message, level, times, advice and category; solis_telemetry_latest stores the latest station power, SOC, direction and summary display values. The edge function filters null/empty typed values before writing.", styles["Small"])])
doc.build(story)
print(out)
