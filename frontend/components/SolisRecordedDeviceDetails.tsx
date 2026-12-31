"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import * as echarts from "echarts";

const readings = {
  battery: [
    ["soc_percent", "SOC", "%"], ["soh_percent", "SOH", "%"],
    ["battery_voltage", "Voltage", "V"], ["battery_current", "Current", "A"],
    ["bms_power_kw", "Battery power", "kW"], ["min_temp_c", "Min. cell temp", "°C"],
    ["max_temp_c", "Max. cell temp", "°C"],
    ["min_cell_voltage", "Min cell voltage", "V"], ["max_cell_voltage", "Max cell voltage", "V"],
    ["loop_cycles", "Cycles", ""],
  ],
  inverter: [
    ["solar_power_kw", "PV power", "kW"], ["inverter_pac_output_kw", "AC output", "kW"],
    ["inverter_temp_c", "Inverter temperature", "°C"], ["grid_frequency_hz", "Grid frequency", "Hz"],
    ["battery_soc", "Battery SOC", "%"], ["battery_power_kw", "Battery power", "kW"],
    ...[1, 2, 3].flatMap(n => [[`pv${n}_voltage`, `PV${n} voltage`, "V"], [`pv${n}_current`, `PV${n} current`, "A"]]),
    ...["a", "b", "c"].flatMap((phase, i) => [[`phase_${phase}_voltage`, `L${i+1} voltage`, "V"], [`phase_${phase}_current`, `L${i+1} current`, "A"]]),
  ],
};

type DevicePayload = {
  latest: Record<string, string | number | null> | null;
  history: Array<Record<string, string | number | null>>;
  batteryLevel?: Record<string, number | null> | null;
};
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());

