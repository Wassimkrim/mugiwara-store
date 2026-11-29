import type { Product, PuzzleCell, PuzzleConfig } from '../../types/store';

export interface HexSlotGeometry {
  slot: number;
  row: number;
  col: number;
  cx: number;
  cy: number;
  points: string;
  vertices: Array<{ x: number; y: number }>;
}

export interface HoneycombLayout {
  slots: HexSlotGeometry[];
  spiralOrder: number[];
  width: number;
  height: number;
  radius: number;
  hexWidth: number;
  hexHeight: number;
}

export interface PuzzlePricingResult {
  totalCount: number;
  customCount: number;
  baseTotal: number;
  discountPercent: number;
  discountAmount: number;
  finalTotal: number;
  nextTier: { min: number; remaining: number; percent: number } | null;
}

const SQRT3 = Math.sqrt(3);
export const MAX_PUZZLE_CUSTOM_BYTES = 5 * 1024 * 1024; // 5 MB
const ALLOWED_PUZZLE_MIMES = new Set([
  'image/jpeg',
  'image/png',
  'image/webp',
  'image/gif',
  'image/avif',
]);

export function validatePuzzleImageFile(file: File): string | null {
  if (!ALLOWED_PUZZLE_MIMES.has(file.type)) {
    return 'يرجى اختيار صورة صالحة فقط (PNG, JPG, WebP, GIF, AVIF)';
  }
  if (file.size > MAX_PUZZLE_CUSTOM_BYTES) {
    return 'حجم الصورة يتجاوز الحد الأقصى المسموح به (5 ميغابايت)';
  }
  return null;
}

export function getPuzzleProductSquareImage(product?: Product | null): string {
  if (!product) return '';
  return product.images?.[1] || product.images?.[0] || '';
}

export function generateHoneycombLayout(
  totalSlots: number,
  rowsPattern: number[],
  radius = 40,
  gap = 3
): HoneycombLayout {
  const safeRows = rowsPattern.length > 0 ? rowsPattern : [11, 10, 11, 10, 11];
  const hexWidth = SQRT3 * radius;
  const hexHeight = 2 * radius;
  const colStep = hexWidth + gap;
  const rowStep = 1.5 * radius + gap * 0.866;
  const maxCols = Math.max(...safeRows);
  const padX = hexWidth / 2 + 8;
  const padY = radius + 8;

  const slots: HexSlotGeometry[] = [];
  let slotIndex = 0;

  for (let rowIdx = 0; rowIdx < safeRows.length; rowIdx++) {
    const colsInRow = safeRows[rowIdx];
    const rowOffsetX = ((maxCols - colsInRow) * colStep) / 2;
    const cy = padY + rowIdx * rowStep;

    for (let colIdx = 0; colIdx < colsInRow; colIdx++) {
      if (slotIndex >= totalSlots) break;
      const cx = padX + rowOffsetX + colIdx * colStep;
      const vertices: Array<{ x: number; y: number }> = [];
      for (let i = 0; i < 6; i++) {
        const angleRad = ((60 * i - 30) * Math.PI) / 180;
        vertices.push({
          x: Number((cx + radius * Math.cos(angleRad)).toFixed(2)),
          y: Number((cy + radius * Math.sin(angleRad)).toFixed(2)),
        });
      }
      const points = vertices.map((v) => `${v.x},${v.y}`).join(' ');
      slots.push({
        slot: slotIndex,
        row: rowIdx,
        col: colIdx,
        cx: Number(cx.toFixed(2)),
        cy: Number(cy.toFixed(2)),
        points,
        vertices,
      });
      slotIndex += 1;
    }
  }

  const width = Number((padX * 2 + (maxCols - 1) * colStep).toFixed(2));
  const height = Number((padY * 2 + (safeRows.length - 1) * rowStep).toFixed(2));
  const centerX = width / 2;
  const centerY = height / 2;

  const spiralOrder = [...slots]
    .sort((a, b) => {
      const da = Math.hypot(a.cx - centerX, a.cy - centerY);
      const db = Math.hypot(b.cx - centerX, b.cy - centerY);
      if (Math.abs(da - db) > 1.5) return da - db;
      const angA = (Math.atan2(a.cy - centerY, a.cx - centerX) + Math.PI * 2) % (Math.PI * 2);
      const angB = (Math.atan2(b.cy - centerY, b.cx - centerX) + Math.PI * 2) % (Math.PI * 2);
      return angA - angB;
    })
    .map((s) => s.slot);

  return {
    slots,
    spiralOrder,
    width,
    height,
    radius,
    hexWidth,
    hexHeight,
  };
}

export function findNextFreeSpiralSlot(
  layout: HoneycombLayout,
  occupiedSlots: Set<number>
): number | null {
  for (const slot of layout.spiralOrder) {
    if (!occupiedSlots.has(slot)) return slot;
  }
  return null;
}

export function calculatePuzzlePricing(
  cells: PuzzleCell[],
  config: PuzzleConfig
): PuzzlePricingResult {
  const totalCount = cells.length;
  const customCount = cells.filter((c) => 'custom_path' in c && Boolean(c.custom_path)).length;
  const unitPrice = Math.max(0, Number(config.price) || 0);
  const customExtra = Math.max(0, Number(config.custom_extra) || 0);
  const baseTotal = totalCount * unitPrice + customCount * customExtra;

  const sortedTiers = [...(config.tiers || [])]
    .filter((t) => t.min > 0 && t.percent > 0)
    .sort((a, b) => a.min - b.min);

  let discountPercent = 0;
  for (const tier of sortedTiers) {
    if (totalCount >= tier.min) {
      discountPercent = tier.percent;
    }
  }

  const discountAmount = Math.round((baseTotal * discountPercent) / 100);
  const finalTotal = Math.max(0, baseTotal - discountAmount);

  const nextTierMatch = sortedTiers.find((t) => t.min > totalCount) || null;
  const nextTier = nextTierMatch
    ? {
        min: nextTierMatch.min,
        remaining: nextTierMatch.min - totalCount,
        percent: nextTierMatch.percent,
      }
    : null;

  return {
    totalCount,
    customCount,
    baseTotal,
    discountPercent,
    discountAmount,
    finalTotal,
    nextTier,
  };
}

export async function exportCroppedHexWebp(params: {
  imgEl: HTMLImageElement;
  previewBox: number;
  exportSize: number;
  offset: { x: number; y: number };
  rotation: number;
  effectiveScale: number;
}): Promise<File> {
  const { imgEl, previewBox, exportSize, offset, rotation, effectiveScale } = params;
  const canvas = document.createElement('canvas');
  canvas.width = exportSize;
  canvas.height = exportSize;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('تعذر تجهيز الصورة');

  const ratio = exportSize / previewBox;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, exportSize, exportSize);

  ctx.save();
  ctx.translate(
    exportSize / 2 + offset.x * ratio,
    exportSize / 2 + offset.y * ratio
  );
  ctx.rotate((rotation * Math.PI) / 180);
  const drawScale = effectiveScale * ratio;
  ctx.scale(drawScale, drawScale);
  ctx.drawImage(imgEl, -imgEl.width / 2, -imgEl.height / 2);
  ctx.restore();

  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob(resolve, 'image/webp', 0.85)
  );
  if (!blob) throw new Error('تعذر ضغط الصورة');
  return new File([blob], 'puzzle-crop.webp', { type: 'image/webp' });
}

