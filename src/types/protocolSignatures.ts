export type ProtocolCategory = 'vpn' | 'proxy' | 'dns';

export type ProtocolFamily = 
  | 'wireguard'
  | 'amnezia_wg'
  | 'openvpn'
  | 'shadowsocks'
  | 'vless'
  | 'vmess'
  | 'trojan'
  | 'tuic'
  | 'hysteria2'
  | 'ikev2'
  | 'socks5'
  | 'http_proxy'
  | 'tor_obfs4'
  | 'mtproto'
  | 'doh'
  | 'dot'
  | 'doq'
  | 'odoh'
  | 'dnscrypt'
  | 'standard_dns'
  | 'tailscale'
  | 'zerotier'
  | 'warp';

export type ProtocolStatus = 'active' | 'disabled' | 'blocked' | 'throttled' | 'quarantined';

export type TransportLayer = 'UDP' | 'TCP' | 'QUIC' | 'WebSocket' | 'gRPC' | 'HTTP/2' | 'HTTP/3' | 'TLS' | 'IP-Encapsulation';

export interface PacketSignatureSpec {
  entropyMin: number; // 0.0 - 8.0
  entropyMax: number;
  handshakeLengthRange: [number, number];
  typicalMtu: number;
  tlsAlpn?: string[];
  ja3Fingerprint?: string;
  ja4Fingerprint?: string;
  dohEndpointPattern?: string;
  dpiEvasionTechnique: string;
  headerScrambleHexPattern: string;
}

export interface ProtocolVariation {
  id: string;
  name: string;
  transport: TransportLayer;
  obfuscation: string;
  encryptionCipher: string;
  defaultPorts: number[];
  signature: PacketSignatureSpec;
  discoveredAt: number;
  confidenceScorePct: number;
  trafficSampleCount: number;
}

export interface DeviceProtocolUsage {
  deviceId: string;
  devicePlatform: string;
  browserInfo: string;
  ipSubnet: string;
  firstSeen: number;
  lastSeen: number;
  totalPackets: number;
  bytesTransferred: number;
  avgLatencyMs: number;
  activeConnections: number;
  status: 'connected' | 'idle' | 'dropped' | 'blocked';
  trustScore: number; // 0 - 100
  anomaliesDetected: string[];
}

export interface CumulativeProtocolStats {
  totalPacketsObserved: number;
  totalBytesObserved: number;
  averageLatencyMs: number;
  packetLossPct: number;
  dpiResistanceRating: number; // 0 - 100
  entropyScoreAvg: number; // 0.0 - 8.0
  activeStreamsCount: number;
  discoveredVariationsCount: number;
  lastHandshakeDetected: number;
  killSwitchTriggeredCount: number;
  resetConnectionsCount: number;
  historyPoints: {
    timestamp: number;
    latencyMs: number;
    packets: number;
    throughputKbps: number;
  }[];
}

export interface ProtocolLearningLogEntry {
  id: string;
  timestamp: number;
  event: string;
  detail: string;
  severity: 'info' | 'learn' | 'warning' | 'threat';
}

export interface ProtocolDefinition {
  id: string;
  name: string;
  category: ProtocolCategory;
  family: ProtocolFamily;
  tag: string;
  iconName: string;
  description: string;
  status: ProtocolStatus;
  antiDpiRating: 'Maximum' | 'High' | 'Medium' | 'Low' | 'Zero';
  governancePolicy: {
    isKillSwitched: boolean;
    isPermanentlyBlocked: boolean;
    rateLimitKbps?: number;
    requireAuthToken: boolean;
    blockSuspiciousDevices: boolean;
    activeRuleCount: number;
  };
  variations: ProtocolVariation[];
  connectedDevices: DeviceProtocolUsage[];
  stats: CumulativeProtocolStats;
  signatureHexPreview: string;
  learningLog: ProtocolLearningLogEntry[];
}

export interface ProtocolCatalogFilter {
  category: 'all' | ProtocolCategory;
  status: 'all' | ProtocolStatus;
  searchQuery: string;
  transportFilter: 'all' | TransportLayer;
  antiDpiFilter: 'all' | 'Maximum' | 'High' | 'Medium' | 'Low';
}

export interface GlobalGovernanceState {
  allVpnsEnabled: boolean;
  allProxiesEnabled: boolean;
  allDnsEnabled: boolean;
  globalKillSwitchActive: boolean;
  signatureLearningEngineActive: boolean;
  autoQuarantineSuspiciousPackets: boolean;
  totalActiveStreams: number;
  totalDevicesObserved: number;
  lastGlobalResetTime?: number;
}
