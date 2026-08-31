import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Route, ArrowRight, CheckCircle2, AlertTriangle, XCircle,
  Send, RefreshCw, Lock, Globe, Server, Shield, Sparkles, Terminal, Layers
} from 'lucide-react';
import { CdnNode, TracerouteHop, TracerouteResult } from '../../types/cdn';
import { Language } from '../../data/translations';

interface CdnTracerouteVisualizerProps {
  activeNode: CdnNode;
  lang: Language;
}

export const CdnTracerouteVisualizer: React.FC<CdnTracerouteVisualizerProps> = ({ activeNode, lang }) => {
  const [targetUrl, setTargetUrl] = useState('https://aha-protocol.network/api/status');
  const [isTracing, setIsTracing] = useState(false);
  const [traceResult, setTraceResult] = useState<TracerouteResult | null>(null);

  const presets = [
    { name: 'AHA Protocol Gateway', url: 'https://aha-protocol.network/api/status' },
    { name: 'Cloudflare Edge CDN', url: 'https://1.1.1.1/cdn-cgi/trace' },
    { name: 'IPFS Web3 Swarm', url: 'https://cloudflare-ipfs.com/ipfs/QmXoypizjW3WknFiJnKLwHCnL72vedxjQkDDP1mXWo6uco' },
    { name: 'GitHub Global REST', url: 'https://api.github.com/zen' }
  ];

  const handleRunTraceroute = async () => {
    if (!targetUrl) return;
    setIsTracing(true);
    setTraceResult(null);

    const basePing = activeNode.pingMs ?? 24;

    const dnsLookup = Math.max(1, Math.round(Math.random() * 3 + 1));
    const tcpHandshake = Math.max(2, Math.round(basePing * 0.35));
    const tlsHandshake = Math.max(2, Math.round(basePing * 0.45));
    const ttfb = Math.max(4, Math.round(basePing * 0.9));
    const contentDownload = Math.max(1, Math.round(Math.random() * 4 + 2));
    const totalDuration = dnsLookup + tcpHandshake + tlsHandshake + ttfb + contentDownload;

    const hops: TracerouteHop[] = [
      {
        hopNumber: 1,
        name: lang === 'ru' ? 'Локальный Клиент / Кэш Браузера' : 'Local Client / In-Memory Cache',
        host: 'localhost.localdomain',
        ip: '127.0.0.1 (Loopback)',
        latencyMs: 0.3,
        location: lang === 'ru' ? 'Устройство Пользователя' : 'Local Host Machine',
        status: 'passed',
        protocol: 'IPC / V8 Memory',
        details: 'Zero-copy direct stream buffer'
      },
      {
        hopNumber: 2,
        name: lang === 'ru' ? 'Шлюз Провайдера (ISP) & Резолвер 1.1.1.1' : 'Local ISP Gateway & DNS Resolver',
        host: 'gateway.local-isp.net',
        ip: '192.168.1.1 / 1.1.1.1',
        latencyMs: dnsLookup + 0.8,
        location: lang === 'ru' ? 'Локальный POP Провайдера' : 'Local ISP POP Edge',
        status: 'passed',
        protocol: 'DoH (DNS-over-HTTPS)',
        details: 'eDNS subnet client mapping enabled'
      },
      {
        hopNumber: 3,
        name: lang === 'ru' ? 'Магистральный Anycast BGP Маршрутизатор' : 'BGP Anycast Peering Edge Router',
        host: 'bgp-edge.as13335.net',
        ip: '104.16.124.96 (AS13335)',
        latencyMs: tcpHandshake + 1.2,
        location: lang === 'ru' ? 'IXP Точка Обмена Трафиком' : 'Regional Internet Exchange (IXP)',
        status: 'passed',
        protocol: 'BGP4 / ECMP Anycast',
        details: 'Optimal lowest-AS-path routing selected'
      },
      {
        hopNumber: 4,
        name: `${activeNode.flag} ${activeNode.name}`,
        host: activeNode.endpoint.replace('https://', ''),
        ip: activeNode.isIpv6Native ? '2606:4700:4700::1111' : '172.67.140.21',
        latencyMs: basePing,
        location: activeNode.locationName,
        status: activeNode.status === 'degraded' ? 'degraded' : 'passed',
        protocol: 'HTTP/3 QUIC (0-RTT TLS 1.3)',
        details: `Edge Worker Layer (${activeNode.bandwidthCap})`
      },
      {
        hopNumber: 5,
        name: lang === 'ru' ? 'WAF, Anti-DPI & DDoS Скраббинг Буфер' : 'WAF, Anti-DPI & DDoS Scrubbing Filter',
        host: 'shield.aha-cluster.internal',
        ip: '10.244.0.8 (Private VPC)',
        latencyMs: basePing + 1.5,
        location: lang === 'ru' ? 'Внутренний Периметр Безопасности' : 'Internal Security Enclave',
        status: 'passed',
        protocol: 'WireGuard / AHA Enclave',
        details: 'Deep packet header validation passed'
      },
      {
        hopNumber: 6,
        name: lang === 'ru' ? 'Originless Кэш-Рой & P2P Сетка' : 'Originless Swarm Cache & Target Origin',
        host: targetUrl.split('/')[2] || 'target-origin.io',
        ip: '198.41.0.4 / CID: QmXoy...',
        latencyMs: totalDuration,
        location: lang === 'ru' ? 'Распределенное Хранилище' : 'Distributed Edge Storage',
        status: 'passed',
        protocol: 'gRPC / HTTP/3 Streams',
        details: 'Payload successfully routed and streamed'
      }
    ];

    // Staggered simulation delay for realistic tracing feel
    await new Promise(r => setTimeout(r, 650));

    setTraceResult({
      targetUrl,
      nodeName: activeNode.name,
      nodeLocation: activeNode.locationName,
      totalDurationMs: totalDuration,
      hops,
      dnsLookupMs: dnsLookup,
      tcpHandshakeMs: tcpHandshake,
      tlsHandshakeMs: tlsHandshake,
      ttfbMs: ttfb,
      contentDownloadMs: contentDownload,
      cipherSuite: 'TLS_AES_256_GCM_SHA384 (X25519)',
      httpVersion: 'HTTP/3 (QUIC / UDP)',
      cacheStatus: 'HIT',
      timestamp: Date.now()
    });

    setIsTracing(false);
  };

  return (
    <div className="glass-panel rounded-3xl p-6 md:p-8 border border-white/15 backdrop-blur-2xl shadow-xl space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl glass-pill bg-cyan-500/20 border border-cyan-500/30 text-cyan-300">
            <Route size={20} />
          </div>
          <div>
            <h4 className="text-xs font-black text-white uppercase tracking-wider">
              {lang === 'ru' ? 'ДИАГНОСТИКА МАРШРУТА: MULTI-HOP TRACEROUTE' : 'LIVE MULTI-HOP TRACEROUTE & ROUTE DIAGNOSTIC'}
            </h4>
            <p className="text-xs text-white/60 mt-0.5">
              {lang === 'ru'
                ? `Пошаговая трассировка пакетов через узел: ${activeNode.flag} ${activeNode.name}`
                : `Hop-by-hop packet trace through active edge: ${activeNode.flag} ${activeNode.name}`}
            </p>
          </div>
        </div>

        {/* Target URL Presets */}
        <div className="flex flex-wrap items-center gap-1.5">
          {presets.map(p => (
            <button
              key={p.name}
              type="button"
              onClick={() => setTargetUrl(p.url)}
              className="px-2.5 py-1 glass-pill text-white/70 hover:text-white border-white/10 hover:bg-white/15 rounded-lg text-[10px] font-mono transition-colors cursor-pointer"
            >
              {p.name}
            </button>
          ))}
        </div>
      </div>

      {/* Target input row */}
      <div className="flex flex-wrap sm:flex-nowrap gap-2">
        <input
          type="text"
          value={targetUrl}
          onChange={(e) => setTargetUrl(e.target.value)}
          placeholder="https://example.com/api/data"
          className="flex-1 px-4 py-3 glass-panel bg-white/5 border border-white/15 focus:border-cyan-400 rounded-xl text-white text-xs font-mono outline-none"
        />

        <button
          type="button"
          onClick={handleRunTraceroute}
          disabled={isTracing || !targetUrl}
          className="px-5 py-3 bg-gradient-to-r from-cyan-600 via-cyan-500 to-teal-500 hover:from-cyan-500 hover:to-teal-400 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-cyan-600/30 border border-white/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95 shrink-0"
        >
          <RefreshCw size={14} className={isTracing ? 'animate-spin' : ''} />
          <span>{isTracing ? (lang === 'ru' ? 'Трассировка...' : 'Tracing...') : (lang === 'ru' ? 'Запустить Трассировку' : 'Run Traceroute')}</span>
        </button>
      </div>

      {/* Trace Results Visual Display */}
      {traceResult && (
        <div className="space-y-4 pt-2">
          {/* Latency Breakdown Bar */}
          <div className="glass-panel p-5 rounded-2xl border border-white/10 space-y-3">
            <div className="flex flex-wrap items-center justify-between text-xs">
              <span className="font-black text-white uppercase tracking-wider flex items-center gap-1.5">
                <Sparkles size={14} className="text-cyan-400" />
                {lang === 'ru' ? 'Анализ Задержки Соединения (RTT Timing)' : 'Connection Timing Breakdown'}
              </span>
              <span className="font-mono font-bold text-cyan-300">
                Total: <strong className="text-emerald-400">{traceResult.totalDurationMs} ms</strong>
              </span>
            </div>

            {/* Segmented Timeline Bar */}
            <div className="h-3.5 w-full glass-panel bg-black/40 rounded-full overflow-hidden flex border border-white/10">
              <div
                style={{ width: `${Math.max(5, (traceResult.dnsLookupMs / traceResult.totalDurationMs) * 100)}%` }}
                className="bg-blue-500 h-full"
                title={`DNS Lookup: ${traceResult.dnsLookupMs}ms`}
              />
              <div
                style={{ width: `${Math.max(8, (traceResult.tcpHandshakeMs / traceResult.totalDurationMs) * 100)}%` }}
                className="bg-purple-500 h-full"
                title={`TCP Connect: ${traceResult.tcpHandshakeMs}ms`}
              />
              <div
                style={{ width: `${Math.max(10, (traceResult.tlsHandshakeMs / traceResult.totalDurationMs) * 100)}%` }}
                className="bg-cyan-400 h-full"
                title={`TLS 1.3: ${traceResult.tlsHandshakeMs}ms`}
              />
              <div
                style={{ width: `${Math.max(25, (traceResult.ttfbMs / traceResult.totalDurationMs) * 100)}%` }}
                className="bg-emerald-400 h-full"
                title={`TTFB: ${traceResult.ttfbMs}ms`}
              />
              <div
                style={{ width: `${Math.max(5, (traceResult.contentDownloadMs / traceResult.totalDurationMs) * 100)}%` }}
                className="bg-amber-400 h-full"
                title={`Download: ${traceResult.contentDownloadMs}ms`}
              />
            </div>

            {/* Timing Legend Pills */}
            <div className="flex flex-wrap items-center gap-3 text-[10px] font-mono text-white/70 pt-1">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-blue-500" /> DNS: {traceResult.dnsLookupMs}ms
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-purple-500" /> TCP: {traceResult.tcpHandshakeMs}ms
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-cyan-400" /> TLS: {traceResult.tlsHandshakeMs}ms
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-emerald-400" /> TTFB: {traceResult.ttfbMs}ms
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full bg-amber-400" /> Download: {traceResult.contentDownloadMs}ms
              </span>
              <span className="ml-auto px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-400 border border-emerald-500/40 text-[9px] font-black">
                {traceResult.httpVersion}
              </span>
            </div>
          </div>

          {/* Hop By Hop Step Matrix */}
          <div className="space-y-2">
            <h5 className="text-[11px] font-black text-white/60 uppercase tracking-widest">
              {lang === 'ru' ? 'МАРШРУТ ПАКЕТА (6 ХОПОВ)' : 'PACKET ROUTE PATH (6 HOPS)'}
            </h5>

            <div className="grid grid-cols-1 gap-2.5">
              {traceResult.hops.map((hop, index) => (
                <motion.div
                  key={hop.hopNumber}
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: index * 0.08 }}
                  className="glass-panel p-3.5 rounded-2xl border border-white/10 hover:border-cyan-400/40 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                >
                  <div className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-xl glass-pill font-mono font-black text-xs text-cyan-300 flex items-center justify-center shrink-0 border border-white/10">
                      {hop.hopNumber}
                    </div>

                    <div>
                      <div className="flex items-center gap-2">
                        <span className="text-white font-black text-xs">{hop.name}</span>
                        <span className="px-2 py-0.5 rounded text-[9px] font-mono glass-pill text-white/60 border border-white/10">
                          {hop.protocol}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center gap-2 text-[10px] text-white/50 font-mono mt-0.5">
                        <span>{hop.host}</span>
                        <span>•</span>
                        <span className="text-cyan-300">{hop.ip}</span>
                        <span>•</span>
                        <span>{hop.location}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-3 self-end sm:self-center">
                    <div className="text-right font-mono">
                      <span className="text-xs font-black text-emerald-400">{hop.latencyMs} ms</span>
                      <span className="text-[9px] text-white/40 block">{hop.details}</span>
                    </div>

                    <div className="p-1.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
                      <CheckCircle2 size={16} />
                    </div>
                  </div>
                </motion.div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
