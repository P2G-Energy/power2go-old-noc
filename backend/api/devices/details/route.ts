import { bmsReadSource } from "@backend/lib/bmsReadSource";
import { NextRequest, NextResponse } from "next/server";
import { pool } from "@backend/lib/db";

const sources = {
  battery: {
    table: `${bmsReadSource} AS solis_bms_telemetry_read`,
    serial: "battery_sn",
    fields: ["soc_percent", "soh_percent", "battery_voltage", "battery_current",
      "bms_state", "bms_alarm", "loop_cycles",
      "bms_power_kw", "avg_temp_c", "charge_current_limit", "discharge_current_limit",
      "charging_voltage_target", "discharge_cutoff_soc", "charge_reserve_soc",
      "uvp_protection_v", "ovp_protection_v", "fcv_float_v", "acv_absorption_v",
      "rated_kwh", "min_cell_voltage", "max_cell_voltage", "min_temp_c", "max_temp_c",
      "min_cell_location", "max_cell_location", "min_temp_location", "max_temp_location",
      "cell_voltage_delta_mv", "capacity_ah", "module_count", "string_count",
      "discharge_cutoff_voltage"],
    specs: ["battery_type", "inverter_sn"],
  },
  inverter: {
    table: "solis_telemetry_read",
    serial: "inverter_sn",
    fields: ["solar_power_kw", "inverter_pac_output_kw", "inverter_temp_c", "grid_frequency_hz",
      "inverter_dc_bus_voltage", "grid_power_factor", "solar_yield_today_kwh", "solar_yield_total_mwh",
      "battery_soc", "battery_power_kw", "battery_voltage", "battery_charge_today_kwh", "battery_discharge_today_kwh",
      "bypass_load_power_kw", "pv1_voltage", "pv2_voltage", "pv3_voltage", "pv4_voltage",
      "pv1_current", "pv2_current", "pv3_current", "pv4_current", "pv1_power_w", "pv2_power_w", "pv3_power_w", "pv4_power_w",
      "phase_a_voltage", "phase_b_voltage", "phase_c_voltage", "phase_a_current", "phase_b_current", "phase_c_current"],
    specs: ["inverter_model", "inverter_state", "inverter_alarm_state", "datalogger_sn"],
  },
} as const;

