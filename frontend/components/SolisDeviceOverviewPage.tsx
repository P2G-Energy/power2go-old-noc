"use client";

import SolisRecordedDeviceDetails from "./SolisRecordedDeviceDetails";

import React, { useState, useMemo, useEffect, useCallback } from "react";
import { useBackgroundRefresh } from "@/lib/useBackgroundRefresh";
import Image from "next/image";
import {
  RotateCcw,
  Search,
  Filter,
  ChevronDown,
  ArrowUpDown,
  Download,
  ExternalLink,
} from "lucide-react";

export interface DeviceInverterItem {
  status: "Online" | "Offline" | "Alarm";
  name: string;
  sn: string;
  ratedPowerKw: number | null;
  powerKw: number | null;
  dailyYieldKwh: number | null;
  totalYieldMwh: number | null;
  plantName: string;
  plantId: string;
  updateTime: string;
}

export interface DeviceBatteryItem {
  status: "Online" | "Offline";
  name: string;
  sn: string;
  model: string;
  capacityKwh: number | null;
  socPercent: number | null;
  powerKw: number | null;
  voltageV: number | null;
  maxCellTempC: number | null;
  minCellTempC: number | null;
  plantName: string;
  plantId: string;
  recordedAt?: string | null;
}

interface SolisDeviceOverviewPageProps {
  onSelectPlant?: (plantId: string) => void;
  onSelectPlantByName?: (plantName: string) => void;
  onSelectInverter?: (sn: string) => void;
  onSelectBattery?: (sn: string) => void;
  onSelectMeter?: (sn: string) => void;
  initialTab?: DeviceCategoryTab;
  initialSn?: string;
  initialDetailMode?: "inverter" | "battery" | "meter" | "datalogger" | null;
  onBackFromPlantDevice?: () => void;
  sourcePlant?: { id: string; name: string };
  plants?: readonly { id: string; name: string }[];
}

type DeviceCategoryTab =
  | "Inverter"
  | "Battery"
  | "Datalogger"
  | "EPM"
  | "Grid Cabinet"
  | "Weather Station"
  | "Meter";

interface GridReading {
  stationId: string;
  plantName: string | null;
  gridPowerKw: number | null;
  recordedAt: string | null;
  dailyImportKwh: number | null;
  dailyExportKwh: number | null;
  energyDate: string | null;
}

