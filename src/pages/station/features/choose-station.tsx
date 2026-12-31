import { zodResolver } from '@hookform/resolvers/zod';
import { Link, useNavigate } from '@tanstack/react-router';
import { ArrowRight, Clock, ExternalLink, Info, Map as MapIcon, Network, Search } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { useForm } from 'react-hook-form';
import z from 'zod';
import { Button } from '@/components/ui/button';
import { Form, FormControl, FormDescription, FormField, FormItem, FormLabel, FormMessage } from '@/components/ui/form';
import { Input } from '@/components/ui/input';
import { useRecentHistoryStore } from '@/store/recent-history.store';

const stidFormSchema = z.object({
  stid: z.string().trim().min(2, 'Enter at least 2 characters.').max(50),
});

const EXAMPLE_STIDS = [
  { id: 'KSLC', label: 'Salt Lake City Intl (ICAO / ASOS)' },
  { id: 'KJFK', label: 'JFK Airport (ICAO / ASOS)' },
  { id: 'WBB', label: 'U of Utah Rooftop (MesoWest)' },
  { id: 'KOJC', label: 'Olathe, Johnson County Executive Airport' },
];

export const StationIndexPage = () => {
  const navigate = useNavigate({ from: '/station/' });
  const recentStations = useRecentHistoryStore((s) => s.stations).slice(0, 5);
  const inputRef = useRef<HTMLInputElement>(null);

  const form = useForm<z.infer<typeof stidFormSchema>>({
    resolver: zodResolver(stidFormSchema),
    defaultValues: {
      stid: '',
    },
  });

  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  const openStation = (stid: string) => {
    const cleaned = stid.trim();
    if (!cleaned) return;
    void navigate({
      to: '/station/$stationId',
      params: {
        stationId: cleaned,
      },
    });
  };

  function onSubmit(values: z.infer<typeof stidFormSchema>) {
    openStation(values.stid);
  }

  return (
    <div className='flex min-h-[calc(100dvh-var(--nav-height))] w-full items-center justify-center bg-background px-4 py-10'>
      <div className='w-full max-w-xl space-y-5'>
        {/* Primary Lookup Card */}
        <section className='rounded-xl border border-border bg-card p-5 shadow-xs sm:p-6'>
          <div className='space-y-1'>
            <h1 className='text-lg font-semibold tracking-tight text-foreground'>Find a Weather Station</h1>
            <p className='text-xs text-muted-foreground'>
              Jump straight to live observations, 24-hour trends, 7-day ranges, metadata, and station history using a Synoptic STID.
            </p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className='mt-4 space-y-3'>
              <FormField
                control={form.control}
                name='stid'
                render={({ field }) => (
                  <FormItem>
                    <FormLabel className='text-xs font-medium text-foreground'>Station ID (STID)</FormLabel>
                    <div className='flex flex-col gap-2 sm:flex-row'>
                      <div className='relative flex-1'>
                        <Search className='pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground' />
                        <FormControl>
                          <Input
                            {...field}
                            ref={(el) => {
                              field.ref(el);
                              inputRef.current = el;
                            }}
                            placeholder='e.g. KSLC, WBB, C1234'
                            autoComplete='off'
                            spellCheck={false}
                            className='h-9 bg-background pl-8 font-mono text-sm'
                          />
                        </FormControl>
                      </div>
                      <Button variant='primary' type='submit' className='h-9 gap-1.5 px-4'>
                        <span>Open Station</span>
                        <ArrowRight className='size-3.5' />
                      </Button>
                    </div>
                    <FormDescription className='text-[11px]'>
                      STIDs are case-insensitive alphanumeric codes assigned by Synoptic Data.
                    </FormDescription>
                    <FormMessage />
                  </FormItem>
                )}
              />
            </form>
          </Form>

          {/* Recent visits */}
          {recentStations.length > 0 && (
            <div className='mt-4 border-t border-border/70 pt-3.5'>
              <div className='mb-2 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground'>
                <Clock className='size-3' />
                <span>Recently visited</span>
              </div>
              <div className='flex flex-wrap gap-1.5'>
                {recentStations.map((item) => (
                  <button
                    key={item.id}
                    type='button'
                    onClick={() => openStation(item.id)}
                    title={item.label ? `Open ${item.label}` : `Open ${item.id}`}
                    className='inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-border bg-background px-2 py-1 text-xs transition-colors hover:bg-accent'
                  >
                    <span className='font-mono font-semibold text-foreground'>{item.id}</span>
                    {item.label && item.label !== item.id && (
                      <span className='max-w-[140px] truncate text-[11px] text-muted-foreground'>{item.label}</span>
                    )}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Quick browse links */}
          <div className='mt-4 flex flex-wrap items-center gap-2 border-t border-border/70 pt-3.5 text-xs text-muted-foreground'>
            <span>Or discover stations via:</span>
            <Link
              to='/'
              className='inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 font-medium text-foreground transition-colors hover:bg-accent'
            >
              <MapIcon className='size-3.5 text-muted-foreground' />
              <span>Live Map</span>
            </Link>
            <Link
              to='/networks'
              className='inline-flex items-center gap-1 rounded-md border border-border bg-background px-2 py-1 font-medium text-foreground transition-colors hover:bg-accent'
            >
              <Network className='size-3.5 text-muted-foreground' />
              <span>Networks</span>
            </Link>
          </div>
        </section>

        {/* About Synoptic STIDs */}
        <section className='rounded-xl border border-border bg-card/70 p-4 sm:p-5'>
          <div className='flex items-start gap-2.5'>
            <Info className='mt-0.5 size-4 shrink-0 text-muted-foreground' />
            <div className='min-w-0 space-y-2.5 text-xs'>
              <div className='space-y-1'>
                <h2 className='font-semibold text-foreground'>What is a Synoptic STID?</h2>
                <p className='leading-relaxed text-muted-foreground'>
                  A <strong className='font-medium text-foreground'>STID</strong> (Station Identifier) is the unique short code Synoptic Data assigns
                  to every weather station across federal, state, academic, and partner mesonets. Airport stations typically use 4-letter ICAO codes
                  (like <code className='rounded bg-muted px-1 py-0.5 font-mono text-[11px] text-foreground'>KSLC</code>), while regional,
                  fire-weather, and citizen networks use compact alphanumeric identifiers.
                </p>
              </div>

              <div className='space-y-1.5'>
                <p className='text-[11px] font-medium text-muted-foreground'>Try an example</p>
                <div className='grid grid-cols-1 gap-1.5 sm:grid-cols-2'>
                  {EXAMPLE_STIDS.map((ex) => (
                    <button
                      key={ex.id}
                      type='button'
                      onClick={() => openStation(ex.id)}
                      className='flex cursor-pointer items-center justify-between gap-2 rounded-md border border-border/70 bg-background/70 px-2.5 py-1.5 text-left transition-colors hover:border-border hover:bg-accent'
                    >
                      <div className='min-w-0'>
                        <span className='font-mono text-xs font-semibold text-foreground'>{ex.id}</span>
                        <p className='truncate text-[11px] text-muted-foreground'>{ex.label}</p>
                      </div>
                      <ArrowRight className='size-3.5 shrink-0 text-muted-foreground/70' />
                    </button>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Synoptic Credit & Data Viewer recommendation */}
        <footer className='rounded-xl border border-border bg-muted/40 p-4 text-xs'>
          <div className='flex flex-col justify-between gap-3 sm:flex-row sm:items-center'>
            <div className='space-y-1'>
              <p className='font-medium text-foreground'>
                Powered by{' '}
                <a
                  href='https://synopticdata.com/'
                  target='_blank'
                  rel='noopener noreferrer'
                  className='text-blue-600 hover:underline dark:text-blue-400'
                >
                  Synoptic Data
                </a>
              </p>
              <p className='leading-relaxed text-muted-foreground'>
                Mausam is a lightweight interface built on the{' '}
                <a
                  href='https://docs.synopticdata.com/services/weather-data-api'
                  target='_blank'
                  rel='noopener noreferrer'
                  className='underline underline-offset-2 hover:text-foreground'
                >
                  Synoptic Weather Data API
                </a>
                . For more in-depth analysis, multi-station overlays, full QC flags, and data exports, please use the official Synoptic Data Viewer.
              </p>
            </div>
            <Button asChild variant='outline' size='sm' className='shrink-0 gap-1.5 bg-background'>
              <a href='https://viewer.synopticdata.com/' target='_blank' rel='noopener noreferrer'>
                <span>Data Viewer</span>
                <ExternalLink className='size-3.5' />
              </a>
            </Button>
          </div>
        </footer>
      </div>
    </div>
  );
};
