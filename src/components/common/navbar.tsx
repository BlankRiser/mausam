import { Link, linkOptions, useRouterState } from '@tanstack/react-router';
import { Map as MapIcon, Moon, Network, Radio, Sun } from 'lucide-react';
import { MausamLogo } from '@/components/common/mausam-logo';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useTheme } from '@/hooks/use-theme';
import { useResolvedTheme } from '@/lib/trellis-theme';
import { cn } from '@/lib/utils';

const navOptions = linkOptions([
  {
    to: '/',
    label: 'Map',
    exact: true,
    icon: MapIcon,
  },
  {
    to: '/networks',
    label: 'Networks',
    exact: false,
    icon: Network,
  },
  {
    to: '/station',
    label: 'Stations',
    exact: false,
    icon: Radio,
  },
]);

export const Navbar = () => {
  const { setTheme } = useTheme();
  const resolvedTheme = useResolvedTheme();
  const pathname = useRouterState({ select: (s) => s.location.pathname });

  const toggleTheme = () => {
    setTheme(resolvedTheme === 'light' ? 'dark' : 'light');
  };

  return (
    <header className='sticky top-0 z-40 h-[var(--nav-height)] w-full border-b border-border bg-card'>
      <div className='flex h-full w-full items-center justify-between gap-3 px-3 sm:px-4'>
        <div className='flex min-w-0 items-center gap-3 sm:gap-5'>
          <Link
            to='/'
            viewTransition={{ types: ['slide-left'] }}
            className='group inline-flex shrink-0 items-center gap-2 rounded-md px-1 py-1 text-foreground transition-colors hover:text-blue-600 focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none dark:hover:text-blue-400'
          >
            <span className='flex size-6 items-center justify-center rounded-md bg-blue-600 text-white shadow-xs dark:bg-blue-500'>
              <MausamLogo className='size-4' />
            </span>
            <span className='text-sm font-semibold tracking-tight'>Mausam</span>
          </Link>

          <span className='hidden h-4 w-px bg-border sm:block' aria-hidden='true' />

          <nav aria-label='Primary' className='flex items-center gap-1'>
            {navOptions.map((option) => {
              const Icon = option.icon;
              const isActive = option.exact ? pathname === option.to : pathname === option.to || pathname.startsWith(`${option.to}/`);

              return (
                <Link
                  key={option.to}
                  to={option.to}
                  viewTransition={{ types: [option.to === '/' ? 'slide-left' : 'slide-right'] }}
                  aria-current={isActive ? 'page' : undefined}
                  className={cn(
                    'inline-flex h-7 items-center gap-1.5 rounded-md px-2.5 text-xs font-medium whitespace-nowrap transition-colors focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none',
                    isActive ? 'bg-accent text-foreground shadow-2xs' : 'text-muted-foreground hover:bg-accent/60 hover:text-foreground'
                  )}
                >
                  <Icon className={cn('size-3.5 shrink-0', isActive ? 'text-blue-600 dark:text-blue-400' : 'opacity-70')} aria-hidden='true' />
                  <span>{option.label}</span>
                </Link>
              );
            })}
          </nav>
        </div>

        <div className='flex items-center gap-1.5'>
          <Tooltip>
            <TooltipTrigger asChild>
              <Button
                type='button'
                size='icon'
                variant='outline'
                onClick={toggleTheme}
                aria-label={resolvedTheme === 'light' ? 'Switch to dark theme' : 'Switch to light theme'}
                className='size-7 border-border bg-background text-muted-foreground hover:bg-accent hover:text-foreground'
              >
                {resolvedTheme === 'light' ? <Moon className='size-3.5' /> : <Sun className='size-3.5' />}
              </Button>
            </TooltipTrigger>
            <TooltipContent>{resolvedTheme === 'light' ? 'Dark theme' : 'Light theme'}</TooltipContent>
          </Tooltip>
        </div>
      </div>
    </header>
  );
};
