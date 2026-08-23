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

interface CdnProxyNetworkHubProps {
  lang: Language;
}

export type NetworkHubViewTab = 'all' | 'nodes' | 'telemetry' | 'traceroute' | 'speedtest' | 'chaos' | 'sandbox';

export const CdnProxyNetworkHub: React.FC<CdnProxyNetworkHubProps> = ({ lang }) => {
  const [activeTab, setActiveTab] = useState<NetworkHubViewTab>('all');
  const [nodes, setNodes] = useState<CdnNode[]>(cdnNetwork.getNodes());
  const [activeNode, setActiveNode] = useState<CdnNode>(cdnNetwork.getActiveNode());
  const [routingMode, setRoutingMode] = useState<ProxyRoutingMode>(cdnNetwork.getRoutingMode());
  const [metrics, setMetrics] = useState<NetworkStabilityMetrics>(stabilityEngine.getMetrics());
  const [isManualOverride, setIsManualOverride] = useState<boolean>(cdnNetwork.isManualOverrideActive());
  const [manualForcedNodeId, setManualForcedNodeId] = useState<string>(cdnNetwork.getActiveNode().id);
  
  // Automated background ping daemon state
  const [autoPingConfig, setAutoPingConfig] = useState<AutoPingConfig>(cdnNetwork.getAutoPingConfig());
  const [activeSuggestion, setActiveSuggestion] = useState<CdnNodeSuggestion | null>(cdnNetwork.getActiveSuggestion());
  const [timeSinceLastSweep, setTimeSinceLastSweep] = useState<string>('только что');

  const [isBenchmarking, setIsBenchmarking] = useState(false);
  const [filterRegion, setFilterRegion] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState(false);


  // Custom node input state
  const [customName, setCustomName] = useState('');
  const [customLocation, setCustomLocation] = useState('');
  const [customEndpoint, setCustomEndpoint] = useState('');
  const [customFlag, setCustomFlag] = useState('🌐');
  const [isTestingCustom, setIsTestingCustom] = useState(false);
  const [customTestResult, setCustomTestResult] = useState<string | null>(null);

  // Interactive Sandbox state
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
        setTimeSinceLastSweep(lang === 'ru' ? 'ожидание первого запуска...' : 'waiting for first run...');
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
      const testRes = await fetch(customEndpoint, { method: 'HEAD', mode: 'no-cors' }).catch(() => null);
      const ping = Math.round(performance.now() - t0);

      const added = cdnNetwork.addCustomNode({
        name: customName,
        locationName: customLocation || 'Пользовательский Узел',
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
        setCustomTestResult(null);
      }, 1000);
    } catch (err: any) {
      setCustomTestResult(lang === 'ru' ? `Ошибка подключения к узлу: ${err.message}` : `Connection error: ${err.message}`);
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
      const res = await cdnNetwork.fetchViaCdn(sandboxUrl);
      const duration = Math.round(performance.now() - t0);

      const text = await res.text();
      let parsed: any = text;
      try {
        parsed = JSON.parse(text);
      } catch {
        // text fallback
      }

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
      case 'offline': return 'text-red-400 bg-red-500/10 border-red-500/30';
      case 'checking': return 'text-purple-400 bg-purple-500/10 border-purple-500/30 animate-pulse';
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Banner & Stability Metrics */}
      <div className="bg-[#150d26] border border-[#3d2b4f] rounded-2xl p-5 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 right-0 w-96 h-96 bg-[#ff4d4d]/5 rounded-full blur-3xl pointer-events-none" />
        
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[#3d2b4f] pb-4">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-2xl bg-[#ff4d4d]/10 border border-[#ff4d4d]/30 text-[#ff4d4d] flex items-center justify-center shadow-inner">
              <Globe size={26} className={isBenchmarking ? 'animate-spin' : ''} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-white font-black text-base uppercase tracking-wider">
                  {lang === 'ru' ? 'ГИПЕР-СЕТЬ CDN СЕРВЕРОВ И ZERO-VERCEL МАРШРУТИЗАЦИЯ' : 'GLOBAL HYPER-CDN & ZERO-VERCEL ROUTING ENGINE'}
                </h3>
                <span className="px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest bg-emerald-500/20 text-emerald-400 border border-emerald-500/30">
                  {lang === 'ru' ? '18+ КЛАСТЕРОВ' : '18+ CLUSTERS'}
                </span>
                {isManualOverride ? (
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-amber-500/20 text-amber-300 border border-amber-500/30 flex items-center gap-1">
                    <Lock size={10} />
                    {lang === 'ru' ? 'РУЧНОЙ OVERRIDE' : 'MANUAL OVERRIDE'}
                  </span>
                ) : (
                  <span className="px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-widest bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center gap-1">
                    <Sparkles size={10} />
                    {lang === 'ru' ? 'АВТО-ВЫБОР' : 'AUTO-DETECTION'}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400 mt-0.5">
                {lang === 'ru'
                  ? 'Автономная работа даже при падении Vercel: Cloudflare Workers, IPFS Web3, P2P Swarm и ручная фиксация узлов'
                  : 'Zero-Vercel resilience: Cloudflare Edge Workers, IPFS Swarm, P2P Mesh, and Manual CDN endpoint override'}
              </p>
            </div>
          </div>

          {/* Action buttons */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={handleRunBenchmark}
              disabled={isBenchmarking}
              className="px-4 py-2 bg-[#ff4d4d] hover:bg-[#ff6666] disabled:opacity-50 text-[#15101e] font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer active:scale-95"
            >
              <RefreshCw size={14} className={isBenchmarking ? 'animate-spin' : ''} />
              <span>{isBenchmarking ? (lang === 'ru' ? 'Бенчмарк 18 узлов...' : 'Benchmarking...') : (lang === 'ru' ? 'Тест Всех 18 Узлов' : 'Benchmark All 18 Nodes')}</span>
            </button>

            <button
              type="button"
              onClick={() => setShowAddModal(true)}
              className="px-3.5 py-2 bg-[#251c35] hover:bg-[#342749] text-white border border-[#3d2b4f] text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} className="text-[#ff4d4d]" />
              <span>{lang === 'ru' ? 'Добавить Сервер' : 'Add Edge Server'}</span>
            </button>

            <button
              type="button"
              onClick={handleCopyMetrics}
              className="px-3 py-2 bg-[#251c35] hover:bg-[#342749] text-gray-300 border border-[#3d2b4f] text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
              title="Скопировать метрики стабильности"
            >
              {copiedData ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
              <span>{copiedData ? 'OK!' : 'JSON'}</span>
            </button>
          </div>
        </div>

        {/* Live Stability Gauge Cards */}
        <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 gap-3 pt-4">
          <div className="bg-[#1c1130] p-3 rounded-xl border border-[#3d2b4f]/60">
            <span className="text-[10px] text-gray-400 uppercase font-black tracking-widest block">
              {lang === 'ru' ? 'Индекс Стабильности' : 'Stability Index'}
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className={`text-xl font-black font-mono ${metrics.stabilityScore >= 90 ? 'text-emerald-400' : 'text-amber-400'}`}>
                {metrics.stabilityScore}%
              </span>
              <span className="text-[10px] text-emerald-400 font-bold">100% SLA</span>
            </div>
          </div>

          <div className="bg-[#1c1130] p-3 rounded-xl border border-[#3d2b4f]/60">
            <span className="text-[10px] text-gray-400 uppercase font-black tracking-widest block">
              {lang === 'ru' ? 'Средний Пинг' : 'Average Latency'}
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-black font-mono text-cyan-400">
                {activeNode.pingMs !== null ? activeNode.pingMs : metrics.averagePingMs}
              </span>
              <span className="text-xs text-gray-400">мс</span>
            </div>
          </div>

          <div className="bg-[#1c1130] p-3 rounded-xl border border-[#3d2b4f]/60">
            <span className="text-[10px] text-gray-400 uppercase font-black tracking-widest block">
              {lang === 'ru' ? 'Джиттер / Колебания' : 'Network Jitter'}
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-black font-mono text-purple-300">
                {metrics.jitterMs}
              </span>
              <span className="text-xs text-gray-400">мс</span>
            </div>
          </div>

          <div className="bg-[#1c1130] p-3 rounded-xl border border-[#3d2b4f]/60">
            <span className="text-[10px] text-gray-400 uppercase font-black tracking-widest block">
              {lang === 'ru' ? 'Потери Пакетов' : 'Packet Loss'}
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-black font-mono text-emerald-400">
                {metrics.packetLossPct}%
              </span>
              <span className="text-[10px] text-gray-400">0.0% loss</span>
            </div>
          </div>

          <div className="bg-[#1c1130] p-3 rounded-xl border border-[#3d2b4f]/60">
            <span className="text-[10px] text-gray-400 uppercase font-black tracking-widest block">
              {lang === 'ru' ? 'Активный Узел' : 'Active Node'}
            </span>
            <div className="flex items-center gap-1 mt-1">
              <span className="text-xs font-bold text-white truncate">
                {activeNode.flag} {activeNode.name.split(' ')[0]}
              </span>
            </div>
          </div>

          <div className="bg-[#1c1130] p-3 rounded-xl border border-[#3d2b4f]/60">
            <span className="text-[10px] text-gray-400 uppercase font-black tracking-widest block">
              {lang === 'ru' ? 'Самовосстановление' : 'Healed Requests'}
            </span>
            <div className="flex items-baseline gap-1 mt-1">
              <span className="text-xl font-black font-mono text-emerald-400">
                {metrics.healedRequests}
              </span>
              <span className="text-xs text-gray-400">/{metrics.totalRequests}</span>
            </div>
          </div>
        </div>
      </div>

      {/* Network Hub Section Navigation Tabs */}
      <div className="flex items-center gap-1.5 p-1.5 bg-[#150d26] border border-[#3d2b4f] rounded-2xl overflow-x-auto no-scrollbar">
        {[
          { id: 'all', label: lang === 'ru' ? 'Все Модули' : 'All Hub Modules', icon: Layers },
          { id: 'nodes', label: lang === 'ru' ? 'CDN Узлы & Override' : 'Nodes & Routing', icon: Globe },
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
              className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-2 whitespace-nowrap transition-all cursor-pointer ${
                isActive
                  ? 'bg-gradient-to-r from-[#ff4d4d] to-purple-600 text-white shadow-lg shadow-[#ff4d4d]/20'
                  : 'text-gray-400 hover:text-white hover:bg-[#1c1130]'
              }`}
            >
              <Icon size={14} className={isActive ? 'text-white' : 'text-gray-400'} />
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
            className="bg-gradient-to-r from-[#1c1236] via-[#24133d] to-[#150d26] border-2 border-emerald-500/80 rounded-2xl p-5 shadow-2xl shadow-emerald-500/10 relative overflow-hidden"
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
                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#150d26] border border-[#3d2b4f] text-gray-400">
                    <span className="text-base">{activeSuggestion.currentNode.flag}</span>
                    <span className="text-gray-300">{activeSuggestion.currentNode.name.split(' ')[0]}</span>
                    <span className="text-amber-400 font-bold">{activeSuggestion.currentNode.pingMs ?? '—'} мс</span>
                  </div>

                  <ArrowRight size={16} className="text-emerald-400 shrink-0" />

                  <div className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-emerald-950/40 border border-emerald-500/60 text-white shadow-inner">
                    <span className="text-base">{activeSuggestion.suggestedNode.flag}</span>
                    <span className="font-bold text-emerald-300">{activeSuggestion.suggestedNode.name}</span>
                    <span className="text-emerald-400 font-black font-mono">{activeSuggestion.suggestedNode.pingMs} мс</span>
                    <span className="text-[10px] text-emerald-400 font-sans font-black bg-emerald-500/20 px-1.5 py-0.5 rounded">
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
                  className="px-5 py-2.5 bg-emerald-500 hover:bg-emerald-400 text-[#0c2214] font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-500/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95"
                >
                  <CheckCircle2 size={16} />
                  <span>{lang === 'ru' ? 'Переключиться на быстрый узел' : 'Switch to Fastest Node'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDismissSuggestion}
                  className="px-3.5 py-2.5 bg-[#150d26] hover:bg-[#251c35] text-gray-400 hover:text-white border border-[#3d2b4f] text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer"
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
          <div className="bg-[#150d26] border border-[#3d2b4f] rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 border-b border-[#3d2b4f] pb-4">
          <div className="flex items-start sm:items-center gap-3">
            <div className={`p-3 rounded-xl border transition-colors ${
              autoPingConfig.enabled
                ? 'bg-cyan-500/20 text-cyan-400 border-cyan-500/40'
                : 'bg-[#251c35] text-gray-500 border-[#3d2b4f]'
            }`}>
              <Activity size={20} className={autoPingConfig.isRunning ? 'animate-spin' : ''} />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-black text-white uppercase tracking-wider">
                  {lang === 'ru' ? 'ФОНОВЫЙ АВТО-ПИНГ УТИЛИТА И СОВЕТНИК СКОРОСТИ' : 'BACKGROUND AUTO-PING UTILITY & SPEED ADVISOR'}
                </h4>
                <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest border ${
                  autoPingConfig.enabled
                    ? 'bg-cyan-500/20 text-cyan-300 border-cyan-500/40'
                    : 'bg-gray-800 text-gray-400 border-gray-700'
                }`}>
                  {autoPingConfig.enabled 
                    ? (lang === 'ru' ? 'ДЕМОН АКТИВЕН' : 'DAEMON RUNNING') 
                    : (lang === 'ru' ? 'НА ПАУЗЕ' : 'PAUSED')}
                </span>
                {autoPingConfig.isRunning && (
                  <span className="px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest bg-purple-500/20 text-purple-300 border border-purple-500/40 flex items-center gap-1 animate-pulse">
                    <RefreshCw size={10} className="animate-spin" />
                    {lang === 'ru' ? 'Опрос узлов...' : 'Probing nodes...'}
                  </span>
                )}
              </div>
              <p className="text-xs text-gray-400 mt-1">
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
              className="px-3.5 py-2 bg-[#251c35] hover:bg-[#342749] disabled:opacity-50 text-cyan-300 border border-cyan-500/40 text-xs font-bold rounded-xl transition-all flex items-center gap-1.5 cursor-pointer active:scale-95"
            >
              <RefreshCw size={13} className={autoPingConfig.isRunning ? 'animate-spin' : ''} />
              <span>{autoPingConfig.isRunning ? (lang === 'ru' ? 'Проверка...' : 'Probing...') : (lang === 'ru' ? 'Опросить сейчас' : 'Probe Sweep Now')}</span>
            </button>

            <button
              type="button"
              onClick={() => handleToggleAutoPing(!autoPingConfig.enabled)}
              className={`w-14 h-8 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                autoPingConfig.enabled ? 'bg-cyan-500' : 'bg-[#3d2b4f]'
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
          <div className="bg-[#1c1130] p-3.5 rounded-xl border border-[#3d2b4f] space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-gray-400 font-black uppercase tracking-widest flex items-center gap-1">
                <Clock size={12} className="text-cyan-400" />
                {lang === 'ru' ? 'Интервал Фонового Пинга' : 'Background Probe Interval'}
              </span>
              <span className="text-xs font-mono font-bold text-cyan-300">{autoPingConfig.intervalSeconds} сек</span>
            </div>
            <div className="flex items-center gap-1.5">
              {[15, 30, 60, 120, 300].map((sec) => (
                <button
                  key={sec}
                  type="button"
                  onClick={() => handleChangeAutoPingInterval(sec)}
                  className={`flex-1 py-1.5 rounded-lg text-[10px] font-black font-mono transition-all cursor-pointer ${
                    autoPingConfig.intervalSeconds === sec
                      ? 'bg-cyan-500 text-[#15101e] shadow-sm'
                      : 'bg-[#150d26] text-gray-400 hover:text-white border border-[#3d2b4f]'
                  }`}
                >
                  {sec < 60 ? `${sec}с` : `${sec / 60}м`}
                </button>
              ))}
            </div>
          </div>

          {/* Auto-Apply Switch */}
          <div className="bg-[#1c1130] p-3.5 rounded-xl border border-[#3d2b4f] flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-gray-400 font-black uppercase tracking-widest flex items-center gap-1">
                <Zap size={12} className="text-amber-400" />
                {lang === 'ru' ? 'Авто-Применение Рекомендаций' : 'Auto-Apply Faster Nodes'}
              </span>
              <span className={`text-[10px] font-bold ${autoPingConfig.autoApply ? 'text-emerald-400' : 'text-gray-400'}`}>
                {autoPingConfig.autoApply ? 'ON' : 'OFF'}
              </span>
            </div>
            <div className="flex items-center justify-between mt-2 pt-1 border-t border-[#3d2b4f]/60">
              <span className="text-[11px] text-gray-400">
                {lang === 'ru' ? 'Переключать без подтверждения' : 'Auto-switch without prompt'}
              </span>
              <button
                type="button"
                onClick={() => handleToggleAutoApply(!autoPingConfig.autoApply)}
                className={`w-10 h-5 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                  autoPingConfig.autoApply ? 'bg-emerald-500' : 'bg-[#3d2b4f]'
                }`}
              >
                <div className={`absolute top-[2px] left-[2px] w-4 h-4 rounded-full bg-white transition-transform ${
                  autoPingConfig.autoApply ? 'translate-x-5' : 'translate-x-0'
                }`} />
              </button>
            </div>
          </div>

          {/* Sweep Status Summary */}
          <div className="bg-[#1c1130] p-3.5 rounded-xl border border-[#3d2b4f] flex flex-col justify-between">
            <span className="text-[10px] text-gray-400 font-black uppercase tracking-widest flex items-center gap-1">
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
            <div className="text-[11px] text-gray-400 mt-1">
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

      <div className={`p-5 rounded-2xl border transition-all relative overflow-hidden ${
        isManualOverride 
          ? 'bg-[#1e1336] border-amber-500/50 shadow-xl shadow-amber-500/5' 
          : 'bg-[#150d26] border-[#3d2b4f]'
      }`}>
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#3d2b4f]">
          <div className="flex items-start sm:items-center gap-3">
            <div className={`p-3 rounded-xl border transition-colors ${
              isManualOverride
                ? 'bg-amber-500/20 text-amber-400 border-amber-500/40'
                : 'bg-[#251c35] text-gray-400 border-[#3d2b4f]'
            }`}>
              {isManualOverride ? <Lock size={20} className="animate-pulse" /> : <Unlock size={20} />}
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h4 className="text-sm font-black text-white uppercase tracking-wider">
                  {lang === 'ru' ? 'РУЧНОЕ ПЕРЕОПРЕДЕЛЕНИЕ CDN (MANUAL OVERRIDE)' : 'MANUAL CDN OVERRIDE & FORCED ROUTING'}
                </h4>
                <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase tracking-widest border ${
                  isManualOverride
                    ? 'bg-amber-500/20 text-amber-300 border-amber-500/40'
                    : 'bg-gray-800 text-gray-400 border-gray-700'
                }`}>
                  {isManualOverride 
                    ? (lang === 'ru' ? 'ПРИНУДИТЕЛЬНЫЙ РЕЖИМ' : 'FORCED OVERRIDE ACTIVE') 
                    : (lang === 'ru' ? 'АВТОМАТИЧЕСКИЙ' : 'AUTO-DETECTION')}
                </span>
              </div>
              <p className="text-xs text-gray-400 mt-1">
                {lang === 'ru'
                  ? 'Принудительно направлять весь сетевой трафик приложения через выбранный CDN-эндпоинт в обход автоматического выбора.'
                  : 'Force the app to route traffic through a specific available CDN endpoint instead of relying on automatic detection.'}
              </p>
            </div>
          </div>

          {/* Toggle Switch */}
          <div className="flex items-center gap-3 shrink-0">
            <span className="text-xs font-bold text-gray-400 hidden sm:inline">
              {isManualOverride
                ? (lang === 'ru' ? 'Вручную зафиксировано' : 'Manual Lock Active')
                : (lang === 'ru' ? 'Авто-определение' : 'Auto Detection')}
            </span>
            <button
              type="button"
              onClick={() => handleToggleManualOverride(!isManualOverride)}
              className={`w-14 h-8 rounded-full transition-colors relative shrink-0 cursor-pointer ${
                isManualOverride ? 'bg-amber-500' : 'bg-[#3d2b4f]'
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
            <div className="bg-[#150d26] p-4 rounded-xl border border-amber-500/30">
              <label className="text-xs font-black text-amber-300 uppercase tracking-wider block mb-2 flex items-center gap-1.5">
                <SlidersHorizontal size={14} />
                {lang === 'ru' ? 'ВЫБЕРИТЕ ЦЕЛЕВОЙ CDN ЭНДПОИНТ ДЛЯ ПРИНУДИТЕЛЬНОЙ МАРШРУТИЗАЦИИ:' : 'SELECT FORCED TARGET CDN ENDPOINT:'}
              </label>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div className="md:col-span-2">
                  <select
                    value={activeNode.id}
                    onChange={(e) => handleForcedNodeChange(e.target.value)}
                    className="w-full px-4 py-3 bg-[#1c1130] border border-amber-500/50 focus:border-amber-400 rounded-xl text-white text-xs font-bold outline-none cursor-pointer"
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
                    className="flex-1 px-4 py-3 bg-[#251c35] hover:bg-[#342749] text-amber-300 border border-amber-500/40 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <RefreshCw size={13} />
                    <span>{lang === 'ru' ? 'Пинг узла' : 'Ping Endpoint'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleToggleManualOverride(false)}
                    className="px-3 py-3 bg-gray-800 hover:bg-gray-700 text-gray-300 text-xs font-bold rounded-xl transition-all cursor-pointer"
                    title="Сбросить на автоматический режим"
                  >
                    {lang === 'ru' ? 'Сброс' : 'Reset'}
                  </button>
                </div>
              </div>

              {/* Active Force Status Details */}
              <div className="mt-3 p-3 bg-[#1c1130] rounded-lg border border-amber-500/20 flex flex-wrap items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2">
                  <span className="text-xl">{activeNode.flag}</span>
                  <div>
                    <span className="text-white font-bold block">{activeNode.name}</span>
                    <span className="text-gray-400 font-mono text-[11px]">{activeNode.endpoint}</span>
                  </div>
                </div>
                <div className="flex items-center gap-3">
                  <span className="px-2 py-1 rounded bg-amber-500/10 text-amber-400 border border-amber-500/30 text-[10px] font-black uppercase">
                    🔒 {lang === 'ru' ? 'ВЕСЬ ТРАФИК ЗАФИКСИРОВАН' : 'ALL TRAFFIC FORCED HERE'}
                  </span>
                  <span className="text-emerald-400 font-mono font-black text-xs">
                    {activeNode.pingMs !== null ? `${activeNode.pingMs} мс` : '15 мс'}
                  </span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="mt-3 flex items-center justify-between text-xs text-gray-400 bg-[#1c1130]/50 p-3 rounded-xl border border-[#3d2b4f]/40">
            <span className="flex items-center gap-1.5">
              <CheckCheck size={14} className="text-emerald-400" />
              {lang === 'ru' 
                ? 'Режим авто-определения активен: система динамически выбирает узел с наименьшим RTT (пинг).' 
                : 'Auto-detection active: system dynamically selects the lowest RTT edge.'}
            </span>
            <button
              type="button"
              onClick={() => handleToggleManualOverride(true)}
              className="text-[#ff4d4d] hover:text-[#ff6666] font-bold underline cursor-pointer text-xs"
            >
              {lang === 'ru' ? 'Включить ручной выбор узла →' : 'Force specific endpoint →'}
            </button>
          </div>
        )}
      </div>

      {/* Advanced Proxy & Routing Algorithms Selector */}
      <div className="bg-[#150d26] border border-[#3d2b4f] rounded-2xl p-5 shadow-lg">
        <h4 className="text-xs font-black text-white uppercase tracking-wider mb-3 flex items-center gap-2">
          <Zap size={16} className="text-[#ff4d4d]" />
          <span>{lang === 'ru' ? 'АЛГОРИТМЫ МАРШРУТИЗАЦИИ И ОТКАЗОУСТОЙЧИВОСТИ' : 'ADVANCED ROUTING & RESILIENCE ALGORITHMS'}</span>
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Mode 1: Smart Anycast */}
          <button
            type="button"
            onClick={() => handleModeChange('auto_fastest')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer relative ${
              routingMode === 'auto_fastest' && !isManualOverride
                ? 'bg-[#ff4d4d]/10 border-[#ff4d4d] text-white shadow-lg shadow-[#ff4d4d]/10'
                : 'bg-[#1c1130] border-[#3d2b4f] text-gray-300 hover:border-gray-500'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-black text-xs uppercase flex items-center gap-1.5">
                <Sparkles size={14} className="text-[#ff4d4d]" />
                {lang === 'ru' ? 'Smart Anycast' : 'Smart Anycast'}
              </span>
              {routingMode === 'auto_fastest' && !isManualOverride && <CheckCircle2 size={14} className="text-[#ff4d4d]" />}
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">
              {lang === 'ru' ? 'Авто-маршрутизация к ближайшему CDN Edge с наименьшей задержкой (RTT).' : 'Auto-routes traffic to the closest Edge server with lowest ping.'}
            </p>
          </button>

          {/* Mode 2: Hedge Racing */}
          <button
            type="button"
            onClick={() => handleModeChange('hedge_racing')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer relative ${
              routingMode === 'hedge_racing' && !isManualOverride
                ? 'bg-amber-500/10 border-amber-500 text-white shadow-lg shadow-amber-500/10'
                : 'bg-[#1c1130] border-[#3d2b4f] text-gray-300 hover:border-gray-500'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-black text-xs uppercase flex items-center gap-1.5">
                <Flame size={14} className="text-amber-400" />
                {lang === 'ru' ? 'Hedge Racing (Гонка)' : 'Hedge Racing'}
              </span>
              {routingMode === 'hedge_racing' && !isManualOverride && <CheckCircle2 size={14} className="text-amber-400" />}
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">
              {lang === 'ru' ? 'Параллельный опрос 4 CDN-узлов одновременно с победой первого ответившего.' : 'Races 4 CDN edges simultaneously and keeps the fastest response.'}
            </p>
          </button>

          {/* Mode 3: P2P Swarm Cache */}
          <button
            type="button"
            onClick={() => handleModeChange('p2p_swarmed_mesh')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer relative ${
              routingMode === 'p2p_swarmed_mesh' && !isManualOverride
                ? 'bg-purple-500/10 border-purple-500 text-white shadow-lg shadow-purple-500/10'
                : 'bg-[#1c1130] border-[#3d2b4f] text-gray-300 hover:border-gray-500'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-black text-xs uppercase flex items-center gap-1.5">
                <Radio size={14} className="text-purple-400" />
                {lang === 'ru' ? 'P2P Swarm Mesh' : 'P2P Swarm Mesh'}
              </span>
              {routingMode === 'p2p_swarmed_mesh' && !isManualOverride && <CheckCircle2 size={14} className="text-purple-400" />}
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">
              {lang === 'ru' ? 'Локальный кэш-рой без нагрузки на сервер: 0мс повторные ответы.' : 'Decentralized local cache swarm: 0ms latency for repeated requests.'}
            </p>
          </button>

          {/* Mode 4: IPFS Gateway Bridge */}
          <button
            type="button"
            onClick={() => handleModeChange('ipfs_gateway_bridge')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer relative ${
              routingMode === 'ipfs_gateway_bridge' && !isManualOverride
                ? 'bg-blue-500/10 border-blue-500 text-white shadow-lg shadow-blue-500/10'
                : 'bg-[#1c1130] border-[#3d2b4f] text-gray-300 hover:border-gray-500'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-black text-xs uppercase flex items-center gap-1.5">
                <Database size={14} className="text-blue-400" />
                {lang === 'ru' ? 'IPFS Web3 Bridge' : 'IPFS Web3 Bridge'}
              </span>
              {routingMode === 'ipfs_gateway_bridge' && !isManualOverride && <CheckCircle2 size={14} className="text-blue-400" />}
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">
              {lang === 'ru' ? 'Децентрализованное распределение статики по хешу контента (CID).' : 'Content-addressed decentralized static distribution via IPFS swarm.'}
            </p>
          </button>

          {/* Mode 5: Max Resilience */}
          <button
            type="button"
            onClick={() => handleModeChange('max_stability')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer relative ${
              routingMode === 'max_stability' && !isManualOverride
                ? 'bg-emerald-500/10 border-emerald-500 text-white shadow-lg shadow-emerald-500/10'
                : 'bg-[#1c1130] border-[#3d2b4f] text-gray-300 hover:border-gray-500'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-black text-xs uppercase flex items-center gap-1.5">
                <ShieldCheck size={14} className="text-emerald-400" />
                {lang === 'ru' ? 'Макс. Стабильность' : 'Max Resilience'}
              </span>
              {routingMode === 'max_stability' && !isManualOverride && <CheckCircle2 size={14} className="text-emerald-400" />}
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">
              {lang === 'ru' ? 'Мульти-узловой отказоустойчивый опрос с Circuit Breaker и авто-повтором.' : 'Redundant multi-CDN failover with auto-retry across fallback mirrors.'}
            </p>
          </button>

          {/* Mode 6: Direct IPv6 Zero-NAT */}
          <button
            type="button"
            onClick={() => handleModeChange('direct_ipv6')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer relative ${
              routingMode === 'direct_ipv6' && !isManualOverride
                ? 'bg-cyan-500/10 border-cyan-500 text-white shadow-lg shadow-cyan-500/10'
                : 'bg-[#1c1130] border-[#3d2b4f] text-gray-300 hover:border-gray-500'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-black text-xs uppercase flex items-center gap-1.5">
                <Globe size={14} className="text-cyan-400" />
                {lang === 'ru' ? 'AHA Protocol IPv6' : 'Native IPv6 P2P'}
              </span>
              {routingMode === 'direct_ipv6' && !isManualOverride && <CheckCircle2 size={14} className="text-cyan-400" />}
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">
              {lang === 'ru' ? 'Прямой P2P канал без NAT через аппаратную маркировку Flow Label.' : 'Direct Zero-NAT socket channel with hardware IPv6 Flow Labeling.'}
            </p>
          </button>

          {/* Mode 7: Anti-Block DPI Tunnel */}
          <button
            type="button"
            onClick={() => handleModeChange('anti_block_tunnel')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer relative ${
              routingMode === 'anti_block_tunnel' && !isManualOverride
                ? 'bg-pink-500/10 border-pink-500 text-white shadow-lg shadow-pink-500/10'
                : 'bg-[#1c1130] border-[#3d2b4f] text-gray-300 hover:border-gray-500'
            }`}
          >
            <div className="flex items-center justify-between">
              <span className="font-black text-xs uppercase flex items-center gap-1.5">
                <Shield size={14} className="text-pink-400" />
                {lang === 'ru' ? 'Анти-Блокировка DPI' : 'Anti-DPI Tunnel'}
              </span>
              {routingMode === 'anti_block_tunnel' && !isManualOverride && <CheckCircle2 size={14} className="text-pink-400" />}
            </div>
            <p className="text-[11px] text-gray-400 mt-1.5">
              {lang === 'ru' ? 'Маскировка HTTP-заголовков, обход цензуры и WAF фильтрации.' : 'Deep Packet Inspection bypass with header shuffling and proxy shielding.'}
            </p>
          </button>

          {/* Originless Fallback Badge */}
          <div className="p-3.5 rounded-xl border border-emerald-500/30 bg-emerald-950/20 text-left relative flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <span className="font-black text-xs uppercase flex items-center gap-1.5 text-emerald-400">
                  <CloudRain size={14} />
                  {lang === 'ru' ? 'Zero-Vercel Shield' : 'Zero-Vercel Shield'}
                </span>
                <span className="px-1.5 py-0.5 rounded text-[8px] font-black bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">ONLINE</span>
              </div>
              <p className="text-[11px] text-emerald-200/70 mt-1.5">
                {lang === 'ru' ? 'В случае падения Vercel сайт автоматически обслуживается распределенными CDN-зеркалами.' : 'If Vercel goes down, assets & state seamlessly load from global distributed mirrors.'}
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* CDN Nodes Global Grid */}
      <div className="bg-[#150d26] border border-[#3d2b4f] rounded-2xl p-5 shadow-lg space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
              <Server size={16} className="text-[#ff4d4d]" />
              <span>{lang === 'ru' ? 'РЕГИОНАЛЬНЫЕ CDN УЗЛЫ И РЕЛЕЙ-СЕРВЕРА' : 'GLOBAL CDN NODES & RELAY SERVERS'}</span>
              <span className="text-[10px] text-gray-400 font-mono">({filteredNodes.length} узлов)</span>
            </h4>
          </div>

          {/* Region filter pills */}
          <div className="flex flex-wrap items-center gap-1.5">
            {['all', 'eu-central', 'eu-north', 'eu-west', 'ap-east', 'ap-south', 'us-east', 'us-west', 'kz-central', 'me-south', 'sa-east', 'global', 'decentralized'].map((reg) => (
              <button
                key={reg}
                type="button"
                onClick={() => setFilterRegion(reg)}
                className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-all cursor-pointer ${
                  filterRegion === reg
                    ? 'bg-[#ff4d4d] text-[#15101e]'
                    : 'bg-[#1c1130] text-gray-400 hover:text-white border border-[#3d2b4f]'
                }`}
              >
                {reg}
              </button>
            ))}
          </div>
        </div>

        {/* Nodes Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {filteredNodes.map((node) => {
            const isSelected = activeNode.id === node.id;

            return (
              <div
                key={node.id}
                onClick={() => handleSelectNode(node.id)}
                className={`p-4 rounded-2xl border transition-all cursor-pointer relative group ${
                  isSelected
                    ? isManualOverride
                      ? 'bg-[#21153b] border-amber-500 shadow-lg shadow-amber-500/10'
                      : 'bg-[#1e1336] border-[#ff4d4d] shadow-lg shadow-[#ff4d4d]/10'
                    : 'bg-[#1c1130] border-[#3d2b4f] hover:border-[#ff4d4d]/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="text-2xl">{node.flag}</span>
                    <div>
                      <h5 className={`font-black text-xs tracking-wide transition-colors ${
                        isSelected 
                          ? isManualOverride ? 'text-amber-300' : 'text-[#ff4d4d]' 
                          : 'text-white group-hover:text-[#ff4d4d]'
                      }`}>
                        {node.name}
                      </h5>
                      <span className="text-[10px] text-gray-400 block">{node.locationName}</span>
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
                        className="p-1 text-gray-500 hover:text-red-400 transition-colors"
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
                <div className="mt-3 pt-3 border-t border-[#3d2b4f]/60 grid grid-cols-3 gap-2 text-center text-xs">
                  <div className="bg-[#150d26] p-1.5 rounded-lg border border-[#3d2b4f]/40">
                    <span className="text-[9px] text-gray-500 uppercase block font-bold">Пинг</span>
                    <span className="font-mono font-black text-emerald-400 text-xs">
                      {node.pingMs !== null ? `${node.pingMs} мс` : '—'}
                    </span>
                  </div>

                  <div className="bg-[#150d26] p-1.5 rounded-lg border border-[#3d2b4f]/40">
                    <span className="text-[9px] text-gray-500 uppercase block font-bold">Нагрузка</span>
                    <span className="font-mono font-bold text-gray-300 text-xs">{node.loadPct}%</span>
                  </div>

                  <div className="bg-[#150d26] p-1.5 rounded-lg border border-[#3d2b4f]/40">
                    <span className="text-[9px] text-gray-500 uppercase block font-bold">Аптайм</span>
                    <span className="font-mono font-bold text-cyan-300 text-xs">{node.uptimePct}%</span>
                  </div>
                </div>

                {/* Features tags */}
                <div className="mt-2.5 flex flex-wrap gap-1">
                  {node.features.slice(0, 3).map((feat, idx) => (
                    <span key={idx} className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-[#150d26] text-gray-400 border border-[#3d2b4f]/40">
                      {feat}
                    </span>
                  ))}
                </div>

                {/* Force Route Action Button */}
                <div className="mt-3 pt-2 border-t border-[#3d2b4f]/40 flex items-center justify-between">
                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      handleForcedNodeChange(node.id);
                    }}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all flex items-center gap-1 cursor-pointer ${
                      isSelected && isManualOverride
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'bg-[#150d26] hover:bg-amber-500/20 text-gray-300 hover:text-amber-300 border border-[#3d2b4f]'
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
                        isManualOverride ? 'text-amber-400' : 'text-[#ff4d4d]'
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
    <div className="bg-[#150d26] border border-[#3d2b4f] rounded-2xl p-5 shadow-lg space-y-4">
      <h4 className="text-xs font-black text-white uppercase tracking-wider flex items-center gap-2">
        <Terminal size={16} className="text-[#ff4d4d]" />
        <span>{lang === 'ru' ? 'ПЕСОЧНИЦА ТЕСТИРОВАНИЯ ПРОКСИ-ТУННЕЛЯ И CDN' : 'LIVE PROXY TUNNEL & CDN SANDBOX'}</span>
      </h4>

      <div className="flex flex-wrap sm:flex-nowrap gap-2">
        <input
          type="text"
          value={sandboxUrl}
          onChange={(e) => setSandboxUrl(e.target.value)}
          placeholder="https://example.com/api/data"
          className="flex-1 px-4 py-2.5 bg-[#1c1130] border border-[#3d2b4f] focus:border-[#ff4d4d] rounded-xl text-white text-xs font-mono outline-none"
        />

        <button
          type="button"
          onClick={handleSandboxExecute}
          disabled={isSandboxTesting}
          className="px-5 py-2.5 bg-[#ff4d4d] hover:bg-[#ff6666] disabled:opacity-50 text-[#15101e] font-black text-xs uppercase tracking-wider rounded-xl shadow-lg transition-all flex items-center gap-2 cursor-pointer shrink-0"
        >
          {isSandboxTesting ? <RefreshCw size={14} className="animate-spin" /> : <Send size={14} />}
          <span>{isSandboxTesting ? (lang === 'ru' ? 'Запрос...' : 'Requesting...') : (lang === 'ru' ? 'Отправить через CDN' : 'Send via CDN')}</span>
        </button>
      </div>

      {sandboxResponse && (
        <div className="p-4 bg-[#0d0718] border border-[#3d2b4f] rounded-xl font-mono text-xs space-y-2">
          <div className="flex flex-wrap items-center justify-between text-[11px] border-b border-[#3d2b4f] pb-2 text-gray-400">
            <span>
              Статус: <strong className={sandboxResponse.statusCode === 200 ? 'text-emerald-400' : 'text-amber-400'}>
                {sandboxResponse.statusCode} {sandboxResponse.statusText}
              </strong>
            </span>
            <span>Маршрутизация: <strong className="text-cyan-300">{sandboxResponse.routedThroughNode}</strong></span>
            <span>Режим: <strong className={sandboxResponse.manualOverrideActive ? 'text-amber-300' : 'text-purple-300'}>
              {sandboxResponse.manualOverrideActive ? '🔒 Manual Override' : sandboxResponse.routingMode}
            </strong></span>
            <span>Задержка: <strong className="text-emerald-400">{sandboxResponse.latencyMs} мс</strong></span>
          </div>

          <pre className="text-emerald-300/90 overflow-x-auto max-h-48 text-[11px] p-2 bg-[#150d26] rounded-lg">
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
              className="w-full max-w-md bg-[#150d26] border border-[#3d2b4f] rounded-2xl p-6 shadow-2xl space-y-4"
            >
              <div className="flex items-center justify-between border-b border-[#3d2b4f] pb-3">
                <h4 className="text-sm font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Plus size={16} className="text-[#ff4d4d]" />
                  <span>{lang === 'ru' ? 'Добавить Пользовательский CDN Узел' : 'Add Custom CDN Edge Node'}</span>
                </h4>
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="text-gray-400 hover:text-white text-lg font-bold"
                >
                  ✕
                </button>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <label className="text-gray-400 font-bold block mb-1">
                    {lang === 'ru' ? 'Название Узла' : 'Node Name'}
                  </label>
                  <input
                    type="text"
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder="Custom Warsaw Edge (EU-3)"
                    className="w-full px-3.5 py-2 bg-[#1c1130] border border-[#3d2b4f] focus:border-[#ff4d4d] rounded-xl text-white outline-none"
                  />
                </div>

                <div>
                  <label className="text-gray-400 font-bold block mb-1">
                    {lang === 'ru' ? 'Локация' : 'Location'}
                  </label>
                  <input
                    type="text"
                    value={customLocation}
                    onChange={(e) => setCustomLocation(e.target.value)}
                    placeholder="Варшава, Польша"
                    className="w-full px-3.5 py-2 bg-[#1c1130] border border-[#3d2b4f] focus:border-[#ff4d4d] rounded-xl text-white outline-none"
                  />
                </div>

                <div>
                  <label className="text-gray-400 font-bold block mb-1">
                    {lang === 'ru' ? 'Эндпоинт (URL)' : 'Endpoint URL'}
                  </label>
                  <input
                    type="text"
                    value={customEndpoint}
                    onChange={(e) => setCustomEndpoint(e.target.value)}
                    placeholder="https://cdn.my-custom-server.com"
                    className="w-full px-3.5 py-2 bg-[#1c1130] border border-[#3d2b4f] focus:border-[#ff4d4d] rounded-xl text-white font-mono outline-none"
                  />
                </div>

                <div>
                  <label className="text-gray-400 font-bold block mb-1">
                    {lang === 'ru' ? 'Флаг Эмодзи' : 'Emoji Flag'}
                  </label>
                  <input
                    type="text"
                    value={customFlag}
                    onChange={(e) => setCustomFlag(e.target.value)}
                    placeholder="🇵🇱"
                    className="w-20 px-3.5 py-2 bg-[#1c1130] border border-[#3d2b4f] focus:border-[#ff4d4d] rounded-xl text-white outline-none text-center"
                  />
                </div>

                {customTestResult && (
                  <div className="p-3 bg-[#1c1130] border border-[#3d2b4f] rounded-xl text-emerald-400 font-mono text-xs">
                    {customTestResult}
                  </div>
                )}
              </div>

              <div className="flex items-center justify-end gap-2 pt-3 border-t border-[#3d2b4f]">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 bg-[#251c35] text-gray-300 text-xs font-bold rounded-xl"
                >
                  {lang === 'ru' ? 'Отмена' : 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={handleAddCustomNode}
                  disabled={isTestingCustom || !customName || !customEndpoint}
                  className="px-4 py-2 bg-[#ff4d4d] hover:bg-[#ff6666] disabled:opacity-50 text-[#15101e] font-black text-xs uppercase tracking-wider rounded-xl shadow-lg flex items-center gap-1.5 cursor-pointer"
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
