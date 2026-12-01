import fs from 'fs';
import path from 'path';
import { createRequire } from 'module';

const require = createRequire(import.meta.url);

export interface StoredTelemetryRecord {
  id: string;
  createdAt: number;
  timestampIso: string;
  userId: string;
  userEmail: string;
  displayName: string;
  deviceId: string;
  regionCode: string;
  ipAddress: string;
  ipForwarded: string;
  ipCity: string;
  ipCountry: string;
  ipIsp: string;
  fingerprint: string;
  userAgent: string;
  platform: string;
  screen: string;
  viewport: string;
  touchPoints: number;
  language: string;
  timezone: string;
  timezoneOffset: number;
  cores: string;
  memory: string;
  connectionType: string;
  downlinkMbps: string;
  rttMs: string;
  gpuVendor: string;
  gpuRenderer: string;
  batteryLevel: string;
  batteryCharging: string;
  audioSampleRate: string;
  colorDepth: string;
  orientation: string;
  pwaStandalone: boolean;
  pdfViewerEnabled: boolean;
  saveData: boolean;
  cookieEnabled: boolean;
  doNotTrack: string;
  adblockDetected: boolean;
  referrer: string;
  localTime: string;
  currentSection: string;
  eventName: string;
  eventDetails: string;
  sessionId: string;
}

