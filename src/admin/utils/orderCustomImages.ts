import { normalizeCustomDesignPath } from '../../services/adminService';
import type { Order } from '../../types/store';

export function getOrderPuzzleCustomPaths(order: Order): string[] {
  const paths: string[] = [];
  for (const it of order.items || []) {
    if (it.kind === 'puzzle' && Array.isArray(it.cells)) {
      for (const c of it.cells) {
        if ('custom_path' in c && c.custom_path) {
          paths.push(c.custom_path);
        }
      }
    }
  }
  return paths;
}

export function getOrderAllImageEntries(order: Order): string[] {
  const seen = new Set<string>();
  const list: string[] = [];

  for (const raw of order.custom_design_urls || []) {
    const clean = (raw || '').trim();
    if (!clean) continue;
    const key = normalizeCustomDesignPath(clean) || clean;
    if (!seen.has(key)) {
      seen.add(key);
      list.push(clean);
    }
  }

  for (const p of getOrderPuzzleCustomPaths(order)) {
    const clean = (p || '').trim();
    if (!clean) continue;
    const key = normalizeCustomDesignPath(clean) || clean;
    if (!seen.has(key)) {
      seen.add(key);
      list.push(clean);
    }
  }

  return list;
}

export function getOrderCustomImageCount(order: Order): number {
  const customCount = Array.isArray(order.custom_design_urls)
    ? order.custom_design_urls.filter((u) => Boolean((u || '').trim())).length
    : 0;
  const puzzleCount = new Set(getOrderPuzzleCustomPaths(order)).size;
  return customCount + puzzleCount;
}

export function isCustomOrHasImagesOrder(order: Order): boolean {
  return Boolean(order.is_custom) || getOrderCustomImageCount(order) > 0;
}

export function hasNoDeliveryDetails(order: Order): boolean {
  return (
    order.commune === 'غير محدد' ||
    order.address === 'طلب مخصص — بدون بيانات توصيل'
  );
}

export async function downloadSignedImageAsFile(
  signedUrl: string,
  filename: string
): Promise<void> {
  const res = await fetch(signedUrl);
  if (!res.ok) {
    throw new Error(`HTTP ${res.status}`);
  }
  const blob = await res.blob();
  const objUrl = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = objUrl;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(objUrl), 2500);
}
