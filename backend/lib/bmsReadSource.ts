/**
 * Preserve the original telemetry cadence and join cell/temperature values
 * from the matching ten-minute bucket. Missing summaries remain NULL.
 * This SQL fragment contains only static identifiers.
 */
export const bmsReadSource = `(
 SELECT b.id, b.station_id, b.inverter_sn, b.battery_sn, b.recorded_at, b.soc_percent, b.soh_percent, b.bms_state, b.bms_alarm, b.failure_info_01, b.failure_info_02, b.loop_cycles, b.battery_voltage, b.battery_current, b.bms_power_kw, b.charging_voltage_target, b.charge_current_limit, b.discharge_current_limit, b.discharge_cutoff_voltage, b.module_count, b.string_count, b.capacity_ah, b.rated_kwh, b.battery_type, b.discharge_cutoff_soc, b.charge_reserve_soc, b.uvp_protection_v, b.ovp_protection_v, b.fcv_float_v, b.acv_absorption_v,
        s.min_cell_voltage, s.max_cell_voltage, s.cell_voltage_delta_mv, s.min_cell_location, s.max_cell_location, s.avg_temp_c, s.min_temp_c, s.max_temp_c, s.min_temp_location, s.max_temp_location
 FROM public.solis_bms_telemetry_read b
 LEFT JOIN public.solis_bms_cell_temperature_10m_read s
   ON s.station_id = b.station_id AND s.inverter_sn = b.inverter_sn
  AND s.battery_sn = b.battery_sn
  AND s.recorded_at = date_bin(interval '10 minutes', b.recorded_at, timestamptz '2000-01-01 00:00:00+00')
)`;

