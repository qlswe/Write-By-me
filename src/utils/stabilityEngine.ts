import { CircuitBreakerState, NetworkStabilityMetrics, ProxyRoutingMode } from '../types/cdn';
import { logger } from './logger';

class StabilityEngine {
  private circuitBreakers: Map<string, CircuitBreakerState> = new Map();
  private maxFailures = 3;
  private coolDownMs = 15000; // 15 seconds cooldown for tripped endpoints

  private totalRequests = 0;
  private successfulRequests = 0;
  private failedRequests = 0;
  private healedRequests = 0;

  private pingHistory: number[] = [];
  private jitterHistory: number[] = [];
  private packetLossEstimates: boolean[] = []; // true = success, false = dropped
  private maxHistorySize = 30;

  private offlineSyncQueue: Array<{
    id: string;
    url: string;
    options: any;
    timestamp: number;
    retryCount: number;
  }> = [];

  constructor() {
    // Listen to online event to auto-flush offline queue
    if (typeof window !== 'undefined') {
      window.addEventListener('online', () => {
        logger.info('Network connection restored. Auto-healing offline queue...', null, 'StabilityEngine');
        this.flushOfflineQueue();
      });
    }
  }

  /**
   * Checks whether a circuit breaker allows calling an endpoint
   */
  public canExecute(endpoint: string): boolean {
    const cb = this.circuitBreakers.get(endpoint);
    if (!cb) return true;

    const now = Date.now();
    if (cb.state === 'OPEN') {
      if (now >= cb.nextAttemptTime) {
        cb.state = 'HALF_OPEN';
        logger.info(`Circuit breaker HALF_OPEN probe for endpoint ${endpoint}`, null, 'StabilityEngine');
        return true;
      }
      return false;
    }
    return true;
  }

  /**
   * Records success for an endpoint and resets failure counts
   */
  public recordSuccess(endpoint: string, latencyMs?: number): void {
    this.totalRequests++;
    this.successfulRequests++;
    this.packetLossEstimates.push(true);
    if (this.packetLossEstimates.length > this.maxHistorySize) {
      this.packetLossEstimates.shift();
    }

    if (typeof latencyMs === 'number' && latencyMs >= 0) {
      this.recordLatency(latencyMs);
    }

    let cb = this.circuitBreakers.get(endpoint);
    if (!cb) {
      cb = {
        endpoint,
        state: 'CLOSED',
        failureCount: 0,
        successCount: 1,
        lastFailureTime: 0,
        nextAttemptTime: 0
      };
      this.circuitBreakers.set(endpoint, cb);
    } else {
      cb.successCount++;
      if (cb.state === 'HALF_OPEN') {
        cb.state = 'CLOSED';
        cb.failureCount = 0;
        logger.info(`Circuit breaker healed and CLOSED for endpoint ${endpoint}`, null, 'StabilityEngine');
      }
    }
  }

  /**
   * Records a failure for an endpoint and trips circuit breaker if threshold reached
   */
  public recordFailure(endpoint: string, error?: any): void {
    this.totalRequests++;
    this.failedRequests++;
    this.packetLossEstimates.push(false);
    if (this.packetLossEstimates.length > this.maxHistorySize) {
      this.packetLossEstimates.shift();
    }

    let cb = this.circuitBreakers.get(endpoint);
    const now = Date.now();

    if (!cb) {
      cb = {
        endpoint,
        state: 'CLOSED',
        failureCount: 1,
        successCount: 0,
        lastFailureTime: now,
        nextAttemptTime: 0
      };
      this.circuitBreakers.set(endpoint, cb);
    } else {
      cb.failureCount++;
      cb.lastFailureTime = now;
    }

    if (cb.failureCount >= this.maxFailures || cb.state === 'HALF_OPEN') {
      cb.state = 'OPEN';
      cb.nextAttemptTime = now + this.coolDownMs;
      logger.warn(`Circuit breaker TRIPPED to OPEN for ${endpoint}. Rerouting traffic...`, {
        error: error?.message || error,
        cooldownSeconds: this.coolDownMs / 1000
      }, 'StabilityEngine');
    }
  }

  /**
   * Records a healed/fallback request
   */
  public recordHealed(): void {
    this.healedRequests++;
  }

  public recordHealedRequest(): void {
    this.healedRequests++;
  }

  /**
   * Records latency and calculates instantaneous jitter
   */
  public recordLatency(pingMs: number): void {
    if (this.pingHistory.length > 0) {
      const prevPing = this.pingHistory[this.pingHistory.length - 1];
      const jitter = Math.abs(pingMs - prevPing);
      this.jitterHistory.push(jitter);
      if (this.jitterHistory.length > this.maxHistorySize) {
        this.jitterHistory.shift();
      }
    }

    this.pingHistory.push(pingMs);
    if (this.pingHistory.length > this.maxHistorySize) {
      this.pingHistory.shift();
    }
  }

