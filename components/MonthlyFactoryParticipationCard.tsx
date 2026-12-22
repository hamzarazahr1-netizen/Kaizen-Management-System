import React, { useMemo, useState } from 'react';
import {
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
  LabelList
} from 'recharts';
import { ChevronDown, ChevronUp, TrendingUp } from 'lucide-react';
import {
  FacilityUnit,
  Kaizen,
  SystemConfig
} from '../types';
import { DEFAULT_SYSTEM_CONFIG } from '../utils/systemConfig';
import {
  TREND_START_MONTH,
  computeFactoryParticipation,
  computeMonthlyFactoryComparison,
  getFacilityChartColor,
  getTrendMonthsFromNov26
} from '../utils/participation';

interface MonthlyFactoryParticipationCardProps {
  kaizens: Kaizen[];
  facilities: FacilityUnit[];
  activeMonths: string[];
  selectedMonth: string;
  selectedDept: string;
  title: string;
  subtitle?: string;
  systemConfig?: SystemConfig;
}

const MonthlyFactoryParticipationCard: React.FC<MonthlyFactoryParticipationCardProps> = ({
  kaizens,
  facilities,
  activeMonths,
  selectedMonth,
  selectedDept,
  title,
  subtitle,
  systemConfig
}) => {
  const activeConfig = systemConfig || DEFAULT_SYSTEM_CONFIG;
  const deptTarget = activeConfig.monthlyDeptTarget;
  const [showFormulaBreakdown, setShowFormulaBreakdown] = useState(false);

  const visibleFacilities = useMemo(
    () =>
      facilities.filter((f) => {
        if (selectedDept === 'All') return true;
        return computeFactoryParticipation([], f, 1, selectedDept, activeConfig).deptCount > 0;
      }),
    [facilities, selectedDept, activeConfig]
  );

  const monthsToCompare = useMemo(() => {
    if (selectedMonth !== 'All') return [selectedMonth];
    return getTrendMonthsFromNov26(activeMonths);
  }, [activeMonths, selectedMonth]);

  const comparisonRows = useMemo(
    () =>
      computeMonthlyFactoryComparison(
        kaizens,
        visibleFacilities,
        monthsToCompare,
        selectedDept,
        activeConfig
      ),
    [kaizens, visibleFacilities, monthsToCompare, selectedDept, activeConfig]
  );

  const chartRows = useMemo(() => {
    return comparisonRows.map((row) => {
      const entry: Record<string, string | number> = {
        month: row.month,
        totalSubmitted: row.totalSubmitted
      };
      visibleFacilities.forEach((fac) => {
        const cell = row.cells[fac.key];
        entry[fac.key] = cell ? Number(cell.avgParticipation.toFixed(1)) : 0;
      });
      return entry;
    });
  }, [comparisonRows, visibleFacilities]);

  // Period-average summary across displayed months per factory
  const periodAverages = useMemo(() => {
    const monthCount = Math.max(1, comparisonRows.length);
    const map: Record<string, { avgPct: number; totalSub: number; totalTarget: number; deptCount: number }> = {};
    visibleFacilities.forEach((fac) => {
      let sumPct = 0;
      let totalSub = 0;
      let totalTarget = 0;
      let deptCount = 0;
      comparisonRows.forEach((row) => {
        const cell = row.cells[fac.key];
        if (cell) {
          sumPct += cell.avgParticipation;
          totalSub += cell.submitted;
          totalTarget += cell.target;
          deptCount = cell.deptCount;
        }
      });
      map[fac.key] = {
        avgPct: totalTarget > 0 ? (totalSub / totalTarget) * 100 : 0,
        totalSub,
        totalTarget,
        deptCount
      };
    });
    return map;
  }, [comparisonRows, visibleFacilities]);

  // Latest displayed month detailed formula breakdown (Σ dept % ÷ dept count)
  const breakdownMonth = comparisonRows[comparisonRows.length - 1]?.month || '';
  const formulaBreakdowns = useMemo(() => {
    const monthKaizens = kaizens.filter((k) => k.month === breakdownMonth);
    return visibleFacilities.map((fac) =>
      computeFactoryParticipation(monthKaizens, fac, 1, selectedDept, activeConfig)
    );
  }, [kaizens, visibleFacilities, breakdownMonth, selectedDept, activeConfig]);

  if (visibleFacilities.length === 0) return null;

  const isEmptyData = activeMonths.length === 0;

  return (
    <div className="bg-white p-6 border border-slate-200 rounded-xl space-y-5">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
        <div>
          <h3 className="text-sm font-extrabold text-slate-900 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-blue-700" />
            <span>{title}</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            {subtitle ||
              `Trends from ${TREND_START_MONTH} · Target: ${deptTarget}/dept/mo (Pending & Accepted count) · Factory % = Total Submitted ÷ (${deptTarget} × Depts)`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowFormulaBreakdown((prev) => !prev)}
          className="self-start md:self-auto px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-[11px] font-bold text-slate-700 flex items-center gap-1.5 transition-colors whitespace-nowrap"
        >
          <span>{showFormulaBreakdown ? 'Hide' : 'View'} Formula Proof ({breakdownMonth})</span>
          {showFormulaBreakdown ? (
            <ChevronUp className="w-3.5 h-3.5" />
          ) : (
            <ChevronDown className="w-3.5 h-3.5" />
          )}
        </button>
      </div>

      {/* Composed Chart: Participation % Bars + Total Submitted Kaizens Line */}
      <div className="h-72">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart data={chartRows} margin={{ top: 24, right: 20, left: -8, bottom: 4 }}>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
            <XAxis dataKey="month" fontSize={11} fontWeight={700} />
            <YAxis
              yAxisId="pct"
              fontSize={10}
              unit="%"
              domain={[0, (max: number) => Math.max(100, Math.ceil(max / 25) * 25)]}
            />
            <YAxis
              yAxisId="count"
              orientation="right"
              fontSize={10}
              allowDecimals={false}
              stroke="#0f172a"
            />
            <Tooltip
              formatter={(value: any, name: any, props: any) => {
                if (name === 'Kaizens Submitted') {
                  return [`${value} Kaizens`, name];
                }
                const monthLabel = props?.payload?.month;
                const row = comparisonRows.find((r) => r.month === monthLabel);
                const fac = visibleFacilities.find((f) => f.shortLabel === name);
                const cell = fac && row ? row.cells[fac.key] : undefined;
                if (cell) {
                  return [
                    `${cell.avgParticipation.toFixed(1)}% (${cell.submitted} / ${cell.target} Kaizens)`,
                    name
                  ];
                }
                return [`${value}%`, name];
              }}
            />
            <Legend wrapperStyle={{ fontSize: '11px', fontWeight: 600 }} />
            <ReferenceLine
              yAxisId="pct"
              y={100}
              stroke="#10b981"
              strokeDasharray="4 4"
              label={{ value: '100% Goal', position: 'insideTopRight', fontSize: 10, fill: '#059669', fontWeight: 700 }}
            />
            {visibleFacilities.map((fac, idx) => (
              <Bar
                yAxisId="pct"
                key={fac.key}
                dataKey={fac.key}
                name={fac.shortLabel}
                fill={getFacilityChartColor(fac.key, idx)}
                radius={[4, 4, 0, 0]}
                maxBarSize={42}
                isAnimationActive={false}
              >
                <LabelList
                  dataKey={fac.key}
                  position="top"
                  formatter={(v: any) => `${Number(v).toFixed(0)}%`}
                  style={{ fontSize: 9.5, fontWeight: 700, fill: '#0f172a' }}
                />
              </Bar>
            ))}
            <Line
              yAxisId="count"
              type="monotone"
              dataKey="totalSubmitted"
              name="Kaizens Submitted"
              stroke="#0f172a"
              strokeWidth={2.5}
              dot={{ r: 4, fill: '#0f172a', strokeWidth: 2, stroke: '#ffffff' }}
              activeDot={{ r: 6 }}
              isAnimationActive={false}
            />
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Month-by-Month Comparison Matrix Table */}
      <div className="border border-slate-200 rounded-xl overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs border-collapse min-w-[680px]">
            <thead>
              <tr className="bg-slate-900 text-white text-[11px] font-bold">
                <th className="px-3.5 py-2.5 border-r border-slate-800 whitespace-nowrap">Month</th>
                {visibleFacilities.map((fac, idx) => {
                  const deptCount = periodAverages[fac.key]?.deptCount ?? 0;
                  return (
                    <th
                      key={fac.key}
                      className="px-3 py-2.5 border-r border-slate-800 text-center whitespace-nowrap"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <span
                          className="w-2 h-2 rounded-full inline-block"
                          style={{ backgroundColor: getFacilityChartColor(fac.key, idx) }}
                        />
                        {fac.shortLabel}
                      </span>
                      <span className="block text-[10px] font-normal text-slate-300 tabular-nums">
                        {deptCount} {deptCount === 1 ? 'dept' : 'depts'} · Target {deptCount * deptTarget}/mo
                      </span>
                    </th>
                  );
                })}
                <th className="px-3.5 py-2.5 text-center whitespace-nowrap bg-slate-800">
                  Scope Avg %
                  <span className="block text-[10px] font-normal text-slate-300">All Depts</span>
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100 tabular-nums">
              {comparisonRows.map((row) => (
                <tr key={row.month} className="hover:bg-slate-50/80">
                  <td className="px-3.5 py-2.5 border-r border-slate-100 font-extrabold text-slate-900 whitespace-nowrap">
                    {row.month}
                    {isEmptyData && (
                      <span className="ml-1.5 text-[10px] font-medium text-slate-400">(Ready)</span>
                    )}
                  </td>
                  {visibleFacilities.map((fac) => {
                    const cell = row.cells[fac.key];
                    const pct = cell ? cell.avgParticipation : 0;
                    const tone =
                      pct >= 100
                        ? 'text-emerald-700 bg-emerald-50/70'
                        : pct >= 50
                          ? 'text-blue-700 bg-blue-50/50'
                          : pct > 0
                            ? 'text-amber-700 bg-amber-50/40'
                            : 'text-slate-400';
                    return (
                      <td
                        key={fac.key}
                        className={`px-3 py-2.5 border-r border-slate-100 text-center ${tone}`}
                      >
                        <span className="font-extrabold text-xs block">{pct.toFixed(1)}%</span>
                        <span className="text-[10px] text-slate-500 font-medium block">
                          {cell ? `${cell.submitted} / ${cell.target}` : '0 / 0'}
                        </span>
                      </td>
                    );
                  })}
                  <td className="px-3.5 py-2.5 text-center bg-slate-50 font-extrabold text-slate-900">
                    <span className="block">{row.overallAvgAcrossDepts.toFixed(1)}%</span>
                    <span className="text-[10px] font-medium text-slate-500 block">
                      {row.totalSubmitted} / {row.totalTarget}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
            {comparisonRows.length > 1 && (
              <tfoot className="bg-slate-100 border-t border-slate-200 text-xs font-extrabold tabular-nums">
                <tr>
                  <td className="px-3.5 py-2.5 border-r border-slate-200 text-slate-900 whitespace-nowrap">
                    Period Avg ({comparisonRows.length} mos)
                  </td>
                  {visibleFacilities.map((fac) => {
                    const avg = periodAverages[fac.key];
                    return (
                      <td
                        key={fac.key}
                        className="px-3 py-2.5 border-r border-slate-200 text-center text-blue-800"
                      >
                        <span className="block">{(avg?.avgPct ?? 0).toFixed(1)}%</span>
                        <span className="text-[10px] font-semibold text-slate-500 block">
                          {avg?.totalSub ?? 0} / {avg?.totalTarget ?? 0}
                        </span>
                      </td>
                    );
                  })}
                  <td className="px-3.5 py-2.5 text-center text-slate-900">
                    {(
                      comparisonRows.reduce((s, r) => s + r.overallAvgAcrossDepts, 0) /
                      comparisonRows.length
                    ).toFixed(1)}
                    %
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Expandable Transparent Calculation Formula Verification */}
      {showFormulaBreakdown && (
        <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs font-extrabold text-slate-800">
              Factory Participation Proof — {breakdownMonth} (Target = {deptTarget} Kaizens / Dept)
            </p>
            <p className="text-[11px] text-slate-500">
              Formula: Total Submitted ÷ ({deptTarget} × No. of Depts) × 100 · Pending &amp; Accepted count
            </p>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {formulaBreakdowns.map((fb) => (
              <div
                key={fb.facility.key}
                className="bg-white border border-slate-200 rounded-lg p-3 space-y-2 text-xs"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-1.5">
                  <span className="font-extrabold text-slate-900">{fb.facility.shortLabel}</span>
                  <span className="font-extrabold text-blue-700 tabular-nums">
                    {fb.avgParticipation.toFixed(1)}%
                  </span>
                </div>
                <p className="text-[11px] text-slate-600 font-mono tabular-nums">
                  {fb.totalSubmitted} ÷ {fb.totalTarget} ({fb.deptCount}×{deptTarget}) ={' '}
                  <strong className="text-slate-900">{fb.avgParticipation.toFixed(1)}%</strong>
                </p>
                <div className="max-h-36 overflow-y-auto divide-y divide-slate-100 text-[11px] tabular-nums pr-1">
                  {fb.deptBreakdown.map((d) => (
                    <div key={d.department} className="py-1 flex items-center justify-between gap-2">
                      <span className="text-slate-700 truncate">{d.department}</span>
                      <span className="text-slate-500 shrink-0">
                        {d.submitted}/{d.target} ={' '}
                        <strong className={d.participation >= 100 ? 'text-emerald-700' : d.participation > 0 ? 'text-blue-700' : 'text-slate-400'}>
                          {d.participation.toFixed(0)}%
                        </strong>
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};

export default MonthlyFactoryParticipationCard;
