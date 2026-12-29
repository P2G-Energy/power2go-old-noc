"use client";

import { useEffect, useMemo, useState } from "react";
import SolisSidebar from "@/components/SolisSidebar";
import SolisTopNav from "@/components/SolisTopNav";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

const cities: Record<string, { lat: number; lon: number; fallback: number }> = {
  Lahore: { lat: 31.5204, lon: 74.3587, fallback: 1527 }, Karachi: { lat: 24.8607, lon: 67.0011, fallback: 1633 }, Islamabad: { lat: 33.6844, lon: 73.0479, fallback: 1450 }, Rawalpindi: { lat: 33.5651, lon: 73.0169, fallback: 1450 },
  Faisalabad: { lat: 31.4504, lon: 73.135, fallback: 1500 }, Multan: { lat: 30.1575, lon: 71.5249, fallback: 1640 }, Peshawar: { lat: 34.0151, lon: 71.5249, fallback: 1575 }, Quetta: { lat: 30.1798, lon: 66.975, fallback: 1690 },
  Hyderabad: { lat: 25.396, lon: 68.3578, fallback: 1650 }, Sialkot: { lat: 32.4945, lon: 74.5229, fallback: 1450 }, Abbottabad: { lat: 34.1688, lon: 73.2215, fallback: 1400 }, Bahawalpur: { lat: 29.3956, lon: 71.6836, fallback: 1640 }, Gilgit: { lat: 35.9208, lon: 74.308, fallback: 1480 }, Gwadar: { lat: 25.1264, lon: 62.3225, fallback: 1750 }, Sukkur: { lat: 27.7052, lon: 68.8574, fallback: 1700 }, Skardu: { lat: 35.335, lon: 75.551, fallback: 1450 },
  Chitral: { lat: 35.8518, lon: 71.7864, fallback: 1450 }, DeraGhaziKhan: { lat: 30.0561, lon: 70.6348, fallback: 1630 }, DeraIsmailKhan: { lat: 31.8315, lon: 70.9012, fallback: 1600 }, Gujranwala: { lat: 32.1877, lon: 74.1945, fallback: 1490 }, Gujrat: { lat: 32.5742, lon: 74.0754, fallback: 1480 }, Jhang: { lat: 31.2781, lon: 72.3118, fallback: 1540 }, Jhelum: { lat: 32.9425, lon: 73.7257, fallback: 1490 }, Kasur: { lat: 31.1156, lon: 74.4467, fallback: 1510 }, Kohat: { lat: 33.5819, lon: 71.4493, fallback: 1570 }, Larkana: { lat: 27.559, lon: 68.212, fallback: 1690 }, Mardan: { lat: 34.1989, lon: 72.0231, fallback: 1530 }, Mianwali: { lat: 32.5839, lon: 71.537, fallback: 1600 }, Mingora: { lat: 34.7717, lon: 72.36, fallback: 1490 }, MirpurKhas: { lat: 25.5269, lon: 69.0111, fallback: 1680 }, Muzaffarabad: { lat: 34.37, lon: 73.4711, fallback: 1430 }, Nawabshah: { lat: 26.2442, lon: 68.4100, fallback: 1690 }, Okara: { lat: 30.8138, lon: 73.4534, fallback: 1560 }, RahimYarKhan: { lat: 28.42, lon: 70.2952, fallback: 1670 }, Sahiwal: { lat: 30.6682, lon: 73.1114, fallback: 1550 }, Sargodha: { lat: 32.0836, lon: 72.6711, fallback: 1530 }, Sheikhupura: { lat: 31.7131, lon: 73.9783, fallback: 1510 }, Turbat: { lat: 26.0023, lon: 63.0544, fallback: 1760 },
};

const money = (value: number) => `Rs ${(value / 100000).toFixed(2)} lakh`;
const number = (value: number) => Math.round(value).toLocaleString("en-PK");
const monthNames = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const seasonality = [0.96, 0.97, 1.11, 1.08, 1.04, 0.92, 0.81, 0.85, 0.93, 1.08, 1.01, 1.02];

type CalcResult = {
  kwp: number;
  panels: number;
  annualGeneration: number;
  used: number;
  exported: number;
  cost: number;
  saving: number;
  payback: number;
};

