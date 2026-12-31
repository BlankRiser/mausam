import { Link } from '@tanstack/react-router';
import { type ColumnDef, flexRender, getCoreRowModel, getSortedRowModel, type SortingState, useReactTable } from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight, Search, X } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Input } from '@/components/ui/input';
import { cn } from '@/lib/utils';
import {
  degToCardinal,
  formatNumericValue,
  formatStationTime,
  getDisplayUnitMeta,
  isNumericValue,
  type TimeMode,
} from '@/pages/station/features/station-utils';
import { useGlobalDataStore } from '@/store/global-data.store';
import { usePreferencesStore } from '@/store/preferences.store';
import { useCurrentState } from '@/store/station.store';

import type { Station } from '@/types/station';

interface StationMapRow {
  stid: string;
  name: string;
  network: string;
  status: string;
  value: number | null;
  rawUnit: string;
  dateTime: string | null;
  timezone: string;
  station: Station;
}

const formatCompactObTime = (dateInput: string | null, timezone: string, timeMode: TimeMode): string => {
  if (!dateInput || dateInput === 'N/A') return '—';
  const dateKey = formatStationTime(dateInput, { timezone, timeMode, formatString: 'yyyy-MM-dd' });
  const todayKey = formatStationTime(new Date(), { timezone, timeMode, formatString: 'yyyy-MM-dd' });
  if (dateKey === '—') return '—';
  if (dateKey === todayKey) {
    return formatStationTime(dateInput, { timezone, timeMode, formatString: 'HH:mm' });
  }
  return formatStationTime(dateInput, { timezone, timeMode, formatString: 'MMM d, HH:mm' });
};

