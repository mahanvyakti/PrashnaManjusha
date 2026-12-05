import React, { useEffect, useRef, useState } from 'react';

export interface ProjectorStageScalerProps {
  children: React.ReactNode;
  className?: string;
  id?: string;
}

/**
 * Dynamically scales a virtual 16:9 stage (height = 100vh, width = 177.78vh)
 * to fit 100% inside its container at ANY browser zoom or viewport size with zero clipping or scrollbars.
 */
export const ProjectorStageScaler: React.FC<ProjectorStageScalerProps> = ({
  children,
  className,
  id,
}) => {
  const outerRef = useRef<HTMLDivElement | null>(null);
  const [dims, setDims] = useState<{ vw: number; vh: number; scale: number }>({
    vw: 1280,
    vh: 720,
    scale: 1,
  });

  useEffect(() => {
    const el = outerRef.current;
    if (!el || typeof window === 'undefined') return;

    const recompute = () => {
      const rect = el.getBoundingClientRect();
      const vh = Math.round(Math.max(window.innerHeight, 540));
      const vw = Math.round(vh * (16 / 9));
      const rawScale =
        rect.width > 0 && rect.height > 0
          ? Math.min(rect.width / vw, rect.height / vh)
          : 1;
      const scale = Math.round(rawScale * 10000) / 10000;
      setDims((prev) =>
        prev.vw === vw && prev.vh === vh && Math.abs(prev.scale - scale) < 0.001
          ? prev
          : { vw, vh, scale }
      );
    };

    recompute();
    const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(recompute) : null;
    ro?.observe(el);
    window.addEventListener('resize', recompute);
    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', recompute);
    };
  }, []);

  return (
    <div
      ref={outerRef}
      id={id}
      className={className}
      style={{
        position: 'relative',
        overflow: 'hidden',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <div
        style={{
          width: `${dims.vw}px`,
          height: `${dims.vh}px`,
          flexShrink: 0,
          transform: `scale(${dims.scale})`,
          transformOrigin: 'center center',
        }}
      >
        {children}
      </div>
    </div>
  );
};
