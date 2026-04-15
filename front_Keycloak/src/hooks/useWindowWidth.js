import { useState, useEffect } from 'react';

export default function useWindowWidth() {
  const [width, setWidth] = useState(() => window.innerWidth);

  useEffect(() => {
    let rafId;
    const handle = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => setWidth(window.innerWidth));
    };
    window.addEventListener('resize', handle);
    return () => {
      window.removeEventListener('resize', handle);
      cancelAnimationFrame(rafId);
    };
  }, []);

  return width;
}
