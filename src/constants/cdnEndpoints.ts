import { CdnNode } from '../types/cdn';

export const DEFAULT_CDN_NODES: CdnNode[] = [
  // 1. Europe Central
  {
    id: 'node-eu-central',
    name: 'Frankfurt Hyper-Edge (EU-1)',
    locationName: 'Франкфурт, Германия',
    flag: '🇩🇪',
    region: 'eu-central',
    type: 'edge',
    endpoint: 'https://eu-central.aha-cdn.net',
    backupEndpoint: 'https://cdnjs.cloudflare.com',
    isIpv6Native: true,
    status: 'operational',
    pingMs: 24,
    loadPct: 38,
    uptimePct: 99.98,
    bandwidthCap: '10 Gbps Anycast',
    features: ['HTTP/3 QUIC', 'IPv6 Flow-Label', 'Brotli 11', 'Zero-NAT Relay']
  },
  // 2. Europe North
  {
    id: 'node-eu-north',
    name: 'Stockholm Sub-Zero Node (EU-2)',
    locationName: 'Стокгольм, Швеция',
    flag: '🇸🇪',
    region: 'eu-north',
    type: 'edge',
    endpoint: 'https://eu-north.aha-cdn.net',
    backupEndpoint: 'https://cdn.jsdelivr.net',
    isIpv6Native: true,
    status: 'operational',
    pingMs: 31,
    loadPct: 29,
    uptimePct: 99.99,
    bandwidthCap: '10 Gbps Anycast',
    features: ['IPv6 Native', 'Smart Edge Cache', 'Dynamic Compression']
  },
  // 3. Europe West (London / Amsterdam)
  {
    id: 'node-eu-west',
    name: 'London Thames Ultra-Relay (EU-3)',
    locationName: 'Лондон / Амстердам, Великобритания & ЕС',
    flag: '🇬🇧',
    region: 'eu-west',
    type: 'edge',
    endpoint: 'https://eu-west.aha-cdn.net',
    backupEndpoint: 'https://fastly.jsdelivr.net',
    isIpv6Native: true,
    status: 'operational',
    pingMs: 27,
    loadPct: 33,
    uptimePct: 99.99,
    bandwidthCap: '20 Gbps Direct IX',
    features: ['LINX / AMS-IX Direct Peer', 'Zero Packet Loss Buffer', 'Early Hints 103']
  },
  // 4. Asia East (Tokyo)
  {
    id: 'node-ap-east',
    name: 'Tokyo Akihabara Edge (AP-1)',
    locationName: 'Токио, Япония',
    flag: '🇯🇵',
    region: 'ap-east',
    type: 'edge',
    endpoint: 'https://ap-east.aha-cdn.net',
    backupEndpoint: 'https://cdn.statically.io',
    isIpv6Native: true,
    status: 'operational',
    pingMs: 140,
    loadPct: 45,
    uptimePct: 99.95,
    bandwidthCap: '40 Gbps Edge Array',
    features: ['High-Bandwidth Media Stream', 'Anime & Assets Acceleration', 'HTTP/3']
  },
  // 5. Asia South (Singapore)
  {
    id: 'node-ap-south',
    name: 'Singapore Gateway (AP-2)',
    locationName: 'Сингапур',
    flag: '🇸🇬',
    region: 'ap-south',
    type: 'relay',
    endpoint: 'https://ap-south.aha-cdn.net',
    backupEndpoint: 'https://unpkg.com',
    isIpv6Native: true,
    status: 'operational',
    pingMs: 165,
    loadPct: 52,
    uptimePct: 99.97,
    bandwidthCap: '25 Gbps Transit',
    features: ['Cross-Pacific Multipath', 'Zero-Loss Packet Shield', 'IPv6 Dual-Stack']
  },
  // 6. Asia Southeast (Seoul / Hong Kong)
  {
    id: 'node-ap-southeast',
    name: 'Seoul Gangnam Fiber Edge (AP-3)',
    locationName: 'Сеул / Гонконг, Южная Корея',
    flag: '🇰🇷',
    region: 'ap-southeast',
    type: 'edge',
    endpoint: 'https://ap-southeast.aha-cdn.net',
    backupEndpoint: 'https://cdn.jsdelivr.net',
    isIpv6Native: true,
    status: 'operational',
    pingMs: 155,
    loadPct: 41,
    uptimePct: 99.98,
    bandwidthCap: '50 Gbps Fiber Ring',
    features: ['KT/SK Telecom Direct Peering', 'Ultra HD Streaming', 'Lossless Brotli']
  },
  // 7. US East (New York / Virginia)
  {
    id: 'node-us-east',
    name: 'New York Hyper-Hub (US-1)',
    locationName: 'Нью-Йорк, США',
    flag: '🇺🇸',
    region: 'us-east',
    type: 'edge',
    endpoint: 'https://us-east.aha-cdn.net',
    backupEndpoint: 'https://fastly.jsdelivr.net',
    isIpv6Native: true,
    status: 'operational',
    pingMs: 95,
    loadPct: 61,
    uptimePct: 99.99,
    bandwidthCap: '50 Gbps Fiber Ring',
    features: ['Tier-1 Transit', 'Ultra-Low Jitter', 'Brotli Stream Compression']
  },
  // 8. US West (Silicon Valley)
  {
    id: 'node-us-west',
    name: 'San Jose Silicon Edge (US-2)',
    locationName: 'Сан-Хосе, Калифорния',
    flag: '🇺🇸',
    region: 'us-west',
    type: 'edge',
    endpoint: 'https://us-west.aha-cdn.net',
    backupEndpoint: 'https://raw.githubusercontent.com',
    isIpv6Native: true,
    status: 'operational',
    pingMs: 130,
    loadPct: 42,
    uptimePct: 99.96,
    bandwidthCap: '40 Gbps Edge Array',
    features: ['AI Model Cache Gateway', 'Real-time WebSocket Multiplexing']
  },
  // 9. US Central (Chicago / Texas)
  {
    id: 'node-us-central',
    name: 'Chicago Loop Core (US-3)',
    locationName: 'Чикаго / Даллас, США',
    flag: '🇺🇸',
    region: 'us-central',
    type: 'relay',
    endpoint: 'https://us-central.aha-cdn.net',
    backupEndpoint: 'https://cloudflare.com',
    isIpv6Native: true,
    status: 'operational',
    pingMs: 110,
    loadPct: 37,
    uptimePct: 99.98,
    bandwidthCap: '30 Gbps Backhaul',
    features: ['Cross-Country Fast Bridge', 'Multi-Path TCP MPTCP', 'Failover Guard']
  },
  // 10. CIS / Central Asia (Kazakhstan)
  {
    id: 'node-kz-central',
    name: 'Almaty Silk Route Relay (KZ-1)',
    locationName: 'Алматы / Астана, Казахстан & СНГ',
    flag: '🇰🇿',
    region: 'kz-central',
    type: 'relay',
    endpoint: 'https://kz-central.aha-cdn.net',
    backupEndpoint: 'https://cdn.jsdelivr.net',
    isIpv6Native: true,
    status: 'operational',
    pingMs: 45,
    loadPct: 35,
    uptimePct: 99.94,
    bandwidthCap: '10 Gbps Direct Peer',
    features: ['CIS High-Speed Bridge', 'Anti-DPI Bypass', 'Unthrottled Stream Relay']
  },
  // 11. Middle East (Dubai / Riyadh)
  {
    id: 'node-me-south',
    name: 'Dubai Oasis Edge (ME-1)',
    locationName: 'Дубай, ОАЭ & Ближний Восток',
    flag: '🇦🇪',
    region: 'me-south',
    type: 'edge',
    endpoint: 'https://me-south.aha-cdn.net',
    backupEndpoint: 'https://cdnjs.cloudflare.com',
    isIpv6Native: true,
    status: 'operational',
    pingMs: 88,
    loadPct: 31,
    uptimePct: 99.97,
    bandwidthCap: '20 Gbps Subsea Fiber',
    features: ['Gulf Submarine Cable Route', 'DDoS Shield Tier-4', 'Adaptive Compression']
  },
  // 12. South America (São Paulo)
  {
    id: 'node-sa-east',
    name: 'São Paulo Samba Edge (SA-1)',
    locationName: 'Сан-Паулу, Бразилия',
    flag: '🇧🇷',
    region: 'sa-east',
    type: 'edge',
    endpoint: 'https://sa-east.aha-cdn.net',
    backupEndpoint: 'https://fastly.jsdelivr.net',
    isIpv6Native: true,
    status: 'operational',
    pingMs: 180,
    loadPct: 28,
    uptimePct: 99.95,
    bandwidthCap: '15 Gbps Latin Ring',
    features: ['IX.br Direct Connection', 'Zero RTT Resume', 'IPv6 Dual-Stack']
  },
  // 13. Global Anycast Cloud Edge
  {
    id: 'node-global-anycast',
    name: 'AHA Anycast Global Cloud Edge',
    locationName: 'Global Mesh (350+ PoPs)',
    flag: '🌐',
    region: 'global',
    type: 'edge',
    endpoint: 'https://anycast.aha-cdn.net',
    backupEndpoint: 'https://cloudflare.com',
    isIpv6Native: true,
    status: 'operational',
    pingMs: 18,
    loadPct: 40,
    uptimePct: 99.999,
    bandwidthCap: '100+ Gbps Distributed Mesh',
    features: ['Geo-DNS Steering', 'DDoS Protection L7', 'Instant Edge Failover', 'IPv6 Flow-Labeling']
  },
  // 14. Cloudflare Worker Edge Mesh (Zero-Vercel Originless)
  {
    id: 'node-cf-worker-edge',
    name: 'Cloudflare Serverless Worker Edge',
    locationName: 'Global Edge Runtime (300+ Cities)',
    flag: '☁️',
    region: 'global',
    type: 'worker_edge',
    endpoint: 'https://aha-edge.workers.dev',
    backupEndpoint: 'https://cdnjs.cloudflare.com',
    isIpv6Native: true,
    status: 'optimal',
    pingMs: 15,
    loadPct: 22,
    uptimePct: 100.0,
    bandwidthCap: 'Unlimited Cloudflare Backplane',
    features: ['V8 Isolate Serverless Edge', 'Originless Fallback (Works Without Vercel)', 'Sub-Millisecond KV Cache']
  },
  // 15. IPFS / Filecoin Web3 Decentralized Gateway
  {
    id: 'node-ipfs-mesh',
    name: 'IPFS / Web3 Decentralized Gateway Mesh',
    locationName: 'Decentralized P2P Swarm (Global Nodes)',
    flag: '🪐',
    region: 'decentralized',
    type: 'ipfs_mesh',
    endpoint: 'https://ipfs.io/ipfs',
    backupEndpoint: 'https://dweb.link/ipfs',
    isIpv6Native: true,
    status: 'optimal',
    pingMs: 40,
    loadPct: 18,
    uptimePct: 100.0,
    bandwidthCap: 'Distributed Content-Addressed Swarm',
    features: ['100% Uncensorable', 'Immutable Content-Hash', 'Zero-Server Architecture', 'InterPlanetary File System']
  },
  // 16. Fastly / Statically Media Accelerator
  {
    id: 'node-statically-fastly',
    name: 'Statically / Fastly Multi-CDN Array',
    locationName: 'Anycast Tier-1 Global CDN',
    flag: '⚡',
    region: 'global',
    type: 'mirror',
    endpoint: 'https://cdn.statically.io',
    backupEndpoint: 'https://fastly.jsdelivr.net',
    isIpv6Native: true,
    status: 'operational',
    pingMs: 35,
    loadPct: 30,
    uptimePct: 99.98,
    bandwidthCap: '80 Gbps Combined Anycast',
    features: ['Image WebP/AVIF Auto-Optimization', 'Gzip/Brotli On-The-Fly', 'HTTP/2 & HTTP/3']
  },
  // 17. Media Storage Mirror (Catbox / Litterbox / Tmpfiles)
  {
    id: 'node-catbox-mirror',
    name: 'Litterbox / Catbox Media CDN Array',
    locationName: 'Глобальное медиа-хранилище',
    flag: '📦',
    region: 'global',
    type: 'mirror',
    endpoint: 'https://litterbox.catbox.moe',
    backupEndpoint: 'https://tmpfiles.org',
    isIpv6Native: false,
    status: 'operational',
    pingMs: 82,
    loadPct: 55,
    uptimePct: 99.85,
    bandwidthCap: 'High Capacity Media Storage',
    features: ['Persistent File Mirroring', 'Direct Video Stream', 'Chunked Uploads']
  },
  // 18. AHA Protocol v6 Direct Hyper-Tunnel (Pure IPv6 Mesh)
  {
    id: 'node-p2p-ipv6',
    name: 'AHA Protocol v6 Direct Hyper-Tunnel',
    locationName: 'Native IPv6 Mesh (::0x6AHA)',
    flag: '⚡',
    region: 'p2p-mesh',
    type: 'p2p_ipv6',
    endpoint: 'aha-protocol://ipv6.direct.mesh',
    isIpv6Native: true,
    status: 'optimal',
    pingMs: 12,
    loadPct: 15,
    uptimePct: 100.0,
    bandwidthCap: 'Uncapped Direct P2P Pipe',
    features: ['0-NAT Direct Channel', 'Hardware Flow Labeling', 'Zero-Proxy Overhead', 'IPsec Hardware Encrypted']
  }
];

export const CDN_CONFIG_STORAGE_KEY = 'aha_cdn_custom_nodes_v2';
export const CDN_ACTIVE_MODE_KEY = 'aha_cdn_routing_mode_v2';
export const CDN_ACTIVE_NODE_KEY = 'aha_cdn_active_node_id_v2';
export const CDN_MANUAL_OVERRIDE_KEY = 'aha_cdn_manual_override_v2';
export const CDN_MANUAL_NODE_KEY = 'aha_cdn_manual_node_id_v2';
export const CDN_AUTO_PING_ENABLED_KEY = 'aha_cdn_auto_ping_enabled_v2';
export const CDN_AUTO_PING_INTERVAL_KEY = 'aha_cdn_auto_ping_interval_v2';
export const CDN_AUTO_APPLY_SUGGESTION_KEY = 'aha_cdn_auto_apply_suggestion_v2';

