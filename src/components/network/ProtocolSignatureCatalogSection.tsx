import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Shield, ShieldAlert, ShieldCheck, Zap, Activity, Globe, Radio, Server,
  Lock, Flame, RefreshCw, Layers, Terminal, Power, Download, Upload,
  AlertTriangle, CheckCircle2, XCircle, Search, Filter, Cpu, Play,
  Trash2, ChevronDown, ChevronUp, Eye, LockKeyhole, Laptop, Smartphone,
  Wifi, SlidersHorizontal, Sparkles, Copy, Check, RotateCcw, AlertOctagon
} from 'lucide-react';
import {
  ProtocolDefinition,
  ProtocolCategory,
  ProtocolStatus,
  ProtocolVariation,
  DeviceProtocolUsage,
  GlobalGovernanceState
} from '../../types/protocolSignatures';
import { protocolSignatureEngine } from '../../utils/protocolSignatureEngine';
import { getDeviceId, getDeviceDiagnostics } from '../../utils/deviceId';
import { Language } from '../../data/translations';

interface ProtocolSignatureCatalogSectionProps {
  lang: Language;
}

// Helper for Russian pluralization (e.g. 1 разновидность, 2 разновидности, 5 разновидностей)
function formatRuPlural(count: number, one: string, few: string, many: string): string {
  const mod10 = Math.abs(count) % 10;
  const mod100 = Math.abs(count) % 100;
  if (mod100 >= 11 && mod100 <= 19) return `${count} ${many}`;
  if (mod10 === 1) return `${count} ${one}`;
  if (mod10 >= 2 && mod10 <= 4) return `${count} ${few}`;
  return `${count} ${many}`;
}