function finiteNumber(value: unknown): number | null {
  if (value === null || value === undefined || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function isFreshReading(value: string | null | undefined): boolean {
  const recordedAt = value ? Date.parse(value) : Number.NaN;
  return Number.isFinite(recordedAt) && Date.now() - recordedAt <= 45 * 60_000;
}

export default function SolisDeviceOverviewPage({
  onSelectPlant,
  onSelectPlantByName,
  onSelectInverter,
  onSelectBattery,
  initialTab = "Inverter",
  initialSn = "",
  initialDetailMode = null,
  onBackFromPlantDevice,
  sourcePlant,
  plants = [],
}: SolisDeviceOverviewPageProps) {
  // Active detail view mode: null (shows table) | "inverter" | "battery" | "meter"
  const [detailMode, setDetailMode] = useState<"inverter" | "battery" | "meter" | "datalogger" | null>(initialDetailMode);
  const [activeSn, setActiveSn] = useState<string>(initialSn);

  // Subtab selection
  const [activeTab, setActiveTab] = useState<DeviceCategoryTab>(initialTab);
  const [isDeviceTypeOpen, setIsDeviceTypeOpen] = useState(false);

  // Status Filter: "Total" | "Online" | "Alarm" | "Offline"
  const [statusFilter, setStatusFilter] = useState<"Total" | "Online" | "Alarm" | "Offline">("Total");

  // Search and Filter form states
  const [searchSn, setSearchSn] = useState("");
  const [seriesFilter, setSeriesFilter] = useState("");
  const [modelFilter, setModelFilter] = useState("");
  const [isExpandedFilters, setIsExpandedFilters] = useState(false);

  // Sorting - default to natural order as in reference UI
  const [sortField, setSortField] = useState<string>(initialTab === "Battery" ? "socPercent" : "dailyYieldKwh");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("desc");
  const [isSortOpen, setIsSortOpen] = useState(false);

  // Refresh animation state
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [isFleetLoading, setIsFleetLoading] = useState(true);
  const [fleetError, setFleetError] = useState("");
  const [fleetInverters, setFleetInverters] = useState<DeviceInverterItem[]>([]);
  const [fleetBatteries, setFleetBatteries] = useState<DeviceBatteryItem[]>([]);
  const [gridReadings, setGridReadings] = useState<GridReading[]>([]);
  const inverterCatalog = fleetInverters;
  const batteryCatalog = fleetBatteries;

  const loadFleet = useCallback(async (signal?: AbortSignal) => {
    setIsFleetLoading(true);
    setFleetError("");
    try {
      const [response, gridResponse] = await Promise.all([
        fetch("/api/devices/fleet", { cache: "no-store", signal }),
        fetch("/api/devices/grid-readings", { cache: "no-store", signal }),
      ]);
      if (!response.ok) throw new Error(`Device fleet request failed (${response.status}).`);
      const data = await response.json();
      if (!data.success) throw new Error(data.error || "Device fleet could not be loaded.");
      if (signal?.aborted) return;
      setFleetInverters((data.inverters || []).map((row: any) => ({
        status: "Offline", name: row.inverter_model || "Inverter", sn: String(row.inverter_sn),
        ratedPowerKw: finiteNumber(row.installed_capacity_kw), powerKw: finiteNumber(row.solar_power_kw),
        dailyYieldKwh: finiteNumber(row.solar_yield_today_kwh),
        totalYieldMwh: finiteNumber(row.solar_yield_total_mwh),
        plantName: row.station_name || row.station_id || "—", plantId: String(row.station_id || ""),
        updateTime: row.updated_at || "—",
      })));
      setFleetBatteries((data.batteries || []).map((row: any) => ({
        status: "Offline", name: "Battery", sn: String(row.battery_sn), model: row.battery_type || "—",
        capacityKwh: finiteNumber(row.rated_kwh), socPercent: finiteNumber(row.soc_percent),
        powerKw: finiteNumber(row.bms_power_kw), voltageV: finiteNumber(row.battery_voltage),
        maxCellTempC: finiteNumber(row.max_temp_c), minCellTempC: finiteNumber(row.min_temp_c),
        plantName: row.station_name || row.station_id || "—",
        plantId: String(row.station_id || ""),
        recordedAt: row.recorded_at || null,
      })));
      if (gridResponse.ok) {
        const gridData = await gridResponse.json();
        if (gridData.success) setGridReadings(gridData.readings || []);
      }
    } catch (error) {
      if (!signal?.aborted) setFleetError(error instanceof Error ? error.message : "Device fleet could not be loaded.");
    } finally {
      if (!signal?.aborted) setIsFleetLoading(false);
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    void loadFleet(controller.signal);
    return () => controller.abort();
  }, [loadFleet]);

  const [deviceTelemetry, setDeviceTelemetry] = useState<{
    inverters: {sn: string; powerKw: number | null; recordedAt: string | null; model?: string | null; state?: string | null; alarmState?: string | null; dailyYieldKwh?: number | null; totalYieldMwh?: number | null; ratedPowerKw?: number | string | null}[];
    batteries: ({sn: string; recordedAt?: string | null} & Partial<Pick<DeviceBatteryItem, "powerKw" | "voltageV" | "maxCellTempC" | "minCellTempC" | "socPercent">>)[];
  }>({inverters: [], batteries: []});
  const loadDeviceTelemetry = useCallback(async (signal?: AbortSignal) => {
    const params = new URLSearchParams();
    for (const device of [...inverterCatalog, ...batteryCatalog]) params.append("sn", device.sn);
    try {
      const response = await fetch(`/api/devices/telemetry?${params}`, {cache: "default", signal});
      if (!response.ok) return;
      const data = await response.json();
      if (!signal?.aborted && data.success) setDeviceTelemetry(data);
    } catch (error) {
      if (!signal?.aborted) console.error("Error refreshing device telemetry:", error);
    }
  }, [inverterCatalog, batteryCatalog]);
  useEffect(() => {
    const controller = new AbortController();
    loadDeviceTelemetry(controller.signal);
    return () => controller.abort();
  }, [loadDeviceTelemetry]);
  useBackgroundRefresh(loadDeviceTelemetry, 30_000);

  const batteries = useMemo(() => batteryCatalog.map(battery => {
    const live = deviceTelemetry.batteries.find(row => row.sn === battery.sn);
    const fresh = isFreshReading(live?.recordedAt || battery.recordedAt);
    return {
      ...battery,
      status: fresh ? "Online" as const : "Offline" as const,
      powerKw: fresh ? live?.powerKw ?? battery.powerKw : null,
      voltageV: fresh ? live?.voltageV ?? battery.voltageV : null,
      maxCellTempC: fresh ? live?.maxCellTempC ?? battery.maxCellTempC : null,
      minCellTempC: fresh ? live?.minCellTempC ?? battery.minCellTempC : null,
      socPercent: fresh ? live?.socPercent ?? battery.socPercent : null,
    };
  }), [batteryCatalog, deviceTelemetry.batteries]);

  const filteredBatteries = useMemo(() => batteries.filter((battery) => {
    if (statusFilter !== "Total" && battery.status !== statusFilter) return false;
    const search = searchSn.trim().toLowerCase();
    if (search && !battery.sn.toLowerCase().includes(search) && !battery.plantName.toLowerCase().includes(search)) return false;
    if (seriesFilter.trim() && !battery.model.toLowerCase().includes(seriesFilter.trim().toLowerCase())) return false;
    if (modelFilter.trim() && !battery.model.toLowerCase().includes(modelFilter.trim().toLowerCase())) return false;
    return true;
  }).sort((a, b) => {
    const diff = (a.socPercent ?? -Infinity) - (b.socPercent ?? -Infinity);
    return sortDir === "asc" ? diff : -diff;
  }), [batteries, statusFilter, searchSn, seriesFilter, modelFilter, sortDir]);

  const formatReading = (value: number | null | undefined, unit: string) =>
    value == null ? "—" : `${value} ${unit}`;
  const formatRecordedTime = (value: string | null | undefined) =>
    value ? new Date(value).toLocaleString("en-GB", { timeZone: "Asia/Karachi" }) : "—";

  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([loadFleet(), loadDeviceTelemetry()]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const inverterRows = useMemo(() => inverterCatalog.map((inverter) => {
    const live = deviceTelemetry.inverters.find((row) => row.sn === inverter.sn);
    const fresh = isFreshReading(live?.recordedAt || inverter.updateTime);
    const state = String(live?.state ?? "").trim().toLowerCase();
    // Solis detail state: 1 = online, 2 = offline, 3 = alarm.
    const status: DeviceInverterItem["status"] = !fresh
      ? "Offline"
      : state === "3" || state === "alarm"
        ? "Alarm"
        : state === "2" || state === "offline" || state === "disconnected"
          ? "Offline"
          : "Online";
    return {
      ...inverter,
      powerKw: fresh ? live?.powerKw ?? inverter.powerKw : null,
      name: live?.model || inverter.name,
      ratedPowerKw: finiteNumber(live?.ratedPowerKw) ?? inverter.ratedPowerKw,
      dailyYieldKwh: fresh ? live?.dailyYieldKwh ?? inverter.dailyYieldKwh : null,
      totalYieldMwh: live?.totalYieldMwh ?? inverter.totalYieldMwh,
      status,
      updateTime: live?.recordedAt
        ? new Date(live.recordedAt).toLocaleString("en-GB", { timeZone: "Asia/Karachi" })
        : inverter.updateTime,
    };
  }), [inverterCatalog, deviceTelemetry.inverters]);

  const filteredInverters = useMemo(() => {
    return inverterRows.filter((inv) => {
      if (statusFilter !== "Total") {
        const normalized = inv.status === "Alarm" ? "Alarm" : inv.status === "Online" ? "Online" : "Offline";
        if (normalized !== statusFilter) return false;
      }

      // Search SN
      if (searchSn.trim()) {
        const q = searchSn.toLowerCase().trim();
        const matchesSn = inv.sn.toLowerCase().includes(q);
        const matchesPlant = inv.plantName.toLowerCase().includes(q);
        if (!matchesSn && !matchesPlant) return false;
      }

      // Series filter
      if (seriesFilter.trim()) {
        const s = seriesFilter.toLowerCase().trim();
        if (!inv.name.toLowerCase().includes(s)) return false;
      }

      // Model filter
      if (modelFilter.trim()) {
        const m = modelFilter.toLowerCase().trim();
        const matchModel = inv.name.toLowerCase().includes(m);
        if (!matchModel) return false;
      }

      return true;
    }).sort((a, b) => {
      let aVal = (a as any)[sortField];
      let bVal = (b as any)[sortField];
      if (typeof aVal === "string") {
        return sortDir === "asc" ? aVal.localeCompare(bVal) : bVal.localeCompare(aVal);
      }
      aVal = Number(aVal) || 0;
      bVal = Number(bVal) || 0;
      return sortDir === "asc" ? aVal - bVal : bVal - aVal;
    });
  }, [inverterRows, statusFilter, searchSn, seriesFilter, modelFilter, sortField, sortDir]);

  const activeDeviceStatuses = activeTab === "Inverter" ? inverterRows : activeTab === "Battery" ? batteries : [];
  const deviceStatusCounts = {
    Total: activeDeviceStatuses.length,
    Online: activeDeviceStatuses.filter((device) => device.status === "Online").length,
    Alarm: activeDeviceStatuses.filter((device) => device.status === "Alarm").length,
    Offline: activeDeviceStatuses.filter((device) => device.status !== "Online" && device.status !== "Alarm").length,
  };

  // Export CSV
  const handleExportCSV = () => {
    const headers = ["Device SN", "Plant", "Power (kW)", "SOC (%)", "Voltage (V)", "Max Cell Temp (°C)", "Min Cell Temp (°C)", "Recorded At"];
    const directory = activeTab === "Inverter" ? filteredInverters : activeTab === "Battery" ? filteredBatteries : [];
    const rows = directory.map(device => {
      const inverter = activeTab === "Inverter" ? device as DeviceInverterItem : undefined;
      const battery = activeTab === "Battery" ? device as DeviceBatteryItem : undefined;
      const recordedAt = inverter
        ? deviceTelemetry.inverters.find(row => row.sn === device.sn)?.recordedAt
        : deviceTelemetry.batteries.find(row => row.sn === device.sn)?.recordedAt;
      return [device.sn, device.plantName, inverter?.powerKw ?? battery?.powerKw, battery?.socPercent,
        battery?.voltageV, battery?.maxCellTempC, battery?.minCellTempC, recordedAt].map(value => String(value ?? ""));
    });

    const csvContent =
      "data:text/csv;charset=utf-8," +
      [headers.join(","), ...rows.map(e => e.map(x => `"${x}"`).join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `solis_${activeTab.toLowerCase()}_overview.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const backToDevices = onBackFromPlantDevice ?? (() => setDetailMode(null));
  if (detailMode) {
    const directory = detailMode === "battery" ? batteryCatalog
      : detailMode === "inverter" ? inverterCatalog : [];
    const entry = directory.find(device => device.sn === activeSn);
    const plant = sourcePlant ?? plants.find(item =>
      item.name.trim().toLowerCase() === entry?.plantName.trim().toLowerCase());
    if (plant && (detailMode === "battery" || detailMode === "inverter")) {
      return <SolisRecordedDeviceDetails key={detailMode + ":" + plant.id + ":" + activeSn}
        stationId={plant.id} plantId={plant.id} plantName={plant.name}
        serial={activeSn} kind={detailMode}
        image={detailMode === "battery" ? "/images/battery_default.png" : "/images/inverter_default.png"}
        onBack={backToDevices} />;
    }
    return (
      <section className="space-y-3 rounded-xl border bg-white p-5">
        <button type="button" onClick={backToDevices} className="text-sm font-semibold">← Devices</button>
        <h2 className="text-xl font-semibold capitalize">{detailMode} Details</h2>
        <p className="break-all text-sm">Serial number: {activeSn || "Unavailable"}</p>
        {plant && <p className="text-sm">{plant.name}</p>}
        <p className="text-sm text-slate-600">{plant ? "No recorded readings are available for this device type." : "No verified plant association is available for this serial."}</p>
      </section>
    );
  }

  const toggleSort = (field: string) => {
    if (sortField === field) {
      setSortDir(sortDir === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDir("desc");
    }
  };
  return (
    <div className="noc-screen space-y-3 lg:space-y-5 pt-[212px] animate-in fade-in duration-150 text-slate-800 lg:pt-0">
      {/* ========================================================================= */}
      {/* 1. TOP HEADER: "Device Overview" Title & Refresh Button                   */}
      {/* ========================================================================= */}
      <div className="hidden lg:flex items-center gap-2">
        <h1 className="text-xl font-semibold tracking-tight text-slate-900">Device Overview</h1>
        <button
          onClick={handleRefresh}
          className="p-1.5 rounded-full text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition-colors"
          title="Refresh Device Overview"
        >
          <RotateCcw className={`w-4 h-4 ${isRefreshing ? "animate-spin text-[#10b981]" : ""}`} />
        </button>
      </div>

      <div className="mobile-overview-controls fixed inset-x-0 top-0 z-40 lg:hidden bg-[#f7f9fa] shadow-[0_2px_10px_rgba(15,23,42,0.06)]">
        <div className="flex items-center justify-center border-b border-slate-100 bg-gradient-to-b from-[#e4e6e7] via-[#f7f8f9] to-[#f7f8f9] py-3"><Image src="/logo.png" alt="Power2Go" width={150} height={40} className="h-10 w-auto object-contain" /></div>
        <div className="border-b border-slate-100 bg-white px-3 py-2.5"><div className="relative"><Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input aria-label="Search devices" value={searchSn} onChange={(e) => setSearchSn(e.target.value)} placeholder="Search device, serial number or plant..." className="w-full rounded-xl border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-800 placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none" /></div></div>
        <div className="grid grid-cols-4 gap-3 bg-[#f7f9fa] px-3 py-1">
          {(["Total", "Online", "Alarm", "Offline"] as const).map((status) => (
            <button key={status} onClick={() => setStatusFilter(status)} className={`min-h-14 rounded-xl p-2 flex flex-col items-center justify-center ${statusFilter === status ? "bg-gradient-to-r from-emerald-500 to-green-600 text-white font-bold shadow-md shadow-emerald-500/25" : "bg-white border border-gray-200 text-slate-700"}`}>
              <span className="text-base font-bold font-mono">{deviceStatusCounts[status]}</span>
              <span className="text-[11px] font-medium mt-0.5">{status === "Total" ? "All" : status}</span>
            </button>
          ))}
        </div>
        <div className="flex items-center justify-end gap-2 bg-[#f7f9fa] px-3 py-1.5 relative">
          <div className="relative mr-auto shrink-0" data-device-sort>
            <button type="button" onClick={() => setIsSortOpen((open) => !open)} className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${sortField === "dailyYieldKwh" || sortField === "socPercent" ? "border-emerald-200 bg-emerald-50/50 text-emerald-600" : "border-emerald-200/90 bg-emerald-50/50 text-[#10b981]"}`}>
              <span>{activeTab === "Battery" ? "Sort: Highest SOC" : "Sort: Highest Daily Yield"}</span><ChevronDown className={`h-3.5 w-3.5 transition-transform ${isSortOpen ? "rotate-180" : ""}`} />
            </button>
            {isSortOpen && <div className="absolute right-0 top-full z-50 mt-1 w-56 overflow-hidden rounded-xl border border-gray-100 bg-white py-1.5 text-xs shadow-xl">
              <button type="button" onClick={() => { setSortField(activeTab === "Battery" ? "socPercent" : "dailyYieldKwh"); setSortDir("desc"); setIsSortOpen(false); }} className="block w-full px-3.5 py-2 text-left font-bold text-emerald-600 hover:bg-emerald-50/50">{activeTab === "Battery" ? "Highest SOC" : "Highest Daily Yield"}</button>
            </div>}
          </div>
          <label className="shrink-0 text-[11px] font-semibold text-slate-400">Device type</label>
          <div className="relative shrink-0" data-device-filter>
            <button type="button" onClick={() => setIsDeviceTypeOpen((open) => !open)} className={`flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition-all ${activeTab === "Inverter" ? "border-slate-200 bg-white text-slate-600" : "border-emerald-200 bg-emerald-50 text-emerald-600"}`}>
              <Filter className="h-3.5 w-3.5" /><span>{activeTab}</span><ChevronDown className={`h-3.5 w-3.5 transition-transform ${isDeviceTypeOpen ? "rotate-180" : ""}`} />
            </button>
            {isDeviceTypeOpen && <div className="absolute right-0 top-full z-50 mt-1 w-52 overflow-hidden rounded-xl border border-gray-100 bg-white py-1.5 text-xs shadow-xl">
              {(["Inverter", "Battery", "Datalogger", "EPM", "Grid Cabinet", "Weather Station", "Meter"] as DeviceCategoryTab[]).map((tab) => <button key={tab} type="button" onClick={() => { setActiveTab(tab); if (tab === "Battery" || tab === "Inverter") { setSortField(tab === "Battery" ? "socPercent" : "dailyYieldKwh"); setSortDir("desc"); } setStatusFilter("Total"); setIsDeviceTypeOpen(false); }} className={`block w-full px-3.5 py-2 text-left whitespace-nowrap hover:bg-emerald-50/50 ${activeTab === tab ? "bg-emerald-50/30 font-bold text-emerald-600" : "text-slate-700"}`}>{tab}</button>)}
            </div>}
          </div>
        </div>
      </div>

      {/* ========================================================================= */}
      {/* 3. MAIN TABLE CARD: Device Category Tabs, Status Filter, Search, Table     */}
      {/* Exactly replicating media_1795195322999_3fbd10a1.jpg                     */}
      {/* ========================================================================= */}
      <div className="space-y-3 lg:space-y-5 lg:rounded-3xl lg:border lg:border-slate-200/80 lg:bg-white/95 lg:p-6 lg:shadow-[0_8px_28px_rgba(15,23,42,0.05)]">
        {/* Row A: Category Subtabs */}
        <div className="hidden lg:flex items-center gap-6 border-b border-gray-100 pb-3 overflow-x-auto no-scrollbar">
          {(
            [
              "Inverter",
              "Battery",
              "Datalogger",
              "EPM",
              "Grid Cabinet",
              "Weather Station",
              "Meter",
            ] as DeviceCategoryTab[]
          ).map((tab) => {
            const isActive = activeTab === tab;
            return (
              <button
                key={tab}
                onClick={() => {
                  setActiveTab(tab);
                  if (tab === "Battery" || tab === "Inverter") {
                    setSortField(tab === "Battery" ? "socPercent" : "dailyYieldKwh");
                    setSortDir("desc");
                  }
                  setStatusFilter("Total");
                }}
                className={`text-sm whitespace-nowrap transition-all relative py-1 ${
                  isActive
                    ? "text-[#10b981] font-semibold"
                    : "text-slate-600 hover:text-slate-900 font-normal"
                }`}
              >
                {tab}
                {isActive && (
                  <span className="absolute bottom-[-13px] left-0 right-0 h-[2.5px] bg-[#10b981] rounded-full" />
                )}
              </button>
            );
          })}
        </div>

        {/* Row B: Status Filter Pills & Export Button */}
        <div className="hidden lg:flex items-center justify-between gap-3 flex-wrap pt-1">
          <div className="flex items-center gap-2 flex-wrap">
            {/* Total */}
            <button
              onClick={() => setStatusFilter("Total")}
              className={`text-xs px-3.5 py-1.5 rounded-xl transition-all font-medium ${
                statusFilter === "Total"
                  ? "border border-orange-300 bg-orange-50/70 text-[#10b981] font-semibold shadow-2xs"
                  : "text-slate-600 hover:text-slate-900 hover:bg-slate-50 border border-transparent"
              }`}
            >
              Total ({deviceStatusCounts.Total})
            </button>

          </div>

          {/* Export to CSV Button */}
          <button
            onClick={handleExportCSV}
            className="p-2 rounded-xl border border-gray-200 text-slate-500 hover:text-slate-800 hover:bg-gray-50 shadow-2xs transition-all"
            title="Export Devices to CSV"
          >
            <Download className="w-4 h-4" />
          </button>
        </div>

        {/* Row C: Search & Filter Inputs Bar */}
        <div className="hidden lg:flex rounded-2xl border border-slate-200/80 bg-slate-50/80 p-3.5 flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            {/* Search Input */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Search</span>
              <input
                type="text"
                placeholder="Search SN"
                value={searchSn}
                onChange={(e) => setSearchSn(e.target.value)}
                className="bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs text-slate-700 w-40 sm:w-48 focus:outline-none focus:border-emerald-400 transition-colors placeholder:text-slate-400"
              />
            </div>

            {/* Series Input */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Series</span>
              <input
                type="text"
                placeholder="Please Input"
                value={seriesFilter}
                onChange={(e) => setSeriesFilter(e.target.value)}
                className="bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs text-slate-700 w-36 sm:w-44 focus:outline-none focus:border-emerald-400 transition-colors placeholder:text-slate-400"
              />
            </div>

            {/* Model Number */}
            <div className="flex items-center gap-2">
              <span className="text-xs text-slate-500 font-medium">Model Number</span>
              <input
                type="text"
                placeholder="Input Model"
                value={modelFilter}
                onChange={(e) => setModelFilter(e.target.value)}
                className="bg-white border border-gray-200 rounded-xl px-3 py-1.5 text-xs text-slate-700 w-36 sm:w-44 focus:outline-none focus:border-emerald-400 transition-colors placeholder:text-slate-400"
              />
            </div>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => {}}
              className="px-5 py-1.5 rounded-xl border border-orange-300 bg-[#fff8f2] text-[#10b981] font-medium text-xs hover:bg-orange-50 shadow-2xs transition-all"
            >
              Search
            </button>
            <button
              onClick={() => {
                setSearchSn("");
                setSeriesFilter("");
                setModelFilter("");
                setStatusFilter("Total");
              }}
              className="px-5 py-1.5 rounded-xl border border-gray-200 bg-white text-slate-600 font-medium text-xs hover:bg-gray-50 shadow-2xs transition-all"
            >
              Reset
            </button>
            <button
              onClick={() => setIsExpandedFilters(!isExpandedFilters)}
              className="text-xs text-slate-500 hover:text-slate-800 flex items-center gap-1 font-medium px-1 transition-colors"
            >
              <span>Expand</span>
              <ChevronDown className={`w-3.5 h-3.5 transition-transform ${isExpandedFilters ? "rotate-180" : ""}`} />
            </button>
          </div>
        </div>

        {/* Row D: Table Section */}
        {activeTab === "Inverter" ? (
          /* =================================================================== */
          /* INVERTERS TABLE: Matches media_1795195322999_3fbd10a1.jpg exactly   */
          /* =================================================================== */
          <>
          <div className="device-inverter-mobile-list noc-motion-list lg:hidden space-y-3">
            {filteredInverters.map((inv) => (
              <article key={`mobile-${inv.sn}`} className="bg-white rounded-2xl border border-gray-100 shadow-2xs p-4 cursor-pointer active:scale-[0.99] transition-all hover:border-emerald-200">
                <div className="flex items-center justify-between gap-2 mb-1"><div className="flex min-w-0 items-center gap-2"><span className={`min-h-6 px-2 py-0.5 rounded-md text-[11px] font-semibold tracking-wide ${inv.status === "Online" ? "bg-emerald-50 text-emerald-600 border border-emerald-200" : inv.status === "Alarm" ? "bg-amber-50 text-amber-700 border border-amber-200" : "bg-slate-100 text-slate-600 border border-slate-300"}`}>{inv.status}</span><button onClick={() => { setActiveSn(inv.sn); setDetailMode("inverter"); if (onSelectInverter) onSelectInverter(inv.sn); }} className="truncate text-sm font-semibold text-slate-900 tracking-tight">SN:{inv.sn}</button></div><button onClick={() => { setActiveSn(inv.sn); setDetailMode("inverter"); if (onSelectInverter) onSelectInverter(inv.sn); }} className="shrink-0 text-[11px] font-semibold text-[#059669]">View details <span aria-hidden="true">→</span></button></div>
                <button onClick={() => onSelectPlant ? onSelectPlant(inv.plantId) : onSelectPlantByName?.(inv.plantName)} className="text-[11px] text-slate-500 truncate mb-2.5">{inv.name} · {inv.plantName}</button>
        <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-gray-50"><div className="grid grid-cols-3 gap-2 flex-1"><div><div className="text-sm font-bold text-slate-900 font-mono">{formatReading(deviceTelemetry.inverters.find(row => row.sn === inv.sn)?.powerKw, "kW")}</div><span className="text-[11px] text-slate-500 font-medium">Power</span></div><div><div className="text-sm font-bold text-slate-900 font-mono">{formatReading(inv.dailyYieldKwh, "kWh")}</div><span className="text-[11px] text-slate-500 font-medium">Daily Yield</span></div><div><div className="text-sm font-bold text-slate-900 font-mono">{formatReading(inv.totalYieldMwh, "MWh")}</div><span className="text-[11px] text-slate-500 font-medium">Total Yield</span></div></div><div className="flex w-[72px] flex-shrink-0 flex-col items-end"><div className="relative h-[52px] w-[72px] overflow-hidden rounded-xl border border-slate-200/60 bg-slate-100"><Image src="/STATION_default_normal.png" alt="Plant" fill sizes="72px" className="object-cover" /></div></div></div>
              </article>
            ))}
            {!isFleetLoading && filteredInverters.length === 0 && <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">{fleetError || "No inverter telemetry is available for this selection."}</div>}
          </div>
          <div className="hidden overflow-x-auto lg:block">
            <table className="device-overview-table w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-100 text-slate-500 font-medium">
                  <th className="py-3 px-3">Status</th>
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-slate-900 select-none"
                    onClick={() => toggleSort("name")}
                  >
                    <div className="flex items-center gap-1">
                      <span>Name</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="py-3 px-3">Inverter SN</th>
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-slate-900 select-none"
                    onClick={() => toggleSort("ratedPowerKw")}
                  >
                    <div className="flex items-center gap-1">
                      <span>Rated Power</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-slate-900 select-none"
                    onClick={() => toggleSort("powerKw")}
                  >
                    <div className="flex items-center gap-1">
                      <span>Power</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-slate-900 select-none"
                    onClick={() => toggleSort("dailyYieldKwh")}
                  >
                    <div className="flex items-center gap-1">
                      <span>Daily Yield â“ </span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-slate-900 select-none"
                    onClick={() => toggleSort("totalYieldMwh")}
                  >
                    <div className="flex items-center gap-1">
                      <span>Total Yield</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="py-3 px-3">Plant</th>
                  <th
                    className="py-3 px-3 cursor-pointer hover:text-slate-900 select-none"
                    onClick={() => toggleSort("updateTime")}
                  >
                    <div className="flex items-center gap-1">
                      <span>Update Time</span>
                      <ArrowUpDown className="w-3 h-3 text-slate-400" />
                    </div>
                  </th>
                  <th className="py-3 px-3 text-center">Operation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredInverters.map((inv) => (
                  <tr
                    key={inv.sn}
                    className="hover:bg-slate-50/70 transition-colors group text-slate-700"
                  >
                    {/* Status */}
                    <td data-label="Status" className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span className={`w-2 h-2 rounded-full ${inv.status === "Online" ? "bg-emerald-500" : inv.status === "Alarm" ? "bg-amber-500" : "bg-slate-400"}`} />
                        <span
                          className={`text-xs font-medium ${inv.status === "Online" ? "text-emerald-700" : inv.status === "Alarm" ? "text-amber-700" : "text-slate-500"}`}
                        >
                          {inv.status}
                        </span>
                      </div>
                    </td>

                    {/* Name */}
                    <td data-label="Name" className="py-3.5 px-3 font-medium text-slate-800 whitespace-nowrap">
                      {inv.name}
                    </td>

                    {/* Inverter SN (Clickable -> Opens Inverter Details View) */}
                    <td data-label="Inverter SN" className="py-3.5 px-3 whitespace-nowrap">
                      <button
                        onClick={() => {
                          setActiveSn(inv.sn);
                          setDetailMode("inverter");
                          if (onSelectInverter) onSelectInverter(inv.sn);
                        }}
                        className="text-[#10b981] hover:underline font-mono font-medium flex items-center gap-1 group-hover:text-orange-600 transition-colors"
                        title="Click to view full Inverter Telemetry & Charts"
                      >
                        <span>{inv.sn}</span>
                        <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100 transition-opacity" />
                      </button>
                    </td>

                    {/* Rated Power */}
                    <td data-label="Rated power" className="py-3.5 px-3 whitespace-nowrap font-medium text-slate-600">
                      {formatReading(inv.ratedPowerKw, "kW")}
                    </td>

                    {/* Power */}
                    <td data-label="Power" className="py-3.5 px-3 whitespace-nowrap font-medium text-slate-700">
                      {formatReading(inv.powerKw, "kW")}
                    </td>

                    {/* Daily Yield */}
                    <td data-label="Daily yield" className="py-3.5 px-3 whitespace-nowrap font-medium text-slate-800">
                      {formatReading(inv.dailyYieldKwh, "kWh")}
                    </td>

                    {/* Total Yield */}
                    <td data-label="Total yield" className="py-3.5 px-3 whitespace-nowrap font-medium text-slate-800">
                      {formatReading(inv.totalYieldMwh, "MWh")}
                    </td>

                    {/* Plant (Clickable -> Navigates to Plant) */}
                    <td data-label="Plant" className="py-3.5 px-3 whitespace-nowrap">
                      <button
                        onClick={() => {
                          if (onSelectPlant) onSelectPlant(inv.plantId);
                          else if (onSelectPlantByName) onSelectPlantByName(inv.plantName);
                        }}
                        className="text-[#10b981] hover:underline font-medium transition-colors"
                        title="Navigate to Plant Overview"
                      >
                        {inv.plantName}
                      </button>
                    </td>

                    {/* Update Time */}
                    <td data-label="Update time" className="py-3.5 px-3 whitespace-nowrap text-slate-500 font-mono text-[11px]">
                      {formatRecordedTime(deviceTelemetry.inverters.find(row => row.sn === inv.sn)?.recordedAt)}
                    </td>

                    {/* Operation */}
                    <td data-label="Actions" className="py-3.5 px-3 whitespace-nowrap text-center">
                      <button
                        onClick={() => {
                          setActiveSn(inv.sn);
                          setDetailMode("inverter");
                          if (onSelectInverter) onSelectInverter(inv.sn);
                        }}
                        className="px-3 py-1 rounded-lg border border-gray-200 bg-white text-slate-600 font-medium text-xs hover:border-orange-300 hover:bg-orange-50/50 hover:text-[#10b981] shadow-2xs transition-all"
                      >
                        Operation
                      </button>
                    </td>
                  </tr>
                ))}
                {!isFleetLoading && filteredInverters.length === 0 && <tr><td colSpan={10} className="px-4 py-10 text-center text-slate-500">{fleetError || "No inverter telemetry is available for this selection."}</td></tr>}
              </tbody>
            </table>
          </div>
          </>
        ) : activeTab === "Battery" ? (
          /* =================================================================== */
          /* BATTERIES TABLE                                                     */
          /* =================================================================== */
          <>
          <div className="lg:hidden space-y-3">{filteredBatteries.map((bat) => <article key={`mobile-${bat.sn}`} className="rounded-2xl border border-slate-200/80 bg-white px-3.5 py-3 shadow-[0_4px_14px_rgba(15,23,42,0.05)]"><div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="flex items-center gap-2"><span className={`rounded-md border px-2 py-1 text-xs font-semibold ${bat.status === "Online" ? "border-emerald-200 bg-emerald-50 text-emerald-600" : "border-slate-200 bg-slate-100 text-slate-500"}`}>{bat.status}</span><span className="truncate text-base font-semibold text-slate-950">SN:{bat.sn}</span></div><p className="mt-3 text-sm text-slate-400">{bat.model}</p><p className="mt-1 truncate text-sm text-slate-400">{bat.plantName}</p></div><div className="relative h-12 w-12 shrink-0"><Image src="/images/battery_default.png" alt="Battery" fill sizes="48px" className="object-contain" /></div></div><div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-100 pt-3"><div><p className="text-xl font-semibold text-slate-950">{formatReading(bat.powerKw, "kW")}</p><p className="mt-1 text-xs text-slate-400">Power</p></div><div><p className="text-xl font-semibold text-slate-950">{formatReading(bat.capacityKwh, "kWh")}</p><p className="mt-1 text-xs text-slate-400">Capacity</p></div><div><p className="text-xl font-semibold text-slate-950">{formatReading(bat.socPercent, "%")}</p><p className="mt-1 text-xs text-slate-400">SOC</p></div></div></article>)}</div>
          {!isFleetLoading && filteredBatteries.length === 0 && <div className="rounded-xl border border-slate-200 bg-white p-6 text-center text-sm text-slate-500">{fleetError || "No battery telemetry is available."}</div>}
          <div className="overflow-x-auto">
            <table className="responsive-data-table w-full text-left text-xs">
              <thead>
                <tr className="border-b border-gray-100 text-slate-500 font-medium">
                  <th className="py-3 px-3">Status</th>
                  <th className="py-3 px-3">Battery SN</th>
                  <th className="py-3 px-3 cursor-pointer select-none" onClick={() => toggleSort("socPercent")}>SOC (%) <ArrowUpDown className="inline h-3 w-3 text-slate-400" /></th>
                  <th className="py-3 px-3">Power (kW)</th>
                  <th className="py-3 px-3">Voltage (V)</th>
                  <th className="py-3 px-3">Max Cell Temp (°C)</th>
                  <th className="py-3 px-3">Min Cell Temp (°C)</th>
                  <th className="py-3 px-3">Plant</th>
                  <th className="py-3 px-3 text-center">Operation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filteredBatteries.map((bat) => (
                  <tr key={bat.sn} className="hover:bg-slate-50/70 transition-colors group text-slate-700">
                    <td data-label="Status" className="py-3.5 px-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <span
                          className={`w-2 h-2 rounded-full ${bat.status === "Online" ? "bg-emerald-500" : "bg-slate-400"}`}
                        />
                        <span className="text-xs font-medium">{bat.status}</span>
                      </div>
                    </td>
                    <td data-label="Battery SN" className="py-3.5 px-3 whitespace-nowrap">
                      <button
                        onClick={() => {
                          setActiveSn(bat.sn);
                          setDetailMode("battery");
                          if (onSelectBattery) onSelectBattery(bat.sn);
                        }}
                        className="text-[#10b981] hover:underline font-mono font-medium flex items-center gap-1"
                      >
                        <span>{bat.sn}</span>
                        <ExternalLink className="w-3 h-3 opacity-0 group-hover:opacity-100" />
                      </button>
                    </td>
                    <td data-label="SOC" className="py-3.5 px-3 whitespace-nowrap">
                      <span className="font-semibold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-md">
                        {formatReading(bat.socPercent, "%")}
                      </span>
                    </td>
                    <td data-label="Power" className="py-3.5 px-3 whitespace-nowrap font-medium">{formatReading(bat.powerKw, "kW")}</td>
                    <td data-label="Voltage" className="py-3.5 px-3 whitespace-nowrap font-mono">{formatReading(bat.voltageV, "V")}</td>
                    <td data-label="Max Cell Temp" className="py-3.5 px-3 whitespace-nowrap">{formatReading(bat.maxCellTempC, "°C")}</td>
                    <td data-label="Min Cell Temp" className="py-3.5 px-3 whitespace-nowrap">{formatReading(bat.minCellTempC, "°C")}</td>
                    <td data-label="Plant" className="py-3.5 px-3 whitespace-nowrap">
                      <button
                        onClick={() => {
                          if (onSelectPlant) onSelectPlant(bat.plantId);
                          else if (onSelectPlantByName) onSelectPlantByName(bat.plantName);
                        }}
                        className="text-[#10b981] hover:underline font-medium"
                      >
                        {bat.plantName}
                      </button>
                    </td>
                    <td data-label="Actions" className="py-3.5 px-3 whitespace-nowrap text-center">
                      <button
                        onClick={() => {
                          setActiveSn(bat.sn);
                          setDetailMode("battery");
                          if (onSelectBattery) onSelectBattery(bat.sn);
                        }}
                        className="px-3 py-1 rounded-lg border border-gray-200 bg-white text-slate-600 font-medium text-xs hover:border-orange-300 hover:bg-orange-50/50 hover:text-[#10b981] shadow-2xs transition-all"
                      >
                        Operation
                      </button>
                    </td>
                  </tr>
                ))}
                {!isFleetLoading && filteredBatteries.length === 0 && <tr><td colSpan={9} className="px-4 py-10 text-center text-slate-500">{fleetError || "No battery telemetry is available."}</td></tr>}
              </tbody>
            </table>
          </div>
          </>
        ) : activeTab === "Meter" ? (
          <div className="overflow-x-auto rounded-xl border border-slate-100">
            <div className="border-b border-slate-100 bg-slate-50 px-4 py-3 text-xs text-slate-500">Plant grid readings from recorded inverter telemetry and daily energy. Separate physical meter serial or phase readings are not stored in this data source.</div>
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead><tr className="border-b border-gray-100 text-slate-500"><th className="px-4 py-3">Plant</th><th className="px-4 py-3">Grid Power</th><th className="px-4 py-3">Daily Import</th><th className="px-4 py-3">Daily Export</th><th className="px-4 py-3">Reading Time</th><th className="px-4 py-3">Energy Date</th></tr></thead>
              <tbody className="divide-y divide-gray-50">{gridReadings.map((reading) => <tr key={reading.stationId} className="text-slate-700"><td className="px-4 py-3 font-medium">{reading.plantName || reading.stationId}</td><td className="px-4 py-3">{isFreshReading(reading.recordedAt) ? formatReading(reading.gridPowerKw, "kW") : "—"}</td><td className="px-4 py-3">{formatReading(reading.dailyImportKwh, "kWh")}</td><td className="px-4 py-3">{formatReading(reading.dailyExportKwh, "kWh")}</td><td className="px-4 py-3">{formatRecordedTime(reading.recordedAt)}</td><td className="px-4 py-3">{reading.energyDate ? String(reading.energyDate).slice(0, 10) : "—"}</td></tr>)}
              {!isFleetLoading && gridReadings.length === 0 && <tr><td colSpan={6} className="px-4 py-10 text-center text-slate-500">No plant grid readings are recorded.</td></tr>}</tbody>
            </table>
          </div>
        ) : activeTab === "Datalogger" ? (
          <div className="py-12 text-center text-sm text-slate-500">
            No live {activeTab.toLowerCase()} telemetry source is connected.
          </div>
        ) : (
          /* Empty / Other Devices */
          <div className="py-12 text-center text-slate-400 text-xs">
            No live telemetry source is connected for {activeTab}.
          </div>
        )}

        <div className="flex items-center justify-between text-xs text-slate-500 pt-3 border-t border-gray-100">
          <span>{isFleetLoading ? "Loading device telemetry…" : fleetError || `Showing ${activeTab === "Inverter" ? filteredInverters.length : activeTab === "Battery" ? filteredBatteries.length : 0} devices`}</span>
          <span>Updated from recorded device telemetry</span>
        </div>
      </div>
    </div>
  );
}
