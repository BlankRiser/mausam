import type { SVGProps } from 'react';

export const MausamLogo = (props: SVGProps<SVGSVGElement>) => {
  return (
    <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' fill='none' aria-hidden='true' {...props}>
      {/* Sun / active station beacon */}
      <circle cx='17.8' cy='6.8' r='2.3' fill='currentColor' />
      {/* Upper wind streamline curling north */}
      <path d='M4.2 11.8h7.1a2.1 2.1 0 1 0-1.82-3.15' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' />
      {/* Lower wind streamline curling south */}
      <path d='M4.2 15.6h11.6a2.1 2.1 0 1 1-1.82 3.15' stroke='currentColor' strokeWidth='2' strokeLinecap='round' strokeLinejoin='round' />
    </svg>
  );
};