export const ProtocolSignatureCatalogSection: React.FC<ProtocolSignatureCatalogSectionProps> = ({ lang }) => {
  const [protocols, setProtocols] = useState<ProtocolDefinition[]>(protocolSignatureEngine.getProtocols());
  const [governance, setGovernance] = useState<GlobalGovernanceState>(protocolSignatureEngine.getGovernanceState());
  const [selectedCategory, setSelectedCategory] = useState<'all' | ProtocolCategory>('all');
  const [selectedStatus, setSelectedStatus] = useState<'all' | ProtocolStatus>('all');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [expandedProtoId, setExpandedProtoId] = useState<string | null>('proto-wireguard');
  
  const [activeScanningProtoId, setActiveScanningProtoId] = useState<string | null>(null);
  const [scanResults, setScanResults] = useState<{ [protoId: string]: any }>({});
  
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [showAddVariationModal, setShowAddVariationModal] = useState<string | null>(null);
  
  // Custom variation form state
  const [varName, setVarName] = useState('');
  const [varTransport, setVarTransport] = useState<any>('UDP');
  const [varObfuscation, setVarObfuscation] = useState('');
  const [varCipher, setVarCipher] = useState('ChaCha20-Poly1305');
  const [varPorts, setVarPorts] = useState('443, 8443');
  const [varDpiEvasion, setVarDpiEvasion] = useState('');

  const currentDeviceId = getDeviceId();
  const currentDiag = getDeviceDiagnostics();

  useEffect(() => {
    const unsub = protocolSignatureEngine.subscribe(() => {
      setProtocols(protocolSignatureEngine.getProtocols());
      setGovernance(protocolSignatureEngine.getGovernanceState());
    });
    return () => unsub();
  }, []);

  const handleCopy = (text: string, key: string) => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch (e) {}
  };

  const handleToggleKillSwitch = (protoId: string) => {
    protocolSignatureEngine.toggleProtocolKillSwitch(protoId);
  };

  const handleSetStatus = (protoId: string, status: ProtocolStatus) => {
    protocolSignatureEngine.setProtocolStatus(protoId, status);
  };

  const handleResetConnections = (protoId: string) => {
    protocolSignatureEngine.resetProtocolConnections(protoId);
  };

  const handleToggleDeviceBlock = (protoId: string, devId: string) => {
    protocolSignatureEngine.toggleDeviceBlock(protoId, devId);
  };

  const handleResetDeviceConnection = (protoId: string, devId: string) => {
    protocolSignatureEngine.resetDeviceConnection(protoId, devId);
  };

  const handleDeepScan = async (protoId: string) => {
    setActiveScanningProtoId(protoId);
    try {
      const result = await protocolSignatureEngine.triggerDeepSignatureScan(protoId);
      setScanResults(prev => ({ ...prev, [protoId]: result }));
    } catch (err: any) {
      alert((lang === 'ru' ? 'Ошибка сканирования: ' : 'Scan error: ') + err.message);
    } finally {
      setActiveScanningProtoId(null);
    }
  };

  const handleAddCustomVariation = (protoId: string) => {
    if (!varName.trim()) return;

    const parsedPorts = varPorts
      .split(',')
      .map(p => parseInt(p.trim(), 10))
      .filter(p => !isNaN(p) && p > 0 && p <= 65535);

    const newVar: ProtocolVariation = {
      id: `var_custom_${Date.now()}`,
      name: varName.trim(),
      transport: varTransport,
      obfuscation: varObfuscation.trim() || 'Custom Adaptive Obfuscation',
      encryptionCipher: varCipher.trim() || 'AES-256-GCM',
      defaultPorts: parsedPorts.length > 0 ? parsedPorts : [443],
      signature: {
        entropyMin: 7.8,
        entropyMax: 8.0,
        handshakeLengthRange: [128, 512],
        typicalMtu: 1400,
        dpiEvasionTechnique: varDpiEvasion.trim() || 'Scrambled packet headers with dynamic MTU padding',
        headerScrambleHexPattern: 'a0 b1 c2 d3 [Dynamic Polymorphic Header]'
      },
      discoveredAt: Date.now(),
      confidenceScorePct: 95,
      trafficSampleCount: 1200
    };

    protocolSignatureEngine.addProtocolVariation(protoId, newVar);
    setShowAddVariationModal(null);
    setVarName('');
    setVarObfuscation('');
    setVarDpiEvasion('');
  };

  const handleExportDatabase = () => {
    const jsonStr = protocolSignatureEngine.exportDatabase();
    const dataStr = "data:text/json;charset=utf-8," + encodeURIComponent(jsonStr);
    const downloadAnchor = document.createElement('a');
    downloadAnchor.setAttribute("href", dataStr);
    downloadAnchor.setAttribute("download", `aha_protocol_signatures_v3_${new Date().toISOString().split('T')[0]}.json`);
    document.body.appendChild(downloadAnchor);
    downloadAnchor.click();
    downloadAnchor.remove();
  };

  const handleImportDatabase = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (content) {
        const ok = protocolSignatureEngine.importDatabase(content);
        if (ok) {
          alert(lang === 'ru' ? 'База сигнатур успешно импортирована!' : 'Signature database imported successfully!');
        } else {
          alert(lang === 'ru' ? 'Ошибка при импорте базы сигнатур' : 'Failed to import signature database');
        }
      }
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleResetTraffic = () => {
    if (window.confirm(lang === 'ru' ? 'Сбросить все накопленные данные трафика, пакеты и логи телеметрии?' : 'Reset all accumulated traffic data, packet logs and telemetry?')) {
      protocolSignatureEngine.resetAllTrafficData();
    }
  };

  const handleFactoryReset = () => {
    if (window.confirm(lang === 'ru' ? 'Сбросить базу сигнатур и протоколов до заводских настроек?' : 'Reset signature catalog and governance to defaults?')) {
      protocolSignatureEngine.resetToDefaults();
    }
  };

  const handleReconnectProtocol = (protoId: string) => {
    protocolSignatureEngine.reconnectProtocol(protoId);
  };

  // Filter protocols
  const filteredProtocols = protocols.filter(p => {
    if (selectedCategory !== 'all' && p.category !== selectedCategory) return false;
    if (selectedStatus !== 'all' && p.status !== selectedStatus) return false;
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase();
      const matchName = p.name.toLowerCase().includes(q);
      const matchDesc = p.description.toLowerCase().includes(q);
      const matchTag = p.tag.toLowerCase().includes(q);
      const matchFamily = p.family.toLowerCase().includes(q);
      const matchVariation = p.variations.some(v => v.name.toLowerCase().includes(q) || v.obfuscation.toLowerCase().includes(q) || v.encryptionCipher.toLowerCase().includes(q));
      const matchDevice = p.connectedDevices.some(d => d.deviceId.toLowerCase().includes(q) || d.devicePlatform.toLowerCase().includes(q));
      if (!matchName && !matchDesc && !matchTag && !matchFamily && !matchVariation && !matchDevice) return false;
    }
    return true;
  });

  // Calculate high-level summary counters
  const totalPackets = protocols.reduce((sum, p) => sum + p.stats.totalPacketsObserved, 0);
  const totalBytesMB = (protocols.reduce((sum, p) => sum + p.stats.totalBytesObserved, 0) / (1024 * 1024)).toFixed(2);
  const activeCount = protocols.filter(p => p.status === 'active').length;
  const blockedCount = protocols.filter(p => p.status === 'blocked').length;
  const activeWithEntropy = protocols.filter(p => p.stats.entropyScoreAvg > 0);
  const avgEntropy = activeWithEntropy.length > 0 
    ? (activeWithEntropy.reduce((sum, p) => sum + p.stats.entropyScoreAvg, 0) / activeWithEntropy.length).toFixed(2)
    : '0.00';

  return (
    <div className="space-y-6 text-white">
      {/* Top Banner & Global Governance Header */}
      <div className="glass-panel rounded-3xl p-6 md:p-8 border border-white/15 backdrop-blur-2xl shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-red-600/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 border-b border-white/10 pb-6 relative z-10">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 rounded-2xl glass-pill bg-gradient-to-br from-[#ff4d4d]/25 to-purple-600/15 border border-white/20 text-[#ff4d4d] flex items-center justify-center shadow-xl shrink-0">
              <ShieldAlert size={30} className={governance.signatureLearningEngineActive ? 'animate-pulse' : ''} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-white font-black text-xl uppercase tracking-wider">
                  {lang === 'ru' ? 'АНАЛИЗ СЕТЕВЫХ СИГНАТУР, VPN/PROXY/DNS КАТАЛОГ И УПРАВЛЕНИЕ' : 'PROTOCOL SIGNATURE DPI CATALOG & CONNECTION GOVERNANCE'}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-purple-500/20 text-purple-300 border border-purple-500/30">
                  {lang === 'ru' ? 'НАКОПИТЕЛЬНЫЙ DPI ИНЖЕКТОР' : 'CUMULATIVE DPI ENGINE'}
                </span>
              </div>
              <p className="text-xs text-white/70 mt-1 max-w-3xl">
                {lang === 'ru'
                  ? 'Глубокий анализ сигнатур WireGuard, VLESS REALITY, Hysteria 2, DoH/DoQ и SOCKS5. Привязка персонального Device ID, блокировка нежелательных протоколов и сброс активных соединений (Kill-Switch).'
                  : 'Deep packet inspection catalog for VPNs, Obfuscated Proxies, and Encrypted DNS with client Device ID attribution, connection teardown, and heuristic signature learning.'}
              </p>
            </div>
          </div>

          {/* Quick Global Action Toolbar */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={handleResetTraffic}
              className="px-3.5 py-2.5 rounded-xl bg-amber-500/10 hover:bg-amber-500/25 text-amber-300 font-bold text-xs border border-amber-500/30 transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
              title={lang === 'ru' ? 'Сбросить все данные трафика, пакеты и логи телеметрии' : 'Reset traffic statistics and packet counters'}
            >
              <RefreshCw size={14} className="text-amber-400" />
              <span>{lang === 'ru' ? 'Сброс Трафика' : 'Reset Traffic'}</span>
            </button>

            <button
              type="button"
              onClick={handleExportDatabase}
              className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/15 text-gray-200 hover:text-white font-bold text-xs border border-white/10 transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
              title={lang === 'ru' ? 'Экспорт базы сигнатур (JSON)' : 'Export Signatures JSON'}
            >
              <Download size={14} className="text-[#ff4d4d]" />
              <span>{lang === 'ru' ? 'Экспорт' : 'Export'}</span>
            </button>

            <label className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/15 text-gray-200 hover:text-white font-bold text-xs border border-white/10 transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer">
              <Upload size={14} className="text-purple-400" />
              <span>{lang === 'ru' ? 'Импорт' : 'Import'}</span>
              <input type="file" accept=".json" onChange={handleImportDatabase} className="hidden" />
            </label>

            <button
              type="button"
              onClick={handleFactoryReset}
              className="px-3.5 py-2.5 rounded-xl bg-red-500/10 hover:bg-red-500/25 text-red-300 font-bold text-xs border border-red-500/30 transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
              title={lang === 'ru' ? 'Сброс до заводских настроек' : 'Reset to factory defaults'}
            >
              <RotateCcw size={14} className="text-red-400" />
              <span>{lang === 'ru' ? 'Сброс Базы' : 'Factory Reset'}</span>
            </button>
          </div>
        </div>

        {/* Global Telemetry & Metric Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 mt-6">
          <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xl">
            <span className="text-[10px] text-white/60 uppercase font-bold tracking-wider block">
              {lang === 'ru' ? 'Активные Протоколы' : 'Active Protocols'}
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-black font-mono text-emerald-400">{activeCount}</span>
              <span className="text-xs text-white/40">/{protocols.length}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xl">
            <span className="text-[10px] text-white/60 uppercase font-bold tracking-wider block">
              {lang === 'ru' ? 'Активные Потоки' : 'Active Streams'}
            </span>
            <div className="flex items-baseline gap-1.5 mt-1">
              <span className="text-xl font-black font-mono text-cyan-400">{governance.totalActiveStreams}</span>
              <span className="text-[10px] text-cyan-300 font-sans font-bold bg-cyan-500/20 px-1.5 py-0.5 rounded border border-cyan-500/30">
                LIVE
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xl">
            <span className="text-[10px] text-white/60 uppercase font-bold tracking-wider block">
              {lang === 'ru' ? 'Пакетный Трафик' : 'Observed Traffic'}
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-black font-mono text-purple-300">{totalBytesMB}</span>
              <span className="text-xs text-white/50">{lang === 'ru' ? 'МБ' : 'MB'}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xl">
            <span className="text-[10px] text-white/60 uppercase font-bold tracking-wider block">
              {lang === 'ru' ? 'Ср. Энтропия Шеннона' : 'Avg Entropy'}
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-black font-mono text-amber-400">{avgEntropy}</span>
              <span className="text-xs text-white/50">/ 8.00</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xl">
            <span className="text-[10px] text-white/60 uppercase font-bold tracking-wider block">
              {lang === 'ru' ? 'Устройств в Сети' : 'Mapped Devices'}
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-black font-mono text-blue-400">{governance.totalDevicesObserved}</span>
              <span className="text-xs text-white/50">
                {lang === 'ru' 
                  ? (governance.totalDevicesObserved === 1 ? 'девайс' : (governance.totalDevicesObserved >= 2 && governance.totalDevicesObserved <= 4 ? 'девайса' : 'девайсов'))
                  : 'devs'}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-3.5 backdrop-blur-xl">
            <span className="text-[10px] text-white/60 uppercase font-bold tracking-wider block">
              {lang === 'ru' ? 'Заблокировано' : 'Blocked Signatures'}
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-black font-mono text-red-400">{blockedCount}</span>
              <span className="text-xs text-white/50">{lang === 'ru' ? 'запрещено' : 'blocked'}</span>
            </div>
          </div>
        </div>

        {/* Category Master Switches Bar */}
        <div className="mt-6 pt-5 border-t border-white/10 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-bold text-white/80 mr-2">
              {lang === 'ru' ? 'Управление категориями:' : 'Category Kill-Switches:'}
            </span>

            {/* VPN master switch */}
            <button
              type="button"
              onClick={() => protocolSignatureEngine.bulkToggleCategory('vpn', !governance.allVpnsEnabled)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all border cursor-pointer active:scale-95 ${
                governance.allVpnsEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                  : 'bg-red-500/20 text-red-300 border-red-500/40 hover:bg-red-500/30'
              }`}
            >
              <Power size={13} />
              <span>VPN: {governance.allVpnsEnabled ? (lang === 'ru' ? 'ВКЛ' : 'ON') : (lang === 'ru' ? 'ОТКЛ' : 'OFF')}</span>
            </button>

            {/* Proxy master switch */}
            <button
              type="button"
              onClick={() => protocolSignatureEngine.bulkToggleCategory('proxy', !governance.allProxiesEnabled)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all border cursor-pointer active:scale-95 ${
                governance.allProxiesEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                  : 'bg-red-500/20 text-red-300 border-red-500/40 hover:bg-red-500/30'
              }`}
            >
              <Power size={13} />
              <span>PROXY: {governance.allProxiesEnabled ? (lang === 'ru' ? 'ВКЛ' : 'ON') : (lang === 'ru' ? 'ОТКЛ' : 'OFF')}</span>
            </button>

            {/* DNS master switch */}
            <button
              type="button"
              onClick={() => protocolSignatureEngine.bulkToggleCategory('dns', !governance.allDnsEnabled)}
              className={`px-3 py-1.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all border cursor-pointer active:scale-95 ${
                governance.allDnsEnabled
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                  : 'bg-red-500/20 text-red-300 border-red-500/40 hover:bg-red-500/30'
              }`}
            >
              <Power size={13} />
              <span>DNS: {governance.allDnsEnabled ? (lang === 'ru' ? 'ВКЛ' : 'ON') : (lang === 'ru' ? 'ОТКЛ' : 'OFF')}</span>
            </button>
          </div>

          {/* Master Emergency Drop All */}
          <button
            type="button"
            onClick={() => protocolSignatureEngine.toggleGlobalKillSwitch(!governance.globalKillSwitchActive)}
            className={`px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all border cursor-pointer active:scale-95 shadow-lg ${
              governance.globalKillSwitchActive
                ? 'bg-gradient-to-r from-red-600 to-rose-700 text-white border-red-400 shadow-red-600/40 animate-pulse'
                : 'bg-white/10 hover:bg-red-600/30 text-gray-200 hover:text-white border-white/15'
            }`}
          >
            <AlertOctagon size={16} className={governance.globalKillSwitchActive ? 'text-white' : 'text-red-400'} />
            <span>
              {governance.globalKillSwitchActive
                ? (lang === 'ru' ? 'ГЛОБАЛЬНЫЙ KILL-SWITCH АКТИВЕН (СБРОС)' : 'GLOBAL KILL-SWITCH ACTIVE')
                : (lang === 'ru' ? 'Глобальный Сброс Всех Соединений' : 'Emergency Kill-Switch (All)')}
            </span>
          </button>
        </div>
      </div>

      {/* Current Device Identification Card */}
      <div className="glass-panel rounded-2xl p-4 sm:p-5 border border-purple-500/30 backdrop-blur-xl bg-gradient-to-r from-purple-950/30 via-[#190f2b]/60 to-transparent flex flex-col lg:flex-row lg:items-center justify-between gap-4 w-full min-w-0 overflow-hidden shadow-lg">
        <div className="flex items-start sm:items-center gap-3.5 min-w-0 flex-1 w-full">
          <div className="p-3 rounded-xl bg-purple-500/20 text-purple-300 border border-purple-500/40 shrink-0 mt-0.5 sm:mt-0">
            <Laptop size={22} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-white uppercase tracking-wider">
                {lang === 'ru' ? 'Ваш Персональный Device ID (Текущий клиент):' : 'Your Personal Device ID (Active Client):'}
              </span>
              <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 shrink-0">
                {lang === 'ru' ? 'АВТО-ПРИВЯЗКА' : 'BOUND'}
              </span>
            </div>
            <div className="flex items-center gap-2 mt-1.5 max-w-full">
              <code className="text-[11px] sm:text-xs md:text-sm font-mono font-bold text-purple-300 bg-black/50 px-2.5 py-1.5 rounded-lg border border-purple-500/25 select-all break-all max-w-full inline-block">
                {currentDeviceId}
              </code>
              <button
                type="button"
                onClick={() => handleCopy(currentDeviceId, 'devid')}
                className="p-2 rounded-lg bg-white/5 hover:bg-white/15 text-gray-300 hover:text-white transition-all cursor-pointer shrink-0"
                title={lang === 'ru' ? 'Скопировать Device ID' : 'Copy Device ID'}
              >
                {copiedKey === 'devid' ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              </button>
            </div>
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-white/60 mt-1.5 font-mono">
              <span>OS: {currentDiag.platform}</span>
              <span>•</span>
              <span>GPU: {currentDiag.gpuRenderer?.slice(0, 24) || 'WebGL Standard'}</span>
              <span>•</span>
              <span>Cores: {currentDiag.cpuCores || 'Multi-Core'}</span>
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap shrink-0 pt-3 lg:pt-0 border-t lg:border-t-0 border-white/10 w-full lg:w-auto">
          <span className="text-xs text-white/60">
            {lang === 'ru' ? 'Привязан к протоколам:' : 'Active on:'}
          </span>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white/10 text-white border border-white/10 shadow-sm">
              WireGuard
            </span>
            <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white/10 text-white border border-white/10 shadow-sm">
              VLESS
            </span>
            <span className="px-2.5 py-1 rounded-lg text-[10px] font-bold bg-white/10 text-white border border-white/10 shadow-sm">
              DoH
            </span>
          </div>
        </div>
      </div>

      {/* Filter and Search Controls */}
      <div className="flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3 p-3 glass-panel rounded-2xl border border-white/15 backdrop-blur-xl shadow-lg">
        {/* Category selection */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar py-0.5 shrink-0 max-w-full">
          {[
            { id: 'all', label: lang === 'ru' ? 'Все Протоколы' : 'All Protocols' },
            { id: 'vpn', label: lang === 'ru' ? 'VPN (WireGuard / OVPN)' : 'VPN (WireGuard / OVPN)' },
            { id: 'proxy', label: lang === 'ru' ? 'Прокси (VLESS / QUIC)' : 'Proxy (VLESS / QUIC)' },
            { id: 'dns', label: lang === 'ru' ? 'DNS (DoH / DoQ)' : 'DNS (DoH / DoQ)' }
          ].map(tab => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSelectedCategory(tab.id as any)}
              className={`px-3 py-2 rounded-xl text-xs font-bold whitespace-nowrap transition-all cursor-pointer shrink-0 ${
                selectedCategory === tab.id
                  ? 'bg-gradient-to-r from-[#ff4d4d] to-purple-600 text-white shadow-md border border-white/20'
                  : 'glass-pill text-white/70 hover:text-white hover:bg-white/10'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Search bar & Status filter */}
        <div className="flex items-center gap-2 w-full lg:w-auto min-w-0">
          <div className="relative flex-1 lg:w-60 xl:w-72 min-w-0">
            <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-white/40" />
            <input
              type="text"
              value={searchQuery}
              onChange={e => setSearchQuery(e.target.value)}
              placeholder={lang === 'ru' ? 'Поиск по шифру, порту, MTU...' : 'Search cipher, port, signature...'}
              className="w-full pl-9 pr-7 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white placeholder:text-white/40 focus:outline-none focus:border-[#ff4d4d]"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-white/40 hover:text-white cursor-pointer"
              >
                ✕
              </button>
            )}
          </div>

          <select
            value={selectedStatus}
            onChange={e => setSelectedStatus(e.target.value as any)}
            aria-label={lang === 'ru' ? 'Фильтр по статусу протокола' : 'Filter by protocol status'}
            className="px-3 py-2 rounded-xl bg-black/40 border border-white/15 text-xs text-white focus:outline-none focus:border-[#ff4d4d] cursor-pointer shrink-0 font-medium"
          >
            <option value="all" className="bg-[#120b1c]">{lang === 'ru' ? 'Все статусы' : 'All statuses'}</option>
            <option value="active" className="bg-[#120b1c]">{lang === 'ru' ? 'Только Активные' : 'Active Only'}</option>
            <option value="disabled" className="bg-[#120b1c]">{lang === 'ru' ? 'Отрубленные (Disabled)' : 'Disabled'}</option>
            <option value="blocked" className="bg-[#120b1c]">{lang === 'ru' ? 'Заблокированные' : 'Blocked'}</option>
          </select>
        </div>
      </div>

      {/* Protocols Catalog List / Interactive Cards */}
      <div className="space-y-4">
        {filteredProtocols.map(proto => {
          const isExpanded = expandedProtoId === proto.id;
          const isScanning = activeScanningProtoId === proto.id;
          const scanRes = scanResults[proto.id];

          return (
            <div
              key={proto.id}
              className={`glass-panel rounded-3xl border transition-all duration-300 overflow-hidden ${
                proto.status === 'blocked'
                  ? 'border-red-500/40 bg-red-950/10'
                  : proto.status === 'disabled'
                  ? 'border-white/10 opacity-70 bg-black/30'
                  : 'border-white/15 hover:border-white/30 bg-gradient-to-b from-[#180f24]/80 to-[#0e0817]/90 shadow-xl'
              }`}
            >
              {/* Main Card Header Bar */}
              <div className="p-5 md:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-4 cursor-pointer flex-1" onClick={() => setExpandedProtoId(isExpanded ? null : proto.id)}>
                  <div className={`p-3.5 rounded-2xl border shrink-0 ${
                    proto.status === 'blocked'
                      ? 'bg-red-500/20 text-red-400 border-red-500/30'
                      : proto.status === 'disabled'
                      ? 'bg-white/5 text-gray-400 border-white/10'
                      : proto.category === 'vpn'
                      ? 'bg-blue-500/20 text-blue-400 border-blue-500/30'
                      : proto.category === 'proxy'
                      ? 'bg-purple-500/20 text-purple-300 border-purple-500/30'
                      : 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                  }`}>
                    {proto.category === 'vpn' ? <Shield size={24} /> : proto.category === 'proxy' ? <Zap size={24} /> : <Radio size={24} />}
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h4 className="text-white font-black text-base md:text-lg">
                        {proto.name}
                      </h4>
                      <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border ${
                        proto.status === 'active'
                          ? 'bg-emerald-500/20 text-emerald-400 border-emerald-500/30'
                          : proto.status === 'disabled'
                          ? 'bg-amber-500/20 text-amber-300 border-amber-500/30'
                          : 'bg-red-500/20 text-red-400 border-red-500/30'
                      }`}>
                        {proto.status.toUpperCase()}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-white/10 text-white/80">
                        {proto.tag}
                      </span>
                      <span className="px-2 py-0.5 rounded-md text-[10px] font-bold bg-purple-500/20 text-purple-300 border border-purple-500/30">
                        DPI Bypass: {proto.antiDpiRating}
                      </span>
                    </div>
                    <p className="text-xs text-white/70 max-w-2xl">
                      {proto.description}
                    </p>
                  </div>
                </div>

                {/* Protocol Action Buttons (Отрубить, Блокировать, Сбросить соединения, Скан) */}
                <div className="flex flex-wrap items-center gap-2 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-white/10">
                  {/* Toggle Kill Switch (Отрубить / Включить) */}
                  <button
                    type="button"
                    onClick={() => handleToggleKillSwitch(proto.id)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 border ${
                      proto.status === 'active'
                        ? 'bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border-amber-500/40'
                        : 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/40'
                    }`}
                    title={proto.status === 'active' ? (lang === 'ru' ? 'Отрубить протокол' : 'Disable protocol') : (lang === 'ru' ? 'Включить протокол' : 'Enable protocol')}
                  >
                    <Power size={14} />
                    <span>{proto.status === 'active' ? (lang === 'ru' ? 'Отрубить' : 'Disable') : (lang === 'ru' ? 'Включить' : 'Enable')}</span>
                  </button>

                  {/* Block / Unblock Signature */}
                  <button
                    type="button"
                    onClick={() => handleSetStatus(proto.id, proto.status === 'blocked' ? 'active' : 'blocked')}
                    className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-all cursor-pointer active:scale-95 border ${
                      proto.status === 'blocked'
                        ? 'bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 border-emerald-500/40'
                        : 'bg-red-500/20 hover:bg-red-500/30 text-red-300 border-red-500/40'
                    }`}
                    title={proto.status === 'blocked' ? (lang === 'ru' ? 'Разблокировать сигнатуру' : 'Unblock signature') : (lang === 'ru' ? 'Заблокировать сигнатуру' : 'Block signature')}
                  >
                    <ShieldAlert size={14} />
                    <span>{proto.status === 'blocked' ? (lang === 'ru' ? 'Разблокировать' : 'Unblock') : (lang === 'ru' ? 'Блокировать' : 'Block')}</span>
                  </button>

                  {/* Reset / Drop Connections (Сбросить соединения) */}
                  <button
                    type="button"
                    onClick={() => handleResetConnections(proto.id)}
                    className="px-3 py-2 rounded-xl bg-white/10 hover:bg-white/20 text-gray-200 hover:text-white font-bold text-xs border border-white/15 transition-all flex items-center gap-1.5 active:scale-95 cursor-pointer"
                    title={lang === 'ru' ? 'Сбросить все активные соединения для этого протокола' : 'Drop active streams for this protocol'}
                  >
                    <RefreshCw size={14} className="text-cyan-400" />
                    <span>{lang === 'ru' ? 'Сброс Сессий' : 'Drop Streams'}</span>
                  </button>

                  {/* Deep Packet Scan */}
                  <button
                    type="button"
                    onClick={() => handleDeepScan(proto.id)}
                    disabled={isScanning}
                    className="p-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 transition-all active:scale-95 cursor-pointer disabled:opacity-50"
                    title={lang === 'ru' ? 'Глубокий анализ сигнатуры и энтропии пакетов' : 'Deep DPI & Entropy Scan'}
                  >
                    <Sparkles size={16} className={isScanning ? 'animate-spin' : ''} />
                  </button>

                  {/* Expand Toggle */}
                  <button
                    type="button"
                    onClick={() => setExpandedProtoId(isExpanded ? null : proto.id)}
                    className="p-2 rounded-xl bg-white/5 hover:bg-white/15 text-white/60 hover:text-white transition-all cursor-pointer"
                  >
                    {isExpanded ? <ChevronUp size={18} /> : <ChevronDown size={18} />}
                  </button>
                </div>
              </div>

              {/* Protocol Quick Telemetry Strip */}
              <div className="px-6 py-2.5 bg-black/40 border-t border-white/10 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
                <div className="flex flex-wrap items-center gap-4 text-white/70">
                  <span>
                    {lang === 'ru' ? 'Потоков:' : 'Active Streams:'} <strong className="text-emerald-400">{proto.stats.activeStreamsCount}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    {lang === 'ru' ? 'Пакеты:' : 'Packets:'} <strong className="text-white">{proto.stats.totalPacketsObserved.toLocaleString()}</strong>
                  </span>
                  <span>•</span>
                  <span>
                    {lang === 'ru' ? 'Объем:' : 'Transferred:'} <strong className="text-purple-300">{(proto.stats.totalBytesObserved / (1024 * 1024)).toFixed(1)} MB</strong>
                  </span>
                  <span>•</span>
                  <span>
                    {lang === 'ru' ? 'RTT:' : 'Latency:'} <strong className="text-cyan-400">{proto.stats.averageLatencyMs} ms</strong>
                  </span>
                  <span>•</span>
                  <span>
                    {lang === 'ru' ? 'Энтропия:' : 'Entropy:'} <strong className="text-amber-400">{proto.stats.entropyScoreAvg.toFixed(2)}</strong>
                  </span>
                </div>

                <div className="flex items-center gap-2 flex-wrap">
                  <span className="text-[11px] text-white/50">
                    {lang === 'ru'
                      ? formatRuPlural(proto.variations.length, 'разновидность', 'разновидности', 'разновидностей')
                      : `${proto.variations.length} ${proto.variations.length === 1 ? 'variation' : 'variations'}`}
                  </span>
                  <span>•</span>
                  <span className="text-[11px] text-white/50">
                    {lang === 'ru'
                      ? formatRuPlural(proto.connectedDevices.length, 'девайс', 'девайса', 'девайсов')
                      : `${proto.connectedDevices.length} ${proto.connectedDevices.length === 1 ? 'device' : 'devices'}`}
                  </span>
                </div>
              </div>

              {/* Expanded Detailed Inspection Section */}
              <AnimatePresence>
                {isExpanded && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="p-6 border-t border-white/10 space-y-6 bg-black/20"
                  >
                    {/* Scan Results Banner if active */}
                    {scanRes && (
                      <div className="p-4 rounded-2xl bg-purple-950/40 border border-purple-500/50 flex flex-col md:flex-row md:items-center justify-between gap-3 text-xs">
                        <div className="space-y-1">
                          <div className="flex items-center gap-2">
                            <Sparkles size={16} className="text-purple-400" />
                            <span className="font-bold text-white uppercase tracking-wider">
                              {lang === 'ru' ? 'Результат глубокого DPI-анализа сигнатуры' : 'Deep DPI Signature Inspection Result'}
                            </span>
                          </div>
                          <p className="text-purple-200">
                            {lang === 'ru' ? 'Шенноновская энтропия:' : 'Shannon Entropy:'} <strong>{scanRes.entropy} / 8.000</strong> • {lang === 'ru' ? 'Задержка зондирования:' : 'Probe Latency:'} <strong>{scanRes.latencyMs}ms</strong> • {lang === 'ru' ? 'Статус обхода блокировок:' : 'Anti-DPI:'} <strong>{scanRes.dpiStatus}</strong>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setScanResults(prev => { const copy = { ...prev }; delete copy[proto.id]; return copy; })}
                          className="text-xs text-purple-300 hover:text-white underline cursor-pointer"
                        >
                          {lang === 'ru' ? 'Закрыть' : 'Dismiss'}
                        </button>
                      </div>
                    )}

                    {/* Sub-Section 1: Protocol Variations & Flavors (Разновидности) */}
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h5 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                          <Layers size={14} className="text-purple-400" />
                          <span>{lang === 'ru' ? 'Разновидности и профили обфускации протокола' : 'Protocol Variations & Obfuscation Flavors'}</span>
                        </h5>
                        <button
                          type="button"
                          onClick={() => setShowAddVariationModal(proto.id)}
                          className="text-xs text-[#ff4d4d] hover:text-white font-bold flex items-center gap-1 cursor-pointer transition-colors"
                        >
                          + {lang === 'ru' ? 'Пополнить разновидность' : 'Add Custom Variation'}
                        </button>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                        {proto.variations.map(v => (
                          <div key={v.id} className="p-4 rounded-2xl bg-white/5 border border-white/10 space-y-2.5">
                            <div className="flex items-start justify-between gap-2">
                              <div>
                                <span className="text-sm font-bold text-white block">{v.name}</span>
                                <span className="text-[11px] text-purple-300 font-mono">{v.transport} • Ports: {v.defaultPorts.join(', ')}</span>
                              </div>
                              <span className="px-2 py-0.5 rounded-full text-[9px] font-mono font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30">
                                {v.confidenceScorePct}% {lang === 'ru' ? 'совпадение' : 'match'}
                              </span>
                            </div>

                            <div className="space-y-1.5 text-xs">
                              <div className="flex items-center justify-between text-white/70">
                                <span>{lang === 'ru' ? 'Слой обфускации:' : 'Obfuscation:'}</span>
                                <span className="font-mono text-white text-right">{v.obfuscation}</span>
                              </div>
                              <div className="flex items-center justify-between text-white/70">
                                <span>{lang === 'ru' ? 'Шифр / Ключ:' : 'Cipher:'}</span>
                                <span className="font-mono text-cyan-300">{v.encryptionCipher}</span>
                              </div>
                              <div className="flex items-center justify-between text-white/70">
                                <span>{lang === 'ru' ? 'Энтропия / MTU:' : 'Entropy / MTU:'}</span>
                                <span className="font-mono text-amber-300">{v.signature.entropyMin} - {v.signature.entropyMax} / {v.signature.typicalMtu}</span>
                              </div>
                              <div className="p-2 rounded-xl bg-black/40 border border-white/5 text-[11px] text-white/80">
                                <span className="text-white/40 block font-sans font-bold">{lang === 'ru' ? 'Механизм обхода DPI:' : 'DPI Evasion:'}</span>
                                {v.signature.dpiEvasionTechnique}
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* Sub-Section 2: Connected Device IDs Attribution (Личные ID Девайсов) */}
                    <div className="space-y-3 pt-2">
                      <h5 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                        <Laptop size={14} className="text-cyan-400" />
                        <span>{lang === 'ru' ? 'Персональные Device ID клиентов, использующих этот протокол' : 'Client Device IDs Connected via this Protocol'}</span>
                      </h5>

                      {proto.connectedDevices.length === 0 ? (
                        <div className="p-4 rounded-2xl bg-white/5 border border-white/10 text-xs text-white/50 text-center">
                          {lang === 'ru' ? 'Нет активных сессий устройств на этом протоколе' : 'No active device streams on this protocol'}
                        </div>
                      ) : (
                        <div className="space-y-2">
                          {proto.connectedDevices.map(dev => {
                            const isCurrent = dev.deviceId === currentDeviceId;
                            return (
                              <div
                                key={dev.deviceId}
                                className={`p-3.5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs ${
                                  dev.status === 'blocked'
                                    ? 'bg-red-950/20 border-red-500/30 text-red-200'
                                    : isCurrent
                                    ? 'bg-purple-950/30 border-purple-500/40 text-white'
                                    : 'bg-white/5 border-white/10 text-white/90'
                                }`}
                              >
                                <div className="space-y-1">
                                  <div className="flex items-center gap-2">
                                    <code className="font-mono font-bold text-white bg-black/40 px-2 py-0.5 rounded border border-white/10 select-all">
                                      {dev.deviceId}
                                    </code>
                                    {isCurrent && (
                                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase bg-purple-500/30 text-purple-300 border border-purple-500/40">
                                        {lang === 'ru' ? 'ЭТОТ ДЕВАЙС' : 'CURRENT DEVICE'}
                                      </span>
                                    )}
                                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-bold uppercase ${
                                      dev.status === 'connected' ? 'bg-emerald-500/20 text-emerald-400' : dev.status === 'blocked' ? 'bg-red-500/20 text-red-400' : 'bg-amber-500/20 text-amber-300'
                                    }`}>
                                      {dev.status}
                                    </span>
                                  </div>
                                  <div className="flex flex-wrap items-center gap-3 text-[11px] text-white/60 font-mono">
                                    <span>OS: {dev.devicePlatform}</span>
                                    <span>•</span>
                                    <span>Subnet: {dev.ipSubnet}</span>
                                    <span>•</span>
                                    <span>RTT: {dev.avgLatencyMs}ms</span>
                                    <span>•</span>
                                    <span>Packets: {dev.totalPackets.toLocaleString()}</span>
                                    <span>•</span>
                                    <span>Trust: {dev.trustScore}/100</span>
                                  </div>
                                </div>

                                {/* Per-device Governance Action Controls */}
                                <div className="flex items-center gap-2 shrink-0">
                                  <button
                                    type="button"
                                    onClick={() => handleResetDeviceConnection(proto.id, dev.deviceId)}
                                    className="px-2.5 py-1.5 rounded-xl bg-white/10 hover:bg-white/20 text-gray-200 hover:text-white font-bold text-xs border border-white/10 transition-all active:scale-95 cursor-pointer"
                                    title={lang === 'ru' ? 'Сбросить соединение девайса' : 'Drop device connection'}
                                  >
                                    <RotateCcw size={12} className="inline mr-1 text-cyan-400" />
                                    <span>{lang === 'ru' ? 'Сброс' : 'Reset'}</span>
                                  </button>

                                  <button
                                    type="button"
                                    onClick={() => handleToggleDeviceBlock(proto.id, dev.deviceId)}
                                    className={`px-2.5 py-1.5 rounded-xl font-bold text-xs transition-all active:scale-95 cursor-pointer border ${
                                      dev.status === 'blocked'
                                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                                        : 'bg-red-500/20 text-red-300 border-red-500/40 hover:bg-red-500/30'
                                    }`}
                                    title={dev.status === 'blocked' ? (lang === 'ru' ? 'Разблокировать девайс' : 'Unblock device') : (lang === 'ru' ? 'Заблокировать девайс' : 'Block device')}
                                  >
                                    <Lock size={12} className="inline mr-1" />
                                    <span>{dev.status === 'blocked' ? (lang === 'ru' ? 'Разблок' : 'Unblock') : (lang === 'ru' ? 'Блок' : 'Block')}</span>
                                  </button>
                                </div>
                              </div>
                            );
                          })}
                        </div>
                      )}
                    </div>

                    {/* Sub-Section 3: Raw Packet Signature Hex Dump & JA3 Fingerprint */}
                    <div className="space-y-2 pt-2">
                      <h5 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                        <Terminal size={14} className="text-amber-400" />
                        <span>{lang === 'ru' ? 'Слепок заголовка пакета и сигнатура L7' : 'Packet Header Fingerprint & Hex Preview'}</span>
                      </h5>
                      <div className="p-3.5 rounded-2xl bg-black/60 border border-white/10 font-mono text-xs text-amber-300/90 overflow-x-auto select-all">
                        {proto.signatureHexPreview}
                      </div>
                    </div>

                    {/* Sub-Section 4: Cumulative Learning Log (Накопительный эффект) */}
                    <div className="space-y-2 pt-2">
                      <h5 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                        <Sparkles size={14} className="text-emerald-400" />
                        <span>{lang === 'ru' ? 'Журнал накопительного обучения сигнатурного алгоритма' : 'Cumulative Signature Learning & Evolution Log'}</span>
                      </h5>
                      <div className="space-y-1.5 max-h-40 overflow-y-auto pr-1 no-scrollbar">
                        {proto.learningLog.map(log => (
                          <div key={log.id} className="p-2.5 rounded-xl bg-white/5 border border-white/5 flex items-start justify-between gap-2 text-xs">
                            <div className="flex items-start gap-2">
                              <span className={`px-1.5 py-0.5 rounded text-[9px] font-bold uppercase shrink-0 ${
                                log.severity === 'learn' ? 'bg-purple-500/20 text-purple-300' : log.severity === 'warning' ? 'bg-amber-500/20 text-amber-300' : log.severity === 'threat' ? 'bg-red-500/20 text-red-300' : 'bg-blue-500/20 text-blue-300'
                              }`}>
                                {log.severity}
                              </span>
                              <div>
                                <span className="font-bold text-white block">{log.event}</span>
                                <span className="text-white/60 text-[11px]">{log.detail}</span>
                              </div>
                            </div>
                            <span className="text-[10px] text-white/40 font-mono shrink-0">
                              {new Date(log.timestamp).toLocaleTimeString()}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          );
        })}
      </div>

      {/* Modal: Add Custom Discovered Variation */}
      <AnimatePresence>
        {showAddVariationModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md"
          >
            <div className="glass-panel rounded-3xl p-6 md:p-8 max-w-lg w-full border border-white/20 shadow-2xl space-y-4 bg-gradient-to-b from-[#1c1228] to-[#0d0914]">
              <div className="flex items-center justify-between border-b border-white/10 pb-4">
                <h4 className="text-lg font-black text-white">
                  {lang === 'ru' ? 'Пополнить разновидность протокола' : 'Add Protocol Variation'}
                </h4>
                <button
                  type="button"
                  onClick={() => setShowAddVariationModal(null)}
                  className="p-1 rounded-lg text-white/60 hover:text-white text-lg"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-white/70 block font-bold mb-1">
                    {lang === 'ru' ? 'Название разновидности:' : 'Variation Name:'}
                  </label>
                  <input
                    type="text"
                    value={varName}
                    onChange={e => setVarName(e.target.value)}
                    placeholder="e.g. VLESS XTLS-Vision Direct"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white focus:outline-none focus:border-[#ff4d4d]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="text-white/70 block font-bold mb-1">Transport:</label>
                    <select
                      value={varTransport}
                      onChange={e => setVarTransport(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white focus:outline-none focus:border-[#ff4d4d]"
                    >
                      <option value="UDP">UDP</option>
                      <option value="TCP">TCP</option>
                      <option value="QUIC">QUIC</option>
                      <option value="WebSocket">WebSocket</option>
                      <option value="gRPC">gRPC</option>
                      <option value="HTTP/2">HTTP/2</option>
                      <option value="HTTP/3">HTTP/3</option>
                      <option value="TLS">TLS</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-white/70 block font-bold mb-1">Default Ports:</label>
                    <input
                      type="text"
                      value={varPorts}
                      onChange={e => setVarPorts(e.target.value)}
                      placeholder="443, 8443"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white focus:outline-none focus:border-[#ff4d4d]"
                    />
                  </div>
                </div>

                <div>
                  <label className="text-white/70 block font-bold mb-1">
                    {lang === 'ru' ? 'Слой обфускации:' : 'Obfuscation Layer:'}
                  </label>
                  <input
                    type="text"
                    value={varObfuscation}
                    onChange={e => setVarObfuscation(e.target.value)}
                    placeholder="e.g. REALITY TLS Camouflage / Junk Padding"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white focus:outline-none focus:border-[#ff4d4d]"
                  />
                </div>

                <div>
                  <label className="text-white/70 block font-bold mb-1">
                    {lang === 'ru' ? 'Шифр / Криптография:' : 'Cipher / Key Agreement:'}
                  </label>
                  <input
                    type="text"
                    value={varCipher}
                    onChange={e => setVarCipher(e.target.value)}
                    placeholder="e.g. TLS 1.3 AES-128-GCM / Kyber-768"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/40 border border-white/15 text-white focus:outline-none focus:border-[#ff4d4d]"
                  />
                </div>

                <div>
                  <label className="text-white/70 block font-bold mb-1">
                    {lang === 'ru' ? 'Механизм обхода DPI:' : 'DPI Evasion Technique:'}
                  </label>
                  <textarea
                    rows={2}
                    value={varDpiEvasion}
                    onChange={e => setVarDpiEvasion(e.target.value)}
                    placeholder="e.g. Mimics official Microsoft/Apple TLS certificates to bypass L7 stateful DPI filters"
                    className="w-full px-3.5 py-2 rounded-xl bg-black/40 border border-white/15 text-white focus:outline-none focus:border-[#ff4d4d]"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowAddVariationModal(null)}
                  className="px-4 py-2 rounded-xl text-xs text-white/70 hover:text-white cursor-pointer"
                >
                  {lang === 'ru' ? 'Отмена' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => handleAddCustomVariation(showAddVariationModal)}
                  className="px-5 py-2 rounded-xl text-xs font-bold bg-gradient-to-r from-[#ff4d4d] to-purple-600 text-white shadow-lg cursor-pointer active:scale-95"
                >
                  {lang === 'ru' ? 'Добавить в каталог' : 'Add to Catalog'}
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
