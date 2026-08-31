import { safeStorage } from './securityStorage';
import { Language } from '../data/translations';

export type WarpQueryType =
  | 'pity_calculation'
  | 'simulation_batch'
  | 'drop_rate_matrix'
  | 'relic_optimizer'
  | 'banner_analysis';

export interface WarpQueryResult {
  stellarJadesNeeded?: number;
  specialPassesNeeded?: number;
  estimatedWarps?: number;
  guaranteedPulls?: number;
  winProbability?: number; // 0 to 100%
  softPityThreshold?: number;
  simulatedPulls?: Array<{
    id: string;
    name: string;
    rarity: 3 | 4 | 5;
    pityCount: number;
    isRateUp: boolean;
    element?: string;
  }>;
  probabilities?: {
    at20Warps: number;
    at50Warps: number;
    at75Warps: number;
    at90Warps: number;
    at160Warps: number;
    at180Warps: number;
  };
  relicExpectation?: {
    critScore: number;
    chanceOfBestRoll: number;
    averageRollsToTarget: number;
    comment: string;
  };
  bannerScore?: number;
  statsSummary: string[];
}

export interface WarpQueryRecord {
  id: string;
  type: WarpQueryType;
  title: string;
  summary: string;
  params: Record<string, any>;
  result: WarpQueryResult;
  isPinned?: boolean;
  createdAt: number;
  lastAccessedAt: number;
  executionTimeMs: number;
  fromCache?: boolean;
  hash: string;
}

const STORAGE_KEY = 'aha_warp_query_cache_v1';
const MAX_CACHE_ENTRIES = 60;

/**
 * Validate and sanitize a record loaded from untrusted storage
 */
function sanitizeWarpRecord(raw: any): WarpQueryRecord | null {
  if (!raw || typeof raw !== 'object') return null;

  // Prevent prototype pollution
  if (raw.__proto__ !== Object.prototype && raw.__proto__ !== null) {
    return null;
  }

  const validTypes: WarpQueryType[] = [
    'pity_calculation',
    'simulation_batch',
    'drop_rate_matrix',
    'relic_optimizer',
    'banner_analysis',
  ];

  const type = validTypes.includes(raw.type) ? raw.type : 'pity_calculation';
  const id = typeof raw.id === 'string' && raw.id.length > 0 ? String(raw.id).slice(0, 80) : `wq_${Date.now()}`;
  const title = typeof raw.title === 'string' ? String(raw.title).slice(0, 200) : 'Warp Operation';
  const summary = typeof raw.summary === 'string' ? String(raw.summary).slice(0, 400) : '';
  const params = raw.params && typeof raw.params === 'object' ? { ...raw.params } : {};
  const hash = typeof raw.hash === 'string' ? String(raw.hash).slice(0, 300) : generateQueryHash(type, params);
  
  const result: WarpQueryResult = {
    stellarJadesNeeded: typeof raw.result?.stellarJadesNeeded === 'number' ? raw.result.stellarJadesNeeded : undefined,
    specialPassesNeeded: typeof raw.result?.specialPassesNeeded === 'number' ? raw.result.specialPassesNeeded : undefined,
    estimatedWarps: typeof raw.result?.estimatedWarps === 'number' ? raw.result.estimatedWarps : undefined,
    guaranteedPulls: typeof raw.result?.guaranteedPulls === 'number' ? raw.result.guaranteedPulls : undefined,
    winProbability: typeof raw.result?.winProbability === 'number' ? raw.result.winProbability : undefined,
    softPityThreshold: typeof raw.result?.softPityThreshold === 'number' ? raw.result.softPityThreshold : undefined,
    simulatedPulls: Array.isArray(raw.result?.simulatedPulls) ? raw.result.simulatedPulls.slice(0, 200) : undefined,
    probabilities: raw.result?.probabilities ? { ...raw.result.probabilities } : undefined,
    relicExpectation: raw.result?.relicExpectation ? { ...raw.result.relicExpectation } : undefined,
    bannerScore: typeof raw.result?.bannerScore === 'number' ? raw.result.bannerScore : undefined,
    statsSummary: Array.isArray(raw.result?.statsSummary) ? raw.result.statsSummary.map(String).slice(0, 10) : [],
  };

  return {
    id,
    type,
    title,
    summary,
    params,
    result,
    isPinned: Boolean(raw.isPinned),
    createdAt: typeof raw.createdAt === 'number' ? raw.createdAt : Date.now(),
    lastAccessedAt: typeof raw.lastAccessedAt === 'number' ? raw.lastAccessedAt : Date.now(),
    executionTimeMs: typeof raw.executionTimeMs === 'number' ? Math.max(0, raw.executionTimeMs) : 1,
    fromCache: Boolean(raw.fromCache),
    hash,
  };
}

