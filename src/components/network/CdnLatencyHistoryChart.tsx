import React, { useState, useEffect } from 'react';
import { 
  LineChart, Line, AreaChart, Area, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, Legend 
} from 'recharts';
import { Activity, Zap, TrendingDown, Clock, Sparkles, Filter, RefreshCw } from 'lucide-react';
import { CdnNode, LatencyDataPoint } from '../../types/cdn';
import { Language } from '../../data/translations';

interface CdnLatencyHistoryChartProps {
  activeNode: CdnNode;
  lang: Language;
}

export const CdnLatencyHistoryChart: React.FC<CdnLatencyHistoryChartProps> = ({ activeNode, lang }) => {
  const [dataPoints, setDataPoints] = useState<LatencyDataPoint[]>([]);
  const [chartType, setChartType] = useState<'area' | 'line'>('area');
  const [selectedSeries, setSelectedSeries] = useState<string>('all');

  // Generate initial simulated 20-point historical latency time series
  useEffect(() => {
    const initialPoints: LatencyDataPoint[] = [];
    const now = Date.now();
    const activeBase = activeNode.pingMs ?? 22;

    for (let i = 15; i >= 0; i--) {
      const ts = now - i * 4000;
      const date = new Date(ts);
      const timeStr = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`;
      
      const noise = (Math.random() - 0.5) * 6;
      initialPoints.push({
        time: timeStr,
        timestamp: ts,
        activePing: Math.max(8, Math.round(activeBase + noise)),
        euAverage: Math.max(12, Math.round(18 + (Math.random() - 0.5) * 4)),
        apAverage: Math.max(45, Math.round(65 + (Math.random() - 0.5) * 12)),
        usAverage: Math.max(30, Math.round(48 + (Math.random() - 0.5) * 8)),
        p2pMesh: Math.max(2, Math.round(12 + (Math.random() - 0.5) * 3))
      });
    }

    setDataPoints(initialPoints);

    // Live tick updater every 3.5 seconds
    const interval = setInterval(() => {
      const ts = Date.now();
      const date = new Date(ts);
      const timeStr = `${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}:${date.getSeconds().toString().padStart(2, '0')}`;
      const noise = (Math.random() - 0.5) * 5;
      const newActive = Math.max(8, Math.round((activeNode.pingMs ?? 22) + noise));

      setDataPoints(prev => {
        const next = [
          ...prev.slice(1),
          {
            time: timeStr,
            timestamp: ts,
            activePing: newActive,
            euAverage: Math.max(12, Math.round(18 + (Math.random() - 0.5) * 4)),
            apAverage: Math.max(45, Math.round(65 + (Math.random() - 0.5) * 10)),
            usAverage: Math.max(30, Math.round(48 + (Math.random() - 0.5) * 7)),
            p2pMesh: Math.max(2, Math.round(12 + (Math.random() - 0.5) * 3))
          }
        ];
        return next;
      });
    }, 3500);

    return () => clearInterval(interval);
  }, [activeNode.id, activeNode.pingMs]);

  const pings = dataPoints.map(d => d.activePing);
  const minPing = pings.length > 0 ? Math.min(...pings) : 0;
  const maxPing = pings.length > 0 ? Math.max(...pings) : 0;
  const avgPing = pings.length > 0 ? Math.round(pings.reduce((a, b) => a + b, 0) / pings.length) : 0;

  const CustomTooltip = ({ active, payload, label }: any) => {
    if (active && payload && payload.length) {
      return (
        <div className="bg-[#0f081d] border border-[#3d2b4f] p-3 rounded-xl shadow-2xl text-xs font-mono space-y-1 z-50">
          <p className="text-gray-400 text-[11px] border-b border-[#3d2b4f] pb-1">{label}</p>
          {payload.map((item: any, idx: number) => (
            <div key={idx} className="flex items-center justify-between gap-3 text-[11px]" style={{ color: item.color }}>
              <span>{item.name}:</span>
              <span className="font-bold font-mono">{item.value} ms</span>
            </div>
          ))}
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-[#150d26] border border-[#3d2b4f] rounded-2xl p-5 shadow-lg space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#3d2b4f] pb-3">
        <div className="flex items-center gap-2.5">
          <div className="p-2 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-400">
            <Activity size={18} />
          </div>
          <div>
            <h4 className="text-xs font-black text-white uppercase tracking-wider">
              {lang === 'ru' ? 'ТЕЛЕМЕТРИЯ ЗАДЕРЖКИ В РЕАЛЬНОМ ВРЕМЕНИ' : 'LIVE CDN LATENCY & TELEMETRY TIMELINE'}
            </h4>
            <p className="text-[11px] text-gray-400">
              {lang === 'ru'
                ? 'Динамический график RTT пинга активного узла и глобальных региональных кластеров'
                : 'Real-time telemetry timeline comparing active node against global clusters'}
            </p>
          </div>
        </div>

        {/* View toggles */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center bg-[#1c1130] p-1 rounded-xl border border-[#3d2b4f]">
            <button
              type="button"
              onClick={() => setChartType('area')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer ${
                chartType === 'area' ? 'bg-[#ff4d4d] text-[#15101e]' : 'text-gray-400 hover:text-white'
              }`}
            >
              Area
            </button>
            <button
              type="button"
              onClick={() => setChartType('line')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer ${
                chartType === 'line' ? 'bg-[#ff4d4d] text-[#15101e]' : 'text-gray-400 hover:text-white'
              }`}
            >
              Line
            </button>
          </div>

          <div className="flex items-center bg-[#1c1130] p-1 rounded-xl border border-[#3d2b4f]">
            <button
              type="button"
              onClick={() => setSelectedSeries(selectedSeries === 'all' ? 'activeOnly' : 'all')}
              className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider transition-colors cursor-pointer ${
                selectedSeries === 'activeOnly' ? 'bg-cyan-500 text-[#15101e]' : 'text-gray-400 hover:text-white'
              }`}
            >
              {selectedSeries === 'activeOnly' ? 'Только Активный' : 'Все Кластеры'}
            </button>
          </div>
        </div>
      </div>

      {/* Latency Stats Header Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
        <div className="bg-[#1c1130] p-2.5 rounded-xl border border-[#3d2b4f]">
          <span className="text-[9px] text-gray-400 uppercase font-black tracking-widest block">
            {lang === 'ru' ? 'Мин. Задержка' : 'Min Ping'}
          </span>
          <span className="text-base font-black font-mono text-emerald-400">{minPing} мс</span>
        </div>

        <div className="bg-[#1c1130] p-2.5 rounded-xl border border-[#3d2b4f]">
          <span className="text-[9px] text-gray-400 uppercase font-black tracking-widest block">
            {lang === 'ru' ? 'Средняя Задержка' : 'Avg Ping'}
          </span>
          <span className="text-base font-black font-mono text-cyan-400">{avgPing} мс</span>
        </div>

        <div className="bg-[#1c1130] p-2.5 rounded-xl border border-[#3d2b4f]">
          <span className="text-[9px] text-gray-400 uppercase font-black tracking-widest block">
            {lang === 'ru' ? 'Пик (Max RTT)' : 'Peak Ping'}
          </span>
          <span className="text-base font-black font-mono text-amber-400">{maxPing} мс</span>
        </div>

        <div className="bg-[#1c1130] p-2.5 rounded-xl border border-[#3d2b4f]">
          <span className="text-[9px] text-gray-400 uppercase font-black tracking-widest block">
            {lang === 'ru' ? 'Активный Узел' : 'Active Node'}
          </span>
          <span className="text-xs font-black text-white truncate block">
            {activeNode.flag} {activeNode.name.split(' ')[0]}
          </span>
        </div>
      </div>

      {/* Chart Canvas */}
      <div className="h-64 w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          {chartType === 'area' ? (
            <AreaChart data={dataPoints} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <defs>
                <linearGradient id="colorActive" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#06b6d4" stopOpacity={0.6}/>
                  <stop offset="95%" stopColor="#06b6d4" stopOpacity={0.0}/>
                </linearGradient>
                <linearGradient id="colorEu" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10b981" stopOpacity={0.4}/>
                  <stop offset="95%" stopColor="#10b981" stopOpacity={0.0}/>
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="#3d2b4f" opacity={0.5} />
              <XAxis dataKey="time" stroke="#6b7280" fontSize={10} tickLine={false} />
              <YAxis stroke="#6b7280" fontSize={10} tickLine={false} unit="ms" />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />
              
              <Area 
                type="monotone" 
                dataKey="activePing" 
                name={`${activeNode.name}`} 
                stroke="#06b6d4" 
                strokeWidth={2.5}
                fillOpacity={1} 
                fill="url(#colorActive)" 
              />
              {selectedSeries === 'all' && (
                <>
                  <Area 
                    type="monotone" 
                    dataKey="euAverage" 
                    name="EU Cluster Avg" 
                    stroke="#10b981" 
                    strokeWidth={1.5}
                    fillOpacity={1} 
                    fill="url(#colorEu)" 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="usAverage" 
                    name="US Cluster Avg" 
                    stroke="#a855f7" 
                    strokeWidth={1.5}
                    fill="none" 
                  />
                  <Area 
                    type="monotone" 
                    dataKey="apAverage" 
                    name="Asia-Pac Avg" 
                    stroke="#f59e0b" 
                    strokeWidth={1.5}
                    fill="none" 
                  />
                </>
              )}
            </AreaChart>
          ) : (
            <LineChart data={dataPoints} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#3d2b4f" opacity={0.5} />
              <XAxis dataKey="time" stroke="#6b7280" fontSize={10} tickLine={false} />
              <YAxis stroke="#6b7280" fontSize={10} tickLine={false} unit="ms" />
              <Tooltip content={<CustomTooltip />} />
              <Legend wrapperStyle={{ fontSize: '11px', paddingTop: '8px' }} />

              <Line 
                type="monotone" 
                dataKey="activePing" 
                name={`${activeNode.name}`} 
                stroke="#06b6d4" 
                strokeWidth={3} 
                dot={{ r: 2 }}
                activeDot={{ r: 5 }} 
              />
              {selectedSeries === 'all' && (
                <>
                  <Line type="monotone" dataKey="euAverage" name="EU Cluster Avg" stroke="#10b981" strokeWidth={1.5} dot={false} />
                  <Line type="monotone" dataKey="usAverage" name="US Cluster Avg" stroke="#a855f7" strokeWidth={1.5} dot={false} />
                  <Line type="monotone" dataKey="apAverage" name="Asia-Pac Avg" stroke="#f59e0b" strokeWidth={1.5} dot={false} />
                  <Line type="monotone" dataKey="p2pMesh" name="P2P Mesh Swarm" stroke="#ec4899" strokeWidth={1.5} strokeDasharray="4 4" dot={false} />
                </>
              )}
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
    </div>
  );
};
