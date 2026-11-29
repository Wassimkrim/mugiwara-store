import { useCallback, useEffect, useMemo, useState } from 'react';
import { resolveCustomDesignShareUrl } from '../../services/storeService';
import type { CartItem, PuzzleCell } from '../../types/store';

const DRAFT_KEY = 'mugiwara_puzzle_draft_v1';

export function usePuzzleDraft(params: {
  editCartId: string | null;
  cartItems: CartItem[];
}) {
  const { editCartId, cartItems } = params;

  const [cells, setCells] = useState<PuzzleCell[]>(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed?.cells)) return parsed.cells;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  const [customUrls, setCustomUrls] = useState<Record<string, string>>({});
  const [loadedEditId, setLoadedEditId] = useState<string | null>(null);

  useEffect(() => {
    if (!editCartId) {
      setLoadedEditId(null);
      return;
    }
    if (loadedEditId === editCartId) return;
    const target = cartItems.find((i) => i.kind === 'puzzle' && i.puzzle_id === editCartId);
    if (target) {
      setLoadedEditId(editCartId);
      if (Array.isArray(target.puzzle_cells)) setCells(target.puzzle_cells);
    }
  }, [editCartId, cartItems, loadedEditId]);

  useEffect(() => {
    if (editCartId) return;
    try {
      const sanitized = cells.map((c) =>
        'product_id' in c
          ? { slot: c.slot, product_id: c.product_id }
          : { slot: c.slot, custom_path: c.custom_path }
      );
      localStorage.setItem(DRAFT_KEY, JSON.stringify({ cells: sanitized }));
    } catch {
      // ignore quota errors
    }
  }, [cells, editCartId]);

  const customPathsKey = useMemo(() => {
    return cells
      .filter((c): c is { slot: number; custom_path: string } => 'custom_path' in c)
      .map((c) => c.custom_path)
      .sort()
      .join('|');
  }, [cells]);

  useEffect(() => {
    if (!customPathsKey) return;
    let active = true;
    const paths = customPathsKey.split('|').filter((p) => !customUrls[p]);
    if (paths.length === 0) return;
    Promise.all(
      paths.map(async (p) => [p, await resolveCustomDesignShareUrl(p)] as const)
    ).then((pairs) => {
      if (!active) return;
      setCustomUrls((prev) => {
        const next = { ...prev };
        for (const [p, url] of pairs) next[p] = url;
        return next;
      });
    });
    return () => {
      active = false;
    };
  }, [customPathsKey, customUrls]);

  const clearDraftStorage = useCallback(() => {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      // ignore
    }
  }, []);

  return {
    cells,
    setCells,
    customUrls,
    setCustomUrls,
    clearDraftStorage,
  };
}
