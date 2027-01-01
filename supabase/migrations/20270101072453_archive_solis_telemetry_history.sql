CREATE VIEW public.solis_telemetry_read
WITH (security_invoker = true) AS
SELECT * FROM public.solis_telemetry
UNION ALL
SELECT archived.*
FROM public.solis_history_chunks c
CROSS JOIN LATERAL jsonb_array_elements(c.payload -> 'solis_telemetry')
  WITH ORDINALITY AS item(value, ordinality)
CROSS JOIN LATERAL jsonb_populate_record(
  NULL::public.solis_telemetry,
  jsonb_set(item.value, '{id}', to_jsonb(-(c.id * 1000000 + item.ordinality)))
) AS archived
CROSS JOIN LATERAL jsonb_populate_record(NULL::public.solis_telemetry, item.value) AS row_data
WHERE c.payload ? 'solis_telemetry'
  AND NOT EXISTS (
    SELECT 1 FROM public.solis_telemetry b
    WHERE b.station_id = row_data.station_id
      AND b.inverter_sn IS NOT DISTINCT FROM row_data.inverter_sn
      AND b.recorded_at = row_data.recorded_at
  );

CREATE VIEW public.solis_bms_telemetry_read
WITH (security_invoker = true) AS
SELECT * FROM public.solis_bms_telemetry
UNION ALL
SELECT archived.*
FROM public.solis_history_chunks c
CROSS JOIN LATERAL jsonb_array_elements(c.payload -> 'bms_telemetry')
  WITH ORDINALITY AS item(value, ordinality)
CROSS JOIN LATERAL jsonb_populate_record(
  NULL::public.solis_bms_telemetry,
  jsonb_set(item.value, '{id}', to_jsonb(-(c.id * 1000000 + item.ordinality)))
) AS archived
CROSS JOIN LATERAL jsonb_populate_record(NULL::public.solis_bms_telemetry, item.value) AS row_data
WHERE c.payload ? 'bms_telemetry'
  AND NOT EXISTS (
    SELECT 1 FROM public.solis_bms_telemetry b
    WHERE b.station_id = row_data.station_id
      AND b.inverter_sn = row_data.inverter_sn
      AND b.battery_sn IS NOT DISTINCT FROM row_data.battery_sn
      AND b.recorded_at = row_data.recorded_at
  );

REVOKE ALL ON public.solis_telemetry_read, public.solis_bms_telemetry_read
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.solis_telemetry_read, public.solis_bms_telemetry_read
  TO service_role;
