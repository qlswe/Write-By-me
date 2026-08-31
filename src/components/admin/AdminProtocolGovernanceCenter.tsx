import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Shield, ShieldAlert, ShieldCheck, Zap, Activity, Globe, Radio, Server,
  Lock, Flame, RefreshCw, Layers, Terminal, Power, Download, Upload,
  AlertTriangle, CheckCircle2, XCircle, Search, Filter, Cpu, Play,
  Trash2, ChevronDown, ChevronUp, Eye, LockKeyhole, Laptop, Smartphone,
  Wifi, SlidersHorizontal, Sparkles, Copy, Check, RotateCcw, AlertOctagon,
  FileCode, Database, BarChart3, Gauge, Clock, Key, Network, ArrowDownUp,
  Sliders, ShieldX, Ban, UserCheck, Settings2, FileSpreadsheet, HardDrive,
  Split, Binary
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
import { useAuth } from '../../hooks/useAuth';

interface AdminProtocolGovernanceCenterProps {
  lang: Language;
}

type AdminDeptTab = 'governance' | 'restrictions' | 'live_data' | 'tech_specs';

export const AdminProtocolGovernanceCenter: React.FC<AdminProtocolGovernanceCenterProps> = ({ lang }) => {
  const { user, role } = useAuth();
  const [protocols, setProtocols] = useState<ProtocolDefinition[]>(protocolSignatureEngine.getProtocols());
  const [governance, setGovernance] = useState<GlobalGovernanceState>(protocolSignatureEngine.getGovernanceState());
  const [activeDeptTab, setActiveDeptTab] = useState<AdminDeptTab>('governance');
  
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | ProtocolCategory>('all');
  const [selectedProtoId, setSelectedProtoId] = useState<string>('proto-wireguard');
  
  // Restriction & Policy Configuration State
  const [globalBandwidthCap, setGlobalBandwidthCap] = useState<number>(0); // 0 = unlimited
  const [globalMaxConnsPerDevice, setGlobalMaxConnsPerDevice] = useState<number>(8);
  const [minTrustScoreRequired, setMinTrustScoreRequired] = useState<number>(60);
  const [handshakeTimeoutMs, setHandshakeTimeoutMs] = useState<number>(5000);
  const [idleSessionTimeoutMin, setIdleSessionTimeoutMin] = useState<number>(15);
  const [geoBlockRussianTspuDpi, setGeoBlockRussianTspuDpi] = useState<boolean>(true);
  const [autoQuarantineEntropyAnomaly, setAutoQuarantineEntropyAnomaly] = useState<boolean>(true);
  const [postQuantumPolicyStrict, setPostQuantumPolicyStrict] = useState<boolean>(false);
  const [selectedGeoBlockAsns, setSelectedGeoBlockAsns] = useState<string>('AS12389, AS8359, AS20485, AS4134');
  const [bannedDeviceIds, setBannedDeviceIds] = useState<string[]>([]);
  const [whitelistedDeviceIds, setWhitelistedDeviceIds] = useState<string[]>([]);
  const [newAclDeviceId, setNewAclDeviceId] = useState<string>('');

  // Server Config Generator state
  const [configFormat, setConfigFormat] = useState<'wireguard' | 'xray_reality' | 'hysteria2' | 'openvpn' | 'coredns'>('wireguard');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Raw Packet Inspector state
  const [inspectingDevice, setInspectingDevice] = useState<DeviceProtocolUsage | null>(null);
  const [selectedRawPacketType, setSelectedRawPacketType] = useState<'handshake' | 'data' | 'keepalive' | 'tls_client_hello'>('handshake');
  
  // Custom toast notification
  const [adminToast, setAdminToast] = useState<{ message: string; type: 'success' | 'warn' | 'error' } | null>(null);

  const currentDeviceId = getDeviceId();
  const currentDiag = getDeviceDiagnostics();

  useEffect(() => {
    const unsub = protocolSignatureEngine.subscribe(() => {
      setProtocols(protocolSignatureEngine.getProtocols());
      setGovernance(protocolSignatureEngine.getGovernanceState());
    });
    return () => unsub();
  }, []);

  const showToast = (message: string, type: 'success' | 'warn' | 'error' = 'success') => {
    setAdminToast({ message, type });
    setTimeout(() => setAdminToast(null), 3500);
  };

  const handleCopy = (text: string, key: string) => {
    try {
      navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
      showToast(lang === 'ru' ? 'Конфигурация скопирована в буфер!' : 'Configuration copied to clipboard!');
    } catch {
      showToast(lang === 'ru' ? 'Ошибка копирования' : 'Failed to copy', 'error');
    }
  };

  // Filtered protocols
  const filteredProtocols = useMemo(() => {
    return protocols.filter(p => {
      const matchCat = categoryFilter === 'all' || p.category === categoryFilter;
      const matchSearch = 
        p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.tag.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.family.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.description.toLowerCase().includes(searchQuery.toLowerCase());
      return matchCat && matchSearch;
    });
  }, [protocols, categoryFilter, searchQuery]);

  const activeProtocol = useMemo(() => {
    return protocols.find(p => p.id === selectedProtoId) || protocols[0];
  }, [protocols, selectedProtoId]);

  // Aggregated Connected Devices across all protocols
  const allConnectedDevices = useMemo(() => {
    const map = new Map<string, { device: DeviceProtocolUsage; protocolName: string; protocolId: string; category: ProtocolCategory }>();
    protocols.forEach(p => {
      p.connectedDevices.forEach(d => {
        const key = `${p.id}_${d.deviceId}`;
        map.set(key, {
          device: d,
          protocolName: p.name,
          protocolId: p.id,
          category: p.category
        });
      });
    });
    return Array.from(map.values());
  }, [protocols]);

  // Admin Actions
  const handleToggleProtocolStatus = (protoId: string, currentStatus: ProtocolStatus) => {
    const newStatus: ProtocolStatus = currentStatus === 'active' ? 'disabled' : 'active';
    protocolSignatureEngine.setProtocolStatus(protoId, newStatus);
    showToast(
      lang === 'ru' 
        ? `Статус протокола изменен на: ${newStatus.toUpperCase()}` 
        : `Protocol status updated to: ${newStatus.toUpperCase()}`
    );
  };

  const handleProtocolKillSwitch = (protoId: string) => {
    const proto = protocols.find(p => p.id === protoId);
    if (!proto) return;
    const isKill = !proto.governancePolicy.isKillSwitched;
    protocolSignatureEngine.toggleProtocolKillSwitch(protoId);
    showToast(
      isKill 
        ? (lang === 'ru' ? `Аварийный Kill-Switch АКТИВИРОВАН для ${proto.name}` : `Kill-Switch ACTIVATED for ${proto.name}`)
        : (lang === 'ru' ? `Kill-Switch снят для ${proto.name}` : `Kill-Switch deactivated for ${proto.name}`),
      isKill ? 'warn' : 'success'
    );
  };

  const handleDropAllStreams = (protoId: string) => {
    protocolSignatureEngine.resetProtocolConnections(protoId);
    showToast(lang === 'ru' ? 'Все активные сессии и сокеты принудительно сброшены!' : 'All active streams dropped & sockets reset!', 'warn');
  };

  const handleDropSingleDeviceStream = (protoId: string, deviceId: string) => {
    protocolSignatureEngine.dropDeviceConnection(protoId, deviceId);
    showToast(lang === 'ru' ? `Сессия устройства ${deviceId.slice(0, 8)}... закрыта` : `Stream for device ${deviceId.slice(0, 8)}... terminated`);
  };

  const handleAddBannedDevice = () => {
    if (!newAclDeviceId.trim()) return;
    const cleanId = newAclDeviceId.trim();
    if (!bannedDeviceIds.includes(cleanId)) {
      setBannedDeviceIds(prev => [...prev, cleanId]);
      // Also drop from all protocols
      protocols.forEach(p => protocolSignatureEngine.dropDeviceConnection(p.id, cleanId));
      showToast(lang === 'ru' ? `Device ID ${cleanId.slice(0, 10)} добавлен в черный список` : `Device ID ${cleanId.slice(0, 10)} added to blacklist`, 'error');
    }
    setNewAclDeviceId('');
  };

  const handleRemoveBannedDevice = (devId: string) => {
    setBannedDeviceIds(prev => prev.filter(id => id !== devId));
    showToast(lang === 'ru' ? 'Устройство удалено из черного списка' : 'Device removed from blacklist');
  };

  const handleAddWhitelistedDevice = () => {
    if (!newAclDeviceId.trim()) return;
    const cleanId = newAclDeviceId.trim();
    if (!whitelistedDeviceIds.includes(cleanId)) {
      setWhitelistedDeviceIds(prev => [...prev, cleanId]);
      showToast(lang === 'ru' ? `Device ID ${cleanId.slice(0, 10)} добавлен в доверенный белый список` : `Device ID ${cleanId.slice(0, 10)} added to whitelist`);
    }
    setNewAclDeviceId('');
  };

  const handleExportFullAuditReport = () => {
    const reportData = {
      reportType: 'AHA_ADMIN_PROTOCOL_GOVERNANCE_AUDIT',
      timestamp: new Date().toISOString(),
      adminUser: user?.email || 'admin_root',
      adminRole: role || 'admin',
      governanceState: governance,
      securityPolicies: {
        globalBandwidthCap,
        globalMaxConnsPerDevice,
        minTrustScoreRequired,
        handshakeTimeoutMs,
        idleSessionTimeoutMin,
        geoBlockRussianTspuDpi,
        autoQuarantineEntropyAnomaly,
        postQuantumPolicyStrict,
        selectedGeoBlockAsns
      },
      acl: {
        bannedDeviceIds,
        whitelistedDeviceIds
      },
      protocols: protocols.map(p => ({
        id: p.id,
        name: p.name,
        category: p.category,
        family: p.family,
        status: p.status,
        antiDpiRating: p.antiDpiRating,
        activeStreamsCount: p.stats.activeStreamsCount,
        bytesTransferred: p.stats.totalBytesObserved,
        connectedDevicesCount: p.connectedDevices.length,
        variations: p.variations.map(v => ({
          name: v.name,
          transport: v.transport,
          obfuscation: v.obfuscation,
          encryption: v.encryptionCipher,
          ports: v.defaultPorts
        }))
      }))
    };

    const blob = new Blob([JSON.stringify(reportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Aha_Protocol_Admin_Audit_${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(lang === 'ru' ? 'Полный аудит-отчет JSON экспортирован!' : 'Full JSON audit report exported!');
  };

  // Generate Sample Server Configs
  const generateServerConfig = (proto: ProtocolDefinition, format: string): string => {
    const port = proto.variations[0]?.defaultPorts[0] || 443;
    const cipher = proto.variations[0]?.encryptionCipher || 'ChaCha20-Poly1305';

    switch (format) {
      case 'wireguard':
        return `[Interface]
# AHA Protocol Hub WireGuard Daemon wg0.conf
# Family: ${proto.family} | Tag: ${proto.tag}
Address = 10.66.66.1/24, fd42:42:42::1/64
ListenPort = ${port}
PrivateKey = aHaPr1v4t3K3yS3cur3N01s3IKpsk2Ex4mpl3=
PostUp = iptables -A FORWARD -i wg0 -j ACCEPT; iptables -t nat -A POSTROUTING -o eth0 -j MASQUERADE
PostDown = iptables -D FORWARD -i wg0 -j ACCEPT; iptables -t nat -D POSTROUTING -o eth0 -j MASQUERADE
SaveConfig = false

# AmneziaWG TSPU Evasion Extension Parameters:
Jc = 4
Jmin = 40
Jmax = 70
S1 = 64
S2 = 128
H1 = 0xd48f129a
H2 = 0x89abcdef

[Peer]
# Connected Device: ${currentDeviceId.slice(0, 16)}...
PublicKey = aHaCl13ntPubK3yF0rD3v1c3IdM4pp1ngEx4mpl3=
AllowedIPs = 10.66.66.2/32
PersistentKeepalive = 25`;

      case 'xray_reality':
        return `{
  "log": { "loglevel": "warning" },
  "inbounds": [
    {
      "port": ${port},
      "protocol": "vless",
      "settings": {
        "clients": [
          {
            "id": "c1f7a049-5e7e-4b48-912b-6b270a6d5109",
            "flow": "xtls-rprx-vision",
            "level": 0,
            "email": "device-${currentDeviceId.slice(0, 8)}@aha.network"
          }
        ],
        "decryption": "none"
      },
      "streamSettings": {
        "network": "tcp",
        "security": "reality",
        "realitySettings": {
          "show": false,
          "dest": "www.microsoft.com:443",
          "xver": 0,
          "serverNames": ["www.microsoft.com", "learn.microsoft.com"],
          "privateKey": "aHaR34l1tyPr1vK3yF0rTlsM4squ3r4d1ngP4ss=...",
          "shortIds": ["0123456789abcdef", "fedcba9876543210"]
        }
      },
      "sniffing": {
        "enabled": true,
        "destOverride": ["http", "tls", "quic"]
      }
    }
  ],
  "outbounds": [
    { "protocol": "freedom", "tag": "direct" },
    { "protocol": "blackhole", "tag": "blocked" }
  ]
}`;

      case 'hysteria2':
        return `# Hysteria 2 High-Speed Anti-Censorship Server Config
# Cipher: ${cipher} | Transport: QUIC Brutal Congestion Control
listen: :${port}

tls:
  cert: /etc/ssl/aha/fullchain.pem
  key: /etc/ssl/aha/privkey.pem

auth:
  type: password
  password: aha_sec_pass_hybrid_brutal_2026

masquerade:
  type: proxy
  proxy:
    url: https://www.bing.com/
    rewriteHost: true

bandwidth:
  up: 500 mbps
  down: 1000 mbps

ignoreClientBandwidth: false
disableUDP: false
udpIdleTimeout: 60s

obfs:
  type: salamander
  salamander:
    password: aha_obfs_salamander_magic_seed_9981`;

      case 'openvpn':
        return `# OpenVPN Enterprise Gateway server.conf
port ${port}
proto udp
dev tun
ca /etc/openvpn/ca.crt
cert /etc/openvpn/server.crt
key /etc/openvpn/server.key
dh /etc/openvpn/dh2048.pem
tls-auth /etc/openvpn/ta.key 0
cipher AES-256-GCM
auth SHA512
topology subnet
server 10.8.0.0 255.255.255.0
push "redirect-gateway def1 bypass-dhcp"
push "dhcp-option DNS 1.1.1.1"
keepalive 10 120
comp-lzo no
user nobody
group nogroup
persist-key
persist-tun
status /var/log/openvpn-status.log
verb 3
# Scramble Obfuscation Mod
scramble xormask aha_quantum_xor_2026`;

      case 'coredns':
        return `.:53 {
    # CoreDNS Hybrid Encrypted DNS Daemon with DoH / DoQ Ingress
    bind 0.0.0.0
    forward . tls://1.1.1.1 tls://8.8.8.8 {
        tls_servername cloudflare-dns.com
        health_check 5s
    }
    cache 3600
    errors
    log
    reload
    # Oblivious DoH Relay target
    # RFC 9230 HPKE Target: https://odoh.cloudflare-dns.com/dns-query
}`;
      default:
        return `# Configuration format not supported`;
    }
  };

  return (
    <div className="bg-[#191124] border-2 border-purple-500/40 rounded-3xl p-4 sm:p-7 shadow-2xl space-y-7 selection:bg-purple-500/30">
      {/* Toast Alert */}
      <AnimatePresence>
        {adminToast && (
          <motion.div
            initial={{ opacity: 0, y: -20, scale: 0.95 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -20, scale: 0.95 }}
            className={`fixed top-6 right-6 z-50 px-5 py-3.5 rounded-2xl shadow-2xl border flex items-center gap-3 text-xs sm:text-sm font-black uppercase tracking-wider backdrop-blur-xl ${
              adminToast.type === 'error'
                ? 'bg-red-950/90 border-red-500 text-red-200 shadow-red-500/30'
                : adminToast.type === 'warn'
                ? 'bg-amber-950/90 border-amber-500 text-amber-200 shadow-amber-500/30'
                : 'bg-emerald-950/90 border-emerald-500 text-emerald-200 shadow-emerald-500/30'
            }`}
          >
            {adminToast.type === 'error' ? <AlertOctagon size={18} /> : adminToast.type === 'warn' ? <AlertTriangle size={18} /> : <CheckCircle2 size={18} />}
            <span>{adminToast.message}</span>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Top Banner & Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5 border-b border-purple-500/20 pb-6">
        <div className="space-y-1.5">
          <div className="flex items-center gap-2.5 flex-wrap">
            <span className="px-3 py-1 bg-gradient-to-r from-red-600 to-purple-600 text-white text-[10px] font-black uppercase tracking-widest rounded-full shadow-lg shadow-purple-600/30 flex items-center gap-1.5">
              <ShieldCheck size={12} />
              {lang === 'ru' ? 'ОТДЕЛ АДМИНИСТРИРОВАНИЯ' : 'ADMIN GOVERNANCE DEPT'}
            </span>
            <span className="px-2.5 py-0.5 bg-purple-500/20 text-purple-300 border border-purple-500/30 text-[10px] font-bold rounded-lg uppercase">
              Root Level Access
            </span>
            <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold rounded-lg uppercase">
              DPI Bypass Engine v3.8
            </span>
          </div>

          <h2 className="text-2xl sm:text-3xl font-black text-white uppercase tracking-wider flex items-center gap-3">
            <Sliders className="text-purple-400 w-8 h-8 shrink-0" />
            <span>{lang === 'ru' ? 'Центр Управления Протоколами' : 'Protocol Governance & Ops Center'}</span>
          </h2>
          <p className="text-xs sm:text-sm text-gray-300/80 leading-relaxed max-w-3xl">
            {lang === 'ru'
              ? 'Административный отдел управления VPN, Proxy и DNS протоколами. Полный контроль политик, квот пропускной способности, ACL списков, живых сокетов и глубоких технических спецификаций RFC.'
              : 'Administrative department for VPN, Proxy, and DNS protocols. Full policy enforcement, QoS bandwidth quotas, ACL device security, live stream inspection, and deep RFC technical specs.'}
          </p>
        </div>

        {/* Global Admin Emergency Actions */}
        <div className="flex items-center gap-2.5 flex-wrap shrink-0">
          <button
            onClick={() => {
              protocolSignatureEngine.resetAllTrafficData();
              showToast(lang === 'ru' ? 'Все счетчики трафика и логи телеметрии очищены' : 'All traffic telemetry counters and logs flushed', 'warn');
            }}
            className="px-3.5 py-2.5 bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 border border-amber-500/40 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all active:scale-95 cursor-pointer shadow-lg"
            title={lang === 'ru' ? 'Сбросить все накопленные данные трафика и логи' : 'Flush accumulated traffic stats and logs'}
          >
            <RefreshCw size={15} className="text-amber-400" />
            <span>{lang === 'ru' ? 'Сброс Трафика' : 'Reset Traffic'}</span>
          </button>

          <button
            onClick={() => {
              const dropped = protocolSignatureEngine.resetAllActiveStreams();
              showToast(lang === 'ru' ? `Сброшено ${dropped} активных сокетов!` : `Dropped ${dropped} active streams!`, 'warn');
            }}
            className="px-3.5 py-2.5 bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all active:scale-95 cursor-pointer shadow-lg"
            title={lang === 'ru' ? 'Принудительно сбросить все активные сессии клиентов' : 'Force drop all active client sockets'}
          >
            <RotateCcw size={15} className="text-cyan-400" />
            <span>{lang === 'ru' ? 'Сброс Сокетов' : 'Drop Streams'}</span>
          </button>

          <button
            onClick={() => {
              const newState = !governance.globalKillSwitchActive;
              protocolSignatureEngine.toggleGlobalKillSwitch(newState);
              showToast(
                newState 
                  ? (lang === 'ru' ? 'ГЛОБАЛЬНЫЙ KILL-SWITCH АКТИВИРОВАН: ВСЕ ПРОТОКОЛЫ ЗАБЛОКИРОВАНЫ' : 'GLOBAL KILL-SWITCH ACTIVATED')
                  : (lang === 'ru' ? 'Глобальный Kill-Switch деактивирован' : 'Global Kill-Switch deactivated'),
                newState ? 'error' : 'success'
              );
            }}
            className={`px-4 py-2.5 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all active:scale-95 cursor-pointer shadow-lg ${
              governance.globalKillSwitchActive
                ? 'bg-red-600 hover:bg-red-500 text-white shadow-red-600/40 animate-pulse border border-red-400'
                : 'bg-red-500/20 hover:bg-red-600/30 text-red-300 border border-red-500/40'
            }`}
          >
            <Power size={16} />
            <span>{governance.globalKillSwitchActive ? (lang === 'ru' ? 'Снять Kill-Switch' : 'Deactivate Kill-Switch') : (lang === 'ru' ? 'Глобальный Kill-Switch' : 'Master Kill-Switch')}</span>
          </button>

          <button
            onClick={handleExportFullAuditReport}
            className="px-4 py-2.5 bg-purple-600/30 hover:bg-purple-600 text-purple-200 hover:text-white border border-purple-500/40 rounded-2xl text-xs font-black uppercase tracking-wider flex items-center gap-2 transition-all active:scale-95 cursor-pointer shadow-lg"
            title="Export full configuration & live state snapshot as JSON"
          >
            <Download size={15} />
            <span>{lang === 'ru' ? 'Аудит JSON' : 'Export Audit'}</span>
          </button>

          <button
            onClick={() => {
              if (window.confirm(lang === 'ru' ? 'Сбросить все политики и протоколы до начальных заводских настроек?' : 'Reset all governance policies to factory defaults?')) {
                protocolSignatureEngine.resetToDefaults();
                showToast(lang === 'ru' ? 'Все настройки протоколов сброшены до заводских' : 'Protocol configurations restored to defaults');
              }
            }}
            className="p-2.5 bg-gray-800/60 hover:bg-gray-700 text-gray-300 hover:text-white border border-gray-600/40 rounded-2xl transition-all cursor-pointer"
            title="Reset to factory defaults"
          >
            <RotateCcw size={16} />
          </button>
        </div>
      </div>

      {/* Real-time Metric KPI Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        <div className="bg-[#241738] border border-purple-500/20 p-3.5 rounded-2xl">
          <div className="text-[10px] font-bold text-gray-400 uppercase">{lang === 'ru' ? 'Всего Протоколов' : 'Total Protocols'}</div>
          <div className="text-xl font-black text-white mt-1">{protocols.length}</div>
          <div className="text-[10px] text-purple-400 mt-0.5">{protocols.filter(p => p.status === 'active').length} Active / {protocols.filter(p => p.status !== 'active').length} Locked</div>
        </div>

        <div className="bg-[#241738] border border-purple-500/20 p-3.5 rounded-2xl">
          <div className="text-[10px] font-bold text-gray-400 uppercase">{lang === 'ru' ? 'Активные Сокеты' : 'Active Streams'}</div>
          <div className="text-xl font-black text-emerald-400 mt-1">{governance.totalActiveStreams}</div>
          <div className="text-[10px] text-emerald-300/80 mt-0.5">Multiplexed TCP/QUIC</div>
        </div>

        <div className="bg-[#241738] border border-purple-500/20 p-3.5 rounded-2xl">
          <div className="text-[10px] font-bold text-gray-400 uppercase">{lang === 'ru' ? 'Устройства в Сети' : 'Connected Devices'}</div>
          <div className="text-xl font-black text-cyan-400 mt-1">{allConnectedDevices.length}</div>
          <div className="text-[10px] text-cyan-300/80 mt-0.5">Device IDs Tracked</div>
        </div>

        <div className="bg-[#241738] border border-purple-500/20 p-3.5 rounded-2xl">
          <div className="text-[10px] font-bold text-gray-400 uppercase">{lang === 'ru' ? 'DPI Карантин' : 'Quarantine Mode'}</div>
          <div className="text-xl font-black text-amber-400 mt-1">{governance.autoQuarantineSuspiciousPackets ? 'ENFORCED' : 'STANDBY'}</div>
          <div className="text-[10px] text-amber-300/80 mt-0.5">Auto-Heuristic Shield</div>
        </div>

        <div className="bg-[#241738] border border-purple-500/20 p-3.5 rounded-2xl">
          <div className="text-[10px] font-bold text-gray-400 uppercase">{lang === 'ru' ? 'Блокировок ACL' : 'Banned Device IDs'}</div>
          <div className="text-xl font-black text-red-400 mt-1">{bannedDeviceIds.length}</div>
          <div className="text-[10px] text-red-300/80 mt-0.5">{whitelistedDeviceIds.length} Whitelisted</div>
        </div>

        <div className="bg-[#241738] border border-purple-500/20 p-3.5 rounded-2xl">
          <div className="text-[10px] font-bold text-gray-400 uppercase">{lang === 'ru' ? 'Post-Quantum' : 'Post-Quantum Policy'}</div>
          <div className="text-xl font-black text-fuchsia-400 mt-1">{postQuantumPolicyStrict ? 'STRICT' : 'HYBRID'}</div>
          <div className="text-[10px] text-fuchsia-300/80 mt-0.5">Kyber-768 / X25519</div>
        </div>
      </div>

      {/* Main Department Navigation Tabs */}
      <div className="flex items-center gap-2 p-1.5 bg-[#25183b] border border-purple-500/30 rounded-2xl overflow-x-auto">
        <button
          onClick={() => setActiveDeptTab('governance')}
          className={`flex items-center gap-2.5 px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all shrink-0 cursor-pointer ${
            activeDeptTab === 'governance'
              ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white shadow-lg shadow-purple-600/40'
              : 'text-gray-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <SlidersHorizontal size={16} />
          <span>{lang === 'ru' ? '1. Возможности и Политики' : '1. Policy Governance & Capabilities'}</span>
        </button>

        <button
          onClick={() => setActiveDeptTab('restrictions')}
          className={`flex items-center gap-2.5 px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all shrink-0 cursor-pointer ${
            activeDeptTab === 'restrictions'
              ? 'bg-gradient-to-r from-amber-600 to-red-600 text-white shadow-lg shadow-amber-600/40'
              : 'text-gray-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <Ban size={16} />
          <span>{lang === 'ru' ? '2. Ограничения, Квоты и ACL' : '2. Restrictions, Quotas & ACLs'}</span>
        </button>

        <button
          onClick={() => setActiveDeptTab('live_data')}
          className={`flex items-center gap-2.5 px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all shrink-0 cursor-pointer ${
            activeDeptTab === 'live_data'
              ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white shadow-lg shadow-emerald-600/40'
              : 'text-gray-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <Activity size={16} />
          <span>{lang === 'ru' ? '3. Данные Сессий и Пакеты' : '3. Live Streams & Raw Inspector'}</span>
        </button>

        <button
          onClick={() => setActiveDeptTab('tech_specs')}
          className={`flex items-center gap-2.5 px-5 py-3 rounded-xl text-xs font-black uppercase tracking-wider transition-all shrink-0 cursor-pointer ${
            activeDeptTab === 'tech_specs'
              ? 'bg-gradient-to-r from-blue-600 to-cyan-600 text-white shadow-lg shadow-blue-600/40'
              : 'text-gray-300 hover:text-white hover:bg-white/5'
          }`}
        >
          <Binary size={16} />
          <span>{lang === 'ru' ? '4. Технические Сведения (RFC)' : '4. Deep Technical Specs (RFC)'}</span>
        </button>
      </div>

      {/* ========================================================================= */}
      {/* TAB 1: POLICY GOVERNANCE & PROTOCOL CAPABILITIES                          */}
      {/* ========================================================================= */}
      {activeDeptTab === 'governance' && (
        <div className="space-y-6">
          {/* Subheader & Protocol Selector */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-[#231737] p-4 rounded-2xl border border-purple-500/20">
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs font-bold text-gray-300 uppercase">{lang === 'ru' ? 'Категория:' : 'Category:'}</span>
              {(['all', 'vpn', 'proxy', 'dns'] as const).map(cat => (
                <button
                  key={cat}
                  onClick={() => setCategoryFilter(cat)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold uppercase transition-all cursor-pointer ${
                    categoryFilter === cat
                      ? 'bg-purple-600 text-white shadow-md'
                      : 'bg-[#1a1127] text-gray-400 hover:text-white border border-purple-500/20'
                  }`}
                >
                  {cat === 'all' ? (lang === 'ru' ? 'Все' : 'All') : cat.toUpperCase()}
                </button>
              ))}
            </div>

            <div className="relative w-full md:w-72">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" size={15} />
              <input
                type="text"
                placeholder={lang === 'ru' ? 'Поиск протокола по названию...' : 'Search protocol name...'}
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full bg-[#181024] border border-purple-500/30 focus:border-purple-400 text-white text-xs pl-9 pr-3 py-2 rounded-xl outline-none"
              />
            </div>
          </div>

          {/* Protocols Policy Control Grid */}
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* Left Column: Protocol List */}
            <div className="space-y-2.5 max-h-[640px] overflow-y-auto pr-1">
              {filteredProtocols.map(proto => {
                const isSelected = proto.id === selectedProtoId;
                const isKill = proto.governancePolicy.isKillSwitched;
                const isBlocked = proto.status === 'blocked' || proto.status === 'disabled';

                return (
                  <div
                    key={proto.id}
                    onClick={() => setSelectedProtoId(proto.id)}
                    className={`p-3.5 rounded-2xl border transition-all cursor-pointer ${
                      isSelected
                        ? 'bg-[#311f4d] border-purple-400 shadow-lg shadow-purple-600/20'
                        : 'bg-[#201432] border-purple-500/20 hover:border-purple-500/50'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className={`w-8 h-8 rounded-xl flex items-center justify-center text-xs font-black ${
                          proto.category === 'vpn' ? 'bg-blue-500/20 text-blue-400' :
                          proto.category === 'proxy' ? 'bg-emerald-500/20 text-emerald-400' : 'bg-purple-500/20 text-purple-400'
                        }`}>
                          {proto.category === 'vpn' ? 'VPN' : proto.category === 'proxy' ? 'PRX' : 'DNS'}
                        </div>
                        <div className="min-w-0">
                          <h4 className="text-xs font-black text-white truncate">{proto.name}</h4>
                          <span className="text-[10px] text-gray-400 truncate block">{proto.tag}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        {isKill && (
                          <span className="px-2 py-0.5 bg-red-600/30 text-red-300 border border-red-500/40 text-[9px] font-black rounded uppercase">
                            KILL
                          </span>
                        )}
                        <span className={`px-2 py-0.5 text-[9px] font-black rounded uppercase ${
                          isBlocked
                            ? 'bg-red-500/20 text-red-400 border border-red-500/30'
                            : 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30'
                        }`}>
                          {proto.status}
                        </span>
                      </div>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-gray-400">
                      <span>Streams: <strong className="text-white">{proto.stats.activeStreamsCount}</strong></span>
                      <span>DPI Rating: <strong className="text-purple-300">{proto.antiDpiRating}</strong></span>
                      <span>Variations: <strong className="text-gray-200">{proto.variations.length}</strong></span>
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Right 2 Columns: Detailed Management & Capabilities of Selected Protocol */}
            <div className="md:col-span-2 bg-[#211535] border border-purple-500/30 rounded-2xl p-5 space-y-6">
              {/* Header */}
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-purple-500/20 pb-4">
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="px-2.5 py-0.5 bg-purple-500/20 text-purple-300 text-[10px] font-bold rounded uppercase">
                      {activeProtocol.category}
                    </span>
                    <span className="px-2.5 py-0.5 bg-emerald-500/20 text-emerald-300 text-[10px] font-bold rounded uppercase">
                      Anti-DPI: {activeProtocol.antiDpiRating}
                    </span>
                  </div>
                  <h3 className="text-xl font-black text-white mt-1">{activeProtocol.name}</h3>
                  <p className="text-xs text-gray-300/80 mt-0.5">{activeProtocol.description}</p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    onClick={() => handleToggleProtocolStatus(activeProtocol.id, activeProtocol.status)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeProtocol.status === 'active'
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40 hover:bg-amber-500/40'
                        : 'bg-emerald-600 text-white hover:bg-emerald-500'
                    }`}
                  >
                    <Power size={14} />
                    <span>{activeProtocol.status === 'active' ? (lang === 'ru' ? 'Отключить' : 'Disable') : (lang === 'ru' ? 'Включить' : 'Enable')}</span>
                  </button>

                  <button
                    onClick={() => handleProtocolKillSwitch(activeProtocol.id)}
                    className={`px-3.5 py-2 rounded-xl text-xs font-black uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer ${
                      activeProtocol.governancePolicy.isKillSwitched
                        ? 'bg-red-600 text-white animate-pulse'
                        : 'bg-red-500/20 text-red-300 border border-red-500/40 hover:bg-red-600/30'
                    }`}
                  >
                    <Flame size={14} />
                    <span>{activeProtocol.governancePolicy.isKillSwitched ? 'Kill-Switched' : 'Kill-Switch'}</span>
                  </button>

                  <button
                    onClick={() => handleDropAllStreams(activeProtocol.id)}
                    className="px-3.5 py-2 bg-gray-800/80 hover:bg-gray-700 text-gray-200 border border-gray-600/40 rounded-xl text-xs font-bold uppercase tracking-wider flex items-center gap-1.5 transition-all cursor-pointer"
                    title="Drop active TCP/UDP sockets immediately"
                  >
                    <RefreshCw size={14} />
                    <span>{lang === 'ru' ? 'Сброс Сокетов' : 'Drop Streams'}</span>
                  </button>
                </div>
              </div>

              {/* Policy & Capability Toggles */}
              <div className="space-y-3">
                <h4 className="text-xs font-black text-purple-300 uppercase tracking-wider flex items-center gap-2">
                  <Sliders size={14} />
                  <span>{lang === 'ru' ? 'Политики Безопасности и Обфускации' : 'Security & Evasion Policy Controls'}</span>
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div className="bg-[#180f26] p-3 rounded-xl border border-purple-500/20 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-white">{lang === 'ru' ? 'Требовать Auth Token' : 'Require Auth Token'}</div>
                      <div className="text-[10px] text-gray-400">{lang === 'ru' ? 'Аутентификация Noise PSK / Bearer' : 'Noise PSK / Client Bearer validation'}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={activeProtocol.governancePolicy.requireAuthToken}
                      onChange={(e) => {
                        protocolSignatureEngine.updateProtocolPolicy(activeProtocol.id, {
                          requireAuthToken: e.target.checked
                        });
                        showToast(lang === 'ru' ? 'Политика аутентификации обновлена' : 'Auth policy updated');
                      }}
                      className="w-4 h-4 accent-purple-500 rounded cursor-pointer"
                    />
                  </div>

                  <div className="bg-[#180f26] p-3 rounded-xl border border-purple-500/20 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-white">{lang === 'ru' ? 'Блокировать Подозрительные Девайсы' : 'Auto-Block Anomalies'}</div>
                      <div className="text-[10px] text-gray-400">{lang === 'ru' ? 'Дроп при падении Trust Score < 60' : 'Drop if client Trust Score < 60'}</div>
                    </div>
                    <input
                      type="checkbox"
                      checked={activeProtocol.governancePolicy.blockSuspiciousDevices}
                      onChange={(e) => {
                        protocolSignatureEngine.updateProtocolPolicy(activeProtocol.id, {
                          blockSuspiciousDevices: e.target.checked
                        });
                        showToast(lang === 'ru' ? 'Политика фильтрации аномалий обновлена' : 'Anomaly filter policy updated');
                      }}
                      className="w-4 h-4 accent-purple-500 rounded cursor-pointer"
                    />
                  </div>

                  <div className="bg-[#180f26] p-3 rounded-xl border border-purple-500/20 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-white">{lang === 'ru' ? 'Шифрование TLS 1.3 Padding' : 'TLS 1.3 Random Padding'}</div>
                      <div className="text-[10px] text-gray-400">{lang === 'ru' ? 'Выравнивание длины фреймов' : 'Length obfuscation to prevent DPI fingerprinting'}</div>
                    </div>
                    <span className="px-2 py-0.5 bg-emerald-500/20 text-emerald-300 text-[10px] font-bold rounded">
                      ENABLED
                    </span>
                  </div>

                  <div className="bg-[#180f26] p-3 rounded-xl border border-purple-500/20 flex items-center justify-between gap-3">
                    <div>
                      <div className="text-xs font-bold text-white">{lang === 'ru' ? 'BBRv3 Congestion Control' : 'BBRv3 Congestion Algorithm'}</div>
                      <div className="text-[10px] text-gray-400">{lang === 'ru' ? 'Контроль перегрузки буфера' : 'Bottleneck Bandwidth & RTT pacing'}</div>
                    </div>
                    <span className="px-2 py-0.5 bg-purple-500/20 text-purple-300 text-[10px] font-bold rounded">
                      ACTIVE
                    </span>
                  </div>
                </div>
              </div>

              {/* Server Live Configuration Generator */}
              <div className="space-y-3 pt-2">
                <div className="flex items-center justify-between gap-3 flex-wrap">
                  <h4 className="text-xs font-black text-purple-300 uppercase tracking-wider flex items-center gap-2">
                    <FileCode size={14} />
                    <span>{lang === 'ru' ? 'Генератор Боевых Серверных Конфигураций' : 'Production Server Config Generator'}</span>
                  </h4>

                  <div className="flex items-center gap-1.5 bg-[#180f26] p-1 rounded-xl border border-purple-500/20">
                    {(['wireguard', 'xray_reality', 'hysteria2', 'openvpn', 'coredns'] as const).map(fmt => (
                      <button
                        key={fmt}
                        onClick={() => setConfigFormat(fmt)}
                        className={`px-2.5 py-1 rounded-lg text-[10px] font-bold uppercase transition-all cursor-pointer ${
                          configFormat === fmt
                            ? 'bg-purple-600 text-white'
                            : 'text-gray-400 hover:text-white'
                        }`}
                      >
                        {fmt.replace('_', ' ')}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="relative bg-[#130b20] border border-purple-500/30 rounded-xl p-4 font-mono text-[11px] text-gray-300 leading-relaxed overflow-x-auto shadow-inner max-h-56">
                  <button
                    onClick={() => handleCopy(generateServerConfig(activeProtocol, configFormat), `cfg_${activeProtocol.id}_${configFormat}`)}
                    className="absolute top-3 right-3 px-3 py-1.5 bg-purple-600/40 hover:bg-purple-600 text-purple-200 hover:text-white rounded-lg text-[10px] font-bold uppercase flex items-center gap-1.5 transition-all cursor-pointer"
                  >
                    {copiedKey === `cfg_${activeProtocol.id}_${configFormat}` ? <Check size={12} /> : <Copy size={12} />}
                    <span>{copiedKey === `cfg_${activeProtocol.id}_${configFormat}` ? (lang === 'ru' ? 'Скопировано' : 'Copied') : (lang === 'ru' ? 'Копировать' : 'Copy')}</span>
                  </button>
                  <pre className="whitespace-pre">{generateServerConfig(activeProtocol, configFormat)}</pre>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 2: RESTRICTIONS, RATE LIMITS & ACL CONTROLS                           */}
      {/* ========================================================================= */}
      {activeDeptTab === 'restrictions' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Left Card: QoS & Rate Limiting Controls */}
            <div className="bg-[#211535] border border-purple-500/30 rounded-2xl p-5 space-y-5">
              <h3 className="text-base font-black text-white uppercase tracking-wider flex items-center gap-2 border-b border-purple-500/20 pb-3">
                <Gauge className="text-amber-400 w-5 h-5" />
                <span>{lang === 'ru' ? 'QoS Лимиты Скорости и Сессий' : 'QoS Bandwidth & Concurrency Limits'}</span>
              </h3>

              <div className="space-y-4">
                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-gray-300 mb-1.5">
                    <span>{lang === 'ru' ? 'Глобальный Лимит Пропускной Способности' : 'Global Bandwidth Cap per Device'}</span>
                    <span className="text-amber-400 font-mono">
                      {globalBandwidthCap === 0 ? (lang === 'ru' ? 'Без ограничений' : 'Unlimited') : `${globalBandwidthCap} Mbps`}
                    </span>
                  </div>
                  <input
                    type="range"
                    min="0"
                    max="500"
                    step="10"
                    value={globalBandwidthCap}
                    onChange={(e) => setGlobalBandwidthCap(Number(e.target.value))}
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-gray-500 mt-1">
                    <span>0 (Unlimited)</span>
                    <span>100 Mbps</span>
                    <span>250 Mbps</span>
                    <span>500 Mbps</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-gray-300 mb-1.5">
                    <span>{lang === 'ru' ? 'Максимум Одновременных Сокетов на Device ID' : 'Max Concurrent Streams per Device ID'}</span>
                    <span className="text-cyan-400 font-mono">{globalMaxConnsPerDevice} Sockets</span>
                  </div>
                  <input
                    type="range"
                    min="1"
                    max="32"
                    step="1"
                    value={globalMaxConnsPerDevice}
                    onChange={(e) => setGlobalMaxConnsPerDevice(Number(e.target.value))}
                    className="w-full accent-cyan-500 cursor-pointer"
                  />
                  <div className="flex justify-between text-[10px] text-gray-500 mt-1">
                    <span>1 Stream</span>
                    <span>8 Streams</span>
                    <span>16 Streams</span>
                    <span>32 Streams</span>
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs font-bold text-gray-300 mb-1.5">
                    <span>{lang === 'ru' ? 'Порог Доверия Device Trust Score' : 'Minimum Trust Score Threshold'}</span>
                    <span className="text-emerald-400 font-mono">{minTrustScoreRequired} / 100</span>
                  </div>
                  <input
                    type="range"
                    min="10"
                    max="95"
                    step="5"
                    value={minTrustScoreRequired}
                    onChange={(e) => setMinTrustScoreRequired(Number(e.target.value))}
                    className="w-full accent-emerald-500 cursor-pointer"
                  />
                  <p className="text-[10px] text-gray-400 mt-1">
                    {lang === 'ru'
                      ? 'Устройства с рейтингом ниже порога автоматически блокируются или отправляются в изолированный карантин.'
                      : 'Devices with score below threshold are dropped or forced into isolated DPI sandbox.'}
                  </p>
                </div>

                <div className="grid grid-cols-2 gap-3 pt-2">
                  <div className="bg-[#170e24] p-3 rounded-xl border border-purple-500/20">
                    <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">
                      {lang === 'ru' ? 'Handshake Таймаут' : 'Handshake Timeout'}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={handshakeTimeoutMs}
                        onChange={e => setHandshakeTimeoutMs(Number(e.target.value))}
                        className="w-full bg-[#11091b] border border-purple-500/30 rounded-lg px-2.5 py-1 text-xs font-mono text-white"
                      />
                      <span className="text-xs text-gray-400">ms</span>
                    </div>
                  </div>

                  <div className="bg-[#170e24] p-3 rounded-xl border border-purple-500/20">
                    <label className="text-[10px] font-bold text-gray-400 uppercase block mb-1">
                      {lang === 'ru' ? 'Таймаут Бездействия' : 'Idle Stream Timeout'}
                    </label>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        value={idleSessionTimeoutMin}
                        onChange={e => setIdleSessionTimeoutMin(Number(e.target.value))}
                        className="w-full bg-[#11091b] border border-purple-500/30 rounded-lg px-2.5 py-1 text-xs font-mono text-white"
                      />
                      <span className="text-xs text-gray-400">min</span>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Card: Geo-Fencing, ASN Shield & Device ACL */}
            <div className="bg-[#211535] border border-purple-500/30 rounded-2xl p-5 space-y-5">
              <h3 className="text-base font-black text-white uppercase tracking-wider flex items-center gap-2 border-b border-purple-500/20 pb-3">
                <ShieldX className="text-red-400 w-5 h-5" />
                <span>{lang === 'ru' ? 'Geo-Fencing, ASN Блокировки & ACL' : 'Geo-Fencing, ASN Shield & ACL'}</span>
              </h3>

              <div className="space-y-4">
                <div className="bg-[#170e24] p-3.5 rounded-xl border border-purple-500/20 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{lang === 'ru' ? 'Блокировка ТСПУ / DPI Цензурных Зон' : 'Block Known Censor ASN & TSPU Nodes'}</span>
                    <input
                      type="checkbox"
                      checked={geoBlockRussianTspuDpi}
                      onChange={e => setGeoBlockRussianTspuDpi(e.target.checked)}
                      className="w-4 h-4 accent-purple-500 rounded cursor-pointer"
                    />
                  </div>
                  <input
                    type="text"
                    value={selectedGeoBlockAsns}
                    onChange={e => setSelectedGeoBlockAsns(e.target.value)}
                    placeholder="AS12389, AS8359, AS20485..."
                    className="w-full bg-[#11091b] border border-purple-500/30 rounded-lg px-3 py-1.5 text-xs font-mono text-gray-300 outline-none"
                  />
                  <span className="text-[10px] text-gray-400 block">
                    {lang === 'ru' ? 'Автономные системы провайдеров с глубоким DPI анализом.' : 'Autonomous systems flagged for aggressive state-level DPI heuristics.'}
                  </span>
                </div>

                {/* Device ACL Management */}
                <div className="space-y-3 pt-1">
                  <label className="text-xs font-bold text-gray-300 uppercase block">
                    {lang === 'ru' ? 'Управление Списком Доступа Device ID (ACL)' : 'Device ID Access Control List (ACL)'}
                  </label>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      placeholder="Enter Device ID (e.g. dev_8f9a2b1c...)"
                      value={newAclDeviceId}
                      onChange={e => setNewAclDeviceId(e.target.value)}
                      className="flex-1 bg-[#170e24] border border-purple-500/30 focus:border-purple-400 rounded-xl px-3 py-2 text-xs font-mono text-white outline-none"
                    />
                    <button
                      onClick={handleAddBannedDevice}
                      className="px-3 py-2 bg-red-600 hover:bg-red-500 text-white rounded-xl text-xs font-bold uppercase transition-all cursor-pointer"
                    >
                      {lang === 'ru' ? 'Бан' : 'Ban'}
                    </button>
                    <button
                      onClick={handleAddWhitelistedDevice}
                      className="px-3 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded-xl text-xs font-bold uppercase transition-all cursor-pointer"
                    >
                      {lang === 'ru' ? 'В Белый' : 'Allow'}
                    </button>
                  </div>

                  <div className="grid grid-cols-2 gap-3 max-h-36 overflow-y-auto">
                    <div className="bg-[#170e24] p-2.5 rounded-xl border border-red-500/20">
                      <div className="text-[10px] font-bold text-red-400 uppercase mb-1.5 flex items-center gap-1">
                        <Ban size={10} />
                        <span>Черный Список ({bannedDeviceIds.length})</span>
                      </div>
                      {bannedDeviceIds.length === 0 ? (
                        <div className="text-[10px] text-gray-500 italic">Нет заблокированных</div>
                      ) : (
                        <div className="space-y-1">
                          {bannedDeviceIds.map(id => (
                            <div key={id} className="flex items-center justify-between text-[10px] font-mono text-red-300 bg-red-950/40 px-2 py-0.5 rounded">
                              <span className="truncate">{id.slice(0, 12)}...</span>
                              <button onClick={() => handleRemoveBannedDevice(id)} className="text-gray-400 hover:text-white ml-1">×</button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    <div className="bg-[#170e24] p-2.5 rounded-xl border border-emerald-500/20">
                      <div className="text-[10px] font-bold text-emerald-400 uppercase mb-1.5 flex items-center gap-1">
                        <UserCheck size={10} />
                        <span>Белый Список ({whitelistedDeviceIds.length})</span>
                      </div>
                      {whitelistedDeviceIds.length === 0 ? (
                        <div className="text-[10px] text-gray-500 italic">По умолчанию все разрешены</div>
                      ) : (
                        <div className="space-y-1">
                          {whitelistedDeviceIds.map(id => (
                            <div key={id} className="flex items-center justify-between text-[10px] font-mono text-emerald-300 bg-emerald-950/40 px-2 py-0.5 rounded">
                              <span className="truncate">{id.slice(0, 12)}...</span>
                              <button onClick={() => setWhitelistedDeviceIds(prev => prev.filter(x => x !== id))} className="text-gray-400 hover:text-white ml-1">×</button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 3: LIVE STREAMS, CONNECTED DEVICES & RAW INSPECTOR                     */}
      {/* ========================================================================= */}
      {activeDeptTab === 'live_data' && (
        <div className="space-y-6">
          {/* Active Device Sessions Table */}
          <div className="bg-[#211535] border border-purple-500/30 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-purple-500/20 pb-3">
              <div>
                <h3 className="text-base font-black text-white uppercase tracking-wider flex items-center gap-2">
                  <Activity className="text-emerald-400 w-5 h-5" />
                  <span>{lang === 'ru' ? 'Активные Сессии Устройств в Реальном Времени' : 'Real-Time Active Device Sessions'}</span>
                </h3>
                <p className="text-xs text-gray-300/80 mt-0.5">
                  {lang === 'ru' ? 'Мониторинг каждого подключенного Device ID, переданных байт, пинга и индекса доверия.' : 'Inspection of active Device IDs, bandwidth throughput, RTT, and trust index.'}
                </p>
              </div>

              <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-bold rounded-xl uppercase self-start sm:self-auto">
                {allConnectedDevices.length} Active Sessions
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs text-gray-300 border-collapse">
                <thead>
                  <tr className="border-b border-purple-500/20 text-[10px] font-black text-purple-300 uppercase tracking-wider">
                    <th className="py-2.5 px-3">Device ID</th>
                    <th className="py-2.5 px-3">Протокол</th>
                    <th className="py-2.5 px-3">Подсеть / IP</th>
                    <th className="py-2.5 px-3">Платформа</th>
                    <th className="py-2.5 px-3 text-right">Байты</th>
                    <th className="py-2.5 px-3 text-right">RTT</th>
                    <th className="py-2.5 px-3 text-center">Trust</th>
                    <th className="py-2.5 px-3 text-center">Статус</th>
                    <th className="py-2.5 px-3 text-right">Действия Админа</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-purple-500/10 font-mono text-[11px]">
                  {allConnectedDevices.map(({ device, protocolName, protocolId, category }) => {
                    const isBanned = bannedDeviceIds.includes(device.deviceId);

                    return (
                      <tr key={`${protocolId}_${device.deviceId}`} className="hover:bg-purple-500/5 transition-colors">
                        <td className="py-2.5 px-3 font-bold text-white">
                          <div className="flex items-center gap-1.5">
                            <Laptop size={13} className="text-purple-400 shrink-0" />
                            <span className="truncate max-w-[120px]" title={device.deviceId}>{device.deviceId}</span>
                          </div>
                        </td>
                        <td className="py-2.5 px-3 font-sans">
                          <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            category === 'vpn' ? 'bg-blue-500/20 text-blue-300' :
                            category === 'proxy' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-purple-500/20 text-purple-300'
                          }`}>
                            {protocolName}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-gray-400">{device.ipSubnet}</td>
                        <td className="py-2.5 px-3 text-gray-300 font-sans">{device.devicePlatform}</td>
                        <td className="py-2.5 px-3 text-right text-gray-200">
                          {(device.bytesTransferred / (1024 * 1024)).toFixed(1)} MB
                        </td>
                        <td className="py-2.5 px-3 text-right text-emerald-400 font-bold">
                          {device.avgLatencyMs} ms
                        </td>
                        <td className="py-2.5 px-3 text-center">
                          <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${
                            device.trustScore >= 80 ? 'bg-emerald-500/20 text-emerald-300' :
                            device.trustScore >= 60 ? 'bg-amber-500/20 text-amber-300' : 'bg-red-500/20 text-red-300'
                          }`}>
                            {device.trustScore}%
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center font-sans">
                          <span className={`px-2 py-0.5 rounded text-[9px] font-black uppercase ${
                            isBanned ? 'bg-red-500/30 text-red-300' : 'bg-emerald-500/20 text-emerald-300'
                          }`}>
                            {isBanned ? 'BANNED' : device.status}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-right font-sans">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => setInspectingDevice(device)}
                              className="px-2.5 py-1 bg-purple-600/30 hover:bg-purple-600 text-purple-200 hover:text-white rounded-lg text-[10px] font-bold uppercase transition-all cursor-pointer"
                              title="Deep inspect packet payloads"
                            >
                              <Eye size={12} className="inline mr-1" />
                              Inspect
                            </button>

                            <button
                              onClick={() => handleDropSingleDeviceStream(protocolId, device.deviceId)}
                              className="px-2.5 py-1 bg-red-600/30 hover:bg-red-600 text-red-200 hover:text-white rounded-lg text-[10px] font-bold uppercase transition-all cursor-pointer"
                              title="Force drop this socket"
                            >
                              Drop
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Deep Raw Packet & Hex Stream Inspector Modal / View */}
          <div className="bg-[#1a102b] border border-purple-500/30 rounded-2xl p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-purple-500/20 pb-3">
              <div className="flex items-center gap-2.5">
                <Terminal className="text-cyan-400 w-5 h-5" />
                <h3 className="text-base font-black text-white uppercase tracking-wider">
                  {lang === 'ru' ? 'Raw Packet & Handshake Hex Inspector' : 'Raw Packet & Handshake Hex Inspector'}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                {(['handshake', 'tls_client_hello', 'data', 'keepalive'] as const).map(pt => (
                  <button
                    key={pt}
                    onClick={() => setSelectedRawPacketType(pt)}
                    className={`px-3 py-1 rounded-xl text-[10px] font-bold uppercase transition-all cursor-pointer ${
                      selectedRawPacketType === pt
                        ? 'bg-cyan-600 text-white'
                        : 'bg-[#23153c] text-gray-400 hover:text-white'
                    }`}
                  >
                    {pt.replace(/_/g, ' ')}
                  </button>
                ))}
              </div>
            </div>

            {/* Hex Dump Render */}
            <div className="bg-[#0f0919] border border-purple-500/20 rounded-xl p-4 font-mono text-xs text-gray-300 leading-relaxed overflow-x-auto space-y-2">
              <div className="text-[10px] text-cyan-400 font-bold uppercase">
                Captured Frame: {selectedRawPacketType.toUpperCase()} | Length: 148 Bytes | Shannon Entropy: 7.942 bits/byte | Checksum: 0x8F9C
              </div>

              {selectedRawPacketType === 'handshake' && (
                <pre className="text-emerald-300/90 whitespace-pre">
{`00000000  01 00 00 00 a4 b2 c8 19  ef 32 99 81 7a 44 21 00  |.........2..zD!.|
00000010  5f 82 3b 10 99 a1 cc bb  41 12 fe 09 88 77 12 34  |._;.....A....w.4|
00000020  77 88 99 aa bb cc dd ee  11 22 33 44 55 66 77 88  |w........"3DUfw.|
00000030  99 00 aa bb cc dd ee ff  01 23 45 67 89 ab cd ef  |.........#Eg....|
00000040  fe dc ba 98 76 54 32 10  a0 b1 c2 d3 e4 f5 06 17  |....vT2.........|
00000050  28 39 4a 5b 6c 7d 8e 9f  11 22 33 44 55 66 77 88  |(9J[l}..."3DUfw.|
00000060  99 aa bb cc dd ee ff 00  12 34 56 78 9a bc de f0  |.........4Vx....|
00000070  aa bb cc dd ee ff 00 11  22 33 44 55 66 77 88 99  |........"3DUfw..|
00000080  ca fe ba be 00 00 00 00  ff ff ff ff 88 99 aa bb  |................|
00000090  [Noise IK Handshake Ephemeral Key + Poly1305 MAC Token Verified]`}
                </pre>
              )}

              {selectedRawPacketType === 'tls_client_hello' && (
                <pre className="text-purple-300/90 whitespace-pre">
{`00000000  16 03 01 02 00 01 00 01  fc 03 03 a1 b2 c3 d4 e5  |................|
00000010  f6 07 18 29 3a 4b 5c 6d  7e 8f 90 a1 b2 c3 d4 e5  |...):K\\m~.......|
00000020  f6 07 18 29 3a 4b 5c 6d  7e 8f 90 20 12 34 56 78  |...):K\\m~.. .4Vx|
00000030  9a bc de f0 12 34 56 78  9a bc de f0 12 34 56 78  |.....4Vx.....4Vx|
00000040  00 20 13 01 13 02 13 03  c0 2b c0 2f c0 2c c0 30  |. .......+./.,.0|
00000050  cca9 cca8 00 9c 00 9d 00  2f 00 35 01 00 01 95 00  |......./.5......|
00000060  00 00 17 00 15 00 00 12  77 77 77 2e 6d 69 63 72  |........www.micr|
00000070  6f 73 6f 66 74 2e 63 6f  6d 00 10 00 0e 00 0c 02  |osoft.com.......|
00000080  68 32 08 68 74 74 70 2f  31 2e 31 00 2b 00 07 06  |h2.http/1.1.+...|
00000090  [REALITY SNI Masquerade: www.microsoft.com | JA4: t13d1516h2_8daaf6152771_027116815da7]`}
                </pre>
              )}

              {selectedRawPacketType === 'data' && (
                <pre className="text-cyan-300/90 whitespace-pre">
{`00000000  04 00 00 00 91 a2 b3 c4  00 00 00 01 88 12 9a bc  |................|
00000010  de f0 11 22 33 44 55 66  77 88 99 aa bb cc dd ee  |..."3DUfw.......|
00000020  ff 00 11 22 33 44 55 66  77 88 99 aa bb cc dd ee  |..."3DUfw.......|
00000030  [ChaCha20-Poly1305 Encrypted Payload Stream | Length: 1360B MTU Standard]`}
                </pre>
              )}

              {selectedRawPacketType === 'keepalive' && (
                <pre className="text-amber-300/90 whitespace-pre">
{`00000000  04 00 00 00 91 a2 b3 c4  00 00 00 00 11 22 33 44  |........."3D|
00000010  55 66 77 88 99 aa bb cc  dd ee ff 00 00 00 00 00  |Ufw.............|
00000020  [Periodic Keepalive Beacon (32-byte authenticated heartbeat | Interval: 25s)]`}
                </pre>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* TAB 4: DEEP TECHNICAL SPECS & RFC DIRECTORY                               */}
      {/* ========================================================================= */}
      {activeDeptTab === 'tech_specs' && (
        <div className="space-y-6">
          <div className="bg-[#211535] border border-purple-500/30 rounded-2xl p-5 space-y-5">
            <h3 className="text-base font-black text-white uppercase tracking-wider flex items-center gap-2 border-b border-purple-500/20 pb-3">
              <Binary className="text-blue-400 w-5 h-5" />
              <span>{lang === 'ru' ? 'Технический Справочник и Спецификации Протоколов' : 'Deep Technical Protocol Specifications & RFC Directory'}</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {protocols.map(proto => (
                <div key={proto.id} className="bg-[#170e24] border border-purple-500/20 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-black text-white">{proto.name}</span>
                    <span className="px-2 py-0.5 bg-purple-500/20 text-purple-300 text-[10px] font-mono rounded">
                      {proto.category.toUpperCase()}
                    </span>
                  </div>

                  <div className="space-y-1.5 text-[11px] text-gray-300 font-mono">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Family:</span>
                      <span>{proto.family}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Transport:</span>
                      <span className="text-cyan-400">{proto.variations[0]?.transport || 'UDP'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Cipher:</span>
                      <span className="text-purple-300">{proto.variations[0]?.encryptionCipher || 'ChaCha20'}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Typical MTU:</span>
                      <span>{proto.variations[0]?.signature.typicalMtu || 1420} bytes</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Entropy Bounds:</span>
                      <span className="text-emerald-400">{proto.variations[0]?.signature.entropyMin} - {proto.variations[0]?.signature.entropyMax}</span>
                    </div>
                  </div>

                  <div className="pt-2 border-t border-purple-500/10 text-[10px] text-gray-400 leading-relaxed font-sans">
                    <strong className="text-purple-300 font-bold block mb-0.5">DPI Evasion Strategy:</strong>
                    {proto.variations[0]?.signature.dpiEvasionTechnique || 'Standard Protocol Envelope'}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
