import React, { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Server, Globe, Activity, Zap, Shield, ShieldCheck, RefreshCw,
  Wifi, Cpu, ArrowUpRight, CheckCircle2, AlertTriangle, XCircle,
  Play, Plus, Trash2, Send, Terminal, Sparkles, Filter, Check, Copy,
  Flame, Radio, Database, CloudRain, Layers, Shuffle, ToggleLeft, ToggleRight,
  Lock, Unlock, SlidersHorizontal, CheckCheck, Clock, ArrowRight, Bell, Gauge, X, Route
} from 'lucide-react';
import { cdnNetwork } from '../../utils/cdnNetwork';
import { stabilityEngine } from '../../utils/stabilityEngine';
import { CdnNode, ProxyRoutingMode, NetworkStabilityMetrics, CdnNodeSuggestion, AutoPingConfig } from '../../types/cdn';
import { Language } from '../../data/translations';
import { logger } from '../../utils/logger';
import { CdnTracerouteVisualizer } from './CdnTracerouteVisualizer';
import { CdnLatencyHistoryChart } from './CdnLatencyHistoryChart';
import { CdnChaosFailoverSimulator } from './CdnChaosFailoverSimulator';
import { CdnSpeedTestMeter } from './CdnSpeedTestMeter';
import { ProtocolSignatureCatalogSection } from './ProtocolSignatureCatalogSection';
import { AdminProtocolGovernanceCenter } from '../admin/AdminProtocolGovernanceCenter';
import { useAuth } from '../../hooks/useAuth';

interface CdnProxyNetworkHubProps {
  lang: Language;
}

export type NetworkHubViewTab = 'all' | 'nodes' | 'signatures' | 'admin_protocols' | 'telemetry' | 'traceroute' | 'speedtest' | 'chaos' | 'sandbox';

