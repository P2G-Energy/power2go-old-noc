-- Keep high-volume curves losslessly in one TOAST-compressed JSONB payload
-- per collector run. Existing raw rows and write paths remain available.
CREATE TABLE public.solis_history_chunks (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chunk_date date NOT NULL,
  captured_at timestamptz NOT NULL DEFAULT now(),
  record_count integer NOT NULL,
  station_ids text[] NOT NULL DEFAULT '{}',
  inverter_sns text[] NOT NULL DEFAULT '{}',
  payload jsonb NOT NULL
);

CREATE INDEX solis_history_chunks_date_idx
  ON public.solis_history_chunks (chunk_date);

ALTER TABLE public.solis_history_chunks ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.solis_history_chunks FROM PUBLIC, anon, authenticated;
GRANT SELECT, INSERT ON public.solis_history_chunks TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.solis_history_chunks_id_seq TO service_role;

CREATE VIEW public.solis_inverter_day_curve_read
WITH (security_invoker = true) AS
SELECT inverter_sn, curve_date, time_str, pac_kw, battery_power_kw, battery_soc,
       battery_voltage, inverter_temp_c, e_today, created_at, bypass_load_kw,
       u_ac1, u_ac2, u_ac3, i_ac1, i_ac2, i_ac3
FROM public.solis_inverter_day_curve
UNION ALL
SELECT r.inverter_sn, c.chunk_date, r.time_str, r.pac_kw, r.battery_power_kw,
       r.battery_soc, r.battery_voltage, r.inverter_temp_c, r.e_today,
       c.captured_at, r.bypass_load_kw, r.u_ac1, r.u_ac2, r.u_ac3,
       r.i_ac1, r.i_ac2, r.i_ac3
FROM public.solis_history_chunks c
CROSS JOIN LATERAL jsonb_to_recordset(c.payload -> 'inverter_day_curve') AS r(
  inverter_sn text, time_str text, pac_kw numeric,
  battery_power_kw numeric, battery_soc numeric, battery_voltage numeric,
  inverter_temp_c numeric, e_today numeric, bypass_load_kw double precision,
  u_ac1 double precision, u_ac2 double precision, u_ac3 double precision,
  i_ac1 double precision, i_ac2 double precision, i_ac3 double precision
)
WHERE c.payload ? 'inverter_day_curve'
  AND NOT EXISTS (
    SELECT 1 FROM public.solis_inverter_day_curve b
    WHERE b.inverter_sn = r.inverter_sn
      AND b.curve_date = c.chunk_date
      AND b.time_str = r.time_str
  );

CREATE VIEW public.solis_battery_power_curve_read
WITH (security_invoker = true) AS
SELECT station_id, curve_date, timestamp_epoch, time_str, battery_power_kw,
       battery_state, battery_soc, solar_power_kw, grid_power_kw,
       load_power_kw, created_at
FROM public.solis_battery_power_curve
UNION ALL
SELECT r.station_id, c.chunk_date, r.timestamp_epoch, r.time_str,
       r.battery_power_kw, r.battery_state, r.battery_soc, r.solar_power_kw,
       r.grid_power_kw, r.load_power_kw, c.captured_at
FROM public.solis_history_chunks c
CROSS JOIN LATERAL jsonb_to_recordset(c.payload -> 'battery_power_curve') AS r(
  station_id text, timestamp_epoch bigint, time_str text,
  battery_power_kw numeric, battery_state text, battery_soc numeric,
  solar_power_kw numeric, grid_power_kw numeric, load_power_kw numeric
)
WHERE c.payload ? 'battery_power_curve'
  AND NOT EXISTS (
    SELECT 1 FROM public.solis_battery_power_curve b
    WHERE b.station_id = r.station_id
      AND b.curve_date = c.chunk_date
      AND b.time_str = r.time_str
  );

REVOKE ALL ON public.solis_inverter_day_curve_read,
  public.solis_battery_power_curve_read FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.solis_inverter_day_curve_read,
  public.solis_battery_power_curve_read TO service_role;
