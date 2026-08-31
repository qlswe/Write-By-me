import React, { useState, useEffect, useMemo } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import {
  Calculator, History, Zap, Bookmark, BookmarkCheck, Trash2,
  RefreshCw, Sparkles, CheckCircle2, Copy, Search, Play,
  Database, Download, Upload, Check, Star, ShieldCheck, Flame
} from 'lucide-react';
import { Language } from '../../data/translations';
import { soundEngine } from '../../utils/audioSynth';
import {
  WarpQueryRecord,
  WarpQueryType,
  getWarpQueryHistory,
  executeWarpOperation,
  togglePinWarpQuery,
  deleteCachedWarpQuery,
  clearWarpQueryCache,
  exportWarpQueryCacheJSON,
  importWarpQueryCacheJSON
} from '../../utils/warpQueryCache';

interface WarpQueryCacheViewProps {
  lang: Language;
  currentJades: number;
  currentPity5: number;
  onApplyResultToBanner?: (pulls: number) => void;
}

export const WarpQueryCacheView: React.FC<WarpQueryCacheViewProps> = ({
  lang,
  currentJades,
  currentPity5,
  onApplyResultToBanner,
}) => {
  const [history, setHistory] = useState<WarpQueryRecord[]>(() => getWarpQueryHistory(lang));
  const [selectedQuery, setSelectedQuery] = useState<WarpQueryRecord | null>(() => {
    const list = getWarpQueryHistory(lang);
    return list.length > 0 ? list[0] : null;
  });

  // Active calculator mode
  const [activeType, setActiveType] = useState<WarpQueryType>('pity_calculation');

  // Query Form State
  const [pityInput, setPityInput] = useState<number>(currentPity5 || 15);
  const [isGuaranteed, setIsGuaranteed] = useState<boolean>(false);
  const [targetCopies, setTargetCopies] = useState<number>(1);
  const [targetChar, setTargetChar] = useState<string>(lang === 'ru' ? '5★ Аха — Эон Радости' : '5★ Aha — Aeon of Elation');
  const [simCount, setSimCount] = useState<number>(50);
  const [relicSlot, setRelicSlot] = useState<string>('body');
  const [targetRolls, setTargetRolls] = useState<number>(3);
  const [isDoubleCrit, setIsDoubleCrit] = useState<boolean>(true);

  // History filtering & search
  const [searchFilter, setSearchFilter] = useState('');
  const [typeFilter, setTypeFilter] = useState<string>('all');
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [importStatus, setImportStatus] = useState<string | null>(null);

  // Reload history from storage
  const refreshHistory = () => {
    const fresh = getWarpQueryHistory(lang);
    setHistory(fresh);
    if (!selectedQuery && fresh.length > 0) {
      setSelectedQuery(fresh[0]);
    }
  };

  useEffect(() => {
    refreshHistory();
  }, [lang]);

  // Filtered history list
  const filteredHistory = useMemo(() => {
    return history.filter(item => {
      const matchType = typeFilter === 'all' || item.type === typeFilter;
      const matchSearch =
        searchFilter.trim() === '' ||
        item.title.toLowerCase().includes(searchFilter.toLowerCase()) ||
        item.summary.toLowerCase().includes(searchFilter.toLowerCase());
      return matchType && matchSearch;
    });
  }, [history, searchFilter, typeFilter]);

  // Execute operation & auto-cache
  const handleExecuteOperation = (forceFresh = false) => {
    soundEngine.playClick();

    let params: Record<string, any> = {};

    switch (activeType) {
      case 'pity_calculation':
        params = {
          currentPity: pityInput,
          isGuaranteed,
          targetCopies,
          currentJades,
          targetName: targetChar,
        };
        break;
      case 'simulation_batch':
        params = {
          warpCount: simCount,
          currentPity: pityInput,
          isGuaranteed,
        };
        break;
      case 'drop_rate_matrix':
        params = {
          bannerType: 'elation_spectacle',
          version: '6.0',
        };
        break;
      case 'relic_optimizer':
        params = {
          slot: relicSlot,
          targetRolls,
          isDoubleCrit,
        };
        break;
      case 'banner_analysis':
        params = {
          currentJades,
          currentPity: pityInput,
        };
        break;
    }

    const record = executeWarpOperation(activeType, params, forceFresh, lang);
    setSelectedQuery(record);
    refreshHistory();
  };

  // Instant 1-Click Recall from Cache
  const handleRecallCachedQuery = (record: WarpQueryRecord) => {
    soundEngine.playClick();
    setSelectedQuery(record);
    setActiveType(record.type);

    // Populate inputs from cached params
    if (record.params.currentPity !== undefined) setPityInput(record.params.currentPity);
    if (record.params.isGuaranteed !== undefined) setIsGuaranteed(record.params.isGuaranteed);
    if (record.params.targetCopies !== undefined) setTargetCopies(record.params.targetCopies);
    if (record.params.targetName !== undefined) setTargetChar(record.params.targetName);
    if (record.params.warpCount !== undefined) setSimCount(record.params.warpCount);
    if (record.params.slot !== undefined) setRelicSlot(record.params.slot);
    if (record.params.targetRolls !== undefined) setTargetRolls(record.params.targetRolls);
    if (record.params.isDoubleCrit !== undefined) setIsDoubleCrit(record.params.isDoubleCrit);
  };

  const handleTogglePin = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    soundEngine.playClick();
    const updated = togglePinWarpQuery(id);
    setHistory(updated);
  };

  const handleDelete = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    soundEngine.playClick();
    const updated = deleteCachedWarpQuery(id);
    setHistory(updated);
    if (selectedQuery?.id === id) {
      setSelectedQuery(updated[0] || null);
    }
  };

  const handleClearAll = () => {
    const msg = lang === 'ru'
      ? 'Очистить всю историю кэша запросов Варпа?'
      : 'Clear all cached Warp Ahi queries?';
    if (window.confirm(msg)) {
      soundEngine.playClick();
      clearWarpQueryCache();
      setHistory([]);
      setSelectedQuery(null);
    }
  };

  const handleExportJSON = () => {
    soundEngine.playClick();
    const jsonStr = exportWarpQueryCacheJSON();
    const blob = new Blob([jsonStr], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `warp_ahi_cache_${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJSON = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      const res = importWarpQueryCacheJSON(content);
      if (res.success) {
        soundEngine.playSuccess?.();
        refreshHistory();
        setImportStatus(lang === 'ru' ? `Успешно импортировано: ${res.count} записей` : `Imported ${res.count} records`);
      } else {
        soundEngine.playError?.();
        setImportStatus(lang === 'ru' ? `Ошибка: ${res.error}` : `Error: ${res.error}`);
      }
      setTimeout(() => setImportStatus(null), 3000);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleCopySummary = (record: WarpQueryRecord) => {
    soundEngine.playClick();
    const text = `[Aha Warp Matrix] ${record.title}\n${record.summary}\n${record.result.statsSummary.join('\n')}`;
    navigator.clipboard?.writeText(text);
    setCopiedId(record.id);
    setTimeout(() => setCopiedId(null), 2000);
  };

  const queryTypeBadges: Record<WarpQueryType, { label: string; color: string; icon: string }> = {
    pity_calculation: {
      label: lang === 'ru' ? 'Гарант & Нефрит' : 'Pity & Jades',
      color: 'text-amber-400 border-amber-500/30 bg-amber-500/10',
      icon: '✦'
    },
    simulation_batch: {
      label: lang === 'ru' ? 'Симуляция Прыжков' : 'Warp Simulation',
      color: 'text-purple-400 border-purple-500/30 bg-purple-500/10',
      icon: '🎲'
    },
    drop_rate_matrix: {
      label: lang === 'ru' ? 'Матрица Дропа' : 'Drop Matrix',
      color: 'text-cyan-400 border-cyan-500/30 bg-cyan-500/10',
      icon: '📊'
    },
    relic_optimizer: {
      label: lang === 'ru' ? 'Оптимизатор Реликвий' : 'Relic Optimizer',
      color: 'text-rose-400 border-rose-500/30 bg-rose-500/10',
      icon: '⚡'
    },
    banner_analysis: {
      label: lang === 'ru' ? 'Готовность к Баннеру' : 'Banner Readiness',
      color: 'text-emerald-400 border-emerald-500/30 bg-emerald-500/10',
      icon: '🎯'
    },
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Banner & Cache Metrics */}
      <div className="p-6 rounded-3xl glass-panel border border-cyan-500/30 shadow-2xl relative overflow-hidden backdrop-blur-2xl">
        <div className="flex flex-wrap items-center justify-between gap-4 relative z-10">
          <div>
            <div className="flex items-center gap-2">
              <span className="px-2.5 py-0.5 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px] font-black uppercase tracking-wider font-mono">
                LOCAL STORAGE ENGINE v6.0
              </span>
              <span className="flex items-center gap-1 text-[11px] font-mono text-emerald-400 font-bold">
                <Database size={12} />
                <span>{history.length} {lang === 'ru' ? 'операций в кэше' : 'cached queries'}</span>
              </span>
            </div>
            <h3 className="text-xl sm:text-2xl font-black text-white mt-1.5 flex items-center gap-2">
              <Calculator size={22} className="text-cyan-400" />
              <span>{lang === 'ru' ? 'Матрица Запросов & Кэш Варпа Ахи' : 'Warp Ahi Query Matrix & Local Cache'}</span>
            </h3>
            <p className="text-xs sm:text-sm text-gray-300 mt-1 max-w-2xl leading-relaxed">
              {lang === 'ru'
                ? 'Вычисляйте гаранты, моделируйте серии круток и сохраняйте запросы в постоянном кэше Local Storage для мгновенного отзыва без повторных расчётов.'
                : 'Compute pity requirements, simulate warp batches, and instantly recall previous operations from local storage cache with zero latency.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => handleExecuteOperation(false)}
              className="px-5 py-2.5 bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-lg active:scale-95 flex items-center gap-2 cursor-pointer"
            >
              <Zap size={14} />
              <span>{lang === 'ru' ? 'Вычислить / Проверить Кэш' : 'Compute / Check Cache'}</span>
            </button>
            <button
              onClick={() => handleExecuteOperation(true)}
              className="p-2.5 glass-pill hover:bg-white/20 border border-white/15 rounded-xl text-gray-300 hover:text-white transition-all cursor-pointer"
              title={lang === 'ru' ? 'Принудительный перерасчет' : 'Force fresh calculation'}
            >
              <RefreshCw size={16} />
            </button>
          </div>
        </div>

        {/* Ambient glow */}
        <div className="absolute right-0 top-0 w-72 h-72 bg-cyan-500/10 rounded-full blur-3xl pointer-events-none" />
      </div>

      {/* 2. Main Two-Column Layout (Calculator & Cache History) */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        
        {/* LEFT COLUMN: Query Configurator (5 cols) */}
        <div className="lg:col-span-5 space-y-4">
          {/* Operation Type Switcher */}
          <div className="p-4 rounded-2xl glass-panel border border-white/15 space-y-3">
            <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider block">
              {lang === 'ru' ? '1. Выберите тип операции:' : '1. Select Operation Type:'}
            </label>
            <div className="grid grid-cols-2 gap-2">
              {[
                { type: 'pity_calculation' as const, label: lang === 'ru' ? 'Гарант & Нефрит' : 'Pity & Jades', icon: '✦' },
                { type: 'simulation_batch' as const, label: lang === 'ru' ? 'Симуляция Прыжков' : 'Simulation', icon: '🎲' },
                { type: 'drop_rate_matrix' as const, label: lang === 'ru' ? 'Матрица Дропа' : 'Drop Matrix', icon: '📊' },
                { type: 'relic_optimizer' as const, label: lang === 'ru' ? 'Оптимизатор Реликвий' : 'Relic Optimizer', icon: '⚡' },
              ].map(tab => (
                <button
                  key={tab.type}
                  onClick={() => {
                    soundEngine.playClick();
                    setActiveType(tab.type);
                  }}
                  className={`p-2.5 rounded-xl text-xs font-bold transition-all flex items-center gap-2 cursor-pointer text-left ${
                    activeType === tab.type
                      ? 'bg-cyan-500/20 border border-cyan-400 text-cyan-300 shadow-md font-black'
                      : 'glass-pill text-gray-400 hover:text-white border border-white/10'
                  }`}
                >
                  <span>{tab.icon}</span>
                  <span className="truncate">{tab.label}</span>
                </button>
              ))}
            </div>
          </div>

          {/* Dynamic Parameter Controls */}
          <div className="p-5 rounded-2xl glass-panel border border-white/15 space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-[11px] font-bold text-gray-300 uppercase tracking-wider">
                {lang === 'ru' ? '2. Параметры операции:' : '2. Operation Parameters:'}
              </label>
              <span className="text-[10px] font-mono text-cyan-400 font-bold">
                {queryTypeBadges[activeType].label}
              </span>
            </div>

            {/* PITY CALCULATION INPUTS */}
            {activeType === 'pity_calculation' && (
              <div className="space-y-3.5">
                <div>
                  <div className="flex items-center justify-between text-xs text-gray-300 mb-1">
                    <span>{lang === 'ru' ? 'Текущий прогресс 5★ гаранта:' : 'Current 5★ Pity:'}</span>
                    <span className="font-bold font-mono text-amber-400">{pityInput}/90</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={89}
                    value={pityInput}
                    onChange={(e) => setPityInput(Number(e.target.value))}
                    className="w-full accent-[#e04343] cursor-pointer"
                  />
                </div>

                <div>
                  <label className="text-xs text-gray-300 block mb-1">
                    {lang === 'ru' ? 'Целевой персонаж / Конус:' : 'Target Character / Lightcone:'}
                  </label>
                  <select
                    value={targetChar}
                    onChange={(e) => setTargetChar(e.target.value)}
                    className="w-full px-3.5 py-2.5 rounded-xl bg-black/50 border border-white/15 text-white text-xs font-bold focus:border-cyan-400 outline-none"
                  >
                    <option value={lang === 'ru' ? '5★ Аха — Эон Радости' : '5★ Aha — Aeon of Elation'}>5★ Aha (Quantum - Elation)</option>
                    <option value={lang === 'ru' ? '5★ Искорка' : '5★ Sparkle'}>5★ Sparkle (Quantum - Harmony)</option>
                    <option value={lang === 'ru' ? '5★ Чёрный Лебедь' : '5★ Black Swan'}>5★ Black Swan (Wind - Nihility)</option>
                    <option value={lang === 'ru' ? '5★ Авантюрин' : '5★ Aventurine'}>5★ Aventurine (Imaginary - Preservation)</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-gray-300 block mb-1">
                      {lang === 'ru' ? 'Количество копий (Эйдолоны):' : 'Target Copies:'}
                    </label>
                    <select
                      value={targetCopies}
                      onChange={(e) => setTargetCopies(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-white text-xs font-bold focus:border-cyan-400 outline-none"
                    >
                      <option value={1}>E0 (1 {lang === 'ru' ? 'копия' : 'copy'})</option>
                      <option value={2}>E1 (2 {lang === 'ru' ? 'копии' : 'copies'})</option>
                      <option value={3}>E2 (3 {lang === 'ru' ? 'копии' : 'copies'})</option>
                      <option value={7}>E6 (7 {lang === 'ru' ? 'копий - MAX' : 'copies - MAX'})</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] text-gray-300 block mb-1">
                      {lang === 'ru' ? 'Статус 50/50:' : '50/50 Status:'}
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsGuaranteed(!isGuaranteed)}
                      className={`w-full py-2 px-2.5 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                        isGuaranteed
                          ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
                          : 'bg-black/50 border-white/15 text-gray-300'
                      }`}
                    >
                      {isGuaranteed ? (lang === 'ru' ? '✓ 100% Гарант' : '✓ 100% Guaranteed') : (lang === 'ru' ? '50/50 Шанс' : '50/50 Mode')}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* BATCH SIMULATION INPUTS */}
            {activeType === 'simulation_batch' && (
              <div className="space-y-3.5">
                <div>
                  <label className="text-xs text-gray-300 block mb-1">
                    {lang === 'ru' ? 'Количество прыжков в симуляции:' : 'Simulation Pull Count:'}
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[10, 50, 90, 180].map(count => (
                      <button
                        key={count}
                        type="button"
                        onClick={() => setSimCount(count)}
                        className={`py-2 rounded-xl text-xs font-bold transition-all cursor-pointer ${
                          simCount === count
                            ? 'bg-purple-600 text-white shadow-md font-black'
                            : 'glass-pill border border-white/10 text-gray-300'
                        }`}
                      >
                        {count}
                      </button>
                    ))}
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between text-xs text-gray-300 mb-1">
                    <span>{lang === 'ru' ? 'Стартовый отсчёт 5★:' : 'Starting 5★ Pity:'}</span>
                    <span className="font-bold font-mono text-purple-400">{pityInput}/90</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={89}
                    value={pityInput}
                    onChange={(e) => setPityInput(Number(e.target.value))}
                    className="w-full accent-purple-500 cursor-pointer"
                  />
                </div>
              </div>
            )}

            {/* RELIC OPTIMIZER INPUTS */}
            {activeType === 'relic_optimizer' && (
              <div className="space-y-3.5">
                <div>
                  <label className="text-xs text-gray-300 block mb-1">
                    {lang === 'ru' ? 'Слот реликвии:' : 'Relic Slot:'}
                  </label>
                  <select
                    value={relicSlot}
                    onChange={(e) => setRelicSlot(e.target.value)}
                    className="w-full px-3.5 py-2 rounded-xl bg-black/50 border border-white/15 text-white text-xs font-bold focus:border-cyan-400 outline-none"
                  >
                    <option value="body">{lang === 'ru' ? 'Тело (Body - Крит)' : 'Body (Crit)'}</option>
                    <option value="head">{lang === 'ru' ? 'Голова (Head - HP)' : 'Head (HP)'}</option>
                    <option value="hands">{lang === 'ru' ? 'Руки (Hands - Атака)' : 'Hands (ATK)'}</option>
                    <option value="feet">{lang === 'ru' ? 'Сапоги (Feet - Скорость)' : 'Feet (SPD)'}</option>
                    <option value="sphere">{lang === 'ru' ? 'Сфера (Sphere - Квант)' : 'Sphere (Quantum)'}</option>
                    <option value="rope">{lang === 'ru' ? 'Верёвка (Rope - Восст. Энергии)' : 'Rope (ERR)'}</option>
                  </select>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-gray-300 block mb-1">
                      {lang === 'ru' ? 'Цель роллов в Крит:' : 'Target Crit Rolls:'}
                    </label>
                    <select
                      value={targetRolls}
                      onChange={(e) => setTargetRolls(Number(e.target.value))}
                      className="w-full px-3 py-2 rounded-xl bg-black/50 border border-white/15 text-white text-xs font-bold focus:border-cyan-400 outline-none"
                    >
                      <option value={2}>2+ {lang === 'ru' ? 'ролла (Базовый)' : 'rolls (Base)'}</option>
                      <option value={3}>3+ {lang === 'ru' ? 'ролла (Отличный)' : 'rolls (Great)'}</option>
                      <option value={4}>4+ {lang === 'ru' ? 'ролла (Богоподобный)' : 'rolls (Godly)'}</option>
                      <option value={5}>5 {lang === 'ru' ? 'роллов (Идеал Ахи)' : 'rolls (Max Ideal)'}</option>
                    </select>
                  </div>

                  <div>
                    <label className="text-[11px] text-gray-300 block mb-1">
                      {lang === 'ru' ? 'Базовые сабстаты:' : 'Base Substats:'}
                    </label>
                    <button
                      type="button"
                      onClick={() => setIsDoubleCrit(!isDoubleCrit)}
                      className={`w-full py-2 px-2 rounded-xl text-xs font-bold transition-all border cursor-pointer ${
                        isDoubleCrit
                          ? 'bg-rose-500/20 border-rose-500 text-rose-300'
                          : 'bg-black/50 border-white/15 text-gray-300'
                      }`}
                    >
                      {isDoubleCrit ? 'CR + CD (Double)' : 'Single Crit'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Execute Button */}
            <button
              onClick={() => handleExecuteOperation(false)}
              className="w-full py-3 bg-gradient-to-r from-red-600 via-[#e04343] to-rose-600 hover:from-red-500 hover:to-rose-500 text-white font-black text-xs uppercase tracking-wider rounded-xl transition-all shadow-lg active:scale-95 cursor-pointer flex items-center justify-center gap-2"
            >
              <Play size={14} fill="currentColor" />
              <span>{lang === 'ru' ? 'Выполнить Расчёт & Записать в Кэш' : 'Run Calculation & Store in Cache'}</span>
            </button>
          </div>
        </div>

        {/* RIGHT COLUMN: Query Output Card & Cached Result (7 cols) */}
        <div className="lg:col-span-7 space-y-4">
          {selectedQuery ? (
            <div className="p-6 rounded-3xl glass-panel border border-white/20 shadow-2xl space-y-5 relative backdrop-blur-2xl">
              {/* Cache Header Badge */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-4">
                <div className="flex items-center gap-2">
                  {selectedQuery.fromCache ? (
                    <span className="px-2.5 py-1 rounded-lg bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-[10px] font-black uppercase tracking-wider font-mono flex items-center gap-1.5 shadow-sm">
                      <Zap size={12} className="text-emerald-400" />
                      ⚡ CACHE HIT (0ms) • LOCAL STORAGE
                    </span>
                  ) : (
                    <span className="px-2.5 py-1 rounded-lg bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[10px] font-black uppercase tracking-wider font-mono flex items-center gap-1.5 shadow-sm">
                      <Sparkles size={12} className="text-cyan-400" />
                      ✨ COMPUTED & CACHED ({selectedQuery.executionTimeMs}ms)
                    </span>
                  )}
                  <span className={`px-2 py-0.5 rounded-md text-[10px] font-bold uppercase border ${queryTypeBadges[selectedQuery.type].color}`}>
                    {queryTypeBadges[selectedQuery.type].label}
                  </span>
                </div>

                <div className="flex items-center gap-1.5">
                  <button
                    onClick={(e) => handleTogglePin(e, selectedQuery.id)}
                    className={`p-2 rounded-xl transition-all cursor-pointer ${
                      selectedQuery.isPinned
                        ? 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        : 'glass-pill text-gray-400 hover:text-white border border-white/10'
                    }`}
                    title={selectedQuery.isPinned ? (lang === 'ru' ? 'Открепить' : 'Unpin') : (lang === 'ru' ? 'Закрепить' : 'Pin')}
                  >
                    {selectedQuery.isPinned ? <BookmarkCheck size={16} /> : <Bookmark size={16} />}
                  </button>

                  <button
                    onClick={() => handleCopySummary(selectedQuery)}
                    className="p-2 glass-pill hover:bg-white/20 border border-white/10 rounded-xl text-gray-300 hover:text-white transition-all cursor-pointer"
                    title={lang === 'ru' ? 'Копировать отчёт' : 'Copy report'}
                  >
                    {copiedId === selectedQuery.id ? <Check size={16} className="text-emerald-400" /> : <Copy size={16} />}
                  </button>

                  <button
                    onClick={(e) => handleDelete(e, selectedQuery.id)}
                    className="p-2 glass-pill hover:bg-red-500/20 hover:text-red-300 border border-white/10 rounded-xl text-gray-400 transition-all cursor-pointer"
                    title={lang === 'ru' ? 'Удалить из кэша' : 'Delete from cache'}
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              </div>

              {/* Title & Summary */}
              <div>
                <h4 className="text-lg sm:text-xl font-black text-white">
                  {selectedQuery.title}
                </h4>
                <p className="text-xs sm:text-sm text-cyan-300 font-medium mt-1 leading-relaxed">
                  {selectedQuery.summary}
                </p>
              </div>

              {/* Result Metrics Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {selectedQuery.result.stellarJadesNeeded !== undefined && (
                  <div className="p-3.5 rounded-2xl glass-pill border border-white/15">
                    <div className="text-[10px] uppercase font-bold text-gray-400">
                      {lang === 'ru' ? 'Нужно Нефрита' : 'Jades Needed'}
                    </div>
                    <div className="text-xl font-black text-cyan-300 font-mono mt-0.5">
                      {selectedQuery.result.stellarJadesNeeded.toLocaleString()} ✦
                    </div>
                  </div>
                )}

                {selectedQuery.result.specialPassesNeeded !== undefined && (
                  <div className="p-3.5 rounded-2xl glass-pill border border-white/15">
                    <div className="text-[10px] uppercase font-bold text-gray-400">
                      {lang === 'ru' ? 'Пропусков Варпа' : 'Special Passes'}
                    </div>
                    <div className="text-xl font-black text-amber-400 font-mono mt-0.5">
                      {selectedQuery.result.specialPassesNeeded} {lang === 'ru' ? 'шт.' : 'pcs'}
                    </div>
                  </div>
                )}

                {selectedQuery.result.winProbability !== undefined && (
                  <div className="p-3.5 rounded-2xl glass-pill border border-white/15">
                    <div className="text-[10px] uppercase font-bold text-gray-400">
                      {lang === 'ru' ? 'Шанс победы' : 'Win Probability'}
                    </div>
                    <div className="text-xl font-black text-emerald-400 font-mono mt-0.5">
                      {selectedQuery.result.winProbability}%
                    </div>
                  </div>
                )}

                {selectedQuery.result.softPityThreshold !== undefined && (
                  <div className="p-3.5 rounded-2xl glass-pill border border-white/15">
                    <div className="text-[10px] uppercase font-bold text-gray-400">
                      {lang === 'ru' ? 'До Софт-Гаранта' : 'To Soft Pity'}
                    </div>
                    <div className="text-xl font-black text-purple-400 font-mono mt-0.5">
                      {selectedQuery.result.softPityThreshold} {lang === 'ru' ? 'круток' : 'warps'}
                    </div>
                  </div>
                )}

                {selectedQuery.result.relicExpectation && (
                  <div className="p-3.5 rounded-2xl glass-pill border border-white/15">
                    <div className="text-[10px] uppercase font-bold text-gray-400">
                      {lang === 'ru' ? 'Успех Прокачки' : 'Success Chance'}
                    </div>
                    <div className="text-xl font-black text-rose-400 font-mono mt-0.5">
                      {selectedQuery.result.relicExpectation.chanceOfBestRoll}%
                    </div>
                  </div>
                )}
              </div>

              {/* Cumulative Probability Curves (if available) */}
              {selectedQuery.result.probabilities && (
                <div className="p-4 rounded-2xl glass-panel border border-white/10 space-y-2.5">
                  <div className="text-xs font-bold text-gray-300 uppercase tracking-wider flex items-center justify-between">
                    <span>{lang === 'ru' ? 'Кумулятивная вероятность получения 5★:' : 'Cumulative 5★ Probability Curve:'}</span>
                    <span className="text-amber-400 text-[10px] font-mono font-bold">
                      {lang === 'ru' ? 'С учётом софт-гаранта' : 'Includes Soft Pity'}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-2 text-center text-xs font-mono">
                    <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                      <div className="text-[10px] text-gray-400">20 {lang === 'ru' ? 'круток' : 'warps'}</div>
                      <div className="font-bold text-white mt-0.5">{selectedQuery.result.probabilities.at20Warps}%</div>
                    </div>
                    <div className="p-2 rounded-xl bg-white/5 border border-white/10">
                      <div className="text-[10px] text-gray-400">50 {lang === 'ru' ? 'круток' : 'warps'}</div>
                      <div className="font-bold text-white mt-0.5">{selectedQuery.result.probabilities.at50Warps}%</div>
                    </div>
                    <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/30">
                      <div className="text-[10px] text-amber-300">75 {lang === 'ru' ? 'круток' : 'warps'}</div>
                      <div className="font-bold text-amber-300 mt-0.5">{selectedQuery.result.probabilities.at75Warps}%</div>
                    </div>
                    <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30">
                      <div className="text-[10px] text-emerald-300">90 {lang === 'ru' ? 'круток' : 'warps'}</div>
                      <div className="font-bold text-emerald-300 mt-0.5">100%</div>
                    </div>
                  </div>
                </div>
              )}

              {/* Simulated Pulls Breakdown (for batch simulation) */}
              {selectedQuery.result.simulatedPulls && selectedQuery.result.simulatedPulls.length > 0 && (
                <div className="p-4 rounded-2xl glass-panel border border-white/10 space-y-2">
                  <div className="text-xs font-bold text-gray-300 uppercase tracking-wider">
                    {lang === 'ru' ? 'Результаты смоделированных выпадений:' : 'Simulated Drop Journal:'}
                  </div>
                  <div className="flex flex-wrap gap-2 max-h-36 overflow-y-auto pr-1">
                    {selectedQuery.result.simulatedPulls.map((p, idx) => (
                      <div
                        key={idx}
                        className={`px-3 py-1.5 rounded-xl border text-xs flex items-center gap-1.5 ${
                          p.rarity === 5
                            ? 'bg-amber-500/20 border-amber-500/50 text-amber-300 font-bold'
                            : 'bg-purple-500/20 border-purple-500/40 text-purple-300'
                        }`}
                      >
                        <span>{p.rarity === 5 ? '⭐ 5★' : '4★'}</span>
                        <span className="font-bold">{p.name}</span>
                        <span className="text-[10px] font-mono text-gray-400">({p.pityCount}p)</span>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Statistical Takeaways List */}
              <div className="space-y-1.5 pt-2 border-t border-white/10">
                <div className="text-[11px] font-bold text-gray-400 uppercase tracking-wider mb-2">
                  {lang === 'ru' ? 'Ключевые выводы алгоритма:' : 'Algorithm Key Takeaways:'}
                </div>
                {selectedQuery.result.statsSummary.map((line, idx) => (
                  <div key={idx} className="flex items-start gap-2 text-xs text-gray-200">
                    <CheckCircle2 size={13} className="text-cyan-400 shrink-0 mt-0.5" />
                    <span>{line}</span>
                  </div>
                ))}
              </div>
            </div>
          ) : (
            <div className="p-12 rounded-3xl glass-panel border border-white/15 text-center text-gray-400 space-y-2">
              <Calculator size={36} className="mx-auto text-gray-500 opacity-60 mb-2" />
              <div className="text-sm font-bold text-white">
                {lang === 'ru' ? 'Кэш пуст или запрос не выбран' : 'Cache is empty or no query selected'}
              </div>
              <div className="text-xs">
                {lang === 'ru'
                  ? 'Нажмите «Вычислить», чтобы запустить операцию и сохранить её в Local Storage.'
                  : 'Click "Compute" to calculate and save to Local Storage cache.'}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 3. Local Storage Query History Drawer & Quick Recall Strip */}
      <div className="p-6 rounded-3xl glass-panel border border-white/15 shadow-2xl space-y-4 backdrop-blur-2xl">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-4">
          <div className="flex items-center gap-2">
            <History size={18} className="text-[#e04343]" />
            <h4 className="font-black text-white text-base">
              {lang === 'ru' ? 'История Запросов Варпа в Local Storage' : 'Cached Warp Queries in Local Storage'}
            </h4>
            <span className="px-2 py-0.5 rounded-full bg-white/10 text-gray-300 text-xs font-mono font-bold">
              {filteredHistory.length}
            </span>
          </div>

          {/* Search, Filter, Export, Import & Clear */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search size={13} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={searchFilter}
                onChange={(e) => setSearchFilter(e.target.value)}
                placeholder={lang === 'ru' ? 'Поиск в кэше...' : 'Search cache...'}
                className="pl-8 pr-3 py-1.5 rounded-xl bg-black/40 border border-white/15 text-white text-xs focus:border-cyan-400 outline-none w-36 sm:w-48"
              />
            </div>

            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-black/40 border border-white/15 text-gray-300 text-xs font-bold focus:border-cyan-400 outline-none"
            >
              <option value="all">{lang === 'ru' ? 'Все типы' : 'All Types'}</option>
              <option value="pity_calculation">{lang === 'ru' ? 'Гарант & Нефрит' : 'Pity & Jades'}</option>
              <option value="simulation_batch">{lang === 'ru' ? 'Симуляция' : 'Simulation'}</option>
              <option value="relic_optimizer">{lang === 'ru' ? 'Реликвии' : 'Relics'}</option>
              <option value="drop_rate_matrix">{lang === 'ru' ? 'Матрица' : 'Matrix'}</option>
            </select>

            <button
              onClick={handleExportJSON}
              className="p-1.5 sm:px-2.5 sm:py-1.5 glass-pill hover:bg-white/20 text-cyan-300 border border-cyan-500/30 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
              title={lang === 'ru' ? 'Экспорт в JSON' : 'Export JSON'}
            >
              <Download size={13} />
              <span className="hidden sm:inline">{lang === 'ru' ? 'Экспорт' : 'Export'}</span>
            </button>

            <label
              className="p-1.5 sm:px-2.5 sm:py-1.5 glass-pill hover:bg-white/20 text-indigo-300 border border-indigo-500/30 rounded-xl text-xs font-bold transition-all cursor-pointer flex items-center gap-1"
              title={lang === 'ru' ? 'Импорт из JSON' : 'Import JSON'}
            >
              <Upload size={13} />
              <span className="hidden sm:inline">{lang === 'ru' ? 'Импорт' : 'Import'}</span>
              <input type="file" accept=".json" onChange={handleImportJSON} className="hidden" />
            </label>

            {history.length > 0 && (
              <button
                onClick={handleClearAll}
                className="px-2.5 py-1.5 glass-pill hover:bg-red-500/20 text-red-300 border border-red-500/30 rounded-xl text-xs font-bold transition-all cursor-pointer"
              >
                {lang === 'ru' ? 'Очистить' : 'Clear'}
              </button>
            )}
          </div>
        </div>

        {importStatus && (
          <div className="p-2.5 rounded-xl bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 text-xs font-mono">
            {importStatus}
          </div>
        )}

        {/* Query Cards Grid */}
        {filteredHistory.length === 0 ? (
          <div className="py-8 text-center text-gray-400 text-xs sm:text-sm">
            {lang === 'ru' ? 'Нет сохраненных запросов, соответствующих фильтру.' : 'No cached queries match your filter.'}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 max-h-[380px] overflow-y-auto pr-1">
            {filteredHistory.map((item) => {
              const isSelected = selectedQuery?.id === item.id;
              const badge = queryTypeBadges[item.type];

              return (
                <motion.div
                  key={item.id}
                  onClick={() => handleRecallCachedQuery(item)}
                  className={`p-4 rounded-2xl border transition-all cursor-pointer relative flex flex-col justify-between ${
                    isSelected
                      ? 'bg-gradient-to-br from-cyan-950/40 via-black/60 to-black/80 border-cyan-400 shadow-lg shadow-cyan-500/20'
                      : 'glass-pill hover:bg-white/10 border-white/10 text-gray-300'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-1 mb-2">
                      <span className={`px-2 py-0.5 rounded text-[9px] font-bold uppercase border ${badge.color}`}>
                        {badge.label}
                      </span>
                      <div className="flex items-center gap-1">
                        {item.isPinned && (
                          <span className="text-amber-400 text-xs" title="Закреплено">📌</span>
                        )}
                        <span className="text-[9px] font-mono text-gray-400">
                          {new Date(item.lastAccessedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </div>
                    </div>

                    <h5 className="font-bold text-xs sm:text-sm text-white line-clamp-1">
                      {item.title}
                    </h5>
                    <p className="text-[11px] text-gray-300 line-clamp-2 mt-1 leading-tight">
                      {item.summary}
                    </p>
                  </div>

                  <div className="mt-3 pt-2.5 border-t border-white/10 flex items-center justify-between text-[10px] font-mono text-gray-400">
                    <span className="text-emerald-400 font-bold flex items-center gap-1">
                      <Zap size={10} /> 0ms recall
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        onClick={(e) => handleTogglePin(e, item.id)}
                        className="p-1 hover:text-amber-300 transition-colors"
                        title={lang === 'ru' ? 'Закрепить' : 'Pin'}
                      >
                        {item.isPinned ? <BookmarkCheck size={13} className="text-amber-400" /> : <Bookmark size={13} />}
                      </button>
                      <button
                        onClick={(e) => handleDelete(e, item.id)}
                        className="p-1 hover:text-red-400 transition-colors"
                        title={lang === 'ru' ? 'Удалить' : 'Delete'}
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

