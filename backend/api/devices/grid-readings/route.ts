import { NextResponse } from "next/server";
import { pool } from "@backend/lib/db";

/** Plant level grid readings; the database does not store separate meter device records. */
export async function GET() {
  try {
    const result = await pool.query(`
      WITH daily AS (
        SELECT DISTINCT ON (station_id) station_id, energy_date,
               grid_purchased_kwh, grid_sold_kwh
        FROM solis_daily_energy
        ORDER BY station_id, energy_date DESC
      )
      SELECT l.station_id AS "stationId", l.station_name AS "plantName",
             l.grid_power_kw::float AS "gridPowerKw", l.updated_at AS "recordedAt",
             d.grid_purchased_kwh::float AS "dailyImportKwh",
             d.grid_sold_kwh::float AS "dailyExportKwh", d.energy_date AS "energyDate"
      FROM solis_telemetry_latest l
      LEFT JOIN daily d ON d.station_id = l.station_id
      WHERE l.station_id IS NOT NULL
      ORDER BY l.station_name NULLS LAST, l.station_id
    `);
    return NextResponse.json({ success: true, readings: result.rows }, {
      headers: { "Cache-Control": "private, max-age=30, stale-while-revalidate=60" },
    });
  } catch (error) {
    console.error("GET /api/devices/grid-readings failed", error);
    return NextResponse.json({ success: false, error: "Grid readings could not be loaded." }, { status: 500 });
  }
}
