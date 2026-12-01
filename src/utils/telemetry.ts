import {
  getDeviceId,
  getDeviceFingerprint,
  getRegionCode,
  getCachedClientIp,
  syncDeviceRegionFromServer,
} from './deviceId';

export interface TelemetryData {
  id?: string;
  userId: string;
  userEmail: string;
  displayName: string;
  deviceId: string;
  regionCode: string;
  ipAddress?: string;
  ipForwarded?: string;
  ipCity?: string;
  ipCountry?: string;
  ipIsp?: string;
  fingerprint: string;
  adblockDetected?: boolean;
  userAgent: string;
  platform: string;
  screen: string;
  viewport: string;
  touchPoints: number;
  language: string;
  timezone: string;
  timezoneOffset?: number;
  cores: string | number;
  memory: string | number;
  connectionType: string;
  downlinkMbps?: string | number;
  rttMs?: string | number;
  gpuVendor?: string;
  gpuRenderer?: string;
  batteryLevel?: string;
  batteryCharging?: string;
  audioSampleRate?: string;
  colorDepth?: string;
  orientation?: string;
  pwaStandalone: boolean;
  pdfViewerEnabled?: boolean;
  saveData?: boolean;
  cookieEnabled?: boolean;
  doNotTrack?: string;
  referrer: string;
  localTime: string;
  currentSection: string;
  eventName?: string;
  eventDetails?: string;
  timestamp: any;
  timestampIso?: string;
  createdAt?: number;
  sessionId: string;
}

let cachedPublicIp: string | null = null;
let publicIpLookupStarted = false;

const resolvePublicIpNonBlocking = (): string => {
  if (typeof window === 'undefined') return '';
  if (cachedPublicIp) return cachedPublicIp;

  try {
    const saved = sessionStorage.getItem('aha_public_ip_cache') || getCachedClientIp();
    if (saved && saved !== 'unknown' && saved !== '127.0.0.1' && saved !== '::1') {
      cachedPublicIp = saved;
      return saved;
    }
  } catch {}

  if (!publicIpLookupStarted) {
    publicIpLookupStarted = true;
    fetch('https://api.ipify.org?format=json')
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (d?.ip && typeof d.ip === 'string') {
          cachedPublicIp = d.ip;
          try {
            sessionStorage.setItem('aha_public_ip_cache', d.ip);
          } catch {}
        }
      })
      .catch(() => {});
  }

  return cachedPublicIp || '';
};

const getGpuDetails = (): { vendor: string; renderer: string } => {
  if (typeof document === 'undefined') return { vendor: '', renderer: '' };
  try {
    const canvas = document.createElement('canvas');
    const gl = (canvas.getContext('webgl') || canvas.getContext('experimental-webgl')) as WebGLRenderingContext | null;
    if (!gl) return { vendor: '', renderer: '' };
    const debugInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const vendor = String(debugInfo ? gl.getParameter(debugInfo.UNMASKED_VENDOR_WEBGL) : gl.getParameter(gl.VENDOR) || '');
    const renderer = String(debugInfo ? gl.getParameter(debugInfo.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER) || '');
    return { vendor, renderer };
  } catch {
    return { vendor: '', renderer: '' };
  }
};

const getSessionId = (): string => {
  let sessId: string | null = null;
  try {
    sessId = sessionStorage.getItem('telemetry_session_id') || localStorage.getItem('telemetry_session_id');
  } catch {}

  if (!sessId) {
    sessId = 'sess_' + Math.random().toString(36).substring(2, 12) + '_' + Date.now();
    try {
      sessionStorage.setItem('telemetry_session_id', sessId);
      localStorage.setItem('telemetry_session_id', sessId);
    } catch {}
  }

  return sessId;
};