/**
 * Generate a deterministic hash for given query type and params
 */
export function generateQueryHash(type: WarpQueryType, params: Record<string, any>): string {
  try {
    const keys = Object.keys(params).sort();
    const normalized = keys.map(k => `${k}:${JSON.stringify(params[k])}`).join('|');
    return `${type}__${normalized}`;
  } catch {
    return `${type}__${Date.now()}`;
  }
}

/**
 * Retrieve cached Warp Ahi queries from local storage
 */
export function getWarpQueryHistory(lang: Language = 'ru'): WarpQueryRecord[] {
  try {
    const raw = typeof window !== 'undefined'
      ? window.localStorage.getItem(STORAGE_KEY) || safeStorage.getItem(STORAGE_KEY)
      : null;

    if (!raw) return getDefaultPresetQueries(lang);
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) {
      const sanitized = parsed.map(sanitizeWarpRecord).filter((item): item is WarpQueryRecord => item !== null);
      if (sanitized.length > 0) {
        return sanitized;
      }
    }
  } catch (e) {
    console.warn('[WarpQueryCache] Error reading local storage cache:', e);
  }
  return getDefaultPresetQueries(lang);
}

/**
 * Persist query cache list to localStorage
 */
export function saveWarpQueryHistory(records: WarpQueryRecord[]): void {
  try {
    const cleanList = records.slice(0, MAX_CACHE_ENTRIES);
    const serialized = JSON.stringify(cleanList);
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.setItem(STORAGE_KEY, serialized);
    }
    safeStorage.setItem(STORAGE_KEY, serialized);
  } catch (e) {
    console.warn('[WarpQueryCache] Failed to save query history:', e);
  }
}

/**
 * Find an exact cached query if already computed with identical params
 */
export function findCachedQuery(type: WarpQueryType, params: Record<string, any>): WarpQueryRecord | null {
  const hash = generateQueryHash(type, params);
  const history = getWarpQueryHistory();
  const found = history.find(item => item.hash === hash);
  if (found) {
    // Touch lastAccessedAt
    found.lastAccessedAt = Date.now();
    found.fromCache = true;
    saveWarpQueryHistory(history);
    return found;
  }
  return null;
}

/**
 * Store a newly computed query operation in the local storage cache
 */
