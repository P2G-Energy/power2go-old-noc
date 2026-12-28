import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const lat = Number(searchParams.get("lat"));
  const lon = Number(searchParams.get("lon"));
  if (!Number.isFinite(lat) || !Number.isFinite(lon)) return NextResponse.json({ error: "Valid latitude and longitude are required." }, { status: 400 });
  const url = new URL("https://re.jrc.ec.europa.eu/api/v5_3/PVcalc");
  url.search = new URLSearchParams({ lat: String(lat), lon: String(lon), peakpower: "1", loss: "14", angle: "0", aspect: "0", mountingplace: "free", outputformat: "json" }).toString();
  try {
    const response = await fetch(url, { next: { revalidate: 86400 } });
    if (!response.ok) return NextResponse.json({ error: `PVGIS returned ${response.status}.` }, { status: 502 });
    const data = await response.json();
    const monthly = data?.outputs?.monthly?.fixed ?? data?.outputs?.monthly?.fixed_0;
    const values = Array.isArray(monthly) ? monthly.map((row: { E_m?: number }) => Number(row.E_m) || 0) : [];
    if (values.length !== 12) return NextResponse.json({ error: "PVGIS returned incomplete monthly data." }, { status: 502 });
    return NextResponse.json({ monthly: values, annual: values.reduce((sum: number, value: number) => sum + value, 0), source: "PVGIS 5.3 / European Commission" });
  } catch { return NextResponse.json({ error: "Unable to reach PVGIS right now." }, { status: 502 }); }
}
