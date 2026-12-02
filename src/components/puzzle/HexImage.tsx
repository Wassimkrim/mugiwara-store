import { useEffect, useId, useRef, useState } from 'react';

export const HEX_POINTS = '50,0 100,28.87 100,86.6 50,115.47 0,86.6 0,28.87';

const BASE_SHADOW_MULTI =
  'drop-shadow(0 1px 1px rgba(0, 60, 100, 0.35)) drop-shadow(0 4px 6px rgba(0, 90, 140, 0.30)) drop-shadow(0 10px 16px rgba(0, 110, 160, 0.22))';

const HOVER_SHADOW_MULTI =
  'drop-shadow(0 2px 3px rgba(0, 60, 100, 0.42)) drop-shadow(0 8px 12px rgba(0, 90, 140, 0.36)) drop-shadow(0 16px 24px rgba(0, 110, 160, 0.28))';

const BASE_SHADOW_LIGHT = 'drop-shadow(0 3px 5px rgba(0, 90, 140, 0.30))';
const HOVER_SHADOW_LIGHT = 'drop-shadow(0 6px 10px rgba(0, 90, 140, 0.38))';

const SELECTED_GLOW_SHADOW =
  'drop-shadow(0 0 4px rgba(0, 174, 239, 0.9)) drop-shadow(0 0 12px rgba(0, 174, 239, 0.6))';

function isLowCoreDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  const cores = navigator.hardwareConcurrency;
  return typeof cores === 'number' && cores > 0 && cores <= 4;
}

export interface HexImageProps {
  src?: string | null;
  alt?: string;
  selected?: boolean;
  disabled?: boolean;
  size?: number | string;
  className?: string;
  hoverScale?: boolean;
  loading?: 'eager' | 'lazy';
  fetchPriority?: 'high' | 'low' | 'auto';
  onLoad?: () => void;
  onError?: () => void;
}

export default function HexImage({
  src,
  alt = '',
  selected = false,
  disabled = false,
  size,
  className = '',
  hoverScale = true,
  onLoad,
  onError,
}: HexImageProps) {
  const rawId = useId();
  const clipId = `hex-img-${rawId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const cleanSrc = typeof src === 'string' ? src.trim() : '';
  const [imgFailed, setImgFailed] = useState(false);
  const [inView, setInView] = useState(true);
  const wrapperRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setImgFailed(false);
  }, [cleanSrc]);

  useEffect(() => {
    const el = wrapperRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin: '160px 0px' }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  const showPlaceholder = !cleanSrc || imgFailed;
  const lowCore = isLowCoreDevice();

  const activeFilter = !inView
    ? undefined
    : selected
      ? SELECTED_GLOW_SHADOW
      : lowCore
        ? BASE_SHADOW_LIGHT
        : BASE_SHADOW_MULTI;

  const hoverFilter = !inView
    ? undefined
    : lowCore
      ? HOVER_SHADOW_LIGHT
      : HOVER_SHADOW_MULTI;

  const sizeStyle: React.CSSProperties = {
    aspectRatio: '100 / 115.47',
    overflow: 'visible',
    ...(size !== undefined
      ? { width: typeof size === 'number' ? `${size}px` : size }
      : {}),
  };

  const interactive = hoverScale && !disabled;

  return (
    <div
      ref={wrapperRef}
      className={`relative inline-block select-none overflow-visible ${
        interactive ? 'hex-shadow-interactive' : ''
      } ${disabled ? 'opacity-60' : ''} ${className}`}
      style={sizeStyle}
    >
      {/* Stronger hover/press shadow duplicate layer (transitions opacity only, never filter) */}
      {interactive && !selected && inView && (
        <svg
          viewBox="0 0 100 115.47"
          aria-hidden="true"
          className="hex-shadow-hover-layer pointer-events-none absolute inset-0 block h-full w-full overflow-visible"
          style={{ filter: hoverFilter, overflow: 'visible' }}
        >
          <polygon
            points={HEX_POINTS}
            fill={showPlaceholder ? '#DDF1FB' : '#FFFFFF'}
          />
        </svg>
      )}

      <svg
        viewBox="0 0 100 115.47"
        className="relative z-10 block h-full w-full overflow-visible"
        style={{ filter: activeFilter, overflow: 'visible' }}
        role={alt ? 'img' : undefined}
        aria-label={alt || undefined}
        aria-hidden={!alt || undefined}
      >
        <defs>
          <clipPath id={clipId}>
            <polygon points={HEX_POINTS} />
          </clipPath>
        </defs>

        {/* (a) Solid base hexagon: WHITE for images, #DDF1FB pale blue when missing/failed (NO stroke) */}
        <polygon
          points={HEX_POINTS}
          fill={showPlaceholder ? '#DDF1FB' : '#FFFFFF'}
        />

        {/* (b) Clipped full-bleed product image or pale placeholder — nothing else on top */}
        {!showPlaceholder ? (
          <image
            href={cleanSrc}
            x={0}
            y={0}
            width={100}
            height={115.47}
            preserveAspectRatio="xMidYMid slice"
            clipPath={`url(#${clipId})`}
            onLoad={() => {
              setImgFailed(false);
              onLoad?.();
            }}
            onError={() => {
              setImgFailed(true);
              onError?.();
            }}
          />
        ) : (
          <g pointerEvents="none">
            <rect
              x={38}
              y={39}
              width={24}
              height={19}
              rx={3}
              fill="none"
              stroke="#1B5870"
              strokeOpacity={0.68}
              strokeWidth={2}
            />
            <circle cx={45} cy={45.5} r={2} fill="#1B5870" fillOpacity={0.68} />
            <polyline
              points="40,55 47,48 52,53 56,49 60,55"
              fill="none"
              stroke="#1B5870"
              strokeOpacity={0.68}
              strokeWidth={1.8}
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            <text
              x={50}
              y={74}
              textAnchor="middle"
              fill="#1B5870"
              fillOpacity={0.85}
              fontSize="11"
              fontWeight="700"
              className="font-arabic"
            >
              بدون صورة
            </text>
          </g>
        )}
      </svg>
    </div>
  );
}
