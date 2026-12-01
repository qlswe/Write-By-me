import express from "express";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { createServer as createViteServer } from "vite";
import { GoogleGenAI } from "@google/genai";
import {
  insertTelemetryRecord,
  listTelemetryAndIps,
  deleteTelemetryRecordById,
  purgeAllTelemetryRecords,
  getAnalyticsDbEngine,
  StoredTelemetryRecord,
} from "./serverDb";

let firebaseAppletCfg: { apiKey?: string; projectId?: string; firestoreDatabaseId?: string } = {};
try {
  const cfgPath = path.join(process.cwd(), 'firebase-applet-config.json');
  if (fs.existsSync(cfgPath)) {
    firebaseAppletCfg = JSON.parse(fs.readFileSync(cfgPath, 'utf-8'));
  }
} catch {
  firebaseAppletCfg = {};
}

const SUPER_ADMIN_EMAILS = new Set(['semegladysev527@gmail.com']);

interface CachedGeoInfo {
  regionCode: string;
  countryName: string;
  city: string;
  isp: string;
  cachedAt: number;
}

const geoCache = new Map<string, CachedGeoInfo>();
const authVerifyCache = new Map<string, { uid: string; email: string; role: string; expiresAt: number }>();

function normalizeIp(raw?: string | null): string {
  if (!raw || typeof raw !== 'string') return '';
  let cleaned = raw.trim();
  if (cleaned.startsWith('::ffff:')) {
    cleaned = cleaned.slice(7);
  }
  if (cleaned.startsWith('[') && cleaned.includes(']')) {
    cleaned = cleaned.slice(1, cleaned.indexOf(']'));
  } else if (/^\d+\.\d+\.\d+\.\d+:\d+$/.test(cleaned)) {
    cleaned = cleaned.split(':')[0];
  }
  return cleaned;
}

function isPrivateOrLocalIp(ip: string): boolean {
  if (!ip) return true;
  if (ip === '127.0.0.1' || ip === '::1' || ip === 'localhost' || ip === '0.0.0.0') return true;
  if (ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(ip)) return true;
  if (ip.toLowerCase().startsWith('fc') || ip.toLowerCase().startsWith('fd') || ip.toLowerCase().startsWith('fe80:')) return true;
  return false;
}

function inferRegionFromTimezone(timezone?: string, language?: string): string {
  const tz = (timezone || '').trim();
  const tzUpper = tz.toUpperCase();
  const russianZones = [
    'MOSCOW', 'YEKATERINBURG', 'NOVOSIBIRSK', 'VLADIVOSTOK', 'SAMARA', 'KALININGRAD',
    'KRASNOYARSK', 'IRKUTSK', 'OMSK', 'KAMCHATKA', 'MAGADAN', 'SAKHALIN', 'YAKUTSK',
    'TOMSK', 'BARNAUL', 'CHITA', 'SARATOV', 'VOLGOGRAD', 'ASTRAKHAN', 'ULYANOVSK', 'KIROV', 'ANADYR'
  ];
  if (russianZones.some(z => tzUpper.includes(z))) return 'RU';
  if (tzUpper.includes('MINSK')) return 'BY';
  if (tzUpper.includes('ALMATY') || tzUpper.includes('QYZYLORDA') || tzUpper.includes('AQTOBE') || tzUpper.includes('ASTANA')) return 'KZ';
  if (tzUpper.includes('KYIV') || tzUpper.includes('KIEV')) return 'UA';
  if (tzUpper.includes('TASHKENT')) return 'UZ';
  if (tzUpper.includes('TBILISI')) return 'GE';
  if (tzUpper.includes('YEREVAN')) return 'AM';
  if (tzUpper.includes('BAKU')) return 'AZ';
  if (tzUpper.includes('LONDON')) return 'GB';
  if (tzUpper.includes('BERLIN')) return 'DE';
  if (tzUpper.includes('PARIS')) return 'FR';
  if (tzUpper.includes('AMSTERDAM')) return 'NL';
  if (tzUpper.includes('WARSAW')) return 'PL';
  if (tzUpper.includes('ISTANBUL')) return 'TR';
  if (tzUpper.includes('NEW_YORK') || tzUpper.includes('LOS_ANGELES') || tzUpper.includes('CHICAGO') || tzUpper.includes('DENVER')) return 'US';
  if (tzUpper.includes('TORONTO') || tzUpper.includes('VANCOUVER')) return 'CA';
  if (tzUpper.includes('TOKYO')) return 'JP';
  if (tzUpper.includes('SEOUL')) return 'KR';
  if (tzUpper.includes('SHANGHAI') || tzUpper.includes('BEIJING')) return 'CN';

  const lang = (language || '').trim();
  if (lang.includes('-')) {
    const part = lang.split('-')[1]?.toUpperCase();
    if (part && /^[A-Z]{2}$/.test(part)) return part;
  }
  if (lang.toLowerCase().startsWith('ru')) return 'RU';
  return 'GL';
}

