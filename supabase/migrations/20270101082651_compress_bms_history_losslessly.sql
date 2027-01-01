-- Keep every BMS value while replacing the wide raw copies with TOAST-compressed
-- JSONB chunks. The cutover procedure verifies byte-equivalent JSONB rows and
-- view counts before it truncates either raw table. It is one transaction, so
-- any failed check rolls the raw tables and archive inserts back together.

CREATE OR REPLACE VIEW public.solis_bms_telemetry_read
WITH (security_invoker = true) AS
WITH archive_rows AS (
  SELECT
    c.captured_at,
    c.id AS chunk_id,
    item.ordinality,
    jsonb_populate_record(
      NULL::public.solis_bms_telemetry,
      CASE
        WHEN item.value ? 'id' THEN item.value
        ELSE jsonb_set(
          item.value,
          '{id}',
          to_jsonb(-(c.id * 1000000 + item.ordinality))
        )
      END
    ) AS row_value
  FROM public.solis_history_chunks c
  CROSS JOIN LATERAL jsonb_array_elements(c.payload -> 'bms_telemetry')
    WITH ORDINALITY AS item(value, ordinality)
  WHERE c.payload ? 'bms_telemetry'
), candidates AS (
  SELECT b AS row_value, 1 AS source_rank,
         NULL::timestamptz AS captured_at, 0::bigint AS chunk_id,
         0::bigint AS ordinality
  FROM public.solis_bms_telemetry b
  UNION ALL
  SELECT a.row_value, 0, a.captured_at, a.chunk_id, a.ordinality
  FROM archive_rows a
), ranked AS (
  SELECT row_value,
         row_number() OVER (
           PARTITION BY (row_value).station_id, (row_value).inverter_sn,
                        (row_value).battery_sn, (row_value).recorded_at
           ORDER BY source_rank DESC, captured_at DESC NULLS LAST,
                    chunk_id DESC, ordinality DESC, (row_value).id DESC
         ) AS row_rank
  FROM candidates
)
SELECT (row_value).id AS id,
       (row_value).station_id AS station_id,
       (row_value).inverter_sn AS inverter_sn,
       (row_value).battery_sn AS battery_sn,
       (row_value).recorded_at AS recorded_at,
       (row_value).soc_percent AS soc_percent,
       (row_value).soh_percent AS soh_percent,
       (row_value).bms_state AS bms_state,
       (row_value).bms_alarm AS bms_alarm,
       (row_value).failure_info_01 AS failure_info_01,
       (row_value).failure_info_02 AS failure_info_02,
       (row_value).loop_cycles AS loop_cycles,
       (row_value).battery_voltage AS battery_voltage,
       (row_value).battery_current AS battery_current,
       (row_value).bms_power_kw AS bms_power_kw,
       (row_value).charging_voltage_target AS charging_voltage_target,
       (row_value).charge_current_limit AS charge_current_limit,
       (row_value).discharge_current_limit AS discharge_current_limit,
       (row_value).discharge_cutoff_voltage AS discharge_cutoff_voltage,
       (row_value).module_count AS module_count,
       (row_value).string_count AS string_count,
       (row_value).capacity_ah AS capacity_ah,
       (row_value).rated_kwh AS rated_kwh,
       (row_value).battery_type AS battery_type,
       (row_value).discharge_cutoff_soc AS discharge_cutoff_soc,
       (row_value).charge_reserve_soc AS charge_reserve_soc,
       (row_value).uvp_protection_v AS uvp_protection_v,
       (row_value).ovp_protection_v AS ovp_protection_v,
       (row_value).fcv_float_v AS fcv_float_v,
       (row_value).acv_absorption_v AS acv_absorption_v
FROM ranked
WHERE row_rank = 1;