function downloadEstimatePdf(result: CalcResult, city: string, systemType: string, customerName?: string) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const orange = [244, 123, 22] as [number, number, number];
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(20); pdf.setTextColor(23, 32, 55);
  pdf.text(customerName ? `P2G Solar Estimate — ${customerName}` : "P2G Solar Estimate", 18, 20);
  pdf.setFontSize(10); pdf.setTextColor(...orange); pdf.text(`${city} | ${systemType} | Tentative estimate`, 18, 28);
  pdf.setTextColor(70, 80, 95); pdf.text("Planning estimate - final design must be checked by a licensed engineer.", 18, 35);
  autoTable(pdf, { startY: 43, head: [["Metric", "Estimate"]], body: [["System size", `${result.kwp.toFixed(2)} kWp`], ["Panels", `${result.panels} x 645 W`], ["Yearly generation", `${number(result.annualGeneration)} kWh`], ["Used / exported", `${number(result.used)} / ${number(result.exported)} kWh`], ["Typical cost", `Rs ${number(result.cost)}`], ["First-year saving", `Rs ${number(result.saving)}`], ["Simple payback", `${result.payback.toFixed(1)} years`]], theme: "grid", headStyles: { fillColor: orange } });
  pdf.addPage(); pdf.setFontSize(16); pdf.setTextColor(23, 32, 55); pdf.text("Monthly energy and cost breakdown", 18, 20);
  const monthly = monthNames.map((month, index) => { const generated = result.annualGeneration * seasonality[index] / seasonality.reduce((a, b) => a + b, 0); return [month, number(generated), number(generated * 0.5), number(generated * 0.5), `Rs ${number(generated * 0.5 * 41.62 + generated * 0.5 * 8.13)}`]; });
  autoTable(pdf, { startY: 28, head: [["Month", "Generated", "Used", "Exported", "Saving"]], body: monthly, theme: "striped", headStyles: { fillColor: orange } });
  const y = (pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 120;
  autoTable(pdf, { startY: y + 12, head: [["Cost item", "Typical amount"]], body: [["Solar panels", `Rs ${number(result.kwp * 41200)}`], ["Elevated structure", `Rs ${number(result.kwp * 22000)}`], ["Inverter", `Rs ${number(result.kwp * (systemType === "hybrid" ? 33300 : 20000))}`], ["Cables, protection and installation", `Rs ${number(result.kwp * 21900)}`], ["Earthing and transport", "Rs 50,000"], ["Total", `Rs ${number(result.cost)}`]], theme: "grid", headStyles: { fillColor: orange } });
  pdf.save(`P2G-solar-estimate-${city.replace(/\s+/g, "-")}.pdf`);
}