function extractRequestIps(req: express.Request, clientPublicIp?: string): { primaryIp: string; allIps: string[]; forwardedChain: string } {
  const candidates: string[] = [];
  const headerKeys = ['cf-connecting-ip', 'true-client-ip', 'x-real-ip', 'x-client-ip', 'fastly-client-ip'];
  for (const key of headerKeys) {
    const val = req.headers[key];
    if (typeof val === 'string') {
      const n = normalizeIp(val);
      if (n) candidates.push(n);
    }
  }
  const xff = req.headers['x-forwarded-for'];
  const forwardedRaw = typeof xff === 'string' ? xff : Array.isArray(xff) ? xff.join(',') : '';
  if (forwardedRaw) {
    forwardedRaw.split(',').forEach((part) => {
      const n = normalizeIp(part);
      if (n) candidates.push(n);
    });
  }
  const socketIp = normalizeIp(req.socket?.remoteAddress || req.ip || '');
  if (socketIp) candidates.push(socketIp);

  const validClientIp = normalizeIp(clientPublicIp);
  if (validClientIp && /^[0-9a-fA-F:.]{3,45}$/.test(validClientIp)) {
    candidates.push(validClientIp);
  }

  const allIps = Array.from(new Set(candidates.filter(Boolean)));
  const publicIp = allIps.find((ip) => !isPrivateOrLocalIp(ip));
  const primaryIp = publicIp || allIps[0] || 'unknown';
  return {
    primaryIp,
    allIps,
    forwardedChain: allIps.join(', '),
  };
}

async function resolveGeoInfo(
  ip: string,
  req: express.Request,
  timezone?: string,
  language?: string,
  clientRegion?: string
): Promise<{ regionCode: string; countryName: string; city: string; isp: string }> {
  const headerCountry = String(
    req.headers['cf-ipcountry'] ||
    req.headers['x-vercel-ip-country'] ||
    req.headers['x-appengine-country'] ||
    ''
  ).trim().toUpperCase();

  const tzRegion = inferRegionFromTimezone(timezone, language);
  const validHeaderRegion = /^[A-Z]{2}$/.test(headerCountry) && headerCountry !== 'XX' ? headerCountry : '';
  const validClientRegion = clientRegion && /^[A-Z]{2}$/.test(clientRegion.toUpperCase()) && clientRegion.toUpperCase() !== 'GL'
    ? clientRegion.toUpperCase()
    : '';

  if (ip && !isPrivateOrLocalIp(ip)) {
    const cached = geoCache.get(ip);
    if (cached && Date.now() - cached.cachedAt < 24 * 60 * 60 * 1000) {
      return {
        regionCode: cached.regionCode,
        countryName: cached.countryName,
        city: cached.city,
        isp: cached.isp,
      };
    }

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 1800);
      const geoRes = await fetch(`https://ipwho.is/${encodeURIComponent(ip)}`, { signal: controller.signal });
      clearTimeout(timeout);
      if (geoRes.ok) {
        const geoJson: any = await geoRes.json();
        if (geoJson && geoJson.success !== false && geoJson.country_code) {
          const info: CachedGeoInfo = {
            regionCode: String(geoJson.country_code).toUpperCase().slice(0, 2),
            countryName: String(geoJson.country || 'Unknown'),
            city: String(geoJson.city || 'Unknown'),
            isp: String(geoJson.connection?.isp || geoJson.connection?.org || 'Unknown'),
            cachedAt: Date.now(),
          };
          geoCache.set(ip, info);
          return {
            regionCode: info.regionCode,
            countryName: info.countryName,
            city: info.city,
            isp: info.isp,
          };
        }
      }
    } catch {
      // ignore timeout/network errors cleanly
    }
  }

  return {
    regionCode: validHeaderRegion || (tzRegion !== 'GL' ? tzRegion : validClientRegion || 'GL'),
    countryName: validHeaderRegion || (tzRegion === 'RU' ? 'Russia' : 'Local / Proxy'),
    city: timezone?.split('/')[1]?.replace(/_/g, ' ') || 'Unknown',
    isp: isPrivateOrLocalIp(ip) ? 'Local / Direct' : 'Unknown',
  };
}