export default function SolisRecordedDeviceDetails({
  stationId, plantName, plantId, serial, kind, image, onBack,
}: {
  stationId: string; plantName: string; plantId: string; serial: string;
  kind: "battery" | "inverter"; image: string; onBack: () => void;
}) {
  const [date, setDate] = useState(today);
  const [parameter, setParameter] = useState(kind === "battery" ? "bms_power_kw" : "inverter_pac_output_kw");
  const [result, setResult] = useState<{ date: string; data?: DevicePayload; failed?: boolean }>();
  const [refresh, setRefresh] = useState(0);
  const plot = useRef<HTMLDivElement>(null);
  const data = result?.date === date ? result.data : undefined;
  const metric = readings[kind].find(([key]) => key === parameter)!;
  const title = kind === "battery" ? "Battery" : "Inverter";
  const latestTime = data?.latest?.recorded_at ? String(data.latest.recorded_at) : null;
  const isOnline = latestTime !== null && Date.now() - Date.parse(latestTime) <= 45 * 60_000;
  const socValue = Number(data?.latest?.soc_percent);
  const soc = Number.isFinite(socValue) ? Math.max(0, Math.min(100, socValue)) : null;
  useEffect(() => {
    const abort = new AbortController();
    const params = new URLSearchParams({ stationId, sn: serial, kind, date });
    fetch(`/api/devices/details?${params}`, { signal: abort.signal, cache: "default" })
      .then(async response => {
        const payload = await response.json();
        if (!response.ok || !payload.success) throw new Error("Device telemetry unavailable");
        if (!abort.signal.aborted) setResult({ date, data: payload });
      })
      .catch(() => { if (!abort.signal.aborted) setResult({ date, failed: true }); });
    return () => abort.abort();
  }, [stationId, serial, kind, date, refresh]);

  const hasChart = !!data?.history.some(row => row[parameter] != null);
  useEffect(() => {
    if (!plot.current || !data || !hasChart) return;
    const chart = echarts.init(plot.current);
    const values = new Map(data.history.map(row => [row.time, row[parameter]]));
    const times = Array.from({ length: 288 }, (_, index) =>
      `${String(Math.floor(index / 12)).padStart(2, "0")}:${String((index % 12) * 5).padStart(2, "0")}`);
    chart.setOption({
      tooltip: { trigger: "axis", valueFormatter: (value: unknown) => value == null ? "—" : `${value} ${metric[2]}` },
      grid: { left: 52, right: 20, top: 32, bottom: 35 },
      xAxis: { type: "category", data: times, axisLabel: { interval: 35 } },
      yAxis: { type: "value", name: metric[2], scale: true },
      series: [{ name: metric[1], type: "line", data: times.map(time => values.get(time) ?? null),
        showSymbol: values.size === 1, connectNulls: false, lineStyle: { color: "#059669", width: 2 } }],
    });
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(plot.current);
    return () => { observer.disconnect(); chart.dispose(); };
  }, [data, parameter, metric, hasChart]);

  const value = (key: string, unit = "") => {
    const raw = data?.latest?.[key];
    return raw == null || raw === "" ? "—" : `${unit && Number.isFinite(Number(raw)) ? Number(Number(raw).toFixed(3)) : raw}${unit ? " " + unit : ""}`;
  };
  const energyValue = (value: number | null | undefined) => value == null
    ? "—"
    : value >= 1000 ? `${(value / 1000).toFixed(2)} MWh` : `${value.toFixed(1)} kWh`;
  const specs = kind === "battery"
    ? [["battery_type", "Model / type", ""], ["inverter_sn", "Associated inverter", ""],
      ["rated_kwh", "Rated capacity", "kWh"], ["charge_current_limit", "Max charge current", "A"],
      ["discharge_current_limit", "Max discharge current", "A"], ["discharge_cutoff_voltage", "BMS discharge voltage limit", "V"],
      ["bms_state", "BMS state", ""], ["min_cell_voltage", "Min. cell voltage", "V"],
      ["max_cell_voltage", "Max. cell voltage", "V"], ["min_temp_c", "Min. cell temp", "°C"],
      ["max_temp_c", "Max. cell temp", "°C"], ["min_cell_location", "Min. voltage cell location", ""],
      ["max_cell_location", "Max. voltage cell location", ""], ["min_temp_location", "Min. temp cell location", ""],
      ["max_temp_location", "Max. temp cell location", ""], ["capacity_ah", "Installed capacity", "Ah"],
      ["soh_percent", "SOH", "%"], ["loop_cycles", "Number of cycles", ""],
      ["string_count", "Battery packs / strings", ""], ["module_count", "Battery modules", ""]]
    : [["inverter_model", "Model", ""]];

  return (
    <div className="noc-screen space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onBack} className="rounded-lg border bg-white px-3 py-2 text-sm">← Devices</button>
        {kind === "battery" && <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${isOnline ? "border-emerald-200 bg-emerald-50 text-emerald-700" : "border-slate-200 bg-slate-100 text-slate-500"}`}>{isOnline ? "Online" : latestTime ? "Offline" : "Status unavailable"}</span>}
        <h2 className="text-xl font-semibold">{title}{kind === "battery" ? "" : " Details"}</h2>
        {kind === "battery" && <p className="w-full pl-0 text-xs text-slate-500 sm:pl-[104px]">Plant ID: {plantId}{latestTime ? `  ·  ${new Date(latestTime).toLocaleString("en-GB", { timeZone: "Asia/Karachi" })} (UTC+05:00)` : ""}</p>}
        <button type="button" onClick={() => { setResult(undefined); setRefresh(count => count + 1); }}
          className="ml-auto rounded-lg border bg-white px-3 py-2 text-sm">Refresh</button>
      </div>
      <section className={`grid gap-4 rounded-2xl border bg-white p-5 ${kind === "battery" ? "xl:grid-cols-[230px_1fr]" : "sm:grid-cols-[180px_1fr]"}`}>
        <div className="flex flex-col items-center justify-center rounded-xl bg-slate-50 p-4">
          <div className="relative h-40 w-36"><Image src={image} alt={title} fill className="object-contain" /></div>
          <div className="mt-3 break-all text-center text-xs text-slate-500">SN: {serial}</div>
        </div>
        <dl className={`grid grid-cols-2 gap-x-5 gap-y-4 text-sm ${kind === "battery" ? "md:grid-cols-3" : "lg:grid-cols-3"}`}>
          <div><dt className="text-slate-500">Plant</dt><dd>{plantName} · {plantId}</dd></div>
          {kind !== "battery" && <div><dt className="text-slate-500">Serial number</dt><dd className="break-all">{serial}</dd></div>}
          {specs.map(([key, label, unit]) => <div key={key}><dt className="text-slate-500">{label}</dt><dd>{value(key, unit)}</dd></div>)}
        </dl>
      </section>
      <div className={kind === "battery" ? "grid gap-4 xl:grid-cols-[1.25fr_0.9fr]" : ""}>
        <section className="rounded-2xl border bg-white p-5">
          <h3 className="font-semibold">{kind === "battery" ? "Real-time data" : "Latest readings"}</h3>
          {latestTime && <p className="mt-1 text-xs text-slate-500">
            {new Date(latestTime).toLocaleString("en-PK", { timeZone: "Asia/Karachi" })} PKT
          </p>}
          {!data?.latest ? <p role="status" className="mt-3 text-sm text-slate-500">
            {result?.date === date && result.failed ? "Could not load readings. Try Refresh." : data ? "No readings recorded for this device." : "Loading device readings…"}
          </p> : kind === "battery" ? <div className="mt-4 grid gap-5 md:grid-cols-[140px_1fr]">
            <div className="flex h-36 items-center justify-center rounded-xl bg-slate-50">
              <div className="relative h-28 w-28">
                <svg className="h-full w-full -rotate-90" viewBox="0 0 100 100" aria-label={`Battery SOC ${soc == null ? "unavailable" : `${soc}%`}`}>
                  <circle cx="50" cy="50" r="40" fill="none" stroke="#e2e8f0" strokeWidth="8" />
                  {soc != null && <circle cx="50" cy="50" r="40" fill="none" stroke="#10b981" strokeWidth="8" strokeLinecap="round" strokeDasharray="251.2" strokeDashoffset={251.2 * (1 - soc / 100)} />}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center"><span className="text-lg font-bold text-emerald-700">{soc == null ? "—" : `${Number(soc.toFixed(1))}%`}</span><span className="text-xs text-slate-500">SOC</span></div>
              </div>
            </div>
            <dl className="grid grid-cols-2 gap-4 text-sm lg:grid-cols-3">
              {readings.battery.filter(([key]) => key !== "soc_percent").map(([key, label, unit]) => <div key={key}><dt className="text-slate-500">{label}</dt><dd className="font-semibold">{value(key, unit)}</dd></div>)}
            </dl>
          </div> : <dl className="mt-4 grid grid-cols-2 gap-4 text-sm md:grid-cols-4">
            {readings.inverter.map(([key, label, unit]) => <div key={key}><dt className="text-slate-500">{label}</dt><dd className="font-semibold">{value(key, unit)}</dd></div>)}
          </dl>}
        </section>
        {kind === "battery" && <section className="rounded-2xl border bg-white p-5">
          <h3 className="font-semibold">Battery Level</h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full min-w-[420px] text-sm">
              <thead><tr className="border-b text-left text-slate-500"><th className="py-2 font-medium" /><th className="py-2 font-medium">Selected day</th><th className="py-2 font-medium">Month</th><th className="py-2 font-medium">Year</th></tr></thead>
              <tbody className="divide-y">
                <tr><th className="py-3 text-left font-medium">Charge</th><td>{energyValue(data?.batteryLevel?.chargeDay)}</td><td>{energyValue(data?.batteryLevel?.chargeMonth)}</td><td>{energyValue(data?.batteryLevel?.chargeYear)}</td></tr>
                <tr><th className="py-3 text-left font-medium">Discharge</th><td>{energyValue(data?.batteryLevel?.dischargeDay)}</td><td>{energyValue(data?.batteryLevel?.dischargeMonth)}</td><td>{energyValue(data?.batteryLevel?.dischargeYear)}</td></tr>
              </tbody>
            </table>
          </div>
          <p className="mt-2 text-xs text-slate-500">Plant totals from recorded daily energy; these values include all batteries at this plant.</p>
        </section>}
      </div>
      <section className="rounded-2xl border bg-white p-5">
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="font-semibold">{title} Chart</h3>
          <input type="date" aria-label="Chart date" className="rounded-lg border p-2 text-sm"
            value={date} max={today()} onChange={event => { if (event.target.value) setDate(event.target.value); }} />
          <select aria-label="Chart parameter" className="max-w-full rounded-lg border p-2 text-sm"
            value={parameter} onChange={event => setParameter(event.target.value)}>
            {readings[kind].map(([key, label]) => <option key={key} value={key}>{label}</option>)}
          </select>
        </div>
        {hasChart ? <div ref={plot} className="mt-4 h-72 w-full" aria-label={metric[1] + " history"} />
          : <p className="mt-4 text-sm text-slate-500">{data ? "No readings for this parameter on the selected date." : result?.failed ? "Chart data unavailable." : "Loading chart…"}</p>}
      </section>
    </div>
  );
}
