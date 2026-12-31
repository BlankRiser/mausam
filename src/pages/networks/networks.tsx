import { Suspense } from 'react';
import { Skeleton } from '@/components/ui/skeleton';
import { NetworksDirectory } from '@/pages/networks/features/network-table';

export const NetworksPage = () => {
  return (
    <Suspense fallback={<NetworksPageFallback />}>
      <NetworksDirectory />
    </Suspense>
  );
};

const NetworksPageFallback = () => (
  <div className='flex h-[calc(100dvh-var(--nav-height))] flex-col gap-3 bg-background p-4'>
    <div className='space-y-2'>
      <Skeleton className='h-6 w-44' />
      <div className='flex gap-4'>
        <Skeleton className='h-10 w-32' />
        <Skeleton className='h-10 w-32' />
        <Skeleton className='h-10 w-32' />
        <Skeleton className='h-10 w-32' />
      </div>
    </div>
    <Skeleton className='h-9 w-full max-w-md' />
    <Skeleton className='min-h-0 w-full flex-1 rounded-lg' />
  </div>
);
