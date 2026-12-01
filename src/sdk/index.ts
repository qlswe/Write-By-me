import { Language } from '../data/translations';
import { Theory, BlogPost, GameEvent, PromoCode } from '../data/content';
import { defaultSystemPrompt } from '../constants/aiPrompt';
import { db } from '../firebase';
import { collection, addDoc, serverTimestamp, doc, setDoc } from 'firebase/firestore';
import { GoogleGenAI } from "@google/genai";
import { getDeviceId, getRegionCode } from '../utils/deviceId';
import { pickLang, getIntlLocale, normalizeLanguage } from '../utils/i18nHelpers';

export class AhaSDK {
  private static instance: AhaSDK;
  private version: string = '3.5.0-aha-enterprise';
  private logSubscribers: ((level: string, message: string, data?: any) => void)[] = [];
  private ready: boolean = false;
  private hasWarned: boolean = false;
  private pluginsMap: Map<string, { id: string; name: string; version: string; execute?: (data?: any) => any }> = new Map();
  private featureFlags: Record<string, boolean> = {
    ai_jokes: true,
    terminal_ai: true,
    audio_synthesizer: true,
    telemetry_logs: true,
    pwa_installer: true,
    custom_accent_color: true,
    font_scale_engine: true,
    standalone_sdk_portal: true
  };
  private sdkConfig = {
    debug: process.env.NODE_ENV !== 'production',
    apiBase: '',
    theme: 'dark'
  };

  private constructor() {
    this.emitBootConsoleShowcase();

    this.logging.system(`Aha Radio Station SDK v${this.version} initialized.`, {
      timestamp: new Date().toISOString(),
      config: this.sdkConfig
    });

    this.ready = true;
    this.events.emit('ready');
  }

  private emitBootConsoleShowcase() {
    if (typeof window === 'undefined') return;
    if ((window as any).__AHA_SDK_CONSOLE_BOOTED__) return;
    (window as any).__AHA_SDK_CONSOLE_BOOTED__ = true;

    const region = getRegionCode();
    const deviceId = getDeviceId();
    const shortDev = deviceId.length > 28 ? `${deviceId.slice(0, 28)}…` : deviceId;
    const modeLabel = this.sdkConfig.debug ? 'DEVELOPMENT' : 'PRODUCTION';
    const tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';

    console.log(
      `%c ✦ МИНИСТЕРСТВО АХАХИ %c AHA RADIO SDK v${this.version} %c ${modeLabel} \n\n` +
      `%c  ╔══════════════════════════════════════════════════════════════╗\n` +
      `  ║  ⚡ CORE ONLINE · LIQUID GLASS ENGINE · ZERO CONSOLE SPAM    ║\n` +
      `  ╚══════════════════════════════════════════════════════════════╝\n\n` +
      `%c  ▸ Регион / Устройство  %c ${region} · ${shortDev}\n` +
      `%c  ▸ База Аналитики и IP  %c SQLite Analytics Vault + Firebase Cloud\n` +
      `%c  ▸ Активные Модули      %c Security · Telemetry · Canvas · Forum · AI\n` +
      `%c  ▸ Часовой Пояс         %c ${tz}\n\n` +
      `%c  «Пусть Эоны осветят твой путь!»  ·  window.AhaSDKReady = true  `,
      'background: linear-gradient(135deg, #ff4d4d 0%, #e11d48 55%, #9333ea 100%); color: #ffffff; font-size: 13px; font-weight: 900; padding: 6px 12px; border-radius: 10px 0 0 10px; letter-spacing: 0.06em;',
      'background: rgba(25, 22, 38, 0.96); color: #ffffff; border: 1px solid rgba(255,77,77,0.5); font-size: 12px; font-weight: 800; padding: 5px 10px;',
      'background: #10b981; color: #052e16; font-size: 10px; font-weight: 900; padding: 6px 9px; border-radius: 0 10px 10px 0; letter-spacing: 0.08em;',
      'color: #ff6b6b; font-family: "JetBrains Mono", monospace; font-size: 11px; font-weight: 700;',
      'color: #94a3b8; font-weight: 700; font-size: 11px;', 'color: #f8fafc; font-family: "JetBrains Mono", monospace; font-size: 11px;',
      'color: #94a3b8; font-weight: 700; font-size: 11px;', 'color: #38bdf8; font-family: "JetBrains Mono", monospace; font-size: 11px; font-weight: 700;',
      'color: #94a3b8; font-weight: 700; font-size: 11px;', 'color: #c084fc; font-family: "JetBrains Mono", monospace; font-size: 11px;',
      'color: #94a3b8; font-weight: 700; font-size: 11px;', 'color: #fbbf24; font-family: "JetBrains Mono", monospace; font-size: 11px;',
      'background: rgba(255,77,77,0.12); color: #fda4af; border: 1px solid rgba(255,77,77,0.28); padding: 4px 10px; border-radius: 8px; font-style: italic; font-size: 11px;'
    );
  }

  public static getInstance(): AhaSDK {
    if (!AhaSDK.instance) {
      AhaSDK.instance = new AhaSDK();
    }
    return AhaSDK.instance;
  }

  public isReady(): boolean {
    return this.ready;
  }

  public onReady(callback: () => void) {
    if (this.ready) {
      callback();
    } else {
      this.events.on('ready', callback);
    }
  }

  public debug(enabled: boolean = true) {
    this.sdkConfig.debug = enabled;
    this.logging.system(`Debug mode ${enabled ? 'enabled' : 'disabled'}`);
    return this;
  }

  public async error(message: string, data?: any, report: boolean = false) {
    this.logging.error(message, data);
    if (report) {
      await this.reporting.sendReport('bug', { message, data });
    }
    return this;
  }

  public log(message: string, data?: any) {
    this.logging.info(message, data);
    return this;
  }

  public warn(message: string, data?: any) {
    this.logging.warn(message, data);
    return this;
  }

  public perf(label: string, duration: number) {
    this.logging.perf(label, duration);
    return this;
  }

  public track(element: string, action: string) {
    this.analytics.interaction(element, action);
    return this;
  }

  public notify(title: string, body: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') {
    if (this && this.notifications && typeof this.notifications.send === 'function') {
      this.notifications.send(title, body, type);
    } else if (this && this.events && typeof this.events.emit === 'function') {
      const generatedId = this.utils?.generateId ? this.utils.generateId('notif') : 'notif_' + Date.now();
      this.events.emit('notification', { title, body, type, id: generatedId });
    }
    return this;
  }

  public async copy(text: string) {
    return await this.hardware.copyToClipboard(text);
  }

  public async share(data: ShareData) {
    return await this.hardware.share(data);
  }

  public vibrate(pattern: number | number[] = 200) {
    return this.hardware.vibrate(pattern);
  }

  public scroll(id: string) {
    this.ui.scrollTo(id);
    return this;
  }

  public debounce(fn: Function, ms: number) {
    return this.optimization.debounce(fn, ms);
  }

  public memo(fn: Function) {
    return this.optimization.memoize(fn);
  }

  public async sleep(ms: number) {
    return await this.utils.sleep(ms);
  }

  public clone<T>(obj: T): T {
    return this.utils.deepClone(obj);
  }

  public id(prefix?: string) {
    return this.utils.generateId(prefix);
  }

  public format(date: any, lang?: Language) {
    return this.data.formatDate(date, lang);
  }

  public get(key: string) {
    return this.storage.get(key);
  }

  public set(key: string, value: any, ttl?: number) {
    this.storage.set(key, value, ttl);
    return this;
  }

  public on(event: string, callback: Function) {
    return this.events.on(event, callback);
  }

  public emit(event: string, data?: any) {
    this.events.emit(event, data);
    return this;
  }

  public async request(url: string, options?: RequestInit) {
    return await this.network.request(url, options);
  }

  public async report(type: 'bug' | 'feedback' | 'system', data: any) {
    return await this.reporting.sendReport(type, data);
  }

  public validate(input: string, maxLength?: number) {
    return this.security.validateInput(input, maxLength);
  }

  public isMobile() {
    return this.device.isMobile();
  }

  public isOnline() {
    return this.device.isOnline();
  }

  public random(min: number, max: number) {
    return this.math.randomInt(min, max);
  }

  public slug(text: string) {
    return this.string.slugify(text);
  }

  public capitalize(text: string) {
    return this.string.capitalize(text);
  }

  public truncate(text: string, len: number) {
    return this.string.truncate(text, len);
  }

  public strip(text: string) {
    return this.string.stripHtml(text);
  }

  public deepMerge(target: any, source: any) {
    return this.utils.merge(target, source);
  }

  public omit(obj: any, keys: string[]) {
    return this.utils.omit(obj, keys);
  }

  public pick(obj: any, keys: string[]) {
    return this.utils.pick(obj, keys);
  }

  public sort<T>(list: T[], key: keyof T, order?: 'asc' | 'desc') {
    return this.data.sort(list, key, order);
  }

  public filter<T>(list: T[], predicate: (item: T) => boolean) {
    return this.data.filter(list, predicate);
  }

  public isBot() {
    return this.security.isBot();
  }

  /**
   * Initialize SDK with custom configuration
   */
  public init(config: Partial<typeof this.sdkConfig>) {
    this.sdkConfig = { ...this.sdkConfig, ...config };
    this.logging.system('SDK re-initialized with custom config', this.sdkConfig);
    return this;
  }

  /**
   * Configuration module
   */
  public config = {
    set: (key: keyof typeof this.sdkConfig, value: any) => {
      (this.sdkConfig as any)[key] = value;
      this.logging.system(`Config updated: ${key} = ${value}`);
    },
    get: (key: keyof typeof this.sdkConfig) => this.sdkConfig[key],
    all: () => ({ ...this.sdkConfig })
  };