async function verifyAdminOrModerator(req: express.Request): Promise<{ ok: boolean; uid?: string; email?: string; role?: string }> {
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token || !firebaseAppletCfg.apiKey) {
    return { ok: false };
  }

  const tokenKey = crypto.createHash('sha256').update(token).digest('hex');
  const cached = authVerifyCache.get(tokenKey);
  if (cached && cached.expiresAt > Date.now()) {
    return { ok: cached.role === 'admin' || cached.role === 'moderator', uid: cached.uid, email: cached.email, role: cached.role };
  }

  try {
    const lookupRes = await fetch(`https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(firebaseAppletCfg.apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ idToken: token }),
    });
    if (!lookupRes.ok) return { ok: false };
    const lookupJson: any = await lookupRes.json();
    const userObj = lookupJson?.users?.[0];
    if (!userObj?.localId) return { ok: false };

    const uid = String(userObj.localId);
    const email = String(userObj.email || '').toLowerCase();
    let role = 'user';

    if (SUPER_ADMIN_EMAILS.has(email)) {
      role = 'admin';
    } else if (firebaseAppletCfg.projectId) {
      const dbId = encodeURIComponent(firebaseAppletCfg.firestoreDatabaseId || '(default)');
      const docUrl = `https://firestore.googleapis.com/v1/projects/${encodeURIComponent(firebaseAppletCfg.projectId)}/databases/${dbId}/documents/users/${encodeURIComponent(uid)}`;
      const docRes = await fetch(docUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (docRes.ok) {
        const docJson: any = await docRes.json();
        role = String(docJson?.fields?.role?.stringValue || 'user');
      }
    }

    authVerifyCache.set(tokenKey, { uid, email, role, expiresAt: Date.now() + 60 * 1000 });
    return { ok: role === 'admin' || role === 'moderator', uid, email, role };
  } catch {
    return { ok: false };
  }
}

