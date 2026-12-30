"use client";

import { useEffect, useMemo, useState } from "react";
import SolisSidebar from "@/components/SolisSidebar";
import SolisTopNav from "@/components/SolisTopNav";
import { Bar, BarChart, CartesianGrid, Legend, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

const cities: Record<string, { lat: number; lon: number; fallback: number }> = {"Abbottabad":{"lat":34.15,"lon":73.21,"fallback":1608},"Bahawalpur":{"lat":29.4,"lon":71.68,"fallback":1717},"Chitral":{"lat":35.85,"lon":71.79,"fallback":1738},"Dera Ghazi Khan":{"lat":30.05,"lon":70.63,"fallback":1676},"Dera Ismail Khan":{"lat":31.83,"lon":70.9,"fallback":1629},"Faisalabad":{"lat":31.42,"lon":73.08,"fallback":1641},"Gilgit":{"lat":35.92,"lon":74.31,"fallback":1775},"Gujranwala":{"lat":32.16,"lon":74.19,"fallback":1597},"Gujrat":{"lat":32.57,"lon":74.08,"fallback":1583},"Gwadar":{"lat":25.13,"lon":62.32,"fallback":1781},"Hyderabad":{"lat":25.4,"lon":68.37,"fallback":1731},"Islamabad":{"lat":33.68,"lon":73.05,"fallback":1598},"Jhang":{"lat":31.27,"lon":72.32,"fallback":1647},"Jhelum":{"lat":32.93,"lon":73.73,"fallback":1591},"Karachi":{"lat":24.86,"lon":67.01,"fallback":1719},"Kasur":{"lat":31.12,"lon":74.45,"fallback":1626},"Kohat":{"lat":33.59,"lon":71.44,"fallback":1597},"Lahore":{"lat":31.55,"lon":74.34,"fallback":1607},"Larkana":{"lat":27.56,"lon":68.21,"fallback":1711},"Mardan":{"lat":34.2,"lon":72.04,"fallback":1596},"Mianwali":{"lat":32.58,"lon":71.54,"fallback":1617},"Mingora (Swat)":{"lat":34.77,"lon":72.36,"fallback":1571},"Mirpur Khas":{"lat":25.53,"lon":69.01,"fallback":1720},"Multan":{"lat":30.2,"lon":71.47,"fallback":1684},"Muzaffarabad":{"lat":34.37,"lon":73.47,"fallback":1565},"Nawabshah":{"lat":26.24,"lon":68.41,"fallback":1739},"Okara":{"lat":30.81,"lon":73.45,"fallback":1648},"Peshawar":{"lat":34.01,"lon":71.58,"fallback":1581},"Quetta":{"lat":30.18,"lon":67,"fallback":1846},"Rahim Yar Khan":{"lat":28.42,"lon":70.3,"fallback":1742},"Rawalpindi":{"lat":33.6,"lon":73.04,"fallback":1601},"Sahiwal":{"lat":30.67,"lon":73.11,"fallback":1661},"Sargodha":{"lat":32.08,"lon":72.67,"fallback":1614},"Sheikhupura":{"lat":31.71,"lon":73.98,"fallback":1619},"Sialkot":{"lat":32.49,"lon":74.53,"fallback":1584},"Skardu":{"lat":35.3,"lon":75.63,"fallback":1895},"Sukkur":{"lat":27.71,"lon":68.85,"fallback":1716},"Turbat":{"lat":26,"lon":63.04,"fallback":1785}};

const INV_SIZES = [3, 4, 5, 6, 8, 10, 12, 15, 20, 25, 30, 40, 50, 60, 80, 100, 125, 150, 200, 250];
const INV_SIZES_CI = [3, 4, 5, 6, 8, 10, 15, 20, 25, 50, 100, 125, 150, 200, 250];
const pickInverterKw = (kwp: number, isCi = false) => (isCi ? INV_SIZES_CI : INV_SIZES).find((s) => s >= kwp / 1.25) ?? Math.ceil(kwp);

const money = (value: number) => `Rs ${(value / 100000).toFixed(value >= 1000000 ? 1 : 2)} lakh`;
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

async function downloadEstimatePdf(
  result: CalcResult,
  city: string,
  systemType: string,
  customerName?: string,
  options?: {
    monthlyUnits?: number;
    rate?: number;
    buyback?: number;
    selfUse?: number;
    battery?: number;
    pvYield?: number;
    seasonalityWeights?: number[];
    net25?: number;
    segment?: "home" | "commercial" | "utility";
    utilityMw?: number;
    utilityTracking?: "fixed" | "tracker";
    coverage?: number;
  }
) {
  const pdf = new jsPDF({ unit: "mm", format: "a4" });
  const navy = [6, 78, 59] as [number, number, number]; // Power2Go dark green
  const orange = [244, 123, 22] as [number, number, number];
  const lightBg = [244, 249, 246] as [number, number, number];
  const pageW = pdf.internal.pageSize.getWidth();
  const pageH = pdf.internal.pageSize.getHeight();
  const refCode = `P2G-${new Date().toISOString().slice(0, 10).replace(/-/g, "")}`;
  const dateStr = new Date().toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" });
  const invKw = pickInverterKw(result.kwp);
  const kwpStr = (Math.floor(result.kwp * 100) / 100).toFixed(2);
  const rateVal = options?.rate ?? 47.69;
  const buybackVal = options?.buyback ?? 8.13;
  const selfUseVal = options?.selfUse ?? (systemType === "hybrid" ? 80 : 50);
  const batteryVal = options?.battery ?? 25;
  const monthlyUnitsVal = options?.monthlyUnits ?? 2500;
  const pvYieldVal = options?.pvYield ?? 1719;
  const weights = options?.seasonalityWeights?.length === 12 ? options.seasonalityWeights : seasonality;
  const totalWeight = weights.reduce((a, b) => a + b, 0);

  let logoDataUrl: string | null = null;
  let logoRatio = 3.5;
  try {
    const res = await fetch("/logo.png");
    if (res.ok) {
      const blob = await res.blob();
      logoDataUrl = await new Promise<string>((resolve) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(String(reader.result || ""));
        reader.readAsDataURL(blob);
      });
      const img = new Image();
      img.src = logoDataUrl;
      await new Promise((r) => { img.onload = r; img.onerror = r; });
      if (img.naturalWidth && img.naturalHeight) {
        logoRatio = img.naturalWidth / img.naturalHeight;
      }
    }
  } catch {
    logoDataUrl = null;
  }

  const drawHeader = (pageNum: number, totalPages: number) => {
    pdf.setFillColor(...orange);
    pdf.rect(0, 24, pageW, 1.2, "F");
    const logoH = 8;
    const logoW = Math.min(38, logoH * logoRatio);
    if (logoDataUrl) {
      pdf.addImage(logoDataUrl, "PNG", 14, 8, logoW, logoH);
    }
    const titleX = logoDataUrl ? 14 + logoW + 6 : 14;
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(15);
    pdf.setTextColor(...navy);
    pdf.text("P2G Solar Calculator", titleX, 11);
    pdf.setFontSize(8.5);
    pdf.setTextColor(...orange);
    const segLabel = options?.segment === "commercial" ? "C&I · COMMERCIAL & INDUSTRIAL" : options?.segment === "utility" ? "UTILITY-SCALE · LCOE SCREENING" : "HOME / RESIDENTIAL";
    pdf.text(`${segLabel}  ·  TENTATIVE ESTIMATE`, titleX, 17.5);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(8);
    pdf.setTextColor(90, 100, 115);
    pdf.text(`Ref. ${refCode}`, pageW - 14, 9, { align: "right" });
    pdf.text(dateStr, pageW - 14, 14, { align: "right" });
    pdf.text("power2go.pk", pageW - 14, 19, { align: "right" });

    // Footer
    pdf.setDrawColor(225, 230, 235);
    pdf.line(14, pageH - 12, pageW - 14, pageH - 12);
    pdf.setFontSize(8);
    pdf.setTextColor(90, 100, 115);
    pdf.text("Power2Go  ·  NOC Solar Calculator  ·  Planning estimate", 14, pageH - 5.5);
    pdf.text(`Page ${pageNum} of ${totalPages}`, pageW - 14, pageH - 5.5, { align: "right" });
  };

  const sectionTitle = (title: string, y: number) => {
    pdf.setFillColor(...orange);
    pdf.rect(14, y - 4, 2, 5.5, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(13.5);
    pdf.setTextColor(...navy);
    pdf.text(title, 18.5, y);
  };

  const totalPages = 10;

  // PAGE 1: Summary, KPIs, Monthly Bill, System at a Glance
  drawHeader(1, totalPages);
  sectionTitle("Summary", 34);
  autoTable(pdf, {
    startY: 38,
    margin: { left: 14, right: 14 },
    body: [
      ["Prepared for", customerName || "—"],
      ["Location", city],
      ["System", `${kwpStr} kWp ${systemType}${systemType === "hybrid" ? ` with ${batteryVal} kWh battery` : ""}: ${result.panels} × 645 W panels, ${invKw} kW inverter, facing south`],
    ],
    theme: "grid",
    styles: { fontSize: 9.5, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: "bold", fillColor: [249, 248, 244], cellWidth: 42 } },
  });

  // 4 KPI Cards
  const cardY = 69;
  const cardW = (pageW - 28 - 6) / 2;
  const seg = options?.segment ?? "home";
  const isCi = seg === "commercial";
  const isUtil = seg === "utility";
  const utilMw = options?.utilityMw ?? 50;
  const utilTrack = options?.utilityTracking ?? "fixed";
  const lcoeCents = ((result.cost / 276.17 * 0.11017 + result.kwp * (utilTrack === "tracker" ? 12 : 10.95)) / (result.annualGeneration * 0.9715)) * 100;
  const cards = isUtil
    ? [
        ["PLANT SIZE", `${(result.kwp / 1000).toFixed(1)} MWp`, `${utilMw} MWac at DC/AC 1.3, ${number(result.panels)} panels`],
        ["ENERGY PER YEAR", `${(result.annualGeneration / 1e6).toFixed(1)} GWh`, `capacity factor ${((result.annualGeneration / (utilMw * 1000 * 8760)) * 100).toFixed(1)}%`],
        ["CAPITAL COST", `USD ${(result.cost / (276.17 * 1e6)).toFixed(1)} m`, `Rs ${number(result.cost / 1e7)} cr (${utilTrack === "tracker" ? "USD 650/kW" : "USD 600/kW"})`],
        ["LCOE (10% WACC)", `${lcoeCents.toFixed(2)} ¢/kWh`, `Rs ${((lcoeCents / 100) * 276.17).toFixed(2)} per unit`],
      ]
    : isCi
      ? [
          ["PLANT SIZE", `${result.kwp.toFixed(1)} kWp`, `${result.panels} × 645 W panels, ${invKw} kWac inverter`],
          ["UNITS PER YEAR", `${number(result.annualGeneration)} kWh`, `about ${number(result.annualGeneration / 12)} a month, ${Math.round(pvYieldVal * 0.95)} per kWp`],
          ["TURNKEY EPC COST", money(result.cost), `range ${money(result.kwp * 78000)} to ${money(result.kwp * 110000)}`],
          ["SIMPLE PAYBACK", `${result.payback.toFixed(1)} yrs`, `range ${((result.kwp * 78000) / result.saving).toFixed(1)} to ${((result.kwp * 110000) / result.saving).toFixed(1)} years`],
        ]
      : [
          ["SYSTEM SIZE", `${kwpStr} kWp`, `${result.panels} panels, ${invKw} kW inverter${systemType === "hybrid" ? `, ${batteryVal} kWh battery` : ""}`],
          ["SOLAR UNITS PER YEAR", `${number(result.annualGeneration)} kWh`, `about ${number(result.annualGeneration / 12)} a month, ${Math.round(pvYieldVal * 0.95)} per kWp`],
          ["TENTATIVE COST", money(result.cost), `range ${money(result.cost * 0.9055)} to ${money(result.cost * 1.23)}`],
          ["SIMPLE PAYBACK", `${result.payback.toFixed(1)} yrs`, `range ${((result.cost * 0.9055) / result.saving).toFixed(1)} to ${((result.cost * 1.23) / result.saving).toFixed(1)} years`],
        ];
  cards.forEach(([label, val, sub], idx) => {
    const col = idx % 2;
    const row = Math.floor(idx / 2);
    const cx = 14 + col * (cardW + 6);
    const cy = cardY + row * 24;
    pdf.setFillColor(...lightBg);
    pdf.roundedRect(cx, cy, cardW, 21, 1.5, 1.5, "F");
    pdf.setFillColor(...orange);
    pdf.rect(cx, cy, 1.5, 21, "F");
    pdf.setFont("helvetica", "bold");
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 110, 125);
    pdf.text(label, cx + 4.5, cy + 5.5);
    pdf.setFontSize(14);
    pdf.setTextColor(...navy);
    pdf.text(val, cx + 4.5, cy + 12.5);
    pdf.setFont("helvetica", "normal");
    pdf.setFontSize(7.5);
    pdf.setTextColor(100, 110, 125);
    pdf.text(sub, cx + 4.5, cy + 18);
  });

  // Your electricity bill
  sectionTitle("Your electricity bill", 126);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8);
  pdf.setTextColor(90, 100, 115);
  pdf.text("Energy charge only, before taxes and fixed charges. Exports credited at the buyback rate.", 14, 131.5);
  const billWithout = monthlyUnitsVal * rateVal;
  const monthlySaving = result.saving / 12;
  const billWith = Math.max(0, billWithout - monthlySaving);
  const barMaxW = 95;
  const bars = [
    { label: "Without solar", val: billWithout, color: navy, y: 138 },
    { label: "With solar (first-year average)", val: billWith, color: orange, y: 147 },
    { label: "Monthly saving", val: monthlySaving, color: [22, 130, 70] as [number, number, number], y: 156 },
  ];
  bars.forEach((b) => {
    pdf.setFont("helvetica", b.label === "Without solar" ? "normal" : "bold");
    pdf.setFontSize(8);
    pdf.setTextColor(...navy);
    pdf.text(b.label, 62, b.y + 3.5, { align: "right" });
    const w = Math.max(3, (b.val / Math.max(1, billWithout)) * barMaxW);
    pdf.setFillColor(...b.color);
    pdf.roundedRect(65, b.y, w, 5, 1, 1, "F");
    pdf.text(`Rs ${number(b.val)}`, 67 + w, b.y + 3.5);
  });

  // System at a glance
  sectionTitle("System at a glance", 172);
  autoTable(pdf, {
    startY: 176,
    margin: { left: 14, right: 14 },
    body: [
      ["Sized for", `${number(monthlyUnitsVal)} units a month, ${options?.coverage ?? (isCi ? 40 : 100)}% covered by solar`],
      ["Electricity rate", `Rs ${rateVal.toFixed(2)} per unit`],
      ["Grid buyback", `Rs ${buybackVal.toFixed(2)} per exported unit`],
      ["Used in the home", `${selfUseVal}% of solar (the rest is exported)`],
      ["Extra loss", "5% for dust, heat and shade on top of PVGIS's 14%"],
      ["Net gain over 25 years", `Rs ${((options?.net25 ?? (result.saving * 25 * 0.9 - result.cost)) / 10000000).toFixed(2)} cr`],
    ],
    theme: "grid",
    styles: { fontSize: 9.5, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: "bold", fillColor: [249, 248, 244], cellWidth: 48 } },
  });

  // PAGE 2: Monthly Energy Chart & Table
  pdf.addPage();
  drawHeader(2, totalPages);
  sectionTitle("Energy: what the system produces", 34);
  pdf.setFillColor(...navy); pdf.rect(14, 38, 4, 3, "F");
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(7.5); pdf.setTextColor(80, 90, 105);
  pdf.text("Used on site", 20, 40.5);
  pdf.setFillColor(...orange); pdf.rect(45, 38, 4, 3, "F");
  pdf.text("Exported", 51, 40.5);
  const monthlyRows = monthNames.map((month, index) => {
    const generated = (result.annualGeneration * weights[index]) / totalWeight;
    const used = generated * (selfUseVal / 100);
    const exported = generated - used;
    const saving = used * rateVal + exported * buybackVal;
    return { month, generated, used, exported, saving };
  });
  const maxGen = Math.max(...monthlyRows.map((m) => m.generated), 1);
  const chartX = 22;
  const chartY = 44;
  const chartW = pageW - 36;
  const chartH = 52;
  monthlyRows.forEach((m, i) => {
    const bw = (chartW / 12) * 0.65;
    const bx = chartX + i * (chartW / 12) + 2;
    const totalH = (m.generated / maxGen) * chartH;
    const usedH = (m.used / maxGen) * chartH;
    pdf.setFillColor(...navy);
    pdf.rect(bx, chartY + chartH - usedH, bw, usedH, "F");
    pdf.setFillColor(...orange);
    pdf.rect(bx, chartY + chartH - totalH, bw, totalH - usedH, "F");
    pdf.setFontSize(6.5);
    pdf.setTextColor(80, 90, 105);
    pdf.text(m.month, bx + bw / 2, chartY + chartH + 4, { align: "center" });
    pdf.text(number(m.generated), bx + bw / 2, chartY + chartH - totalH - 1.5, { align: "center" });
  });

  autoTable(pdf, {
    startY: 108,
    margin: { left: 14, right: 14 },
    head: [["Month", "Generated kWh", "Used kWh", "Exported kWh", "Saving Rs"]],
    body: [
      ...monthlyRows.map((m) => [m.month, number(m.generated), number(m.used), number(m.exported), number(m.saving)]),
      ["Year", number(result.annualGeneration), number(result.used), number(result.exported), number(result.saving)],
    ],
    theme: "striped",
    headStyles: { fillColor: navy, textColor: [255, 255, 255] },
    styles: { fontSize: 9.5, cellPadding: 2.6 },
  });
  const p2Y = ((pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 220) + 6;
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(8.5); pdf.setTextColor(100, 110, 125);
  pdf.text(`Source: PVGIS 5.3 · System losses: 14% PVGIS baseline + 5% extra loss · Self-use: ${selfUseVal}%`, 14, p2Y);

  // PAGE 3: Single-line diagram
  pdf.addPage();
  drawHeader(3, totalPages);
  sectionTitle("System design: single-line diagram", 34);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  pdf.setTextColor(90, 100, 115);
  pdf.text(`How the parts connect, from the panels to the DISCO grid. Ratings are calculated for this ${isCi ? "plant" : "system"}.`, 14, 40);
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(10);
  pdf.setTextColor(...navy);
  pdf.text(`Single-line diagram: ${isCi ? "on-grid C&I" : systemType} solar system`, 14, 49);
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(7.5);
  pdf.setTextColor(100, 110, 125);
  pdf.text("Simplified, not to scale. Symbols after IEC 60617. For a licensed engineer's final design.", 14, 54);

  pdf.setDrawColor(...navy);
  pdf.setLineWidth(0.5);
  const sldY = 84;
  const is1Ph = invKw <= 5;
  const dcIsoLabel = invKw > 5 ? "1000 V DC, 20 A" : "600 V DC, 20 A";
  const acBrkLabel = invKw <= 4 ? "25 A 2P" : invKw <= 5 ? "32 A 2P" : "100 A 4P";
  const sldStrings = result.panels > 15 ? Math.ceil(result.panels / 15) : 1;

  // PV Array
  pdf.rect(16, sldY - 8, 18, 16);
  pdf.line(16, sldY + 8, 34, sldY - 8);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(7); pdf.setTextColor(...navy);
  pdf.text(`PV array ${kwpStr} kWp`, 25, sldY + 13, { align: "center" });
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(6.5); pdf.setTextColor(100, 110, 125);
  pdf.text(`${sldStrings} ${sldStrings === 1 ? "string" : "strings"} × ${Math.ceil(result.panels / sldStrings)} panels`, 25, sldY + 17, { align: "center" });

  // DC Isolator + DC SPD
  pdf.line(34, sldY, 44, sldY);
  pdf.line(44, sldY, 52, sldY - 4);
  pdf.line(52, sldY, 64, sldY);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(7); pdf.setTextColor(...navy);
  pdf.text("DC isolator", 47, sldY - 7, { align: "center" });
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(6.2); pdf.setTextColor(100, 110, 125);
  pdf.text(dcIsoLabel, 45, sldY + 6, { align: "center" });
  // DC SPD
  pdf.line(59, sldY, 59, sldY + 8);
  pdf.setDrawColor(...orange);
  pdf.rect(56.5, sldY + 8, 5, 7);
  pdf.setDrawColor(...navy);
  pdf.text("DC SPD", 59, sldY + 20, { align: "center" });

  // Inverter
  pdf.rect(64, sldY - 9, 18, 18);
  pdf.line(64, sldY + 9, 82, sldY - 9);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(8); pdf.setTextColor(...navy);
  pdf.text("=", 68, sldY - 3);
  pdf.text("~", 77, sldY + 6);
  pdf.setFontSize(7);
  pdf.text(`${invKw} kW inverter`, 73, sldY - 15, { align: "center" });
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(6.5); pdf.setTextColor(100, 110, 125);
  pdf.text(is1Ph ? "1-phase 230 V" : "3-phase 400 V", 73, sldY - 11, { align: "center" });

  // AC Breaker + AC SPD
  pdf.line(82, sldY, 92, sldY);
  pdf.line(92, sldY, 100, sldY - 4);
  pdf.line(100, sldY, 112, sldY);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(7); pdf.setTextColor(...navy);
  pdf.text("AC breaker", 96, sldY - 7, { align: "center" });
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(6.5); pdf.setTextColor(100, 110, 125);
  pdf.text(acBrkLabel, 96, sldY + 8, { align: "center" });
  pdf.line(106, sldY, 106, sldY + 8);
  pdf.setDrawColor(...orange);
  pdf.rect(103.5, sldY + 8, 5, 7);
  pdf.setDrawColor(...navy);
  pdf.text("AC SPD", 106, sldY + 20, { align: "center" });

  // Distribution board / Main LT panel
  pdf.rect(112, sldY - 8, 20, 16);
  pdf.line(115, sldY - 3, 129, sldY - 3);
  pdf.line(115, sldY, 129, sldY);
  pdf.line(115, sldY + 3, 129, sldY + 3);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(7); pdf.setTextColor(...navy);
  pdf.text(isCi ? "Main LT panel" : "Distribution board", 122, sldY - 11, { align: "center" });
  pdf.line(122, sldY + 8, 122, sldY + 16);
  pdf.line(120.5, sldY + 14, 122, sldY + 16);
  pdf.line(123.5, sldY + 14, 122, sldY + 16);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(6.5); pdf.setTextColor(100, 110, 125);
  pdf.text(isCi ? "Plant loads" : "Home loads", 122, sldY + 21, { align: "center" });

  // Net meter
  pdf.line(132, sldY, 146, sldY);
  pdf.circle(152, sldY, 6);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(7); pdf.setTextColor(...navy);
  pdf.text("kWh", 152, sldY + 1, { align: "center" });
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(6.5); pdf.setTextColor(100, 110, 125);
  pdf.text("Net meter (DISCO)", 152, sldY + 11, { align: "center" });

  // Main switch + DISCO grid
  pdf.line(158, sldY, 168, sldY);
  pdf.line(168, sldY, 175, sldY - 4);
  pdf.line(175, sldY, 184, sldY);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(7); pdf.setTextColor(...navy);
  pdf.text("Main switch", 171, sldY - 7, { align: "center" });
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(6.5); pdf.setTextColor(100, 110, 125);
  pdf.text("DISCO side", 171, sldY + 8, { align: "center" });

  // Grid tower
  pdf.line(185, sldY + 6, 188, sldY - 8);
  pdf.line(191, sldY + 6, 188, sldY - 8);
  pdf.line(185, sldY - 2, 191, sldY - 2);
  pdf.setFont("helvetica", "bold"); pdf.setFontSize(7); pdf.setTextColor(...navy);
  pdf.text("DISCO grid", 188, sldY + 11, { align: "center" });
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(6.5); pdf.setTextColor(100, 110, 125);
  pdf.text(is1Ph ? "230 V, 50 Hz" : "400 V, 50 Hz", 188, sldY + 15, { align: "center" });

  if (systemType === "hybrid" && !isCi) {
    pdf.line(73, sldY + 9, 73, sldY + 30);
    pdf.rect(64, sldY + 30, 18, 11);
    pdf.setFont("helvetica", "bold"); pdf.setFontSize(7); pdf.setTextColor(...navy);
    pdf.text(`Battery ${batteryVal} kWh`, 73, sldY + 46, { align: "center" });
  }
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(8.5); pdf.setTextColor(100, 110, 125);
  pdf.text("DC side: panels to inverter. AC side: inverter to grid. Ratings computed for this design; module LONGi LR7-72HVH-645M (example 645 W module). Simplified, not to scale. Final design must be confirmed by a licensed engineer.", 14, 145, { maxWidth: pageW - 28 });

  // PAGE 4: String Design & Protection
  pdf.addPage();
  drawHeader(4, totalPages);
  sectionTitle("String design", 34);
  const numStrings = result.panels > 15 ? Math.ceil(result.panels / 15) : 1;
  const panelsPerString = Math.ceil(result.panels / numStrings);
  autoTable(pdf, {
    startY: 38,
    margin: { left: 14, right: 14 },
    body: [
      ["Panel", "LONGi LR7-72HVH-645M (example 645 W module)"],
      ["Strings", numStrings === 1 ? `1 string of ${result.panels} panels (${result.panels} panels in total)` : `${numStrings} strings of ${panelsPerString - 1}-${panelsPerString} panels (${result.panels} panels in total)`],
      ["String voltage, cold morning", `${Math.round(panelsPerString * 57)} V (inverter limit ${invKw <= 5 ? "600 V" : "1100 V"})`],
      ["String voltage, hot noon", `${Math.round(panelsPerString * 36.7)} V (MPPT window ${invKw <= 5 ? "40-560 V" : "140-1000 V"})`],
      ["String current (Imp / Isc)", "14.51 A / 15.21 A per string, 1 string per MPPT"],
      ["Inverter", `${invKw} kW ${systemType} ${invKw <= 5 ? "single-phase" : "three-phase"} string inverter`],
    ],
    theme: "grid",
    styles: { fontSize: 9.5, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: "bold", fillColor: [249, 248, 244], cellWidth: 55 }, 1: { halign: "right" } },
  });

  const protY = ((pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 100) + 12;
  sectionTitle("Protection and metering", protY);
  autoTable(pdf, {
    startY: protY + 4,
    margin: { left: 14, right: 14 },
    body: [
      ["DC isolator (per MPPT input)", invKw <= 5 ? "600 V DC, 20 A" : "1000 V DC, 20 A"],
      ["DC surge protection", invKw <= 5 ? "Type 2 DC, Ucpv >= 350 V" : "Type 2 DC, Ucpv >= 900 V"],
      ["AC breaker (per inverter)", invKw <= 4 ? "25 A, 2-pole" : invKw <= 5 ? "32 A, 2-pole" : "32 A, 4-pole"],
      ["AC surge protection", "Type 2 AC, 275 V (L-N)"],
      ...(systemType === "hybrid" ? [["Battery", `${batteryVal.toFixed(1)} kWh lithium (LFP), DC breaker per battery datasheet`]] : []),
      ["Earthing", "Frame, structure and inverter bonded to an earth pit; lightning protection per IEC 62305"],
      ["Metering", "Bidirectional (net) meter installed by the DISCO"],
    ],
    theme: "grid",
    styles: { fontSize: 9.5, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: "bold", fillColor: [249, 248, 244], cellWidth: 55 }, 1: { halign: "right" } },
  });
  const p4Y = ((pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 190) + 8;
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(8.5); pdf.setTextColor(100, 110, 125);
  pdf.text("Design rules: lowest ambient -5 °C in the plains and -20 °C in mountain cities, hottest cell 70 °C (design assumptions); string length kept below the inverter's maximum DC voltage at coldest Voc and above its MPPT minimum at hottest Vmp; DC devices sized at 1.25 × Isc and AC breakers at 1.25 × rated current (IEC 62548 / IEC 60364-7-712). A licensed engineer must confirm the final design.", 14, p4Y, { maxWidth: pageW - 28 });

  // PAGE 5: Panel layout
  pdf.addPage();
  drawHeader(5, totalPages);
  sectionTitle("Panel layout", 34);
  const pdfMaxCols = result.panels > 20 ? 14 : 4;
  const cols = Math.min(pdfMaxCols, result.panels);
  const rowsCount = Math.ceil(result.panels / pdfMaxCols);
  const pdfWidthM = (cols * 1.15).toFixed(1);
  const pdfHeightM = (rowsCount === 1 ? 2.1 : (rowsCount - 1) * 3.38 + 2.1).toFixed(1);
  const pdfAreaM2 = Math.round(Number(pdfWidthM) * Number(pdfHeightM));
  pdf.setFont("helvetica", "normal");
  pdf.setFontSize(8.5);
  pdf.setTextColor(90, 100, 115);
  pdf.text(`${result.panels} panels in ${rowsCount} ${rowsCount === 1 ? "row" : "rows"} of up to ${pdfMaxCols}. Array about ${pdfWidthM} × ${pdfHeightM} m (${pdfAreaM2} m²). Panel 2,382 × 1,134 mm (645 W module).`, 14, 40);
  const pW = 12;
  const pH = 20;
  const gapY = 8;
  const boxW = cols * (pW + 1.5) + 2;
  const boxH = rowsCount * pH + Math.max(0, rowsCount - 1) * gapY + 3;
  pdf.setFillColor(245, 241, 232);
  pdf.setDrawColor(203, 213, 225);
  pdf.rect(24, 50, boxW, boxH, "FD");
  for (let i = 0; i < result.panels; i++) {
    const r = Math.floor(i / pdfMaxCols);
    const c = i % pdfMaxCols;
    pdf.setFillColor(...navy);
    pdf.rect(25.5 + c * (pW + 1.5), 51.5 + r * (pH + gapY), pW, pH, "F");
  }
  pdf.setFont("helvetica", "bold");
  pdf.setFontSize(8);
  pdf.setTextColor(...navy);
  pdf.text(`${pdfHeightM} m`, 19, 50 + boxH / 2, { align: "center" });
  pdf.text(`${pdfWidthM} m`, 24 + boxW / 2, 50 + boxH + 5, { align: "center" });
  pdf.setFont("helvetica", "normal");
  pdf.setTextColor(90, 100, 115);
  pdf.text(`Row pitch 3.38 m · area ${pdfAreaM2} m² (${number(pdfAreaM2 * 10.764)} sq ft)`, 24, 50 + boxH + 11);
  pdf.setFont("helvetica", "bold");
  pdf.setTextColor(...orange);
  pdf.text("South-facing (panels face this way)", 24, 50 + boxH + 16);
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(8.5); pdf.setTextColor(100, 110, 125);
  pdf.text("Actual setbacks, walkways, obstacles, shading and structural conditions must be checked on site. Panel 2,382 × 1,134 mm, the common format for 620–670 W modules. Rows spaced so the row in front casts no shadow at solar noon on 21 December (design rule); east-west pairs at 15° with a 0.6 m walkway between pairs.", 24, 50 + boxH + 22, { maxWidth: pageW - 38 });

  // PAGE 6: Cost Breakdown
  pdf.addPage();
  drawHeader(6, totalPages);
  sectionTitle("Cost breakdown (Rs)", 34);
  const pCost = result.kwp * 41200;
  const sCost = result.kwp * 22000;
  const iCost = invKw * (systemType === "hybrid" ? 33300 : 20000);
  const bCost = systemType === "hybrid" ? batteryVal * 50000 : 0;
  const balCost = result.kwp * 21900;
  const costRows = isUtil
    ? [
        ["Utility PV plant capex", `USD ${((result.kwp * (utilTrack === "tracker" ? 650 : 600)) / 1e6).toFixed(2)} m`, `Rs ${number(result.cost)}`, `USD ${utilTrack === "tracker" ? 650 : 600}/kWp`],
        ["Annual O&M", `USD ${number(result.kwp * (utilTrack === "tracker" ? 12 : 10.95))}/yr`, `Rs ${number(result.kwp * (utilTrack === "tracker" ? 12 : 10.95) * 276.17)}/yr`, `USD ${utilTrack === "tracker" ? 12 : 10.95}/kWp/yr`],
      ]
    : isCi
      ? [
          [`Turnkey EPC (${result.kwp.toFixed(1)} kWp)`, number(result.kwp * 78000), number(result.cost), number(result.kwp * 110000)],
          ["Annual O&M (1.6%)", number(result.kwp * 78000 * 0.016), number(result.cost * 0.016), number(result.kwp * 110000 * 0.016)],
        ]
      : [
          [`Solar panels (${result.panels} × 645 W)`, number(result.kwp * 38000), number(pCost), number(result.kwp * 50000)],
          ["Elevated structure", number(sCost), number(sCost), number(sCost)],
          [`${systemType === "hybrid" ? "Hybrid" : "On-grid"} inverter (${invKw} kW)`, number(invKw * (systemType === "hybrid" ? 24000 : 14000)), number(iCost), number(invKw * (systemType === "hybrid" ? 49000 : 26000))],
          ...(systemType === "hybrid" ? [[`Lithium battery (${batteryVal} kWh)`, number(batteryVal * 45000), number(bCost), number(batteryVal * 65000)]] : []),
          ["Cables, switchgear, installation", number(balCost), number(balCost), number(balCost)],
          ["Earthing and transport", "50,000", "50,000", "50,000"],
          [
            "Total",
            number(result.kwp * 38000 + sCost + invKw * (systemType === "hybrid" ? 24000 : 14000) + (systemType === "hybrid" ? batteryVal * 45000 : 0) + balCost + 50000),
            number(result.cost),
            number(result.kwp * 50000 + sCost + invKw * (systemType === "hybrid" ? 49000 : 26000) + (systemType === "hybrid" ? batteryVal * 65000 : 0) + balCost + 50000),
          ],
        ];
  autoTable(pdf, {
    startY: 38,
    margin: { left: 14, right: 14 },
    head: [["Item", "Low", "Typical", "High"]],
    body: costRows,
    theme: "striped",
    headStyles: { fillColor: navy, textColor: [255, 255, 255] },
    styles: { fontSize: 9.5, cellPadding: 3 },
  });

  // PAGE 7: 25-year Cash Flow
  pdf.addPage();
  drawHeader(7, totalPages);
  sectionTitle("25-year cash flow (Rs, typical cost)", 34);
  const cfChartX = 18;
  const cfChartY = 44;
  const cfChartW = pageW - 36;
  const cfChartH = 48;
  const cfAll = Array.from({ length: 26 }, (_, yr) => {
    const sav = yr === 0 ? 0 : result.saving * Math.pow(0.996, yr - 1);
    const rep = yr === 12 ? invKw * 14000 : 0;
    return yr === 0 ? -result.cost : sav * yr - rep - result.cost;
  });
  const cfMax = Math.max(result.cost, ...cfAll.map((v) => Math.abs(v)), 1);
  const zeroY = cfChartY + cfChartH * 0.75;
  pdf.setDrawColor(180, 190, 200);
  pdf.line(cfChartX, zeroY, cfChartX + cfChartW, zeroY);
  cfAll.forEach((val, idx) => {
    const bw = (cfChartW / 26) * 0.7;
    const bx = cfChartX + idx * (cfChartW / 26) + 1;
    const bh = (Math.abs(val) / cfMax) * (cfChartH * 0.72);
    pdf.setFillColor(...(val >= 0 ? orange : navy));
    if (val >= 0) {
      pdf.rect(bx, zeroY - bh, bw, bh, "F");
    } else {
      pdf.rect(bx, zeroY, bw, bh * 0.35, "F");
    }
  });
  const cfRows = [0, 1, 5, 10, 12, 15, 20, 25].map((yr) => {
    const omYr = isCi ? result.cost * 0.016 : 0;
    const grossSav = yr === 0 ? 0 : (result.saving + omYr) * (isCi || isUtil ? 1 : 0.99) * Math.pow(isUtil ? 0.995 : 0.996, yr - 1);
    const sav = yr === 0 ? 0 : grossSav - omYr;
    const rep = yr === 12 && !isUtil ? invKw * 14000 : 0;
    const cum = yr === 0 ? -result.cost : cfAll[yr];
    return [String(yr), yr === 0 ? "—" : number(sav), rep ? `-${number(rep)}` : "—", number(cum)];
  });
  autoTable(pdf, {
    startY: 102,
    margin: { left: 14, right: 14 },
    head: [["Year", "Net annual saving", "Replacement", "Cumulative net"]],
    body: cfRows,
    theme: "striped",
    headStyles: { fillColor: navy, textColor: [255, 255, 255] },
    styles: { fontSize: 9.5, cellPadding: 3 },
  });

  // PAGE 8: Bill of Quantities
  pdf.addPage();
  drawHeader(8, totalPages);
  sectionTitle("Bill of quantities (tentative)", 34);
  const boqS = result.kwp / 6.45;
  autoTable(pdf, {
    startY: 38,
    margin: { left: 14, right: 14 },
    head: isCi ? [["#", "Item", "Specification", "Qty", "Included"]] : [["#", "Item", "Specification", "Qty", "Amount (Rs)"]],
    body: [
      ["1", "PV modules", "Tier-1 bifacial, 645 W", `${result.panels} Nos`, isCi ? "Turnkey EPC" : number(pCost)],
      ["2", "Mounting structure", "Elevated steel structure", `${kwpStr} kWp`, isCi ? "Turnkey EPC" : number(sCost)],
      ["3", `${systemType === "hybrid" ? "Hybrid" : "On-grid"} inverter`, `${invKw} kW, 2 MPPT`, "1 Nos", isCi ? "Turnkey EPC" : number(iCost)],
      ...(systemType === "hybrid" && !isCi ? [["3b", "Lithium battery", `LiFePO4 ${batteryVal} kWh`, `${batteryVal} kWh`, number(bCost)]] : []),
      ["4", "DC & AC cables", "4 mm² tinned-copper PV & AC cable", "1 lot", isCi ? "Turnkey EPC" : number(35000 * boqS)],
      ["5", "DC & AC protection", "Isolators, Type 2 SPDs, breakers", "1 lot", isCi ? "Turnkey EPC" : number(28000 * boqS)],
      ["6", "Consumables", "Conduit, ducts, bolts, ties", "1 lot", isCi ? "Turnkey EPC" : number(18000 * boqS)],
      ["7", "Earthing & transport", "Copper rod pit + site delivery", "1 job", isCi ? "Turnkey EPC" : "50,000"],
      ["8", "Installation", "Design, installation & commissioning", "1 job", isCi ? "Turnkey EPC" : number(60000 * boqS)],
      ["9", "Net metering", "Bidirectional meter & DISCO application", "1 job", "by DISCO"],
      ["", isCi ? "Turnkey EPC total" : "Total (typical)", "", "", `Rs ${number(result.cost)}`],
    ],
    theme: "striped",
    headStyles: { fillColor: navy, textColor: [255, 255, 255] },
    styles: { fontSize: 9, cellPadding: 2.5 },
  });

  // PAGE 9: Compare layouts & On-grid vs hybrid
  pdf.addPage();
  drawHeader(9, totalPages);
  sectionTitle("Compare panel layouts", 34);
  autoTable(pdf, {
    startY: 38,
    margin: { left: 14, right: 14 },
    head: [["Layout", "Size", "Units/yr", "Area", "Typical cost", "Payback"]],
    body: isCi
      ? [
          ["South, best tilt (chosen)", `${result.kwp.toFixed(1)} kWp`, number(result.annualGeneration), `${Math.round(result.kwp / 0.155)} m²`, money(result.cost), `${result.payback.toFixed(1)} yrs`],
          ["South, 10° tilt", `${result.kwp.toFixed(1)} kWp`, number(result.annualGeneration * 0.9568), `${Math.round(result.kwp / 0.161)} m²`, money(result.cost), `${(result.payback * 1.071).toFixed(1)} yrs`],
          ["East-west, 15°", `${result.kwp.toFixed(1)} kWp`, number(result.annualGeneration * 0.8819), `${Math.round(result.kwp / 0.242)} m²`, money(result.cost), `${(result.payback * 1.143).toFixed(1)} yrs`],
        ]
      : [
          ["South, best tilt (chosen)", `${kwpStr} kWp`, number(result.annualGeneration), `${Math.round(result.kwp * 6.79)} m²`, money(result.cost), `${result.payback.toFixed(1)} yrs`],
          ["South, 10° tilt", `${(Math.ceil((result.kwp / 0.967) / 0.645) * 0.645).toFixed(2)} kWp`, number(result.annualGeneration * 0.98995), `${Math.round(result.kwp * 5.988)} m²`, money(result.cost * 1.0645), `${(result.payback * 1.071).toFixed(1)} yrs`],
          ["East-west, 15°", `${(Math.ceil((result.kwp / 0.879) / 0.645) * 0.645).toFixed(2)} kWp`, number(result.annualGeneration * 1.00357), `${Math.round(result.kwp * 5.453)} m²`, money(result.cost * 1.1146), `${(result.payback * 1.107).toFixed(1)} yrs`],
        ],
    theme: "striped",
    headStyles: { fillColor: navy, textColor: [255, 255, 255] },
    styles: { fontSize: 9.5, cellPadding: 3 },
  });

  const onGridCost = pCost + sCost + invKw * 20000 + balCost + 50000;
  const onGridSav = result.annualGeneration * 0.5 * rateVal + result.annualGeneration * 0.5 * buybackVal;
  const hybridCost = pCost + sCost + invKw * 33300 + balCost + 50000 + batteryVal * 50000;
  const hybridSav = result.annualGeneration * 0.8 * rateVal + result.annualGeneration * 0.2 * buybackVal;
  const ogY = ((pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 90) + 12;
  sectionTitle("On-grid or hybrid?", ogY);
  autoTable(pdf, {
    startY: ogY + 4,
    margin: { left: 14, right: 14 },
    head: [["System", "Typical cost", "Yearly saving", "Payback", "Backup"]],
    body: [
      ["On-grid", money(onGridCost), `Rs ${number(onGridSav)}`, `${(onGridCost / onGridSav).toFixed(1)} yrs`, "None: switches off when grid fails"],
      [`Hybrid + ${batteryVal} kWh`, money(hybridCost), `Rs ${number(hybridSav)}`, `${(hybridCost / hybridSav).toFixed(1)} yrs`, `${batteryVal} kWh battery (~${(batteryVal * 0.9).toFixed(1)} kWh usable)`],
    ],
    theme: "striped",
    headStyles: { fillColor: navy, textColor: [255, 255, 255] },
    styles: { fontSize: 9.5, cellPadding: 3 },
  });

  // PAGE 10: How the calculator works
  pdf.addPage();
  drawHeader(10, totalPages);
  sectionTitle("How the calculator works", 34);
  autoTable(pdf, {
    startY: 38,
    margin: { left: 14, right: 14 },
    body: [
      ["Solar data", "PVGIS 5.3 solar production data for location, orientation and system losses."],
      ["Sizing", "Annual demand divided by expected production per kWp, rounded to whole panels."],
      ["Saving", "Direct used units save the full tariff; exported units earn the buyback rate."],
      ["Important", "Planning estimate only; final design must be confirmed by a licensed engineer."],
    ],
    theme: "grid",
    styles: { fontSize: 8.5, cellPadding: 3 },
    columnStyles: { 0: { fontStyle: "bold", fillColor: [244, 249, 246], cellWidth: 42 } },
  });

  const mrY = ((pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 90) + 12;
  sectionTitle("Market rates used", mrY);
  autoTable(pdf, {
    startY: mrY + 4,
    margin: { left: 14, right: 14 },
    head: [["Item", "Low · Typical · High", "Notes"]],
    body: [
      ["Solar panels (645 W)", "Rs 38,000 · 41,200 · 50,000 / kWp", "Tier-1 N-type bifacial"],
      ["Elevated structure", "Rs 22,000 / kWp", "Galvanised steel, 10–12 ft"],
      ["On-grid inverter", "Rs 14,000 · 20,000 · 28,000 / kW", "3-phase string, IP65"],
      ["Hybrid inverter", "Rs 24,000 · 33,300 · 49,000 / kW", "Dual MPPT + battery port"],
      ["Lithium battery (LFP)", "Rs 45,000 · 50,000 · 65,000 / kWh", "LiFePO4 48 V / HV"],
      ["BOS, cables & earthing", "Rs 21,900 / kWp + Rs 50,000", "DC/AC SPD, breakers, earth pit"],
    ],
    theme: "striped",
    headStyles: { fillColor: navy, textColor: [255, 255, 255] },
    styles: { fontSize: 9, cellPadding: 2.8 },
  });
  const p10Y = ((pdf as jsPDF & { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 170) + 8;
  pdf.setFont("helvetica", "normal"); pdf.setFontSize(8.5); pdf.setTextColor(100, 110, 125);
  pdf.text("This is a planning estimate, not a final quotation or construction design. Final equipment selection, protection sizing, structural review, net-metering approval and battery performance must be confirmed by a licensed engineer. Solar data: PVGIS 5.3 (14% baseline + 5% extra loss). Degradation: 1% yr 1, 0.4%/yr thereafter. Inverter replacement: Year 12.", 14, p10Y, { maxWidth: pageW - 28 });

  pdf.save(`P2G-solar-estimate-${city.replace(/\s+/g, "-")}.pdf`);
}

function EnergyChart({ result, selfUse, seasonalityWeights }: { result: CalcResult; selfUse: number; seasonalityWeights: number[] }) {
  const ratio = selfUse / 100;
  const totalSeason = seasonalityWeights.reduce((a, b) => a + b, 0);
  const data = monthNames.map((month, index) => {
    const generated = (result.annualGeneration * seasonalityWeights[index]) / totalSeason;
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
  const [rate, setRate] = useState(47.69);
  const [buyback, setBuyback] = useState(8.13);
  const [battery, setBattery] = useState(5);
  const [coverage, setCoverage] = useState(100);
  const [losses, setLosses] = useState(14);
  const [layout, setLayout] = useState("south-optimal");
  const [ciTariff, setCiTariff] = useState("b2");
  const [sanctionedLoad, setSanctionedLoad] = useState(250);
  const [utilityMw, setUtilityMw] = useState(50);
  const [utilityTracking, setUtilityTracking] = useState<"fixed" | "tracker">("fixed");
  const [utilityTariffCents, setUtilityTariffCents] = useState(3.8);

  const handleSegmentChange = (next: "home" | "commercial" | "utility") => {
    setSegment(next);
    if (next === "home") {
      setMonthlyUnits(600);
      setCoverage(100);
      setRate(47.69);
      setSelfUse(systemType === "hybrid" ? 80 : 50);
    } else if (next === "commercial") {
      setMonthlyUnits(12000);
      setCoverage(40);
      setRate(22.83);
      setSelfUse(85);
    } else {
      setCity("Bahawalpur");
      setUtilityMw(50);
      setUtilityTracking("fixed");
      setUtilityTariffCents(3.8);
      setRate(3.8 * 2.7617);
      setSelfUse(100);
    }
  };
  const [pvYield, setPvYield] = useState(cities.Lahore.fallback);
  const [monthlySeasonality, setMonthlySeasonality] = useState<number[]>(seasonality);
  const [pvLoading, setPvLoading] = useState(false);
  const [pvSource, setPvSource] = useState("Estimated city yield");
  const [customerName, setCustomerName] = useState("");

  useEffect(() => {
    const location = customLocation ? { lat: latitude, lon: longitude, fallback: 1500 } : cities[city];
    let cancelled = false;
    setPvLoading(true);
    fetch(`/api/solar/pvgis?lat=${location.lat}&lon=${location.lon}${customLocation ? "" : `&city=${encodeURIComponent(city)}`}`)
      .then((r) => (r.ok ? r.json() : Promise.reject(new Error("PVGIS unavailable"))))
      .then((data) => {
        if (!cancelled && Number(data.annual) > 0) {
          setPvYield(Number(data.annual));
          setPvSource(data.source);
          if (Array.isArray(data.monthly) && data.monthly.length === 12) {
            setMonthlySeasonality(data.monthly.map((v: unknown) => Number(v) || 0));
          } else {
            setMonthlySeasonality(seasonality);
          }
        }
      })
      .catch(() => {
        if (!cancelled) {
          setPvYield(location.fallback);
          setMonthlySeasonality(seasonality);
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
    const yieldPerKwp = pvYield * 0.95 * ((100 - losses) / 86) * (layout === "south-10" ? 0.93 : layout === "east-west" ? 0.95 : 1);
    const panels = sizingMode === "kw"
      ? Math.max(1, Math.round(knownKw / 0.645))
      : Math.max(1, Math.ceil(((annualDemand * coverage / 100) / yieldPerKwp) / 0.645));
    const kwp = segment === "utility"
      ? utilityMw * 1000 * 1.3
      : sizingMode === "kw"
        ? panels * 0.645
        : panels * 0.645;
    const utilityPanels = segment === "utility" ? Math.round(kwp / 0.645) : panels;
    const trackingMult = segment === "utility" && utilityTracking === "tracker" ? 1.15 : 1;
    const annualGeneration = kwp * yieldPerKwp * trackingMult * (segment === "commercial" || segment === "utility" ? 0.99 : 1);
    const used = annualGeneration * (selfUse / 100);
    const exported = annualGeneration - used;
    const panelCost = kwp * 41200;
    const structure = kwp * 22000;
    const inverterKw = pickInverterKw(kwp, segment === "commercial");
    const inverter = inverterKw * (systemType === "hybrid" ? 33300 : 20000);
    const balance = kwp * 21900 + 50000;
    const batteryCost = systemType === "hybrid" ? battery * 50000 : 0;
    const cost = segment === "commercial"
      ? kwp * 90000
      : segment === "utility"
        ? kwp * (utilityTracking === "tracker" ? 650 : 600) * 276.17
        : panelCost + structure + inverter + balance + batteryCost;
    const omCost = segment === "commercial" ? cost * 0.016 : segment === "utility" ? kwp * (utilityTracking === "tracker" ? 12 : 10.95) * 276.17 : 0;
    const saving = Math.max(0, used * rate + exported * buyback - omCost);
    return { kwp, panels: utilityPanels, annualGeneration, used, exported, cost, saving, payback: saving > 0 ? cost / saving : 0 };
  }, [monthlyUnits, systemType, selfUse, rate, buyback, battery, pvYield, sizingMode, knownKw, coverage, losses, layout, segment, utilityMw, utilityTracking]);

  const totalSeason = monthlySeasonality.reduce((a, b) => a + b, 0);
  const ratio = selfUse / 100;
  const monthly = monthlySeasonality.map((factor, index) => {
    const generated = (result.annualGeneration * factor) / totalSeason;
    const used = generated * ratio;
    const exported = generated - used;
    return { month: monthNames[index], generated, used, exported, saving: used * rate + exported * buyback };
  });

  const panelCost = result.kwp * 41200;
  const structure = result.kwp * 22000;
  const inverterKw = pickInverterKw(result.kwp, segment === "commercial");
  const inverter = inverterKw * (systemType === "hybrid" ? 33300 : 20000);
  const installBalance = result.kwp * 21900;
  const batteryCost = systemType === "hybrid" ? battery * 50000 : 0;
  const onGridTotal = panelCost + structure + inverterKw * 20000 + installBalance + 50000;
  const hybridTotal = panelCost + structure + inverterKw * 33300 + installBalance + 50000 + battery * 50000;
  const costs = [
    [`Solar panels (${result.panels} x 645 W)`, result.kwp * 38000, panelCost, result.kwp * 50000, "#172037"],
    ["Elevated structure", structure, structure, structure, "#334155"],
    [`${systemType === "hybrid" ? "Hybrid" : "On-grid"} inverter (${inverterKw} kW)`, inverterKw * (systemType === "hybrid" ? 24000 : 14000), inverter, inverterKw * (systemType === "hybrid" ? 49000 : 26000), "#f47b16"],
    ...(systemType === "hybrid" ? [[`Lithium battery (${battery} kWh)`, battery * 45000, batteryCost, battery * 65000, "#0ea5e9"] as const] : []),
    ["Cables, switchgear, installation", installBalance, installBalance, installBalance, "#fb923c"],
    ["Earthing and transport", 50000, 50000, 50000, "#94a3b8"],
  ] as const;

  const omAnnual = segment === "commercial" ? result.cost * 0.016 : 0;
  const cash = Array.from({ length: 26 }, (_, year) => {
    const grossYear = (result.saving + omAnnual) * (segment === "commercial" || segment === "utility" ? 1 : 0.99) * Math.pow(segment === "utility" ? 0.995 : 0.996, year - 1);
    const saving = year === 0 ? 0 : grossYear - omAnnual;
    const replacement = year === 12 && segment !== "utility" ? (segment === "commercial" ? Math.ceil(result.kwp / 1.25) : inverterKw) * 14000 : 0;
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

  const boqScale = result.kwp / 6.45;
  const boqCablesHalf = (35000 * boqScale) / 2;
  const boqDcProt = 28000 * boqScale * 0.55;
  const boqAcProt = 28000 * boqScale * 0.45;
  const boqConsumables = 18000 * boqScale;
  const boqInstall = 60000 * boqScale;
  const boqRows = [
    ["1", "PV modules", "Tier-1 bifacial, e.g. LONGi LR7-72HVH-645M, 645 W", `${result.panels}`, "Nos", "Rs 26,574", panelCost],
    ["2", "Mounting structure", "Elevated steel structure, galvanised or red-oxide painted", result.kwp.toFixed(2), "kWp", "Rs 22/W", structure],
    ["3", `${systemType === "hybrid" ? "Hybrid" : "On-grid"} inverter`, `${inverterKw} kW ${inverterKw <= 5 ? "single-phase" : "three-phase"}, 2 MPPT`, "1", "Nos", `Rs ${number(systemType === "hybrid" ? 33300 : 20000)}/kW`, inverter],
    ...(systemType === "hybrid" ? [["3b", "Lithium battery", `LiFePO4 ${battery} kWh battery bank`, `${battery}`, "kWh", "Rs 50,000/kWh", batteryCost]] : []),
    ["4", "DC cable", "4 mm² tinned-copper PV cable (H1Z2Z2-K type)", "1", "lot", "Rs 5,436/kWp", boqCablesHalf],
    ["5", "AC cable", "4 mm² copper, 2-core, inverter to distribution board", "1", "lot", "with DC cable", boqCablesHalf],
    ["6", "DC protection", "1 × DC isolator 600 V DC, 20 A; Type 2 DC SPD; MC4", "1", "lot", "Rs 4,349/kWp", boqDcProt],
    ["7", "AC protection", "1 × 32 A 2-pole breaker; Type 2 AC, 275 V; metal DB box", "1", "lot", "with DC protection", boqAcProt],
    ["8", "Consumables", "Rawal bolts, washers, cable ducts, conduit, cable ties", "1", "lot", "Rs 2,796/kWp", boqConsumables],
    ["9", "Earthing", "Copper rod with earthing compound, bored, below 5 ohm", "1", "pit", "Rs 35,000", 35000],
    ["10", "Installation and commissioning", "System design, installation, testing, commissioning & labour", "1", "job", "Rs 9,319/kWp", boqInstall],
    ["11", "Transportation", "Delivery to site with loading and unloading", "1", "job", "Rs 15,000", 15000],
    ["12", "Net metering", "Bidirectional meter and DISCO application", "1", "job", "by DISCO", 0],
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
                    <button key={v} type="button" onClick={() => handleSegmentChange(v)} className={`rounded-full px-4 py-2 font-semibold ${segment === v ? "bg-[#172037] text-white" : "border border-slate-200 bg-white"}`}>{label}</button>
                  ))}
                </div>
                <p className="text-[11px] font-semibold text-[#f47b16]">Power2Go Solar Calculator · {segment === "home" ? "Home / Residential" : segment === "commercial" ? "Commercial & Industrial" : "Utility-scale"}</p>
                <h1 className="mt-1 font-serif text-4xl font-bold tracking-tight">Solar Calculator: {segment === "home" ? "Home" : segment === "commercial" ? "C&I" : "Utility"}</h1>
                <p className="mt-2 max-w-2xl text-sm text-slate-600">Estimate system size, yearly units, tentative cost, savings and payback using location-based solar production data.</p>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => downloadEstimatePdf(result, city, systemType, customerName, { monthlyUnits, rate, buyback, selfUse, battery, pvYield, seasonalityWeights: monthlySeasonality, net25: cash[25]?.cumulative, segment, utilityMw, utilityTracking, coverage })} className="rounded-lg bg-[#f47b16] px-4 py-2 text-sm font-bold text-white">Download estimate</button>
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
                  <h2 className="mb-3 text-sm font-bold text-[#172037]">{segment === "utility" ? "2. Plant" : "2. Your electricity"}</h2>
                  {segment === "utility" ? (
                    <div className="space-y-3">
                      <label className="block text-xs font-medium text-slate-600">
                        Plant capacity (MWac)
                        <input type="number" min="1" value={utilityMw} onChange={(e) => setUtilityMw(Math.max(1, Number(e.target.value)))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      </label>
                      <div className="grid grid-cols-2 gap-1.5">
                        {([["fixed", "Fixed tilt"], ["tracker", "Single-axis tracker"]] as const).map(([v, label]) => (
                          <button key={v} type="button" onClick={() => setUtilityTracking(v)} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold ${utilityTracking === v ? "border-[#172037] bg-[#172037] text-white" : "border-slate-200 text-slate-600"}`}>{label}</button>
                        ))}
                      </div>
                      <label className="block text-xs font-medium text-slate-600">
                        Grid / tested tariff (US cents/unit)
                        <input type="number" step="0.1" min="0.5" value={utilityTariffCents} onChange={(e) => setUtilityTariffCents(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      </label>
                    </div>
                  ) : (
                    <>
                      <div className="mb-3 grid grid-cols-2 gap-1.5">
                        <button type="button" onClick={() => setSizingMode("units")} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold ${sizingMode === "units" ? "border-[#172037] bg-[#172037] text-white" : "border-slate-200"}`}>Monthly units</button>
                        <button type="button" onClick={() => setSizingMode("kw")} className={`rounded-lg border px-2 py-1.5 text-xs font-semibold ${sizingMode === "kw" ? "border-[#172037] bg-[#172037] text-white" : "border-slate-200"}`}>Known size</button>
                      </div>
                  {sizingMode === "kw" ? (
                    <label className="block text-xs font-medium text-slate-600">System size (kWp)<input type="number" min="0.645" step="0.645" value={knownKw} onChange={(e) => setKnownKw(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
                  ) : (
                    <label className="block text-xs font-medium text-slate-600">Average monthly units (kWh)<input type="number" min="0" value={monthlyUnits} onChange={(e) => setMonthlyUnits(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" /></label>
                  )}
                  {segment === "commercial" && (
                    <div className="mt-3 space-y-3">
                      <label className="block text-xs font-medium text-slate-600">
                        Tariff category
                        <select
                          value={ciTariff}
                          onChange={(e) => {
                            const id = e.target.value;
                            setCiTariff(id);
                            const map: Record<string, number> = { b2: 22.83, b3: 23.67, b1: 25.48, a2: 35.15 };
                            setRate(map[id] ?? 26.16);
                          }}
                          className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                        >
                          <option value="b2">B2 industrial (25-500 kW)</option>
                          <option value="b3">B3 industrial (11-33 kV)</option>
                          <option value="b1">B1 industrial (up to 25 kW)</option>
                          <option value="a2">A-2 commercial (TOU)</option>
                        </select>
                      </label>
                      <label className="block text-xs font-medium text-slate-600">
                        Sanctioned load (kW)
                        <input type="number" min="1" value={sanctionedLoad} onChange={(e) => setSanctionedLoad(Number(e.target.value))} className="mt-1 w-full rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                      </label>
                    </div>
                  )}
                    </>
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
                  {(segment === "utility" ? [
                      [`${(result.kwp / 1000).toFixed(1)} MWp`, "Plant size", `${utilityMw} MWac at DC/AC 1.3, ${number(result.panels)} panels`],
                      [`${(result.annualGeneration / 1e6).toFixed(1)} GWh`, "Energy per year", `capacity factor ${((result.annualGeneration / (utilityMw * 1000 * 8760)) * 100).toFixed(1)}%, ${Math.round(pvYield * 0.95)} per kWp before ageing`],
                      [`USD ${(result.cost / (276.17 * 1e6)).toFixed(1)} m`, "Capital cost", `Rs ${number(result.cost / 1e7)} cr (${utilityTracking === "tracker" ? "USD 650/kW" : "USD 600/kW"})`],
                      [`${((result.cost / 276.17 * 0.11017 + result.kwp * (utilityTracking === "tracker" ? 12 : 10.95)) / (result.annualGeneration * 0.9715) * 100).toFixed(2)} ¢`, "LCOE", `Rs ${(((result.cost / 276.17 * 0.11017 + result.kwp * (utilityTracking === "tracker" ? 12 : 10.95)) / (result.annualGeneration * 0.9715)) * 276.17).toFixed(2)} per unit at 10% WACC`],
                    ] : [
                    [`${segment === "commercial" ? result.kwp.toFixed(1) : (Math.floor(result.kwp * 100) / 100).toFixed(2)} kWp`, segment === "commercial" ? "Plant size" : "System size", segment === "commercial" ? `${result.panels} × 645 W panels, about ${Math.round(result.kwp / 1.25)} kWac of inverters` : `${result.panels} panels, ${inverterKw} kW inverter`],
                    [number(result.annualGeneration), "Units per year", `about ${number(result.annualGeneration / 12)} a month, ${Math.round(pvYield * 0.95)} per kWp${segment === "commercial" ? " before ageing" : ""}`],
                    [money(result.cost), "Tentative cost", `range ${money(segment === "commercial" ? result.kwp * 78000 : result.cost * 0.9055)} to ${money(segment === "commercial" ? result.kwp * 110000 : result.cost * 1.23)}`],
                    [`${result.payback.toFixed(1)} yrs`, "Simple payback", `range ${((segment === "commercial" ? result.kwp * 78000 : result.cost * 0.9055) / result.saving).toFixed(1)} to ${((segment === "commercial" ? result.kwp * 110000 : result.cost * 1.23) / result.saving).toFixed(1)} years`],
                  ]).map(([v, l, sub]) => (
                    <div key={l} className="border-b border-[#e9e5dc] py-3 pr-3">
                      <p className="font-serif text-2xl font-bold text-[#f47b16]">{v}</p>
                      <p className="text-sm font-bold">{l}</p>
                      <p className="text-[11px] text-slate-500">{sub}</p>
                    </div>
                  ))}
                </div>

                {/* Monthly Energy: Stacked Chart + Table */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 font-serif text-lg font-bold">{segment === "utility" ? "Monthly energy (MWh)" : "Monthly energy (kWh = units)"}</h2>
                  <EnergyChart result={result} selfUse={selfUse} seasonalityWeights={monthlySeasonality} />
                  <div className="mt-4 overflow-x-auto">
                    {segment === "utility" ? (
                      <table className="w-full min-w-[540px] text-sm">
                        <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Month</th><th>Energy (MWh)</th><th>Capacity factor (AC)</th><th>Revenue at {utilityTariffCents.toFixed(2)} ¢ (USD &apos;000)</th></tr></thead>
                        <tbody>
                          {monthly.map((row) => {
                            const mwh = row.generated / 1000;
                            const cf = (row.generated / (utilityMw * 1000 * 730)) * 100;
                            const revK = (row.generated * (utilityTariffCents / 100)) / 1000;
                            return (
                              <tr key={row.month} className="border-b border-slate-100"><td className="py-1.5">{row.month}</td><td>{number(mwh)}</td><td>{cf.toFixed(1)}%</td><td>{number(revK)}</td></tr>
                            );
                          })}
                          <tr className="font-bold"><td className="py-2">Year</td><td>{number(result.annualGeneration / 1000)}</td><td>{((result.annualGeneration / (utilityMw * 1000 * 8760)) * 100).toFixed(1)}%</td><td>{number((result.annualGeneration * (utilityTariffCents / 100)) / 1000)}</td></tr>
                        </tbody>
                      </table>
                    ) : (
                      <table className="w-full min-w-[540px] text-sm">
                        <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Month</th><th>Generated</th><th>Used in home</th><th>Exported</th><th>Saving (Rs)</th></tr></thead>
                        <tbody>
                          {monthly.map((row) => (
                            <tr key={row.month} className="border-b border-slate-100"><td className="py-1.5">{row.month}</td><td>{number(row.generated)}</td><td>{number(row.used)}</td><td>{number(row.exported)}</td><td>{number(row.saving)}</td></tr>
                          ))}
                          <tr className="font-bold"><td className="py-2">Year</td><td>{number(result.annualGeneration)}</td><td>{number(result.used)}</td><td>{number(result.exported)}</td><td>{number(monthly.reduce((s, r) => s + r.saving, 0))}</td></tr>
                        </tbody>
                      </table>
                    )}
                  </div>
                  <p className="mt-3 text-xs text-slate-500">{city} production estimate. Panels are assumed south-facing with {losses}% system losses; used/exported split assumes {selfUse}% self-use.</p>
                </section>

                {/* Cost Breakdown / Cost and returns */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 font-serif text-lg font-bold">{segment === "utility" ? "Cost and returns (USD)" : segment === "commercial" ? "Cost and returns (Rs)" : "Cost breakdown (Rs)"}</h2>
                  <div className="overflow-x-auto">
                    {segment === "utility" ? (() => {
                      const capexLow = 525 + (utilityTracking === "tracker" ? 50 : 0);
                      const capexTyp = 600 + (utilityTracking === "tracker" ? 50 : 0);
                      const capexHigh = 691 + (utilityTracking === "tracker" ? 50 : 0);
                      const omUsd = result.kwp * (utilityTracking === "tracker" ? 12 : 10.95);
                      const lcoe = (usdPerW: number) => ((result.kwp * usdPerW * 0.11017 + omUsd) / (result.annualGeneration * 0.9715)) * 100;
                      const revUsd = result.annualGeneration * (utilityTariffCents / 100) - omUsd;
                      return (
                        <table className="w-full min-w-[580px] text-sm">
                          <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Item</th><th>Low</th><th>Typical</th><th>High</th></tr></thead>
                          <tbody>
                            <tr className="border-b border-slate-100"><td className="py-2">Capex (USD/kW)</td><td>{capexLow}</td><td>{capexTyp}</td><td>{capexHigh}</td></tr>
                            <tr className="border-b border-slate-100"><td className="py-2">Capital cost (USD m)</td><td>{((result.kwp * capexLow) / 1e6).toFixed(1)}</td><td>{((result.kwp * capexTyp) / 1e6).toFixed(1)}</td><td>{((result.kwp * capexHigh) / 1e6).toFixed(1)}</td></tr>
                            <tr className="border-b border-slate-100"><td className="py-2">Capital cost (Rs bn)</td><td>{((result.kwp * capexLow * 276.17) / 1e9).toFixed(1)}</td><td>{((result.kwp * capexTyp * 276.17) / 1e9).toFixed(1)}</td><td>{((result.kwp * capexHigh * 276.17) / 1e9).toFixed(1)}</td></tr>
                            <tr className="border-b border-slate-100"><td className="py-2">LCOE (US cents/kWh)</td><td>{lcoe(capexLow).toFixed(2)} ¢</td><td>{lcoe(capexTyp).toFixed(2)} ¢</td><td>{lcoe(capexHigh).toFixed(2)} ¢</td></tr>
                            <tr className="border-b border-slate-100"><td className="py-2">LCOE (PKR/kWh)</td><td>Rs {((lcoe(capexLow) / 100) * 276.17).toFixed(2)}</td><td>Rs {((lcoe(capexTyp) / 100) * 276.17).toFixed(2)}</td><td>Rs {((lcoe(capexHigh) / 100) * 276.17).toFixed(2)}</td></tr>
                            <tr className="font-bold"><td className="py-2">Project return at {utilityTariffCents.toFixed(2)} ¢</td><td>{((revUsd / (result.kwp * capexLow)) * 100 * 0.81).toFixed(1)}%</td><td>{((revUsd / (result.kwp * capexTyp)) * 100 * 0.75).toFixed(1)}%</td><td>{((revUsd / (result.kwp * capexHigh)) * 100 * 0.66).toFixed(1)}%</td></tr>
                          </tbody>
                        </table>
                      );
                    })() : segment === "commercial" ? (() => {
                      const lowCost = result.kwp * 78000;
                      const typCost = result.cost;
                      const highCost = result.kwp * 110000;
                      const omInv25 = typCost * 0.016 * 25 + Math.ceil(result.kwp / 1.25) * 14000;
                      const lifetimeUnits = result.annualGeneration * 23.857;
                      const typNet25 = cash.reduce((s, r) => s + r.net, 0);
                      return (
                        <table className="w-full min-w-[580px] text-sm">
                          <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Item</th><th>Low</th><th>Typical</th><th>High</th></tr></thead>
                          <tbody>
                            <tr className="border-b border-slate-100"><td className="py-2">Turnkey EPC cost</td><td>{number(lowCost)}</td><td>{number(typCost)}</td><td>{number(highCost)}</td></tr>
                            <tr className="border-b border-slate-100"><td className="py-2">Cost per watt</td><td>Rs 78</td><td>Rs 90</td><td>Rs 110</td></tr>
                            <tr className="border-b border-slate-100"><td className="py-2">O&amp;M and inverter over 25 years</td><td>{number(omInv25)}</td><td>{number(omInv25)}</td><td>{number(omInv25)}</td></tr>
                            <tr className="border-b border-slate-100"><td className="py-2">Lifetime cost per unit</td><td>Rs {((lowCost + omInv25) / lifetimeUnits).toFixed(2)}</td><td>Rs {((typCost + omInv25) / lifetimeUnits).toFixed(2)}</td><td>Rs {((highCost + omInv25) / lifetimeUnits).toFixed(2)}</td></tr>
                            <tr className="border-b border-slate-100"><td className="py-2">Simple payback</td><td>{(lowCost / result.saving).toFixed(1)} yrs</td><td>{(typCost / result.saving).toFixed(1)} yrs</td><td>{(highCost / result.saving).toFixed(1)} yrs</td></tr>
                            <tr className="font-bold"><td className="py-2">25-year net saving</td><td>{number(typNet25 + (typCost - lowCost))}</td><td>{number(typNet25)}</td><td>{number(typNet25 - (highCost - typCost))}</td></tr>
                          </tbody>
                        </table>
                      );
                    })() : (
                      <table className="w-full min-w-[580px] text-sm">
                        <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Item</th><th>Low</th><th>Typical</th><th>High</th></tr></thead>
                        <tbody>
                          {costs.map((row) => (
                            <tr key={row[0]} className="border-b border-slate-100"><td className="py-2">{row[0]}</td><td>{number(row[1])}</td><td>{number(row[2])}</td><td>{number(row[3])}</td></tr>
                          ))}
                          <tr className="font-bold"><td className="py-2">Total</td><td>{number(costs.reduce((s, r) => s + r[1], 0))}</td><td>{number(result.cost)}</td><td>{number(costs.reduce((s, r) => s + r[3], 0))}</td></tr>
                        </tbody>
                      </table>
                    )}
                  </div>
                </section>

                {/* Yearly Saving & Monthly Bill Comparison (Home & C&I only) */}
                {segment !== "utility" && (
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 font-serif text-lg font-bold">Yearly saving (first year)</h2>
                  <div className="space-y-2 text-sm">
                    <div className="flex justify-between"><span>Units used directly ({number(result.used)} x Rs {rate})</span><b>Rs {number(result.used * rate)}</b></div>
                    <div className="flex justify-between"><span>Units exported ({number(result.exported)} x Rs {buyback})</span><b>Rs {number(result.exported * buyback)}</b></div>
                    {segment === "commercial" && (
                      <div className="flex justify-between text-slate-600"><span>Less O&amp;M (1.6%)</span><b>-Rs {number(result.cost * 0.016)}</b></div>
                    )}
                    <div className="flex justify-between border-t pt-2 font-bold"><span>{segment === "commercial" ? "Net first-year saving" : "Total first-year saving"}</span><b className="text-emerald-600">Rs {number(result.saving)}</b></div>
                  </div>
                  <h3 className="mt-5 mb-3 text-sm font-bold text-slate-700">Your monthly electricity cost, energy charge only (Rs)</h3>
                  <div className="space-y-2 text-xs">
                    <div className="flex items-center gap-3"><span className="w-40 text-right">Without solar</span><div className="h-3.5 flex-1 rounded bg-[#172037]" style={{ maxWidth: "75%" }} /><b>Rs {number(monthlyUnits * rate)}</b></div>
                    <div className="flex items-center gap-3"><span className="w-40 text-right">With solar (first-year avg)</span><div className="h-3.5 flex-1 rounded bg-[#f47b16]" style={{ maxWidth: "28%" }} /><b>Rs {number(Math.max(0, monthlyUnits * rate - (segment === "commercial" ? monthly.reduce((s, r) => s + r.saving, 0) / 12 : result.saving / 12)))}</b></div>
                    <div className="flex items-center gap-3"><span className="w-40 text-right">Monthly saving</span><div className="h-3.5 flex-1 rounded bg-emerald-600" style={{ maxWidth: "48%" }} /><b>Rs {number(segment === "commercial" ? monthly.reduce((s, r) => s + r.saving, 0) / 12 : result.saving / 12)}</b></div>
                  </div>
                </section>
                )}

                {/* Where the money goes / Site and impact / LCOE benchmarks */}
                {segment === "utility" ? (
                  <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="mb-3 font-serif text-lg font-bold">LCOE benchmarks (US cents per unit)</h2>
                    <div className="space-y-2.5 text-xs">
                      {[
                        ["Dubai MBR solar park (UAE)", 1.62, "#172037"],
                        ["K-Electric 120 MW, Karachi (bid)", 3.41, "#172037"],
                        ["IRENA China average (2025)", 3.60, "#172037"],
                        ["Gharo Newgen 15 MW, Sindh", 3.77, "#172037"],
                        ["K-Electric 100 MWp, Bela (bid)", 3.88, "#172037"],
                        ["IRENA world average (2025)", 4.40, "#172037"],
                        ["This plant (10% WACC)", Number(((result.cost / 276.17 * 0.11017 + result.kwp * (utilityTracking === "tracker" ? 12 : 10.95)) / (result.annualGeneration * 0.9715) * 100).toFixed(2)), "#f47b16"],
                      ].map(([label, val, color]) => (
                        <div key={label as string} className="flex items-center gap-3">
                          <span className="w-48 text-right text-slate-600">{label}</span>
                          <div className="h-3.5 rounded" style={{ width: `${Math.min(100, (Number(val) / 6) * 100)}%`, backgroundColor: color as string }} />
                          <b className="whitespace-nowrap">{Number(val).toFixed(2)} ¢</b>
                        </div>
                      ))}
                    </div>
                  </section>
                ) : segment === "commercial" ? (
                  <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="mb-3 font-serif text-lg font-bold">Site and impact</h2>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between border-b border-slate-100 pb-2"><span className="text-slate-600">Roof or ground area needed</span><b>about {Math.round(result.kwp / 0.135 / 10) * 10} m² ({number(Math.round(result.kwp / 0.135 * 10.764 / 100) * 100)} sq ft, {(result.kwp / 0.135 * 10.764 / 5445).toFixed(1)} kanal)</b></div>
                      <div className="flex justify-between border-b border-slate-100 pb-2"><span className="text-slate-600">Share of your yearly units from solar</span><b>{monthlyUnits > 0 ? Math.round((result.used / (monthlyUnits * 12)) * 100) : 0}%</b></div>
                      <div className="flex justify-between"><span className="text-slate-600">CO₂ avoided in year 1</span><b>about {Math.round(result.annualGeneration * 0.000308)} tonnes</b></div>
                    </div>
                  </section>
                ) : (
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
                )}

                {/* 25-year Cash Flow: Chart above Table */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 font-serif text-lg font-bold">{segment === "utility" ? "Cash flow at the tested tariff" : "25-year cash flow (Rs, typical cost)"}</h2>
                  <div className="h-64 w-full">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={cash.map((r) => ({ year: r.year, neg: r.cumulative < 0 ? Number((r.cumulative / (segment === "utility" ? 276.17 * 1e6 : 100000)).toFixed(2)) : 0, pos: r.cumulative >= 0 ? Number((r.cumulative / (segment === "utility" ? 276.17 * 1e6 : 100000)).toFixed(2)) : 0 }))} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                        <CartesianGrid strokeDasharray="3 3" vertical={false} />
                        <XAxis dataKey="year" tick={{ fontSize: 11 }} ticks={[0, 5, 10, 15, 20, 25]} />
                        <YAxis tick={{ fontSize: 11 }} unit={segment === "utility" ? "M" : "L"} />
                        <Tooltip />
                        <Legend />
                        <ReferenceLine y={0} stroke="#334155" />
                        <Bar dataKey="neg" name="Still paying back the cost" stackId="cf" fill="#172037" />
                        <Bar dataKey="pos" name="Net gain after payback" stackId="cf" fill="#f47b16" />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="overflow-x-auto">
                    {segment === "utility" ? (
                      <table className="w-full min-w-[580px] text-sm">
                        <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Year</th><th>Revenue less O&amp;M (USD m)</th><th>Net cash (USD m)</th><th>Cumulative (USD m)</th></tr></thead>
                        <tbody>
                          {cash.filter((r) => [0, 1, 5, 10, 15, 20, 25].includes(r.year)).map((r) => (
                            <tr key={r.year} className="border-b border-slate-100">
                              <td className="py-1.5">{r.year}</td>
                              <td>{r.saving ? (r.saving / (276.17 * 1e6)).toFixed(2) : "-"}</td>
                              <td>{r.year === 0 ? `${(r.net / (276.17 * 1e6)).toFixed(2)} (capex)` : (r.net / (276.17 * 1e6)).toFixed(2)}</td>
                              <td>{(r.cumulative / (276.17 * 1e6)).toFixed(1)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    ) : (
                      <table className="w-full min-w-[580px] text-sm">
                        <thead><tr className="border-b text-left text-slate-500"><th className="py-2">Year</th><th>Saving</th><th>Replacement</th><th>Net cash</th><th>Cumulative</th></tr></thead>
                        <tbody>
                          {cash.filter((r) => [0, 1, 5, 10, 12, 15, 20, 25].includes(r.year)).map((r) => (
                            <tr key={r.year} className="border-b border-slate-100"><td className="py-1.5">{r.year}</td><td>{r.saving ? number(r.saving) : "-"}</td><td>{r.year === 0 ? `${number(-result.cost)} (system)` : r.replacement ? `-${number(r.replacement)}` : "-"}</td><td>{number(r.net)}</td><td>{number(r.cumulative)}</td></tr>
                          ))}
                        </tbody>
                      </table>
                    )}
                  </div>
                  <p className="mt-3 text-xs text-slate-500">Typical cost in year 0, output degradation of 0.4% annually after year 1, and one inverter replacement in year 12.</p>
                </section>

                {/* System Design: Single-Line Diagram */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-1 font-serif text-lg font-bold">{segment === "utility" ? "Plant design: single-line diagram" : "System design: single-line diagram"}</h2>
                  <p className="mb-3 text-[11px] text-slate-500">{segment === "utility" ? `Single-line diagram: utility-scale solar plant (one of ${Math.max(1, Math.round(utilityMw / 3.2))} power blocks shown). Simplified, not to scale. Symbols after IEC 60617.` : `Single-line diagram: ${systemType === "hybrid" ? "hybrid" : "on-grid"} solar system. Simplified, not to scale. Symbols after IEC 60617.`}</p>
                  <div className="overflow-x-auto rounded-lg border border-slate-100 bg-white p-3">
                    {segment === "utility" ? (
                      <svg viewBox="0 0 960 185" className="w-full min-w-[760px]" role="img" aria-label="Utility-scale single-line diagram">
                        {/* PV Strings */}
                        <rect x="20" y="54" width="52" height="52" fill="#f1f5f9" stroke="#172037" strokeWidth="1.8" />
                        <line x1="20" y1="106" x2="72" y2="54" stroke="#172037" strokeWidth="1.4" />
                        <text x="46" y="124" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#172037">PV strings</text>
                        <text x="46" y="137" textAnchor="middle" fontSize="9.5" fill="#64748b">26 panels, 1500 V DC</text>

                        {/* String Fuses */}
                        <line x1="72" y1="80" x2="112" y2="80" stroke="#172037" strokeWidth="1.6" />
                        <line x1="112" y1="80" x2="140" y2="69" stroke="#172037" strokeWidth="1.8" />
                        <line x1="140" y1="80" x2="180" y2="80" stroke="#172037" strokeWidth="1.6" />
                        <text x="126" y="56" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#172037">String fuses</text>
                        <text x="126" y="100" textAnchor="middle" fontSize="9.5" fill="#64748b">DC combiner</text>

                        {/* Inverters */}
                        <rect x="180" y="54" width="54" height="52" fill="#ffffff" stroke="#172037" strokeWidth="1.8" />
                        <line x1="180" y1="106" x2="234" y2="54" stroke="#172037" strokeWidth="1.4" />
                        <text x="194" y="73" fontSize="13" fontWeight="700" fill="#172037">=</text>
                        <text x="218" y="97" fontSize="14" fontWeight="700" fill="#172037">~</text>
                        <text x="207" y="34" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#172037">~10 × 320 kW</text>
                        <text x="207" y="47" textAnchor="middle" fontSize="9.5" fill="#64748b">string inverters, 800 V AC</text>

                        {/* LV Breaker */}
                        <line x1="234" y1="80" x2="268" y2="80" stroke="#172037" strokeWidth="1.6" />
                        <line x1="268" y1="80" x2="294" y2="69" stroke="#172037" strokeWidth="1.8" />
                        <line x1="294" y1="80" x2="328" y2="80" stroke="#172037" strokeWidth="1.6" />
                        <text x="281" y="56" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#172037">LV breaker</text>
                        <text x="281" y="100" textAnchor="middle" fontSize="9.5" fill="#64748b">800 V AC</text>

                        {/* Block Transformer */}
                        <circle cx="348" cy="80" r="18" fill="none" stroke="#172037" strokeWidth="1.6" />
                        <circle cx="370" cy="80" r="18" fill="none" stroke="#172037" strokeWidth="1.6" />
                        <text x="359" y="52" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#172037">Block transformer</text>
                        <text x="359" y="114" textAnchor="middle" fontSize="9.5" fill="#64748b">0.8/33 kV, 3.2 MVA</text>

                        {/* 33 kV Breaker */}
                        <line x1="388" y1="80" x2="424" y2="80" stroke="#172037" strokeWidth="1.6" />
                        <line x1="424" y1="80" x2="450" y2="69" stroke="#172037" strokeWidth="1.8" />
                        <line x1="450" y1="80" x2="486" y2="80" stroke="#172037" strokeWidth="1.6" />
                        <text x="442" y="56" textAnchor="middle" fontSize="9.5" fontWeight="700" fill="#172037">33 kV breaker</text>
                        <text x="437" y="100" textAnchor="middle" fontSize="9.5" fill="#64748b">ring main unit</text>

                        {/* 33 kV Collector Bus */}
                        <rect x="486" y="48" width="8" height="64" fill="#172037" />
                        <text x="490" y="38" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#172037">33 kV collector bus</text>
                        <text x="490" y="128" textAnchor="middle" fontSize="9.5" fill="#64748b">{Math.max(1, Math.round(utilityMw / 3.2))} blocks join here</text>

                        {/* Main Transformer */}
                        <line x1="494" y1="80" x2="540" y2="80" stroke="#172037" strokeWidth="1.6" />
                        <circle cx="558" cy="80" r="18" fill="none" stroke="#172037" strokeWidth="1.6" />
                        <circle cx="580" cy="80" r="18" fill="none" stroke="#172037" strokeWidth="1.6" />
                        <text x="569" y="52" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#172037">Main transformer</text>
                        <text x="569" y="114" textAnchor="middle" fontSize="9.5" fill="#64748b">33/132 kV</text>

                        {/* 132 kV Breaker */}
                        <line x1="598" y1="80" x2="638" y2="80" stroke="#172037" strokeWidth="1.6" />
                        <line x1="638" y1="80" x2="664" y2="69" stroke="#172037" strokeWidth="1.8" />
                        <line x1="664" y1="80" x2="710" y2="80" stroke="#172037" strokeWidth="1.6" />
                        <text x="651" y="56" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#172037">132 kV breaker</text>
                        <text x="651" y="100" textAnchor="middle" fontSize="9.5" fill="#64748b">switchyard</text>

                        {/* Revenue Metering */}
                        <circle cx="732" cy="80" r="22" fill="#ffffff" stroke="#172037" strokeWidth="1.8" />
                        <text x="732" y="78" textAnchor="middle" fontSize="10" fontWeight="700" fill="#172037">kWh</text>
                        <text x="732" y="91" textAnchor="middle" fontSize="11" fontWeight="700" fill="#f47b16">⇄</text>
                        <text x="732" y="118" textAnchor="middle" fontSize="9.5" fill="#64748b">Revenue metering</text>

                        {/* NTDC / DISCO Grid */}
                        <line x1="754" y1="80" x2="830" y2="80" stroke="#172037" strokeWidth="1.6" />
                        <path d="M838 108 L851 50 L864 108 M841 65 L861 65 M836 82 L866 82 M842 92 L860 72 M860 92 L842 72" stroke="#172037" strokeWidth="1.6" fill="none" />
                        <text x="851" y="124" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#172037">NTDC / DISCO grid</text>
                        <text x="851" y="137" textAnchor="middle" fontSize="9.5" fill="#64748b">132 kV</text>
                      </svg>
                    ) : (
                    <svg viewBox="0 0 880 220" className="w-full min-w-[680px]" role="img" aria-label="Single-line diagram">
                      {/* Sun arrows */}
                      <path d="M22 40 L38 56 M34 34 L50 50" stroke="#f47b16" strokeWidth="2" strokeLinecap="round" />
                      <path d="M34 56 L38 56 L38 52 M46 50 L50 50 L50 46" stroke="#f47b16" strokeWidth="2" fill="none" />
                      {/* PV Array */}
                      <rect x="48" y="54" width="54" height="54" fill="#f1f5f9" stroke="#172037" strokeWidth="1.8" />
                      <line x1="48" y1="108" x2="102" y2="54" stroke="#172037" strokeWidth="1.5" />
                      <line x1="66" y1="54" x2="66" y2="108" stroke="#94a3b8" strokeWidth="0.8" />
                      <line x1="84" y1="54" x2="84" y2="108" stroke="#94a3b8" strokeWidth="0.8" />
                      <line x1="48" y1="72" x2="102" y2="72" stroke="#94a3b8" strokeWidth="0.8" />
                      <line x1="48" y1="90" x2="102" y2="90" stroke="#94a3b8" strokeWidth="0.8" />
                      <text x="75" y="125" textAnchor="middle" fontSize="11" fontWeight="700" fill="#172037">PV array {result.kwp.toFixed(2)} kWp</text>
                      <text x="75" y="139" textAnchor="middle" fontSize="10" fill="#64748b">{segment === "commercial" && inverterKw > 50 ? `${Math.ceil(inverterKw / 50)} × ${Math.ceil(result.panels / (15 * Math.ceil(inverterKw / 50)))} strings × 14-15 panels` : result.panels > 15 ? `${Math.ceil(result.panels / (segment === "commercial" ? 19 : 15))} strings × ${Math.floor(result.panels / Math.ceil(result.panels / (segment === "commercial" ? 19 : 15)))}-${Math.ceil(result.panels / Math.ceil(result.panels / (segment === "commercial" ? 19 : 15)))} panels` : `1 string × ${result.panels} panels`}</text>

                      {/* Line to DC Isolator */}
                      <line x1="102" y1="81" x2="155" y2="81" stroke="#172037" strokeWidth="1.6" />
                      <line x1="155" y1="81" x2="185" y2="69" stroke="#172037" strokeWidth="1.8" />
                      <line x1="185" y1="81" x2="235" y2="81" stroke="#172037" strokeWidth="1.6" />
                      <text x="170" y="56" textAnchor="middle" fontSize="11" fontWeight="700" fill="#172037">DC isolator</text>
                      <text x="170" y="100" textAnchor="middle" fontSize="10" fill="#64748b">{segment === "commercial" && inverterKw > 50 ? "1000 V DC, 20 A" : segment === "commercial" && result.panels > 15 && Math.ceil(result.panels / Math.ceil(result.panels / 19)) > 15 ? "1500 V DC, 20 A" : inverterKw > 5 ? "1000 V DC, 20 A" : "600 V DC, 20 A"}</text>

                      {/* DC SPD */}
                      <line x1="210" y1="81" x2="210" y2="104" stroke="#172037" strokeWidth="1.4" />
                      <rect x="200" y="104" width="20" height="24" fill="#fff7ed" stroke="#172037" strokeWidth="1.4" />
                      <path d="M212 108 L207 116 L212 116 L208 124" stroke="#f47b16" strokeWidth="1.5" fill="none" />
                      <line x1="210" y1="128" x2="210" y2="138" stroke="#172037" strokeWidth="1.4" />
                      <line x1="201" y1="138" x2="219" y2="138" stroke="#172037" strokeWidth="1.4" />
                      <line x1="204" y1="142" x2="216" y2="142" stroke="#172037" strokeWidth="1.2" />
                      <line x1="207" y1="146" x2="213" y2="146" stroke="#172037" strokeWidth="1" />
                      <text x="210" y="159" textAnchor="middle" fontSize="9.5" fill="#64748b">DC SPD</text>

                      {/* Inverter */}
                      <rect x="235" y="54" width="58" height="54" fill="#ffffff" stroke="#172037" strokeWidth="1.8" />
                      <line x1="235" y1="108" x2="293" y2="54" stroke="#172037" strokeWidth="1.5" />
                      <text x="250" y="74" fontSize="14" fontWeight="700" fill="#172037">=</text>
                      <text x="275" y="99" fontSize="15" fontWeight="700" fill="#172037">~</text>
                      <text x="264" y="34" textAnchor="middle" fontSize="11" fontWeight="700" fill="#172037">{segment === "commercial" && inverterKw > 50 ? `${Math.ceil(inverterKw / 50)} × 50 kW inverter` : `${inverterKw} kW inverter`}</text>
                      <text x="264" y="47" textAnchor="middle" fontSize="10" fill="#64748b">{inverterKw <= 5 ? "1-phase 230 V" : "3-phase 400 V"}</text>

                      {/* Optional Hybrid Battery */}
                      {systemType === "hybrid" && (
                        <>
                          <line x1="264" y1="108" x2="264" y2="138" stroke="#172037" strokeWidth="1.5" />
                          <rect x="236" y="138" width="56" height="32" rx="3" fill="#f8fafc" stroke="#172037" strokeWidth="1.5" />
                          <text x="264" y="153" textAnchor="middle" fontSize="10" fontWeight="700" fill="#172037">Battery</text>
                          <text x="264" y="165" textAnchor="middle" fontSize="9.5" fill="#64748b">{battery} kWh</text>
                        </>
                      )}

                      {/* Line to AC Breaker */}
                      <line x1="293" y1="81" x2="345" y2="81" stroke="#172037" strokeWidth="1.6" />
                      <line x1="345" y1="81" x2="375" y2="69" stroke="#172037" strokeWidth="1.8" />
                      <path d="M372 76 L378 82 M378 76 L372 82" stroke="#172037" strokeWidth="1.4" />
                      <line x1="375" y1="81" x2="435" y2="81" stroke="#172037" strokeWidth="1.6" />
                      <text x="360" y="56" textAnchor="middle" fontSize="11" fontWeight="700" fill="#172037">AC breaker</text>
                      <text x="360" y="100" textAnchor="middle" fontSize="10" fill="#64748b">{inverterKw <= 4 ? "25 A 2P" : inverterKw <= 5 ? "32 A 2P" : "100 A 4P"}</text>

                      {/* AC SPD */}
                      <line x1="405" y1="81" x2="405" y2="104" stroke="#172037" strokeWidth="1.4" />
                      <rect x="395" y="104" width="20" height="24" fill="#fff7ed" stroke="#172037" strokeWidth="1.4" />
                      <path d="M407 108 L402 116 L407 116 L403 124" stroke="#f47b16" strokeWidth="1.5" fill="none" />
                      <line x1="405" y1="128" x2="405" y2="138" stroke="#172037" strokeWidth="1.4" />
                      <line x1="396" y1="138" x2="414" y2="138" stroke="#172037" strokeWidth="1.4" />
                      <line x1="399" y1="142" x2="411" y2="142" stroke="#172037" strokeWidth="1.2" />
                      <line x1="402" y1="146" x2="408" y2="146" stroke="#172037" strokeWidth="1" />
                      <text x="405" y="159" textAnchor="middle" fontSize="9.5" fill="#64748b">AC SPD</text>

                      {/* Distribution Board */}
                      <rect x="435" y="58" width="66" height="46" fill="#ffffff" stroke="#172037" strokeWidth="1.8" />
                      <line x1="445" y1="72" x2="491" y2="72" stroke="#94a3b8" strokeWidth="1.4" />
                      <line x1="445" y1="81" x2="491" y2="81" stroke="#94a3b8" strokeWidth="1.4" />
                      <line x1="445" y1="90" x2="491" y2="90" stroke="#94a3b8" strokeWidth="1.4" />
                      <text x="468" y="48" textAnchor="middle" fontSize="11" fontWeight="700" fill="#172037">{segment === "commercial" ? "Main LT panel" : "Distribution board"}</text>
                      <line x1="468" y1="104" x2="468" y2="144" stroke="#172037" strokeWidth="1.6" />
                      <path d="M463 137 L468 145 L473 137" fill="#172037" />
                      <text x="468" y="159" textAnchor="middle" fontSize="10" fill="#64748b">{segment === "commercial" ? "Plant loads" : "Home loads"}</text>

                      {/* Net Meter */}
                      <line x1="501" y1="81" x2="575" y2="81" stroke="#172037" strokeWidth="1.6" />
                      <circle cx="597" cy="81" r="22" fill="#ffffff" stroke="#172037" strokeWidth="1.8" />
                      <text x="597" y="79" textAnchor="middle" fontSize="10.5" fontWeight="700" fill="#172037">kWh</text>
                      <text x="597" y="92" textAnchor="middle" fontSize="11" fontWeight="700" fill="#f47b16">⇄</text>
                      <text x="597" y="118" textAnchor="middle" fontSize="10" fill="#64748b">Net meter (DISCO)</text>

                      {/* Main Switch */}
                      <line x1="619" y1="81" x2="675" y2="81" stroke="#172037" strokeWidth="1.6" />
                      <line x1="675" y1="81" x2="705" y2="69" stroke="#172037" strokeWidth="1.8" />
                      <path d="M702 76 L708 82 M708 76 L702 82" stroke="#172037" strokeWidth="1.4" />
                      <line x1="705" y1="81" x2="775" y2="81" stroke="#172037" strokeWidth="1.6" />
                      <text x="690" y="56" textAnchor="middle" fontSize="11" fontWeight="700" fill="#172037">Main switch</text>
                      <text x="690" y="100" textAnchor="middle" fontSize="10" fill="#64748b">DISCO side</text>

                      {/* DISCO Grid Tower */}
                      <path d="M782 108 L795 50 L808 108 M785 65 L805 65 M780 82 L810 82 M786 92 L804 72 M804 92 L786 72" stroke="#172037" strokeWidth="1.6" fill="none" />
                      <text x="795" y="125" textAnchor="middle" fontSize="11" fontWeight="700" fill="#172037">DISCO grid</text>
                      <text x="795" y="139" textAnchor="middle" fontSize="10" fill="#64748b">{inverterKw <= 5 ? "230 V, 50 Hz" : "400 V, 50 Hz"}</text>
                    </svg>
                    )}
                  </div>
                </section>

                {/* String Design & Protection / Plant configuration (Utility) */}
                {segment === "utility" ? (
                  <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="mb-3 font-serif text-lg font-bold">Plant configuration</h2>
                    <table className="w-full text-sm">
                      <tbody>
                        {[
                          ["Panels", `${number(result.panels)} × 645 W (${(result.kwp / 1000).toFixed(1)} MWp)`],
                          ["Strings", `${number(Math.ceil(result.panels / 26))} strings of 26 panels, 1500 V DC system (Voc 1,483 V at -5 °C)`],
                          ["Inverters", `about ${Math.max(1, Math.round((utilityMw * 1000) / 320))} string inverters of about 320 kW (or central inverters)`],
                          ["Power blocks", `${Math.max(1, Math.round(utilityMw / 3.2))} blocks of about 3.2 MVA, each with a 0.8/33 kV step-up transformer`],
                          ["Collection", "33 kV cable ring to the plant substation"],
                          ["Grid connection", "33/132 kV substation and 132 kV switchyard with revenue metering (depends on the NTDC/DISCO grid study)"],
                        ].map(([k, v]) => (
                          <tr key={k} className="border-b border-slate-100"><td className="py-2 font-medium text-slate-600">{k}</td><td className="py-2 text-right text-slate-800">{v}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </section>
                ) : (
                <div className="grid gap-5">
                  <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="mb-3 font-serif text-lg font-bold">String design</h2>
                    <table className="w-full text-sm">
                      {(() => {
                      const numStrings = result.panels > 15 ? Math.ceil(result.panels / 15) : 1;
                      const panelsPerString = Math.ceil(result.panels / numStrings);
                      const is3Phase = inverterKw > 5 || segment === "commercial";
                      return (
                        <tbody>
                          {[
                            ["Panel", "LONGi LR7-72HVH-645M (example 645 W module)"],
                            ["Strings", `${numStrings} ${numStrings === 1 ? "string" : "strings"} of ${panelsPerString} panels (${result.panels} panels in total)`],
                            ["String voltage, cold morning (Voc at -5 °C)", `${Math.round(panelsPerString * 57)} V (inverter limit ${is3Phase ? "1100 V" : "600 V"})`],
                            ["String voltage, hot noon (Vmp at 70 °C cell)", `${Math.round(panelsPerString * 39.25)} V (MPPT window ${is3Phase ? "140-1000 V" : "40-560 V"})`],
                            ["String current (Imp / Isc)", `14.51 A / 15.21 A per string`],
                            ["Inverter", `${inverterKw} kW ${is3Phase ? "three-phase" : "single-phase"} ${systemType === "hybrid" ? "hybrid" : "string"} inverter`],
                          ].map(([k, v]) => (
                            <tr key={k} className="border-b border-slate-100"><td className="py-2 text-slate-500">{k}</td><td className="py-2 font-medium text-right">{v}</td></tr>
                          ))}
                        </tbody>
                      );
                    })()}
                    </table>
                  </section>
                  <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="mb-3 font-serif text-lg font-bold">Protection and metering</h2>
                    {(() => {
                      const is3Phase = inverterKw > 5 || segment === "commercial";
                      return (
                        <table className="w-full text-sm">
                          <tbody>
                            {[
                              ["DC isolator (per MPPT input)", is3Phase ? "1000 V DC, 20 A" : "600 V DC, 20 A"],
                              ["DC surge protection", is3Phase ? "Type 2 DC, Ucpv ≥ 900 V" : "Type 2 DC, Ucpv ≥ 500 V"],
                              ["AC breaker (per inverter)", is3Phase ? `100 A, 4-pole (inverter output ~${(inverterKw * 1.44).toFixed(1)} A)` : `32 A, 2-pole (inverter output ~${(inverterKw * 4.34).toFixed(1)} A)`],
                              ["AC surge protection", is3Phase ? "Type 2 AC, 3-phase 275 V (L-N)" : "Type 2 AC, 275 V (L-N)"],
                              ["Earthing", "Frame, structure & inverter bonded to earth pit; IEC 62305"],
                              ["Metering", "Bidirectional (net) meter installed by the DISCO"],
                            ].map(([k, v]) => (
                              <tr key={k} className="border-b border-slate-100"><td className="py-2 text-slate-500">{k}</td><td className="py-2 font-medium text-right">{v}</td></tr>
                            ))}
                          </tbody>
                        </table>
                      );
                    })()}
                  </section>
                </div>
                )}

                {/* 12-item Bill of Quantities */}
                <section className="rounded-xl border border-slate-200 bg-white p-5">
                  <h2 className="mb-3 font-serif text-lg font-bold">Bill of quantities (tentative)</h2>
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[680px] text-sm">
                      <thead><tr className="border-b text-left text-slate-500"><th className="py-2">#</th><th>Item</th><th>Specification</th><th>Qty</th><th>Unit</th>{segment !== "commercial" && <><th>Rate</th><th className="text-right">Amount (Rs)</th></>}</tr></thead>
                      <tbody>
                        {boqRows.map(([idx, item, spec, qty, unit, rateLabel, amt]) => (
                          <tr key={idx as string} className="border-b border-slate-100"><td className="py-2">{idx}</td><td className="font-medium">{item}</td><td className="text-slate-600">{spec}</td><td>{qty}</td><td>{unit}</td>{segment !== "commercial" && <><td className="text-slate-500">{rateLabel}</td><td className="text-right">{Number(amt) > 0 ? number(Number(amt)) : "not included"}</td></>}</tr>
                        ))}
                        {segment !== "commercial" ? (
                          <tr className="font-bold"><td className="py-2" colSpan={6}>Total (typical rates)</td><td className="text-right">Rs {number(result.cost)}</td></tr>
                        ) : (
                          <tr className="font-bold"><td className="py-2" colSpan={4}>Turnkey EPC total</td><td className="text-right">Rs {number(result.cost)}</td></tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </section>

                {/* Compare layouts & On-grid vs Hybrid / Fixed tilt & Sensitivity */}
                <div className="grid gap-5">
                  {segment === "utility" ? (
                    <>
                      <section className="rounded-xl border border-slate-200 bg-white p-5">
                        <h2 className="mb-3 font-serif text-lg font-bold">Fixed tilt or tracker?</h2>
                        <div className="overflow-x-auto">
                          <table className="w-full min-w-[460px] text-sm">
                            <thead><tr className="border-b text-left text-xs text-slate-500"><th className="py-1.5 pr-2">Mounting</th><th className="pr-2">Energy yr 1</th><th className="pr-2">CF</th><th className="pr-2">Capital cost</th><th className="pr-2">LCOE</th><th className="pr-2">Return</th><th>Land</th></tr></thead>
                            <tbody>
                              <tr className="border-b border-slate-100"><td className="py-2 pr-2 whitespace-nowrap">Fixed tilt{utilityTracking === "fixed" ? " (chosen)" : ""}</td><td className="pr-2 whitespace-nowrap">{((result.annualGeneration / (utilityTracking === "tracker" ? 1.243 : 1)) / 1e6).toFixed(1)} GWh</td><td className="pr-2">24.0%</td><td className="pr-2 whitespace-nowrap">USD {((result.kwp * 600) / 1e6).toFixed(1)} m</td><td className="pr-2 whitespace-nowrap">{(((result.kwp * 600 * 0.11017 + result.kwp * 10.95) / ((result.annualGeneration / (utilityTracking === "tracker" ? 1.243 : 1)) * 0.9715)) * 100).toFixed(2)} ¢</td><td className="pr-2">6.3%</td><td className="whitespace-nowrap">{number(Math.round((result.kwp / 1000) / 0.35))} acres</td></tr>
                              <tr><td className="py-2 pr-2 whitespace-nowrap">Single-axis tracker{utilityTracking === "tracker" ? " (chosen)" : ""}</td><td className="pr-2 whitespace-nowrap">{(((result.annualGeneration / (utilityTracking === "tracker" ? 1.243 : 1)) * 1.243) / 1e6).toFixed(1)} GWh</td><td className="pr-2">29.8%</td><td className="pr-2 whitespace-nowrap">USD {((result.kwp * 650) / 1e6).toFixed(1)} m</td><td className="pr-2 whitespace-nowrap">{(((result.kwp * 650 * 0.11017 + result.kwp * 12) / (((result.annualGeneration / (utilityTracking === "tracker" ? 1.243 : 1)) * 1.243) * 0.9715)) * 100).toFixed(2)} ¢</td><td className="pr-2">8.2%</td><td className="whitespace-nowrap">{number(Math.round((result.kwp / 1000) / 0.24))} acres</td></tr>
                            </tbody>
                          </table>
                        </div>
                      </section>
                      <section className="rounded-xl border border-slate-200 bg-white p-5">
                        <h2 className="mb-3 font-serif text-lg font-bold">LCOE sensitivity (US cents per unit)</h2>
                        <table className="w-full text-sm">
                          <thead><tr className="border-b text-left text-xs text-slate-500"><th className="py-1.5">WACC</th><th>Low capex</th><th>Typical capex</th><th>High capex</th></tr></thead>
                          <tbody>
                            {[
                              [0.06, 0.0787],
                              [0.08, 0.0940],
                              [0.10, 0.11017],
                              [0.12, 0.1272],
                            ].map(([wacc, crf]) => {
                              const omUsd = result.kwp * (utilityTracking === "tracker" ? 12 : 10.95);
                              const l = (c: number) => (((result.kwp * (c + (utilityTracking === "tracker" ? 50 : 0)) * crf + omUsd) / (result.annualGeneration * 0.9715)) * 100).toFixed(2);
                              return (
                                <tr key={wacc} className="border-b border-slate-100"><td className="py-2">{Math.round(wacc * 100)}%{wacc === 0.10 ? " (chosen)" : ""}</td><td>{l(525)} ¢</td><td>{l(600)} ¢</td><td>{l(691)} ¢</td></tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </section>
                    </>
                  ) : (
                    <>
                      <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="mb-3 font-serif text-lg font-bold">Compare panel layouts</h2>
                    <div className="overflow-x-auto">
                      <table className="w-full min-w-[480px] text-sm">
                        <thead><tr className="border-b text-left text-xs text-slate-500"><th className="py-1.5 pr-3">Layout</th><th className="pr-3">Size</th><th className="pr-3">Units/yr</th><th className="pr-3">Area</th><th className="pr-3">Typical cost</th><th>Payback</th></tr></thead>
                        <tbody>
                          {(segment === "commercial" ? [
                            ["South, best tilt (chosen)", result.kwp, result.annualGeneration, Math.round(result.kwp / 0.155), result.cost, result.payback],
                            ["South, 10° tilt", result.kwp, result.annualGeneration * 0.9568, Math.round(result.kwp / 0.161), result.cost, result.payback * 1.071],
                            ["East-west, 15°", result.kwp, result.annualGeneration * 0.8819, Math.round(result.kwp / 0.242), result.cost, result.payback * 1.143],
                          ] : [
                            ["South, best tilt (chosen)", Math.floor(result.kwp * 100) / 100, result.annualGeneration, Math.round(result.kwp * 6.79), result.cost, result.payback],
                            ["South, 10° tilt", Math.ceil((result.kwp / 0.967) / 0.645) * 0.645, result.annualGeneration * 0.98995, Math.round(result.kwp * 5.988), result.cost * 1.0645, result.payback * 1.071],
                            ["East-west, 15°", Math.ceil((result.kwp / 0.879) / 0.645) * 0.645, result.annualGeneration * 1.00357, Math.round(result.kwp * 5.453), result.cost * 1.1146, result.payback * 1.107],
                          ]).map((row) => (
                            <tr key={row[0] as string} className="border-b border-slate-100"><td className="py-2 pr-3 whitespace-nowrap">{row[0]}</td><td className="pr-3 whitespace-nowrap">{segment === "commercial" ? Number(row[1]).toFixed(1) : Number(row[1]).toFixed(2)} kWp</td><td className="pr-3 whitespace-nowrap">{number(Number(row[2]))}</td><td className="pr-3 whitespace-nowrap">{row[3]} m²</td><td className="pr-3 whitespace-nowrap">{money(Number(row[4]))}</td><td className="whitespace-nowrap">{Number(row[5]).toFixed(1)} yrs</td></tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  </section>
                  {segment === "commercial" ? (
                    <section className="rounded-xl border border-slate-200 bg-white p-5">
                      <h2 className="mb-3 font-serif text-lg font-bold">If electricity prices rise</h2>
                      <div className="overflow-x-auto">
                        <table className="w-full min-w-[440px] text-sm">
                          <thead><tr className="border-b text-left text-xs text-slate-500"><th className="py-1.5 pr-3">Rate rise</th><th className="pr-3">Average yearly saving</th><th className="pr-3">25-year net saving</th><th>Payback</th></tr></thead>
                        <tbody>
                          {[0, 0.03, 0.06].map((esc) => {
                            const usedRev1 = result.used * rate;
                            const expRev1 = result.exported * buyback;
                            const total25 = Array.from({ length: 25 }, (_, y) => (usedRev1 * Math.pow(1 + esc, y) + expRev1) * Math.pow(0.996, y) - omAnnual).reduce((a, b) => a + b, 0);
                            const net25 = total25 - result.cost - Math.ceil(result.kwp / 1.25) * 14000;
                            const avgYr = total25 / 25 + omAnnual;
                            return (
                              <tr key={esc} className="border-b border-slate-100">
                                <td className="py-2 pr-3 whitespace-nowrap">{Math.round(esc * 100)}% a year{esc === 0 ? " (chosen)" : ""}</td>
                                <td className="pr-3 whitespace-nowrap">Rs {number(avgYr)}</td>
                                <td className="pr-3 whitespace-nowrap">Rs {(net25 / 1e7).toFixed(2)} cr</td>
                                <td className="whitespace-nowrap">{result.payback.toFixed(1)} yrs</td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                      </div>
                    </section>
                  ) : (
                    <section className="rounded-xl border border-slate-200 bg-white p-5">
                      <h2 className="mb-3 font-serif text-lg font-bold">On-grid or hybrid?</h2>
                      <table className="w-full text-sm">
                        <thead><tr className="border-b text-left text-xs text-slate-500"><th className="py-1.5">System</th><th>Typical cost</th><th>Yearly saving</th><th>Payback</th><th>Backup</th></tr></thead>
                        <tbody>
                          <tr className="border-b"><td className="py-2">On-grid</td><td>{money(onGridTotal)}</td><td>Rs {number(result.annualGeneration * (0.5 * rate + 0.5 * buyback))}</td><td>{(onGridTotal / (result.annualGeneration * (0.5 * rate + 0.5 * buyback))).toFixed(1)} yrs</td><td>None</td></tr>
                          <tr><td className="py-2">Hybrid + {battery} kWh</td><td>{money(hybridTotal)}</td><td>Rs {number(result.annualGeneration * (0.8 * rate + 0.2 * buyback))}</td><td>{(hybridTotal / (result.annualGeneration * (0.8 * rate + 0.2 * buyback))).toFixed(1)} yrs</td><td>~{(battery * 0.9).toFixed(1)} kWh usable</td></tr>
                        </tbody>
                      </table>
                    </section>
                  )}
                    </>
                  )}
                </div>

                {/* Roof layout sketch (Home & C&I only) / Site and impact (Utility) */}
                {segment === "utility" ? (
                  <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="mb-3 font-serif text-lg font-bold">Site and impact</h2>
                    <div className="space-y-2 text-sm">
                      <div className="flex justify-between border-b border-slate-100 pb-2"><span className="text-slate-600">Land needed</span><b>about {number(Math.round((result.kwp / 1000) / (utilityTracking === "tracker" ? 0.24 : 0.35)))} acres</b></div>
                      <div className="flex justify-between border-b border-slate-100 pb-2"><span className="text-slate-600">CO₂ avoided in year 1</span><b>about {number(Math.round(result.annualGeneration * 0.000308))} tonnes</b></div>
                      <div className="flex justify-between"><span className="text-slate-600">Equivalent homes</span><b>about {number(Math.round(result.annualGeneration / 3600))} homes (using 300 units/month)</b></div>
                    </div>
                  </section>
                ) : (
                  <section className="rounded-xl border border-slate-200 bg-white p-5">
                    <h2 className="mb-3 font-serif text-lg font-bold">Roof layout sketch (seen from above)</h2>
                  {(() => {
                    const maxCols = result.panels > 20 ? 14 : 4;
                    const cols = Math.min(maxCols, result.panels);
                    const rows = Math.ceil(result.panels / maxCols);
                    const widthM = (cols * 1.15).toFixed(1);
                    const heightM = (rows === 1 ? 2.1 : (rows - 1) * 3.38 + 2.1).toFixed(1);
                    const areaM2 = Math.round(Number(widthM) * Number(heightM));
                    return (
                      <div className="rounded-lg border border-slate-100 bg-white p-4">
                        <p className="text-xs font-bold text-[#172037]">Panel layout seen from above: {result.panels} panels, {rows} {rows === 1 ? "row" : "rows"}</p>
                        <div className="mt-1.5 mb-3 flex flex-wrap gap-5 text-[11px] text-slate-600">
                          <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-3 rounded-sm bg-[#172037]" />Panel (2.38 × 1.13 m)</span>
                          <span className="flex items-center gap-1.5"><span className="inline-block h-3 w-3 rounded-sm bg-[#f5f1e8] border border-slate-300" />Shade-free gap</span>
                        </div>
                        <div className="flex items-stretch gap-3">
                          <div className="flex flex-col items-center justify-between py-1 text-[11px] font-bold text-[#172037]">
                            <span className="h-px w-2 bg-slate-400" />
                            <span className="-rotate-90 whitespace-nowrap">{heightM} m</span>
                            <span className="h-px w-2 bg-slate-400" />
                          </div>
                          <div className="flex-1 max-w-md">
                            <div className="space-y-6 rounded border border-dashed border-slate-300 bg-[#f5f1e8] p-1">
                              {Array.from({ length: rows }, (_, r) => {
                                const count = Math.min(maxCols, result.panels - r * maxCols);
                                return (
                                  <div key={r} className="grid gap-1" style={{ gridTemplateColumns: `repeat(${maxCols}, minmax(0, 1fr))` }}>
                                    {Array.from({ length: count }, (_, c) => (
                                      <div key={c} className="h-12 rounded-[2px] bg-[#172037]" />
                                    ))}
                                  </div>
                                );
                              })}
                            </div>
                            <div className="mt-2 flex items-center justify-between text-[11px] font-bold text-[#172037]">
                              <span className="h-2 w-px bg-slate-400" />
                              <span className="h-px flex-1 bg-slate-400 mx-1" />
                              <span>{widthM} m</span>
                              <span className="h-px flex-1 bg-slate-400 mx-1" />
                              <span className="h-2 w-px bg-slate-400" />
                            </div>
                            <p className="mt-2 text-[11px] text-slate-500">Row pitch 3.88 m · tilt 34° · area {areaM2} m² ({Math.round(areaM2 * 10.764)} sq ft)</p>
                            <p className="mt-0.5 text-[11px] font-bold text-[#f47b16]">South ↓ (panels face this way)</p>
                          </div>
                        </div>
                      </div>
                    );
                  })()}
                  </section>
                )}

                {/* PDF & WhatsApp CTA */}
                <section className="rounded-xl border border-orange-200 bg-white p-5">
                  <h2 className="font-serif text-lg font-bold">Your P2G solar estimate (PDF)</h2>
                  <p className="mt-1 text-sm text-slate-600">Download or print the complete estimate with calculations, charts, BOM, design assumptions and sources.</p>
                  <input type="text" placeholder="Your name (optional, printed on the PDF)" value={customerName} onChange={(e) => setCustomerName(e.target.value)} className="mt-3 w-full max-w-md rounded-lg border border-slate-200 px-3 py-2 text-sm" />
                  <div className="mt-3 flex flex-wrap gap-2">
                    <button type="button" onClick={() => downloadEstimatePdf(result, city, systemType, customerName, { monthlyUnits, rate, buyback, selfUse, battery, pvYield, seasonalityWeights: monthlySeasonality, net25: cash[25]?.cumulative, segment, utilityMw, utilityTracking, coverage })} className="rounded-lg bg-[#f47b16] px-4 py-2 text-sm font-bold text-white">Download P2G estimate (PDF)</button>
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
              <h2 className="mb-3 font-serif text-lg font-bold">{segment === "commercial" ? "Rates and assumptions used" : "Market rates used (updated 2026-04-20)"}</h2>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] text-sm">
                  <thead><tr className="border-b text-left text-slate-500"><th className="py-2">{segment === "commercial" ? "Item" : "Item"}</th><th>{segment === "commercial" ? "Value" : "Low – Typical – High"}</th><th>Notes</th></tr></thead>
                  <tbody>
                    {(segment === "commercial" ? [
                      ["Turnkey EPC cost", "Rs 78 – 90 – 110 / W", "Panels, 3-phase inverters, structure, cables, protection, installation"],
                      ["C&I tariffs", "B1, B2, B3, A-2", "NEPRA commercial & industrial daytime energy rates"],
                      ["O&M", "1.6% / yr", "Annual cleaning, inspection and preventive maintenance"],
                      ["Degradation", "1% yr 1, then 0.4% / yr", "Standard Tier-1 N-type module warranty curve"],
                      ["Inverter replacement", "Year 12 (Rs 14,000 / kWac)", "Mid-life string inverter replacement allowance"],
                      ["Net billing", "Up to 1 MW", "Exports credited at Rs 8.13/kWh; zero-export above 1 MW"],
                    ] : [
                      ["Solar panels (645 W)", "Rs 38,000 – 41,200 – 49,800 / kWp", "Tier-1 N-type bifacial"],
                      ["Elevated structure", "Rs 22,000 / kWp", "Galvanised steel, 10–12 ft"],
                      ["On-grid inverter", "Rs 14,000 – 20,000 – 26,000 / kWp", "3-phase / 1-phase IP65"],
                      ["Hybrid inverter", "Rs 23,300 – 33,300 – 43,300 / kWp", "Dual MPPT + battery port"],
                      ["Lithium battery (5 kWh)", "Rs 250,000 / unit", "LiFePO4 48 V / HV"],
                      ["BOS, cables & earthing", "Rs 21,900 / kWp + Rs 50,000", "DC/AC SPD, breakers, earth pits"],
                    ]).map(([item, range, notes]) => (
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