CREATE OR REPLACE VIEW public.solis_bms_cell_temperature_10m_read
WITH (security_invoker = true) AS
WITH candidates AS (
  SELECT b.station_id, b.inverter_sn, b.battery_sn, b.recorded_at,
         b.min_cell_voltage, b.max_cell_voltage, b.cell_voltage_delta_mv,
         b.avg_temp_c, b.min_temp_c, b.max_temp_c, b.min_temp_location,
         b.max_temp_location, b.min_cell_location, b.max_cell_location,
         1 AS source_rank, NULL::timestamptz AS captured_at,
         0::bigint AS chunk_id, 0::bigint AS ordinality
  FROM public.solis_bms_cell_temperature_10m b
  UNION ALL
  SELECT r.station_id, r.inverter_sn, r.battery_sn, r.recorded_at,
         r.min_cell_voltage, r.max_cell_voltage, r.cell_voltage_delta_mv,
         r.avg_temp_c, r.min_temp_c, r.max_temp_c, r.min_temp_location,
         r.max_temp_location, r.min_cell_location, r.max_cell_location,
         0, c.captured_at, c.id, 0::bigint
  FROM public.solis_history_chunks c
  CROSS JOIN LATERAL jsonb_to_recordset(
    c.payload -> 'bms_cell_temperature_10m'
  ) AS r(
    station_id text, inverter_sn text, battery_sn text,
    recorded_at timestamptz, min_cell_voltage numeric,
    max_cell_voltage numeric, cell_voltage_delta_mv numeric,
    avg_temp_c numeric, min_temp_c numeric, max_temp_c numeric,
    min_temp_location text, max_temp_location text,
    min_cell_location text, max_cell_location text
  )
  WHERE c.payload ? 'bms_cell_temperature_10m'
), ranked AS (
  SELECT *, row_number() OVER (
    PARTITION BY battery_sn, recorded_at
    ORDER BY source_rank DESC, captured_at DESC NULLS LAST,
             chunk_id DESC, ordinality DESC
  ) AS row_rank
  FROM candidates
)
SELECT station_id, inverter_sn, battery_sn, recorded_at,
       min_cell_voltage, max_cell_voltage, cell_voltage_delta_mv,
       avg_temp_c, min_temp_c, max_temp_c, min_temp_location,
       max_temp_location, min_cell_location, max_cell_location
FROM ranked
WHERE row_rank = 1;

REVOKE ALL ON public.solis_bms_telemetry_read,
  public.solis_bms_cell_temperature_10m_read
  FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.solis_bms_telemetry_read,
  public.solis_bms_cell_temperature_10m_read TO service_role;

CREATE SCHEMA IF NOT EXISTS private;
REVOKE ALL ON SCHEMA private FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE IF NOT EXISTS private.solis_bms_history_cutovers (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  first_chunk_id bigint NOT NULL,
  last_chunk_id bigint NOT NULL,
  bms_row_count bigint NOT NULL,
  cell_row_count bigint NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now()
);
REVOKE ALL ON private.solis_bms_history_cutovers
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE PROCEDURE private.compress_solis_bms_history_losslessly()
LANGUAGE plpgsql
AS $$
DECLARE
  v_expected_bms bigint;
  v_expected_cells bigint;
  v_bms_rows bigint;
  v_cell_rows bigint;
  v_first_chunk_id bigint;
  v_last_chunk_id bigint;
  v_archived_bms bigint;
  v_archived_cells bigint;
  v_bms_diff bigint;
  v_cell_diff bigint;
  v_after_bms bigint;
  v_after_cells bigint;
