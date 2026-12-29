import { NextResponse } from "next/server";
import { Pool } from "pg";

const pool = new Pool({
  connectionString: process.env.DATABASE_URL || process.env.SUPABASE_DB_URL,
  ssl: { rejectUnauthorized: false },
  max: 2,
});

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);

  if (searchParams.get("list") === "1") {
    try {
      const { rows } = await pool.query(
        "SELECT city, lat, lon, annual_yield, source, updated_at FROM public.solar_city_yields ORDER BY city ASC"
      );
      return NextResponse.json({ cities: rows }, { headers: { "Cache-Control": "public, s-maxage=300, stale-while-revalidate=600" } });
    } catch {
      return NextResponse.json({ error: "Failed to load cities from database." }, { status: 500 });
    }
  }

  const city = searchParams.get("city") || "";
  const lat = Number(searchParams.get("lat"));
  const lon = Number(searchParams.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
    return NextResponse.json({ error: "Valid latitude and longitude are required." }, { status: 400 });
  }

  const url = new URL("https://re.jrc.ec.europa.eu/api/v5_3/PVcalc");
  url.search = new URLSearchParams({
    lat: String(lat),
    lon: String(lon),
    peakpower: "1",
    loss: "14",
    angle: "0",
    aspect: "0",
    mountingplace: "free",
    outputformat: "json",
  }).toString();

  try {
    const response = await fetch(url, { next: { revalidate: 86400 } });
    const contentType = response.headers.get("content-type") || "";
    if (response.ok && contentType.includes("application/json")) {
      const data = await response.json();
      const monthly = data?.outputs?.monthly?.fixed ?? data?.outputs?.monthly?.fixed_0;
      const values = Array.isArray(monthly) ? monthly.map((row: { E_m?: number }) => Number(row.E_m) || 0) : [];
      if (values.length === 12) {
        const annual = Math.round(values.reduce((sum: number, value: number) => sum + value, 0));
        if (city) {
          await pool.query(
            `UPDATE public.solar_city_yields
             SET annual_yield = $1, source = 'PVGIS 5.3 / European Commission', updated_at = NOW()
             WHERE city = $2`,
            [annual, city]
          ).catch(() => {});
        }
        return NextResponse.json({ monthly: values, annual, source: "PVGIS 5.3 / European Commission" });
      }
    }
  } catch {
    // Fall through to database cache
  }

  try {
    const { rows } = city
      ? await pool.query("SELECT annual_yield, source FROM public.solar_city_yields WHERE city = $1 LIMIT 1", [city])
      : await pool.query(
          "SELECT annual_yield, source FROM public.solar_city_yields ORDER BY POWER(lat - $1, 2) + POWER(lon - $2, 2) ASC LIMIT 1",
          [lat, lon]
        );
    if (rows[0]) {
      return NextResponse.json({
        annual: Number(rows[0].annual_yield),
        source: `${rows[0].source} (DB)`,
      });
    }
  } catch {
    // Ignore DB error
  }

  return NextResponse.json({ error: "Unable to reach PVGIS right now." }, { status: 502 });
}
