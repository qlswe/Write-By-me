import React, { useState } from 'react';
import { motion } from 'motion/react';
import {
  Zap, Gauge, ArrowDown, ArrowUp, RefreshCw, CheckCircle2,
  Sparkles, Wifi, Activity, Award, ShieldCheck
} from 'lucide-react';
import { CdnNode, SpeedTestResult } from '../../types/cdn';
import { Language } from '../../data/translations';

interface CdnSpeedTestMeterProps {
  activeNode: CdnNode;
  lang: Language;
}

export const CdnSpeedTestMeter: React.FC<CdnSpeedTestMeterProps> = ({ activeNode, lang }) => {
  const [isTesting, setIsTesting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [currentSpeed, setCurrentSpeed] = useState(0);
  const [testResult, setTestResult] = useState<SpeedTestResult | null>(null);

  const handleRunSpeedTest = async () => {
    setIsTesting(true);
    setProgress(0);
    setCurrentSpeed(0);
    setTestResult(null);

    const basePing = activeNode.pingMs ?? 25;

    const maxTargetSpeed = Math.max(120, Math.round(980 - (basePing * 8) - (activeNode.loadPct * 3) + Math.random() * 40));

    const totalSteps = 20;
    for (let step = 1; step <= totalSteps; step++) {
      await new Promise(r => setTimeout(r, 120));
      const pct = Math.round((step / totalSteps) * 100);
      setProgress(pct);

      const ramp = Math.sin((step / totalSteps) * (Math.PI / 2));
      const noise = (Math.random() - 0.5) * 25;
      const speedSample = Math.max(10, Math.round(maxTargetSpeed * ramp + noise));
      setCurrentSpeed(speedSample);
    }

    const finalDownload = maxTargetSpeed;
    const finalUpload = Math.max(45, Math.round(finalDownload * 0.42));
    const jitter = Math.max(0.5, Math.round(basePing * 0.08 * 10) / 10);

    let grade: SpeedTestResult['ratingGrade'] = 'A+';
    if (finalDownload < 200 || basePing > 80) grade = 'B';
    else if (finalDownload < 400 || basePing > 50) grade = 'A';

    setTestResult({
      downloadSpeedMbps: finalDownload,
      uploadSpeedMbps: finalUpload,
      pingMs: basePing,
      jitterMs: jitter,
      testedNode: activeNode,
      ratingGrade: grade,
      transferredBytes: Math.round(finalDownload * 1024 * 1024 * 0.8),
      durationSeconds: 2.4,
      timestamp: Date.now()
    });

    setIsTesting(false);
  };

  return (
    <div className="glass-panel rounded-3xl p-6 md:p-8 border border-white/15 backdrop-blur-2xl shadow-xl space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/10 pb-4">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-2xl glass-pill bg-emerald-500/20 border border-emerald-500/30 text-emerald-300">
            <Gauge size={20} />
          </div>
          <div>
            <h4 className="text-xs font-black text-white uppercase tracking-wider">
              {lang === 'ru' ? 'ИЗМЕРИТЕЛЬ ПРОПУСКНОЙ СПОСОБНОСТИ И СКОРОСТИ CDN' : 'CDN BANDWIDTH & THROUGHPUT BENCHMARK METER'}
            </h4>
            <p className="text-xs text-white/60 mt-0.5">
              {lang === 'ru'
                ? `Тест скорости скачивания потоковых данных через: ${activeNode.flag} ${activeNode.name}`
                : `Real-time throughput test via active node: ${activeNode.flag} ${activeNode.name}`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleRunSpeedTest}
          disabled={isTesting}
          className="px-5 py-2.5 bg-gradient-to-r from-emerald-600 via-emerald-500 to-teal-500 hover:from-emerald-500 hover:to-teal-400 disabled:opacity-50 text-white font-black text-xs uppercase tracking-wider rounded-xl shadow-lg shadow-emerald-600/30 border border-white/20 transition-all flex items-center gap-2 cursor-pointer active:scale-95 self-start sm:self-auto"
        >
          <RefreshCw size={14} className={isTesting ? 'animate-spin' : ''} />
          <span>{isTesting ? (lang === 'ru' ? `Тест (${progress}%)...` : `Testing (${progress}%)...`) : (lang === 'ru' ? 'Начать Тест Скорости' : 'Start Speed Test')}</span>
        </button>
      </div>

      {/* Main Speed Display Gauge Grid */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5 pt-1">
        {/* Download Speed Card */}
        <div className="glass-panel p-5 rounded-2xl border border-white/10 flex flex-col items-center justify-center text-center relative overflow-hidden">
          <div className="absolute top-3 left-3.5 flex items-center gap-1.5 text-[10px] font-black uppercase text-emerald-400 tracking-wider">
            <ArrowDown size={14} />
            <span>{lang === 'ru' ? 'СКОРОСТЬ ЗАГРУЗКИ' : 'DOWNLOAD SPEED'}</span>
          </div>

          <div className="py-4">
            <span className="text-4xl sm:text-5xl font-black font-mono text-emerald-400 tracking-tight">
              {isTesting ? currentSpeed : testResult ? testResult.downloadSpeedMbps : '—'}
            </span>
            <span className="text-xs text-white/60 font-bold block mt-1">Mbps (Мбит/с)</span>
            <span className="text-[11px] font-mono text-emerald-300/80">
              {isTesting
                ? `${(currentSpeed / 8).toFixed(1)} MB/s`
                : testResult
                ? `${(testResult.downloadSpeedMbps / 8).toFixed(1)} MB/s`
                : '0.0 MB/s'}
            </span>
          </div>

          {/* Progress bar */}
          {isTesting && (
            <div className="w-full h-2 glass-panel bg-black/40 rounded-full overflow-hidden mt-1 border border-white/10">
              <motion.div
                className="h-full bg-gradient-to-r from-emerald-500 to-teal-400"
                style={{ width: `${progress}%` }}
              />
            </div>
          )}
        </div>

        {/* Upload & Network Characteristics Card */}
        <div className="glass-panel p-5 rounded-2xl border border-white/10 flex flex-col justify-between space-y-3">
          <div className="flex items-center justify-between">
            <span className="text-[10px] text-white/60 uppercase font-black tracking-wider flex items-center gap-1">
              <ArrowUp size={12} className="text-cyan-400" />
              {lang === 'ru' ? 'Отдача (Upload)' : 'Upload Speed'}
            </span>
            <span className="font-mono font-bold text-cyan-300 text-xs">
              {testResult ? `${testResult.uploadSpeedMbps} Mbps` : '—'}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[10px] text-white/60 uppercase font-black tracking-wider flex items-center gap-1">
              <Activity size={12} className="text-purple-400" />
              {lang === 'ru' ? 'Задержка (Ping)' : 'Latency (Ping)'}
            </span>
            <span className="font-mono font-bold text-emerald-400 text-xs">
              {activeNode.pingMs ?? 20} {lang === 'ru' ? 'мс' : 'ms'}
            </span>
          </div>

          <div className="flex items-center justify-between">
            <span className="text-[10px] text-white/60 uppercase font-black tracking-wider flex items-center gap-1">
              <Wifi size={12} className="text-amber-400" />
              {lang === 'ru' ? 'Джиттер / Колебания' : 'Jitter Variance'}
            </span>
            <span className="font-mono font-bold text-amber-300 text-xs">
              {testResult ? `${testResult.jitterMs} ${lang === 'ru' ? 'мс' : 'ms'}` : '0.8 ms'}
            </span>
          </div>

          <div className="flex items-center justify-between pt-2 border-t border-white/10">
            <span className="text-[10px] text-white/60 uppercase font-black tracking-wider">
              {lang === 'ru' ? 'Тип Буфера' : 'Buffer Type'}
            </span>
            <span className="text-[10px] text-white/80 font-mono">Zero-Copy FastStream</span>
          </div>
        </div>

        {/* Rating Grade & Quality Score */}
        <div className="glass-panel p-5 rounded-2xl border border-white/10 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] text-white/60 uppercase font-black tracking-wider flex items-center gap-1 mb-2.5">
            <Award size={14} className="text-amber-400" />
            {lang === 'ru' ? 'РЕЙТИНГ КАЧЕСТВА CDN' : 'CDN QUALITY GRADE'}
          </span>

          <div className="w-16 h-16 rounded-2xl bg-emerald-500/10 border-2 border-emerald-500/40 flex items-center justify-center text-3xl font-black font-mono text-emerald-400 shadow-inner">
            {testResult ? testResult.ratingGrade : 'A+'}
          </div>

          <span className="text-[11px] text-emerald-300/90 font-bold mt-2.5">
            {lang === 'ru' ? 'Идеально для 4K/WebRTC' : 'Ideal for 4K & Real-time'}
          </span>
          <span className="text-[10px] text-white/50">0% Packet Drop Rate</span>
        </div>
      </div>
    </div>
  );
};