  /**
   * Hardware and Browser features
   */
  public hardware = {
    vibrate: (pattern: number | number[] = 200) => {
      if ('vibrate' in navigator) {
        navigator.vibrate(pattern);
        return true;
      }
      return false;
    },
    copyToClipboard: async (text: string) => {
      try {
        await navigator.clipboard.writeText(text);
        this.logging.action('Copied to clipboard', { text });
        return true;
      } catch (err) {
        this.logging.error('Failed to copy to clipboard', err);
        return false;
      }
    },
    share: async (data: ShareData) => {
      if (navigator.share) {
        try {
          await navigator.share(data);
          this.logging.action('Shared content', data);
          return true;
        } catch (err) {
          if ((err as Error).name !== 'AbortError') {
            this.logging.error('Share failed', err);
          }
          return false;
        }
      }
      return false;
    },
    getDevicePerformanceScore: () => {
      let score = 100;
      if (typeof navigator !== 'undefined') {
        // @ts-ignore
        if (navigator.deviceMemory && navigator.deviceMemory < 4) score -= 30;
        if (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4) score -= 20;
        // @ts-ignore
        if (navigator.connection && (navigator.connection.saveData || navigator.connection.effectiveType === '2g' || navigator.connection.effectiveType === '3g')) score -= 20;
      }
      return Math.max(0, score);
    },
    isLowEndDevice: () => {
      const score = AhaSDK.getInstance().hardware.getDevicePerformanceScore();
      let isMobile = false;
      if (typeof navigator !== 'undefined') {
        isMobile = /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      }
      // Force low perf mode on mobile devices or if score is low
      return isMobile || score < 60;
    }
  };

