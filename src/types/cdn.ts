export type CdnNodeRegion = 
  | 'eu-central' 
  | 'eu-north' 
  | 'eu-west'
  | 'ap-east' 
  | 'ap-south' 
  | 'ap-southeast'
  | 'us-east' 
  | 'us-west' 
  | 'us-central'
  | 'kz-central' 
  | 'me-south'
  | 'sa-east'
  | 'global'
  | 'p2p-mesh'
  | 'decentralized';

export type CdnNodeType = 'edge' | 'relay' | 'mirror' | 'p2p_ipv6' | 'ipfs_mesh' | 'worker_edge' | 'fallback';

export type CdnNodeStatus = 'operational' | 'optimal' | 'degraded' | 'offline' | 'checking';

export interface CdnNode {
  id: string;
  name: string;
  locationName: string;
  flag: string;
  region: CdnNodeRegion;
  type: CdnNodeType;
  endpoint: string;
  backupEndpoint?: string;
  isIpv6Native: boolean;
  status: CdnNodeStatus;
  pingMs: number | null;
  loadPct: number;
  uptimePct: number;
  bandwidthCap: string;
  features: string[];
  isCustom?: boolean;
}

export type ProxyRoutingMode = 
  | 'auto_fastest'         // Automatically picks lowest ping CDN node
  | 'max_stability'        // Dual-channel multi-CDN parallel/fallback fetching
  | 'direct_ipv6'          // Pure AHA Protocol v6 Zero-NAT direct stream
  | 'anti_block_tunnel'    // Enhanced header scrambling and anti-DPI proxy
  | 'p2p_swarmed_mesh'     // Swarm P2P cache mesh & WebRTC data channels
  | 'ipfs_gateway_bridge'  // IPFS / Web3 decentralized static pinning
  | 'hedge_racing'         // Race multiple CDN origins & cancel slower requests
  | 'custom_node';         // User specified node

export interface CircuitBreakerState {
  endpoint: string;
  state: 'CLOSED' | 'OPEN' | 'HALF_OPEN';
  failureCount: number;
  successCount: number;
  lastFailureTime: number;
  nextAttemptTime: number;
}

export interface NetworkStabilityMetrics {
  stabilityScore: number; // 0 - 100%
  averagePingMs: number;
  jitterMs: number;
  packetLossPct: number;
  activeNodeId: string;
  isManualOverride?: boolean;
  manualNodeId?: string | null;
  routingMode: ProxyRoutingMode;
  totalRequests: number;
  successfulRequests: number;
  failedRequests: number;
  healedRequests: number;
  swarmedBytesSaved: number;
  uptimeSeconds: number;
  lastSyncTimestamp: number;
}

export interface CdnNodeSuggestion {
  id: string;
  suggestedNode: CdnNode;
  currentNode: CdnNode;
  pingDifferenceMs: number;
  improvementPct: number;
  timestamp: number;
  reason: string;
  autoApplied?: boolean;
}

export interface AutoPingConfig {
  enabled: boolean;
  intervalSeconds: number;
  autoApply: boolean;
  lastRunTimestamp: number | null;
  isRunning: boolean;
  nodesCheckedCount: number;
}

export interface TracerouteHop {
  hopNumber: number;
  name: string;
  host: string;
  ip: string;
  latencyMs: number;
  location: string;
  status: 'passed' | 'degraded' | 'failed';
  protocol: string;
  details: string;
}

export interface TracerouteResult {
  targetUrl: string;
  nodeName: string;
  nodeLocation: string;
  totalDurationMs: number;
  hops: TracerouteHop[];
  dnsLookupMs: number;
  tcpHandshakeMs: number;
  tlsHandshakeMs: number;
  ttfbMs: number;
  contentDownloadMs: number;
  cipherSuite: string;
  httpVersion: string;
  cacheStatus: 'HIT' | 'MISS' | 'DYNAMIC' | 'SWARM_CACHED';
  timestamp: number;
}

export type ChaosScenarioType = 
  | 'vercel_500_outage'
  | 'bgp_route_blackhole'
  | 'high_latency_spike'
  | 'packet_loss_storm'
  | 'ssl_certificate_revocation'
  | 'edge_ddos_flood';

export interface ChaosScenario {
  id: ChaosScenarioType;
  title: string;
  description: string;
  impactLevel: 'CRITICAL' | 'HIGH' | 'MEDIUM';
  resilienceMechanism: string;
}

export interface ChaosSimulationLog {
  timestamp: number;
  phase: string;
  message: string;
  type: 'info' | 'warning' | 'error' | 'success';
  metricDelta?: string;
}

export interface SpeedTestResult {
  downloadSpeedMbps: number;
  uploadSpeedMbps: number;
  pingMs: number;
  jitterMs: number;
  testedNode: CdnNode;
  ratingGrade: 'A+' | 'A' | 'B' | 'C' | 'D';
  transferredBytes: number;
  durationSeconds: number;
  timestamp: number;
}

export interface LatencyDataPoint {
  time: string;
  timestamp: number;
  activePing: number;
  euAverage: number;
  apAverage: number;
  usAverage: number;
  p2pMesh: number;
}