export const HomeStationsList = ({
  stations,
  units,
  onSelectStation,
}: {
  stations: Station[];
  units: Record<string, string>;
  onSelectStation?: (station: Station) => void;
}) => {
  const currentVariable = useCurrentState((s) => s.currentVariable);
  const currentStation = useCurrentState((s) => s.currentStation);
  const setCurrentStation = useCurrentState((s) => s.setCurrentStation);
  const unitSystem = usePreferencesStore((s) => s.unitSystem);
  const customUnits = usePreferencesStore((s) => s.customUnits);
  const timeMode = usePreferencesStore((s) => s.timeMode);
  const variableLabels = useGlobalDataStore((s) => s.variableLabels);

  const [query, setQuery] = useState('');
  const [sorting, setSorting] = useState<SortingState>([{ id: 'value', desc: true }]);

  const rawUnit = units?.[currentVariable] ?? variableLabels?.[currentVariable]?.unit ?? '';
  const unitMeta = useMemo(
    () => getDisplayUnitMeta(currentVariable, rawUnit, unitSystem, customUnits),
    [currentVariable, customUnits, rawUnit, unitSystem]
  );

  const rows = useMemo<StationMapRow[]>(() => {
    const q = query.trim().toLowerCase();
    return stations
      .map((station) => {
        const sensorGroup = station.SENSOR_VARIABLES?.[currentVariable as keyof Station['SENSOR_VARIABLES']];
        const firstSensorKey = sensorGroup && typeof sensorGroup === 'object' ? Object.keys(sensorGroup)[0] : undefined;
        const ob = firstSensorKey ? station.OBSERVATIONS?.[firstSensorKey] : undefined;
        const rawVal = ob?.value;
        return {
          stid: station.STID,
          name: station.NAME,
          network: station.SHORTNAME ?? station.MNET_SHORTNAME ?? '',
          status: station.STATUS,
          value: isNumericValue(rawVal) ? rawVal : null,
          rawUnit,
          dateTime: ob?.date_time ?? null,
          timezone: station.TIMEZONE || 'UTC',
          station,
        };
      })
      .filter((r) => {
        if (!q) return true;
        return r.stid.toLowerCase().includes(q) || r.name.toLowerCase().includes(q) || r.network.toLowerCase().includes(q);
      });
  }, [currentVariable, query, rawUnit, stations]);

  const isWindDir = currentVariable.includes('wind_direction') || currentVariable.includes('peak_wind_direction');

  const columns = useMemo<ColumnDef<StationMapRow>[]>(
    () => [
      {
        accessorKey: 'name',
        header: ({ column }) => <SortHeader label='Station' column={column} />,
        cell: ({ row }) => {
          const item = row.original;
          const isSelected = currentStation?.STID === item.stid;
          return (
            <div className='min-w-0'>
              <div className='flex items-center gap-1.5'>
                <span className='font-mono text-[11px] font-semibold text-foreground'>{item.stid}</span>
                {item.network && <span className='truncate text-[10px] text-muted-foreground'>{item.network}</span>}
                {isSelected && <span className='size-1.5 shrink-0 rounded-full bg-blue-500' aria-hidden='true' />}
              </div>
              <p className='truncate text-[11px] text-muted-foreground'>{item.name}</p>
            </div>
          );
        },
      },
      {
        id: 'value',
        accessorFn: (row) => (row.value !== null ? unitMeta.convert(row.value) : Number.NEGATIVE_INFINITY),
        header: ({ column }) => <SortHeader label={unitMeta.unit ? `Value (${unitMeta.unit})` : 'Value'} column={column} align='right' />,
        cell: ({ row }) => {
          const item = row.original;
          if (item.value === null) {
            return <span className='block text-right text-xs text-muted-foreground/50'>—</span>;
          }
          const converted = unitMeta.convert(item.value);
          return (
            <div className='flex items-baseline justify-end gap-1 whitespace-nowrap tabular-nums'>
              {isWindDir && (
                <span className='rounded bg-muted px-1 py-0.5 text-[10px] font-medium text-muted-foreground'>{degToCardinal(item.value)}</span>
              )}
              <span className='text-xs font-semibold text-foreground'>{formatNumericValue(converted, unitMeta.decimals)}</span>
            </div>
          );
        },
      },
      {
        id: 'updated',
        accessorFn: (row) => (row.dateTime ? new Date(row.dateTime).getTime() : 0),
        header: ({ column }) => <SortHeader label={timeMode === 'utc' ? 'Time (UTC)' : 'Time'} column={column} align='right' />,
        cell: ({ row }) => (
          <span className='block text-right text-[11px] whitespace-nowrap text-muted-foreground tabular-nums'>
            {formatCompactObTime(row.original.dateTime, row.original.timezone, timeMode)}
          </span>
        ),
      },
      {
        id: 'open',
        enableSorting: false,
        header: () => null,
        cell: ({ row }) => (
          <Link
            to='/station/$stationId'
            params={{ stationId: row.original.stid }}
            search={{ variable: currentVariable }}
            onClick={(e) => e.stopPropagation()}
            className='inline-flex size-6 items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground'
            title={`Open ${row.original.stid} details`}
            aria-label={`Open ${row.original.stid} details`}
          >
            <ArrowUpRight className='size-3.5' />
          </Link>
        ),
      },
    ],
    [currentStation?.STID, currentVariable, isWindDir, timeMode, unitMeta]
  );

  const table = useReactTable({
    data: rows,
    columns,
    state: { sorting },
    onSortingChange: setSorting,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
  });

  const variableName = variableLabels?.[currentVariable]?.long_name ?? currentVariable;

  return (
    <div className='flex h-full min-h-0 flex-col bg-card'>
      <div className='shrink-0 space-y-1.5 border-b border-border px-3 py-2'>
        <div className='relative'>
          <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Filter visible stations...'
            className='h-8 bg-background pr-7 pl-8 text-xs'
            aria-label='Filter visible stations'
          />
          {query && (
            <button
              type='button'
              onClick={() => setQuery('')}
              className='absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-muted-foreground hover:text-foreground'
              aria-label='Clear filter'
            >
              <X className='size-3.5' />
            </button>
          )}
        </div>
        <p className='truncate text-[11px] text-muted-foreground tabular-nums'>
          {rows.length} visible · {variableName}
        </p>
      </div>

      <div className='min-h-0 flex-1 overflow-auto'>
        <table className='w-full border-separate border-spacing-0 text-xs'>
          <thead className='sticky top-0 z-10 bg-card/95 backdrop-blur-xs'>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className={cn(
                      'h-8 border-b border-border px-2.5 text-[11px] font-medium whitespace-nowrap text-muted-foreground',
                      header.id === 'value' || header.id === 'updated' ? 'text-right' : 'text-left',
                      header.id === 'open' && 'w-8 px-1'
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
              table.getRowModel().rows.map((row) => {
                const isSelected = currentStation?.STID === row.original.stid;
                return (
                  <tr
                    key={row.id}
                    onClick={() => {
                      setCurrentStation(row.original.station);
                      onSelectStation?.(row.original.station);
                    }}
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setCurrentStation(row.original.station);
                        onSelectStation?.(row.original.station);
                      }
                    }}
                    className={cn(
                      'cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                      isSelected ? 'bg-blue-500/8 hover:bg-blue-500/12 dark:bg-blue-500/12 dark:hover:bg-blue-500/18' : 'hover:bg-accent/60'
                    )}
                  >
                    {row.getVisibleCells().map((cell) => (
                      <td
                        key={cell.id}
                        className={cn(
                          'border-b border-border/50 px-2.5 py-2 align-middle',
                          cell.column.id === 'open' && 'w-8 px-1',
                          cell.column.id === 'name' && 'max-w-[160px]'
                        )}
                      >
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                      </td>
                    ))}
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan={columns.length} className='px-4 py-10 text-center text-xs text-muted-foreground'>
                  {stations.length === 0 ? 'Pan or zoom the map to load stations.' : 'No visible stations match your filter.'}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const SortHeader = ({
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
