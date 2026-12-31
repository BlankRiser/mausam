import { Check, Monitor, Moon, Sun } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useTheme } from '@/hooks/use-theme';
import { getThemeDefinition, THEME_PRESETS, type ThemeMode, type ThemeSwatch } from '@/lib/themes';
import { cn } from '@/lib/utils';

const MODE_OPTIONS: Array<{ id: ThemeMode; label: string; icon: typeof Sun }> = [
  { id: 'light', label: 'Light', icon: Sun },
  { id: 'dark', label: 'Dark', icon: Moon },
  { id: 'system', label: 'System', icon: Monitor },
];

export const ThemeSwitcher = () => {
  const { theme, setTheme, preset, setPreset, resolvedMode } = useTheme();
  const [open, setOpen] = useState(false);

  const activeDefinition = getThemeDefinition(preset);
  const activeAccent = activeDefinition.swatches[resolvedMode].accent;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <Tooltip>
        <TooltipTrigger asChild>
          <PopoverTrigger asChild>
            <Button
              type='button'
              size='icon'
              variant='outline'
              aria-label='Appearance and theme'
              className='relative size-7 border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
            >
              {resolvedMode === 'light' ? <Sun className='size-3.5' /> : <Moon className='size-3.5' />}
              <span
                aria-hidden='true'
                className='absolute right-0.5 bottom-0.5 size-1.5 rounded-full ring-1 ring-card'
                style={{ backgroundColor: activeAccent }}
              />
            </Button>
          </PopoverTrigger>
        </TooltipTrigger>
        <TooltipContent>Theme: {activeDefinition.name}</TooltipContent>
      </Tooltip>

      <PopoverContent align='end' sideOffset={8} className='w-80 rounded-xl border border-border bg-popover p-2.5 text-popover-foreground shadow-lg'>
        {/* Mode switcher: Light / Dark / System */}
        <div className='space-y-1.5'>
          <p className='px-1 text-[10px] font-semibold tracking-wide text-muted-foreground uppercase'>Mode</p>
          <div role='group' aria-label='Color mode' className='grid grid-cols-3 gap-1 rounded-lg border border-border bg-muted/60 p-0.5'>
            {MODE_OPTIONS.map((option) => {
              const Icon = option.icon;
              const isActive = theme === option.id;
              return (
                <button
                  key={option.id}
                  type='button'
                  onClick={() => setTheme(option.id)}
                  aria-pressed={isActive}
                  className={cn(
                    'inline-flex h-7 cursor-pointer items-center justify-center gap-1.5 rounded-md text-xs font-medium transition-colors',
                    isActive ? 'bg-background text-foreground shadow-xs' : 'text-muted-foreground hover:text-foreground'
                  )}
                >
                  <Icon className='size-3.5' />
                  <span>{option.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Theme preset list */}
        <div className='mt-3 space-y-1.5'>
          <div className='flex items-center justify-between px-1'>
            <p className='text-[10px] font-semibold tracking-wide text-muted-foreground uppercase'>Palette</p>
            <span className='text-[10px] text-muted-foreground'>Light & dark included</span>
          </div>

          <div role='radiogroup' aria-label='Color theme' className='space-y-1'>
            {THEME_PRESETS.map((item) => {
              const isSelected = preset === item.id;
              return (
                <button
                  key={item.id}
                  type='button'
                  role='radio'
                  aria-checked={isSelected}
                  onClick={() => setPreset(item.id)}
                  className={cn(
                    'flex w-full cursor-pointer items-center gap-2.5 rounded-lg border px-2 py-2 text-left transition-colors',
                    isSelected ? 'border-ring/50 bg-accent/80 text-accent-foreground' : 'border-transparent hover:border-border hover:bg-accent/50'
                  )}
                >
                  {/* Split light/dark preview swatch */}
                  <div aria-hidden='true' className='flex h-8 w-12 shrink-0 overflow-hidden rounded-md border border-border shadow-2xs'>
                    <SwatchHalf swatch={item.swatches.light} />
                    <SwatchHalf swatch={item.swatches.dark} />
                  </div>

                  <div className='min-w-0 flex-1'>
                    <div className='flex items-center gap-1.5'>
                      <span className='truncate text-xs font-semibold text-foreground'>{item.name}</span>
                      {item.isDefault && <span className='rounded bg-muted px-1 py-px text-[9px] font-medium text-muted-foreground'>Default</span>}
                    </div>
                    <p className='truncate text-[11px] text-muted-foreground'>{item.description}</p>
                  </div>

                  <span
                    className={cn('flex size-4 shrink-0 items-center justify-center rounded-full', isSelected ? 'text-foreground' : 'opacity-0')}
                    style={isSelected ? { color: item.swatches[resolvedMode].accent } : undefined}
                  >
                    <Check className='size-3.5' strokeWidth={2.5} />
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
};

const SwatchHalf = ({ swatch }: { swatch: ThemeSwatch }) => (
  <div className='flex flex-1 flex-col justify-between p-1' style={{ backgroundColor: swatch.bg }}>
    <div className='h-1.5 w-full rounded-[2px]' style={{ backgroundColor: swatch.surface, border: `1px solid ${swatch.border}` }} />
    <div className='flex items-center gap-0.5'>
      <span className='h-1.5 w-1.5 shrink-0 rounded-full' style={{ backgroundColor: swatch.accent }} />
      <span className='h-1 flex-1 rounded-full opacity-75' style={{ backgroundColor: swatch.text }} />
    </div>
  </div>
);