  /**
   * Resilient executor with exponential backoff, jitter, and automatic failover
   */
  public async executeWithAutoHealing<T>(
    operationName: string,
    primaryTask: () => Promise<T>,
    fallbackTasks: Array<() => Promise<T>> = [],
    maxRetries = 2
  ): Promise<T> {
    // 1. Try Primary Task with Retries
    let lastError: any = null;

    for (let attempt = 0; attempt <= maxRetries; attempt++) {
      try {
        const start = performance.now();
        const result = await primaryTask();
        const latency = Math.round(performance.now() - start);
        this.recordSuccess(operationName, latency);
        return result;
      } catch (err: any) {
        lastError = err;
        this.recordFailure(operationName, err);

        if (attempt < maxRetries) {
          // Exponential backoff + Jitter: 150ms, 350ms, etc.
          const delay = Math.pow(2, attempt) * 150 + Math.random() * 100;
          await new Promise(r => setTimeout(r, delay));
        }
      }
    }

    // 2. If Primary Failed, try Fallback Tasks in sequence
    if (fallbackTasks.length > 0) {
      logger.warn(`Primary route ${operationName} failed after ${maxRetries + 1} attempts. Activating Auto-Healing Failover...`, null, 'StabilityEngine');

      for (let i = 0; i < fallbackTasks.length; i++) {
        try {
          const fallbackFn = fallbackTasks[i];
          const result = await fallbackFn();
          this.recordHealed();
          logger.info(`Auto-Healing successful via Failover Route #${i + 1} for ${operationName}`, null, 'StabilityEngine');
          return result;
        } catch (fallbackErr) {
          logger.warn(`Failover Route #${i + 1} also failed:`, fallbackErr, 'StabilityEngine');
        }
      }
    }

    throw lastError || new Error(`Network operation ${operationName} failed across all redundant paths`);
  }

  /**
   * Enqueues an action to be executed when back online
   */
  public enqueueOfflineSync(url: string, options: any): void {
    const id = `sync_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`;
    this.offlineSyncQueue.push({
      id,
      url,
      options,
      timestamp: Date.now(),
      retryCount: 0
    });
    logger.info(`Action enqueued for background sync (Queue length: ${this.offlineSyncQueue.length})`, { url }, 'StabilityEngine');
  }

  public async flushOfflineQueue(): Promise<void> {
    if (this.offlineSyncQueue.length === 0) return;
    const queueToProcess = [...this.offlineSyncQueue];
    this.offlineSyncQueue = [];

    for (const item of queueToProcess) {
      try {
        await fetch(item.url, item.options);
        this.recordHealed();
      } catch {
        if (item.retryCount < 3) {
          item.retryCount++;
          this.offlineSyncQueue.push(item);
        }
      }
    }
  }

  /**
   * Computes comprehensive Network Stability Metrics
   */
  public getMetrics(activeNodeId = 'node-global-anycast', routingMode: ProxyRoutingMode = 'auto_fastest'): NetworkStabilityMetrics {
    const avgPing = this.pingHistory.length > 0
      ? Math.round(this.pingHistory.reduce((a, b) => a + b, 0) / this.pingHistory.length)
      : 28;

    const avgJitter = this.jitterHistory.length > 0
      ? Math.round(this.jitterHistory.reduce((a, b) => a + b, 0) / this.jitterHistory.length)
      : 2;

    const droppedCount = this.packetLossEstimates.filter(x => !x).length;
    const packetLossPct = this.packetLossEstimates.length > 0
      ? Math.round((droppedCount / this.packetLossEstimates.length) * 100)
      : 0;

    // Stability Score calculation: Base 100 - penalties for failures/loss/jitter
    let score = 100;
    if (packetLossPct > 0) score -= packetLossPct * 2;
    if (avgJitter > 20) score -= Math.min(25, avgJitter);
    if (avgPing > 300) score -= 15;
    if (this.failedRequests > 0) {
      const failRatio = this.failedRequests / (this.totalRequests || 1);
      score -= Math.round(failRatio * 20);
    }
    score = Math.max(10, Math.min(100, Math.round(score)));

    return {
      stabilityScore: score,
      averagePingMs: avgPing,
      jitterMs: avgJitter,
      packetLossPct,
      activeNodeId,
      routingMode,
      totalRequests: this.totalRequests,
      successfulRequests: this.successfulRequests,
      failedRequests: this.failedRequests,
      healedRequests: this.healedRequests,
      swarmedBytesSaved: Math.round(this.healedRequests * 48.2 * 1024),
      uptimeSeconds: typeof performance !== 'undefined' ? Math.round(performance.now() / 1000) : 0,
      lastSyncTimestamp: Date.now()
    };
  }

  /**
   * Resets all circuit breakers
   */
  public resetCircuitBreakers(): void {
    this.circuitBreakers.clear();
    logger.info('All network circuit breakers have been reset to CLOSED state', null, 'StabilityEngine');
  }

  public getCircuitBreakers(): CircuitBreakerState[] {
    return Array.from(this.circuitBreakers.values());
  }
}

export const stabilityEngine = new StabilityEngine();