async function startServer() {
  const app = express();
  app.set('trust proxy', true);
  const PORT = 3000;

  app.use(express.json({ limit: '50mb' }));

  // Global Security Headers Middleware
  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-XSS-Protection', '1; mode=block');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    next();
  });

  const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
  if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
  }

  const ALLOWED_MEDIA_EXTS = new Set(['jpg', 'jpeg', 'png', 'webp', 'gif', 'mp4', 'webm', 'ogg', 'mov', 'mp3', 'wav', 'm4a']);

  // Serve static uploads for videos and media files safely
  app.use('/uploads', express.static(uploadsDir, {
    setHeaders: (res) => {
      res.setHeader('Access-Control-Allow-Origin', '*');
      res.setHeader('Accept-Ranges', 'bytes');
      res.setHeader('X-Content-Type-Options', 'nosniff');
    }
  }));

  // Health check endpoints for container and deployment validation
  app.get("/api/health", (_req, res) => {
    res.json({
      status: "ok",
      timestamp: new Date().toISOString()
    });
  });

  app.get("/health", (_req, res) => {
    res.status(200).send("OK");
  });

  // Client IP & Region info endpoint
  app.get("/api/client-info", async (req, res) => {
    try {
      const tz = typeof req.query.tz === 'string' ? req.query.tz : '';
      const lang = typeof req.query.lang === 'string' ? req.query.lang : '';
      const { primaryIp, allIps } = extractRequestIps(req);
      const geo = await resolveGeoInfo(primaryIp, req, tz, lang);
      res.json({
        ip: primaryIp,
        allIps,
        regionCode: geo.regionCode,
        country: geo.countryName,
        city: geo.city,
        isp: geo.isp,
        dbEngine: getAnalyticsDbEngine(),
      });
    } catch {
      res.json({
        ip: 'unknown',
        allIps: [],
        regionCode: 'GL',
        country: 'Unknown',
        city: 'Unknown',
        isp: 'Unknown',
        dbEngine: getAnalyticsDbEngine(),
      });
    }
  });

  // Dedicated SQLite Analytics & IP Ingestion Endpoint
  app.post("/api/telemetry", async (req, res) => {
    try {
      const body = req.body || {};
      const { primaryIp, allIps, forwardedChain } = extractRequestIps(req, body.clientPublicIp);
      const geo = await resolveGeoInfo(
        primaryIp,
        req,
        typeof body.timezone === 'string' ? body.timezone : '',
        typeof body.language === 'string' ? body.language : '',
        typeof body.regionCode === 'string' ? body.regionCode : ''
      );

      let deviceId = String(body.deviceId || 'dev_unknown').slice(0, 140);
      if (deviceId.startsWith('dev_') && !/^dev_[A-Z]{2}_/.test(deviceId) && geo.regionCode) {
        deviceId = `dev_${geo.regionCode}_${deviceId.slice(4)}`;
      }

      const now = Date.now();
      const record: StoredTelemetryRecord = {
        id: `tel_${now}_${crypto.randomBytes(5).toString('hex')}`,
        createdAt: now,
        timestampIso: new Date(now).toISOString(),
        userId: String(body.userId || 'anonymous').slice(0, 128),
        userEmail: String(body.userEmail || 'anonymous').slice(0, 160),
        displayName: String(body.displayName || 'Guest').slice(0, 120),
        deviceId,
        regionCode: geo.regionCode,
        ipAddress: primaryIp,
        ipForwarded: forwardedChain,
        ipCity: geo.city,
        ipCountry: geo.countryName,
        ipIsp: geo.isp,
        fingerprint: String(body.fingerprint || '').slice(0, 128),
        userAgent: String(body.userAgent || req.headers['user-agent'] || 'unknown').slice(0, 500),
        platform: String(body.platform || 'unknown').slice(0, 80),
        screen: String(body.screen || 'unknown').slice(0, 40),
        viewport: String(body.viewport || 'unknown').slice(0, 40),
        touchPoints: Number(body.touchPoints || 0),
        language: String(body.language || 'unknown').slice(0, 40),
        timezone: String(body.timezone || 'unknown').slice(0, 80),
        timezoneOffset: Number(body.timezoneOffset || 0),
        cores: String(body.cores ?? 'unknown').slice(0, 20),
        memory: String(body.memory ?? 'unknown').slice(0, 20),
        connectionType: String(body.connectionType || 'unknown').slice(0, 30),
        downlinkMbps: String(body.downlinkMbps ?? '').slice(0, 20),
        rttMs: String(body.rttMs ?? '').slice(0, 20),
        gpuVendor: String(body.gpuVendor || '').slice(0, 120),
        gpuRenderer: String(body.gpuRenderer || '').slice(0, 220),
        batteryLevel: String(body.batteryLevel || '').slice(0, 20),
        batteryCharging: String(body.batteryCharging || '').slice(0, 20),
        audioSampleRate: String(body.audioSampleRate || '').slice(0, 30),
        colorDepth: String(body.colorDepth || '').slice(0, 20),
        orientation: String(body.orientation || '').slice(0, 40),
        pwaStandalone: Boolean(body.pwaStandalone),
        pdfViewerEnabled: Boolean(body.pdfViewerEnabled),
        saveData: Boolean(body.saveData),
        cookieEnabled: body.cookieEnabled !== false,
        doNotTrack: String(body.doNotTrack || '').slice(0, 20),
        adblockDetected: Boolean(body.adblockDetected),
        referrer: String(body.referrer || 'direct').slice(0, 300),
        localTime: String(body.localTime || new Date(now).toLocaleString()).slice(0, 80),
        currentSection: String(body.currentSection || 'home').slice(0, 60),
        eventName: String(body.eventName || 'section_visit').slice(0, 80),
        eventDetails: String(body.eventDetails || '').slice(0, 2000),
        sessionId: String(body.sessionId || '').slice(0, 100),
      };

      insertTelemetryRecord(record, allIps);
      res.status(201).json({
        ok: true,
        id: record.id,
        ipAddress: record.ipAddress,
        regionCode: record.regionCode,
        deviceId: record.deviceId,
      });
    } catch (error: any) {
      res.status(500).json({ error: error?.message || "Failed to record telemetry" });
    }
  });

  // Read telemetry logs + full IP registry (Admin / Moderator only)
  app.get("/api/telemetry", async (req, res) => {
    const authCheck = await verifyAdminOrModerator(req);
    if (!authCheck.ok) {
      return res.status(403).json({ error: "Forbidden: Admin or Moderator access required" });
    }
    const limitParam = parseInt(String(req.query.limit || '1000'), 10);
    const result = listTelemetryAndIps(isNaN(limitParam) ? 1000 : limitParam);
    res.json(result);
  });

  // Delete single telemetry entry (Admin / Moderator only)
  app.delete("/api/telemetry/:id", async (req, res) => {
    const authCheck = await verifyAdminOrModerator(req);
    if (!authCheck.ok) {
      return res.status(403).json({ error: "Forbidden: Admin or Moderator access required" });
    }
    const deleted = deleteTelemetryRecordById(String(req.params.id || ''));
    res.json({ ok: deleted });
  });

  // Purge analytics DB (Admin only)
  app.delete("/api/telemetry", async (req, res) => {
    const authCheck = await verifyAdminOrModerator(req);
    if (!authCheck.ok || authCheck.role !== 'admin') {
      return res.status(403).json({ error: "Forbidden: Admin access required" });
    }
    const includeIps = req.query.includeIps === 'true';
    const deletedCount = purgeAllTelemetryRecords(includeIps);
    res.json({ ok: true, deletedCount });
  });

  // Upload endpoint for videos and images to keep Firestore documents lightweight (<1MB)
  app.post("/api/upload", async (req, res) => {
    try {
      const { fileData, fileName } = req.body;
      if (!fileData || typeof fileData !== "string") {
        return res.status(400).json({ error: "fileData is required" });
      }

      const matches = fileData.match(/^data:([a-zA-Z0-9.+/-]+);base64,(.+)$/);
      let buffer: Buffer;
      let ext = "";

      if (matches && matches.length === 3) {
        const mime = matches[1].toLowerCase();
        if (mime.includes("svg") || mime.includes("html") || mime.includes("javascript")) {
          return res.status(400).json({ error: "Disallowed media MIME type" });
        }
        buffer = Buffer.from(matches[2], "base64");
        if (mime.includes("video/mp4")) ext = "mp4";
        else if (mime.includes("video/webm")) ext = "webm";
        else if (mime.includes("video/ogg")) ext = "ogg";
        else if (mime.includes("video/quicktime") || mime.includes("video/mov")) ext = "mov";
        else if (mime.includes("image/png")) ext = "png";
        else if (mime.includes("image/jpeg") || mime.includes("image/jpg")) ext = "jpg";
        else if (mime.includes("image/webp")) ext = "webp";
        else if (mime.includes("image/gif")) ext = "gif";
        else if (mime.includes("audio/mpeg") || mime.includes("audio/mp3")) ext = "mp3";
        else if (mime.includes("audio/wav")) ext = "wav";
        else if (mime.includes("audio/mp4") || mime.includes("audio/m4a")) ext = "m4a";
      } else {
        buffer = Buffer.from(fileData, "base64");
      }

      if (buffer.length === 0 || buffer.length > 20 * 1024 * 1024) {
        return res.status(413).json({ error: "File size must be between 1 byte and 20MB" });
      }

      if (fileName && typeof fileName === "string" && fileName.includes(".")) {
        const parts = fileName.split(".");
        const requestedExt = parts[parts.length - 1].toLowerCase().replace(/[^a-z0-9]/g, "");
        if (!ALLOWED_MEDIA_EXTS.has(requestedExt)) {
          return res.status(400).json({ error: "Unsupported file extension" });
        }
        ext = ext || requestedExt;
      }

      if (!ALLOWED_MEDIA_EXTS.has(ext)) {
        return res.status(400).json({ error: "Unsupported media format" });
      }

      const safeName = `media_${Date.now()}_${crypto.randomBytes(6).toString('hex')}.${ext}`;
      const filePath = path.join(uploadsDir, safeName);

      await fs.promises.writeFile(filePath, buffer);

      // Upload to Litterbox CDN for persistent multi-device access across serverless instances
      let cdnUrl = "";
      try {
        const mimeType = ext === 'mp4' ? 'video/mp4' : (ext === 'webm' ? 'video/webm' : 'application/octet-stream');
        const blob = new Blob([buffer], { type: mimeType });
        const form = new FormData();
        form.append("reqtype", "fileupload");
        form.append("time", "72h");
        form.append("fileToUpload", blob, safeName);

        const uploadRes = await fetch("https://litterbox.catbox.moe/resources/internals/api.php", {
          method: "POST",
          body: form
        });

        if (uploadRes.ok) {
          const resText = await uploadRes.text();
          if (resText && resText.startsWith("http")) {
            cdnUrl = resText.trim();
          }
        }
      } catch (cloudErr) {
        console.warn("Litterbox upload error:", cloudErr);
      }

      if (!cdnUrl) {
        try {
          const blob = new Blob([buffer]);
          const form = new FormData();
          form.append("file", blob, safeName);
          const tmpRes = await fetch("https://tmpfiles.org/api/v1/upload", {
            method: "POST",
            body: form
          });
          if (tmpRes.ok) {
            const tmpJson: any = await tmpRes.json();
            if (tmpJson?.data?.url) {
              cdnUrl = tmpJson.data.url.replace("tmpfiles.org/", "tmpfiles.org/dl/");
            }
          }
        } catch (tmpErr) {
          console.warn("Tmpfiles upload error:", tmpErr);
        }
      }

      const mediaUrl = `/uploads/${safeName}`;
      res.json({ success: true, url: mediaUrl });
    } catch (error: any) {
      console.error("Upload error:", error);
      res.status(500).json({ error: error.message || "Failed to upload file" });
    }
  });

  // API Route for proxying AI requests without VPN requirement
  app.post("/api/generate", async (req, res) => {
    try {
      const { prompt, lang = 'ru', systemInstruction, history = [], model = 'openai' } = req.body;

      if (!prompt) {
        return res.status(400).json({ error: "Prompt is required" });
      }

      let responseText = "";

      // 1. First Tier: High-speed global non-VPN neural models (OpenAI / DeepSeek / Qwen / Mistral)
      // Works anywhere in the world including RU/CIS without VPN or regional blocks
      const cleanSystem = systemInstruction || (lang === 'ru' 
        ? 'Ты — Аха, Эон Радости из Honkai: Star Rail. Отвечай остроумно, с юмором, ярко, в стиле Масок Недотёп.' 
        : 'You are Aha, the Aeon of Elation from Honkai: Star Rail. Be witty, fun, and lively in the spirit of Masked Fools.');

      try {
        let promptPayload = "";
        if (cleanSystem) {
          promptPayload += `[System]: ${cleanSystem}\n\n`;
        }
        if (history && Array.isArray(history) && history.length > 0) {
          promptPayload += "Conversation History:\n";
          history.forEach((h: { role: string; content: string }) => {
            promptPayload += `${h.role === 'assistant' ? 'Aha' : 'User'}: ${h.content}\n`;
          });
          promptPayload += "\n";
        }
        promptPayload += `User: ${prompt}\nAha:`;

        const chosenModel = model === 'deepseek' ? 'deepseek' : model === 'qwen' ? 'qwen-coder' : model === 'mistral' ? 'mistral' : 'openai';
        const seed = Math.floor(Math.random() * 1000000);
        const pollUrl = `https://text.pollinations.ai/${encodeURIComponent(promptPayload)}?model=${chosenModel}&seed=${seed}&json=false&cache=false`;

        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 12000);

        const pollRes = await fetch(pollUrl, {
          method: "GET",
          headers: {
            "Accept": "text/plain, application/json",
            "User-Agent": "AhaApp/6.0 (Global; non-vpn-ai)"
          },
          signal: controller.signal
        });
        clearTimeout(timeoutId);

        if (pollRes.ok) {
          let text = await pollRes.text();
          // Clean reasoning artifacts from DeepSeek / Qwen
          text = text
            .replace(/<think>[\s\S]*?<\/think>/gi, '')
            .replace(/\[reasoning_content\][\s\S]*?(?=\n\n|\n\[|$)/gi, '')
            .replace(/Thinking step by step:[\s\S]*?(?=\n\n|\n$)/gi, '')
            .replace(/^Aha:\s*/i, '')
            .trim();

          if (text && text.length > 1) {
            responseText = text;
          }
        }
      } catch (globalErr: any) {
        console.warn("Global non-VPN neural engine attempt failed, trying fallback:", globalErr?.message || globalErr);
      }

      // 2. Second Tier: Fallback to Gemini if configured and global models failed or user chose gemini
      if (!responseText) {
        const apiKey = process.env.GEMINI_API_KEY;
        if (apiKey) {
          try {
            const ai = new GoogleGenAI({
              apiKey,
              httpOptions: { headers: { 'User-Agent': 'aistudio-build' } }
            });

            const formattedHistory = history.map((h: { role: string; content: string }) => ({
              role: h.role === 'assistant' ? 'model' : 'user',
              parts: [{ text: h.content }]
            }));

            const response = await ai.models.generateContent({
              model: 'gemini-2.5-flash',
              contents: [
                ...formattedHistory,
                { role: 'user', parts: [{ text: prompt }] }
              ],
              config: {
                systemInstruction: cleanSystem,
                temperature: 0.7,
              }
            });

            if (response && response.text) {
              responseText = response.text.trim();
            }
          } catch (gemErr: any) {
            console.warn("Gemini model failed (VPN required for Google API in some regions):", gemErr?.message || gemErr);
          }
        }
      }

      // 3. Third Tier: Guaranteed fallback joke/response if totally offline
      if (!responseText) {
        responseText = lang === 'ru'
          ? '🎭 Аха смеётся в ответ! В крутках тебя ждёт легендарка, а КММ снова всё перепутала!'
          : '🎭 Aha laughs back! A 5-star warp awaits you, and IPC is confused once again!';
      }

      res.json({ text: responseText.trim(), model: model || 'openai' });
    } catch (error: any) {
      console.error("Server AI Generation Error:", error);
      res.status(500).json({ error: error.message || "Internal server error" });
    }
  });

  // Serve static files / Vite middleware
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