  /**
   * Built-in WebAudio Synthesizer for UI sound effects
   */
  public audio = {
    playTone: (freq: number = 440, type: OscillatorType = 'sine', durationMs: number = 150) => {
      try {
        const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
        if (!AudioCtx) return false;
        const ctx = new AudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, ctx.currentTime);
        gain.gain.setValueAtTime(0.1, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + durationMs / 1000);
        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + durationMs / 1000);
        return true;
      } catch (e) {
        return false;
      }
    },
    playJingle: () => {
      const notes = [523.25, 659.25, 783.99, 1046.50];
      notes.forEach((freq, idx) => {
        setTimeout(() => {
          AhaSDK.getInstance().audio.playTone(freq, 'triangle', 180);
        }, idx * 120);
      });
    }
  };

  /**
   * System Diagnostics Suite
   */
  public diagnostics = {
    runSuite: async () => {
      const start = performance.now();
      const results: { test: string; status: 'ok' | 'warn' | 'error'; value: string }[] = [];

      // 1. Storage
      try {
        localStorage.setItem('sdk_diag_test', '1');
        localStorage.removeItem('sdk_diag_test');
        results.push({ test: 'Local Storage', status: 'ok', value: 'Writable' });
      } catch (e) {
        results.push({ test: 'Local Storage', status: 'error', value: 'Blocked' });
      }

      // 2. Network Latency
      try {
        const pingStart = performance.now();
        await fetch('/api/health', { method: 'HEAD' }).catch(() => null);
        const pingTime = Math.round(performance.now() - pingStart);
        results.push({ test: 'API Ping', status: pingTime < 300 ? 'ok' : 'warn', value: `${pingTime} ms` });
      } catch (e) {
        results.push({ test: 'API Ping', status: 'warn', value: 'Unreachable' });
      }

      // 3. WebAudio
      const hasAudio = typeof (window.AudioContext || (window as any).webkitAudioContext) !== 'undefined';
      results.push({ test: 'WebAudio Engine', status: hasAudio ? 'ok' : 'warn', value: hasAudio ? 'Available' : 'Unsupported' });

      // 4. Device Performance Score
      const perfScore = AhaSDK.getInstance().hardware.getDevicePerformanceScore();
      results.push({ test: 'Device Hardware Score', status: perfScore >= 60 ? 'ok' : 'warn', value: `${perfScore}/100` });

      // 5. SDK Memory & Logs
      results.push({ test: 'SDK Core Engine', status: 'ok', value: `v3.0.0-aha-pro (${Math.round(performance.now() - start)}ms diag)` });

      return results;
    }
  };

  /**
   * Standalone Site Integration Code Snippet Generator
   */
  public snippets = {
    cdnScriptTag: (appUrl: string = 'https://aha-station.app') => {
      return `<script src="${appUrl}/sdk/aha-sdk.v3.min.js" data-aha-autostart="true"></script>\n<script>\n  window.addEventListener('aha:ready', () => {\n    const sdk = window.AhaSDK.getInstance();\n    console.log('Aha SDK ready v' + sdk.getVersion());\n    sdk.notify('Connected', 'SDK connected successfully', 'success');\n  });\n</script>`;
    },
    reactHook: () => {
      return `import { useEffect, useState } from 'react';\nimport { sdk } from './sdk';\n\nexport function useAhaSDK() {\n  const [isReady, setIsReady] = useState(sdk.isReady());\n\n  useEffect(() => {\n    sdk.onReady(() => setIsReady(true));\n  }, []);\n\n  return { sdk, isReady };\n}`;
    },
    vuePlugin: () => {
      return `import { sdk } from './sdk';\n\nexport default {\n  install: (app) => {\n    app.config.globalProperties.$aha = sdk;\n    app.provide('aha', sdk);\n  }\n};`;
    },
    npmInstall: () => {
      return `npm install @aha-radio/sdk@3.0.0-pro\n# or\nyarn add @aha-radio/sdk@3.0.0-pro`;
    },
    nodeModule: () => {
      return `import { AhaSDK } from '@aha-radio/sdk';\n\nconst sdk = AhaSDK.getInstance();\nawait sdk.diagnostics.runSuite();\nconsole.log(sdk.getVersion());`;
    }
  };

  public store = (() => {
    let state: Record<string, any> = {
      theme: 'dark',
      user: null,
      notificationsCount: 0,
      activeTab: 'main'
    };
    const subscribers: Set<(newState: Record<string, any>) => void> = new Set();

    return {
      getState: () => ({ ...state }),
      setState: (partialState: Record<string, any>) => {
        state = { ...state, ...partialState };
        subscribers.forEach(fn => fn(state));
        return state;
      },
      subscribe: (fn: (newState: Record<string, any>) => void) => {
        subscribers.add(fn);
        return () => subscribers.delete(fn);
      },
      snapshot: () => JSON.stringify(state),
      restore: (jsonSnap: string) => {
        try {
          state = JSON.parse(jsonSnap);
          subscribers.forEach(fn => fn(state));
          return true;
        } catch {
          return false;
        }
      }
    };
  })();

  public crypto = {
    generateUUID: () => {
      if (typeof crypto !== 'undefined' && crypto.randomUUID) {
        return crypto.randomUUID();
      }
      return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
        const r = Math.random() * 16 | 0;
        const v = c === 'x' ? r : (r & 0x3 | 0x8);
        return v.toString(16);
      });
    },
    simpleHash: (str: string) => {
      let hash = 0;
      for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash |= 0;
      }
      return Math.abs(hash).toString(36);
    },
    signPayload: (payload: any, secret: string = 'aha_pro_secret_key') => {
      const serialized = JSON.stringify(payload);
      const signature = AhaSDK.getInstance().crypto.simpleHash(serialized + ':' + secret);
      return {
        payload,
        signature,
        timestamp: Date.now()
      };
    }
  };

  public benchmark = {
    runBenchmark: async () => {
      const iterations = 50000;
      const startMath = performance.now();
      let x = 0;
      for (let i = 0; i < iterations; i++) {
        x += Math.sqrt(i) * Math.sin(i);
      }
      const mathDuration = performance.now() - startMath;

      const startDOM = performance.now();
      const fragment = document.createDocumentFragment();
      for (let i = 0; i < 500; i++) {
        const div = document.createElement('div');
        div.textContent = `test_${i}`;
        fragment.appendChild(div);
      }
      const domDuration = performance.now() - startDOM;

      return {
        mathOpsDurationMs: Math.round(mathDuration * 100) / 100,
        domOpsDurationMs: Math.round(domDuration * 100) / 100,
        overallRating: mathDuration + domDuration < 15 ? 'Excellent' : mathDuration + domDuration < 40 ? 'Good' : 'Moderate'
      };
    }
  };

  /**
   * Platform Core Dependency Bridge
   */
  public platform = {
    getPlatformInfo: () => {
      return {
        version: AhaSDK.getInstance().getVersion(),
        runtime: typeof window !== 'undefined' ? 'browser' : 'node',
        userAgent: typeof navigator !== 'undefined' ? navigator.userAgent : 'unknown',
        online: typeof navigator !== 'undefined' ? navigator.onLine : true,
        features: AhaSDK.getInstance().features.getAll(),
        storageQuota: typeof performance !== 'undefined' && (performance as any).memory ? (performance as any).memory : 'standard'
      };
    },
    syncPreferences: async (userId?: string) => {
      const prefs = {
        theme: localStorage.getItem('aha_primary_color') || '#ff4d4d',
        fontScale: localStorage.getItem('aha_font_size') || '100',
        lang: localStorage.getItem('aha_lang') || 'ru',
        timestamp: new Date().toISOString()
      };
      if (userId && db) {
        try {
          const userDoc = doc(db, 'user_preferences', userId);
          await setDoc(userDoc, prefs, { merge: true });
          AhaSDK.getInstance().logging.info('Platform synced preferences to Firebase Cloud');
        } catch (e) {
          AhaSDK.getInstance().logging.warn('Firebase sync failed, using localStorage fallback');
        }
      }
      return prefs;
    },
    reloadApp: () => {
      AhaSDK.getInstance().logging.system('Platform trigger: reloading app');
      if (typeof window !== 'undefined') {
        window.location.reload();
      }
    }
  };

  /**
   * Extensible Plugin Engine
   */
  public plugins = {
    register: (id: string, name: string, version: string, executeFn?: (data?: any) => any) => {
      const map = (AhaSDK.getInstance() as any).pluginsMap;
      map.set(id, { id, name, version, execute: executeFn });
      AhaSDK.getInstance().logging.system(`Plugin registered: ${name} (v${version})`);
      return true;
    },
    get: (id: string) => {
      return (AhaSDK.getInstance() as any).pluginsMap.get(id);
    },
    getAll: () => {
      return Array.from((AhaSDK.getInstance() as any).pluginsMap.values());
    },
    run: (id: string, data?: any) => {
      const plugin = (AhaSDK.getInstance() as any).pluginsMap.get(id);
      if (plugin && plugin.execute) {
        return plugin.execute(data);
      }
      return null;
    }
  };

  /**
   * Feature Flag Management
   */
  public features = {
    isEnabled: (featureName: string): boolean => {
      const flags = (AhaSDK.getInstance() as any).featureFlags;
      return flags[featureName] !== undefined ? flags[featureName] : true;
    },
    set: (featureName: string, enabled: boolean) => {
      (AhaSDK.getInstance() as any).featureFlags[featureName] = enabled;
      AhaSDK.getInstance().events.emit('feature:changed', { featureName, enabled });
      AhaSDK.getInstance().logging.system(`Feature flag changed: ${featureName} = ${enabled}`);
    },
    getAll: () => {
      return { ...(AhaSDK.getInstance() as any).featureFlags };
    }
  };

  /**
   * Notification system (logic only, UI should subscribe)
   */
  public notifications = (() => {
    const emitNotification = (title: string, body: string, type: 'info' | 'success' | 'warning' | 'error' = 'info') => {
      const generatedId = this.utils?.generateId ? this.utils.generateId('notif') : 'notif_' + Date.now();
      if (this.events && typeof this.events.emit === 'function') {
        this.events.emit('notification', { title, body, type, id: generatedId });
      }
    };
    return {
      send: emitNotification,
      success: (msg: string) => emitNotification('Success', msg, 'success'),
      error: (msg: string) => emitNotification('Error', msg, 'error'),
      warn: (msg: string) => emitNotification('Warning', msg, 'warning')
    };
  })();

  /**
   * Storage module for persistent data
   */
  public storage = {
    set: (key: string, value: any, ttl?: number) => {
      const item = {
        value,
        expiry: ttl ? Date.now() + ttl : null
      };
      localStorage.setItem(`min_${key}`, JSON.stringify(item));
    },
    get: (key: string): any | null => {
      const raw = localStorage.getItem(`min_${key}`);
      if (!raw) return null;
      try {
        const item = JSON.parse(raw);
        if (item.expiry && Date.now() > item.expiry) {
          localStorage.removeItem(`min_${key}`);
          return null;
        }
        return item.value;
      } catch {
        return null;
      }
    },
    remove: (key: string) => localStorage.removeItem(`min_${key}`),
    clear: () => {
      Object.keys(localStorage)
        .filter(key => key.startsWith('min_'))
        .forEach(key => localStorage.removeItem(key));
    }
  };

  /**
   * Network module for API calls
   */
  public network = {
    request: async (url: string, options: RequestInit = {}) => {
      const start = performance.now();
      try {
        const response = await fetch(url, {
          ...options,
          headers: {
            'Content-Type': 'application/json',
            ...options.headers,
          }
        });
        const duration = performance.now() - start;
        this.logging.perf(`Request to ${url}`, duration);

        if (!response.ok) {
          throw new Error(`HTTP error! status: ${response.status}`);
        }
        return await response.json();
      } catch (error) {
        this.logging.error(`Network request failed: ${url}`, error);
        throw error;
      }
    },
    get: (url: string) => this.network.request(url, { method: 'GET' }),
    post: (url: string, data: any) => this.network.request(url, {
      method: 'POST',
      body: JSON.stringify(data)
    })
  };

  /**
   * Event Bus for cross-component communication
   */
  private eventListeners: Map<string, Function[]> = new Map();
  public events = {
    on: (event: string, callback: Function) => {
      if (!this.eventListeners.has(event)) {
        this.eventListeners.set(event, []);
      }
      this.eventListeners.get(event)?.push(callback);
      return () => this.events.off(event, callback);
    },
    off: (event: string, callback: Function) => {
      const listeners = this.eventListeners.get(event);
      if (listeners) {
        this.eventListeners.set(event, listeners.filter(l => l !== callback));
      }
    },
    emit: (event: string, data?: any) => {
      this.logging.action(`Event Emitted: ${event}`, data);
      this.eventListeners.get(event)?.forEach(callback => callback(data));
    }
  };

  /**
   * Device and Environment information
   */
  public device = {
    isMobile: () => /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent),
    isIOS: () => /iPad|iPhone|iPod/.test(navigator.userAgent),
    isAndroid: () => /Android/.test(navigator.userAgent),
    getScreenSize: () => ({ width: window.innerWidth, height: window.innerHeight }),
    getLanguage: () => navigator.language,
    isOnline: () => navigator.onLine
  };

  /**
   * Math and Logic utilities
   */
  public math = {
    randomInt: (min: number, max: number) => Math.floor(Math.random() * (max - min + 1)) + min,
    clamp: (val: number, min: number, max: number) => Math.max(min, Math.min(max, val)),
    lerp: (start: number, end: number, t: number) => start * (1 - t) + end * t,
    round: (val: number, precision: number = 0) => {
      const multiplier = Math.pow(10, precision);
      return Math.round(val * multiplier) / multiplier;
    }
  };

  public getVersion(): string {
    return this.version;
  }

  public reloadApp() {
    if (this.logging && typeof this.logging.system === 'function') {
      this.logging.system("Manual app update requested. Clearing cache keys and doing a hard reload.");
    }

    try {
      if ('caches' in window) {
        caches.keys().then((names) => {
          for (const name of names) {
            caches.delete(name);
          }
        }).catch(() => {});
      }

      if ('serviceWorker' in navigator) {
        navigator.serviceWorker.getRegistrations().then((registrations) => {
          for (const registration of registrations) {
            registration.unregister();
          }
        }).catch(() => {});
      }
    } catch {}

    // Hard reload by navigating with a unique time query parameter
    const url = new URL(window.location.href);
    url.searchParams.set('update_t', Date.now().toString());
    window.location.replace(url.toString());
  }

  /**
   * Firebase Reporting module
   */
  public reporting = {
    sendReport: async (type: 'bug' | 'feedback' | 'system', data: any) => {
      try {
        await addDoc(collection(db, 'sdk_reports'), {
          type,
          data,
          timestamp: serverTimestamp(),
          version: this.version,
          userAgent: window.navigator.userAgent,
          url: window.location.href
        });
        this.logging.system(`Report sent to Firebase: ${type}`);
        return true;
      } catch (error) {
        this.logging.error(`Failed to send report to Firebase: ${error}`);
        return false;
      }
    }
  };

  /**
   * Security module for client-side protection
   */
  public security = {
    rateLimit: (action: string, limit: number = 5, windowMs: number = 10000): boolean => {
      const now = Date.now();
      const storageKey = `ratelimit_${action}`;
      const history = JSON.parse(localStorage.getItem(storageKey) || '[]');
      const recentHistory = history.filter((timestamp: number) => now - timestamp < windowMs);
      if (recentHistory.length >= limit) return false;
      recentHistory.push(now);
      localStorage.setItem(storageKey, JSON.stringify(recentHistory));
      return true;
    },
    isBot: (): boolean => {
      return /HeadlessChrome/.test(window.navigator.userAgent);
    },
    checkOrigin: (origin: string) => {
      return [window.location.origin].includes(origin);
    },
    validateInput: (input: string, maxLength: number = 1000) => {
      if (input.length > maxLength) return false;
      return !/<script\b[^>]*>([\s\S]*?)<\/script>/gim.test(input);
    }
  };

  /**
   * Data module for formatting and processing
   */
  public data = {
    formatDate: (date: any, lang: Language = 'ru'): string => {
      if (!date) return '---';
      try {
        const d = typeof date?.toDate === 'function' ? date.toDate() : new Date(date);
        if (isNaN(d.getTime())) return '---';

        const now = new Date();
        const diffMs = now.getTime() - d.getTime();
        const diffSecs = Math.floor(diffMs / 1000);
        const diffMins = Math.floor(diffSecs / 60);
        const diffHours = Math.floor(diffMins / 60);
        const diffDays = Math.floor(diffHours / 24);

        if (diffSecs < 60) {
          return pickLang(lang, {
            ru: 'Только что',
            en: 'Just now',
            by: 'Толькі што',
            de: 'Gerade eben',
            fr: 'À l\'instant',
            zh: '刚刚',
          });
        } else if (diffMins < 60) {
          return pickLang(lang, {
            ru: `${diffMins} мин. назад`,
            en: `${diffMins} min ago`,
            by: `${diffMins} хв. таму`,
            de: `vor ${diffMins} Min.`,
            fr: `il y a ${diffMins} min`,
            zh: `${diffMins} 分钟前`,
          });
        } else if (diffHours < 24) {
          return pickLang(lang, {
            ru: `${diffHours} ч. назад`,
            en: `${diffHours} h ago`,
            by: `${diffHours} г. таму`,
            de: `vor ${diffHours} Std.`,
            fr: `il y a ${diffHours} h`,
            zh: `${diffHours} 小时前`,
          });
        } else if (diffDays < 7) {
          return pickLang(lang, {
            ru: `${diffDays} дн. назад`,
            en: `${diffDays} d ago`,
            by: `${diffDays} дз. таму`,
            de: `vor ${diffDays} Tg.`,
            fr: `il y a ${diffDays} j`,
            zh: `${diffDays} 天前`,
          });
        }

        return d.toLocaleDateString(getIntlLocale(lang), {
          year: 'numeric',
          month: 'long',
          day: 'numeric'
        });
      } catch (e) {
        return '---';
      }
    },
    truncate: (text: string, length: number): string => {
      if (!text) return '';
      return text.length > length ? text.substring(0, length) + '...' : text;
    },
    filter: <T>(list: T[], predicate: (item: T) => boolean) => {
      return list.filter(predicate);
    },
    sort: <T>(list: T[], key: keyof T, order: 'asc' | 'desc' = 'asc') => {
      return [...list].sort((a, b) => {
        if (a[key] < b[key]) return order === 'asc' ? -1 : 1;
        if (a[key] > b[key]) return order === 'asc' ? 1 : -1;
        return 0;
      });
    }
  };

  /**
   * UI module for common interface actions
   */
  public ui = {
    scrollTo: (id: string) => {
      const el = document.getElementById(id);
      if (el) el.scrollIntoView({ behavior: 'smooth' });
    },
    applyOffset: (id: string, offset: string = '1rem') => {
      const el = document.getElementById(id);
      if (el) el.style.marginLeft = offset;
    }
  };

  /**
   * Logging module for system tracking and debugging
   */
  public logging = (() => {
    const info = (message: string, data?: any) => {
      this.notifyLogSubscribers('info', message, data);
    };
    const warn = (message: string, data?: any) => {
      this.notifyLogSubscribers('warn', message, data);
    };
    const error = (message: string, data?: any) => {
      this.notifyLogSubscribers('error', message, data);
    };
    const perf = (label: string, duration: number) => {
      this.notifyLogSubscribers('perf', label, { duration });
    };
    const system = (message: string, data?: any) => {
      this.notifyLogSubscribers('system', message, data);
    };
    const action = (action: string, details?: any) => {
      this.notifyLogSubscribers('action', action, details);
    };
    const trackEvent = (eventName: string, properties?: any) => {
      info(`Event Tracked: ${eventName}`, properties);
    };
    return { info, warn, error, perf, system, action, trackEvent };
  })();

  public subscribeToLogs(callback: (level: string, message: string, data?: any) => void) {
    this.logSubscribers.push(callback);
    return () => {
      this.logSubscribers = this.logSubscribers.filter(s => s !== callback);
    };
  }

  private notifyLogSubscribers(level: string, message: string, data?: any) {
    this.logSubscribers.forEach(s => s(level, message, data));
  }

  /**
   * DOM manipulation helpers
   */
  public dom = {
    addClass: (el: HTMLElement | string, className: string) => {
      const element = typeof el === 'string' ? document.getElementById(el) : el;
      element?.classList.add(className);
    },
    removeClass: (el: HTMLElement | string, className: string) => {
      const element = typeof el === 'string' ? document.getElementById(el) : el;
      element?.classList.remove(className);
    },
    toggleClass: (el: HTMLElement | string, className: string) => {
      const element = typeof el === 'string' ? document.getElementById(el) : el;
      element?.classList.toggle(className);
    },
    isVisible: (el: HTMLElement | string) => {
      const element = typeof el === 'string' ? document.getElementById(el) : el;
      if (!element) return false;
      const rect = element.getBoundingClientRect();
      return (
        rect.top >= 0 &&
        rect.left >= 0 &&
        rect.bottom <= (window.innerHeight || document.documentElement.clientHeight) &&
        rect.right <= (window.innerWidth || document.documentElement.clientWidth)
      );
    }
  };

  /**
   * Time and Date helpers
   */
  public time = {
    now: () => Date.now(),
    seconds: (s: number) => s * 1000,
    minutes: (m: number) => m * 60 * 1000,
    hours: (h: number) => h * 60 * 60 * 1000,
    days: (d: number) => d * 24 * 60 * 60 * 1000,
    formatRelative: (date: any) => {
      const now = Date.now();
      const diff = now - new Date(date).getTime();
      const sec = Math.floor(diff / 1000);
      if (sec < 60) return 'just now';
      const min = Math.floor(sec / 60);
      if (min < 60) return `${min}m ago`;
      const hr = Math.floor(min / 60);
      if (hr < 24) return `${hr}h ago`;
      const day = Math.floor(hr / 24);
      return `${day}d ago`;
    }
  };

  /**
   * Validation module for data integrity
   */
  public validation = {
    isEmail: (email: string) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email),
    isUrl: (url: string) => {
      try { new URL(url); return true; } catch { return false; }
    },
    isNumeric: (val: any) => !isNaN(parseFloat(val)) && isFinite(val),
    minLength: (val: string, min: number) => val.length >= min,
    maxLength: (val: string, max: number) => val.length <= max,
    matches: (val: string, regex: RegExp) => regex.test(val)
  };

  /**
   * String manipulation helpers
   */
  public string = {
    capitalize: (s: string) => s.charAt(0).toUpperCase() + s.slice(1),
    slugify: (s: string) => s.toLowerCase().replace(/[^\w ]+/g, '').replace(/ +/g, '-'),
    camelCase: (s: string) => s.replace(/(?:^\w|[A-Z]|\b\w)/g, (word, index) => index === 0 ? word.toLowerCase() : word.toUpperCase()).replace(/\s+/g, ''),
    truncate: (s: string, len: number) => s.length > len ? s.substring(0, len) + '...' : s,
    stripHtml: (s: string) => s.replace(/<[^>]*>?/gm, '')
  };

  /**
   * Utility functions for common tasks
   */
  public utils = {
    deepClone: <T>(obj: T): T => JSON.parse(JSON.stringify(obj)),
    merge: (target: any, source: any) => ({ ...target, ...source }),
    generateId: (prefix: string = 'id') => `${prefix}_${Math.random().toString(36).substr(2, 9)}`,
    sleep: (ms: number) => new Promise(resolve => setTimeout(resolve, ms)),
    omit: (obj: any, keys: string[]) => {
      const result = { ...obj };
      keys.forEach(key => delete result[key]);
      return result;
    },
    pick: (obj: any, keys: string[]) => {
      const result: any = {};
      keys.forEach(key => { if (key in obj) result[key] = obj[key]; });
      return result;
    }
  };

  /**
   * Analytics module for tracking user behavior
   */
  public analytics = {
    pageView: (page: string) => {
      this.logging.system(`Page View: ${page}`);
    },
    interaction: (element: string, action: string) => {
      this.logging.action(`Interaction: ${action} on ${element}`);
    }
  };

  /**
   * Optimization module for performance and loading
   */
  public optimization = {
    debounce: (fn: Function, ms: number) => {
      let timeoutId: ReturnType<typeof setTimeout>;
      return function(this: any, ...args: any[]) {
        clearTimeout(timeoutId);
        timeoutId = setTimeout(() => fn.apply(this, args), ms);
      };
    },
    throttle: (fn: Function, limit: number) => {
      let inThrottle: boolean;
      return function(this: any, ...args: any[]) {
        if (!inThrottle) {
          fn.apply(this, args);
          inThrottle = true;
          setTimeout(() => inThrottle = false, limit);
        }
      };
    },
    memoize: (fn: Function) => {
      const cache = new Map();
      return (...args: any[]) => {
        const key = JSON.stringify(args);
        if (cache.has(key)) return cache.get(key);
        const result = fn(...args);
        cache.set(key, result);
        return result;
      };
    },
    idleCallback: (fn: Function) => {
      if ('requestIdleCallback' in window) {
        // @ts-ignore
        return window.requestIdleCallback(fn);
      } else {
        return setTimeout(fn, 1);
      }
    },
    measurePerformance: async (label: string, fn: () => Promise<any> | any) => {
      const start = performance.now();
      const result = await fn();
      const end = performance.now();
      AhaSDK.getInstance().logging.perf(label, end - start);
      return result;
    },
    preloadImage: (url: string): Promise<void> => {
      return new Promise((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve();
        img.onerror = reject;
        img.src = url;
      });
    },
    raf: (fn: FrameRequestCallback) => {
      return window.requestAnimationFrame(fn);
    }
  };

  /**
   * HSR Lore and Data module
   */
  public hsr = {
    getAeonInfo: (name: string) => {
      const aeons: Record<string, string> = {
        nanook: 'Aeon of Destruction. Wants to destroy the universe.',
        lan: 'Aeon of The Hunt. Chasing the Abundance.',
        ix: 'Aeon of Nihility. Believes existence is meaningless.',
        yaoshi: 'Aeon of Abundance. Grants immortality (with a price).',
        nous: 'Aeon of Erudition. The ultimate computer.',
      };
      return aeons[name.toLowerCase()] || 'Aeon not found in current database.';
    },
    getPathInfo: (name: string) => {
      const paths: Record<string, string> = {
        destruction: 'High damage, high survivability.',
        hunt: 'Single-target damage specialists.',
        nihility: 'Debuffers and DOT dealers.',
        abundance: 'Healers and sustain.',
        preservation: 'Shielders and tanks.',
        erudition: 'AOE damage specialists.',
        harmony: 'Buffs and support.',
      };
      return paths[name.toLowerCase()] || 'Path not found.';
    }
  };

  /**
   * Generative AI module using Custom Multi-Model API (No VPN Required)
   */
  public genai = {
    generate: async (prompt: string, lang: Language = 'ru', systemInstruction?: string, history: {role: string, content: string}[] = [], model: string = 'openai') => {
      const finalSystemPrompt = systemInstruction || defaultSystemPrompt;

      // 1. Primary: Secure backend proxy /api/generate with global non-VPN neural engine
      try {
        const response = await fetch('/api/generate', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json'
          },
          body: JSON.stringify({
            prompt,
            lang,
            systemInstruction: finalSystemPrompt,
            history,
            model
          })
        });

        if (response.ok) {
          const data = await response.json();
          if (data && data.text) {
            return data.text.trim();
          }
        }
      } catch {
        // Fallback silently to secondary global neural API
      }

      // 2. Secondary: Direct client-side Pollinations AI text endpoint (Works 100% without VPN anywhere)
      try {
        let combinedPrompt = "";
        if (finalSystemPrompt) {
          combinedPrompt += `System prompt:\n${finalSystemPrompt}\n\n`;
        }
        if (history && history.length > 0) {
          combinedPrompt += "Chat History:\n";
          history.forEach(h => {
            combinedPrompt += `${h.role === 'user' ? 'User' : 'Assistant'}: ${h.content}\n`;
          });
          combinedPrompt += "\n";
        }
        combinedPrompt += `User: ${prompt}\nAssistant:`;

        const chosenModel = model === 'deepseek' ? 'deepseek' : model === 'qwen' ? 'qwen-coder' : model === 'mistral' ? 'mistral' : 'openai';
        const url = `https://text.pollinations.ai/prompt/${encodeURIComponent(combinedPrompt)}?model=${chosenModel}&jsonMode=false&seed=${Math.floor(Math.random() * 1000000)}`;
        const response = await fetch(url);
        if (response.ok) {
          let text = await response.text();
          text = text
            .replace(/<think>[\s\S]*?<\/think>/gi, '')
            .replace(/\[reasoning_content\][\s\S]*?(?=\n\n|\n\[|$)/gi, '')
            .replace(/<thinking>[\s\S]*?<\/thinking>/gi, '')
            .replace(/Thinking step by step:[\s\S]*?(?=\n\n|\n$)/gi, '')
            .replace(/I'm stuck[\s\S]*?(?=\n\n|\n$)/gi, '')
            .replace(/Let's recall[\s\S]*?(?=\n\n|\n$)/gi, '')
            .trim();
          if (text) {
            return text;
          }
        }
      } catch {
        // Fallback silently to local AI engine
      }

      AhaSDK.getInstance().logging.system('Switching to local AI engine');
      return AhaSDK.getInstance().localAi.generate(prompt, lang);
    }
  };

  public localAi = {
    generate: (prompt: string, lang: Language = 'ru') => {
      const p = prompt.toLowerCase();

      const database = {
        aeon: pickLang(lang, {
          ru: "[DATA_RETRIEVAL] Эоны — это высшие существа, воплощающие концепции Путей. Радиостанция Ахи считает их продвинутым ИИ вселенной. Нанук (Разрушение), Лань (Охота), IX (Небытие) — главные объекты наблюдения.",
          en: "[DATA_RETRIEVAL] Aeons are supreme beings embodying the concepts of Paths. Aha Radio Station views them as the universe's advanced AI. Nanook (Destruction), Lan (Hunt), IX (Nihility) are key subjects.",
          by: "[DATA_RETRIEVAL] Эоны — гэта вышэйшыя істоты, што ўвасабляюць канцэпцыі Шляхоў. Радыёстанцыя Ахі лічыць іх прасунутым ШІ сусвету.",
          de: "[DATA_RETRIEVAL] Äonen sind höchste Wesen, die Pfade verkörpern. Die Aha-Radiostation betrachtet sie als fortschrittliche KI des Universums.",
          fr: "[DATA_RETRIEVAL] Les Éons sont des êtres suprêmes incarnant les concepts des Voies. La Station Radio Aha les considère comme l'IA avancée de l'univers.",
          zh: "[DATA_RETRIEVAL] 星神是体现命途概念的至高存在。啊哈广播电台视其为宇宙的高级人工智能。",
        }),
        stellaron: pickLang(lang, {
          ru: "[DATA_RETRIEVAL] Стелларон («Опухоль всех миров») — это источник хаоса. Мы изучаем способы его программной изоляции. Кафка и Охотники за Стелларонами — наши коллеги (или конкуренты).",
          en: "[DATA_RETRIEVAL] Stellaron ('The Cancer of All Worlds') is a source of chaos. We are studying ways to isolate it. Kafka and the Stellaron Hunters are our colleagues (or competitors).",
          by: "[DATA_RETRIEVAL] Стэларон («Пухліна ўсіх светаў») — крыніца хаосу. Мы вывучаем спосабы яго праграмнай ізаляцыі.",
          de: "[DATA_RETRIEVAL] Ein Stellaron ('Krebs aller Welten') ist eine Quelle des Chaos. Wir untersuchen Möglichkeiten zur Software-Isolation.",
          fr: "[DATA_RETRIEVAL] Un Stellaron ('le Cancer de tous les mondes') est une source de chaos. Nous étudions comment l'isoler.",
          zh: "[DATA_RETRIEVAL] 星核（“万界之癌”）是混沌之源。我们正在研究软件隔离的方法。",
        }),
        hsr: pickLang(lang, {
          ru: "[DATA_RETRIEVAL] Honkai: Star Rail — это симуляция космического путешествия. Радиостанция Ахи одобряет Путь Освоения. Пом-Пом — лучший проводник.",
          en: "[DATA_RETRIEVAL] Honkai: Star Rail is a space travel simulation. Aha Radio Station approves the Path of Trailblaze. Pom-Pom is the best conductor.",
          by: "[DATA_RETRIEVAL] Honkai: Star Rail — гэта сімуляцыя касмічнага падарожжа. Радыёстанцыя Ахі ўхваляе Шлях Асваення.",
          de: "[DATA_RETRIEVAL] Honkai: Star Rail ist eine Weltraumreise-Simulation. Die Aha-Radiostation befürwortet den Pfad der Trailblaze.",
          fr: "[DATA_RETRIEVAL] Honkai: Star Rail est une simulation de voyage spatial. La Station Radio Aha approuve la Voie du Pionnier.",
          zh: "[DATA_RETRIEVAL] 《崩坏：星穹铁道》是一场太空旅行模拟。啊哈广播电台支持开拓命途。",
        }),
        acheron: pickLang(lang, {
          ru: "[DATA_RETRIEVAL] Ахерон — эманатор Небытия, а не Эон. Её данные зашифрованы. Она часто забывает дорогу, но никогда не забывает свой меч. Называет себя Галактическим Рейнджером.",
          en: "[DATA_RETRIEVAL] Acheron is an Emanator of Nihility, not an Aeon. Her data is encrypted. She often forgets the way, but never her sword. Claims to be a Galaxy Ranger.",
          by: "[DATA_RETRIEVAL] Ахерон — эманатар Нябыцця, а не Эон. Яе даныя зашыфраваны.",
          de: "[DATA_RETRIEVAL] Acheron ist eine Emanatorin der Nichtigkeit, kein Äon. Ihre Daten sind verschlüsselt.",
          fr: "[DATA_RETRIEVAL] Achéron est une Émanatrice du Néant, pas un Éon. Ses données sont chiffrées.",
          zh: "[DATA_RETRIEVAL] 黄泉是虚无的令使，而非星神。她的数据已加密。",
        }),
        express: pickLang(lang, {
          ru: "[DATA_RETRIEVAL] Звездный Экспресс — это мобильная база данных Освоения. Акивили был его создателем. Мы следим за расписанием.",
          en: "[DATA_RETRIEVAL] The Astral Express is the mobile database of Trailblaze. Akivili was its creator. We monitor the schedule.",
          by: "[DATA_RETRIEVAL] Зорны Экспрэс — гэта мабільная база даных Асваення. Аківілі быў яго стваральнікам.",
          de: "[DATA_RETRIEVAL] Der Astral-Express ist die mobile Datenbank der Trailblaze. Akivili war sein Schöpfer.",
          fr: "[DATA_RETRIEVAL] L'Astral Express est la base de données mobile du Pionnier. Akivili en était le créateur.",
          zh: "[DATA_RETRIEVAL] 星穹列车是开拓的移动数据库。阿基维利是它的创造者。",
        }),
        help: pickLang(lang, {
          ru: "[SYSTEM] Я — локальный модуль Радиостанции Ахи. Могу рассказать о лоре HSR, персонажах или выдать системную справку.",
          en: "[SYSTEM] I am a local Aha Radio Station module. I can tell you about HSR lore, characters, or provide system info.",
          by: "[SYSTEM] Я — лакальны модуль Радыёстанцыі Ахі. Магу расказаць пра лор HSR ці выдаць сістэмную даведку.",
          de: "[SYSTEM] Ich bin ein lokales Modul der Aha-Radiostation für HSR-Lore und Systeminfos.",
          fr: "[SYSTEM] Je suis un module local de la Station Radio Aha pour le lore HSR et les infos système.",
          zh: "[SYSTEM] 我是啊哈广播电台的本地模块，可以为你介绍 HSR 剧情或系统信息。",
        }),
        default: pickLang(lang, {
          ru: "[PROCESSING] Запрос принят. Анализ лора подтверждает: Путь Освоения бесконечен. (Локальный движок v1.5)",
          en: "[PROCESSING] Request received. Lore analysis confirms: The Path of Trailblaze is infinite. (Local Engine v1.5)",
          by: "[PROCESSING] Запыт прыняты. Аналіз лора пацвярджае: Шлях Асваення бясконцы.",
          de: "[PROCESSING] Anfrage erhalten. Die Lore-Analyse bestätigt: Der Pfad ist endlos.",
          fr: "[PROCESSING] Requête reçue. L'analyse confirme : la Voie du Pionnier est infinie.",
          zh: "[PROCESSING] 请求已接收。剧情分析确认：开拓命途无穷无尽。",
        })
      };

      let response = database.default;
      if (p.includes('эон') || p.includes('aeon')) response = database.aeon;
      else if (p.includes('стелларон') || p.includes('stellaron')) response = database.stellaron;
      else if (p.includes('ахерон') || p.includes('acheron')) response = database.acheron;
      else if (p.includes('экспресс') || p.includes('express')) response = database.express;
      else if (p.includes('hsr') || p.includes('хср') || p.includes('star rail')) response = database.hsr;
      else if (p.includes('помощь') || p.includes('help')) response = database.help;

      return `[LOCAL_AI] ${response}`;
    }
  };

  /**
   * Terminal simulation module
   */
  private terminalMode: 'normal' | 'ai' | 'local' = 'normal';
  private aiHistory: {role: string, content: string}[] = [];
  public terminal = {
    setMode: (mode: 'normal' | 'ai' | 'local') => {
      this.terminalMode = mode;
      if (mode !== 'ai') {
        this.aiHistory = [];
      }
      this.logging.system(`Terminal mode changed to: ${mode}`);
    },
    getMode: () => this.terminalMode,
    execute: async (command: string, lang: Language = 'ru'): Promise<string> => {
      const parts = command.trim().split(' ');
      const cmd = parts[0].toLowerCase();
      const args = parts.slice(1);

      // Handle mode switching
      if (cmd === 'regim') {
        if (args[0] === 'ai') {
          this.terminalMode = 'ai';
          this.aiHistory = [];
          return `[SYSTEM] Инициализация нейросетевого модуля... Успешно.
[AHA_RADIO_AI] Подключение установлено.
> Приветствую, пользователь. Я — ИИ Радиостанции Ахи. Мои базы данных загружены, протоколы сарказма активированы на 87%. Чем могу служить в этой бесконечной симуляции, которую вы называете жизнью?`;
        }
        if (args[0] === 'local') {
          this.terminalMode = 'local';
          this.aiHistory = [];
          return `[SYSTEM] Инициализация локального модуля... Успешно.
[LOCAL_AI] Подключение установлено. Базы данных ограничены.`;
        }
      }

      if (cmd === 'exit') {
        this.terminalMode = 'normal';
        this.aiHistory = [];
        return `[SYSTEM] Соединение разорвано. Переход в штатный режим.`;
      }

      // Execution logic
      if (this.terminalMode === 'ai') {
        const response = await this.genai.generate(command, lang, undefined, this.aiHistory);
        this.aiHistory.push({ role: 'user', content: command });
        this.aiHistory.push({ role: 'assistant', content: response });
        return response;
      }
      if (this.terminalMode === 'local') {
        return this.localAi.generate(command, lang);
      }

      switch (cmd) {
        case 'help':
          return pickLang(lang, {
            ru: 'Доступные команды: help, version, status, echo [текст], gen [запрос], exit, clear, ping, date, time, calc [выражение], userinfo',
            en: 'Available commands: help, version, status, echo [text], gen [prompt], exit, clear, ping, date, time, calc [expression], userinfo',
            by: 'Даступныя каманды: help, version, status, echo [тэкст], gen [запыт], exit, clear, ping, date, time, calc [выраз], userinfo',
            de: 'Verfügbare Befehle: help, version, status, echo [Text], gen [Prompt], exit, clear, ping, date, time, calc [Ausdruck], userinfo',
            fr: 'Commandes disponibles : help, version, status, echo [texte], gen [prompt], exit, clear, ping, date, time, calc [calcul], userinfo',
            zh: '可用命令：help, version, status, echo [文本], gen [提示词], exit, clear, ping, date, time, calc [表达式], userinfo',
          });
        case 'version':
          return `AhaSDK v${this.version}`;
        case 'status':
          const statusRes = `SDK Status: ${this.ready ? 'READY' : 'INITIALIZING'}\nEnvironment: ${process.env.NODE_ENV}\nMode: ${this.terminalMode.toUpperCase()}`;
          return statusRes;
        case 'echo':
          return args.join(' ');
        case 'gen':
          if (args.length === 0) {
            return pickLang(lang, {
              ru: 'Использование: gen [запрос]',
              en: 'Usage: gen [prompt]',
              by: 'Выкарыстанне: gen [запыт]',
              de: 'Verwendung: gen [Prompt]',
              fr: 'Utilisation : gen [prompt]',
              zh: '用法：gen [提示词]',
            });
          }
          return await this.genai.generate(args.join(' '), lang);
        case 'ping':
          return 'pong';
        case 'date':
          return new Date().toLocaleDateString(getIntlLocale(lang));
        case 'time':
          return new Date().toLocaleTimeString(getIntlLocale(lang));
        case 'calc':
          try {
            const rawExpr = args.join(' ').trim().toLowerCase();
            if (!rawExpr) {
              return pickLang(lang, {
                ru: 'Введите выражение (напр. calc 2 + 2)',
                en: 'Enter expression (e.g. calc 2 + 2)',
                by: 'Увядзіце выраз (напр. calc 2 + 2)',
                de: 'Ausdruck eingeben (z. B. calc 2 + 2)',
                fr: 'Saisissez un calcul (ex. calc 2 + 2)',
                zh: '输入表达式（例如 calc 2 + 2）',
              });
            }
            
            // Safe mathematical expression evaluator with zero dynamic code execution (no eval, no Function)
            const safeEvaluate = (input: string): number => {
              let pos = 0;
              const str = input.replace(/\s+/g, '');

              const parseExpression = (): number => {
                let val = parseTerm();
                while (pos < str.length && (str[pos] === '+' || str[pos] === '-')) {
                  const op = str[pos++];
                  const nextVal = parseTerm();
                  val = op === '+' ? val + nextVal : val - nextVal;
                }
                return val;
              };

              const parseTerm = (): number => {
                let val = parseFactor();
                while (pos < str.length && (str[pos] === '*' || str[pos] === '/' || str[pos] === '%')) {
                  const op = str[pos++];
                  const nextVal = parseFactor();
                  if (op === '*') val *= nextVal;
                  else if (op === '/') val = nextVal === 0 ? Infinity : val / nextVal;
                  else if (op === '%') val = val % nextVal;
                }
                return val;
              };

              const parseFactor = (): number => {
                let val = parseExponent();
                while (pos < str.length && (str[pos] === '^' || (str[pos] === '*' && str[pos + 1] === '*'))) {
                  if (str[pos] === '^') pos++;
                  else pos += 2;
                  const nextVal = parseFactor(); // Exponents are right-associative
                  val = Math.pow(val, nextVal);
                }
                return val;
              };

              const parseExponent = (): number => {
                if (pos >= str.length) throw new Error('Unexpected end');
                
                // Unary plus/minus
                if (str[pos] === '+') { pos++; return parseExponent(); }
                if (str[pos] === '-') { pos++; return -parseExponent(); }

                if (str[pos] === '(') {
                  pos++;
                  const res = parseExpression();
                  if (str[pos] === ')') pos++;
                  return res;
                }

                // Check for functions or constants
                const alphaMatch = str.slice(pos).match(/^[a-z]+/);
                if (alphaMatch) {
                  const fnName = alphaMatch[0];
                  pos += fnName.length;
                  if (fnName === 'pi') return Math.PI;
                  if (fnName === 'e') return Math.E;

                  if (str[pos] === '(') {
                    pos++;
                    const arg = parseExpression();
                    if (str[pos] === ')') pos++;
                    switch (fnName) {
                      case 'sin': return Math.sin(arg);
                      case 'cos': return Math.cos(arg);
                      case 'tan': return Math.tan(arg);
                      case 'sqrt': return Math.sqrt(arg);
                      case 'log': return Math.log(arg);
                      case 'exp': return Math.exp(arg);
                      case 'abs': return Math.abs(arg);
                      case 'round': return Math.round(arg);
                      case 'floor': return Math.floor(arg);
                      case 'ceil': return Math.ceil(arg);
                      default: throw new Error(`Unknown function: ${fnName}`);
                    }
                  }
                  throw new Error(`Invalid syntax for: ${fnName}`);
                }

                // Numbers
                const numMatch = str.slice(pos).match(/^[0-9]+(\.[0-9]+)?/);
                if (numMatch) {
                  pos += numMatch[0].length;
                  return parseFloat(numMatch[0]);
                }

                throw new Error(`Unexpected character: ${str[pos]}`);
              };

              const result = parseExpression();
              if (pos < str.length) throw new Error(`Extra characters at: ${str.slice(pos)}`);
              return result;
            };

            const computed = safeEvaluate(rawExpr);
            if (Number.isNaN(computed)) {
              return pickLang(lang, { ru: 'Результат: NaN', en: 'Result: NaN', by: 'Вынік: NaN', de: 'Ergebnis: NaN', fr: 'Résultat : NaN', zh: '结果：NaN' });
            }
            return `${computed}`;
          } catch (e: any) {
            return `${pickLang(lang, {
              ru: 'Ошибка вычисления:',
              en: 'Calculation error:',
              by: 'Памылка вылічэння:',
              de: 'Berechnungsfehler:',
              fr: 'Erreur de calcul :',
              zh: '计算错误：',
            })} ${e?.message || 'syntax'}`;
          }
        case 'userinfo':
          return `User Agent: ${navigator.userAgent}\nLanguage: ${navigator.language}\nPlatform: ${navigator.platform}`;
        case 'clear':
          return 'CLEAR_TERMINAL';
        default:
          return pickLang(lang, {
            ru: `Неизвестная команда: ${cmd}. Введите 'help' для списка команд.`,
            en: `Unknown command: ${cmd}. Type 'help' for available commands.`,
            by: `Невядомая каманда: ${cmd}. Увядзіце 'help' для спісу каманд.`,
            de: `Unbekannter Befehl: ${cmd}. Geben Sie 'help' ein.`,
            fr: `Commande inconnue : ${cmd}. Tapez 'help' pour la liste.`,
            zh: `未知命令：${cmd}。输入 'help' 查看可用命令。`,
          });
      }
    }
  };

  /**
   * Automated Codebase Metadata & SDK Reference Generator
   */
  public reference = {
    getPlatformDependencies: () => {
      return [
        { name: '@google/genai', version: '^1.48.0', category: 'AI Engine', status: 'Active', description: 'Google Gemini 2.5 Flash / Pro model integration for dynamic jokes, terminal AI, and chat responses.' },
        { name: 'firebase', version: '^12.10.0', category: 'Database & Auth', status: 'Active', description: 'Firestore NoSQL cloud persistence for user preferences, theories, comments, and security logs.' },
        { name: 'express', version: '^5.2.1', category: 'Server API', status: 'Active', description: 'Express v5 backend routing proxy for Cloud Run and API endpoints.' },
        { name: 'lucide-react', version: '^0.546.0', category: 'UI Icons', status: 'Active', description: 'Comprehensive SVG vector icon library for interactive components and controls.' },
        { name: 'motion', version: '^12.23.24', category: 'Animation', status: 'Active', description: 'Framermotion animations, layout transitions, spring physics, and micro-interactions.' },
        { name: 'react / react-dom', version: '^19.0.0', category: 'Core UI Framework', status: 'Active', description: 'React 19 functional components, custom hooks, context state management, and Concurrent Mode.' },
        { name: 'tailwindcss', version: '^4.1.14', category: 'Styling Engine', status: 'Active', description: 'Utility-first CSS framework with dynamic theme CSS variable overrides.' },
        { name: 'recharts', version: '^3.10.1', category: 'Data Visualization', status: 'Active', description: 'Responsive SVG chart component system for telemetry and analytics.' },
        { name: 'vite / esbuild', version: '^6.2.0 / ^0.28.1', category: 'Build System', status: 'Active', description: 'Fast HMR dev server and bundled CommonJS/ESM distribution engine.' }
      ];
    },
    getSdkModules: () => {
      return [
        { id: 'registry', name: 'SDK Registry & Compatibility', methods: ['getRegistryEntries()', 'checkDependencyHealth()', 'auditRegistry()', 'generateAutoFixScript()'], status: 'Active', desc: 'Package dependency registry and environment compatibility verifier.' },
        { id: 'platform', name: 'Platform Bridge', methods: ['getPlatformInfo()', 'syncPreferences(userId)', 'reloadApp()'], status: 'Active', desc: 'Hardware & environment sync, preference persistence, and app lifecycle management.' },
        { id: 'plugins', name: 'Plugin Engine', methods: ['register(id, name, ver, fn)', 'get(id)', 'getAll()', 'run(id, data)'], status: 'Active', desc: 'Extensible runtime plugin system for third-party extensions.' },
        { id: 'features', name: 'Feature Flags', methods: ['isEnabled(name)', 'set(name, bool)', 'getAll()'], status: 'Active', desc: 'Real-time toggle for experimental features and module activation.' },
        { id: 'diagnostics', name: 'Diagnostics Suite', methods: ['runSuite()'], status: 'Active', desc: 'Automated health tests covering Storage, Latency, WebAudio, and Hardware scores.' },
        { id: 'snippets', name: 'Code Snippets Generator', methods: ['cdnScriptTag()', 'reactHook()', 'vuePlugin()', 'npmInstall()', 'nodeModule()'], status: 'Active', desc: 'Generates ready-to-use HTML/JS integration code for external websites.' },
        { id: 'store', name: 'Reactive Micro-Store', methods: ['getState()', 'setState(state)', 'subscribe(fn)', 'snapshot()', 'restore(json)'], status: 'Active', desc: 'Lightweight reactive state container with JSON snapshot export/restore.' },
        { id: 'crypto', name: 'Crypto & Hashes', methods: ['generateUUID()', 'simpleHash(str)', 'signPayload(payload, secret)'], status: 'Active', desc: 'Cryptographic UUID generation, string hashing, and payload signatures.' },
        { id: 'benchmark', name: 'Hardware Benchmark', methods: ['runBenchmark()'], status: 'Active', desc: 'Evaluates client CPU math operations and DOM manipulation latency.' },
        { id: 'audio', name: 'WebAudio Synth', methods: ['playTone(freq, type, duration)', 'playJingle()'], status: 'Active', desc: 'Procedural WebAudio sound generator for UI feedback and alerts.' },
        { id: 'notifications', name: 'Notification Service', methods: ['send(title, body, type)', 'success(msg)', 'error(msg)', 'warn(msg)'], status: 'Active', desc: 'Cross-component event-driven toast and notification dispatcher.' },
        { id: 'hardware', name: 'Hardware & OS API', methods: ['copyToClipboard(text)', 'share(data)', 'vibrate(pattern)', 'getDevicePerformanceScore()'], status: 'Active', desc: 'Haptic feedback, native share, clipboard, and hardware detection.' },
        { id: 'logging', name: 'Telemetry & Logs', methods: ['info(msg)', 'warn(msg)', 'error(msg)', 'system(msg)', 'perf(label, ms)'], status: 'Active', desc: 'Centralized telemetry logging with subscriber streaming.' }
      ];
    },
    generateFullDocs: (lang: Language = 'ru') => {
      const instance = AhaSDK.getInstance();
      return {
        sdkVersion: instance.getVersion(),
        timestamp: new Date().toISOString(),
        dependencies: instance.reference.getPlatformDependencies(),
        registry: instance.registry.getRegistryEntries(),
        modules: instance.reference.getSdkModules(),
        summary: pickLang(lang, {
          ru: 'Автоматически сгенерированная документация API и зависимостей платформы AhaSDK v' + instance.getVersion(),
          en: 'Automatically generated API & Platform Dependency Reference for AhaSDK v' + instance.getVersion(),
          by: 'Аўтаматычна згенераваная дакументацыя API і залежнасцяў платформы AhaSDK v' + instance.getVersion(),
          de: 'Automatisch generierte API- & Abhängigkeitsreferenz für AhaSDK v' + instance.getVersion(),
          fr: 'Documentation API et dépendances générée automatiquement pour AhaSDK v' + instance.getVersion(),
          zh: 'AhaSDK v' + instance.getVersion() + ' 自动生成的 API 与平台依赖参考',
        })
      };
    }
  };

  /**
   * Dynamic SDK Package Registry & Environment Compatibility Manager
   */
  public registry = {
    getRegistryEntries: (simulateConflict: boolean = false) => {
      return [
        { package: '@google/genai', version: '^1.48.0', minSupportedVersion: '1.0.0', requiredNode: '>=18.0.0', runtime: 'Server / Cloud Run', status: 'Optimal', compatibilityScore: 100, license: 'Apache-2.0', desc: 'Primary Google Gemini AI client SDK for multimodal intelligence.', hasConflict: false, healthStatus: 'healthy', healthMessage: 'Fully compatible with Gemini 2.5 Flash' },
        { package: 'firebase', version: '^12.10.0', minSupportedVersion: '10.0.0', requiredNode: '>=18.0.0', runtime: 'Browser & Firestore Cloud', status: 'Optimal', compatibilityScore: 100, license: 'Apache-2.0', desc: 'Firestore NoSQL cloud database & Auth user credentials manager.', hasConflict: false, healthStatus: 'healthy', healthMessage: 'Firestore NoSQL cloud connected' },
        { package: 'express', version: simulateConflict ? 'v3.2.0' : '^5.2.1', minSupportedVersion: '4.18.0', requiredNode: '>=18.0.0', runtime: 'Node.js Express Server', status: simulateConflict ? 'Conflict' : 'Optimal', compatibilityScore: simulateConflict ? 45 : 100, license: 'MIT', desc: 'Core server REST API layer for Cloud Run routing.', hasConflict: simulateConflict, healthStatus: simulateConflict ? 'conflict' : 'healthy', healthMessage: simulateConflict ? 'INSTALLED v3.2.0 IS BELOW MINIMUM REQUIRED v4.18.0!' : 'Express v5 router ready' },
        { package: 'react', version: '^19.0.0', minSupportedVersion: '18.0.0', requiredNode: '>=18.0.0', runtime: 'Browser DOM Engine', status: 'Optimal', compatibilityScore: 100, license: 'MIT', desc: 'React 19 client view hierarchy and concurrent renderer.', hasConflict: false, healthStatus: 'healthy', healthMessage: 'React Concurrent Renderer active' },
        { package: 'react-dom', version: '^19.0.0', minSupportedVersion: '18.0.0', requiredNode: '>=18.0.0', runtime: 'Browser DOM Mount', status: 'Optimal', compatibilityScore: 100, license: 'MIT', desc: 'React 19 DOM bindings for browser application mounting.', hasConflict: false, healthStatus: 'healthy', healthMessage: 'React DOM 19 mounted' },
        { package: 'motion', version: '^12.23.24', minSupportedVersion: '10.0.0', requiredNode: '>=18.0.0', runtime: 'Browser Web Animations', status: 'Optimal', compatibilityScore: 98, license: 'MIT', desc: 'Motion layout animations, springs, and smooth page transitions.', hasConflict: false, healthStatus: 'healthy', healthMessage: 'Motion React engine running' },
        { package: 'lucide-react', version: '^0.546.0', minSupportedVersion: '0.300.0', requiredNode: '>=18.0.0', runtime: 'React Vector Icons', status: 'Optimal', compatibilityScore: 100, license: 'ISC', desc: 'SVG vector iconography system for interface controls.', hasConflict: false, healthStatus: 'healthy', healthMessage: 'Vector SVG iconography active' },
        { package: '@tailwindcss/vite', version: simulateConflict ? 'v2.1.0' : '^4.1.14', minSupportedVersion: '4.0.0', requiredNode: '>=18.0.0', runtime: 'Vite Compiler Plugin', status: simulateConflict ? 'Conflict' : 'Optimal', compatibilityScore: simulateConflict ? 50 : 100, license: 'MIT', desc: 'Tailwind CSS v4 engine plugin for Vite build optimization.', hasConflict: simulateConflict, healthStatus: simulateConflict ? 'conflict' : 'healthy', healthMessage: simulateConflict ? 'LEGACY TAILWIND v2.1 DETECTED! REQUIRES TAILWIND v4+' : 'Tailwind CSS v4 JIT active' },
        { package: 'recharts', version: '^3.10.1', minSupportedVersion: '2.5.0', requiredNode: '>=18.0.0', runtime: 'SVG React Charts', status: 'Optimal', compatibilityScore: 96, license: 'MIT', desc: 'Interactive telemetry graphs and data visualization.', hasConflict: false, healthStatus: 'healthy', healthMessage: 'Recharts SVG engine ready' },
        { package: 'jspdf', version: '^4.2.1', minSupportedVersion: '2.0.0', requiredNode: '>=18.0.0', runtime: 'Browser / Canvas PDF', status: 'Optimal', compatibilityScore: 95, license: 'MIT', desc: 'PDF generation library for exporting reports & theories.', hasConflict: false, healthStatus: 'healthy', healthMessage: 'jsPDF Canvas engine operational' },
        { package: 'dompurify', version: '^3.4.0', minSupportedVersion: '2.4.0', requiredNode: '>=18.0.0', runtime: 'Browser Sanitizer', status: 'Optimal', compatibilityScore: 100, license: 'Apache-2.0', desc: 'XSS HTML sanitizer for safe rich text rendering.', hasConflict: false, healthStatus: 'healthy', healthMessage: 'DOMPurify XSS filter active' },
        { package: 'crypto-js', version: '^4.2.0', minSupportedVersion: '4.0.0', requiredNode: '>=18.0.0', runtime: 'Universal Crypto', status: 'Optimal', compatibilityScore: 100, license: 'MIT', desc: 'Client-side cryptographic hashing & payload encryption.', hasConflict: false, healthStatus: 'healthy', healthMessage: 'Crypto-JS SHA256 ready' },
        { package: 'sonner', version: '^2.0.7', minSupportedVersion: '1.0.0', requiredNode: '>=18.0.0', runtime: 'React Toast Portal', status: 'Optimal', compatibilityScore: 99, license: 'MIT', desc: 'Opinionated toast notification system for user actions.', hasConflict: false, healthStatus: 'healthy', healthMessage: 'Sonner toast portal mounted' },
        { package: 'vite', version: '^6.2.0', minSupportedVersion: '5.0.0', requiredNode: '>=18.0.0', runtime: 'Dev / Build Tool', status: 'Optimal', compatibilityScore: 100, license: 'MIT', desc: 'Vite bundler and dev server runtime.', hasConflict: false, healthStatus: 'healthy', healthMessage: 'Vite v6 bundler operational' }
      ];
    },
    checkDependencyHealth: (simulateConflict: boolean = false) => {
      const entries = AhaSDK.getInstance().registry.getRegistryEntries(simulateConflict);
      const conflicts = entries.filter(e => e.hasConflict || e.healthStatus === 'conflict');
      const healthyCount = entries.length - conflicts.length;
      return {
        healthy: conflicts.length === 0,
        totalDependencies: entries.length,
        healthyDependenciesCount: healthyCount,
        conflictCount: conflicts.length,
        conflictedPackages: conflicts,
        systemHealthRating: conflicts.length === 0 ? '100% HEALTHY' : `${Math.round((healthyCount / entries.length) * 100)}% HEALTH WARNING`,
        timestamp: new Date().toISOString()
      };
    },
    auditRegistry: (simulateConflict: boolean = false) => {
      const entries = AhaSDK.getInstance().registry.getRegistryEntries(simulateConflict);
      const total = entries.length;
      const optimal = entries.filter(e => e.status === 'Optimal' && !e.hasConflict).length;
      const avgScore = Math.round(entries.reduce((acc, curr) => acc + curr.compatibilityScore, 0) / total);
      const conflicts = entries.filter(e => e.hasConflict);
      return {
        totalPackages: total,
        optimalPackages: optimal,
        conflictCount: conflicts.length,
        averageCompatibilityScore: avgScore,
        nodeEnvironment: 'v20+ Verified',
        platformStatus: conflicts.length > 0 ? `WARNING: ${conflicts.length} Package Version Conflict(s) Detected!` : 'All Platform Dependencies Operational'
      };
    },
    generateAutoFixScript: (simulateConflict: boolean = false) => {
      const entries = AhaSDK.getInstance().registry.getRegistryEntries(simulateConflict);
      const conflicts = entries.filter(e => e.hasConflict || e.healthStatus === 'conflict');

      if (conflicts.length === 0) {
        return {
          hasFixes: false,
          npmCommand: '# All dependencies are optimal. No resolution required.',
          yarnCommand: '# All dependencies are optimal.',
          pnpmCommand: '# All dependencies are optimal.',
          shellScript: '# All dependencies are optimal.\nnpm audit',
          conflictPackages: [],
          recommendedAction: 'Environment verified up to date.'
        };
      }

      const fixes = conflicts.map(c => {
        const targetVer = c.package === 'express' ? '^5.2.1' : (c.package === '@tailwindcss/vite' ? '^4.1.14' : `>=${c.minSupportedVersion}`);
        return `${c.package}@${targetVer}`;
      });

      const npmCmd = `npm install ${fixes.join(' ')} --save`;
      const yarnCmd = `yarn add ${fixes.join(' ')}`;
      const pnpmCmd = `pnpm add ${fixes.join(' ')}`;

      const script = [
        '#!/usr/bin/env bash',
        '# Auto-generated Dependency Conflict Resolution Script',
        '# Created by AhaSDK Platform Registry Manager',
        '',
        'echo "[AhaSDK] Resolving package version conflicts..."',
        ...conflicts.map(c => `echo "[Fix] Updating ${c.package} from ${c.version} to minimum supported >=${c.minSupportedVersion}"`),
        '',
        '# Execute npm package upgrade',
        npmCmd,
        '',
        '# Verify post-install build status',
        'npm run lint && npm run build',
        'echo "[AhaSDK] Auto-fix script completed successfully!"'
      ].join('\n');

      return {
        hasFixes: true,
        npmCommand: npmCmd,
        yarnCommand: yarnCmd,
        pnpmCommand: pnpmCmd,
        shellScript: script,
        conflictPackages: conflicts.map(c => c.package),
        recommendedAction: `Run: ${npmCmd}`
      };
    }
  };

  /**
   * SDK Usage Explanation
   */
  public help = {
    getUsage: (lang: Language = 'ru') => {
      return {
        title: pickLang(lang, {
          ru: 'Радиостанция Ахи SDK (BETA)',
          en: 'Aha Radio Station SDK (BETA)',
          by: 'Радыёстанцыя Ахі SDK (BETA)',
          de: 'Aha-Radiostation SDK (BETA)',
          fr: 'SDK Station Radio Aha (BÊTA)',
          zh: '啊哈广播电台 SDK (BETA)',
        }),
        description: pickLang(lang, {
          ru: 'Комплексный набор инструментов для разработчиков и системных администраторов в экосистеме Ахи.',
          en: 'A comprehensive toolkit for developers and system administrators within the Aha ecosystem.',
          by: 'Комплексны набор інструментаў для распрацоўшчыкаў і сістэмных адміністратараў у экасістэме Ахі.',
          de: 'Umfassendes Toolkit für Entwickler und Administratoren im Aha-Ökosystem.',
          fr: 'Une boîte à outils complète pour les développeurs et administrateurs dans l\'écosystème Aha.',
          zh: '面向啊哈生态系统开发者和系统管理员的综合工具包。',
        }),
        useCases: ({
          ru: [
            'Интеграция ИИ: Использование нейросети для динамических диалогов и анализа лора Honkai: Star Rail.',
            'Социальные функции: Лента активностей, теории, блоги и аналитика.',
            'Логирование и Мониторинг: Отслеживание производительности и взаимодействий в реальном времени.',
            'Доступ к оборудованию: Управление буфером обмена и функциями обмена.'
          ],
          en: [
            'AI Integration: Neural network support for dialogue and Honkai: Star Rail lore analysis.',
            'Social Features: Community feed, theories, blogs, and analytics.',
            'Logging & Monitoring: Track performance and user interactions in real-time.',
            'Hardware Access: Control clipboard and sharing features.'
          ],
          by: [
            'Інтэграцыя ШІ: Нейрасеткавая падтрымка дыялогаў і аналізу лора Honkai: Star Rail.',
            'Сацыяльныя функцыі: Стужка актыўнасцяў, тэорыі, блогі і аналітыка.',
            'Лагаванне і Маніторынг: Адсочванне прадукцыйнасці і ўзаемадзеянняў у рэальным часе.',
            'Доступ да абсталявання: Кіраванне буферам абмену і функцыямі абагульвання.'
          ],
          de: [
            'KI-Integration: Neuronale Unterstützung für Dialoge und Honkai: Star Rail Lore-Analyse.',
            'Soziale Funktionen: Community-Feed, Theorien, Blogs und Analytik.',
            'Protokollierung & Monitoring: Leistung und Nutzerinteraktionen in Echtzeit erfassen.',
            'Hardware-Zugriff: Zwischenablage und Teilen-Funktionen steuern.'
          ],
          fr: [
            'Intégration IA : Réseau neuronal pour les dialogues et l’analyse du lore Honkai: Star Rail.',
            'Fonctions sociales : Fil d’actualité, théories, blogs et analytique.',
            'Journalisation & Monitoring : Suivi des performances et interactions en temps réel.',
            'Accès matériel : Contrôle du presse-papiers et du partage.'
          ],
          zh: [
            'AI 集成：支持对话与《崩坏：星穹铁道》世界观分析的神经网络工具。',
            '社交功能：社区动态、理论探讨、博客文章与数据分析。',
            '日志与监控：实时追踪系统性能与用户交互事件。',
            '硬件访问：控制剪贴板读写与内容分享能力。'
          ]
        } as Record<string, string[]>)[normalizeLanguage(lang)] || [
          'AI Integration: Neural network support for dialogue and Honkai: Star Rail lore analysis.',
          'Social Features: Community feed, theories, blogs, and analytics.',
          'Logging & Monitoring: Track performance and user interactions in real-time.',
          'Hardware Access: Control clipboard and sharing features.'
        ],
        gettingStarted: pickLang(lang, {
          ru: "Импортируйте экземпляр 'sdk' из '@sdk' и вызывайте методы модулей, например: sdk.logging.info('Hello').",
          en: "Import the 'sdk' instance from '@sdk' and call any module method, e.g., sdk.logging.info('Hello').",
          by: "Імпартуйце 'sdk' з '@sdk' і выклікайце метады модуляў, напр.: sdk.logging.info('Hello').",
          de: "Importieren Sie 'sdk' aus '@sdk' und rufen Sie Modulmethoden auf, z. B. sdk.logging.info('Hello').",
          fr: "Importez 'sdk' depuis '@sdk' et appelez ses méthodes, par ex. sdk.logging.info('Hello').",
          zh: "从 '@sdk' 导入 'sdk' 实例并调用模块方法，例如 sdk.logging.info('Hello')。",
        })
      };
    }
  };
}

export const sdk = AhaSDK.getInstance();
