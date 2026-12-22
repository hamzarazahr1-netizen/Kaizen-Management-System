import React from 'react';
import { SlidersHorizontal, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { User, isSuperAdmin, isLocationAdmin } from '../types';

interface FilterNoticeBannerProps {
  user: User;
  locationFilter?: string;
  factoryFilter: string;
  deptFilter: string;
  monthFilter: string;
  onResetHint?: () => void;
}

const FilterNoticeBanner: React.FC<FilterNoticeBannerProps> = ({
  user,
  locationFilter = 'All',
  factoryFilter,
  deptFilter,
  monthFilter
}) => {
  const userIsSuperAdmin = isSuperAdmin(user);
  const userIsLocationAdmin = isLocationAdmin(user);

  const hasBroadFilter =
    (userIsSuperAdmin && locationFilter === 'All') ||
    (user.role === 'ADMIN' && factoryFilter === 'All') ||
    monthFilter === 'All';

  const containerClass = hasBroadFilter
    ? 'bg-amber-50 border-amber-300 text-amber-950'
    : 'bg-emerald-50/90 border-emerald-200 text-emerald-950';

  const Icon = hasBroadFilter ? AlertTriangle : CheckCircle2;
  const iconClass = hasBroadFilter ? 'text-amber-600' : 'text-emerald-600';

  return (
    <div
      className={`rounded-xl border px-4 py-3 flex flex-col lg:flex-row lg:items-center justify-between gap-2.5 text-xs ${containerClass}`}
    >
      <div className="flex items-start gap-2.5">
        <Icon className={`w-4 h-4 shrink-0 mt-0.5 ${iconClass}`} />
        <div className="leading-relaxed">
          {hasBroadFilter ? (
            <p>
              <strong className="font-extrabold">Important — Apply Filters First:</strong>{' '}
              {userIsSuperAdmin ? (
                <>
                  Currently showing combined data across all regions, factories, or months. Please select the exact{' '}
                  <strong>Location</strong>, <strong>Factory</strong>, <strong>Section</strong>, and{' '}
                  <strong>Month</strong> filters below to view accurate figures.
                </>
              ) : userIsLocationAdmin ? (
                <>
                  Your <strong>{user.location} Admin</strong> login covers{' '}
                  <strong>both Master Lifestyle &amp; Master Molty Foam</strong> (when applicable) across all months.
                  Please select the exact <strong>Factory</strong>, <strong>Section</strong>, and{' '}
                  <strong>Month</strong> filters first to view the accurate picture.
                </>
              ) : (
                <>
                  Currently showing combined records across <strong>All Months</strong>. Select a specific{' '}
                  <strong>Month</strong> filter below to view accurate monthly participation and awards.
                </>
              )}
            </p>
          ) : (
            <p>
              <strong className="font-extrabold">Filters Applied — Showing Accurate Scoped Data:</strong>{' '}
              All charts, KPIs, and Snapshot / PDF exports below strictly reflect your selected filters.
            </p>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 shrink-0 text-[11px] font-bold">
        <SlidersHorizontal className="w-3.5 h-3.5 opacity-60 mr-0.5 hidden sm:inline" />
        <span className="px-2 py-0.5 rounded bg-white/80 border border-black/10">
          {userIsSuperAdmin
            ? locationFilter === 'All'
              ? 'Location: ALL'
              : locationFilter
            : user.location}
        </span>
        <span className="px-2 py-0.5 rounded bg-white/80 border border-black/10">
          {factoryFilter === 'All' ? 'Factory: ALL' : factoryFilter}
        </span>
        <span className="px-2 py-0.5 rounded bg-white/80 border border-black/10">
          {deptFilter === 'All' ? 'Section: ALL' : deptFilter}
        </span>
        <span className="px-2 py-0.5 rounded bg-white/80 border border-black/10">
          {monthFilter === 'All' ? 'Month: ALL' : monthFilter}
        </span>
      </div>
    </div>
  );
};

export default FilterNoticeBanner;
