import { useMemo } from 'react';
import type { Product, PuzzleCell, PuzzleConfig } from '../../types/store';
import {
  generateHoneycombLayout,
  getPuzzleProductSquareImage,
} from './puzzleLayout';

interface PuzzleMiniPreviewProps {
  cells: PuzzleCell[];
  config: PuzzleConfig;
  products: Product[];
  customUrls?: Record<string, string>;
  compact?: boolean;
  className?: string;
}

export default function PuzzleMiniPreview({
  cells,
  config,
  products,
  customUrls = {},
  compact = false,
  className = '',
}: PuzzleMiniPreviewProps) {
  const layout = useMemo(
    () =>
      generateHoneycombLayout(
        config.slots,
        config.rows,
        compact ? 22 : 34,
        compact ? 1.5 : 2.5
      ),
    [config.slots, config.rows, compact]
  );

  const cellMap = useMemo(() => {
    const map = new Map<number, PuzzleCell>();
    for (const c of cells) map.set(c.slot, c);
    return map;
  }, [cells]);

  const productImgMap = useMemo(() => {
    const map = new Map<string, string>();
    for (const p of products) {
      const img = getPuzzleProductSquareImage(p);
      if (img) map.set(p.id, img);
    }
    return map;
  }, [products]);

  const clipPrefix = useMemo(
    () => `mini-hex-${Math.random().toString(36).slice(2, 8)}`,
    []
  );

  return (
    <svg
      viewBox={`0 0 ${layout.width} ${layout.height}`}
      className={`w-full h-auto block ${className}`}
      role="img"
      aria-label="معاينة تركيبة الإطارات السداسية"
    >
      <defs>
        {layout.slots.map((slot) => (
          <clipPath key={slot.slot} id={`${clipPrefix}-${slot.slot}`}>
            <polygon points={slot.points} />
          </clipPath>
        ))}
      </defs>

      {layout.slots.map((slot) => {
        const cell = cellMap.get(slot.slot);
        let imgSrc = '';
        let isCustom = false;
        if (cell) {
          if ('product_id' in cell) {
            imgSrc = productImgMap.get(cell.product_id) || '';
          } else if ('custom_path' in cell) {
            isCustom = true;
            imgSrc = customUrls[cell.custom_path] || '';
          }
        }

        return (
          <g key={slot.slot}>
            <polygon
              points={slot.points}
              fill={cell ? (isCustom ? '#00AEEF' : '#D9F1FC') : '#F1F8FC'}
              stroke={cell ? '#00AEEF' : '#B5E4FA'}
              strokeWidth={compact ? 1 : 1.5}
            />
            {cell && imgSrc && (
              <image
                href={imgSrc}
                x={slot.cx - layout.hexWidth / 2}
                y={slot.cy - layout.radius}
                width={layout.hexWidth}
                height={layout.hexHeight}
                preserveAspectRatio="xMidYMid slice"
                clipPath={`url(#${clipPrefix}-${slot.slot})`}
              />
            )}
            {cell && !imgSrc && (
              <text
                x={slot.cx}
                y={slot.cy + (compact ? 2.5 : 3.5)}
                textAnchor="middle"
                fontSize={compact ? 7 : 9}
                fontWeight="800"
                fill={isCustom ? '#FFFFFF' : '#1B5870'}
              >
                {isCustom ? 'C' : slot.slot + 1}
              </text>
            )}
          </g>
        );
      })}
    </svg>
  );
}

function loadCanvasImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    if (!src) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export async function exportPuzzleCompositionPng(params: {
  filename: string;
  title: string;
  cells: PuzzleCell[];
  config: PuzzleConfig;
  products: Product[];
  customUrls?: Record<string, string>;
}): Promise<void> {
  const { filename, title, cells, config, products, customUrls = {} } = params;
  const layout = generateHoneycombLayout(config.slots, config.rows, 68, 5);
  const paddingTop = 84;
  const paddingSide = 32;
  const paddingBottom = 36;

  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil(layout.width + paddingSide * 2);
  canvas.height = Math.ceil(layout.height + paddingTop + paddingBottom);
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذر إنشاء الصورة');

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, canvas.width, canvas.height);

  ctx.fillStyle = '#00AEEF';
  ctx.font = '800 28px Barlow, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, canvas.width / 2, 48);

  const cellMap = new Map<number, PuzzleCell>();
  for (const c of cells) cellMap.set(c.slot, c);

  const productImgMap = new Map<string, string>();
  for (const p of products) {
    const img = getPuzzleProductSquareImage(p);
    if (img) productImgMap.set(p.id, img);
  }

  const imageCache = new Map<string, HTMLImageElement | null>();
  await Promise.all(
    cells.map(async (c) => {
      const src =
        'product_id' in c
          ? productImgMap.get(c.product_id) || ''
          : customUrls[c.custom_path] || '';
      if (src && !imageCache.has(src)) {
        imageCache.set(src, await loadCanvasImage(src));
      }
    })
  );

  for (const slot of layout.slots) {
    const cell = cellMap.get(slot.slot);
    const verts = slot.vertices.map((v) => ({
      x: v.x + paddingSide,
      y: v.y + paddingTop,
    }));

    ctx.save();
    ctx.beginPath();
    verts.forEach((v, i) => {
      if (i === 0) ctx.moveTo(v.x, v.y);
      else ctx.lineTo(v.x, v.y);
    });
    ctx.closePath();

    ctx.fillStyle = cell ? '#D9F1FC' : '#F4FAFD';
    ctx.fill();

    if (cell) {
      const src =
        'product_id' in cell
          ? productImgMap.get(cell.product_id) || ''
          : customUrls[cell.custom_path] || '';
      const img = src ? imageCache.get(src) : null;
      if (img) {
        ctx.save();
        ctx.clip();
        const boxW = layout.hexWidth;
        const boxH = layout.hexHeight;
        const scale = Math.max(boxW / img.width, boxH / img.height);
        const drawW = img.width * scale;
        const drawH = img.height * scale;
        const dx = slot.cx + paddingSide - drawW / 2;
        const dy = slot.cy + paddingTop - drawH / 2;
        ctx.drawImage(img, dx, dy, drawW, drawH);
        ctx.restore();
      }
    }

    ctx.strokeStyle = cell ? '#00AEEF' : '#B5E4FA';
    ctx.lineWidth = cell ? 3 : 2;
    ctx.stroke();
    ctx.restore();
  }

  const dataUrl = canvas.toDataURL('image/png');
  const a = document.createElement('a');
  a.href = dataUrl;
  a.download = filename;
  a.click();
}
