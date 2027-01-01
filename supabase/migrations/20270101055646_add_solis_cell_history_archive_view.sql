CREATE VIEW public.solis_bms_cell_temperature_10m_read
WITH (security_invoker = true) AS
SELECT station_id, inverter_sn, battery_sn, recorded_at, min_cell_voltage,
       max_cell_voltage, cell_voltage_delta_mv, avg_temp_c, min_temp_c,
       max_temp_c, min_temp_location, max_temp_location, min_cell_location,
       max_cell_location
FROM public.solis_bms_cell_temperature_10m
UNION ALL
SELECT r.station_id, r.inverter_sn, r.battery_sn, r.recorded_at,
       r.min_cell_voltage, r.max_cell_voltage, r.cell_voltage_delta_mv,
       r.avg_temp_c, r.min_temp_c, r.max_temp_c, r.min_temp_location,
       r.max_temp_location, r.min_cell_location, r.max_cell_location
FROM public.solis_history_chunks c
CROSS JOIN LATERAL jsonb_to_recordset(c.payload -> 'bms_cell_temperature_10m') AS r(
  station_id text, inverter_sn text, battery_sn text, recorded_at timestamptz,
  min_cell_voltage numeric, max_cell_voltage numeric,
  cell_voltage_delta_mv numeric, avg_temp_c numeric, min_temp_c numeric,
  max_temp_c numeric, min_temp_location text, max_temp_location text,
  min_cell_location text, max_cell_location text
)
WHERE c.payload ? 'bms_cell_temperature_10m'
  AND NOT EXISTS (
    SELECT 1 FROM public.solis_bms_cell_temperature_10m b
    WHERE b.battery_sn = r.battery_sn
      AND b.recorded_at = r.recorded_at
  );

REVOKE ALL ON public.solis_bms_cell_temperature_10m_read
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.solis_bms_cell_temperature_10m_read TO service_role;
