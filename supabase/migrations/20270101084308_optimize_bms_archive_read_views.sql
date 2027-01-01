-- Avoid windowing every archived JSON row on each report request. Archived
-- chunks are immutable and the cutover verified their natural keys; keep the
-- hot raw table in front for any rows written after the cutover.
CREATE OR REPLACE VIEW public.solis_bms_telemetry_read
WITH (security_invoker = true) AS
SELECT b.*
FROM public.solis_bms_telemetry b
UNION ALL
SELECT (r).* 
FROM public.solis_history_chunks c
CROSS JOIN LATERAL jsonb_to_recordset(c.payload -> 'bms_telemetry')
  AS r(
    id bigint, station_id text, inverter_sn text, battery_sn text,
    recorded_at timestamptz, soc_percent numeric, soh_percent numeric,
    bms_state integer, bms_alarm integer, failure_info_01 text,
    failure_info_02 text, loop_cycles integer, battery_voltage numeric,
    battery_current numeric, bms_power_kw numeric,
    charging_voltage_target numeric, charge_current_limit numeric,
    discharge_current_limit numeric, discharge_cutoff_voltage numeric,
    module_count integer, string_count integer, capacity_ah numeric,
    rated_kwh numeric, battery_type text, discharge_cutoff_soc numeric,
    charge_reserve_soc numeric, uvp_protection_v numeric,
    ovp_protection_v numeric, fcv_float_v numeric, acv_absorption_v numeric
  )
WHERE c.payload ? 'bms_telemetry';

CREATE OR REPLACE VIEW public.solis_bms_cell_temperature_10m_read
WITH (security_invoker = true) AS
SELECT b.*
FROM public.solis_bms_cell_temperature_10m b
UNION ALL
SELECT r.*
FROM public.solis_history_chunks c
CROSS JOIN LATERAL jsonb_to_recordset(c.payload -> 'bms_cell_temperature_10m')
  AS r(
    station_id text, inverter_sn text, battery_sn text,
    recorded_at timestamptz, min_cell_voltage numeric,
    max_cell_voltage numeric, cell_voltage_delta_mv numeric,
    avg_temp_c numeric, min_temp_c numeric, max_temp_c numeric,
    min_temp_location text, max_temp_location text,
    min_cell_location text, max_cell_location text
  )
WHERE c.payload ? 'bms_cell_temperature_10m';

REVOKE ALL ON public.solis_bms_telemetry_read,
  public.solis_bms_cell_temperature_10m_read
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.solis_bms_telemetry_read,
  public.solis_bms_cell_temperature_10m_read TO service_role;