export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;
  const station = params.get("stationId") || "";
  const serial = params.get("sn") || "";
  const kind = params.get("kind");
  const date = params.get("date") || "";
  const period = params.get("period") || "day";
  const rangeStart = params.get("rangeStart") || "";
  const rangeEnd = params.get("rangeEnd") || "";
  const isValidDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(Date.parse(value)) && new Date(value).toISOString().slice(0, 10) === value;
  if (!/^\d{1,24}$/.test(station) || !/^[\w-]{1,64}$/.test(serial) ||
      (kind !== "battery" && kind !== "inverter") ||
      !isValidDate(date) ||
      !["day", "month", "year", "lifetime", "custom"].includes(period) ||
      (period === "custom" && (!isValidDate(rangeStart) || !isValidDate(rangeEnd) || rangeStart > rangeEnd))) {
    return NextResponse.json({ success: false, error: "Invalid device or date." }, { status: 400 });
  }

  const { table, serial: serialColumn, fields, specs } = sources[kind];
  const historyFields = fields.filter(field => !["min_cell_location", "max_cell_location", "min_temp_location", "max_temp_location"].includes(field));
  const scope = `station_id = $1 AND ${serialColumn} = $2`;
  const timeGroup = period === "day"
    ? "to_char(date_trunc('hour', local_time) + (extract(minute FROM local_time)::int / 5) * interval '5 minutes', 'HH24:MI')"
    : period === "month" ? "to_char(date_trunc('day', local_time), 'DD')"
      : period === "custom" ? "to_char(date_trunc('day', local_time), 'YYYY-MM-DD')"
        : "to_char(date_trunc('month', local_time), 'YYYY-MM')";
  const rangeStartSql = period === "day" ? "$3::date::timestamp AT TIME ZONE 'Asia/Karachi'"
    : period === "month" ? "date_trunc('month', $3::date)::timestamp AT TIME ZONE 'Asia/Karachi'"
      : period === "year" ? "date_trunc('year', $3::date)::timestamp AT TIME ZONE 'Asia/Karachi'"
        : period === "custom" ? "$4::date::timestamp AT TIME ZONE 'Asia/Karachi'" : null;
  const rangeEndSql = period === "day" ? "($3::date + 1)::timestamp AT TIME ZONE 'Asia/Karachi'"
    : period === "month" ? "(date_trunc('month', $3::date) + interval '1 month')::timestamp AT TIME ZONE 'Asia/Karachi'"
      : period === "year" ? "(date_trunc('year', $3::date) + interval '1 year')::timestamp AT TIME ZONE 'Asia/Karachi'"
        : period === "custom" ? "($5::date + 1)::timestamp AT TIME ZONE 'Asia/Karachi'" : "($3::date + 1)::timestamp AT TIME ZONE 'Asia/Karachi'";
  const historyParams = period === "custom" ? [station, serial, date, rangeStart, rangeEnd] : [station, serial, date];
  const dailyEnergyFields = new Set(kind === "inverter" ? ["solar_yield_today_kwh", "battery_charge_today_kwh", "battery_discharge_today_kwh"] : []);
  const cumulativeFields = new Set(kind === "inverter" ? [...dailyEnergyFields, "solar_yield_total_mwh"] : []);
  const readingsCte = `WITH readings AS (
    SELECT recorded_at AT TIME ZONE 'Asia/Karachi' AS local_time, ${historyFields.join(", ")}
    FROM ${table} WHERE ${scope}
    AND ${rangeStartSql ? `recorded_at >= (${rangeStartSql}) AND ` : ""}recorded_at < (${rangeEndSql})
  )`;
  const historySql = period === "year" || period === "lifetime"
    ? `${readingsCte}, daily AS (
        SELECT date_trunc('day', local_time) AS bucket,
          ${historyFields.map(field => `${cumulativeFields.has(field) ? "MAX" : "AVG"}(${field})::float AS ${field}`).join(", ")}
        FROM readings GROUP BY 1
      )
      SELECT to_char(date_trunc('month', bucket), 'YYYY-MM') AS time,
        ${historyFields.map(field => `${dailyEnergyFields.has(field) ? "SUM" : cumulativeFields.has(field) ? "MAX" : "AVG"}(${field})::float AS ${field}`).join(", ")}
      FROM daily GROUP BY 1 ORDER BY 1`
    : `${readingsCte}
      SELECT ${timeGroup} AS time,
        ${historyFields.map(field => `${cumulativeFields.has(field) ? "MAX" : "AVG"}(${field})::float AS ${field}`).join(", ")}
      FROM readings GROUP BY 1 ORDER BY 1`;
  try {
    const [latest, history] = await Promise.all([
      pool.query(`SELECT recorded_at, ${[...specs, ...fields].join(", ")}
        FROM ${table} WHERE ${scope}
        ORDER BY recorded_at DESC LIMIT 1`, [station, serial]),
      pool.query(historySql, historyParams),
    ]);
    const latestValues = latest.rows[0] ? { ...latest.rows[0] } : null;
    if (kind === "battery" && latestValues?.recorded_at) {
      const cellSummary = await pool.query(`
        SELECT min_cell_voltage, max_cell_voltage, cell_voltage_delta_mv,
               min_cell_location, max_cell_location, min_temp_c, max_temp_c,
               min_temp_location, max_temp_location
        FROM solis_bms_cell_temperature_10m_read
        WHERE station_id = $1 AND battery_sn = $2 AND recorded_at <= $3
        ORDER BY recorded_at DESC LIMIT 1
      `, [station, serial, latestValues.recorded_at]);
      const summary = cellSummary.rows[0];
      if (summary) {
        for (const key of ["min_cell_voltage", "max_cell_voltage", "cell_voltage_delta_mv", "min_cell_location", "max_cell_location", "min_temp_c", "max_temp_c", "min_temp_location", "max_temp_location"]) {
          if (latestValues[key] == null) latestValues[key] = summary[key];
        }
      }
    }
    if (kind === "inverter" && latestValues) {
      const plant = await pool.query(`
        SELECT station_name, datalogger_sn, installed_capacity_kw, grid_power_kw, load_power_kw
        FROM solis_telemetry_latest WHERE station_id = $1 LIMIT 1
      `, [station]);
      Object.assign(latestValues, plant.rows[0] ?? {});
    }
    const byTime = new Map<string, Record<string, unknown>>(history.rows.map(row => [row.time, row]));
    if (kind === "inverter" && period === "day") {
      const archived = await pool.query(`
        SELECT to_char(date_trunc('hour', time_str::time) +
          (extract(minute FROM time_str::time)::int / 5) * interval '5 minutes', 'HH24:MI') AS time,
          avg(pac_kw)::float AS inverter_pac_output_kw,
          avg(inverter_temp_c)::float AS inverter_temp_c,
          avg(battery_power_kw)::float AS battery_power_kw,
          avg(battery_soc)::float AS battery_soc
        FROM solis_inverter_day_curve_read
        WHERE inverter_sn = $1 AND curve_date = $2::date
          AND ($4::boolean OR EXISTS (
            SELECT 1 FROM ${bmsReadSource} AS solis_bms_telemetry_read
            WHERE station_id = $3 AND inverter_sn = $1
          ))
          AND time_str ~ '^([01][0-9]|2[0-3]):[0-5][0-9](:[0-5][0-9])?$'
        GROUP BY 1
      `, [serial, date, station, latest.rows.length > 0]);
      for (const row of archived.rows) {
        const measured = Object.entries(byTime.get(row.time) ?? {}).filter(([, value]) => value != null);
        byTime.set(row.time, { ...row, ...Object.fromEntries(measured) });
      }
    }
    let batteryLevel = null;
    let dataloggerSn = null;
    let batteryEnergyHistory: Record<string, number | string | null>[] = [];
    if (kind === "battery") {
      const [levels, plant, energyHistory] = await Promise.all([pool.query(`
        SELECT
          SUM(battery_charge_kwh) FILTER (WHERE energy_date = $2::date)::float AS "chargeDay",
          SUM(battery_discharge_kwh) FILTER (WHERE energy_date = $2::date)::float AS "dischargeDay",
          SUM(battery_charge_kwh) FILTER (WHERE date_trunc('month', energy_date) = date_trunc('month', $2::date))::float AS "chargeMonth",
          SUM(battery_discharge_kwh) FILTER (WHERE date_trunc('month', energy_date) = date_trunc('month', $2::date))::float AS "dischargeMonth",
          SUM(battery_charge_kwh) FILTER (WHERE date_trunc('year', energy_date) = date_trunc('year', $2::date))::float AS "chargeYear",
          SUM(battery_discharge_kwh) FILTER (WHERE date_trunc('year', energy_date) = date_trunc('year', $2::date))::float AS "dischargeYear"
        FROM solis_daily_energy WHERE station_id = $1
          AND energy_date >= date_trunc('year', $2::date)::date AND energy_date <= $2::date
      `, [station, date]), pool.query(`SELECT datalogger_sn FROM solis_telemetry_latest WHERE station_id = $1 LIMIT 1`, [station]),
        pool.query(`SELECT ${period === "day" ? "'00:00'" : period === "month" ? "to_char(energy_date, 'DD')" : period === "custom" ? "to_char(energy_date, 'YYYY-MM-DD')" : "to_char(date_trunc('month', energy_date), 'YYYY-MM')"} AS time,
            SUM(battery_charge_kwh)::float AS battery_charge_kwh,
            SUM(battery_discharge_kwh)::float AS battery_discharge_kwh
          FROM solis_daily_energy WHERE station_id = $1 AND ${period === "day" ? "energy_date = $2::date" : period === "month" ? "energy_date >= date_trunc('month', $2::date)::date AND energy_date < (date_trunc('month', $2::date) + interval '1 month')::date" : period === "year" ? "energy_date >= date_trunc('year', $2::date)::date AND energy_date < (date_trunc('year', $2::date) + interval '1 year')::date" : period === "lifetime" ? "energy_date <= $2::date" : "energy_date BETWEEN $3::date AND $4::date"}
          GROUP BY 1 ORDER BY 1`, period === "custom" ? [station, date, rangeStart, rangeEnd] : [station, date])]);
      batteryLevel = levels.rows[0] ?? null;
      dataloggerSn = plant.rows[0]?.datalogger_sn ?? null;
      batteryEnergyHistory = energyHistory.rows;
    }
    for (const energy of batteryEnergyHistory) {
      const key = String(energy.time);
      byTime.set(key, { ...(byTime.get(key) ?? { time: key }), ...energy });
    }
    return NextResponse.json(
      { success: true, latest: latestValues, history: [...byTime.values()].sort((a, b) => String(a.time).localeCompare(String(b.time))), batteryLevel, dataloggerSn },
      { headers: { "Cache-Control": "private, max-age=30, stale-while-revalidate=120" } }
    );
  } catch (error) {
    console.error("Could not load device details:", error);
    return NextResponse.json({ success: false, error: "Could not load device readings." }, { status: 500 });
  }
}
