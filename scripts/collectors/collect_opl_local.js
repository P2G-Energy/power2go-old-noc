const https = require("https");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");

function loadEnv(file) {
  if (!fs.existsSync(file)) return {};
  return Object.fromEntries(fs.readFileSync(file, "utf8").split(/\r?\n/).filter(Boolean).filter(line => !line.trim().startsWith("#")).map(line => {
    const i = line.indexOf("=");
    return [line.slice(0, i).trim(), line.slice(i + 1).trim().replace(/^['"]|['"]$/g, "")];
  }));
}

const env = { ...loadEnv(path.join(__dirname, "..", "..", "frontend", ".env.local")), ...process.env };
const username = env.SOLIS_USERNAME;
const password = env.SOLIS_PASSWORD;
if (!username || !password) throw new Error("Missing SOLIS_USERNAME or SOLIS_PASSWORD");

const stationId = "1298491919450958553";
const stationName = "OPL Residence";
const inverterId = "1308675217950440077";
const base = "https://www.soliscloud.com";
const secret = "5704383536604a8bb94c83ebc059aa8c";
const keyId = "2424";
let cookie = "";

function post(apiPath, body) {
  return new Promise((resolve, reject) => {
    const bodyText = JSON.stringify(body);
    const date = new Date().toUTCString();
    const md5 = crypto.createHash("md5").update(bodyText).digest("base64");
    const sign = crypto.createHmac("sha1", secret).update(`POST\n${md5}\napplication/json\n${date}\n${apiPath.replace(/^\/api/, "")}`).digest("base64");
    const url = new URL(base + apiPath);
    const req = https.request({ hostname: url.hostname, path: apiPath, method: "POST", timeout: 25000, headers: {
      "Content-Type": "application/json;charset=UTF-8", "Content-MD5": md5, Authorization: `WEB ${keyId}:${sign}`, Time: date,
      Language: "2", "X-Cloud-Platform": "GLY", Version: "5.3.001", Platform: "Web", "Content-Length": Buffer.byteLength(bodyText), ...(cookie ? { Cookie: cookie } : {})
    }}, res => {
      const setCookie = res.headers["set-cookie"];
      if (setCookie) cookie = setCookie.map(v => v.split(";")[0]).join("; ");
      let raw = "";
      res.on("data", chunk => raw += chunk);
      res.on("end", () => { try { resolve(JSON.parse(raw)); } catch { reject(new Error(`Invalid response from ${apiPath}`)); } });
    });
    req.on("error", reject); req.on("timeout", () => req.destroy(new Error("SolisCloud request timed out"))); req.write(bodyText); req.end();
  });
}

function pktDate() { return new Date(Date.now() + 5 * 3600 * 1000).toISOString().slice(0, 10); }
function flatten(data) { return data?.data || data?.result || data; }

(async () => {
  const login = await post("/api/user/login2", { userInfo: username, passWord: crypto.createHash("md5").update(password).digest("hex"), yingZhenType: 1, localTime: Date.now(), localTimeZone: 5, language: "2" });
  if (!login?.success || (login?.code && login.code !== "0")) throw new Error(`SolisCloud login failed: ${login?.msg || "unknown error"}`);
  if (!cookie) cookie = `token=${login?.data?.token || login?.token}`;

  const date = pktDate();
  const [mixResponse, curveResponse] = await Promise.all([
    post("/api/station/detailMix", { stationId, id: stationId }),
    post("/api/chart/station/day/v2", { id: stationId, time: date, timeZone: 5 })
  ]);
  if (mixResponse?.success === false || curveResponse?.success === false) throw new Error(`SolisCloud data request failed: ${mixResponse?.msg || curveResponse?.msg || "unknown error"}`);
  const mix = flatten(mixResponse);
  const curve = flatten(curveResponse);
  const cutoff = Date.now() - 5 * 60 * 1000;
  const times = curve?.time || curve?.timeList || [];
  const recent = [];
  for (let i = 0; i < times.length; i++) {
    const raw = Number(times[i]);
    const epoch = raw > 1e12 ? raw : raw > 1e9 ? raw * 1000 : Date.parse(`${date}T${String(times[i]).slice(0, 8)}+05:00`);
    if (Number.isFinite(epoch) && epoch >= cutoff) recent.push({
      index: i, timestamp: new Date(epoch).toISOString(),
      batteryPower: curve.batteryPower?.[i] ?? curve.batteryPowerList?.[i] ?? null,
      soc: curve.batteryCapacitySocList?.[i] ?? null,
      solarPower: curve.pvAndAcCoupledPowerList?.[i] ?? curve.powerList?.[i] ?? null,
      gridPower: curve.psum?.[i] ?? null,
      loadPower: curve.totalAndSmartLoadPowerList?.[i] ?? curve.familyLoadPowerList?.[i] ?? curve.homeLoadPowerList?.[i] ?? null,
    });
  }
  const output = { collectedAt: new Date().toISOString(), stationId, stationName, date, windowMinutes: 5, live: mix, curvePoints: recent, source: "SolisCloud", persistedToSupabase: false };
  const outDir = path.join(process.cwd(), "output", "local-collections");
  fs.mkdirSync(outDir, { recursive: true });
  const outFile = path.join(outDir, `opl-residence-last-5min-${Date.now()}.json`);
  fs.writeFileSync(outFile, JSON.stringify(output, null, 2));
  console.log(JSON.stringify({ file: outFile, curvePoints: recent.length, persistedToSupabase: false }, null, 2));
})().catch(error => { console.error(error.message); process.exitCode = 1; });
