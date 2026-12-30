import { Check, Ellipsis, Search, X } from 'lucide-react';
import { Tooltip as RadixTooltip } from 'radix-ui';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { getVariableIcon, variables } from '@/data/variables';
import { cn } from '@/lib/utils';
import { useGlobalDataStore } from '@/store/global-data.store';
import { useCurrentState } from '@/store/station.store';

interface VariableOption {
  key: string;
  label: string;
  unit?: string;
}

export const VariableSelector = () => {
  const currentVariable = useCurrentState((s) => s.currentVariable);
  const setCurrentVariable = useCurrentState((s) => s.setCurrentVariable);
  const variableLabels = useGlobalDataStore((s) => s.variableLabels);

  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');

  const allVariableOptions = useMemo<Array<VariableOption>>(() => {
    const entries = Object.entries(variableLabels);
    if (entries.length === 0) {
      return variables.map((v) => ({
        key: v.value,
        label: v.label,
      }));
    }

    return entries
      .map(([key, item]) => ({
        key,
        label: item?.long_name || key,
        unit: item?.unit,
      }))
      .sort((a, b) => a.label.localeCompare(b.label));
  }, [variableLabels]);

  const filteredVariables = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return allVariableOptions;
    return allVariableOptions.filter(
      (item) => item.label.toLowerCase().includes(q) || item.key.toLowerCase().includes(q) || (item.unit && item.unit.toLowerCase().includes(q))
    );
  }, [allVariableOptions, searchQuery]);

  const isPresetSelected = useMemo(() => variables.some((v) => v.value === currentVariable), [currentVariable]);

  const activeOverflowLabel = useMemo(() => {
    if (isPresetSelected) return 'All variables';
    return variableLabels[currentVariable as string]?.long_name ?? String(currentVariable);
  }, [isPresetSelected, variableLabels, currentVariable]);

  const handleSelectVariable = (variableKey: string) => {
    setCurrentVariable(variableKey);
    setOpen(false);
  };

  return (
    <div className='flex items-center rounded-xl border border-border bg-card/92 p-1 shadow-md backdrop-blur-md'>
      {variables.map((variable) => {
        const isActive = variable.value === currentVariable;
        return (
          <Tooltip key={variable.label} delayDuration={0}>
            <TooltipTrigger asChild>
              <Button
                variant='ghost'
                size='icon'
                onClick={() => setCurrentVariable(variable.value)}
                aria-label={variable.label}
                aria-pressed={isActive}
                className={cn(
                  'size-8.5 rounded-lg transition-colors',
                  isActive
                    ? 'bg-blue-600 text-white hover:bg-blue-600/90 hover:text-white dark:bg-blue-500 dark:hover:bg-blue-500/90 [&_svg]:text-white'
                    : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                )}
              >
                {variable.icon}
              </Button>
            </TooltipTrigger>
            <RadixTooltip.Portal>
              <TooltipContent sideOffset={6}>
                <p>{variable.label}</p>
              </TooltipContent>
            </RadixTooltip.Portal>
          </Tooltip>
        );
      })}

      <div className='ml-1 border-l border-border pl-1'>
        <Popover open={open} onOpenChange={setOpen}>
          <Tooltip delayDuration={0}>
            <TooltipTrigger asChild>
              <PopoverTrigger asChild>
                <Button
                  variant='ghost'
                  size='icon'
                  aria-label='All weather variables'
                  className={cn(
                    'size-8.5 rounded-lg transition-colors',
                    !isPresetSelected
                      ? 'bg-blue-600 text-white hover:bg-blue-600/90 hover:text-white dark:bg-blue-500 dark:hover:bg-blue-500/90 [&_svg]:text-white'
                      : 'text-muted-foreground hover:bg-accent hover:text-foreground'
                  )}
                >
                  <Ellipsis className='size-4' />
                </Button>
              </PopoverTrigger>
            </TooltipTrigger>
            <RadixTooltip.Portal>
              <TooltipContent sideOffset={6}>
                <p>{activeOverflowLabel}</p>
              </TooltipContent>
            </RadixTooltip.Portal>
          </Tooltip>

          <PopoverContent
            side='top'
            align='end'
            sideOffset={10}
            className='w-80 rounded-lg border border-border bg-popover p-2 text-popover-foreground shadow-lg'
          >
            <div className='relative mb-2'>
              <Search className='pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground' />
              <Input
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder='Search variables...'
                className='h-8 bg-background pr-7 pl-8 text-xs'
              />
              {searchQuery && (
                <button
                  type='button'
                  onClick={() => setSearchQuery('')}
                  aria-label='Clear search'
                  className='absolute top-1/2 right-2 -translate-y-1/2 cursor-pointer rounded p-0.5 text-muted-foreground hover:text-foreground'
                >
                  <X className='size-3.5' />
                </button>
              )}
            </div>

            <div className='mb-1.5 flex items-center justify-between px-1 text-[10px] text-muted-foreground tabular-nums'>
              <span>All Synoptic variables</span>
              <span>{filteredVariables.length}</span>
            </div>

            <div className='max-h-64 overflow-y-auto pr-0.5'>
              {filteredVariables.length === 0 ? (
                <p className='py-6 text-center text-xs text-muted-foreground'>No variables found.</p>
              ) : (
                <div className='flex flex-col gap-0.5'>
                  {filteredVariables.map((item) => {
                    const isSelected = item.key === currentVariable;
                    return (
                      <button
                        key={item.key}
                        type='button'
                        onClick={() => handleSelectVariable(item.key)}
                        className={cn(
                          'flex w-full cursor-pointer items-center gap-2.5 rounded-md px-2 py-1.5 text-left text-xs transition-colors hover:bg-accent',
                          isSelected && 'bg-blue-500/10 font-medium text-blue-600 dark:bg-blue-500/15 dark:text-blue-400'
                        )}
                      >
                        <span className='flex size-5 shrink-0 items-center justify-center text-muted-foreground'>{getVariableIcon(item.key)}</span>
                        <div className='min-w-0 flex-1'>
                          <p className='truncate text-foreground'>{item.label}</p>
                          <p className='truncate font-mono text-[10px] text-muted-foreground'>
                            {item.key}
                            {item.unit ? ` · ${item.unit}` : ''}
                          </p>
                        </div>
                        {isSelected && <Check className='size-3.5 shrink-0 text-blue-600 dark:text-blue-400' />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </PopoverContent>
        </Popover>
      </div>
    </div>
  );
};
