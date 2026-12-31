import {
  type ColumnDef,
  type ExpandedState,
  flexRender,
  getCoreRowModel,
  getExpandedRowModel,
  getSortedRowModel,
  type SortingState,
  useReactTable,
} from '@tanstack/react-table';
import { ArrowDown, ArrowUp, ArrowUpDown, ChevronDown, ChevronRight, Search, X } from 'lucide-react';
import { Fragment, useMemo, useState } from 'react';
import { useStationContext } from './station-context';
import {
  CATEGORY_ORDER,
  degToCardinal,
  extractSensorRows,
  formatNumericValue,
  formatStationTime,
  getDisplayUnitMeta,
  getTimezoneLabel,
  isCloudLayerObject,
  isNumericValue,
  type SensorObservationRow,
  type UnitSystem,
  type VariableCategory,
} from './station-utils';
import { Badge } from '@/components/ui/badge';
import { Input } from '@/components/ui/input';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { getVariableIcon } from '@/data/variables';
import { cn } from '@/lib/utils';
import { useGlobalDataStore } from '@/store/global-data.store';

import type { CustomUnitsConfig } from '@/store/preferences.store';

export const StationObservationsTable = () => {
  const { latestData, metadataStation, stationTimezone, unitSystem, customUnits, timeMode, selectedVariable, selectedSensor, selectVariable } =
    useStationContext();
  const variableLabels = useGlobalDataStore((s) => s.variableLabels);

  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<VariableCategory | 'All'>('All');
  const [showInactive, setShowInactive] = useState(false);
  const [sorting, setSorting] = useState<SortingState>([]);
  const [expanded, setExpanded] = useState<ExpandedState>({});

  const allRows = useMemo(() => extractSensorRows(latestData, variableLabels, metadataStation), [latestData, metadataStation, variableLabels]);

  const categoriesWithCounts = useMemo(() => {
    const counts = new Map<VariableCategory, number>();
    for (const row of allRows) {
      if (!showInactive && !row.hasObservation) continue;
      counts.set(row.category, (counts.get(row.category) ?? 0) + 1);
    }
    return CATEGORY_ORDER.filter((cat) => (counts.get(cat) ?? 0) > 0).map((cat) => ({
      category: cat,
      count: counts.get(cat) ?? 0,
    }));
  }, [allRows, showInactive]);

  const inactiveCount = useMemo(() => allRows.filter((r) => !r.hasObservation).length, [allRows]);

  const filteredRows = useMemo(() => {
    const normalizedQuery = query.trim().toLowerCase();
    return allRows.filter((row) => {
      if (!showInactive && !row.hasObservation) return false;
      if (activeCategory !== 'All' && row.category !== activeCategory) return false;
      if (!normalizedQuery) return true;
      return (
        row.label.toLowerCase().includes(normalizedQuery) ||
        row.variable.toLowerCase().includes(normalizedQuery) ||
        row.sensorKey.toLowerCase().includes(normalizedQuery) ||
        row.category.toLowerCase().includes(normalizedQuery)
      );
    });
  }, [activeCategory, allRows, query, showInactive]);

  const tzLabel = getTimezoneLabel(stationTimezone, timeMode);

  const columns = useMemo<ColumnDef<SensorObservationRow>[]>(
    () => [
      {
        id: 'expander',
        header: () => null,
        enableSorting: false,
        cell: ({ row }) => (
          <button
            type='button'
            onClick={(e) => {
              e.stopPropagation();
              row.toggleExpanded();
            }}
            aria-expanded={row.getIsExpanded()}
            aria-label={row.getIsExpanded() ? `Hide metadata for ${row.original.label}` : `Show metadata for ${row.original.label}`}
            className='flex size-6 cursor-pointer items-center justify-center rounded text-muted-foreground transition-colors hover:bg-accent hover:text-foreground'
          >
            {row.getIsExpanded() ? <ChevronDown className='size-3.5' /> : <ChevronRight className='size-3.5' />}
          </button>
        ),
      },
      {
        accessorKey: 'label',
        header: ({ column }) => <SortableHeader label='Variable' column={column} />,
        cell: ({ row }) => {
          const item = row.original;
          const isSelected = selectedVariable === item.variable && (!selectedSensor || selectedSensor === item.sensorKey);

          return (
            <div className='flex min-w-0 items-center gap-2'>
              <span
                className={cn(
                  'flex size-6 shrink-0 items-center justify-center rounded-md bg-muted/70 text-muted-foreground',
                  isSelected && 'bg-blue-500/15 text-blue-600 dark:text-blue-400'
                )}
              >
                {getVariableIcon(item.variable)}
              </span>
              <div className='min-w-0'>
                <div className='flex items-center gap-1.5'>
                  <span className={cn('truncate text-[13px] font-medium text-foreground', !item.hasObservation && 'text-muted-foreground')}>
                    {item.label}
                  </span>
                  {item.hasMultipleSensors && (
                    <Badge variant='secondary' appearance='light' size='xs' className='font-mono'>
                      #{item.sensorIndex}
                    </Badge>
                  )}
                  {isSelected && <span className='size-1.5 shrink-0 rounded-full bg-blue-500' aria-hidden='true' />}
                </div>
                <p className='truncate font-mono text-[11px] leading-tight text-muted-foreground'>{item.sensorKey}</p>
              </div>
            </div>
          );
        },
      },
      {
        id: 'value',
        accessorFn: (row) => {
          if (!isNumericValue(row.value)) return Number.NEGATIVE_INFINITY;
          const unitMeta = getDisplayUnitMeta(row.variable, row.rawUnit, unitSystem, customUnits);
          return unitMeta.convert(row.value);
        },
        header: ({ column }) => <SortableHeader label='Value' column={column} align='right' />,
        cell: ({ row }) => {
          const item = row.original;
          if (!item.hasObservation || item.value === null) {
            return <span className='block text-right text-muted-foreground'>—</span>;
          }

          const unitMeta = getDisplayUnitMeta(item.variable, item.rawUnit, unitSystem, customUnits);

          if (isCloudLayerObject(item.value)) {
            const rawHeight = Number(item.value.height_agl);
            const heightDisplay = Number.isFinite(rawHeight) ? formatNumericValue(unitMeta.convert(rawHeight), 0) : (item.value.height_agl ?? '');
            return (
              <div className='flex items-baseline justify-end gap-1 whitespace-nowrap tabular-nums'>
                <span className='text-[13px] font-medium text-foreground'>{item.value.sky_condition}</span>
                {heightDisplay !== '' && <span className='text-xs text-muted-foreground'>{heightDisplay}</span>}
              </div>
            );
          }

          if (isNumericValue(item.value)) {
            const converted = unitMeta.convert(item.value);
            const formatted = formatNumericValue(converted, unitMeta.decimals);
            const isWindDir = item.variable.includes('wind_direction') || item.variable.includes('peak_wind_direction');

            return (
              <div className='flex items-baseline justify-end gap-1.5 whitespace-nowrap tabular-nums'>
                {isWindDir && (
                  <span className='rounded bg-muted px-1 py-0.5 text-[10px] font-medium text-muted-foreground'>{degToCardinal(item.value)}</span>
                )}
                <span className='text-[13px] font-semibold tracking-tight text-foreground'>{formatted}</span>
              </div>
            );
          }

          return (
            <span className='block max-w-[140px] truncate text-right text-xs font-medium text-foreground' title={String(item.value)}>
              {String(item.value)}
            </span>
          );
        },
      },
      {
        id: 'unit',
        enableSorting: false,
        header: () => <span className='text-[11px] font-medium text-muted-foreground'>Unit</span>,
        cell: ({ row }) => {
          const item = row.original;
          const unitMeta = getDisplayUnitMeta(item.variable, item.rawUnit, unitSystem, customUnits);
          if (!item.hasObservation || !unitMeta.unit) {
            return <span className='text-xs text-muted-foreground/50'>—</span>;
          }
          return <span className='text-xs whitespace-nowrap text-muted-foreground'>{unitMeta.unit}</span>;
        },
      },
      {
        id: 'range7d',
        enableSorting: false,
        header: () => <span className='hidden text-xs font-medium @xl:inline'>7d Range</span>,
        cell: ({ row }) => {
          const item = row.original;
          if (!item.minMaxSummary || !isNumericValue(item.value)) {
            return <span className='hidden text-xs text-muted-foreground/40 @xl:inline'>—</span>;
          }
          return (
            <div className='hidden @xl:block'>
              <InlineRangeBar row={item} unitSystem={unitSystem} customUnits={customUnits} />
            </div>
          );
        },
      },
      {
        id: 'updated',
        accessorFn: (row) => (row.dateTime ? new Date(row.dateTime).getTime() : 0),
        header: ({ column }) => <SortableHeader label={`Updated (${tzLabel})`} column={column} align='right' />,
        cell: ({ row }) => {
          const dt = row.original.dateTime;
          if (!dt) return <span className='block text-right text-xs text-muted-foreground/50'>—</span>;
          return (
            <span className='block text-right text-xs whitespace-nowrap text-muted-foreground tabular-nums'>
              {formatStationTime(dt, { timezone: stationTimezone, timeMode, formatString: 'MMM d, HH:mm' })}
            </span>
          );
        },
      },
    ],
    [customUnits, selectedSensor, selectedVariable, stationTimezone, timeMode, tzLabel, unitSystem]
  );

  const table = useReactTable({
    data: filteredRows,
    columns,
    state: {
      sorting,
      expanded,
    },
    onSortingChange: setSorting,
    onExpandedChange: setExpanded,
    getRowId: (row) => row.id,
    getRowCanExpand: () => true,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
  });

  return (
    <div className='@container flex h-full min-h-0 flex-col bg-card'>
      {/* Filter & search toolbar */}
      <div className='shrink-0 space-y-2 border-b border-border px-3 py-2.5'>
        <div className='flex items-center gap-2'>
          <div className='relative flex-1'>
            <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder='Filter variables or sensor IDs...'
              className='h-8 bg-background pr-7 pl-8 text-xs'
              aria-label='Filter variables'
            />
            {query && (
              <button
                type='button'
                onClick={() => setQuery('')}
                className='absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-muted-foreground hover:text-foreground'
                aria-label='Clear search'
              >
                <X className='size-3.5' />
              </button>
            )}
          </div>
          {inactiveCount > 0 && (
            <button
              type='button'
              onClick={() => setShowInactive((prev) => !prev)}
              className={cn(
                'h-8 shrink-0 cursor-pointer rounded-md border px-2.5 text-xs font-medium transition-colors',
                showInactive
                  ? 'border-blue-500/40 bg-blue-500/10 text-blue-600 dark:text-blue-400'
                  : 'border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
              )}
              title='Toggle sensors with no recent observation'
            >
              +{inactiveCount} idle
            </button>
          )}
        </div>

        {/* Category pills */}
        <div className='flex items-center gap-1 overflow-x-auto pb-0.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden'>
          <CategoryChip
            label='All'
            count={allRows.filter((r) => showInactive || r.hasObservation).length}
            active={activeCategory === 'All'}
            onClick={() => setActiveCategory('All')}
          />
          {categoriesWithCounts.map(({ category, count }) => (
            <CategoryChip
              key={category}
              label={category}
              count={count}
              active={activeCategory === category}
              onClick={() => setActiveCategory(category)}
            />
          ))}
        </div>
      </div>

      {/* Table body */}
      <div className='min-h-0 flex-1 overflow-auto'>
        <table className='w-full border-separate border-spacing-0 text-sm'>
          <thead className='sticky top-0 z-10 bg-card/95 backdrop-blur-xs'>
            {table.getHeaderGroups().map((headerGroup) => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map((header) => (
                  <th
                    key={header.id}
                    className={cn(
                      'h-8 border-b border-border px-2 text-left text-xs font-medium whitespace-nowrap text-muted-foreground',
                      header.id === 'expander' && 'w-8 pr-0 pl-2',
                      header.id === 'value' && 'pr-1',
                      header.id === 'unit' && 'pl-1',
                      header.id === 'range7d' && 'hidden @xl:table-cell'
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
                const item = row.original;
                const isSelected = selectedVariable === item.variable && (!selectedSensor || selectedSensor === item.sensorKey);

                return (
                  <Fragment key={row.id}>
                    <tr
                      onClick={() => selectVariable(item.variable, item.sensorKey)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          selectVariable(item.variable, item.sensorKey);
                        }
                      }}
                      tabIndex={0}
                      aria-selected={isSelected}
                      className={cn(
                        'cursor-pointer transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset',
                        isSelected ? 'bg-blue-500/8 hover:bg-blue-500/12 dark:bg-blue-500/12 dark:hover:bg-blue-500/18' : 'hover:bg-accent/60'
                      )}
                    >
                      {row.getVisibleCells().map((cell) => (
                        <td
                          key={cell.id}
                          className={cn(
                            'border-b border-border/60 px-2 py-2 align-middle',
                            cell.column.id === 'expander' && 'w-8 pr-0 pl-2',
                            cell.column.id === 'value' && 'pr-1',
                            cell.column.id === 'unit' && 'pl-1',
                            cell.column.id === 'range7d' && 'hidden @xl:table-cell'
                          )}
                        >
                          {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                    {row.getIsExpanded() && (
                      <tr>
                        <td colSpan={row.getVisibleCells().length} className='border-b border-border bg-muted/40 px-4 py-2.5'>
                          <ExpandedSensorDetails
                            row={item}
                            stationTimezone={stationTimezone}
                            timeMode={timeMode}
                            unitSystem={unitSystem}
                            customUnits={customUnits}
                          />
                        </td>
                      </tr>
                    )}
                  </Fragment>
                );
              })
            ) : (
              <tr>
                <td colSpan={columns.length} className='px-4 py-12 text-center text-xs text-muted-foreground'>
                  No variables match your current filter.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Subtle footer summary */}
      <div className='flex shrink-0 items-center justify-between border-t border-border bg-muted/30 px-3 py-1.5 text-[11px] text-muted-foreground tabular-nums'>
        <span>
          Showing <strong className='font-medium text-foreground'>{filteredRows.length}</strong> of {allRows.length} sensors
        </span>
        <span>Click any row to inspect trends</span>
      </div>
    </div>
  );
};

const SortableHeader = ({
  label,
  column,
  align = 'left',
}: {
  label: string;
  column: {
    getIsSorted: () => false | 'asc' | 'desc';
    toggleSorting: (desc?: boolean) => void;
  };
  align?: 'left' | 'right';
}) => {
  const sorted = column.getIsSorted();
  return (
    <button
      type='button'
      onClick={() => column.toggleSorting(sorted === 'asc')}
      className={cn(
        'inline-flex cursor-pointer items-center gap-1 rounded px-1 py-0.5 text-xs font-medium transition-colors hover:bg-accent hover:text-foreground',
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

const CategoryChip = ({ label, count, active, onClick }: { label: string; count: number; active: boolean; onClick: () => void }) => (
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
    <span className={cn('tabular-nums', active ? 'text-background/70' : 'text-muted-foreground/70')}>{count}</span>
  </button>
);

const InlineRangeBar = ({ row, unitSystem, customUnits }: { row: SensorObservationRow; unitSystem: UnitSystem; customUnits: CustomUnitsConfig }) => {
  const summary = row.minMaxSummary;
  if (!summary || !isNumericValue(row.value)) return null;

  const unitMeta = getDisplayUnitMeta(row.variable, row.rawUnit, unitSystem, customUnits);
  const minVal = unitMeta.convert(summary.min);
  const maxVal = unitMeta.convert(summary.max);
  const currentVal = unitMeta.convert(row.value);
  const span = maxVal - minVal;
  const pct = span > 0 ? Math.max(0, Math.min(100, ((currentVal - minVal) / span) * 100)) : 50;

  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <div className='flex w-28 items-center gap-1.5 tabular-nums'>
          <span className='w-7 text-right text-[10px] text-muted-foreground'>
            {formatNumericValue(minVal, unitMeta.decimals > 1 ? 1 : unitMeta.decimals)}
          </span>
          <div className='relative h-1.5 flex-1 rounded-full bg-muted'>
            <div className='absolute inset-0 rounded-full bg-blue-500/25 dark:bg-blue-400/25' />
            <span
              className='absolute top-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-card bg-blue-600 shadow-xs dark:bg-blue-400'
              style={{ left: `${pct}%` }}
            />
          </div>
          <span className='w-7 text-left text-[10px] text-muted-foreground'>
            {formatNumericValue(maxVal, unitMeta.decimals > 1 ? 1 : unitMeta.decimals)}
          </span>
        </div>
      </TooltipTrigger>
      <TooltipContent className='tabular-nums'>
        <div className='space-y-0.5 text-[11px]'>
          <p className='font-medium'>
            {summary.days}-day envelope ({unitMeta.unit || 'raw'})
          </p>
          <p>
            Low {formatNumericValue(minVal, unitMeta.decimals)} · Now {formatNumericValue(currentVal, unitMeta.decimals)} · High{' '}
            {formatNumericValue(maxVal, unitMeta.decimals)}
          </p>
        </div>
      </TooltipContent>
    </Tooltip>
  );
};

const ExpandedSensorDetails = ({
  row,
  stationTimezone,
  timeMode,
  unitSystem,
  customUnits,
}: {
  row: SensorObservationRow;
  stationTimezone: string;
  timeMode: 'local' | 'utc';
  unitSystem: UnitSystem;
  customUnits: CustomUnitsConfig;
}) => {
  const posMeta = getDisplayUnitMeta('position', row.positionUnit || 'm', unitSystem, customUnits);
  const positionText =
    row.position !== null && row.position !== '' && Number.isFinite(Number(row.position))
      ? `${formatNumericValue(posMeta.convert(Number(row.position)), 1)} ${posMeta.unit}`
      : row.position
        ? String(row.position)
        : '—';

  const startStr = row.periodStart ? formatStationTime(row.periodStart, { timezone: stationTimezone, timeMode, formatString: 'MMM d, yyyy' }) : '—';
  const endStr = row.periodEnd ? formatStationTime(row.periodEnd, { timezone: stationTimezone, timeMode, formatString: 'MMM d, yyyy' }) : '—';

  return (
    <dl className='grid grid-cols-2 gap-x-4 gap-y-2 text-xs sm:grid-cols-4'>
      <div>
        <dt className='text-[11px] text-muted-foreground'>Sensor Key</dt>
        <dd className='font-mono text-foreground'>{row.sensorKey}</dd>
      </div>
      <div>
        <dt className='text-[11px] text-muted-foreground'>Category</dt>
        <dd className='text-foreground'>{row.category}</dd>
      </div>
      <div>
        <dt className='text-[11px] text-muted-foreground'>Sensor Position</dt>
        <dd className='text-foreground tabular-nums'>{positionText}</dd>
      </div>
      <div>
        <dt className='text-[11px] text-muted-foreground'>Period of Record</dt>
        <dd className='text-foreground tabular-nums'>
          {startStr} to {endStr}
        </dd>
      </div>
      <div>
        <dt className='text-[11px] text-muted-foreground'>Raw API Value</dt>
        <dd className='font-mono text-foreground tabular-nums'>
          {row.value !== null ? (typeof row.value === 'object' ? JSON.stringify(row.value) : String(row.value)) : '—'}{' '}
          {row.rawUnit ? <span className='text-muted-foreground'>{row.rawUnit}</span> : null}
        </dd>
      </div>
    </dl>
  );
};
