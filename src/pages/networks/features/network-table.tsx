import NumberFlow from '@number-flow/react';
import { useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type ColumnDef, flexRender, getCoreRowModel, getSortedRowModel, type SortingState, useReactTable } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight, ExternalLink, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { networksQueryOptions } from '@/api/query-factory';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { cn, throttle } from '@/lib/utils';
import { formatStationTime } from '@/pages/station/features/station-utils';
import { networksIndexRoute } from '@/router/routes';
import { usePreferencesStore } from '@/store/preferences.store';

import type { MNETLabelItems } from '@/types/networks';

export const NetworksDirectory = () => {
  const { data } = useSuspenseQuery(networksQueryOptions());
  const navigate = useNavigate({ from: '/networks/' });
  const searchParams = networksIndexRoute.useSearch();
  const timeMode = usePreferencesStore((s) => s.timeMode);
  const setTimeMode = usePreferencesStore((s) => s.setTimeMode);

  const [searchValue, setSearchValue] = useState(searchParams.q ?? '');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [reportingOnly, setReportingOnly] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([{ id: 'reporting', desc: true }]);

  const throttledNavigate = useMemo(
    () =>
      throttle((q: string) => {
        void navigate({ search: () => ({ q: q || undefined }), replace: true });
      }, 200),
    [navigate]
  );

  const handleSearchChange = (value: string) => {
    const trimmedStart = value.trimStart();
    const isDeleting = trimmedStart.length < searchValue.length || trimmedStart === '';
    setSearchValue(trimmedStart);
    if (isDeleting) {
      throttledNavigate.cancel();
      void navigate({ search: () => ({ q: trimmedStart || undefined }), replace: true });
    } else {
      throttledNavigate(trimmedStart);
    }
  };

  const networks = useMemo(() => data.MNET ?? [], [data.MNET]);

  const summary = useMemo(() => {
    let totalStations = 0;
    let reportingStations = 0;
    let activeStations = 0;
    let restrictedStations = 0;

    for (const net of networks) {
      totalStations += net.TOTAL_STATIONS ?? 0;
      reportingStations += net.REPORTING_STATIONS ?? 0;
      activeStations += net.ACTIVE_STATIONS ?? 0;
      restrictedStations += net.TOTAL_RESTRICTED ?? 0;
    }

    const reportingPct = totalStations > 0 ? (reportingStations / totalStations) * 100 : 0;
    return {
      networkCount: networks.length,
      totalStations,
      reportingStations,
      activeStations,
      restrictedStations,
      reportingPct,
    };
  }, [networks]);

  const categories = useMemo(() => {
    const counts = new Map<string, number>();
    for (const net of networks) {
      const cat = net.CATEGORY?.trim() || 'Uncategorized';
      counts.set(cat, (counts.get(cat) ?? 0) + 1);
    }
    return Array.from(counts.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([name, count]) => ({ name, count }));
  }, [networks]);

  const filteredNetworks = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    return networks.filter((net) => {
      if (reportingOnly && (net.REPORTING_STATIONS ?? 0) <= 0) return false;
      const cat = net.CATEGORY?.trim() || 'Uncategorized';
      if (selectedCategory !== 'All' && cat !== selectedCategory) return false;
      if (!q) return true;
      return (
        String(net.ID ?? '')
          .toLowerCase()
          .includes(q) ||
        (net.SHORTNAME ?? '').toLowerCase().includes(q) ||
        (net.LONGNAME ?? '').toLowerCase().includes(q) ||
        cat.toLowerCase().includes(q)
      );
    });
  }, [networks, reportingOnly, searchValue, selectedCategory]);

  const columns = useMemo<ColumnDef<MNETLabelItems>[]>(
    () => [
      {
        id: 'id',
        accessorFn: (row) => Number(row.ID) || 0,
        header: ({ column }) => <SortableHeader label='ID' column={column} />,
        cell: ({ row }) => <span className='font-mono text-xs text-muted-foreground tabular-nums'>{row.original.ID}</span>,
      },
      {
        id: 'name',
        accessorFn: (row) => row.SHORTNAME ?? row.LONGNAME ?? '',
        header: ({ column }) => <SortableHeader label='Network' column={column} />,
        cell: ({ row }) => {
          const item = row.original;
          return (
            <div className='max-w-md min-w-0'>
              <div className='flex items-center gap-1.5'>
                <span className='font-medium text-foreground'>{item.SHORTNAME}</span>
                {item.URL && (
                  <a
                    href={item.URL}
                    target='_blank'
                    rel='noopener noreferrer'
                    onClick={(e) => e.stopPropagation()}
                    className='rounded p-0.5 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground'
                    title={`Visit ${item.SHORTNAME} website`}
                    aria-label={`Visit ${item.SHORTNAME} website`}
                  >
                    <ExternalLink className='size-3' />
                  </a>
                )}
              </div>
              {item.LONGNAME && item.LONGNAME !== item.SHORTNAME && <p className='truncate text-[11px] text-muted-foreground'>{item.LONGNAME}</p>}
            </div>
          );
        },
      },
      {
        id: 'category',
        accessorFn: (row) => row.CATEGORY?.trim() || 'Uncategorized',
        header: ({ column }) => <SortableHeader label='Category' column={column} />,
        cell: ({ row }) => {
          const cat = row.original.CATEGORY?.trim();
          if (!cat) return <span className='text-xs text-muted-foreground/50'>—</span>;
          return (
            <Badge variant='secondary' appearance='light' size='xs' className='font-normal'>
              {cat}
            </Badge>
          );
        },
      },
      {
        id: 'reporting',
        accessorFn: (row) => row.REPORTING_STATIONS ?? 0,
        header: ({ column }) => <SortableHeader label='Reporting' column={column} align='right' />,
        cell: ({ row }) => (
          <span className='block text-right font-semibold text-foreground tabular-nums'>
            {(row.original.REPORTING_STATIONS ?? 0).toLocaleString()}
          </span>
        ),
      },
      {
        id: 'total',
        accessorFn: (row) => row.TOTAL_STATIONS ?? 0,
        header: ({ column }) => <SortableHeader label='Total' column={column} align='right' />,
        cell: ({ row }) => (
          <span className='block text-right text-muted-foreground tabular-nums'>{(row.original.TOTAL_STATIONS ?? 0).toLocaleString()}</span>
        ),
      },
      {
        id: 'health',
        accessorFn: (row) => {
          const total = row.TOTAL_STATIONS ?? 0;
          if (typeof row.PERCENT_REPORTING === 'number') return row.PERCENT_REPORTING;
          return total > 0 ? ((row.REPORTING_STATIONS ?? 0) / total) * 100 : 0;
        },
        header: ({ column }) => <SortableHeader label='Health' column={column} align='right' />,
        cell: ({ getValue }) => {
          const pct = Math.max(0, Math.min(100, Number(getValue() ?? 0)));
          const barColor = pct >= 75 ? 'bg-emerald-500' : pct >= 40 ? 'bg-amber-500' : pct > 0 ? 'bg-red-500/80' : 'bg-muted-foreground/30';

          return (
            <div className='ml-auto flex w-28 items-center justify-end gap-2 tabular-nums'>
              <div className='h-1.5 flex-1 overflow-hidden rounded-full bg-muted'>
                <div className={cn('h-full rounded-full transition-all', barColor)} style={{ width: `${pct}%` }} />
              </div>
              <span className='w-9 text-right text-[11px] font-medium text-foreground'>{pct.toFixed(0)}%</span>
            </div>
          );
        },
      },
      {
        id: 'restricted',
        accessorFn: (row) => row.TOTAL_RESTRICTED ?? 0,
        header: ({ column }) => <SortableHeader label='Restricted' column={column} align='right' />,
        cell: ({ row }) => {
          const count = row.original.TOTAL_RESTRICTED ?? 0;
          return (
            <span
              className={cn(
                'block text-right tabular-nums',
                count > 0 ? 'font-medium text-amber-600 dark:text-amber-400' : 'text-muted-foreground/40'
              )}
            >
              {count > 0 ? count.toLocaleString() : '—'}
            </span>
          );
        },
      },
      {
        id: 'last_ob',
        accessorFn: (row) => (row.LAST_OBSERVATION ? new Date(row.LAST_OBSERVATION).getTime() : 0),
        header: ({ column }) => <SortableHeader label='Last Ob' column={column} align='right' />,
        cell: ({ row }) => {
          const val = row.original.LAST_OBSERVATION;
          if (!val) return <span className='block text-right text-xs text-muted-foreground/50'>—</span>;
          return (
            <span className='block text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums'>
              {formatStationTime(val, { timeMode, formatString: 'MMM d, HH:mm' })}
            </span>
          );
        },
      },
      {
        id: 'record',
        enableSorting: false,
        header: () => <span className='text-right text-xs font-medium'>Record</span>,
        cell: ({ row }) => {
          const start = row.original.PERIOD_OF_RECORD?.start;
          const end = row.original.PERIOD_OF_RECORD?.end;
          if (!start && !end) return <span className='text-xs text-muted-foreground/50'>—</span>;
          const startYr = start ? new Date(start).getUTCFullYear() : '—';
          const endYr = end ? new Date(end).getUTCFullYear() : '—';
          return (
            <span className='text-xs whitespace-nowrap text-muted-foreground tabular-nums'>
              {startYr} – {endYr}
            </span>
          );
        },
      },
      {
        id: 'action',
        enableSorting: false,
        header: () => null,
        cell: () => <ArrowUpRight className='ml-auto size-4 text-muted-foreground/60' />,
      },
    ],
    [timeMode]
  );

  const table = useReactTable({
    data: filteredNetworks,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  return (
    <div className='flex h-[calc(100dvh-var(--nav-height))] flex-col bg-background'>
      {/* Header & KPI strip */}
      <div className='shrink-0 border-b border-border bg-card px-4 py-3'>
        <div className='mx-auto max-w-[1600px] space-y-3'>
          <div className='flex flex-wrap items-center justify-between gap-2'>
            <div>
              <h1 className='text-lg font-semibold tracking-tight text-foreground'>Weather Networks</h1>
              <p className='text-xs text-muted-foreground'>Browse Synoptic mesonets, reporting health, and station coverage.</p>
            </div>
            <div
              role='group'
              aria-label='Timezone display'
              className='inline-flex h-7 items-center rounded-md border border-border bg-muted/60 p-0.5 text-xs'
            >
              <button
                type='button'
                onClick={() => setTimeMode('local')}
                className={cn(
                  'cursor-pointer rounded-[5px] px-2 py-0.5 font-medium transition-colors',
                  timeMode === 'local' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                Local
              </button>
              <button
                type='button'
                onClick={() => setTimeMode('utc')}
                className={cn(
                  'cursor-pointer rounded-[5px] px-2 py-0.5 font-medium transition-colors',
                  timeMode === 'utc' ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                )}
              >
                UTC
              </button>
            </div>
          </div>

          <div className='flex flex-wrap items-baseline gap-x-6 gap-y-2 border-t border-border/60 pt-2.5 tabular-nums'>
            <SummaryStat label='Networks' value={summary.networkCount} />
            <SummaryStat label='Total Stations' value={summary.totalStations} />
            <SummaryStat
              label='Reporting'
              value={summary.reportingStations}
              suffix={`${summary.reportingPct.toFixed(1)}%`}
              accent='text-emerald-600 dark:text-emerald-400'
            />
            <SummaryStat label='Active' value={summary.activeStations} />
            <SummaryStat
              label='Restricted'
              value={summary.restrictedStations}
              accent={summary.restrictedStations > 0 ? 'text-amber-600 dark:text-amber-400' : undefined}
            />
          </div>

          {/* Search & filters */}
          <div className='flex flex-col gap-2 pt-0.5 lg:flex-row lg:items-center'>
            <div className='relative w-full lg:max-w-sm'>
              <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
              <Input
                value={searchValue}
                onChange={(e) => handleSearchChange(e.target.value)}
                placeholder='Search name, ID, or category...'
                className='h-8 bg-background pr-7 pl-8 text-xs'
                aria-label='Search networks'
              />
              {searchValue && (
                <button
                  type='button'
                  onClick={() => handleSearchChange('')}
                  aria-label='Clear search'
                  className='absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-muted-foreground hover:text-foreground'
                >
                  <X className='size-3.5' />
                </button>
              )}
            </div>

            <div className='flex flex-1 items-center gap-1.5 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
              <button
                type='button'
                onClick={() => setReportingOnly((prev) => !prev)}
                className={cn(
                  'shrink-0 cursor-pointer rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors',
                  reportingOnly
                    ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-700 dark:text-emerald-400'
                    : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                Reporting only
              </button>
              <span className='h-4 w-px shrink-0 bg-border' aria-hidden='true' />
              <FilterChip label='All' count={networks.length} active={selectedCategory === 'All'} onClick={() => setSelectedCategory('All')} />
              {categories.map((cat) => (
                <FilterChip
                  key={cat.name}
                  label={cat.name}
                  count={cat.count}
                  active={selectedCategory === cat.name}
                  onClick={() => setSelectedCategory(cat.name)}
                />
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Table */}
      <div className='min-h-0 flex-1 overflow-auto'>
        <div className='mx-auto max-w-[1600px]'>
          <table className='w-full border-separate border-spacing-0 text-sm'>
            <thead className='sticky top-0 z-10 bg-background/95 backdrop-blur-xs'>
              {table.getHeaderGroups().map((headerGroup) => (
                <tr key={headerGroup.id}>
                  {headerGroup.headers.map((header) => (
                    <th
                      key={header.id}
                      className='h-9 border-b border-border px-3 text-left text-xs font-medium whitespace-nowrap text-muted-foreground'
                    >
                      {header.isPlaceholder ? null : flexRender(header.column.columnDef.header, header.getContext())}
                    </th>
                  ))}
                </tr>
              ))}
            </thead>
            <tbody>
              {table.getRowModel().rows.length > 0 ? (
                table.getRowModel().rows.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => {
                      void navigate({
                        to: '/networks/$networkId',
                        params: { networkId: String(row.original.ID) },
                      });
                    }}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        void navigate({
                          to: '/networks/$networkId',
                          params: { networkId: String(row.original.ID) },
                        });
                      }
                    }}
                    className='cursor-pointer transition-colors outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset'
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td key={cell.id} className='border-b border-border/60 px-3 py-2.5 align-middle'>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={columns.length} className='px-4 py-16 text-center text-sm text-muted-foreground'>
                    No networks match your current search or filters.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Footer count bar */}
      <div className='shrink-0 border-t border-border bg-card px-4 py-1.5 text-[11px] text-muted-foreground tabular-nums'>
        <div className='mx-auto flex max-w-[1600px] items-center justify-between'>
          <span>
            Showing <strong className='font-medium text-foreground'>{filteredNetworks.length}</strong> of {networks.length} networks
          </span>
          <span>Click any row to view stations & coverage</span>
        </div>
      </div>
    </div>
  );
};

const SummaryStat = ({ label, value, suffix, accent }: { label: string; value: number; suffix?: string; accent?: string }) => (
  <div className='flex flex-col'>
    <span className='text-[11px] text-muted-foreground'>{label}</span>
    <div className='flex items-baseline gap-1.5'>
      <span className={cn('text-lg font-semibold tracking-tight text-foreground', accent)}>
        <NumberFlow value={value} format={{ useGrouping: true }} />
      </span>
      {suffix && <span className='text-xs text-muted-foreground'>{suffix}</span>}
    </div>
  </div>
);

const SortableHeader = ({
  label,
  column,
  align = 'left',
}: {
  label: string;
  column: { getIsSorted: () => false | 'asc' | 'desc'; toggleSorting: (desc?: boolean) => void };
  align?: 'left' | 'right';
}) => {
  const sorted = column.getIsSorted();
  return (
    <button
      type='button'
      onClick={() => column.toggleSorting(sorted === 'asc')}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 transition-colors hover:bg-accent hover:text-foreground',
        align === 'right' && 'ml-auto flex-row-reverse'
      )}
    >
      <span>{label}</span>
      {sorted === 'asc' ? (
        <ArrowUp className='size-3 text-foreground' />
      ) : sorted === 'desc' ? (
        <ArrowDown className='size-3 text-foreground' />
      ) : (
        <ArrowUpDown className='size-3 opacity-40' />
      )}
    </button>
  );
};

const FilterChip = ({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) => (
  <button
    type='button'
    onClick={onClick}
    className={cn(
      'inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors',
      active
        ? 'border-foreground/20 bg-foreground text-background'
        : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
    )}
  >
    <span>{label}</span>
    <span className={cn('tabular-nums', active ? 'text-background/70' : 'text-muted-foreground/70')}>{count}</span>
  </button>
);