export const logUserTelemetry = async (
  userId: string = 'anonymous',
  userEmail: string = 'anonymous',
  displayName: string = 'Guest',
  currentSection: string = 'home',
  eventName?: string,
  eventDetails?: string | object
) => {
  try {
    if (typeof window === 'undefined') return;

    // Trigger background IP/region sync without blocking UI navigation
    const regionSyncPromise = syncDeviceRegionFromServer();
    const clientPublicIp = resolvePublicIpNonBlocking();
    const syncInfo = await Promise.race([
      regionSyncPromise,
      new Promise<{ ip: string; regionCode: string }>((resolve) =>
        setTimeout(() => resolve({ ip: getCachedClientIp(), regionCode: getRegionCode() }), 350)
      ),
    ]);

    const deviceId = getDeviceId();
    const regionCode = syncInfo.regionCode || getRegionCode();
    const fingerprint = getDeviceFingerprint();
    const conn = (navigator as any).connection || {};
    const screenObj = window.screen || ({} as any);
    const gpu = getGpuDetails();
    const formattedDetails =
      typeof eventDetails === 'object' ? JSON.stringify(eventDetails) : eventDetails || '';

    let batteryLevel = '';
    let batteryCharging = '';
    if (typeof (navigator as any).getBattery === 'function') {
      try {
        const batt = await Promise.race([
          (navigator as any).getBattery(),
          new Promise<null>((r) => setTimeout(() => r(null), 150)),
        ]);
        if (batt) {
          batteryLevel = `${Math.round((batt.level ?? 0) * 100)}%`;
          batteryCharging = batt.charging ? 'Charging' : 'Discharging';
        }
      } catch {}
    }

    const payload = {
      userId,
      userEmail,
      displayName,
      deviceId,
      regionCode,
      clientPublicIp: clientPublicIp || syncInfo.ip || '',
      fingerprint,
      userAgent: navigator.userAgent || 'unknown',
      platform: navigator.platform || 'unknown',
      screen: `${screenObj.width || 0}x${screenObj.height || 0}`,
      viewport: `${window.innerWidth || 0}x${window.innerHeight || 0}`,
      touchPoints: navigator.maxTouchPoints || 0,
      language: navigator.language || 'unknown',
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'unknown',
      timezoneOffset: new Date().getTimezoneOffset(),
      cores: navigator.hardwareConcurrency || 'unknown',
      memory: (navigator as any).deviceMemory || 'unknown',
      connectionType: conn.effectiveType || 'unknown',
      downlinkMbps: conn.downlink ?? '',
      rttMs: conn.rtt ?? '',
      saveData: Boolean(conn.saveData),
      gpuVendor: gpu.vendor,
      gpuRenderer: gpu.renderer,
      batteryLevel,
      batteryCharging,
      colorDepth: `${screenObj.colorDepth || 24}-bit`,
      orientation: screenObj.orientation?.type || (window.innerWidth >= window.innerHeight ? 'landscape' : 'portrait'),
      pwaStandalone: Boolean(
        window.matchMedia?.('(display-mode: standalone)').matches || (navigator as any).standalone
      ),
      pdfViewerEnabled: Boolean((navigator as any).pdfViewerEnabled),
      cookieEnabled: Boolean(navigator.cookieEnabled),
      doNotTrack: String(navigator.doNotTrack || (window as any).doNotTrack || 'Unspecified'),
      referrer: document.referrer || 'direct',
      localTime: new Date().toLocaleString(),
      currentSection,
      eventName: eventName || 'section_visit',
      eventDetails: formattedDetails,
      sessionId: getSessionId(),
    };

    await fetch('/api/telemetry', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
      keepalive: true,
    });
  } catch {
    // Fail silently so telemetry never impacts UI performance or navigation
  }
};

export const logTelemetryEvent = async (
  eventName: string,
  eventDetails?: string | object,
  currentSection: string = 'home',
  userId: string = 'anonymous',
  userEmail: string = 'anonymous',
  displayName: string = 'Guest'
) => {
  return logUserTelemetry(userId, userEmail, displayName, currentSection, eventName, eventDetails);
};