BEGIN
  PERFORM pg_advisory_xact_lock(82012027);

  -- Keep collector writes stable while the copy is verified and switched.
  LOCK TABLE public.solis_bms_telemetry,
             public.solis_bms_cell_temperature_10m,
             public.solis_history_chunks
    IN SHARE ROW EXCLUSIVE MODE;

  IF EXISTS (
    SELECT 1
    FROM public.solis_bms_telemetry
    GROUP BY station_id, inverter_sn, battery_sn, recorded_at
    HAVING count(*) > 1
  ) THEN
    RAISE EXCEPTION 'BMS source has duplicate natural keys; refusing cutover';
  END IF;

  SELECT count(*) INTO v_expected_bms
  FROM public.solis_bms_telemetry_read;
  SELECT count(*) INTO v_expected_cells
  FROM public.solis_bms_cell_temperature_10m_read;
  SELECT count(*) INTO v_bms_rows FROM public.solis_bms_telemetry;
  SELECT count(*) INTO v_cell_rows FROM public.solis_bms_cell_temperature_10m;
  SELECT coalesce(max(id), 0) INTO v_first_chunk_id
  FROM public.solis_history_chunks;

  WITH grouped AS (
    SELECT (t.recorded_at AT TIME ZONE 'UTC')::date AS chunk_date,
           t.station_id,
           count(*)::integer AS row_count,
           array_agg(DISTINCT t.inverter_sn ORDER BY t.inverter_sn)
             FILTER (WHERE t.inverter_sn IS NOT NULL) AS inverter_sns,
           jsonb_agg(to_jsonb(t) ORDER BY t.recorded_at, t.id) AS rows
    FROM public.solis_bms_telemetry t
    GROUP BY (t.recorded_at AT TIME ZONE 'UTC')::date, t.station_id
  )
  INSERT INTO public.solis_history_chunks
    (chunk_date, record_count, station_ids, inverter_sns, payload)
  SELECT chunk_date, row_count, ARRAY[station_id],
         coalesce(inverter_sns, '{}'::text[]),
         jsonb_build_object('bms_telemetry', rows)
  FROM grouped;

  WITH grouped AS (
    SELECT (t.recorded_at AT TIME ZONE 'UTC')::date AS chunk_date,
           t.station_id,
           count(*)::integer AS row_count,
           array_agg(DISTINCT t.inverter_sn ORDER BY t.inverter_sn)
             FILTER (WHERE t.inverter_sn IS NOT NULL) AS inverter_sns,
           jsonb_agg(to_jsonb(t) ORDER BY t.recorded_at, t.battery_sn) AS rows
    FROM public.solis_bms_cell_temperature_10m t
    GROUP BY (t.recorded_at AT TIME ZONE 'UTC')::date, t.station_id
  )
  INSERT INTO public.solis_history_chunks
    (chunk_date, record_count, station_ids, inverter_sns, payload)
  SELECT chunk_date, row_count, ARRAY[station_id],
         coalesce(inverter_sns, '{}'::text[]),
         jsonb_build_object('bms_cell_temperature_10m', rows)
  FROM grouped;

  SELECT coalesce(max(id), v_first_chunk_id) INTO v_last_chunk_id
  FROM public.solis_history_chunks;

  SELECT count(*) INTO v_archived_bms
  FROM public.solis_history_chunks c
  CROSS JOIN LATERAL jsonb_array_elements(c.payload -> 'bms_telemetry') item
  WHERE c.id > v_first_chunk_id AND c.id <= v_last_chunk_id
    AND c.payload ? 'bms_telemetry';
  SELECT count(*) INTO v_archived_cells
  FROM public.solis_history_chunks c
  CROSS JOIN LATERAL jsonb_array_elements(
    c.payload -> 'bms_cell_temperature_10m'
  ) item
  WHERE c.id > v_first_chunk_id AND c.id <= v_last_chunk_id
    AND c.payload ? 'bms_cell_temperature_10m';

  WITH archived AS MATERIALIZED (
    SELECT (item.value ->> 'id')::bigint AS id, item.value AS row_json
    FROM public.solis_history_chunks c
    CROSS JOIN LATERAL jsonb_array_elements(c.payload -> 'bms_telemetry') item
    WHERE c.id > v_first_chunk_id AND c.id <= v_last_chunk_id
      AND c.payload ? 'bms_telemetry'
  )
  SELECT count(*) INTO v_bms_diff
  FROM public.solis_bms_telemetry b
  LEFT JOIN archived a ON a.id = b.id
  WHERE a.id IS NULL OR a.row_json <> to_jsonb(b);

  WITH archived AS MATERIALIZED (
    SELECT item.value AS row_json
    FROM public.solis_history_chunks c
    CROSS JOIN LATERAL jsonb_array_elements(
      c.payload -> 'bms_cell_temperature_10m'
    ) item
    WHERE c.id > v_first_chunk_id AND c.id <= v_last_chunk_id
      AND c.payload ? 'bms_cell_temperature_10m'
  )
  SELECT count(*) INTO v_cell_diff
  FROM public.solis_bms_cell_temperature_10m b
  WHERE NOT EXISTS (
    SELECT 1 FROM archived a WHERE a.row_json = to_jsonb(b)
  );

  IF v_archived_bms <> v_bms_rows OR v_archived_cells <> v_cell_rows
     OR v_bms_diff <> 0 OR v_cell_diff <> 0 THEN
    RAISE EXCEPTION
      'Lossless archive validation failed (BMS %/% rows, % mismatches; cell %/% rows, % mismatches)',
      v_archived_bms, v_bms_rows, v_bms_diff,
      v_archived_cells, v_cell_rows, v_cell_diff;
  END IF;

  TRUNCATE TABLE public.solis_bms_telemetry,
               public.solis_bms_cell_temperature_10m CONTINUE IDENTITY;

  SELECT count(*) INTO v_after_bms FROM public.solis_bms_telemetry_read;
  SELECT count(*) INTO v_after_cells
  FROM public.solis_bms_cell_temperature_10m_read;
  IF v_after_bms <> v_expected_bms OR v_after_cells <> v_expected_cells THEN
    RAISE EXCEPTION
      'Read-view row counts changed during cutover (BMS %/%; cell %/%)',
      v_after_bms, v_expected_bms, v_after_cells, v_expected_cells;
  END IF;

  INSERT INTO private.solis_bms_history_cutovers
    (first_chunk_id, last_chunk_id, bms_row_count, cell_row_count)
  VALUES (v_first_chunk_id + 1, v_last_chunk_id, v_bms_rows, v_cell_rows);