export interface StoredIpRecord {
  ipAddress: string;
  regionCode: string;
  countryName: string;
  city: string;
  isp: string;
  firstSeen: number;
  lastSeen: number;
  hitCount: number;
  lastUserId: string;
  lastUserEmail: string;
  lastDisplayName: string;
  lastDeviceId: string;
  userIds: string[];
  deviceIds: string[];
  lastUserAgent: string;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const SQLITE_PATH = path.join(DATA_DIR, 'aha_analytics.sqlite');
const JSON_FALLBACK_PATH = path.join(DATA_DIR, 'aha_analytics_fallback.json');
const MAX_STORED_LOGS = 5000;

let sqliteDb: any = null;
let engineName: string = 'SQLite (aha_analytics.sqlite)';

interface JsonStoreState {
  logs: StoredTelemetryRecord[];
  ips: Record<string, StoredIpRecord>;
}

let jsonState: JsonStoreState = { logs: [], ips: {} };

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function initDatabase() {
  ensureDataDir();
  try {
    const sqliteMod = require('node:sqlite');
    const DatabaseSync = sqliteMod.DatabaseSync;
    const db = new DatabaseSync(SQLITE_PATH);

    db.exec(`
      PRAGMA journal_mode = WAL;
      PRAGMA synchronous = NORMAL;

      CREATE TABLE IF NOT EXISTS telemetry_logs (
        id TEXT PRIMARY KEY,
        created_at INTEGER NOT NULL,
        timestamp_iso TEXT NOT NULL,
        user_id TEXT NOT NULL,
        user_email TEXT NOT NULL,
        display_name TEXT NOT NULL,
        device_id TEXT NOT NULL,
        region_code TEXT NOT NULL,
        ip_address TEXT NOT NULL,
        ip_forwarded TEXT NOT NULL,
        ip_city TEXT NOT NULL,
        ip_country TEXT NOT NULL,
        ip_isp TEXT NOT NULL,
        fingerprint TEXT NOT NULL,
        user_agent TEXT NOT NULL,
        platform TEXT NOT NULL,
        screen TEXT NOT NULL,
        viewport TEXT NOT NULL,
        touch_points INTEGER NOT NULL,
        language TEXT NOT NULL,
        timezone TEXT NOT NULL,
        timezone_offset INTEGER NOT NULL,
        cores TEXT NOT NULL,
        memory TEXT NOT NULL,
        connection_type TEXT NOT NULL,
        downlink_mbps TEXT NOT NULL,
        rtt_ms TEXT NOT NULL,
        gpu_vendor TEXT NOT NULL,
        gpu_renderer TEXT NOT NULL,
        battery_level TEXT NOT NULL,
        battery_charging TEXT NOT NULL,
        audio_sample_rate TEXT NOT NULL,
        color_depth TEXT NOT NULL,
        orientation TEXT NOT NULL,
        pwa_standalone INTEGER NOT NULL,
        pdf_viewer_enabled INTEGER NOT NULL,
        save_data INTEGER NOT NULL,
        cookie_enabled INTEGER NOT NULL,
        do_not_track TEXT NOT NULL,
        adblock_detected INTEGER NOT NULL,
        referrer TEXT NOT NULL,
        local_time TEXT NOT NULL,
        current_section TEXT NOT NULL,
        event_name TEXT NOT NULL,
        event_details TEXT NOT NULL,
        session_id TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_telemetry_created_at ON telemetry_logs(created_at DESC);
      CREATE INDEX IF NOT EXISTS idx_telemetry_ip ON telemetry_logs(ip_address);
      CREATE INDEX IF NOT EXISTS idx_telemetry_user ON telemetry_logs(user_id);

      CREATE TABLE IF NOT EXISTS ip_registry (
        ip_address TEXT PRIMARY KEY,
        region_code TEXT NOT NULL,
        country_name TEXT NOT NULL,
        city TEXT NOT NULL,
        isp TEXT NOT NULL,
        first_seen INTEGER NOT NULL,
        last_seen INTEGER NOT NULL,
        hit_count INTEGER NOT NULL,
        last_user_id TEXT NOT NULL,
        last_user_email TEXT NOT NULL,
        last_display_name TEXT NOT NULL,
        last_device_id TEXT NOT NULL,
        user_ids_json TEXT NOT NULL,
        device_ids_json TEXT NOT NULL,
        last_user_agent TEXT NOT NULL
      );

      CREATE INDEX IF NOT EXISTS idx_ip_last_seen ON ip_registry(last_seen DESC);
    `);

    sqliteDb = db;
    engineName = 'SQLite (aha_analytics.sqlite)';
  } catch (err) {
    // Graceful JSON persistence fallback if node:sqlite is unavailable
    engineName = 'JSON Analytics Vault (aha_analytics_fallback.json)';
    if (fs.existsSync(JSON_FALLBACK_PATH)) {
      try {
        const raw = fs.readFileSync(JSON_FALLBACK_PATH, 'utf-8');
        const parsed = JSON.parse(raw);
        if (parsed && Array.isArray(parsed.logs) && parsed.ips) {
          jsonState = parsed;
        }
      } catch {
        jsonState = { logs: [], ips: {} };
      }
    }
  }
}

initDatabase();

function persistJsonFallback() {
  try {
    ensureDataDir();
    fs.writeFileSync(JSON_FALLBACK_PATH, JSON.stringify(jsonState), 'utf-8');
  } catch {
    // ignore disk errors
  }
}

export function getAnalyticsDbEngine(): string {
  return engineName;
}

function mapSqliteRowToTelemetry(row: any): StoredTelemetryRecord {
  return {
    id: row.id,
    createdAt: Number(row.created_at),
    timestampIso: row.timestamp_iso,
    userId: row.user_id,
    userEmail: row.user_email,
    displayName: row.display_name,
    deviceId: row.device_id,
    regionCode: row.region_code,
    ipAddress: row.ip_address,
    ipForwarded: row.ip_forwarded,
    ipCity: row.ip_city,
    ipCountry: row.ip_country,
    ipIsp: row.ip_isp,
    fingerprint: row.fingerprint,
    userAgent: row.user_agent,
    platform: row.platform,
    screen: row.screen,
    viewport: row.viewport,
    touchPoints: Number(row.touch_points || 0),
    language: row.language,
    timezone: row.timezone,
    timezoneOffset: Number(row.timezone_offset || 0),
    cores: row.cores,
    memory: row.memory,
    connectionType: row.connection_type,
    downlinkMbps: row.downlink_mbps,
    rttMs: row.rtt_ms,
    gpuVendor: row.gpu_vendor,
    gpuRenderer: row.gpu_renderer,
    batteryLevel: row.battery_level,
    batteryCharging: row.battery_charging,
    audioSampleRate: row.audio_sample_rate,
    colorDepth: row.color_depth,
    orientation: row.orientation,
    pwaStandalone: Boolean(row.pwa_standalone),
    pdfViewerEnabled: Boolean(row.pdf_viewer_enabled),
    saveData: Boolean(row.save_data),
    cookieEnabled: Boolean(row.cookie_enabled),
    doNotTrack: row.do_not_track,
    adblockDetected: Boolean(row.adblock_detected),
    referrer: row.referrer,
    localTime: row.local_time,
    currentSection: row.current_section,
    eventName: row.event_name,
    eventDetails: row.event_details,
    sessionId: row.session_id,
  };
}

function safeParseArray(jsonStr: string): string[] {
  try {
    const parsed = JSON.parse(jsonStr);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function upsertIpRecord(rec: StoredTelemetryRecord, ipToSave: string) {
  if (!ipToSave || ipToSave === 'unknown') return;
  const now = rec.createdAt || Date.now();

  if (sqliteDb) {
    const existing = sqliteDb.prepare('SELECT * FROM ip_registry WHERE ip_address = ?').get(ipToSave);
    if (existing) {
      const userIds = safeParseArray(existing.user_ids_json);
      if (rec.userId && rec.userId !== 'anonymous' && !userIds.includes(rec.userId)) {
        userIds.unshift(rec.userId);
      }
      const deviceIds = safeParseArray(existing.device_ids_json);
      if (rec.deviceId && !deviceIds.includes(rec.deviceId)) {
        deviceIds.unshift(rec.deviceId);
      }

      sqliteDb.prepare(`
        UPDATE ip_registry SET
          region_code = ?,
          country_name = ?,
          city = ?,
          isp = ?,
          last_seen = ?,
          hit_count = hit_count + 1,
          last_user_id = ?,
          last_user_email = ?,
          last_display_name = ?,
          last_device_id = ?,
          user_ids_json = ?,
          device_ids_json = ?,
          last_user_agent = ?
        WHERE ip_address = ?
      `).run(
        rec.regionCode || existing.region_code,
        rec.ipCountry || existing.country_name,
        rec.ipCity || existing.city,
        rec.ipIsp || existing.isp,
        now,
        rec.userId || existing.last_user_id,
        rec.userEmail || existing.last_user_email,
        rec.displayName || existing.last_display_name,
        rec.deviceId || existing.last_device_id,
        JSON.stringify(userIds.slice(0, 50)),
        JSON.stringify(deviceIds.slice(0, 50)),
        rec.userAgent || existing.last_user_agent,
        ipToSave
      );
    } else {
      const userIds = rec.userId && rec.userId !== 'anonymous' ? [rec.userId] : [];
      const deviceIds = rec.deviceId ? [rec.deviceId] : [];
      sqliteDb.prepare(`
        INSERT INTO ip_registry (
          ip_address, region_code, country_name, city, isp,
          first_seen, last_seen, hit_count,
          last_user_id, last_user_email, last_display_name, last_device_id,
          user_ids_json, device_ids_json, last_user_agent
        ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        ipToSave,
        rec.regionCode || 'GL',
        rec.ipCountry || 'Unknown',
        rec.ipCity || 'Unknown',
        rec.ipIsp || 'Unknown',
        now,
        now,
        rec.userId || 'anonymous',
        rec.userEmail || 'anonymous',
        rec.displayName || 'Guest',
        rec.deviceId || '',
        JSON.stringify(userIds),
        JSON.stringify(deviceIds),
        rec.userAgent || ''
      );
    }
    return;
  }

  // JSON fallback
  const existing = jsonState.ips[ipToSave];
  if (existing) {
    if (rec.userId && rec.userId !== 'anonymous' && !existing.userIds.includes(rec.userId)) {
      existing.userIds.unshift(rec.userId);
    }
    if (rec.deviceId && !existing.deviceIds.includes(rec.deviceId)) {
      existing.deviceIds.unshift(rec.deviceId);
    }
    existing.regionCode = rec.regionCode || existing.regionCode;
    existing.countryName = rec.ipCountry || existing.countryName;
    existing.city = rec.ipCity || existing.city;
    existing.isp = rec.ipIsp || existing.isp;
    existing.lastSeen = now;
    existing.hitCount += 1;
    existing.lastUserId = rec.userId || existing.lastUserId;
    existing.lastUserEmail = rec.userEmail || existing.lastUserEmail;
    existing.lastDisplayName = rec.displayName || existing.lastDisplayName;
    existing.lastDeviceId = rec.deviceId || existing.lastDeviceId;
    existing.lastUserAgent = rec.userAgent || existing.lastUserAgent;
  } else {
    jsonState.ips[ipToSave] = {
      ipAddress: ipToSave,
      regionCode: rec.regionCode || 'GL',
      countryName: rec.ipCountry || 'Unknown',
      city: rec.ipCity || 'Unknown',
      isp: rec.ipIsp || 'Unknown',
      firstSeen: now,
      lastSeen: now,
      hitCount: 1,
      lastUserId: rec.userId || 'anonymous',
      lastUserEmail: rec.userEmail || 'anonymous',
      lastDisplayName: rec.displayName || 'Guest',
      lastDeviceId: rec.deviceId || '',
      userIds: rec.userId && rec.userId !== 'anonymous' ? [rec.userId] : [],
      deviceIds: rec.deviceId ? [rec.deviceId] : [],
      lastUserAgent: rec.userAgent || '',
    };
  }
}

export function insertTelemetryRecord(rec: StoredTelemetryRecord, allObservedIps: string[] = []): void {
  const uniqueIps = Array.from(new Set([rec.ipAddress, ...allObservedIps].map((v) => v.trim()).filter(Boolean)));

  if (sqliteDb) {
    sqliteDb.prepare(`
      INSERT OR REPLACE INTO telemetry_logs (
        id, created_at, timestamp_iso, user_id, user_email, display_name,
        device_id, region_code, ip_address, ip_forwarded, ip_city, ip_country, ip_isp,
        fingerprint, user_agent, platform, screen, viewport, touch_points,
        language, timezone, timezone_offset, cores, memory, connection_type,
        downlink_mbps, rtt_ms, gpu_vendor, gpu_renderer, battery_level, battery_charging,
        audio_sample_rate, color_depth, orientation, pwa_standalone, pdf_viewer_enabled,
        save_data, cookie_enabled, do_not_track, adblock_detected, referrer,
        local_time, current_section, event_name, event_details, session_id
      ) VALUES (
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?,
        ?, ?, ?, ?, ?
      )
    `).run(
      rec.id, rec.createdAt, rec.timestampIso, rec.userId, rec.userEmail, rec.displayName,
      rec.deviceId, rec.regionCode, rec.ipAddress, rec.ipForwarded, rec.ipCity, rec.ipCountry, rec.ipIsp,
      rec.fingerprint, rec.userAgent, rec.platform, rec.screen, rec.viewport, rec.touchPoints,
      rec.language, rec.timezone, rec.timezoneOffset, rec.cores, rec.memory, rec.connectionType,
      rec.downlinkMbps, rec.rttMs, rec.gpuVendor, rec.gpuRenderer, rec.batteryLevel, rec.batteryCharging,
      rec.audioSampleRate, rec.colorDepth, rec.orientation, rec.pwaStandalone ? 1 : 0, rec.pdfViewerEnabled ? 1 : 0,
      rec.saveData ? 1 : 0, rec.cookieEnabled ? 1 : 0, rec.doNotTrack, rec.adblockDetected ? 1 : 0, rec.referrer,
      rec.localTime, rec.currentSection, rec.eventName, rec.eventDetails, rec.sessionId
    );

    uniqueIps.forEach((ip) => upsertIpRecord(rec, ip));

    // Keep table bounded to prevent runaway disk growth
    sqliteDb.prepare(`
      DELETE FROM telemetry_logs
      WHERE id NOT IN (SELECT id FROM telemetry_logs ORDER BY created_at DESC LIMIT ?)
    `).run(MAX_STORED_LOGS);
    return;
  }

  jsonState.logs.unshift(rec);
  if (jsonState.logs.length > MAX_STORED_LOGS) {
    jsonState.logs = jsonState.logs.slice(0, MAX_STORED_LOGS);
  }
  uniqueIps.forEach((ip) => upsertIpRecord(rec, ip));
  persistJsonFallback();
}

export function listTelemetryAndIps(limitCount: number = 1000): {
  logs: StoredTelemetryRecord[];
  ipRegistry: StoredIpRecord[];
  dbEngine: string;
} {
  const safeLimit = Math.max(1, Math.min(2000, limitCount));

  if (sqliteDb) {
    const logRows = sqliteDb.prepare('SELECT * FROM telemetry_logs ORDER BY created_at DESC LIMIT ?').all(safeLimit);
    const ipRows = sqliteDb.prepare('SELECT * FROM ip_registry ORDER BY last_seen DESC LIMIT 1000').all();

    const logs = logRows.map(mapSqliteRowToTelemetry);
    const ipRegistry: StoredIpRecord[] = ipRows.map((r: any) => ({
      ipAddress: r.ip_address,
      regionCode: r.region_code,
      countryName: r.country_name,
      city: r.city,
      isp: r.isp,
      firstSeen: Number(r.first_seen),
      lastSeen: Number(r.last_seen),
      hitCount: Number(r.hit_count),
      lastUserId: r.last_user_id,
      lastUserEmail: r.last_user_email,
      lastDisplayName: r.last_display_name,
      lastDeviceId: r.last_device_id,
      userIds: safeParseArray(r.user_ids_json),
      deviceIds: safeParseArray(r.device_ids_json),
      lastUserAgent: r.last_user_agent,
    }));

    return { logs, ipRegistry, dbEngine: engineName };
  }

  return {
    logs: jsonState.logs.slice(0, safeLimit),
    ipRegistry: Object.values(jsonState.ips).sort((a, b) => b.lastSeen - a.lastSeen),
    dbEngine: engineName,
  };
}

export function deleteTelemetryRecordById(id: string): boolean {
  if (sqliteDb) {
    const result = sqliteDb.prepare('DELETE FROM telemetry_logs WHERE id = ?').run(id);
    return Number(result?.changes || 0) > 0;
  }
  const before = jsonState.logs.length;
  jsonState.logs = jsonState.logs.filter((item) => item.id !== id);
  persistJsonFallback();
  return jsonState.logs.length !== before;
}

export function purgeAllTelemetryRecords(includeIpRegistry: boolean = false): number {
  if (sqliteDb) {
    const countRow = sqliteDb.prepare('SELECT COUNT(*) as cnt FROM telemetry_logs').get();
    const deleted = Number(countRow?.cnt || 0);
    sqliteDb.prepare('DELETE FROM telemetry_logs').run();
    if (includeIpRegistry) {
      sqliteDb.prepare('DELETE FROM ip_registry').run();
    }
    return deleted;
  }
  const deleted = jsonState.logs.length;
  jsonState.logs = [];
  if (includeIpRegistry) {
    jsonState.ips = {};
  }
  persistJsonFallback();
  return deleted;
}
