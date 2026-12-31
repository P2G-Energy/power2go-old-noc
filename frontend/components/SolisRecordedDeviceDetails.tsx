"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import * as echarts from "echarts";

const readings = {
  battery: [
    ["soc_percent", "SOC", "%"], ["soh_percent", "SOH", "%"],
    ["battery_voltage", "Voltage", "V"], ["battery_current", "Current", "A"],
    ["bms_power_kw", "Battery power", "kW"], ["bms_state", "BMS state", ""],
    ["bms_alarm", "BMS alarm", ""], ["avg_temp_c", "Average temp", "°C"],
    ["min_temp_c", "Min. cell temp", "°C"], ["max_temp_c", "Max. cell temp", "°C"],
    ["min_cell_voltage", "Min cell voltage", "V"], ["max_cell_voltage", "Max cell voltage", "V"],
    ["cell_voltage_delta_mv", "Cell voltage delta", "mV"], ["charge_current_limit", "Max charge current", "A"],
    ["discharge_current_limit", "Max discharge current", "A"], ["charging_voltage_target", "Charge voltage target", "V"],
    ["discharge_cutoff_voltage", "Discharge voltage limit", "V"], ["discharge_cutoff_soc", "Discharge cutoff SOC", "%"],
    ["charge_reserve_soc", "Charge reserve SOC", "%"], ["loop_cycles", "Cycles", ""],
    ["capacity_ah", "Installed capacity", "Ah"], ["rated_kwh", "Rated capacity", "kWh"],
    ["string_count", "Battery packs / strings", ""], ["module_count", "Battery modules", ""],
  ],
  inverter: [
    ["solar_power_kw", "PV power", "kW"], ["solar_yield_today_kwh", "Daily yield", "kWh"],
    ["solar_yield_total_mwh", "Total yield", "MWh"], ["inverter_temp_c", "Inverter temperature", "°C"],
    ["inverter_pac_output_kw", "AC output", "kW"], ["inverter_dc_bus_voltage", "DC bus voltage", "V"],
    ["battery_soc", "Battery SOC", "%"], ["battery_power_kw", "Battery power", "kW"],
    ["battery_voltage", "Battery voltage", "V"], ["battery_charge_today_kwh", "Daily charge", "kWh"],
    ["battery_discharge_today_kwh", "Daily discharge", "kWh"], ["bypass_load_power_kw", "Bypass load power", "kW"],
    ["grid_frequency_hz", "Grid frequency", "Hz"], ["grid_power_factor", "Power factor", ""],
    ...[1, 2, 3, 4].flatMap(n => [[`pv${n}_voltage`, `PV${n} voltage`, "V"], [`pv${n}_current`, `PV${n} current`, "A"], [`pv${n}_power_w`, `PV${n} power`, "W"]]),
    ...["a", "b", "c"].flatMap((phase, i) => [[`phase_${phase}_voltage`, `L${i+1} voltage`, "V"], [`phase_${phase}_current`, `L${i+1} current`, "A"]]),
  ],
};
const batteryEnergyReadings = [
  ["battery_charge_kwh", "Plant daily charge", "kWh"],
  ["battery_discharge_kwh", "Plant daily discharge", "kWh"],
];

type DevicePayload = {
  latest: Record<string, string | number | null> | null;
  history: Array<Record<string, string | number | null>>;
  batteryLevel?: Record<string, number | null> | null;
  dataloggerSn?: string | null;
};
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());

