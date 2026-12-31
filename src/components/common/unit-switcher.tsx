import { SlidersHorizontal } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { cn } from '@/lib/utils';
import { IMPERIAL_UNITS, METRIC_UNITS, resolveEffectiveUnits, SYNOPTIC_UNIT_GROUPS, usePreferencesStore } from '@/store/preferences.store';

interface UnitSwitcherProps {
  /** 'toolbar' matches station/network headers; 'map' matches floating Home map controls. */
  variant?: 'toolbar' | 'map';
  className?: string;
  align?: 'start' | 'center' | 'end';
}

export const UnitSwitcher = ({ variant = 'toolbar', className, align = 'end' }: UnitSwitcherProps) => {
  const unitSystem = usePreferencesStore((s) => s.unitSystem);
  const customUnits = usePreferencesStore((s) => s.customUnits);
  const setUnitSystem = usePreferencesStore((s) => s.setUnitSystem);
  const setCustomUnit = usePreferencesStore((s) => s.setCustomUnit);
  const setCustomUnits = usePreferencesStore((s) => s.setCustomUnits);

  const [open, setOpen] = useState(false);

  const effectiveUnits = useMemo(() => resolveEffectiveUnits(unitSystem, customUnits), [customUnits, unitSystem]);

  const isMap = variant === 'map';
  const activeClass = isMap ? 'bg-foreground text-background' : 'bg-background text-foreground shadow-xs';
  const inactiveClass = 'text-muted-foreground hover:text-foreground';

  return (
    <div
      role='group'
      aria-label='Unit system'
      className={cn(
        'inline-flex h-7 items-center rounded-md border border-border p-0.5',
        isMap ? 'bg-card/92 text-[11px] shadow-sm backdrop-blur-md' : 'bg-muted/60 text-xs',
        className
      )}
    >
      <button
        type='button'
        onClick={() => {
          setUnitSystem('metric');
          setOpen(false);
        }}
        className={cn(
          'cursor-pointer px-2 py-0.5 font-medium transition-colors',
          isMap ? 'rounded-[4px]' : 'rounded-[5px]',
          unitSystem === 'metric' ? activeClass : inactiveClass
        )}
      >
        Metric
      </button>

      <button
        type='button'
        onClick={() => {
          setUnitSystem('imperial');
          setOpen(false);
        }}
        className={cn(
          'cursor-pointer px-2 py-0.5 font-medium transition-colors',
          isMap ? 'rounded-[4px]' : 'rounded-[5px]',
          unitSystem === 'imperial' ? activeClass : inactiveClass
        )}
      >
        Imperial
      </button>

      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <button
            type='button'
            aria-expanded={open}
            aria-haspopup='dialog'
            className={cn(
              'inline-flex cursor-pointer items-center gap-1 px-2 py-0.5 font-medium transition-colors',
              isMap ? 'rounded-[4px]' : 'rounded-[5px]',
              unitSystem === 'custom' || open ? activeClass : inactiveClass
            )}
          >
            <SlidersHorizontal className='size-3' />
            <span>Custom</span>
          </button>
        </PopoverTrigger>

        <PopoverContent
          align={align}
          sideOffset={6}
          className='w-[330px] border-border bg-popover p-0 text-popover-foreground shadow-lg sm:w-[356px]'
        >
          <div className='flex items-center justify-between border-b border-border px-3 py-2'>
            <div>
              <div className='text-xs font-semibold text-foreground'>Custom API Units</div>
              <div className='text-[11px] text-muted-foreground'>Sent directly to Synoptic data requests</div>
            </div>
            <div className='flex items-center gap-1'>
              <button
                type='button'
                onClick={() => {
                  setCustomUnits({ ...METRIC_UNITS });
                  setUnitSystem('metric');
                }}
                className={cn(
                  'cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors',
                  unitSystem === 'metric' ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground'
                )}
              >
                Metric
              </button>
              <button
                type='button'
                onClick={() => {
                  setCustomUnits({ ...IMPERIAL_UNITS });
                  setUnitSystem('imperial');
                }}
                className={cn(
                  'cursor-pointer rounded px-1.5 py-0.5 text-[10px] font-medium transition-colors',
                  unitSystem === 'imperial' ? 'bg-accent text-foreground' : 'text-muted-foreground hover:bg-accent/70 hover:text-foreground'
                )}
              >
                Imperial
              </button>
            </div>
          </div>

          <div className='divide-y divide-border/60 px-3 pt-1 pb-2'>
            {SYNOPTIC_UNIT_GROUPS.map((group) => {
              const currentValue = effectiveUnits[group.key];
              return (
                <div key={group.key} className='flex items-center justify-between gap-2 py-2'>
                  <div className='min-w-0 truncate text-xs font-medium text-foreground'>{group.label}</div>
                  <div
                    role='group'
                    aria-label={`${group.label} unit`}
                    className='inline-flex shrink-0 items-center rounded-md border border-border bg-muted/50 p-0.5'
                  >
                    {group.options.map((opt) => {
                      const isSelected = currentValue === opt.value;
                      return (
                        <button
                          key={opt.value}
                          type='button'
                          onClick={() => setCustomUnit(group.key, opt.value)}
                          className={cn(
                            'min-w-[34px] cursor-pointer rounded-[4px] px-1.5 py-0.5 text-[11px] font-medium transition-colors',
                            isSelected ? 'bg-foreground text-background shadow-xs' : 'text-muted-foreground hover:text-foreground'
                          )}
                        >
                          {opt.label}
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </PopoverContent>
      </Popover>
    </div>
  );
};