END;
$$;

REVOKE ALL ON PROCEDURE private.compress_solis_bms_history_losslessly()
  FROM PUBLIC, anon, authenticated, service_role;

CREATE OR REPLACE PROCEDURE private.restore_solis_bms_history_raw_copies()
LANGUAGE plpgsql
AS $$
BEGIN
  LOCK TABLE public.solis_bms_telemetry,
             public.solis_bms_cell_temperature_10m
    IN SHARE ROW EXCLUSIVE MODE;

  INSERT INTO public.solis_bms_telemetry
  SELECT (jsonb_populate_record(
            NULL::public.solis_bms_telemetry,
            CASE
              WHEN item.value ? 'id' THEN item.value
              ELSE jsonb_set(
                item.value,
                '{id}',
                to_jsonb(-(c.id * 1000000 + item.ordinality))
              )
            END
          )).*
  FROM private.solis_bms_history_cutovers m
  JOIN public.solis_history_chunks c
    ON c.id BETWEEN m.first_chunk_id AND m.last_chunk_id
  CROSS JOIN LATERAL jsonb_array_elements(c.payload -> 'bms_telemetry')
    WITH ORDINALITY AS item(value, ordinality)
  WHERE c.payload ? 'bms_telemetry'
  ON CONFLICT DO NOTHING;

  INSERT INTO public.solis_bms_cell_temperature_10m
  SELECT (jsonb_populate_record(
            NULL::public.solis_bms_cell_temperature_10m,
            item.value
          )).*
  FROM private.solis_bms_history_cutovers m
  JOIN public.solis_history_chunks c
    ON c.id BETWEEN m.first_chunk_id AND m.last_chunk_id
  CROSS JOIN LATERAL jsonb_array_elements(
    c.payload -> 'bms_cell_temperature_10m'
  ) item
  WHERE c.payload ? 'bms_cell_temperature_10m'
  ON CONFLICT DO NOTHING;
END;
$$;

REVOKE ALL ON PROCEDURE private.restore_solis_bms_history_raw_copies()
  FROM PUBLIC, anon, authenticated, service_role;
