import { useSuspenseQuery } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { type ColumnDef, flexRender, getCoreRowModel, getSortedRowModel, type SortingState, useReactTable } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight, ExternalLink, Lock, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { networksMetadataQueryOptions } from '@/api/query-factory';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { cn, throttle } from '@/lib/utils';
import { formatElevation, formatNumericValue, getDisplayUnitMeta } from '@/pages/station/features/station-utils';
import { networkRoute } from '@/router/routes';
import { useGlobalDataStore } from '@/store/global-data.store';
import { usePreferencesStore } from '@/store/preferences.store';

import type { MetadataStation } from '@/types/station-metadata';

type StatusFilter = 'all' | 'active' | 'inactive' | 'restricted';

export const NetworkStationsTable = () => {
  const { networkId } = networkRoute.useParams();
  const searchParams = networkRoute.useSearch();
  const navigate = useNavigate({ from: '/networks/$networkId' });
  const unitSystem = usePreferencesStore((s) => s.unitSystem);
  const customUnits = usePreferencesStore((s) => s.customUnits);
  const variableLabels = useGlobalDataStore((s) => s.variableLabels);

  const { data } = useSuspenseQuery(
    networksMetadataQueryOptions({
      network: networkId,
    })
  );

  const [searchValue, setSearchValue] = useState(searchParams.q ?? '');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [sorting, setSorting] = useState<SortingState>([{ id: 'stid', desc: false }]);

  const throttledSearch = useMemo(
    () =>
      throttle((q: string) => {
        void navigate({ search: () => ({ q: q || undefined }), replace: true });
      }, 200),
    [navigate]
  );

  const handleSearchChange = (value: string) => {
    const cleaned = value.trimStart();
    setSearchValue(cleaned);
    if (!cleaned) {
      throttledSearch.cancel();
      void navigate({ search: () => ({ q: undefined }), replace: true });
    } else {
      throttledSearch(cleaned);
    }
  };

  const allStations = useMemo(() => data.STATION ?? [], [data.STATION]);

  const counts = useMemo(() => {
    let active = 0;
    let inactive = 0;
    let restricted = 0;
    for (const s of allStations) {
      if (s.STATUS === 'ACTIVE') active++;
      else inactive++;
      if (s.RESTRICTED) restricted++;
    }
    return { all: allStations.length, active, inactive, restricted };
  }, [allStations]);

  const filteredStations = useMemo(() => {
    const q = searchValue.trim().toLowerCase();
    return allStations.filter((s) => {
      if (statusFilter === 'active' && s.STATUS !== 'ACTIVE') return false;
      if (statusFilter === 'inactive' && s.STATUS === 'ACTIVE') return false;
      if (statusFilter === 'restricted' && !s.RESTRICTED) return false;
      if (!q) return true;
      return (
        s.STID?.toLowerCase().includes(q) ||
        s.NAME?.toLowerCase().includes(q) ||
        s.COUNTY?.toLowerCase().includes(q) ||
        s.STATE?.toLowerCase().includes(q) ||
        s.NWSZONE?.toLowerCase().includes(q)
      );
    });
  }, [allStations, searchValue, statusFilter]);

  const elevHeaderUnit = useMemo(() => {
    const raw = allStations[0]?.UNITS?.elevation ?? 'm';
    return getDisplayUnitMeta('elevation', raw, unitSystem, customUnits).unit || 'm';
  }, [allStations, customUnits, unitSystem]);

  const columns = useMemo<ColumnDef<MetadataStation>[]>(
    () => [
      {
        id: 'stid',
        accessorKey: 'STID',
        header: ({ column }) => <SortableHeader label='Station' column={column} />,
        cell: ({ row }) => {
          const stn = row.original;
          return (
            <div className='max-w-xs min-w-0'>
              <div className='flex items-center gap-1.5'>
                <span className='font-mono text-xs font-semibold text-foreground'>{stn.STID}</span>
                {stn.RESTRICTED && (
                  <Tooltip>
                    <TooltipTrigger asChild>
                      <Lock className='size-3 text-amber-500' />
                    </TooltipTrigger>
                    <TooltipContent>Restricted access</TooltipContent>
                  </Tooltip>
                )}
              </div>
              <p className='truncate text-[11px] text-muted-foreground'>{stn.NAME}</p>
            </div>
          );
        },
      },
      {
        id: 'status',
        accessorKey: 'STATUS',
        header: ({ column }) => <SortableHeader label='Status' column={column} />,
        cell: ({ row }) => {
          const isActive = row.original.STATUS === 'ACTIVE';
          return (
            <Badge variant={isActive ? 'success' : 'destructive'} appearance='light' size='xs' shape='circle' className='gap-1 font-medium'>
              <span className={cn('size-1.5 rounded-full', isActive ? 'bg-green-600 dark:bg-green-400' : 'bg-red-600 dark:bg-red-400')} />
              {isActive ? 'Active' : row.original.STATUS}
            </Badge>
          );
        },
      },
      {
        id: 'location',
        accessorFn: (row) => [row.COUNTY, row.STATE].filter(Boolean).join(', '),
        header: ({ column }) => <SortableHeader label='Location' column={column} className='hidden @lg:inline-flex' />,
        cell: ({ row }) => {
          const loc = [row.original.COUNTY, row.original.STATE].filter(Boolean).join(', ');
          if (!loc) return <span className='hidden text-xs text-muted-foreground/50 @lg:inline'>—</span>;
          return <span className='hidden truncate text-xs text-muted-foreground @lg:inline'>{loc}</span>;
        },
      },
      {
        id: 'elevation',
        accessorFn: (row) => {
          const elev = Number(row.ELEVATION);
          if (!Number.isFinite(elev)) return Number.NEGATIVE_INFINITY;
          const formatted = formatElevation(elev, row.UNITS?.elevation ?? 'm', unitSystem, customUnits);
          return formatted?.value ?? Number.NEGATIVE_INFINITY;
        },
        header: ({ column }) => <SortableHeader label={`Elev (${elevHeaderUnit})`} column={column} align='right' />,
        cell: ({ row }) => {
          const formatted = formatElevation(row.original.ELEVATION, row.original.UNITS?.elevation ?? 'm', unitSystem, customUnits);
          if (!formatted) return <span className='block text-right text-xs text-muted-foreground/50'>—</span>;
          return <span className='block text-right text-xs font-medium text-foreground tabular-nums'>{formatNumericValue(formatted.value, 0)}</span>;
        },
      },
      {
        id: 'coords',
        enableSorting: false,
        header: () => <span className='hidden text-xs font-medium @xl:inline'>Coordinates</span>,
        cell: ({ row }) => {
          const lat = Number(row.original.LATITUDE);
          const lon = Number(row.original.LONGITUDE);
          if (!Number.isFinite(lat) || !Number.isFinite(lon)) {
            return <span className='hidden text-xs text-muted-foreground/50 @xl:inline'>—</span>;
          }
          return (
            <a
              href={`https://www.google.com/maps/search/?api=1&query=${lat},${lon}`}
              target='_blank'
              rel='noopener noreferrer'
              onClick={(e) => e.stopPropagation()}
              className='hidden items-center gap-1 font-mono text-[11px] whitespace-nowrap text-muted-foreground tabular-nums transition-colors hover:text-blue-600 @xl:inline-flex dark:hover:text-blue-400'
            >
              {lat.toFixed(3)}, {lon.toFixed(3)}
            </a>
          );
        },
      },
      {
        id: 'vars',
        accessorFn: (row) => Object.keys(row.SENSOR_VARIABLES ?? {}).length,
        header: ({ column }) => <SortableHeader label='Vars' column={column} align='right' />,
        cell: ({ row }) => {
          const vars = Object.keys(row.original.SENSOR_VARIABLES ?? {});
          return (
            <div className='flex justify-end'>
              <Tooltip>
                <TooltipTrigger asChild>
                  <span className='rounded bg-muted px-1.5 py-0.5 text-[11px] font-medium text-foreground tabular-nums'>{vars.length}</span>
                </TooltipTrigger>
                <TooltipContent className='max-w-xs'>
                  {vars.length === 0 ? (
                    <span>No sensor variables reported</span>
                  ) : (
                    <ul className='max-h-48 space-y-0.5 overflow-y-auto text-[11px]'>
                      {vars.map((v) => (
                        <li key={v}>{variableLabels?.[v]?.long_name ?? v}</li>
                      ))}
                    </ul>
                  )}
                </TooltipContent>
              </Tooltip>
            </div>
          );
        },
      },
      {
        id: 'action',
        enableSorting: false,
        header: () => null,
        cell: ({ row }) => (
          <div className='flex items-center justify-end gap-1'>
            <a
              href={`https://viewer.synopticdata.com/table/${row.original.STID}/all/now`}
              target='_blank'
              rel='noopener noreferrer'
              onClick={(e) => e.stopPropagation()}
              title='Open in Synoptic Viewer'
              aria-label={`Open ${row.original.STID} in Synoptic Viewer`}
              className='rounded p-1 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground'
            >
              <ExternalLink className='size-3.5' />
            </a>
            <ArrowUpRight className='size-3.5 text-muted-foreground/60' />
          </div>
        ),
      },
    ],
    [customUnits, elevHeaderUnit, unitSystem, variableLabels]
  );

  const table = useReactTable({
    data: filteredStations,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  if (data.SUMMARY?.RESPONSE_CODE === 500) {
    return (
      <div className='flex h-full items-center justify-center bg-card p-8 text-center text-xs text-muted-foreground'>
        Synoptic returned an error while loading stations for this network.
      </div>
    );
  }

  return (
    <div className='@container flex h-full min-h-0 flex-col bg-card'>
      {/* Toolbar */}
      <div className='shrink-0 space-y-2 border-b border-border px-3 py-2.5'>
        <div className='flex flex-wrap items-center gap-2'>
          <div className='relative min-w-[200px] flex-1'>
            <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
            <Input
              value={searchValue}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder='Search station ID, name, county, or state...'
              className='h-8 bg-background pr-7 pl-8 text-xs'
              aria-label='Search network stations'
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

          <div className='flex items-center gap-1 overflow-x-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
            <StatusChip label='All' count={counts.all} active={statusFilter === 'all'} onClick={() => setStatusFilter('all')} />
            <StatusChip label='Active' count={counts.active} active={statusFilter === 'active'} onClick={() => setStatusFilter('active')} />
            <StatusChip label='Inactive' count={counts.inactive} active={statusFilter === 'inactive'} onClick={() => setStatusFilter('inactive')} />
            {counts.restricted > 0 && (
              <StatusChip
                label='Restricted'
                count={counts.restricted}
                active={statusFilter === 'restricted'}
                onClick={() => setStatusFilter('restricted')}
              />
            )}
          </div>
        </div>
      </div>

      {/* Table */}
      <div className='min-h-0 flex-1 overflow-auto'>
        <table className='w-full border-separate border-spacing-0 text-sm'>
          <thead className='sticky top-0 z-10 bg-card/95 backdrop-blur-xs'>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className={cn(
                      'h-8 border-b border-border px-2.5 text-left text-xs font-medium whitespace-nowrap text-muted-foreground',
                      header.id === 'location' && 'hidden @lg:table-cell',
                      header.id === 'coords' && 'hidden @xl:table-cell'
                    )}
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
                      to: '/station/$stationId',
                      params: { stationId: row.original.STID },
                    });
                  }}
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      void navigate({
                        to: '/station/$stationId',
                        params: { stationId: row.original.STID },
                      });
                    }
                  }}
                  className='cursor-pointer transition-colors outline-none hover:bg-accent/60 focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset'
                >
                  {row.getVisibleCells().map((cell) => (
                    <td
                      key={cell.id}
                      className={cn(
                        'border-b border-border/60 px-2.5 py-2 align-middle',
                        cell.column.id === 'location' && 'hidden @lg:table-cell',
                        cell.column.id === 'coords' && 'hidden @xl:table-cell'
                      )}
                    >
                      {flexRender(cell.column.columnDef.cell, cell.getContext())}
                    </td>
                  ))}
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan={columns.length} className='px-4 py-12 text-center text-xs text-muted-foreground'>
                  No stations match your search or status filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Footer */}
      <div className='flex shrink-0 items-center justify-between border-t border-border bg-muted/30 px-3 py-1.5 text-[11px] text-muted-foreground tabular-nums'>
        <span>
          Showing <strong className='font-medium text-foreground'>{filteredStations.length.toLocaleString()}</strong> of{' '}
          {allStations.length.toLocaleString()} stations
        </span>
        <span>Click any row to open station details</span>
      </div>
    </div>
  );
};

const SortableHeader = ({
  label,
  column,
  align = 'left',
  className,
}: {
  label: string;
  column: { getIsSorted: () => false | 'asc' | 'desc'; toggleSorting: (desc?: boolean) => void };
  align?: 'left' | 'right';
  className?: string;
}) => {
  const sorted = column.getIsSorted();
  return (
    <button
      type='button'
      onClick={() => column.toggleSorting(sorted === 'asc')}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 transition-colors hover:bg-accent hover:text-foreground',
        align === 'right' && 'ml-auto flex-row-reverse',
        className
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

const StatusChip = ({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) => (
  <button
    type='button'
    onClick={onClick}
    className={cn(
      'inline-flex shrink-0 cursor-pointer items-center gap-1 rounded-full border px-2 py-0.5 text-[11px] font-medium whitespace-nowrap transition-colors',
      active
        ? 'border-foreground/20 bg-foreground text-background'
        : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
    )}
  >
    <span>{label}</span>
    <span className={cn('tabular-nums', active ? 'text-background/70' : 'text-muted-foreground/70')}>{count.toLocaleString()}</span>
  </button>
);