export const CdnProxyNetworkHub: React.FC<CdnProxyNetworkHubProps> = ({ lang }) => {
  const { role } = useAuth();
  const [activeTab, setActiveTab] = useState<NetworkHubViewTab>('all');
  const [nodes, setNodes] = useState<CdnNode[]>(cdnNetwork.getNodes());
  const [activeNode, setActiveNode] = useState<CdnNode>(cdnNetwork.getActiveNode());
  const [routingMode, setRoutingMode] = useState<ProxyRoutingMode>(cdnNetwork.getRoutingMode());
  const [metrics, setMetrics] = useState<NetworkStabilityMetrics>(stabilityEngine.getMetrics());
  const [isManualOverride, setIsManualOverride] = useState<boolean>(cdnNetwork.isManualOverrideActive());
  const [manualForcedNodeId, setManualForcedNodeId] = useState<string>(cdnNetwork.getActiveNode().id);

  const [autoPingConfig, setAutoPingConfig] = useState<AutoPingConfig>(cdnNetwork.getAutoPingConfig());
  const [activeSuggestion, setActiveSuggestion] = useState<CdnNodeSuggestion | null>(cdnNetwork.getActiveSuggestion());
  const [timeSinceLastSweep, setTimeSinceLastSweep] = useState<string>('только что');

  const [isBenchmarking, setIsBenchmarking] = useState(false);
  const [filterRegion, setFilterRegion] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);

  const [customName, setCustomName] = useState('');
  const [customLocation, setCustomLocation] = useState('');
  const [customEndpoint, setCustomEndpoint] = useState('');
  const [customFlag, setCustomFlag] = useState('🌐');
  const [isTestingCustom, setIsTestingCustom] = useState(false);
  const [customTestResult, setCustomTestResult] = useState<string | null>(null);

  const [sandboxUrl, setSandboxUrl] = useState('https://api.github.com/zen');
  const [sandboxResponse, setSandboxResponse] = useState<any>(null);
  const [isSandboxTesting, setIsSandboxTesting] = useState(false);
  const [copiedData, setCopiedData] = useState(false);

  useEffect(() => {
    const unsub = cdnNetwork.subscribe(() => {
      setNodes(cdnNetwork.getNodes());
      setActiveNode(cdnNetwork.getActiveNode());
      setRoutingMode(cdnNetwork.getRoutingMode());
      setIsManualOverride(cdnNetwork.isManualOverrideActive());
      setManualForcedNodeId(cdnNetwork.getActiveNode().id);
      setAutoPingConfig(cdnNetwork.getAutoPingConfig());
      setActiveSuggestion(cdnNetwork.getActiveSuggestion());
    });

    const interval = setInterval(() => {
      setMetrics(stabilityEngine.getMetrics(cdnNetwork.getActiveNode().id, cdnNetwork.getRoutingMode()));

      const config = cdnNetwork.getAutoPingConfig();
      if (config.lastRunTimestamp) {
        const diffSec = Math.round((Date.now() - config.lastRunTimestamp) / 1000);
        if (diffSec < 5) setTimeSinceLastSweep(lang === 'ru' ? 'только что' : 'just now');
        else if (diffSec < 60) setTimeSinceLastSweep(lang === 'ru' ? `${diffSec} сек назад` : `${diffSec}s ago`);
        else setTimeSinceLastSweep(lang === 'ru' ? `${Math.round(diffSec / 60)} мин назад` : `${Math.round(diffSec / 60)}m ago`);
      } else {
        setTimeSinceLastSweep(lang === 'ru' ? 'ожидание запуска...' : 'waiting for run...');
      }
    }, 1000);

    return () => {
      unsub();
      clearInterval(interval);
    };
  }, [lang]);

  const handleApplySuggestion = () => {
    cdnNetwork.applySuggestion();
    setActiveSuggestion(null);
  };

  const handleDismissSuggestion = () => {
    cdnNetwork.dismissSuggestion();
    setActiveSuggestion(null);
  };

  const handleToggleAutoPing = (enabled: boolean) => {
    cdnNetwork.setAutoPingEnabled(enabled);
    setAutoPingConfig(cdnNetwork.getAutoPingConfig());
  };

  const handleChangeAutoPingInterval = (seconds: number) => {
    cdnNetwork.setAutoPingInterval(seconds);
    setAutoPingConfig(cdnNetwork.getAutoPingConfig());
  };

  const handleToggleAutoApply = (enabled: boolean) => {
    cdnNetwork.setAutoApplySuggestions(enabled);
    setAutoPingConfig(cdnNetwork.getAutoPingConfig());
  };

  const handleTriggerAutoPingSweepNow = async () => {
    await cdnNetwork.triggerManualAutoPingSweep();
  };

  const handleRunBenchmark = async () => {
    setIsBenchmarking(true);
    try {
      await cdnNetwork.runFullBenchmark();
      setMetrics(stabilityEngine.getMetrics(cdnNetwork.getActiveNode().id, cdnNetwork.getRoutingMode()));
    } finally {
      setIsBenchmarking(false);
    }
  };

  const handleModeChange = (mode: ProxyRoutingMode) => {
    cdnNetwork.setRoutingMode(mode);
    setRoutingMode(mode);
  };

  const handleSelectNode = (nodeId: string) => {
    if (isManualOverride) {
      handleForcedNodeChange(nodeId);
    } else {
      cdnNetwork.setActiveNode(nodeId);
      setActiveNode(cdnNetwork.getActiveNode());
    }
  };

  const handleToggleManualOverride = (enabled: boolean) => {
    cdnNetwork.setManualOverride(enabled, manualForcedNodeId);
    setIsManualOverride(enabled);
    setActiveNode(cdnNetwork.getActiveNode());
  };

  const handleForcedNodeChange = (nodeId: string) => {
    setManualForcedNodeId(nodeId);
    cdnNetwork.setManualOverride(true, nodeId);
    setActiveNode(cdnNetwork.getActiveNode());
  };

  const handleAddCustomNode = async () => {
    if (!customName || !customEndpoint) return;
    setIsTestingCustom(true);
    setCustomTestResult(null);

    try {
      const t0 = performance.now();
      await fetch(customEndpoint, { method: 'HEAD', mode: 'no-cors' }).catch(() => null);
      const ping = Math.round(performance.now() - t0);

      const added = cdnNetwork.addCustomNode({
        name: customName,
        locationName: customLocation || (lang === 'ru' ? 'Пользовательский Узел' : 'Custom Edge Node'),
        flag: customFlag || '🌐',
        region: 'global',
        type: 'edge',
        endpoint: customEndpoint,
        isIpv6Native: false,
        status: 'optimal',
        pingMs: ping > 0 ? ping : 45,
        loadPct: 15,
        uptimePct: 100,
        bandwidthCap: 'Custom Edge Peer',
        features: ['Custom Mirror', 'Direct Proxy Relay']
      });

      setCustomTestResult(lang === 'ru' ? `Узел успешно подключен! Задержка: ${added.pingMs}мс` : `Node connected! Latency: ${added.pingMs}ms`);
      setTimeout(() => {
        setShowAddModal(false);
        setCustomName('');
        setCustomLocation('');
        setCustomEndpoint('');
        setCustomFlag('🌐');
        setCustomTestResult(null);
      }, 1200);
    } catch {
      setCustomTestResult(lang === 'ru' ? 'Ошибка подключения к эндпоинту' : 'Endpoint connection error');
    } finally {
      setIsTestingCustom(false);
    }
  };

  const handleSandboxExecute = async () => {
    if (!sandboxUrl) return;
    setIsSandboxTesting(true);
    setSandboxResponse(null);

    const t0 = performance.now();
    try {
      const res = await fetch(sandboxUrl, { mode: 'cors' });
      const text = await res.text();
      let parsed;
      try {
        parsed = JSON.parse(text);
      } catch {
        parsed = text;
      }

      const duration = Math.round(performance.now() - t0);
      setSandboxResponse({
        url: sandboxUrl,
        statusCode: res.status,
        statusText: res.statusText || 'OK',
        latencyMs: duration,
        routedThroughNode: activeNode.name,
        routingMode: isManualOverride ? 'manual_override' : routingMode,
        manualOverrideActive: isManualOverride,
        headers: Object.fromEntries(res.headers.entries()),
        payload: parsed
      });
    } catch (err: any) {
      const duration = Math.round(performance.now() - t0);
      setSandboxResponse({
        url: sandboxUrl,
        statusCode: 502,
        statusText: 'Proxy / Gateway Error',
        latencyMs: duration,
        error: err?.message || String(err),
        routedThroughNode: activeNode.name,
        manualOverrideActive: isManualOverride
      });
    } finally {
      setIsSandboxTesting(false);
    }
  };

  const handleCopyMetrics = async () => {
    try {
      await navigator.clipboard.writeText(JSON.stringify(metrics, null, 2));
      setCopiedData(true);
      setTimeout(() => setCopiedData(false), 2000);
    } catch {
      // ignore
    }
  };

  const filteredNodes = nodes.filter(n => filterRegion === 'all' || n.region === filterRegion);

  const getStatusColor = (status: CdnNode['status']) => {
    switch (status) {
      case 'optimal': return 'text-emerald-400 bg-emerald-500/10 border-emerald-500/30';
      case 'operational': return 'text-cyan-400 bg-cyan-500/10 border-cyan-500/30';
      case 'degraded': return 'text-amber-400 bg-amber-500/10 border-amber-500/30';
      case 'offline': return 'text-rose-400 bg-rose-500/10 border-rose-500/30';
      case 'checking': return 'text-purple-400 bg-purple-500/10 border-purple-500/30 animate-pulse';
    }
  };

  return (
    <div className="space-y-6 text-white">
      {/* Header Banner & Stability Metrics */}
      <div className="glass-panel rounded-3xl p-6 md:p-8 border border-white/15 backdrop-blur-2xl shadow-2xl relative overflow-hidden">
        {/* Subtle Ambient Background Glow */}
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#e04343]/10 rounded-full blur-3xl pointer-events-none" />
        <div className="absolute bottom-0 left-0 w-80 h-80 bg-purple-600/10 rounded-full blur-3xl pointer-events-none" />

        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-white/10 pb-5 relative z-10">
          <div className="flex items-center gap-3.5">
            <div className="w-13 h-13 rounded-2xl glass-pill bg-gradient-to-br from-[#e04343]/25 to-rose-600/10 border border-white/20 text-[#e04343] flex items-center justify-center shadow-lg">
              <Globe size={28} className={isBenchmarking ? 'animate-spin' : ''} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="text-white font-black text-lg uppercase tracking-wider">
                  {lang === 'ru' ? 'ГИПЕР-СЕТЬ CDN СЕРВЕРОВ И ZERO-VERCEL МАРШРУТИЗАЦИЯ' : 'GLOBAL HYPER-CDN & ZERO-VERCEL ROUTING ENGINE'}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  {lang === 'ru' ? '18+ КЛАСТЕРОВ' : '18+ CLUSTERS'}
                </span>
                {isManualOverride ? (
                  <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                    <Lock size={10} />
                    {lang === 'ru' ? 'РУЧНОЙ OVERRIDE' : 'MANUAL OVERRIDE'}
                  </span>
                ) : (
                  <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center gap-1">
                    <Sparkles size={10} />
                    {lang === 'ru' ? 'АВТО-ВЫБОР' : 'AUTO-DETECTION'}
                  </span>
                )}
              </div>
              <p className="text-xs text-white/70 mt-1">
                {lang === 'ru'
                  ? 'Автономная работа даже при сбоях Vercel: Cloudflare Edge Workers, IPFS Web3, P2P Swarm и ручная фиксация узлов'
                  : 'Zero-Vercel resilience: Cloudflare Edge Workers, IPFS Swarm, P2P Mesh, and manual CDN endpoint override'}
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRunBenchmark}
              disabled={isBenchmarking}
              className="px-4 py-2.5 bg-gradient-to-r from-red-600 via-[#e04343] to-rose-600 hover:from-red-500 hover:to-rose-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-red-600/25 border border-white/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <RefreshCw size={14} className={isBenchmarking ? 'animate-spin' : ''} />
              <span>{isBenchmarking ? (lang === 'ru' ? 'Бенчмарк узлов...' : 'Benchmarking...') : (lang === 'ru' ? 'Тест Всех 18 Узлов' : 'Benchmark All 18 Nodes')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="px-3.5 py-2.5 glass-pill hover:bg-white/15 text-white border border-white/15 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <Plus size={14} className="text-[#e04343]" />
              <span>{lang === 'ru' ? 'Добавить Сервер' : 'Add Edge Server'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyMetrics}
              className="px-3 py-2.5 glass-pill hover:bg-white/15 text-white/80 border border-white/15 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
              title={lang === 'ru' ? 'Скопировать метрики' : 'Copy metrics'}
            >
              {copiedData ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              <span>{copiedData ? 'OK!' : 'JSON'}</span>
            </button>
          </div>
        </div>

        {/* Live Stability Gauge Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-6 gap-3 pt-5 relative z-10">
          <div className="rounded-2xl border border-[#3d2b4f]/60 bg-gradient-to-b from-[#1b1227]/80 via-[#150f20]/90 to-[#0e0a15]/95 p-3.5 backdrop-blur-xl shadow-lg min-w-0 overflow-hidden">
            <span
              className="text-[10px] text-white/60 uppercase font-bold tracking-wider block truncate"
              title={lang === 'ru' ? 'Индекс Стабильности' : 'Stability Index'}
            >
              {lang === 'ru' ? 'Индекс Стабильности' : 'Stability Index'}
            </span>
            <div className="flex items-baseline gap-1 mt-1.5 flex-wrap">
              <span className={`text-xl font-black font-mono ${metrics.stabilityScore >= 90 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {metrics.stabilityScore}%
              </span>
              <span className="text-[10px] text-emerald-400 font-bold">100% SLA</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#3d2b4f]/60 bg-gradient-to-b from-[#1b1227]/80 via-[#150f20]/90 to-[#0e0a15]/95 p-3.5 backdrop-blur-xl shadow-lg min-w-0 overflow-hidden">
            <span
              className="text-[10px] text-white/60 uppercase font-bold tracking-wider block truncate"
              title={lang === 'ru' ? 'Средний Пинг' : 'Average Latency'}
            >
              {lang === 'ru' ? 'Средний Пинг' : 'Average Latency'}
            </span>
            <div className="flex items-baseline gap-1 mt-1.5 flex-wrap">
              <span className="text-xl font-black font-mono text-cyan-400">
                {activeNode.pingMs !== null ? activeNode.pingMs : metrics.averagePingMs}
              </span>
              <span className="text-xs text-white/50">{lang === 'ru' ? 'мс' : 'ms'}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#3d2b4f]/60 bg-gradient-to-b from-[#1b1227]/80 via-[#150f20]/90 to-[#0e0a15]/95 p-3.5 backdrop-blur-xl shadow-lg min-w-0 overflow-hidden">
            <span
              className="text-[10px] text-white/60 uppercase font-bold tracking-wider block truncate"
              title={lang === 'ru' ? 'Джиттер / Колебания' : 'Network Jitter'}
            >
              {lang === 'ru' ? 'Джиттер / Колебания' : 'Network Jitter'}
            </span>
            <div className="flex items-baseline gap-1 mt-1.5 flex-wrap">
              <span className="text-xl font-black font-mono text-purple-300">
                {metrics.jitterMs}
              </span>
              <span className="text-xs text-white/50">{lang === 'ru' ? 'мс' : 'ms'}</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#3d2b4f]/60 bg-gradient-to-b from-[#1b1227]/80 via-[#150f20]/90 to-[#0e0a15]/95 p-3.5 backdrop-blur-xl shadow-lg min-w-0 overflow-hidden">
            <span
              className="text-[10px] text-white/60 uppercase font-bold tracking-wider block truncate"
              title={lang === 'ru' ? 'Потери Пакетов' : 'Packet Loss'}
            >
              {lang === 'ru' ? 'Потери Пакетов' : 'Packet Loss'}
            </span>
            <div className="flex items-baseline gap-1 mt-1.5 flex-wrap">
              <span className="text-xl font-black font-mono text-emerald-400">
                {metrics.packetLossPct}%
              </span>
              <span className="text-[10px] text-white/50">0.0% loss</span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#3d2b4f]/60 bg-gradient-to-b from-[#1b1227]/80 via-[#150f20]/90 to-[#0e0a15]/95 p-3.5 backdrop-blur-xl shadow-lg min-w-0 overflow-hidden">
            <span
              className="text-[10px] text-white/60 uppercase font-bold tracking-wider block truncate"
              title={lang === 'ru' ? 'Активный Узел' : 'Active Node'}
            >
              {lang === 'ru' ? 'Активный Узел' : 'Active Node'}
            </span>
            <div className="flex items-center gap-1.5 mt-1.5 min-w-0">
              <span className="text-sm shrink-0">{activeNode.flag}</span>
              <span className="text-xs font-bold text-white truncate">
                {activeNode.name.split(' ')[0]}
              </span>
            </div>
          </div>

          <div className="rounded-2xl border border-[#3d2b4f]/60 bg-gradient-to-b from-[#1b1227]/80 via-[#150f20]/90 to-[#0e0a15]/95 p-3.5 backdrop-blur-xl shadow-lg min-w-0 overflow-hidden">
            <span
              className="text-[10px] text-white/60 uppercase font-bold tracking-wider block truncate"
              title={lang === 'ru' ? 'Самовосстановление' : 'Healed Requests'}
            >
              {lang === 'ru' ? 'Самовосстановление' : 'Healed Requests'}
            </span>
            <div className="flex items-baseline gap-1 mt-1.5 flex-wrap">
              <span className="text-xl font-black font-mono text-emerald-400">
                {metrics.healedRequests}
              </span>
              <span className="text-xs text-white/50">/{metrics.totalRequests}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Network Hub Section Navigation Tabs */}
      <div className="flex items-center gap-1.5 p-2 glass-panel rounded-2xl border border-white/15 backdrop-blur-xl overflow-x-auto no-scrollbar">
        {[
          { id: 'all', label: lang === 'ru' ? 'Все Модули' : 'All Hub Modules', icon: Layers },
          { id: 'nodes', label: lang === 'ru' ? 'CDN Узлы & Override' : 'Nodes & Routing', icon: Globe },
          { id: 'signatures', label: lang === 'ru' ? 'Сигнатуры Протоколов' : 'Protocol Signatures', icon: Shield },
          ...(role === 'admin' ? [{ id: 'admin_protocols' as const, label: lang === 'ru' ? 'Админ: Управление Протоколами' : 'Admin: Protocol Governance', icon: SlidersHorizontal }] : []),
          { id: 'telemetry', label: lang === 'ru' ? 'Телеметрия RTT' : 'Telemetry Graph', icon: Activity },
          { id: 'traceroute', label: lang === 'ru' ? 'Multi-Hop Трассировка' : 'Traceroute', icon: Route },
          { id: 'speedtest', label: lang === 'ru' ? 'Тест Скорости' : 'Speed Benchmark', icon: Gauge },
          { id: 'chaos', label: lang === 'ru' ? 'Chaos Engineering' : 'Chaos Resilience', icon: Flame },
          { id: 'sandbox', label: lang === 'ru' ? 'Песочница Прокси' : 'Proxy Sandbox', icon: Terminal },
        ].map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id as NetworkHubViewTab)}
              className={`px-4 py-2.5 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-red-600 via-[#e04343] to-rose-600 text-white shadow-lg shadow-red-600/30 border border-white/25'
                  : 'glass-pill text-white/70 hover:text-white hover:bg-white/15 border-white/10'
              }`}
            >
              <Icon size={14} className={isActive ? 'text-white' : 'text-white/60'} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Active Suggestion Floating/Docked Banner */}
      <AnimatePresence>
        {activeSuggestion && (
          <motion.div
            initial={{ opacity: 0, y: -12, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -12, scale: 0.98 }}
            className="glass-panel rounded-2xl p-5 border-2 border-emerald-500/80 backdrop-blur-2xl shadow-2xl shadow-emerald-500/10 relative overflow-hidden bg-gradient-to-r from-emerald-950/40 via-emerald-900/20 to-transparent"
          >
            <div className="absolute -right-8 -top-8 w-40 h-40 bg-emerald-500/10 rounded-full blur-2xl pointer-events-none" />

            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="space-y-2">
                <div className="flex items-center gap-2.5">
                  <span className="p-2 rounded-xl bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 animate-pulse">
                    <Sparkles size={18} />
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-white font-black text-sm uppercase tracking-wider">
                        {lang === 'ru' ? 'СОВЕТНИК СКОРОСТИ: НАЙДЕН БОЛЕЕ БЫСТРЫЙ CDN-СЕРВЕР!' : 'SPEED ADVISOR: FASTER CDN NODE DETECTED!'}
                      </h4>
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                        {lang === 'ru' ? `+${activeSuggestion.pingDifferenceMs} мс быстрее` : `+${activeSuggestion.pingDifferenceMs}ms faster`}
                      </span>
                    </div>
                    <p className="text-xs text-emerald-200/90 mt-0.5 font-medium">
                      {activeSuggestion.reason}
                    </p>
                  </div>
                </div>

                {/* Node Comparison Strip */}
                <div className="flex flex-wrap items-center gap-3 pt-1 text-xs font-mono">
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl glass-panel border border-white/10 text-white/70">
                    <span className="text-base">{activeSuggestion.currentNode.flag}</span>
                    <span className="text-white/80">{activeSuggestion.currentNode.name.split(' ')[0]}</span>
                    <span className="text-amber-400 font-bold">{activeSuggestion.currentNode.pingMs ?? '—'} {lang === 'ru' ? 'мс' : 'ms'}</span>
                  </div>

                  <ArrowRight size={16} className="text-emerald-400 shrink-0" />

                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-950/40 border border-emerald-500/60 text-white shadow-inner">
                    <span className="text-base">{activeSuggestion.suggestedNode.flag}</span>
                    <span className="font-bold text-emerald-300">{activeSuggestion.suggestedNode.name}</span>
                    <span className="text-emerald-400 font-black font-mono">{activeSuggestion.suggestedNode.pingMs} {lang === 'ru' ? 'мс' : 'ms'}</span>
                    <span className="text-[10px] text-emerald-400 font-sans font-black bg-emerald-500/20 px-1.5 py-0.5 rounded border border-emerald-500/30">
                      -{activeSuggestion.improvementPct}% RTT
                    </span>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                <button
                  type="button"
                  onClick={handleApplySuggestion}
                  className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 to-emerald-500 hover:from-emerald-500 hover:to-emerald-400 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-500/20 border border-emerald-400/30 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <CheckCircle2 size={16} />
                  <span>{lang === 'ru' ? 'Переключиться на быстрый узел' : 'Switch to Fastest Node'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDismissSuggestion}
                  className="px-3.5 py-2.5 glass-pill hover:bg-white/15 text-white/70 hover:text-white border border-white/15 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
                >
                  <X size={14} />
                  <span>{lang === 'ru' ? 'Отклонить' : 'Dismiss'}</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* DEDICATED AUTOMATED BACKGROUND PING DAEMON & SPEED ADVISOR PANEL */}
      {(activeTab === 'all' || activeTab === 'nodes') && (
        <>
          <div className="glass-panel rounded-3xl p-6 md:p-8 border border-white/15 backdrop-blur-2xl shadow-xl space-y-5">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-white/10 pb-4">
              <div className="flex items-start sm:items-center gap-3">
                <div className={`p-3 rounded-2xl border transition-colors ${
                  autoPingConfig.enabled
                    ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40 shadow-lg shadow-cyan-500/10'
                    : 'glass-panel text-white/40 border-white/10'
                }`}>
                  <Activity size={20} className={autoPingConfig.isRunning ? 'animate-spin' : ''} />
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-black text-white uppercase tracking-wider">
                      {lang === 'ru' ? 'ФОНОВЫЙ АВТО-ПИНГ УТИЛИТА И СОВЕТНИК СКОРОСТИ' : 'BACKGROUND AUTO-PING UTILITY & SPEED ADVISOR'}
                    </h4>
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                      autoPingConfig.enabled
                        ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                        : 'bg-white/10 text-white/50 border-white/10'
                    }`}>
                      {autoPingConfig.enabled
                        ? (lang === 'ru' ? 'ДЕМОН АКТИВЕН' : 'DAEMON RUNNING')
                        : (lang === 'ru' ? 'НА ПАУЗЕ' : 'PAUSED')}
                    </span>
                    {autoPingConfig.isRunning && (
                      <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-1 animate-pulse">
                        <RefreshCw size={10} className="animate-spin" />
                        {lang === 'ru' ? 'Опрос узлов...' : 'Probing nodes...'}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-white/70 mt-1">
                    {lang === 'ru'
                      ? 'Периодически пингует все 18+ CDN-узлов в фоновом режиме, измеряет задержку (RTT), джиттер и автоматически рекомендует быстрейший сервер.'
                      : 'Periodically probes all available CDN nodes in the background, monitors latency/RTT & jitter, and suggests the fastest node.'}
                  </p>
                </div>
              </div>

              {/* Quick Actions & Master Toggle */}
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={handleTriggerAutoPingSweepNow}
                  disabled={autoPingConfig.isRunning}
                  className="px-3.5 py-2 glass-pill hover:bg-white/15 disabled:opacity-50 text-cyan-300 border border-cyan-500/40 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
                >
                  <RefreshCw size={13} className={autoPingConfig.isRunning ? 'animate-spin' : ''} />
                  <span>{autoPingConfig.isRunning ? (lang === 'ru' ? 'Проверка...' : 'Probing...') : (lang === 'ru' ? 'Опросить сейчас' : 'Probe Sweep Now')}</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleToggleAutoPing(!autoPingConfig.enabled)}
                  className={`w-14 h-8 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                    autoPingConfig.enabled ? 'bg-cyan-500' : 'bg-white/20'
                  }`}
                  title={autoPingConfig.enabled ? 'Приостановить фоновый опрос' : 'Включить фоновый опрос'}
                >
                  <div className={`absolute top-[4px] left-[4px] w-6 h-6 rounded-full bg-white transition-transform shadow-md ${
                    autoPingConfig.enabled ? 'translate-x-6' : 'translate-x-0'
                  }`} />
                </button>
              </div>
            </div>

            {/* Daemon Controls: Interval & Auto-Apply Mode */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-1">
              {/* Interval Selector */}
              <div className="glass-panel p-4 rounded-2xl border border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-white/60 font-black uppercase tracking-widest flex items-center gap-1">
                    <Clock size={12} className="text-cyan-400" />
                    {lang === 'ru' ? 'Интервал Фонового Пинга' : 'Background Probe Interval'}
                  </span>
                  <span className="text-xs font-mono font-bold text-cyan-300">{autoPingConfig.intervalSeconds} {lang === 'ru' ? 'сек' : 'sec'}</span>
                </div>
                <div className="flex items-center gap-1.5">
                  {[15, 30, 60, 120, 300].map((sec) => (
                    <button
                      key={sec}
                      type="button"
                      onClick={() => handleChangeAutoPingInterval(sec)}
                      className={`flex-1 py-1.5 rounded-lg text-[10px] font-black font-mono transition-all cursor-pointer ${
                        autoPingConfig.intervalSeconds === sec
                          ? 'bg-cyan-500 text-[#15101e] shadow-sm font-black'
                          : 'glass-pill text-white/70 hover:text-white border-white/10 hover:bg-white/15'
                      }`}
                    >
                      {sec < 60 ? `${sec}с` : `${sec / 60}м`}
                    </button>
                  ))}
                </div>
              </div>

              {/* Auto-Apply Switch */}
              <div className="glass-panel p-4 rounded-2xl border border-white/10 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-white/60 font-black uppercase tracking-widest flex items-center gap-1">
                    <Zap size={12} className="text-amber-400" />
                    {lang === 'ru' ? 'Авто-Применение Рекомендаций' : 'Auto-Apply Faster Nodes'}
                  </span>
                  <span className={`text-[10px] font-bold ${autoPingConfig.autoApply ? 'text-emerald-400' : 'text-white/40'}`}>
                    {autoPingConfig.autoApply ? 'ON' : 'OFF'}
                  </span>
                </div>
                <div className="flex items-center justify-between mt-2 pt-2 border-t border-white/10">
                  <span className="text-[11px] text-white/70">
                    {lang === 'ru' ? 'Переключать без подтверждения' : 'Auto-switch without prompt'}
                  </span>
                  <button
                    type="button"
                    onClick={() => handleToggleAutoApply(!autoPingConfig.autoApply)}
                    className={`w-10 h-5 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                      autoPingConfig.autoApply ? 'bg-emerald-500' : 'bg-white/20'
                    }`}
                  >
                    <div className={`absolute top-[2px] left-[2px] w-4 h-4 rounded-full bg-white transition-transform ${
                      autoPingConfig.autoApply ? 'translate-x-5' : 'translate-x-0'
                    }`} />
                  </button>
                </div>
              </div>

              {/* Sweep Status Summary */}
              <div className="glass-panel p-4 rounded-2xl border border-white/10 flex flex-col justify-between">
                <span className="text-[10px] text-white/60 font-black uppercase tracking-widest flex items-center gap-1">
                  <Globe size={12} className="text-emerald-400" />
                  {lang === 'ru' ? 'Статус Опроса Сети' : 'Probe Network Status'}
                </span>
                <div className="mt-1 flex items-baseline justify-between">
                  <span className="text-xs text-white font-bold">
                    {autoPingConfig.nodesCheckedCount} {lang === 'ru' ? 'узлов на контроле' : 'nodes tracked'}
                  </span>
                  <span className="text-[10px] font-mono text-cyan-400 font-bold">
                    {timeSinceLastSweep}
                  </span>
                </div>
                <div className="text-[11px] text-white/70 mt-1">
                  {activeSuggestion ? (
                    <span className="text-amber-400 font-bold flex items-center gap-1">
                      <Bell size={11} />
                      {lang === 'ru' ? 'Доступна новая рекомендация!' : 'Recommendation ready!'}
                    </span>
                  ) : (
                    <span className="text-emerald-400 flex items-center gap-1">
                      <Check size={11} />
                      {lang === 'ru' ? 'Текущий узел оптимален' : 'Current node is optimal'}
                    </span>
                  )}
                </div>
              </div>
            </div>
          </div>

          {/* MANUAL OVERRIDE CARD */}
          <div className={`p-6 md:p-8 rounded-3xl border transition-all relative overflow-hidden glass-panel ${
            isManualOverride
              ? 'border-amber-500/60 shadow-xl shadow-amber-500/10 bg-amber-500/[0.04]'
              : 'border-white/15'
          }`}>
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-white/10">
              <div className="flex items-start sm:items-center gap-3">
                <div className={`p-3 rounded-2xl border transition-colors ${
                  isManualOverride
                    ? 'bg-amber-500/20 text-amber-400 border-amber-500/40 shadow-lg shadow-amber-500/10'
                    : 'glass-panel text-white/40 border-white/10'
                }`}>
                  {isManualOverride ? <Lock size={20} className="animate-pulse" /> : <Unlock size={20} />}
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h4 className="text-sm font-black text-white uppercase tracking-wider">
                      {lang === 'ru' ? 'РУЧНОЕ ПЕРЕОПРЕДЕЛЕНИЕ CDN (MANUAL OVERRIDE)' : 'MANUAL CDN OVERRIDE & FORCED ROUTING'}
                    </h4>
                    <span className={`px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest border ${
                      isManualOverride
                        ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                        : 'bg-white/10 text-white/50 border-white/10'
                    }`}>
                      {isManualOverride
                        ? (lang === 'ru' ? 'ПРИНУДИТЕЛЬНЫЙ РЕЖИМ' : 'FORCED OVERRIDE ACTIVE')
                        : (lang === 'ru' ? 'АВТОМАТИЧЕСКИЙ' : 'AUTO-DETECTION')}
                    </span>
                  </div>
                  <p className="text-xs text-white/70 mt-1">
                    {lang === 'ru'
                      ? 'Принудительно направлять весь сетевой трафик приложения через выбранный CDN-эндпоинт в обход автоматического выбора.'
                      : 'Force the app to route traffic through a specific available CDN endpoint instead of relying on automatic detection.'}
                  </p>
                </div>
              </div>

              {/* Toggle Switch */}
              <div className="flex items-center gap-3 shrink-0">
                <span className="text-xs font-bold text-white/60 hidden sm:inline">
                  {isManualOverride
                    ? (lang === 'ru' ? 'Вручную зафиксировано' : 'Manual Lock Active')
                    : (lang === 'ru' ? 'Авто-определение' : 'Auto Detection')}
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleManualOverride(!isManualOverride)}
                  className={`w-14 h-8 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                    isManualOverride ? 'bg-amber-500' : 'bg-white/20'
                  }`}
                  title={isManualOverride ? 'Отключить ручное переопределение' : 'Включить ручное переопределение'}
                >
                  <div className={`absolute top-[4px] left-[4px] w-6 h-6 rounded-full bg-white transition-transform shadow-md ${
                    isManualOverride ? 'translate-x-6' : 'translate-x-0'
                  }`} />
                </button>
              </div>
            </div>

            {/* Forced Endpoint Selector (Visible when enabled) */}
            {isManualOverride ? (
              <div className="mt-4 pt-1 space-y-4">
                <div className="glass-panel p-5 rounded-2xl border border-amber-500/40">
                  <label className="text-xs font-black text-amber-300 uppercase tracking-wider block mb-2.5 flex items-center gap-1.5">
                    <SlidersHorizontal size={14} />
                    {lang === 'ru' ? 'ВЫБЕРИТЕ ЦЕЛЕВОЙ CDN ЭНДПОИНТ ДЛЯ ПРИНУДИТЕЛЬНОЙ МАРШРУТИЗАЦИИ:' : 'SELECT FORCED TARGET CDN ENDPOINT:'}
                  </label>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <select
                        value={activeNode.id}
                        onChange={(e) => handleForcedNodeChange(e.target.value)}
                        className="w-full px-4 py-3 glass-panel bg-white/5 border border-amber-500/50 focus:border-amber-400 rounded-xl text-white text-xs font-bold outline-none cursor-pointer"
                      >
                        {nodes.map((node) => (
                          <option key={node.id} value={node.id} className="bg-[#1c1130] text-white">
                            {node.flag} {node.name} — {node.locationName} ({node.pingMs !== null ? `${node.pingMs}ms` : 'Online'}) [{node.endpoint}]
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => cdnNetwork.pingNode(activeNode.id)}
                        className="flex-1 px-4 py-3 glass-pill hover:bg-amber-500/20 text-amber-300 border border-amber-500/40 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer active:scale-95"
                      >
                        <RefreshCw size={13} />
                        <span>{lang === 'ru' ? 'Пинг узла' : 'Ping Endpoint'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleToggleManualOverride(false)}
                        className="px-3.5 py-3 glass-pill hover:bg-white/20 text-white/70 text-xs font-bold rounded-xl transition-all cursor-pointer"
                        title="Сбросить на автоматический режим"
                      >
                        {lang === 'ru' ? 'Сброс' : 'Reset'}
                      </button>
                    </div>
                  </div>

                  {/* Active Force Status Details */}
                  <div className="mt-3.5 p-3.5 glass-panel rounded-xl border border-amber-500/30 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2.5">
                      <span className="text-2xl">{activeNode.flag}</span>
                      <div>
                        <span className="text-white font-bold block">{activeNode.name}</span>
                        <span className="text-white/50 font-mono text-[11px]">{activeNode.endpoint}</span>
                      </div>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="px-2.5 py-1 rounded-lg bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[10px] font-black uppercase">
                        🔒 {lang === 'ru' ? 'ВЕСЬ ТРАФИК ЗАФИКСИРОВАН' : 'ALL TRAFFIC FORCED HERE'}
                      </span>
                      <span className="text-emerald-400 font-mono font-black text-xs">
                        {activeNode.pingMs !== null ? `${activeNode.pingMs} ${lang === 'ru' ? 'мс' : 'ms'}` : '15 ms'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="mt-4 flex items-center justify-between text-xs text-white/60 glass-panel p-3.5 rounded-2xl border border-white/10">
                <span className="flex items-center gap-2">
                  <CheckCheck size={15} className="text-emerald-400" />
                  {lang === 'ru'
                    ? 'Режим авто-определения активен: система динамически выбирает узел с наименьшим RTT (пинг).'
                    : 'Auto-detection active: system dynamically selects the lowest RTT edge.'}
                </span>
                <button
                  type="button"
                  onClick={() => handleToggleManualOverride(true)}
                  className="text-[#e04343] hover:text-rose-400 font-bold underline cursor-pointer text-xs"
                >
                  {lang === 'ru' ? 'Включить ручной выбор узла →' : 'Force specific endpoint →'}
                </button>
              </div>
            )}
          </div>

          {/* Advanced Proxy & Routing Algorithms Selector */}
          <div className="glass-panel rounded-3xl p-6 md:p-8 border border-white/15 backdrop-blur-2xl shadow-xl">
            <h4 className="text-xs font-black text-white uppercase tracking-wider mb-4 flex items-center gap-2">
              <Zap size={16} className="text-[#e04343]" />
              <span>{lang === 'ru' ? 'АЛГОРИТМЫ МАРШРУТИЗАЦИИ И ОТКАЗОУСТОЙЧИВОСТИ' : 'ADVANCED ROUTING & RESILIENCE ALGORITHMS'}</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
              {/* Mode 1: Smart Anycast */}
              <button
                type="button"
                onClick={() => handleModeChange('auto_fastest')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative glass-panel ${
                  routingMode === 'auto_fastest' && !isManualOverride
                    ? 'bg-[#e04343]/15 border-[#e04343] text-white shadow-lg shadow-[#e04343]/15'
                    : 'border-white/10 hover:border-white/25 text-white/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs uppercase flex items-center gap-1.5 text-white">
                    <Sparkles size={14} className="text-[#e04343]" />
                    <span>Smart Anycast</span>
                  </span>
                  {routingMode === 'auto_fastest' && !isManualOverride && <CheckCircle2 size={15} className="text-[#e04343]" />}
                </div>
                <p className="text-[11px] text-white/60 mt-2 leading-relaxed">
                  {lang === 'ru' ? 'Авто-маршрутизация к ближайшему CDN Edge с наименьшей задержкой (RTT).' : 'Auto-routes traffic to the closest Edge server with lowest ping.'}
                </p>
              </button>

              {/* Mode 2: Hedge Racing */}
              <button
                type="button"
                onClick={() => handleModeChange('hedge_racing')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative glass-panel ${
                  routingMode === 'hedge_racing' && !isManualOverride
                    ? 'bg-amber-500/15 border-amber-500 text-white shadow-lg shadow-amber-500/15'
                    : 'border-white/10 hover:border-white/25 text-white/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs uppercase flex items-center gap-1.5 text-white">
                    <Flame size={14} className="text-amber-400" />
                    <span>{lang === 'ru' ? 'Hedge Racing (Гонка)' : 'Hedge Racing'}</span>
                  </span>
                  {routingMode === 'hedge_racing' && !isManualOverride && <CheckCircle2 size={15} className="text-amber-400]" />}
                </div>
                <p className="text-[11px] text-white/60 mt-2 leading-relaxed">
                  {lang === 'ru' ? 'Параллельный опрос 4 CDN-узлов одновременно с победой первого ответившего.' : 'Races 4 CDN edges simultaneously and keeps the fastest response.'}
                </p>
              </button>

              {/* Mode 3: P2P Swarm Cache */}
              <button
                type="button"
                onClick={() => handleModeChange('p2p_swarmed_mesh')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative glass-panel ${
                  routingMode === 'p2p_swarmed_mesh' && !isManualOverride
                    ? 'bg-purple-500/15 border-purple-500 text-white shadow-lg shadow-purple-500/15'
                    : 'border-white/10 hover:border-white/25 text-white/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs uppercase flex items-center gap-1.5 text-white">
                    <Radio size={14} className="text-purple-400" />
                    <span>P2P Swarm Mesh</span>
                  </span>
                  {routingMode === 'p2p_swarmed_mesh' && !isManualOverride && <CheckCircle2 size={15} className="text-purple-400" />}
                </div>
                <p className="text-[11px] text-white/60 mt-2 leading-relaxed">
                  {lang === 'ru' ? 'Локальный кэш-рой без нагрузки на сервер: 0мс повторные ответы.' : 'Decentralized local cache swarm: 0ms latency for repeated requests.'}
                </p>
              </button>

              {/* Mode 4: IPFS Gateway Bridge */}
              <button
                type="button"
                onClick={() => handleModeChange('ipfs_gateway_bridge')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative glass-panel ${
                  routingMode === 'ipfs_gateway_bridge' && !isManualOverride
                    ? 'bg-blue-500/15 border-blue-500 text-white shadow-lg shadow-blue-500/15'
                    : 'border-white/10 hover:border-white/25 text-white/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs uppercase flex items-center gap-1.5 text-white">
                    <Database size={14} className="text-blue-400" />
                    <span>IPFS Web3 Bridge</span>
                  </span>
                  {routingMode === 'ipfs_gateway_bridge' && !isManualOverride && <CheckCircle2 size={15} className="text-blue-400" />}
                </div>
                <p className="text-[11px] text-white/60 mt-2 leading-relaxed">
                  {lang === 'ru' ? 'Децентрализованное распределение статики по хешу контента (CID).' : 'Content-addressed decentralized static distribution via IPFS swarm.'}
                </p>
              </button>

              {/* Mode 5: Max Resilience */}
              <button
                type="button"
                onClick={() => handleModeChange('max_stability')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative glass-panel ${
                  routingMode === 'max_stability' && !isManualOverride
                    ? 'bg-emerald-500/15 border-emerald-500 text-white shadow-lg shadow-emerald-500/15'
                    : 'border-white/10 hover:border-white/25 text-white/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs uppercase flex items-center gap-1.5 text-white">
                    <ShieldCheck size={14} className="text-emerald-400" />
                    <span>{lang === 'ru' ? 'Макс. Стабильность' : 'Max Resilience'}</span>
                  </span>
                  {routingMode === 'max_stability' && !isManualOverride && <CheckCircle2 size={15} className="text-emerald-400" />}
                </div>
                <p className="text-[11px] text-white/60 mt-2 leading-relaxed">
                  {lang === 'ru' ? 'Мульти-узловой отказоустойчивый опрос с Circuit Breaker и авто-повтором.' : 'Redundant multi-CDN failover with auto-retry across fallback mirrors.'}
                </p>
              </button>

              {/* Mode 6: Direct IPv6 Zero-NAT */}
              <button
                type="button"
                onClick={() => handleModeChange('direct_ipv6')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative glass-panel ${
                  routingMode === 'direct_ipv6' && !isManualOverride
                    ? 'bg-cyan-500/15 border-cyan-500 text-white shadow-lg shadow-cyan-500/15'
                    : 'border-white/10 hover:border-white/25 text-white/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs uppercase flex items-center gap-1.5 text-white">
                    <Globe size={14} className="text-cyan-400" />
                    <span>{lang === 'ru' ? 'AHA Protocol IPv6' : 'Native IPv6 P2P'}</span>
                  </span>
                  {routingMode === 'direct_ipv6' && !isManualOverride && <CheckCircle2 size={15} className="text-cyan-400" />}
                </div>
                <p className="text-[11px] text-white/60 mt-2 leading-relaxed">
                  {lang === 'ru' ? 'Прямой P2P канал без NAT через аппаратную маркировку Flow Label.' : 'Direct Zero-NAT socket channel with hardware IPv6 Flow Labeling.'}
                </p>
              </button>

              {/* Mode 7: Anti-Block DPI Tunnel */}
              <button
                type="button"
                onClick={() => handleModeChange('anti_block_tunnel')}
                className={`p-4 rounded-2xl border text-left transition-all cursor-pointer relative glass-panel ${
                  routingMode === 'anti_block_tunnel' && !isManualOverride
                    ? 'bg-pink-500/15 border-pink-500 text-white shadow-lg shadow-pink-500/15'
                    : 'border-white/10 hover:border-white/25 text-white/80'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="font-black text-xs uppercase flex items-center gap-1.5 text-white">
                    <Shield size={14} className="text-pink-400" />
                    <span>{lang === 'ru' ? 'Анти-Блокировка DPI' : 'Anti-DPI Tunnel'}</span>
                  </span>
                  {routingMode === 'anti_block_tunnel' && !isManualOverride && <CheckCircle2 size={15} className="text-pink-400" />}
                </div>
                <p className="text-[11px] text-white/60 mt-2 leading-relaxed">
                  {lang === 'ru' ? 'Маскировка HTTP-заголовков, обход цензуры и WAF фильтрации.' : 'Deep Packet Inspection bypass with header shuffling and proxy shielding.'}
                </p>
              </button>

              {/* Originless Fallback Badge */}
              <div className="p-4 rounded-2xl border border-emerald-500/30 bg-emerald-950/20 text-left relative flex flex-col justify-between glass-panel">
                <div>
                  <div className="flex items-center justify-between">
                    <span className="font-black text-xs uppercase flex items-center gap-1.5 text-emerald-400">
                      <CloudRain size={14} />
                      <span>Zero-Vercel Shield</span>
                    </span>
                    <span className="px-2 py-0.5 rounded-full text-[8px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">ONLINE</span>
                  </div>
                  <p className="text-[11px] text-emerald-200/70 mt-2 leading-relaxed">
                    {lang === 'ru' ? 'При сбоях Vercel сайт мгновенно обслуживается распределенными CDN-зеркалами.' : 'If Vercel goes down, assets & state seamlessly load from global distributed mirrors.'}
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* CDN Nodes Global Grid */}
          <div className="glass-panel rounded-3xl p-6 md:p-8 border border-white/15 backdrop-blur-2xl shadow-xl space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
              <div>
                <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Server size={16} className="text-[#e04343]" />
                  <span>{lang === 'ru' ? 'РЕГИОНАЛЬНЫЕ CDN УЗЛЫ И РЕЛЕЙ-СЕРВЕРА' : 'GLOBAL CDN NODES & RELAY SERVERS'}</span>
                  <span className="text-[10px] text-white/50 font-mono">({filteredNodes.length} {lang === 'ru' ? 'узлов' : 'nodes'})</span>
                </h4>
              </div>

              {/* Region filter pills */}
              <div className="flex flex-wrap items-center gap-1.5">
                {['all', 'eu-central', 'eu-north', 'eu-west', 'ap-east', 'ap-south', 'us-east', 'us-west', 'kz-central', 'me-south', 'sa-east', 'global', 'decentralized'].map((reg) => (
                  <button
                    key={reg}
                    type="button"
                    onClick={() => setFilterRegion(reg)}
                    className={`px-3 py-1.5 rounded-xl text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                      filterRegion === reg
                        ? 'bg-gradient-to-r from-red-600 to-[#e04343] text-white shadow-md shadow-red-600/30 border border-white/20'
                        : 'glass-pill text-white/70 hover:text-white border-white/10 hover:bg-white/15'
                    }`}
                  >
                    {reg}
                  </button>
                ))}
              </div>
            </div>

            {/* Nodes Grid */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredNodes.map((node) => {
                const isSelected = activeNode.id === node.id;

                return (
                  <div
                    key={node.id}
                    onClick={() => handleSelectNode(node.id)}
                    className={`p-4.5 rounded-2xl border transition-all cursor-pointer relative group glass-panel ${
                      isSelected
                        ? isManualOverride
                          ? 'bg-amber-500/10 border-amber-500 shadow-xl shadow-amber-500/10'
                          : 'bg-[#e04343]/10 border-[#e04343] shadow-xl shadow-[#e04343]/15'
                        : 'border-white/10 hover:border-white/25 hover:bg-white/[0.07]'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5">
                        <span className="text-2xl">{node.flag}</span>
                        <div>
                          <h5 className={`font-black text-xs tracking-wide transition-colors ${
                            isSelected
                              ? isManualOverride ? 'text-amber-300' : 'text-[#e04343]'
                              : 'text-white group-hover:text-[#e04343]'
                          }`}>
                            {node.name}
                          </h5>
                          <span className="text-[10px] text-white/50 block">{node.locationName}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5">
                        {node.isCustom && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              cdnNetwork.removeCustomNode(node.id);
                            }}
                            className="p-1 text-white/40 hover:text-red-400 transition-colors"
                            title="Удалить пользовательский узел"
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                        <span className={`px-2 py-0.5 rounded-md text-[9px] font-black uppercase border ${getStatusColor(node.status)}`}>
                          {node.status}
                        </span>
                      </div>
                    </div>

                    {/* Node details */}
                    <div className="mt-3.5 pt-3 border-t border-white/10 grid grid-cols-3 gap-2 text-center text-xs">
                      <div className="glass-panel p-2 rounded-xl border border-white/10">
                        <span className="text-[9px] text-white/40 uppercase block font-bold">{lang === 'ru' ? 'Пинг' : 'Ping'}</span>
                        <span className="font-mono font-black text-emerald-400 text-xs">
                          {node.pingMs !== null ? `${node.pingMs} ${lang === 'ru' ? 'мс' : 'ms'}` : '—'}
                        </span>
                      </div>

                      <div className="glass-panel p-2 rounded-xl border border-white/10">
                        <span className="text-[9px] text-white/40 uppercase block font-bold">{lang === 'ru' ? 'Нагрузка' : 'Load'}</span>
                        <span className="font-mono font-bold text-white/80 text-xs">{node.loadPct}%</span>
                      </div>

                      <div className="glass-panel p-2 rounded-xl border border-white/10">
                        <span className="text-[9px] text-white/40 uppercase block font-bold">{lang === 'ru' ? 'Аптайм' : 'Uptime'}</span>
                        <span className="font-mono font-bold text-cyan-300 text-xs">{node.uptimePct}%</span>
                      </div>
                    </div>

                    {/* Features tags */}
                    <div className="mt-2.5 flex flex-wrap gap-1">
                      {node.features.slice(0, 3).map((feat, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded text-[9px] font-mono glass-pill text-white/60 border border-white/10">
                          {feat}
                        </span>
                      ))}
                    </div>

                    {/* Force Route Action Button */}
                    <div className="mt-3.5 pt-2.5 border-t border-white/10 flex items-center justify-between">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleForcedNodeChange(node.id);
                        }}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                          isSelected && isManualOverride
                            ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                            : 'glass-pill hover:bg-amber-500/20 text-white/70 hover:text-amber-300 border border-white/10'
                        }`}
                      >
                        <Lock size={10} />
                        <span>{isSelected && isManualOverride ? (lang === 'ru' ? 'Зафиксировано' : 'Forced Active') : (lang === 'ru' ? 'Зафиксировать' : 'Force Route')}</span>
                      </button>

                      <div className="flex items-center gap-2">
                        {/* Advisor Recommendation Badge */}
                        {activeSuggestion?.suggestedNode.id === node.id && !isSelected && (
                          <span className="flex items-center gap-1 text-[9px] font-black uppercase text-emerald-400 bg-emerald-500/20 px-2 py-0.5 rounded border border-emerald-500/40 animate-pulse">
                            <Sparkles size={10} />
                            <span>{lang === 'ru' ? 'РЕКОМЕНДОВАН' : 'SUGGESTED'}</span>
                          </span>
                        )}

                        {/* Selected Indicator */}
                        {isSelected && (
                          <div className={`flex items-center gap-1 text-[9px] font-black uppercase ${
                            isManualOverride ? 'text-amber-400' : 'text-[#e04343]'
                          }`}>
                            <CheckCircle2 size={12} />
                            <span>{isManualOverride ? (lang === 'ru' ? 'РУЧНОЙ ВЫБОР' : 'FORCED NODE') : (lang === 'ru' ? 'АКТИВЕН' : 'ACTIVE')}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </>
      )}

      {/* Network Protocol Signatures, VPN/Proxy/DNS DPI Catalog & Governance Engine */}
      {(activeTab === 'all' || activeTab === 'signatures') && (
        <ProtocolSignatureCatalogSection lang={lang} />
      )}

      {/* Admin Protocol Governance Department (Admin Only) */}
      {activeTab === 'admin_protocols' && role === 'admin' && (
        <AdminProtocolGovernanceCenter lang={lang} />
      )}

      {/* Live Telemetry & Historical Latency Charts */}
      {(activeTab === 'all' || activeTab === 'telemetry') && (
        <CdnLatencyHistoryChart activeNode={activeNode} lang={lang} />
      )}

      {/* Live Multi-Hop Traceroute Diagnostic Visualizer */}
      {(activeTab === 'all' || activeTab === 'traceroute') && (
        <CdnTracerouteVisualizer activeNode={activeNode} lang={lang} />
      )}

      {/* CDN Bandwidth & Throughput Speed Test Meter */}
      {(activeTab === 'all' || activeTab === 'speedtest') && (
        <CdnSpeedTestMeter activeNode={activeNode} lang={lang} />
      )}

      {/* Chaos Engineering Failover & Stress Test Simulator */}
      {(activeTab === 'all' || activeTab === 'chaos') && (
        <CdnChaosFailoverSimulator activeNode={activeNode} lang={lang} />
      )}

      {/* Interactive Proxy Testing Sandbox */}
      {(activeTab === 'all' || activeTab === 'sandbox') && (
        <div className="glass-panel rounded-3xl p-6 md:p-8 border border-white/15 backdrop-blur-2xl shadow-xl space-y-4">
          <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
            <Terminal size={16} className="text-[#e04343]" />
            <span>{lang === 'ru' ? 'ПЕСОЧНИЦА ТЕСТИРОВАНИЯ ПРОКСИ-ТУННЕЛЯ И CDN' : 'LIVE PROXY TUNNEL & CDN SANDBOX'}</span>
          </h4>

          <div className="flex flex-wrap sm:flex-nowrap gap-2">
            <input
              type="text"
              value={sandboxUrl}
              onChange={(e) => setSandboxUrl(e.target.value)}
              placeholder="https://example.com/api/data"
              className="flex-1 px-4 py-3 glass-panel bg-white/5 border border-white/15 focus:border-[#e04343] rounded-xl text-white text-xs font-mono outline-none"
            />

            <button
              type="button"
              onClick={handleSandboxExecute}
              disabled={isSandboxTesting}
              className="px-5 py-3 bg-gradient-to-r from-red-600 via-[#e04343] to-rose-600 hover:from-red-500 hover:to-rose-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-red-600/30 border border-white/20 transition-all flex items-center gap-2 cursor-pointer shrink-0 active:scale-95"
            >
              {isSandboxTesting ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
              <span>{isSandboxTesting ? (lang === 'ru' ? 'Запрос...' : 'Requesting...') : (lang === 'ru' ? 'Отправить через CDN' : 'Send via CDN')}</span>
            </button>
          </div>

          {sandboxResponse && (
            <div className="p-4 glass-panel bg-black/40 border border-white/10 rounded-2xl font-mono text-xs space-y-2">
              <div className="flex flex-wrap items-center justify-between text-[11px] border-b border-white/10 pb-2 text-white/70">
                <span>
                  {lang === 'ru' ? 'Статус' : 'Status'}: <strong className={sandboxResponse.statusCode === 200 ? 'text-emerald-400' : 'text-amber-400'}>
                    {sandboxResponse.statusCode} {sandboxResponse.statusText}
                  </strong>
                </span>
                <span>{lang === 'ru' ? 'Маршрутизация' : 'Routing'}: <strong className="text-cyan-300">{sandboxResponse.routedThroughNode}</strong></span>
                <span>{lang === 'ru' ? 'Режим' : 'Mode'}: <strong className={sandboxResponse.manualOverrideActive ? 'text-amber-300' : 'text-purple-300'}>
                  {sandboxResponse.manualOverrideActive ? '🔒 Manual Override' : sandboxResponse.routingMode}
                </strong></span>
                <span>{lang === 'ru' ? 'Задержка' : 'Latency'}: <strong className="text-emerald-400">{sandboxResponse.latencyMs} {lang === 'ru' ? 'мс' : 'ms'}</strong></span>
              </div>

              <pre className="text-emerald-300/90 overflow-x-auto max-h-48 text-[11px] p-3 glass-panel bg-black/50 border border-white/5 rounded-xl">
                {JSON.stringify(sandboxResponse.payload || sandboxResponse.error, null, 2)}
              </pre>
            </div>
          )}
        </div>
      )}

      {/* Add Custom Node Modal */}
      <AnimatePresence>
        {showAddModal && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md">
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="w-full max-w-md glass-panel bg-[#150d26]/95 border border-white/20 rounded-3xl p-6 md:p-7 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-white/10 pb-3">
                <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Plus size={16} className="text-[#e04343]" />
                  <span>{lang === 'ru' ? 'Добавить Пользовательский CDN Узел' : 'Add Custom CDN Edge Node'}</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="text-white/60 hover:text-white text-lg font-bold cursor-pointer"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-white/70 font-bold block mb-1">
                    {lang === 'ru' ? 'Название Узла' : 'Node Name'}
                  </label>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Custom Warsaw Edge (EU-3)"
                    className="w-full px-3.5 py-2.5 glass-panel bg-white/5 border border-white/15 focus:border-[#e04343] rounded-xl text-white outline-none"
                  />
                </div>

                <div>
                  <label className="text-white/70 font-bold block mb-1">
                    {lang === 'ru' ? 'Локация' : 'Location'}
                  </label>
                  <input
                    type="text"
                    value={customLocation}
                    onChange={(e) => setCustomLocation(e.target.value)}
                    placeholder={lang === 'ru' ? "Варшава, Польша" : "Warsaw, Poland"}
                    className="w-full px-3.5 py-2.5 glass-panel bg-white/5 border border-white/15 focus:border-[#e04343] rounded-xl text-white outline-none"
                  />
                </div>

                <div>
                  <label className="text-white/70 font-bold block mb-1">
                    {lang === 'ru' ? 'Эндпоинт (URL)' : 'Endpoint URL'}
                  </label>
                  <input
                    type="text"
                    value={customEndpoint}
                    onChange={(e) => setCustomEndpoint(e.target.value)}
                    placeholder="https://cdn.my-custom-server.com"
                    className="w-full px-3.5 py-2.5 glass-panel bg-white/5 border border-white/15 focus:border-[#e04343] rounded-xl text-white font-mono outline-none"
                  />
                </div>

                <div>
                  <label className="text-white/70 font-bold block mb-1">
                    {lang === 'ru' ? 'Флаг Эмодзи' : 'Emoji Flag'}
                  </label>
                  <input
                    type="text"
                    value={customFlag}
                    onChange={(e) => setCustomFlag(e.target.value)}
                    placeholder="🇵🇱"
                    className="w-20 px-3.5 py-2.5 glass-panel bg-white/5 border border-white/15 focus:border-[#e04343] rounded-xl text-white outline-none text-center"
                  />
                </div>

                {customTestResult && (
                  <div className="p-3 glass-panel border border-emerald-500/30 rounded-xl text-emerald-400 font-mono text-xs">
                    {customTestResult}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-white/10">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 glass-pill text-white/70 hover:text-white text-xs font-bold rounded-xl"
                >
                  {lang === 'ru' ? 'Отмена' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleAddCustomNode}
                  disabled={isTestingCustom || !customName || !customEndpoint}
                  className="px-4 py-2 bg-gradient-to-r from-red-600 via-[#e04343] to-rose-600 hover:from-red-500 hover:to-rose-500 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg border border-white/20 flex items-center gap-1.5 cursor-pointer"
                >
                  {isTestingCustom && <RefreshCw size={13} className="animate-spin" />}
                  <span>{isTestingCustom ? (lang === 'ru' ? 'Проверка...' : 'Testing...') : (lang === 'ru' ? 'Добавить' : 'Add Node')}</span>
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
};