function EnergyChart({ result, selfUse }: { result: CalcResult; selfUse: number }) {
  const ratio = selfUse / 100;
  const totalSeason = seasonality.reduce((a, b) => a + b, 0);
  const data = monthNames.map((month, index) => {
    const generated = (result.annualGeneration * seasonality[index]) / totalSeason;
    return { month, used: Math.round(generated * ratio), exported: Math.round(generated * (1 - ratio)) };
  });
  return (
    <div className="h-64 w-full rounded bg-white p-2">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 12, right: 12, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 3" vertical={false} />
          <XAxis dataKey="month" tick={{ fontSize: 11 }} />
          <YAxis tick={{ fontSize: 11 }} />
          <Tooltip />
          <Legend />
          <Bar dataKey="used" name="Used in the home" stackId="energy" fill="#172037" />
          <Bar dataKey="exported" name="Exported to the grid" stackId="energy" fill="#f47b16" />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export default function CalculatorPage() {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(true);
  const [segment, setSegment] = useState<"home" | "commercial" | "utility">("home");
  const [city, setCity] = useState("Lahore");
  const [sizingMode, setSizingMode] = useState<"units" | "kw">("units");
  const [knownKw, setKnownKw] = useState(5.16);
  const [customLocation, setCustomLocation] = useState(false);
  const [latitude, setLatitude] = useState(31.5204);
  const [longitude, setLongitude] = useState(74.3587);
  const [monthlyUnits, setMonthlyUnits] = useState(600);
  const [systemType, setSystemType] = useState<"on-grid" | "hybrid">("on-grid");
  const [selfUse, setSelfUse] = useState(50);
  const [rate, setRate] = useState(41.62);
  const [buyback, setBuyback] = useState(8.13);
  const [battery, setBattery] = useState(5);
  const [coverage, setCoverage] = useState(100);
  const [losses, setLosses] = useState(14);
  const [layout, setLayout] = useState("south-optimal");
  const [pvYield, setPvYield] = useState(cities.Lahore.fallback);
  const [pvLoading, setPvLoading] = useState(false);
  const [pvSource, setPvSource] = useState("Estimated city yield");
  const [customerName, setCustomerName] = useState("");

  useEffect(() => {
    const location = customLocation ? { lat: latitude, lon: longitude, fallback: 1500 } : cities[city];
    let cancelled = false;
    setPvLoading(true);
    fetch(`/api/solar/pvgis?lat=${location.lat}&lon=${location.lon}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("PVGIS unavailable"))))
      .then((data) => {
        if (!cancelled && Number(data.annual) > 0) {
          setPvYield(Number(data.annual));
          setPvSource(data.source);
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPvYield(location.fallback);
          setPvSource("Estimated city yield (PVGIS unavailable)");
        }
      })
      .finally(() => {
        if (!cancelled) setPvLoading(false);
      });
    return () => { cancelled = true; };
  }, [city, customLocation, latitude, longitude]);

  const result = useMemo<CalcResult>(() => {
    const annualDemand = Math.max(0, monthlyUnits) * 12;
    const yieldPerKwp = pvYield * ((100 - losses) / 86) * (layout === "south-10" ? 0.93 : layout === "east-west" ? 0.95 : 1);
    const kwp = sizingMode === "kw"
      ? Math.max(0.645, Math.ceil(knownKw / 0.645) * 0.645)
      : Math.max(0.645, Math.ceil(((annualDemand * coverage / 100) / yieldPerKwp) / 0.645) * 0.645);
    const panels = Math.ceil(kwp / 0.645);
    const annualGeneration = kwp * yieldPerKwp;
    const used = annualGeneration * (selfUse / 100);
    const exported = annualGeneration - used;
    const panelCost = kwp * 41200;
    const structure = kwp * 22000;
    const inverter = kwp * (systemType === "hybrid" ? 33300 : 20000);
    const balance = kwp * 14000 + 50000;
    const batteryCost = systemType === "hybrid" ? battery * 50000 : 0;
    const cost = panelCost + structure + inverter + balance + batteryCost;
    const saving = used * rate + exported * buyback;
    return { kwp, panels, annualGeneration, used, exported, cost, saving, payback: saving > 0 ? cost / saving : 0 };
  }, [monthlyUnits, systemType, selfUse, rate, buyback, battery, pvYield, sizingMode, knownKw, coverage, losses, layout]);

  const totalSeason = seasonality.reduce((a, b) => a + b, 0);
  const ratio = selfUse / 100;
  const monthly = seasonality.map((factor, index) => {
    const generated = (result.annualGeneration * factor) / totalSeason;
    const used = generated * ratio;
    const exported = generated - used;
    return { month: monthNames[index], generated, used, exported, saving: used * rate + exported * buyback };
  });

  const panelCost = result.kwp * 41200;
  const structure = result.kwp * 22000;
  const inverter = result.kwp * (systemType === "hybrid" ? 33300 : 20000);
  const installBalance = result.kwp * 14000;
  const batteryCost = systemType === "hybrid" ? battery * 50000 : 0;
  const onGridTotal = panelCost + structure + result.kwp * 20000 + installBalance + 50000;
  const hybridTotal = panelCost + structure + result.kwp * 33300 + installBalance + 50000 + battery * 50000;
  const costs = [
    [`Solar panels (${result.panels} x 645 W)`, panelCost * 0.92, panelCost, panelCost * 1.21, "#172037"],
    ["Elevated structure", structure, structure, structure, "#334155"],
    [`${systemType === "hybrid" ? "Hybrid" : "On-grid"} inverter`, inverter * 0.7, inverter, inverter * 1.3, "#f47b16"],
    ...(systemType === "hybrid" ? [[`Lithium battery (${battery} kWh)`, batteryCost * 0.9, batteryCost, batteryCost * 1.1, "#0ea5e9"] as const] : []),
    ["Cables, switchgear, installation", installBalance, installBalance, installBalance, "#fb923c"],
    ["Earthing and transport", 50000, 50000, 50000, "#94a3b8"],
  ] as const;

  const cash = Array.from({ length: 26 }, (_, year) => {
    const saving = year === 0 ? 0 : result.saving * Math.pow(0.996, year - 1);
    const replacement = year === 12 ? result.kwp * 14000 : 0;
    const net = year === 0 ? -result.cost : saving - replacement;
    return { year, saving, replacement, net, cumulative: 0 };
  });
  let running = 0;
  cash.forEach((row) => {
    running += row.net;
    row.cumulative = running;
  });
  const maxCum = Math.max(result.cost, ...cash.map((c) => Math.abs(c.cumulative)));
  const waText = encodeURIComponent(`Hello Power2Go, I used the solar calculator: ${city}, ${result.kwp.toFixed(2)} kWp ${systemType}, about ${Math.round(result.annualGeneration)} units/year, tentative ${money(result.cost)}. Please advise.`);

  const boqRows = [
    ["1", "PV modules", `Tier-1 bifacial, 645 W (e.g. LONGi / Jinko / Canadian)`, `${result.panels} Nos`, panelCost],
    ["2", "Mounting structure", "Elevated galvanised steel structure (10–12 ft)", `${result.kwp.toFixed(2)} kWp`, structure],
    ["3", "Inverter", `${systemType === "hybrid" ? "Hybrid" : "On-grid"} ${Math.ceil(result.kwp)} kW inverter`, "1 Nos", inverter],
    ...(systemType === "hybrid" ? [["3b", "Lithium battery", `LiFePO4 ${battery} kWh battery bank`, "1 Nos", batteryCost]] : []),
    ["4", "DC cable", "4 mm² / 6 mm² XLPO twin-core solar DC cable", "1 lot", installBalance * 0.22],
    ["5", "AC cable", "4-core armoured / PVC copper AC cable", "1 lot", installBalance * 0.18],
    ["6", "DC protection", "600 V DC isolator + Type 2 DC SPD + fuses", "1 lot", installBalance * 0.14],
    ["7", "AC protection", "AC breaker, Type 2 AC SPD & distribution box", "1 lot", installBalance * 0.14],
    ["8", "Conduits & accessories", "HDPE / uPVC conduits, MC4 connectors, lugs", "1 lot", installBalance * 0.12],
    ["9", "Earthing", "Copper-clad earth rods, chemical pit & GI strip", "1 job", 30000],
    ["10", "Transport & handling", "Delivery, crane/labour unloading at site", "1 job", 20000],
    ["11", "Installation & commissioning", "Design, mechanical/electrical labour & testing", "1 job", installBalance * 0.20],
    ["12", "Net metering", "Bidirectional DISCO meter & green-meter file", "1 job", 0],
  ];

  return (
    <div className="min-h-screen bg-[#f7f9fa] text-slate-900 md:flex">
      <SolisSidebar
        activeView="calculator"
        onSelectView={(view) => { window.location.href = `/?view=${encodeURIComponent(view)}`; }}
        isMobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        isCollapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
      />
      <div className="min-w-0 flex-1">
        <div className="border-b border-gray-100 bg-white/80 backdrop-blur-md">
          <SolisTopNav onOpenMobileMenu={() => setMobileMenuOpen(true)} canGoBack onGoBack={() => { window.location.href = "/"; }} />
        </div>

        <main className="min-h-screen bg-[#fbfaf7] px-4 py-8 sm:px-8">
          <div className="mx-auto max-w-[1280px]">
            {/* Header */}
            <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
              <div>
                <div className="mb-3 flex flex-wrap gap-2 text-xs">
                  {([["home", "Home / Residential"], ["commercial", "C&I (commercial & industrial)"], ["utility", "Utility-scale"]] as const).map(([v, label]) => (
                    <button key={v} type="button" onClick={() => setSegment(v)} className={`rounded-full px-4 py-2 font-semibold ${segment === v ? "bg-[#172037] text-white" : "border border-slate-200 bg-white"}`}>{label}</button>
                  ))}
                </div>
                <p className="text-[11px] font-semibold text-[#f47b16]">Power2Go Solar Calculator · {segment === "home" ? "Home / Residential" : segment === "commercial" ? "Commercial & Industrial" : "Utility-scale"}</p>
                <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight">Solar Calculator: {segment === "home" ? "Home" : segment === "commercial" ? "C&I" : "Utility"}</h1>
                <p className="mt-2 max-w-2xl text-sm text-slate-600">Estimate system size, yearly units, tentative cost, savings and payback using location-based solar production data.</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => downloadEstimatePdf(result, city, systemType, customerName)} className="rounded-lg bg-[#f47b16] px-4 py-2 text-sm font-bold text-white">Download estimate</button>
                <a href="/" className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-semibold text-slate-700">Back to NOC</a>
              </div>
            </div>

            {/* Two-column calculator */}
            <section className="grid gap-7 lg:grid-cols-[260px_1fr]">
              {/* Left Rail: Numbered Cards */}
              <div className="space-y-4">
                <div className="rounded-xl border border-[#e7e2d9] bg-white p-4">
                  <h2 className="mb-3 text-sm font-bold text-[#172037]">1. Location</h2>
                  <label className="block text-xs font-medium text-slate-600">
                    City
                    <select disabled={customLocation} value={city} onChange={(e) => setCity(e.target.value)} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm">
                      {Object.keys(cities).map((c) => <option key={c}>{c}</option>)}
                    </select>
                  </label>
                  <p className="mt-1.5 text-[11px] text-slate-400">{pvLoading ? "Loading PVGIS data…" : pvSource}</p>
                  <label className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                    <input type="checkbox" checked={customLocation} onChange={(e) => setCustomLocation(e.target.checked)} />Use custom coordinates
                  </label>
                  {customLocation && (
                    <div className="mt-2 space-y-2">
                      <button type="button" onClick={() => navigator.geolocation?.getCurrentPosition((pos) => { setLatitude(pos.coords.latitude); setLongitude(pos.coords.longitude); })} className="rounded border border-slate-300 px-2.5 py-1 text-xs font-semibold">Use my location</button>
                      <div className="grid grid-cols-2 gap-2">
                        <label className="text-[11px]">Lat<input type="number" step="0.0001" value={latitude} onChange={(e) => setLatitude(Number(e.target.value))} className="mt-0.5 w-full rounded border px-2 py-1 text-xs" /></label>
                        <label className="text-[11px]">Lon<input type="number" step="0.0001" value={longitude} onChange={(e) => setLongitude(Number(e.target.value))} className="mt-0.5 w-full rounded border px-2 py-1 text-xs" /></label>
                      </div>
                    </div>
                  )}
                </div>

                <div className="rounded-xl border border-[#e7e2d9] bg-white p-4">
                  <h2 className="mb-3 text-sm font-bold text-[#172037]">2. Your electricity</h2>
                  <div className="mb-3 grid grid-cols-2 gap-1.5">
                    <button type="button" onClick={() => setSizingMode("units")} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold ${sizingMode === "units" ? "border-[#172037] bg-[#172037] text-white" : "border-slate-200"}`}>Monthly units</button>
                    <button type="button" onClick={() => setSizingMode("kw")} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold ${sizingMode === "kw" ? "border-[#172037] bg-[#172037] text-white" : "border-slate-200"}`}>Known size</button>
                  </div>
                  {sizingMode === "kw" ? (
                    <label className="block text-xs font-medium text-slate-600">System size (kWp)<input type="number" min="0.645" step="0.645" value={knownKw} onChange={(e) => setKnownKw(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
                  ) : (
                    <label className="block text-xs font-medium text-slate-600">Average monthly units (kWh)<input type="number" min="0" value={monthlyUnits} onChange={(e) => setMonthlyUnits(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
                  )}
                </div>

                <div className="rounded-xl border border-[#e7e2d9] bg-white p-4">
                  <h2 className="mb-3 text-sm font-bold text-[#172037]">3. System</h2>
                  <div className="grid grid-cols-2 gap-1.5">
                    {([["on-grid", "On-grid"], ["hybrid", "Hybrid + battery"]] as const).map(([v, label]) => (
                      <button key={v} type="button" onClick={() => { setSystemType(v); setSelfUse(v === "hybrid" ? 80 : 50); }} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold ${systemType === v ? "border-[#172037] bg-[#172037] text-white" : "border-slate-200 text-slate-600"}`}>{label}</button>
                    ))}
                  </div>
                  {systemType === "hybrid" && (
                    <label className="mt-3 block text-xs font-medium text-slate-600">Battery capacity (kWh)<input type="number" min="1" value={battery} onChange={(e) => setBattery(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
                  )}
                  <details className="mt-4 border-t border-slate-100 pt-3">
                    <summary className="cursor-pointer text-xs font-semibold text-slate-700">Advanced settings</summary>
                    <div className="mt-3 space-y-2.5 text-xs">
                      <label className="block">Coverage: {coverage}%<input type="range" min="25" max="150" value={coverage} onChange={(e) => setCoverage(Number(e.target.value))} className="w-full" /></label>
                      <label className="block">Self-use: {selfUse}%<input type="range" min="0" max="100" value={selfUse} onChange={(e) => setSelfUse(Number(e.target.value))} className="w-full" /></label>
                      <label className="block">System losses (%)<input type="number" min="0" max="40" value={losses} onChange={(e) => setLosses(Number(e.target.value))} className="mt-1 w-full rounded border px-2 py-1.5" /></label>
                      <label className="block">Panel layout<select value={layout} onChange={(e) => setLayout(e.target.value)} className="mt-1 w-full rounded border px-2 py-1.5"><option value="south-optimal">South, best tilt</option><option value="south-10">South, 10° tilt</option><option value="east-west">East-west, 15°</option></select></label>
                      <label className="block">Electricity rate (Rs/kWh)<input type="number" value={rate} onChange={(e) => setRate(Number(e.target.value))} className="mt-1 w-full rounded border px-2 py-1.5" /></label>
                      <label className="block">Export rate (Rs/kWh)<input type="number" value={buyback} onChange={(e) => setBuyback(Number(e.target.value))} className="mt-1 w-full rounded border px-2 py-1.5" /></label>
                    </div>
                  </details>
                </div>
              </div>

              {/* Right Column: Results */}
              <div className="space-y-5">
                {/* 4 KPI Cards */}
                <div className="grid grid-cols-2 border-t border-[#172037] bg-white px-4">
                  {[
                    [`${result.kwp.toFixed(2)} kWp`, "System size", `${result.panels} panels, ${Math.ceil(result.kwp)} kW inverter`],
                    [number(result.annualGeneration), "Units per year", `about ${number(result.annualGeneration / 12)} a month, ${Math.round(pvYield)} per kWp`],
                    [money(result.cost), "Tentative cost", `range ${money(result.cost * 0.92)} to ${money(result.cost * 1.13)}`],
                    [`${result.payback.toFixed(1)} yrs`, "Simple payback", `range ${(result.payback * 0.92).toFixed(1)} to ${(result.payback * 1.13).toFixed(1)} years`],
                  ].map(([v, l, sub]) => (
                    <div key={l} className="border-b border-[#e9e5dc] py-3 pr-3">
                      <p className="font-serif text-2xl font-bold text-[#f47b16]">{v}</p>
                      <p className="text-sm font-bold">{l}</p>
                      <p className="text-[11px] text-slate-500">{sub}</p>
                    </div>
                  ))}
                </div>

                {/* Monthly Energy: Stacked Chart + Table */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 font-serif text-lg font-bold">Monthly energy (kWh = units)</h2>
                  <EnergyChart result={result} selfUse={selfUse} />
                  <div className="mt-4 overflow-x-auto">
                    <table className="w-full min-w-[540px] text-sm">
                      <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Month</th><th>Generated</th><th>Used in home</th><th>Exported</th><th>Saving (Rs)</th></tr></thead>
                      <tbody>
                        {monthly.map((row) => (
                          <tr key={row.month} className="border-b border-slate-100"><td className="py-1.5">{row.month}</td><td>{number(row.generated)}</td><td>{number(row.used)}</td><td>{number(row.exported)}</td><td>{number(row.saving)}</td></tr>
                        ))}
                        <tr className="font-bold"><td className="py-2">Year</td><td>{number(result.annualGeneration)}</td><td>{number(result.used)}</td><td>{number(result.exported)}</td><td>{number(result.saving)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-xs text-slate-500">{city} production estimate. Panels are assumed south-facing with {losses}% system losses; used/exported split assumes {selfUse}% self-use.</p>
                </section>

                {/* Cost Breakdown */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 font-serif text-lg font-bold">Cost breakdown (Rs)</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[580px] text-sm">
                      <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Item</th><th>Low</th><th>Typical</th><th>High</th></tr></thead>
                      <tbody>
                        {costs.map((row) => (
                          <tr key={row[0]} className="border-b border-slate-100"><td className="py-2">{row[0]}</td><td>{number(row[1])}</td><td>{number(row[2])}</td><td>{number(row[3])}</td></tr>
                        ))}
                        <tr className="font-bold"><td className="py-2">Total</td><td>{number(result.cost * 0.92)}</td><td>{number(result.cost)}</td><td>{number(result.cost * 1.13)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Yearly Saving & Monthly Bill Comparison */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 font-serif text-lg font-bold">Yearly saving (first year)</h2>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between"><span>Units used directly ({number(result.used)} x Rs {rate})</span><b>Rs {number(result.used * rate)}</b></div>
                    <div className="flex justify-between"><span>Units exported ({number(result.exported)} x Rs {buyback})</span><b>Rs {number(result.exported * buyback)}</b></div>
                    <div className="flex justify-between border-t pt-2 font-bold"><span>Total first-year saving</span><b className="text-emerald-600">Rs {number(result.saving)}</b></div>
                  </div>
                  <h3 className="mt-5 mb-3 text-sm font-bold text-slate-700">Your monthly electricity cost, energy charge only (Rs)</h3>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-3"><span className="w-40 text-right">Without solar</span><div className="h-3.5 flex-1 rounded bg-[#172037]" style={{ maxWidth: "75%" }} /><b>Rs {number(result.saving / 12 + 8643)}</b></div>
                    <div className="flex items-center gap-3"><span className="w-40 text-right">With solar (first-year avg)</span><div className="h-3.5 flex-1 rounded bg-[#f47b16]" style={{ maxWidth: "28%" }} /><b>Rs {number(Math.max(0, 24972 - result.saving / 12))}</b></div>
                    <div className="flex items-center gap-3"><span className="w-40 text-right">Monthly saving</span><div className="h-3.5 flex-1 rounded bg-emerald-600" style={{ maxWidth: "48%" }} /><b>Rs {number(result.saving / 12)}</b></div>
                  </div>
                </section>

                {/* Where the money goes */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 font-serif text-lg font-bold">Where the money goes</h2>
                  <div className="flex h-6 w-full overflow-hidden rounded-full bg-slate-100">
                    {costs.map((row) => (
                      <div key={row[0]} style={{ width: `${(row[2] / result.cost) * 100}%`, backgroundColor: row[4] }} title={`${row[0]}: ${Math.round((row[2] / result.cost) * 100)}%`} />
                    ))}
                  </div>
                  <div className="mt-3 flex flex-wrap gap-4 text-xs text-slate-600">
                    {costs.map((row) => (
                      <span key={row[0]} className="flex items-center gap-1.5"><span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: row[4] }} />{row[0]} <b>{Math.round((row[2] / result.cost) * 100)}%</b></span>
                    ))}
                  </div>
                </section>

                {/* 25-year Cash Flow: Chart above Table */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 font-serif text-lg font-bold">25-year cash flow (Rs, typical cost)</h2>
                  <div className="flex h-48 items-end gap-1 border-b border-slate-300 px-2 pb-1">
                    {cash.map((row) => (
                      <div key={row.year} className={`flex-1 rounded-t ${row.cumulative < 0 ? "bg-[#172037]" : "bg-[#f47b16]"}`} style={{ height: `${Math.max(4, Math.min(100, (Math.abs(row.cumulative) / maxCum) * 100))}%` }} title={`Year ${row.year}: Rs ${number(row.cumulative)}`} />
                    ))}
                  </div>
                  <div className="mt-1 mb-4 flex justify-between text-[11px] text-slate-500"><span>0</span><span>5</span><span>10</span><span>15</span><span>20</span><span>25</span></div>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[580px] text-sm">
                      <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Year</th><th>Saving</th><th>Replacement</th><th>Net cash</th><th>Cumulative</th></tr></thead>
                      <tbody>
                        {cash.filter((r) => [0, 1, 5, 10, 12, 15, 20, 25].includes(r.year)).map((r) => (
                          <tr key={r.year} className="border-b border-slate-100"><td className="py-1.5">{r.year}</td><td>{r.saving ? number(r.saving) : "-"}</td><td>{r.replacement ? number(r.replacement) : "-"}</td><td>{number(r.net)}</td><td>{number(r.cumulative)}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  <p className="mt-3 text-xs text-slate-500">Typical cost in year 0, output degradation of 0.4% annually after year 1, and one inverter replacement in year 12.</p>
                </section>

                {/* System Design: Single-Line Diagram */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 font-serif text-lg font-bold">System design: single-line diagram</h2>
                  <div className="flex flex-wrap items-center justify-center gap-3 rounded-lg bg-slate-50 p-5 text-center text-xs">
                    <span className="border-2 border-slate-400 bg-white px-4 py-3">PV array<br />{result.kwp.toFixed(2)} kWp</span><b>→</b>
                    <span className="border border-slate-400 bg-white px-4 py-3">DC isolator<br />600 V DC</span><b>→</b>
                    <span className="border-2 border-orange-400 bg-white px-4 py-3">{Math.ceil(result.kwp)} kW<br />inverter</span><b>→</b>
                    <span className="border border-slate-400 bg-white px-4 py-3">AC breaker<br />distribution board</span><b>→</b>
                    <span className="border border-slate-400 bg-white px-4 py-3">Bidirectional<br />DISCO meter</span>
                  </div>
                </section>

                {/* String Design & Protection */}
                <div className="grid gap-5 lg:grid-cols-2">
                  <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="mb-3 font-serif text-lg font-bold">String design</h2>
                    <table className="w-full text-sm">
                      <tbody>
                        {[
                          ["Panel", "LONGi LR7-72HVH-645M (645 W)"],
                          ["String", `1 string of ${result.panels} panels`],
                          ["String voltage (max working)", "410 V (nominal MPPT)"],
                          ["String voltage (max open-circuit)", "456 V (cold Voc)"],
                          ["String current", "15.7 A (Imp)"],
                          ["Inverter", `${Math.ceil(result.kwp)} kW ${systemType}`],
                        ].map(([k, v]) => (
                          <tr key={k} className="border-b border-slate-100"><td className="py-2 text-slate-500">{k}</td><td className="py-2 font-medium text-right">{v}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                  <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="mb-3 font-serif text-lg font-bold">Protection and earthing</h2>
                    <table className="w-full text-sm">
                      <tbody>
                        {[
                          ["DC isolation (at MPPTs)", "600 V DC isolator"],
                          ["DC surge protection", "Type 2 DC SPD, 600 V"],
                          ["AC breaker", "Sized to inverter max AC current"],
                          ["AC surge protection", "Type 2 AC SPD"],
                          ["Earthing", "Dedicated DC & AC earth pits"],
                          ["Metering", "Bidirectional net meter (DISCO)"],
                        ].map(([k, v]) => (
                          <tr key={k} className="border-b border-slate-100"><td className="py-2 text-slate-500">{k}</td><td className="py-2 font-medium text-right">{v}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                </div>

                {/* 12-item Bill of Quantities */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 font-serif text-lg font-bold">Bill of quantities (tentative)</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-sm">
                      <thead><tr className="border-b text-left text-slate-500"><th className="py-2">#</th><th>Item</th><th>Specification</th><th>Qty</th><th className="text-right">Amount (Rs)</th></tr></thead>
                      <tbody>
                        {boqRows.map(([idx, item, spec, qty, amt]) => (
                          <tr key={idx as string} className="border-b border-slate-100"><td className="py-2">{idx}</td><td className="font-medium">{item}</td><td className="text-slate-600">{spec}</td><td>{qty}</td><td className="text-right">{Number(amt) > 0 ? number(Number(amt)) : "As actual"}</td></tr>
                        ))}
                        <tr className="font-bold"><td className="py-2" colSpan={4}>Total (estimated)</td><td className="text-right">Rs {number(result.cost)}</td></tr>
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Compare layouts & On-grid vs Hybrid */}
                <div className="grid gap-5 lg:grid-cols-2">
                  <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="mb-3 font-serif text-lg font-bold">Compare panel layouts</h2>
                    <table className="w-full text-sm">
                      <tbody>
                        {[
                          ["South, best tilt", result.kwp, result.annualGeneration, 34],
                          ["South, 10° tilt", result.kwp, result.annualGeneration * 0.93, 30],
                          ["East-west, 15°", result.kwp * 1.12, result.annualGeneration * 0.95, 26],
                        ].map((row) => (
                          <tr key={row[0]} className="border-b border-slate-100"><td className="py-2">{row[0]}</td><td>{Number(row[1]).toFixed(2)} kWp</td><td>{number(Number(row[2]))}/yr</td><td>{row[3]} m²</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                  <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="mb-3 font-serif text-lg font-bold">On-grid or hybrid?</h2>
                    <table className="w-full text-sm">
                      <tbody>
                        <tr className="border-b"><td className="py-2">On-grid</td><td>{money(onGridTotal)}</td><td>No backup</td></tr>
                        <tr><td className="py-2">Hybrid + {battery} kWh battery</td><td>{money(hybridTotal)}</td><td>Approx. {(battery * 0.9).toFixed(1)} kWh usable</td></tr>
                      </tbody>
                    </table>
                  </section>
                </div>

                {/* Roof layout sketch */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 font-serif text-lg font-bold">Roof layout sketch (seen from above)</h2>
                  <div className="mx-auto grid max-w-xl grid-cols-5 gap-1.5 rounded-xl border-2 border-dashed border-slate-300 bg-slate-50 p-5">
                    {Array.from({ length: result.panels }, (_, i) => <div key={i} className="aspect-[2/1] rounded border border-slate-400 bg-[#172037]" />)}
                  </div>
                  <p className="mt-3 text-xs text-slate-500">Approximate array layout ({result.panels} panels). Actual roof setbacks, walkways and row spacing must be confirmed on site.</p>
                </section>

                {/* PDF & WhatsApp CTA */}
                <section className="rounded-xl border border-orange-200 bg-white p-5">
                  <h2 className="font-serif text-lg font-bold">Your P2G solar estimate (PDF)</h2>
                  <p className="mt-1 text-sm text-slate-600">Download or print the complete estimate with calculations, charts, BOM, design assumptions and sources.</p>
                  <input type="text" placeholder="Your name (optional, printed on the PDF)" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="mt-3 w-full max-w-md rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => downloadEstimatePdf(result, city, systemType, customerName)} className="rounded-lg bg-[#f47b16] px-4 py-2 text-sm font-bold text-white">Download P2G estimate (PDF)</button>
                    <a href={`https://wa.me/923233182009?text=${waText}`} target="_blank" rel="noreferrer" className="rounded-lg bg-[#172037] px-4 py-2 text-sm font-bold text-white">Get this checked on WhatsApp</a>
                    <a href="/" className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-semibold">Independent quotation review</a>
                  </div>
                </section>
              </div>
            </section>

            {/* Footer: How it works + Market rates */}
            <section className="mt-8 border-t border-slate-200 pt-6 text-sm text-slate-500">
              <h2 className="font-serif text-lg font-bold text-slate-800">How the calculator works</h2>
              <div className="mt-3 grid gap-4 md:grid-cols-4">
                <p><b className="text-[#f47b16]">Solar data</b><br />PVGIS solar production data, location, orientation and system losses.</p>
                <p><b className="text-[#f47b16]">Sizing</b><br />Annual demand divided by expected production per kWp, rounded to complete panels.</p>
                <p><b className="text-[#f47b16]">Saving</b><br />Directly used units receive the full tariff; exported units use the buyback rate.</p>
                <p><b className="text-[#f47b16]">Important</b><br />This is an independent planning estimate, not a final quotation or engineering design.</p>
              </div>
            </section>

            <section className="mt-6 rounded-xl border border-slate-200 bg-white p-5">
              <h2 className="mb-3 font-serif text-lg font-bold">Market rates used (updated 2026-04-20)</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-sm">
                  <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Item</th><th>Low – Typical – High</th><th>Notes</th></tr></thead>
                  <tbody>
                    {[
                      ["Solar panels (645 W)", "Rs 38,000 – 41,200 – 49,800 / kWp", "Tier-1 N-type bifacial"],
                      ["Elevated structure", "Rs 22,000 / kWp", "Galvanised steel, 10–12 ft"],
                      ["On-grid inverter", "Rs 14,000 – 20,000 – 26,000 / kWp", "3-phase / 1-phase IP65"],
                      ["Hybrid inverter", "Rs 23,300 – 33,300 – 43,300 / kWp", "Dual MPPT + battery port"],
                      ["Lithium battery (5 kWh)", "Rs 250,000 / unit", "LiFePO4 48 V / HV"],
                      ["BOS, cables & earthing", "Rs 21,900 / kWp + Rs 50,000", "DC/AC SPD, breakers, earth pits"],
                    ].map(([item, range, notes]) => (
                      <tr key={item} className="border-b border-slate-100"><td className="py-2 font-medium">{item}</td><td>{range}</td><td className="text-slate-500">{notes}</td></tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          </div>
        </main>
      </div>
    </div>
  );
}