export default function SolisRecordedDeviceDetails({
  stationId, plantName, plantId, serial, kind, image, onBack,
}: {
  stationId: string; plantName: string; plantId: string; serial: string;
  kind: "battery" | "inverter"; image: string; onBack: () => void;
}) {
  const surfaceClass = "rounded-2xl border border-slate-200/80 bg-white shadow-[0_8px_28px_rgba(15,23,42,0.05)]";
  const [date, setDate] = useState(today);
  const [rangeMode, setRangeMode] = useState<"Day" | "Month" | "Year" | "Lifetime" | "User-defined">("Day");
  const [rangeStart, setRangeStart] = useState(today);
  const [rangeEnd, setRangeEnd] = useState(today);
  const [selectedParameters, setSelectedParameters] = useState<string[]>(kind === "battery"
    ? ["soc_percent", "battery_voltage", "bms_power_kw"]
    : ["solar_power_kw", "inverter_pac_output_kw", "battery_soc", "battery_power_kw"]);
  const [result, setResult] = useState<{ date: string; data?: DevicePayload; failed?: boolean }>();
  const [refresh, setRefresh] = useState(0);
  const plot = useRef<HTMLDivElement>(null);
  const chart = useRef<echarts.ECharts | null>(null);
  const data = result?.date === date ? result.data : undefined;
  const chartOptions = kind === "battery" ? [...batteryEnergyReadings, ...readings.battery] : readings.inverter;
  const chartMetrics = selectedParameters.map(key => chartOptions.find(([field]) => field === key)).filter((item): item is (typeof readings.battery)[number] => !!item);
  const title = kind === "battery" ? "Battery" : "Inverter";
  const latestTime = data?.latest?.recorded_at ? String(data.latest.recorded_at) : null;
  const isOnline = latestTime !== null && Date.now() - Date.parse(latestTime) <= 45 * 60_000;
  const inverterState = String(data?.latest?.inverter_state ?? "").trim().toLowerCase();
  const alarmState = String(data?.latest?.inverter_alarm_state ?? "").trim().toLowerCase();
  const inverterStatus = !isOnline || ["2", "offline", "disconnected"].includes(inverterState)
    ? "Offline"
    : ["3", "alarm"].includes(inverterState) || (alarmState !== "" && alarmState !== "0" && alarmState !== "normal")
      ? "Alarm" : "Online";
  const socValue = Number(data?.latest?.soc_percent);
  const soc = Number.isFinite(socValue) ? Math.max(0, Math.min(100, socValue)) : null;
  useEffect(() => {
    const abort = new AbortController();
    const params = new URLSearchParams({ stationId, sn: serial, kind, date, period: rangeMode === "User-defined" ? "custom" : rangeMode.toLowerCase() });
    if (rangeMode === "User-defined") {
      params.set("rangeStart", rangeStart);
      params.set("rangeEnd", rangeEnd);
    }
    fetch(`/api/devices/details?${params}`, { signal: abort.signal, cache: "default" })
      .then(async response => {
        const payload = await response.json();
        if (!response.ok || !payload.success) throw new Error("Device telemetry unavailable");
        if (!abort.signal.aborted) setResult({ date, data: payload });
      })
      .catch(() => { if (!abort.signal.aborted) setResult({ date, failed: true }); });
    return () => abort.abort();
  }, [stationId, serial, kind, date, rangeMode, rangeStart, rangeEnd, refresh]);

  const hasChart = !!data?.history.some(row => chartMetrics.some(([key]) => row[key] != null));
  useEffect(() => {
    if (!plot.current || !data || !hasChart) return;
    const instance = echarts.init(plot.current);
    const times = [...new Set(data.history.map(row => String(row.time)))];
    const unitGroups = [...new Set(chartMetrics.map(([, , unit]) => unit || "value"))];
    const colors = ["#eab308", "#3b82f6", "#8b5cf6", "#10b981", "#0284c7", "#e11d48", "#0f766e", "#64748b"];
    const leftAxes = Math.ceil(unitGroups.length / 2);
    const rightAxes = Math.floor(unitGroups.length / 2);
    instance.setOption({
      animation: false,
      tooltip: { trigger: "axis", axisPointer: { type: "cross" }, formatter: (items: any) => {
        if (!Array.isArray(items) || !items.length) return "";
        return `<strong>${items[0].axisValue}</strong><br/>${items.map(item => {
          const current = chartMetrics.find(([key]) => key === item.seriesName);
          const raw = item.value;
          const text = raw == null ? "—" : `${Number(raw).toFixed(2)}${current?.[2] ? ` ${current[2]}` : ""}`;
          return `${item.marker}${current?.[1] ?? item.seriesName}: <b>${text}</b>`;
        }).join("<br/>")}`;
      } },
      grid: { left: 56 + Math.max(0, leftAxes - 1) * 38, right: 24 + rightAxes * 38, top: 36, bottom: 58 },
      dataZoom: [
        { id: "battery-inside-zoom", type: "inside", xAxisIndex: 0, zoomOnMouseWheel: true, moveOnMouseMove: true, moveOnMouseWheel: true, preventDefaultMouseMove: true },
        { id: "battery-slider-zoom", type: "slider", xAxisIndex: 0, height: 20, bottom: 8, borderColor: "#e2e8f0", fillerColor: "rgba(16,185,129,0.14)", handleStyle: { color: "#10b981" } },
      ],
      toolbox: { right: 4, top: 0, feature: { dataZoom: { yAxisIndex: "none" }, restore: {} } },
      legend: { type: "scroll", top: 0, left: 0, right: 125, data: chartMetrics.map(([key]) => key), formatter: (name: string) => chartMetrics.find(([key]) => key === name)?.[1] ?? name },
      xAxis: { type: "category", data: times, axisLabel: { interval: Math.max(0, Math.ceil(times.length / 10) - 1), color: "#94a3b8" }, axisLine: { lineStyle: { color: "#e2e8f0" } } },
      yAxis: unitGroups.map((unit, index) => ({
        type: "value", name: unit === "value" ? "" : unit, scale: true,
        position: index % 2 === 0 ? "left" : "right", offset: Math.floor(index / 2) * 38,
        nameTextStyle: { color: "#94a3b8", fontSize: 10 },
        axisLabel: { color: "#94a3b8", fontSize: 10 },
        splitLine: { show: index === 0, lineStyle: { type: "dashed", color: "#e2e8f0" } },
      })),
      series: chartMetrics.map(([key, label, unit], index) => {
        const values = new Map(data.history.map(row => [String(row.time), row[key]]));
        const type = rangeMode === "Day" ? "line" : "bar";
        return { name: key, type, yAxisIndex: unitGroups.indexOf(unit || "value"), data: times.map(time => values.get(time) ?? null),
          showSymbol: type === "line" && values.size === 1, connectNulls: false, smooth: false,
          barMaxWidth: 22, barGap: "20%", lineStyle: { color: colors[index % colors.length], width: 2 }, itemStyle: { color: colors[index % colors.length], borderRadius: type === "bar" ? [3, 3, 0, 0] : 0 } };
      }),
    });
    chart.current = instance;
    const observer = new ResizeObserver(() => instance.resize());
    observer.observe(plot.current);
    return () => { observer.disconnect(); instance.dispose(); if (chart.current === instance) chart.current = null; };
  }, [data, chartMetrics, hasChart, rangeMode]);

  const zoomRange = useRef({ start: 0, end: 100 });
  const zoomBy = (amount: number) => {
    const span = zoomRange.current.end - zoomRange.current.start;
    const nextSpan = Math.max(5, Math.min(100, span * amount));
    const center = (zoomRange.current.start + zoomRange.current.end) / 2;
    const start = Math.max(0, center - nextSpan / 2);
    const end = Math.min(100, center + nextSpan / 2);
    zoomRange.current = { start, end };
    chart.current?.dispatchAction({ type: "dataZoom", start, end });
  };
  const resetZoom = () => {
    zoomRange.current = { start: 0, end: 100 };
    chart.current?.dispatchAction({ type: "dataZoom", start: 0, end: 100 });
  };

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
      ["charging_voltage_target", "Charge voltage target", "V"],
      ["bms_state", "BMS state", ""], ["min_cell_voltage", "Min. cell voltage", "V"],
      ["max_cell_voltage", "Max. cell voltage", "V"], ["min_temp_c", "Min. cell temp", "°C"],
      ["max_temp_c", "Max. cell temp", "°C"], ["min_cell_location", "Min. voltage cell location", ""],
      ["max_cell_location", "Max. voltage cell location", ""], ["min_temp_location", "Min. temp cell location", ""],
      ["max_temp_location", "Max. temp cell location", ""], ["capacity_ah", "Installed capacity", "Ah"],
      ["soh_percent", "SOH", "%"], ["loop_cycles", "Number of cycles", ""],
      ["string_count", "Battery packs / strings", ""], ["module_count", "Battery modules", ""],
      ["discharge_cutoff_soc", "Discharge cutoff SOC", "%"], ["charge_reserve_soc", "Charge reserve SOC", "%"],
      ["uvp_protection_v", "UVP protection", "V"], ["ovp_protection_v", "OVP protection", "V"],
      ["fcv_float_v", "Float voltage", "V"], ["acv_absorption_v", "Absorption voltage", "V"]]
    : [["inverter_model", "Model", ""], ["installed_capacity_kw", "Rated power", "kW"],
      ["inverter_alarm_state", "Alarm information", ""], ["inverter_state", "Inverter state", ""]];

  return (
    <div className="noc-screen min-w-0 space-y-4 text-slate-800">
      <div className="flex flex-wrap items-center gap-3">
        <button type="button" onClick={onBack} className="rounded-lg border bg-white px-3 py-2 text-sm">← Devices</button>
        <span className={`rounded-full border px-2.5 py-1 text-xs font-semibold ${(kind === "battery" ? isOnline : inverterStatus === "Online") ? "border-emerald-200 bg-emerald-50 text-emerald-700" : (kind === "inverter" && inverterStatus === "Alarm") ? "border-amber-200 bg-amber-50 text-amber-700" : "border-slate-200 bg-slate-100 text-slate-500"}`}>{kind === "battery" ? (isOnline ? "Online" : latestTime ? "Offline" : "Status unavailable") : (latestTime ? inverterStatus : "Status unavailable")}</span>
        <h2 className="text-xl font-semibold">{title}{kind === "battery" ? "" : " Details"}</h2>
        <button type="button" onClick={() => { setResult(undefined); setRefresh(count => count + 1); }}
          className="ml-auto rounded-lg border bg-white px-3 py-2 text-sm">Refresh</button>
        {kind === "battery" && <p className="w-full pl-0 text-xs text-slate-500 sm:pl-[104px]">Plant ID: {plantId}{latestTime ? `  ·  ${new Date(latestTime).toLocaleString("en-GB", { timeZone: "Asia/Karachi" })} (UTC+05:00)` : ""}</p>}
      </div>
      <section className={`${surfaceClass} grid min-w-0 gap-4 p-4 sm:p-5 ${kind === "battery" ? "xl:grid-cols-[230px_1fr]" : "sm:grid-cols-[180px_1fr]"}`}>
        <div className="flex flex-col items-center justify-center rounded-xl bg-slate-50 p-4">
          <div className="relative h-40 w-36"><Image src={image} alt={title} fill className="object-contain" /></div>
          <div className="mt-3 break-all text-center text-xs text-slate-500">SN: {serial}</div>
        </div>
        <dl className={`grid grid-cols-2 gap-x-5 gap-y-4 text-sm ${kind === "battery" ? "md:grid-cols-3" : "lg:grid-cols-3"}`}>
          <div><dt className="text-slate-500">Plant</dt><dd>{plantName} · {plantId}</dd></div>
          {kind !== "battery" && <div><dt className="text-slate-500">Serial number</dt><dd className="break-all">{serial}</dd></div>}
          <div><dt className="text-slate-500">Associated datalogger</dt><dd className="break-all">{data?.dataloggerSn ?? data?.latest?.datalogger_sn ?? "—"}</dd></div>
          {specs.map(([key, label, unit]) => <div key={key}><dt className="text-slate-500">{label}</dt><dd>{value(key, unit)}</dd></div>)}
        </dl>
      </section>
      <div className={kind === "battery" ? "grid gap-4 xl:grid-cols-[1.25fr_0.9fr]" : ""}>
        <section className={`${surfaceClass} min-w-0 p-4 sm:p-5`}>
          <h3 className="font-semibold">{kind === "battery" ? "Real-time data" : "Real-time Information"}</h3>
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
          </div> : <div className="mt-4 space-y-3">
            <div className="grid gap-3 md:grid-cols-2">
              <div className="rounded-xl bg-slate-50 p-4"><h4 className="mb-3 text-sm font-semibold">PV</h4><dl className="grid grid-cols-2 gap-3 text-sm">
                {[["solar_power_kw", "Power", "kW"], ["solar_yield_today_kwh", "Daily yield", "kWh"], ["solar_yield_total_mwh", "Total yield", "MWh"], ["inverter_temp_c", "Internal temperature", "°C"]].map(([key, label, unit]) => <div key={key}><dt className="text-slate-500">{label}</dt><dd className="font-semibold">{value(key, unit)}</dd></div>)}
              </dl></div>
              <div className="rounded-xl bg-slate-50 p-4"><h4 className="mb-3 text-sm font-semibold">Battery</h4><dl className="grid grid-cols-2 gap-3 text-sm">
                {[["battery_soc", "SOC", "%"], ["battery_power_kw", "Power", "kW"], ["battery_voltage", "Voltage", "V"], ["battery_charge_today_kwh", "Daily charge", "kWh"], ["battery_discharge_today_kwh", "Daily discharge", "kWh"], ["bypass_load_power_kw", "Bypass load", "kW"]].map(([key, label, unit]) => <div key={key}><dt className="text-slate-500">{label}</dt><dd className="font-semibold">{value(key, unit)}</dd></div>)}
              </dl></div>
            </div>
            <div className="grid gap-3 md:grid-cols-2">
              <div className="overflow-x-auto rounded-xl bg-slate-50 p-4"><h4 className="mb-3 text-sm font-semibold">DC</h4><table className="w-full min-w-[360px] text-sm"><thead className="text-left text-slate-500"><tr><th className="pb-2 font-medium">String</th><th className="pb-2 font-medium">Voltage</th><th className="pb-2 font-medium">Current</th><th className="pb-2 font-medium">Power</th></tr></thead><tbody className="divide-y divide-slate-200/70">{[1, 2, 3, 4].map(index => <tr key={index}><th className="py-2 text-left font-medium">PV{index}</th><td>{value(`pv${index}_voltage`, "V")}</td><td>{value(`pv${index}_current`, "A")}</td><td>{value(`pv${index}_power_w`, "W")}</td></tr>)}</tbody></table></div>
              <div className="overflow-x-auto rounded-xl bg-slate-50 p-4"><h4 className="mb-3 text-sm font-semibold">AC</h4><table className="w-full min-w-[360px] text-sm"><thead className="text-left text-slate-500"><tr><th className="pb-2 font-medium">Phase</th><th className="pb-2 font-medium">Voltage</th><th className="pb-2 font-medium">Current</th></tr></thead><tbody className="divide-y divide-slate-200/70">{[["a", "L1"], ["b", "L2"], ["c", "L3"]].map(([phase, label]) => <tr key={phase}><th className="py-2 text-left font-medium">{label}</th><td>{value(`phase_${phase}_voltage`, "V")}</td><td>{value(`phase_${phase}_current`, "A")}</td></tr>)}</tbody></table><dl className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-200/70 pt-3 text-sm"><div><dt className="text-slate-500">Grid frequency</dt><dd>{value("grid_frequency_hz", "Hz")}</dd></div><div><dt className="text-slate-500">Power factor</dt><dd>{value("grid_power_factor")}</dd></div><div><dt className="text-slate-500">Grid power (plant)</dt><dd>{value("grid_power_kw", "kW")}</dd></div><div><dt className="text-slate-500">Load power (plant)</dt><dd>{value("load_power_kw", "kW")}</dd></div></dl></div>
            </div>
          </div>}
        </section>
        {kind === "battery" && <section className={`${surfaceClass} min-w-0 p-4 sm:p-5`}>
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
      <section className={`${surfaceClass} min-w-0 p-4 sm:p-5`}>
        <div className="flex flex-wrap items-center gap-3">
          <h3 className="font-semibold">{title} Chart</h3>
          {kind === "battery" && <span className="font-mono text-xs text-slate-500">SN: {serial}</span>}
          {rangeMode === "User-defined" ? <div className="flex items-center gap-1.5"><input type="date" aria-label="Range start date" className="rounded-lg border p-2 text-sm" value={rangeStart} max={rangeEnd} onChange={event => { if (event.target.value) setRangeStart(event.target.value); }} /><span className="text-xs text-slate-500">to</span><input type="date" aria-label="Range end date" className="rounded-lg border p-2 text-sm" value={rangeEnd} min={rangeStart} max={today()} onChange={event => { if (event.target.value) { setRangeEnd(event.target.value); setDate(event.target.value); } }} /></div>
            : <input type="date" aria-label="Chart date" className="rounded-lg border p-2 text-sm" value={date} max={today()} onChange={event => { if (event.target.value) { setDate(event.target.value); setRangeEnd(event.target.value); } }} />}
          <div className="flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
            {(["Day", "Month", "Year", "Lifetime", "User-defined"] as const).map(period => <button key={period} type="button" onClick={() => { setRangeMode(period); setSelectedParameters(period === "Day" ? (kind === "battery" ? ["soc_percent", "battery_voltage", "bms_power_kw"] : ["solar_power_kw", "inverter_pac_output_kw", "battery_soc", "battery_power_kw"]) : (kind === "battery" ? ["battery_charge_kwh", "battery_discharge_kwh"] : ["solar_yield_today_kwh", "battery_charge_today_kwh", "battery_discharge_today_kwh"])); resetZoom(); }} className={`rounded-lg px-3 py-1.5 text-xs font-medium ${rangeMode === period ? "bg-white text-emerald-700 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}>{period}</button>)}
          </div>
          <div className="ml-auto flex items-center gap-1.5">
            <button type="button" onClick={() => zoomBy(0.7)} className="rounded-lg border px-2.5 py-2 text-xs text-slate-600 hover:bg-slate-50" aria-label="Zoom in">Zoom in +</button>
            <button type="button" onClick={() => zoomBy(1 / 0.7)} className="rounded-lg border px-2.5 py-2 text-xs text-slate-600 hover:bg-slate-50" aria-label="Zoom out">Zoom out −</button>
            <button type="button" onClick={resetZoom} className="rounded-lg border px-2.5 py-2 text-xs text-slate-600 hover:bg-slate-50">Reset</button>
          </div>
        </div>
        <div className="mt-4 grid gap-4 lg:grid-cols-[260px_1fr]">
          <aside className="rounded-xl border bg-slate-50/70 p-3">
            <div className="mb-2 flex items-center justify-between border-b pb-2 text-sm font-semibold"><span>Parameters ({selectedParameters.length})</span><button type="button" onClick={() => setSelectedParameters(chartOptions.map(([key]) => key))} className="text-xs font-medium text-emerald-700">Select all</button></div>
            <div className="max-h-[430px] space-y-1 overflow-y-auto">
              {chartOptions.map(([key, label, unit]) => <label key={key} className="flex cursor-pointer items-center gap-2 rounded-md px-1.5 py-1.5 text-xs hover:bg-white">
                <input type="checkbox" checked={selectedParameters.includes(key)} onChange={event => setSelectedParameters(current => event.target.checked ? [...current, key] : current.filter(item => item !== key))} className="accent-emerald-600" />
                <span className="min-w-0 flex-1">{label}</span><span className="text-slate-400">{unit}</span>
              </label>)}
            </div>
            <button type="button" onClick={() => setSelectedParameters([])} className="mt-2 border-t pt-2 text-xs font-medium text-slate-500">Clear selection</button>
          </aside>
          {hasChart ? <div ref={plot} className="h-[470px] min-w-0 w-full" aria-label={`${title} multi-parameter history chart`} />
            : <div className="flex min-h-72 items-center justify-center text-center text-sm text-slate-500">{!selectedParameters.length ? "Select one or more parameters to plot." : data ? "No readings for the selected parameters in this range." : result?.failed ? "Chart data unavailable." : "Loading chart…"}</div>}
        </div>
      </section>
    </div>
  );
}
