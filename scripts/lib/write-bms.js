const thermalFields = ['min_cell_voltage','max_cell_voltage','cell_voltage_delta_mv','min_cell_location','max_cell_location','avg_temp_c','min_temp_c','max_temp_c','min_temp_location','max_temp_location'];

// Caller supplies a connected client; both writes commit together.
async function writeBms(client, row) {
  const stamp = new Date(row.recorded_at).getTime();
  if (!Number.isFinite(stamp)) throw new Error('Invalid BMS timestamp');
  const thermal = Object.fromEntries(thermalFields.map(key => [key, row[key] ?? null]));
  Object.assign(thermal, {station_id: row.station_id, inverter_sn: row.inverter_sn,
    battery_sn: row.battery_sn, recorded_at: new Date(Math.floor(stamp / 600000) * 600000).toISOString()});
  const base = Object.fromEntries(Object.entries(row).filter(([key]) => !thermalFields.includes(key) && key !== 'raw'));
  for (const [table, data, conflict] of [
    ['solis_bms_telemetry', base, '(station_id,inverter_sn,battery_sn,recorded_at) DO NOTHING'],
    ['solis_bms_cell_temperature_10m', thermal, '(battery_sn,recorded_at) DO UPDATE SET ' + thermalFields.map(key => `${key}=EXCLUDED.${key}`).join(',')],
  ]) {
    const keys = Object.keys(data);
    await client.query(`INSERT INTO ${table} (${keys.join(',')}) VALUES (${keys.map((_,i)=>'$'+(i+1)).join(',')}) ON CONFLICT ${conflict}`, Object.values(data));
  }
}
module.exports = { writeBms };
