import { useEffect, useState } from 'react';

export type Breakpoint = 'phone' | 'tablet' | 'laptop' | 'desktop' | 'ultrawide';

export interface ViewportInfo {
  width: number;
  height: number;
  dpr: number;
  aspectRatio: number;
  breakpoint: Breakpoint;
  isLandscape: boolean;
}

export function computeBreakpoint(width: number, height: number): Breakpoint {
  const aspect = height > 0 ? width / height : 1;
  if (width < 640) return 'phone';
  if (width < 1024) return 'tablet';
  if (width >= 2200 || (width >= 1024 && aspect >= 2)) return 'ultrawide';
  if (width < 1600) return 'laptop';
  return 'desktop';
}

export function useViewport(): ViewportInfo {
  const read = (): ViewportInfo => {
    const width = window.innerWidth;
    const height = window.innerHeight;
    const dpr = window.devicePixelRatio || 1;
    const aspectRatio = height > 0 ? Number((width / height).toFixed(2)) : 1;
    return {
      width,
      height,
      dpr,
      aspectRatio,
      breakpoint: computeBreakpoint(width, height),
      isLandscape: width > height,
    };
  };

  const [info, setInfo] = useState<ViewportInfo>(read);

  useEffect(() => {
    const onResize = () => setInfo(read());
    window.addEventListener('resize', onResize);
    window.addEventListener('orientationchange', onResize);
    return () => {
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
    };
  }, []);

  return info;
}
