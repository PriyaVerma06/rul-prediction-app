import React, { useMemo } from 'react';
import {
  ResponsiveContainer,
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
} from 'recharts';
import { Sliders, Activity } from 'lucide-react';

interface SensorChartSectionProps {
  readings: number[][];
  featureNames: string[];
  windowSize: number;
}

function formatValue(val: number): string {
  if (typeof val !== 'number' || isNaN(val) || !isFinite(val)) return '0.00';
  if (Math.abs(val) >= 1000) return val.toFixed(1);
  if (Math.abs(val) < 0.01 && val !== 0) return val.toFixed(4);
  return val.toFixed(2);
}

function formatAxisTick(val: number): string {
  if (Math.abs(val) >= 10000) return (val / 1000).toFixed(0) + 'k';
  if (Math.abs(val) >= 1000) return (val / 1000).toFixed(1) + 'k';
  if (Math.abs(val) < 0.01 && val !== 0) return val.toExponential(0);
  if (Math.abs(val) < 1) return val.toFixed(2);
  return val.toFixed(1);
}

export const SensorChartSection: React.FC<SensorChartSectionProps> = ({
  readings,
  featureNames,
  windowSize,
}) => {
  // Memoize raw 30-cycle points for each feature
  const chartData = useMemo(() => {
    if (!readings || readings.length === 0) return [];
    return readings.map((row, idx) => {
      const point: Record<string, number> = { cycle: idx + 1 };
      featureNames.forEach((feat, colIdx) => {
        point[feat] = colIdx < row.length ? row[colIdx] : 0;
      });
      return point;
    });
  }, [readings, featureNames]);

  // Precompute metadata and stable Y domains for all 22 features
  const featureMeta = useMemo(() => {
    return featureNames.map((feat, colIdx) => {
      const values = readings.map((row) => (colIdx < row.length ? row[colIdx] : 0));
      const min = values.length > 0 ? Math.min(...values) : 0;
      const max = values.length > 0 ? Math.max(...values) : 0;
      const latest = values.length > 0 ? values[values.length - 1] : 0;
      const isConstant = Math.abs(max - min) < 1e-6;
      const isSetting = feat.toLowerCase().startsWith('setting');

      // Gracefully pad constant channels so the horizontal line sits cleanly in the center
      const pad = Math.abs(min) * 0.05 || 1;
      const yDomain: [number | 'auto', number | 'auto'] = isConstant
        ? [min - pad, max + pad]
        : ['auto', 'auto'];

      return {
        name: feat,
        min,
        max,
        latest,
        isConstant,
        isSetting,
        yDomain,
      };
    });
  }, [readings, featureNames]);

  const settingCount = featureMeta.filter((f) => f.isSetting).length;
  const sensorCount = featureMeta.length - settingCount;

  return (
    <div className="space-y-4 pt-2">
      {/* Section Heading */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
        <div>
          <h3 className="text-lg sm:text-xl font-bold text-slate-900 dark:text-white tracking-tight">
            Sensor trends (last {windowSize} cycles)
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Raw readings for all {featureNames.length} features ({settingCount} operational settings + {sensorCount} sensor channels)
          </p>
        </div>
      </div>

      {/* Responsive Grid: 4 columns on desktop, 2 on tablet, 1 on mobile */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
        {featureMeta.map((feat) => {
          const lineColor = feat.isSetting ? '#6366f1' : '#0284c7';

          return (
            <div
              key={feat.name}
              className="p-3.5 rounded-2xl bg-white dark:bg-slate-900 border border-slate-200/80 dark:border-slate-800 shadow-xs flex flex-col justify-between space-y-2 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              {/* Card Header: Feature Title + Category Badge + Latest Reading */}
              <div className="flex items-center justify-between gap-1.5">
                <div className="flex items-center gap-1.5 min-w-0">
                  <span className="font-mono text-xs font-bold text-slate-900 dark:text-white truncate">
                    {feat.name}
                  </span>
                  {feat.isSetting ? (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-indigo-50 dark:bg-indigo-950/70 text-indigo-700 dark:text-indigo-300 border border-indigo-200/60 dark:border-indigo-800/60 shrink-0">
                      <Sliders className="w-2.5 h-2.5" />
                      Setting
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold px-1.5 py-0.5 rounded-md bg-sky-50 dark:bg-sky-950/70 text-sky-700 dark:text-sky-300 border border-sky-200/60 dark:border-sky-800/60 shrink-0">
                      <Activity className="w-2.5 h-2.5" />
                      Sensor
                    </span>
                  )}
                </div>

                <div className="text-[11px] font-mono text-right shrink-0">
                  {feat.isConstant ? (
                    <span className="text-[10px] text-slate-400 dark:text-slate-500 font-medium">
                      const {formatValue(feat.latest)}
                    </span>
                  ) : (
                    <span className="font-semibold text-slate-700 dark:text-slate-200">
                      {formatValue(feat.latest)}
                    </span>
                  )}
                </div>
              </div>

              {/* Minimalist Sparkline Chart */}
              <div className="h-24 w-full pt-1">
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart
                    data={chartData}
                    margin={{ top: 4, right: 6, left: -24, bottom: 0 }}
                  >
                    <CartesianGrid
                      strokeDasharray="2 2"
                      stroke="#e2e8f0"
                      className="dark:stroke-slate-800"
                      strokeOpacity={0.6}
                    />
                    <XAxis
                      dataKey="cycle"
                      tick={{ fontSize: 9, fill: '#94a3b8' }}
                      tickLine={false}
                      axisLine={{ stroke: '#cbd5e1', strokeOpacity: 0.4 }}
                    />
                    <YAxis
                      domain={feat.yDomain}
                      tick={{ fontSize: 9, fill: '#94a3b8' }}
                      tickLine={false}
                      axisLine={false}
                      tickFormatter={formatAxisTick}
                    />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0f172a',
                        borderColor: '#334155',
                        borderRadius: '0.5rem',
                        color: '#f8fafc',
                        fontSize: '11px',
                        padding: '4px 8px',
                      }}
                      formatter={(v: number) => [
                        typeof v === 'number' ? formatValue(v) : v,
                        feat.name,
                      ]}
                      labelFormatter={(c) => `Cycle #${c}`}
                      isAnimationActive={false}
                    />
                    <Line
                      type="monotone"
                      dataKey={feat.name}
                      stroke={lineColor}
                      strokeWidth={1.8}
                      dot={false}
                      isAnimationActive={false}
                    />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