export function cacheWarpQuery(record: Omit<WarpQueryRecord, 'id' | 'createdAt' | 'lastAccessedAt'>): WarpQueryRecord {
  const history = getWarpQueryHistory();
  const hash = record.hash || generateQueryHash(record.type, record.params);
  
  // Remove existing match with identical hash to push freshest to top
  const filtered = history.filter(item => item.hash !== hash);

  const newRecord: WarpQueryRecord = {
    ...record,
    id: `wq_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    hash,
    createdAt: Date.now(),
    lastAccessedAt: Date.now(),
    fromCache: false,
  };

  // Keep pinned items at top, then newest
  const pinned = filtered.filter(i => i.isPinned);
  const unpinned = filtered.filter(i => !i.isPinned);
  const updated = newRecord.isPinned ? [newRecord, ...pinned, ...unpinned] : [...pinned, newRecord, ...unpinned];

  saveWarpQueryHistory(updated);
  return newRecord;
}

/**
 * Toggle pin status for a query
 */
export function togglePinWarpQuery(id: string): WarpQueryRecord[] {
  const history = getWarpQueryHistory();
  const updated = history.map(item => {
    if (item.id === id) {
      return { ...item, isPinned: !item.isPinned };
    }
    return item;
  });

  // Re-sort so pinned items remain at top
  const pinned = updated.filter(i => i.isPinned);
  const unpinned = updated.filter(i => !i.isPinned);
  const sorted = [...pinned, ...unpinned];

  saveWarpQueryHistory(sorted);
  return sorted;
}

/**
 * Delete a specific cached query
 */
export function deleteCachedWarpQuery(id: string): WarpQueryRecord[] {
  const history = getWarpQueryHistory();
  const updated = history.filter(item => item.id !== id);
  saveWarpQueryHistory(updated);
  return updated;
}

/**
 * Clear the entire query history cache
 */
export function clearWarpQueryCache(): void {
  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      window.localStorage.removeItem(STORAGE_KEY);
    }
    safeStorage.removeItem(STORAGE_KEY);
  } catch (e) {
    console.warn('[WarpQueryCache] Error clearing cache:', e);
  }
}

/**
 * Export cache as JSON string
 */
export function exportWarpQueryCacheJSON(): string {
  const history = getWarpQueryHistory();
  return JSON.stringify(history, null, 2);
}

/**
 * Import cache from JSON string with strict validation
 */
export function importWarpQueryCacheJSON(jsonString: string): { success: boolean; count: number; error?: string } {
  try {
    const parsed = JSON.parse(jsonString);
    if (!Array.isArray(parsed)) {
      return { success: false, count: 0, error: 'Input must be a JSON array of query records' };
    }
    const sanitized = parsed.map(sanitizeWarpRecord).filter((r): r is WarpQueryRecord => r !== null);
    if (sanitized.length === 0) {
      return { success: false, count: 0, error: 'No valid records found in JSON' };
    }
    saveWarpQueryHistory(sanitized);
    return { success: true, count: sanitized.length };
  } catch (e: any) {
    return { success: false, count: 0, error: e?.message || 'Invalid JSON format' };
  }
}

/**
 * Math Engine: Computes real Warp Ahi operation results & checks cache
 */
export function executeWarpOperation(
  type: WarpQueryType,
  params: Record<string, any>,
  forceFresh = false,
  lang: Language = 'ru'
): WarpQueryRecord {
  const startTime = performance.now();

  // 1. Cache Check
  if (!forceFresh) {
    const cached = findCachedQuery(type, params);
    if (cached) {
      return {
        ...cached,
        fromCache: true,
        executionTimeMs: 0.1, // Instant local cache recall
      };
    }
  }

  // 2. Perform Computation based on operation type
  let result: WarpQueryResult = { statsSummary: [] };
  let title = 'Warp Operation';
  let summary = '';

  const isRu = lang === 'ru';
  const isZh = lang === 'zh';
  const isDe = lang === 'de';
  const isFr = lang === 'fr';
  const isBy = lang === 'by';

  switch (type) {
    case 'pity_calculation': {
      const currentPity = Math.max(0, Math.min(89, Number(params.currentPity ?? 0)));
      const isGuaranteed = Boolean(params.isGuaranteed);
      const targetCopies = Math.max(1, Math.min(7, Number(params.targetCopies ?? 1)));
      const currentJades = Math.max(0, Number(params.currentJades ?? 0));
      const targetName = params.targetName || (isRu ? '5★ Аха — Эон Радости' : '5★ Aha — Aeon of Elation');

      // Soft pity kicks in at 74 pulls, hard pity is 90 pulls
      const pullsForFirst5Star = isGuaranteed ? (90 - currentPity) : ((90 - currentPity) + 45); // Avg with 50/50
      const totalPullsNeeded = Math.max(1, pullsForFirst5Star + (targetCopies - 1) * (isGuaranteed ? 90 : 120));
      const totalJadesNeeded = totalPullsNeeded * 160;
      const jadesShortfall = Math.max(0, totalJadesNeeded - currentJades);
      const passesShortfall = Math.ceil(jadesShortfall / 160);

      // Probabilities
      const p20 = calculateCumulative5StarProb(currentPity, 20);
      const p50 = calculateCumulative5StarProb(currentPity, 50);
      const p75 = calculateCumulative5StarProb(currentPity, 75);
      const p90 = 100;
      const p160 = isGuaranteed ? 100 : 99.4;
      const p180 = 100;

      if (isRu) {
        title = `Расчёт Гаранта: ${targetName} (E${targetCopies - 1})`;
        summary = `Круток до цели: ~${totalPullsNeeded} шт. (Нужно ${totalJadesNeeded.toLocaleString()} ✦). Дефицит: ${jadesShortfall.toLocaleString()} ✦`;
      } else if (isBy) {
        title = `Разлік Гаранта: ${targetName} (E${targetCopies - 1})`;
        summary = `Крутак да мэты: ~${totalPullsNeeded} шт. (Трэба ${totalJadesNeeded.toLocaleString()} ✦). Дэфіцыт: ${jadesShortfall.toLocaleString()} ✦`;
      } else if (isZh) {
        title = `保底概率演算：${targetName} (E${targetCopies - 1})`;
        summary = `预计所需跃迁：约${totalPullsNeeded}次（需${totalJadesNeeded.toLocaleString()}星琼）。缺口：${jadesShortfall.toLocaleString()}星琼`;
      } else if (isDe) {
        title = `Pity-Kalkulation: ${targetName} (E${targetCopies - 1})`;
        summary = `Erforderliche Warps: ca. ${totalPullsNeeded} (Benötigt ${totalJadesNeeded.toLocaleString()} ✦). Defizit: ${jadesShortfall.toLocaleString()} ✦`;
      } else if (isFr) {
        title = `Calcul du Pity : ${targetName} (E${targetCopies - 1})`;
        summary = `Sauts requis : env. ${totalPullsNeeded} (Nécessite ${totalJadesNeeded.toLocaleString()} ✦). Déficit : ${jadesShortfall.toLocaleString()} ✦`;
      } else {
        title = `Pity Requirement: ${targetName} (E${targetCopies - 1})`;
        summary = `Estimated Warps: ~${totalPullsNeeded} (Requires ${totalJadesNeeded.toLocaleString()} ✦). Shortfall: ${jadesShortfall.toLocaleString()} ✦`;
      }

      result = {
        stellarJadesNeeded: totalJadesNeeded,
        specialPassesNeeded: totalPullsNeeded,
        estimatedWarps: totalPullsNeeded,
        guaranteedPulls: isGuaranteed ? (90 - currentPity) : (180 - currentPity),
        winProbability: isGuaranteed ? 100 : 56.4,
        softPityThreshold: Math.max(0, 74 - currentPity),
        probabilities: {
          at20Warps: Math.round(p20 * 10) / 10,
          at50Warps: Math.round(p50 * 10) / 10,
          at75Warps: Math.round(p75 * 10) / 10,
          at90Warps: p90,
          at160Warps: Math.round(p160 * 10) / 10,
          at180Warps: p180,
        },
        statsSummary: isRu ? [
          `Базовый шанс 5★: 0.6% | Шанс 4★: 5.1%`,
          `Начало софт-гаранта: с 74-й крутки (+6% за каждый прыжок)`,
          isGuaranteed ? `Гарант активирован (100% баннерный персонаж)` : `Режим 50/50 (при проигрыше следующий 5★ 100% баннерный)`,
          `Необходимо накопить: ${jadesShortfall.toLocaleString()} ✦ (${passesShortfall} Особых Пропусков)`,
        ] : [
          `Base 5★ rate: 0.6% | Base 4★ rate: 5.1%`,
          `Soft pity starts at pull 74 (+6% per additional warp)`,
          isGuaranteed ? `Guaranteed active (100% featured character)` : `50/50 Mode (guaranteed next upon losing)`,
          `Target accumulation: ${jadesShortfall.toLocaleString()} ✦ (${passesShortfall} Special Passes)`,
        ]
      };
      break;
    }

    case 'simulation_batch': {
      const warpCount = Math.max(1, Math.min(500, Number(params.warpCount ?? 50)));
      let simPity5 = Math.max(0, Math.min(89, Number(params.currentPity ?? 0)));
      let simPity4 = 0;
      let simGuaranteed = Boolean(params.isGuaranteed);
      const pulls: WarpQueryResult['simulatedPulls'] = [];

      const pool5 = [
        { name: isRu ? 'Аха — Эон Радости' : 'Aha — Aeon of Elation', element: 'Quantum' },
        { name: isRu ? 'Искорка' : 'Sparkle', element: 'Quantum' },
        { name: isRu ? 'Чёрный Лебедь' : 'Black Swan', element: 'Wind' },
        { name: isRu ? 'Авантюрин' : 'Aventurine', element: 'Imaginary' },
        { name: isRu ? 'Броня' : 'Bronya', element: 'Wind' },
        { name: isRu ? 'Клара' : 'Clara', element: 'Physical' },
      ];
      const pool4 = [
        { name: isRu ? 'Сампо (Недотёпа)' : 'Sampo Koski', element: 'Wind' },
        { name: isRu ? 'Цинцюэ' : 'Qingque', element: 'Quantum' },
        { name: isRu ? 'Гуйнайфэнь' : 'Guinaifen', element: 'Fire' },
        { name: isRu ? 'Герта' : 'Herta', element: 'Ice' },
      ];

      for (let i = 1; i <= warpCount; i++) {
        simPity5++;
        simPity4++;

        // Base rate 0.6%, soft pity starts at 74
        let base5Chance = 0.006;
        if (simPity5 >= 74) {
          base5Chance += (simPity5 - 73) * 0.06;
        }

        const roll = Math.random();
        if (roll < base5Chance || simPity5 >= 90) {
          const isRateUp = simGuaranteed || Math.random() < 0.56;
          const picked = isRateUp
            ? pool5[Math.floor(Math.random() * 2)]
            : pool5[Math.floor(Math.random() * pool5.length)];

          pulls.push({
            id: `sim_5_${i}`,
            name: picked.name,
            rarity: 5,
            pityCount: simPity5,
            isRateUp,
            element: picked.element,
          });
          simPity5 = 0;
          simGuaranteed = !isRateUp;
        } else if (simPity4 >= 10 || roll < 0.051) {
          const picked4 = pool4[Math.floor(Math.random() * pool4.length)];
          pulls.push({
            id: `sim_4_${i}`,
            name: picked4.name,
            rarity: 4,
            pityCount: simPity4,
            isRateUp: Math.random() > 0.5,
            element: picked4.element,
          });
          simPity4 = 0;
        }
      }

      const fiveStarCount = pulls.filter(p => p.rarity === 5).length;
      const fourStarCount = pulls.filter(p => p.rarity === 4).length;

      if (isRu) {
        title = `Симуляция ${warpCount} прыжков Варпа`;
        summary = `Выбито: ${fiveStarCount}x 5★, ${fourStarCount}x 4★. Затраты: ${(warpCount * 160).toLocaleString()} ✦`;
      } else {
        title = `Simulation of ${warpCount} Astral Warps`;
        summary = `Acquired: ${fiveStarCount}x 5★, ${fourStarCount}x 4★. Cost: ${(warpCount * 160).toLocaleString()} ✦`;
      }

      result = {
        estimatedWarps: warpCount,
        stellarJadesNeeded: warpCount * 160,
        specialPassesNeeded: warpCount,
        simulatedPulls: pulls,
        statsSummary: isRu ? [
          `Смоделировано круток: ${warpCount}`,
          `Получено легендарных 5★: ${fiveStarCount}`,
          `Получено эпических 4★: ${fourStarCount}`,
          `Текущий остаток гаранта 5★: ${simPity5}/90`,
        ] : [
          `Simulated warps: ${warpCount}`,
          `Obtained 5★ characters: ${fiveStarCount}`,
          `Obtained 4★ characters: ${fourStarCount}`,
          `Pity remainder for 5★: ${simPity5}/90`,
        ]
      };
      break;
    }

    case 'drop_rate_matrix': {
      title = isRu ? `Матрица распределения вероятностей (Drop Matrix v6.0)` : `Drop Probability Matrix (Drop Matrix v6.0)`;
      summary = isRu ? `Средняя стоимость 5★: 62.4 крутки. Медиана мягкого гаранта: 77-й прыжок.` : `Average 5★ cost: 62.4 warps. Median soft pity: 77th pull.`;

      result = {
        softPityThreshold: 74,
        winProbability: 56.4,
        probabilities: {
          at20Warps: 11.4,
          at50Warps: 26.1,
          at75Warps: 63.8,
          at90Warps: 100,
          at160Warps: 99.5,
          at180Warps: 100,
        },
        statsSummary: isRu ? [
          '01–73 крутки: Базовый шанс 0.600% за один прыжок',
          '74–80 крутки: Софт-гарант (резкий скачок шанса от 6.6% до 42%)',
          '81–89 крутки: Экстремальный софт-гарант (шанс выше 70%)',
          '90 крутка: 100% Абсолютный Хард-Гарант 5★ персонажа',
          'Консолидированная вероятность с учётом гаранта: 1.600%',
        ] : [
          'Pulls 01–73: Base chance 0.600% per pull',
          'Pulls 74–80: Soft pity escalation (rate leaps from 6.6% to 42%)',
          'Pulls 81–89: High soft pity threshold (chance > 70%)',
          'Pull 90: 100% Guaranteed 5★ Character drop',
          'Consolidated rate including pity: 1.600%',
        ]
      };
      break;
    }

    case 'relic_optimizer': {
      const targetRolls = Math.max(1, Math.min(5, Number(params.targetRolls ?? 3)));
      const isDoubleCrit = Boolean(params.isDoubleCrit ?? true);
      const slot = String(params.slot || 'body');

      const n = 5;
      const p = isDoubleCrit ? 0.5 : 0.25;
      const chanceAtLeastTarget = Math.round(calculateBinomialProb(n, p, targetRolls) * 1000) / 10;
      const expectedCritScore = isDoubleCrit ? (targetRolls * 6.4 + (5 - targetRolls) * 3.2) : (targetRolls * 6.4);

      if (isRu) {
        title = `Оптимизатор Реликвий: ${slot.toUpperCase()} (${targetRolls}+ роллов в Крит)`;
        summary = `Шанс успешной прокачки: ${chanceAtLeastTarget}%. Ожидаемый крит-скор: ~${expectedCritScore.toFixed(1)} CV.`;
      } else {
        title = `Relic Optimizer: ${slot.toUpperCase()} (${targetRolls}+ Crit Rolls)`;
        summary = `Success chance: ${chanceAtLeastTarget}%. Expected Crit Value: ~${expectedCritScore.toFixed(1)} CV.`;
      }

      result = {
        relicExpectation: {
          critScore: expectedCritScore,
          chanceOfBestRoll: chanceAtLeastTarget,
          averageRollsToTarget: Math.round((100 / Math.max(1, chanceAtLeastTarget)) * 10) / 10,
          comment: chanceAtLeastTarget > 50
            ? (isRu ? '🎭 Отличные шансы! Аха рекомендует точить сразу до +15.' : '🎭 Great odds! Aha recommends leveling to +15.')
            : (isRu ? '⚠️ Рискованно! Высокий шанс уйти в защиту или HP.' : '⚠️ High risk! Probable DEF/HP roll redirection.'),
        },
        statsSummary: isRu ? [
          `Слот: ${slot} | Базовые крит-сабстаты: ${isDoubleCrit ? 'Двойной Крит (CR+CD)' : 'Одиночный Крит'}`,
          `Вероятность получить ${targetRolls}+ успешных роллов: ${chanceAtLeastTarget}%`,
          `Среднее количество заготовок для идеального исхода: ~${Math.ceil(100 / Math.max(1, chanceAtLeastTarget))} шт.`,
        ] : [
          `Slot: ${slot} | Base substats: ${isDoubleCrit ? 'Double Crit (CR+CD)' : 'Single Crit'}`,
          `Probability for ${targetRolls}+ crit upgrades: ${chanceAtLeastTarget}%`,
          `Average relic pieces needed for target outcome: ~${Math.ceil(100 / Math.max(1, chanceAtLeastTarget))} pcs`,
        ]
      };
      break;
    }

    case 'banner_analysis': {
      const currentJades = Math.max(0, Number(params.currentJades ?? 1600));
      const currentPity = Math.max(0, Math.min(89, Number(params.currentPity ?? 0)));
      const valueScore = Math.min(100, Math.round((currentJades / 14400) * 60 + (currentPity / 90) * 40));

      if (isRu) {
        title = `Анализ Готовности к Баннеру Ахи & Искорки`;
        summary = `Индекс готовности: ${valueScore}/100. Доступно ${(currentJades / 160).toFixed(0)} круток с учётом нефрита.`;
      } else {
        title = `Banner Readiness Matrix: Aha & Sparkle`;
        summary = `Readiness score: ${valueScore}/100. ${(currentJades / 160).toFixed(0)} warps available with current jades.`;
      }

      result = {
        bannerScore: valueScore,
        estimatedWarps: Math.floor(currentJades / 160) + currentPity,
        stellarJadesNeeded: Math.max(0, 14400 - currentJades),
        statsSummary: isRu ? [
          `Текущий запас: ${currentJades.toLocaleString()} ✦ (${Math.floor(currentJades / 160)} круток)`,
          `Прогресс до 90 гаранта: ${currentPity}/90 (${Math.round((currentPity / 90) * 100)}%)`,
          valueScore >= 80
            ? '🌟 Высокая готовность к 100% получению баннерного персонажа!'
            : '💡 Рекомендуется выполнить задания Эона в соседней вкладке для фарма нефрита.',
        ] : [
          `Current reserves: ${currentJades.toLocaleString()} ✦ (${Math.floor(currentJades / 160)} warps)`,
          `Progress to hard pity: ${currentPity}/90 (${Math.round((currentPity / 90) * 100)}%)`,
          valueScore >= 80
            ? '🌟 High readiness for guaranteed featured character drop!'
            : '💡 Complete Aeon Quests in adjacent tab to earn additional jades.',
        ]
      };
      break;
    }
  }

  const endTime = performance.now();
  const executionTimeMs = Math.max(1, Math.round(endTime - startTime));

  // Store in Local Storage Cache
  const cachedRecord = cacheWarpQuery({
    type,
    title,
    summary,
    params,
    result,
    executionTimeMs,
    hash: generateQueryHash(type, params),
  });

  return cachedRecord;
}

// Math Helpers
function calculateCumulative5StarProb(currentPity: number, additionalPulls: number): number {
  let failProb = 1.0;
  for (let i = 1; i <= additionalPulls; i++) {
    const p = currentPity + i;
    let rate = 0.006;
    if (p >= 74) {
      rate += (p - 73) * 0.06;
    }
    rate = Math.min(1.0, rate);
    failProb *= (1 - rate);
    if (rate >= 1.0) break;
  }
  return (1 - failProb) * 100;
}

function calculateBinomialProb(n: number, p: number, kMin: number): number {
  let total = 0;
  for (let k = kMin; k <= n; k++) {
    const combinations = factorial(n) / (factorial(k) * factorial(n - k));
    total += combinations * Math.pow(p, k) * Math.pow(1 - p, n - k);
  }
  return total;
}

function factorial(num: number): number {
  if (num <= 1) return 1;
  let res = 1;
  for (let i = 2; i <= num; i++) res *= i;
  return res;
}

function getDefaultPresetQueries(lang: Language = 'ru'): WarpQueryRecord[] {
  const isRu = lang === 'ru';
  return [
    {
      id: 'wq_preset_1',
      type: 'pity_calculation',
      title: isRu ? 'Расчёт Гаранта: 5★ Аха — Эон Радости (E0)' : 'Pity Calculation: 5★ Aha — Aeon of Elation (E0)',
      summary: isRu ? 'Круток до цели: ~75 шт. (Нужно 12,000 ✦). 50/50 активен.' : 'Warps to target: ~75 (12,000 ✦ needed). 50/50 active.',
      params: { currentPity: 15, isGuaranteed: false, targetCopies: 1, currentJades: 3200, targetName: isRu ? '5★ Аха — Эон Радости' : '5★ Aha — Aeon of Elation' },
      result: {
        stellarJadesNeeded: 12000,
        specialPassesNeeded: 75,
        estimatedWarps: 75,
        guaranteedPulls: 165,
        winProbability: 56.4,
        softPityThreshold: 59,
        probabilities: { at20Warps: 11.4, at50Warps: 26.1, at75Warps: 63.8, at90Warps: 100, at160Warps: 99.4, at180Warps: 100 },
        statsSummary: isRu ? [
          'Базовый шанс 5★: 0.6% | Шанс 4★: 5.1%',
          'Софт-гарант начинается с 74-й крутки',
          'Дефицит нефрита: 8,800 ✦ (55 пропусков)',
        ] : [
          'Base 5★ rate: 0.6% | 4★ rate: 5.1%',
          'Soft pity threshold starts at pull 74',
          'Jade shortfall: 8,800 ✦ (55 passes)',
        ]
      },
      isPinned: true,
      createdAt: Date.now() - 3600000 * 4,
      lastAccessedAt: Date.now() - 3600000 * 4,
      executionTimeMs: 2,
      fromCache: true,
      hash: 'pity_calculation__currentJades:3200|currentPity:15|isGuaranteed:false|targetCopies:1|targetName:"5★ Аха — Эон Радости"',
    },
    {
      id: 'wq_preset_2',
      type: 'simulation_batch',
      title: isRu ? 'Симуляция 50 прыжков Варпа' : 'Simulation: 50 Astral Warps Batch',
      summary: isRu ? 'Выбито: 1x 5★ (Искорка), 4x 4★. Затраты: 8,000 ✦' : 'Acquired: 1x 5★ (Sparkle), 4x 4★. Cost: 8,000 ✦',
      params: { warpCount: 50, currentPity: 20, isGuaranteed: true },
      result: {
        estimatedWarps: 50,
        stellarJadesNeeded: 8000,
        specialPassesNeeded: 50,
        simulatedPulls: [
          { id: 'sim_5_1', name: isRu ? 'Искорка' : 'Sparkle', rarity: 5, pityCount: 42, isRateUp: true, element: 'Quantum' },
          { id: 'sim_4_1', name: isRu ? 'Сампо (Недотёпа)' : 'Sampo Koski', rarity: 4, pityCount: 9, isRateUp: true, element: 'Wind' },
          { id: 'sim_4_2', name: isRu ? 'Цинцюэ' : 'Qingque', rarity: 4, pityCount: 8, isRateUp: true, element: 'Quantum' },
          { id: 'sim_4_3', name: isRu ? 'Гуйнайфэнь' : 'Guinaifen', rarity: 4, pityCount: 10, isRateUp: false, element: 'Fire' },
        ],
        statsSummary: isRu ? [
          'Смоделировано круток: 50',
          'Получено 5★: 1 (Искорка на 42-й крутке)',
          'Получено 4★: 3 персонажа',
        ] : [
          'Simulated warps: 50',
          'Obtained 5★: 1 (Sparkle at 42nd warp)',
          'Obtained 4★: 3 characters',
        ]
      },
      isPinned: false,
      createdAt: Date.now() - 3600000 * 2,
      lastAccessedAt: Date.now() - 3600000 * 2,
      executionTimeMs: 4,
      fromCache: true,
      hash: 'simulation_batch__currentPity:20|isGuaranteed:true|warpCount:50',
    },
    {
      id: 'wq_preset_3',
      type: 'relic_optimizer',
      title: isRu ? 'Оптимизатор Реликвий: BODY (3+ роллов в Крит)' : 'Relic Optimizer: BODY (3+ Crit Rolls)',
      summary: isRu ? 'Шанс успешной прокачки: 36.7%. Ожидаемый крит-скор: ~32.0 CV.' : 'Success chance: 36.7%. Expected Crit Score: ~32.0 CV.',
      params: { slot: 'body', targetRolls: 3, isDoubleCrit: true },
      result: {
        relicExpectation: {
          critScore: 32.0,
          chanceOfBestRoll: 36.7,
          averageRollsToTarget: 2.7,
          comment: isRu ? '🎭 Достойные шансы! Рекомендуется качать до +15.' : '🎭 Good odds! Recommend rolling to +15.',
        },
        statsSummary: isRu ? [
          'Слот: body | Базовые сабстаты: Крит. Шанс + Крит. Урон',
          'Вероятность получить 3+ ролла в Крит: 36.7%',
          'Среднее кол-во заготовок для успеха: ~3 шт.',
        ] : [
          'Slot: body | Substats: Crit Rate + Crit DMG',
          'Chance for 3+ crit upgrades: 36.7%',
          'Pieces required for target: ~3 pcs',
        ]
      },
      isPinned: false,
      createdAt: Date.now() - 3600000 * 1,
      lastAccessedAt: Date.now() - 3600000 * 1,
      executionTimeMs: 1,
      fromCache: true,
      hash: 'relic_optimizer__isDoubleCrit:true|slot:"body"|targetRolls:3',
    }
  ];
}

