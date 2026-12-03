import React, { useRef, useState } from 'react';
import type { PuzzleCell } from '../../types/store';
import type { HoneycombLayout } from './puzzleLayout';

export interface HexDragState {
  fromSlot: number;
  clientX: number;
  clientY: number;
  active: boolean;
  hoverSlot: number | null;
  imgSrc: string;
}

export function useHoneycombGestures(params: {
  layout: HoneycombLayout;
  svgRef: React.RefObject<SVGSVGElement | null>;
  movingFromSlot: number | null;
  onMoveOrSwap: (fromSlot: number, toSlot: number) => void;
}) {
  const { layout, svgRef, movingFromSlot, onMoveOrSwap } = params;
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [dragState, setDragState] = useState<HexDragState | null>(null);

  const panDragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origPanX: number;
    origPanY: number;
  } | null>(null);

  const pinchRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartDistRef = useRef<number | null>(null);
  const pinchStartZoomRef = useRef<number>(1);

  const resolveSlotFromClient = (clientX: number, clientY: number): number | null => {
    const svg = svgRef.current;
    if (!svg) return null;
    const rect = svg.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) return null;
    const svgX = ((clientX - rect.left) / rect.width) * layout.width;
    const svgY = ((clientY - rect.top) / rect.height) * layout.height;

    let bestSlot: number | null = null;
    let bestDist = layout.radius * 1.05;
    for (const s of layout.slots) {
      const d = Math.hypot(svgX - s.cx, svgY - s.cy);
      if (d < bestDist) {
        bestDist = d;
        bestSlot = s.slot;
      }
    }
    return bestSlot;
  };

  const handleHexPointerDown = (
    e: React.PointerEvent<SVGGElement>,
    slotNum: number,
    cell: PuzzleCell | undefined,
    imgSrc: string
  ) => {
    if (pinchRef.current.size >= 1) return;
    if (movingFromSlot !== null || !cell) return;
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    setDragState({
      fromSlot: slotNum,
      clientX: e.clientX,
      clientY: e.clientY,
      active: false,
      hoverSlot: slotNum,
      imgSrc,
    });
  };

  const handleContainerPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pinchRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pinchRef.current.size === 2) {
      const pts = Array.from(pinchRef.current.values());
      pinchStartDistRef.current = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      pinchStartZoomRef.current = zoom;
      setDragState(null);
      panDragRef.current = null;
      return;
    }
    if (zoom > 1 && !dragState) {
      panDragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origPanX: pan.x,
        origPanY: pan.y,
      };
    }
  };

  const handleContainerPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pinchRef.current.has(e.pointerId)) {
      pinchRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }
    if (pinchRef.current.size === 2 && pinchStartDistRef.current) {
      const pts = Array.from(pinchRef.current.values());
      const dist = Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
      const nextZoom = Math.min(2.6, Math.max(1, pinchStartZoomRef.current * (dist / pinchStartDistRef.current)));
      setZoom(Number(nextZoom.toFixed(2)));
      if (nextZoom <= 1.02) setPan({ x: 0, y: 0 });
      return;
    }

    if (dragState) {
      const moved = Math.hypot(e.clientX - dragState.clientX, e.clientY - dragState.clientY);
      const isNowActive = dragState.active || moved > 8;
      const hoverSlot = isNowActive ? resolveSlotFromClient(e.clientX, e.clientY) : dragState.hoverSlot;
      setDragState((prev) =>
        prev
          ? {
              ...prev,
              clientX: e.clientX,
              clientY: e.clientY,
              active: isNowActive,
              hoverSlot,
            }
          : null
      );
      return;
    }

    if (panDragRef.current && panDragRef.current.pointerId === e.pointerId) {
      const dx = e.clientX - panDragRef.current.startX;
      const dy = e.clientY - panDragRef.current.startY;
      setPan({
        x: Math.max(-220, Math.min(220, panDragRef.current.origPanX + dx)),
        y: Math.max(-140, Math.min(140, panDragRef.current.origPanY + dy)),
      });
    }
  };

  const handleContainerPointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    pinchRef.current.delete(e.pointerId);
    if (pinchRef.current.size < 2) {
      pinchStartDistRef.current = null;
    }
    if (panDragRef.current?.pointerId === e.pointerId) {
      panDragRef.current = null;
    }

    if (dragState) {
      if (dragState.active) {
        const dropSlot = resolveSlotFromClient(e.clientX, e.clientY);
        if (dropSlot !== null && dropSlot !== dragState.fromSlot) {
          onMoveOrSwap(dragState.fromSlot, dropSlot);
        }
      }
      setDragState(null);
    }
  };

  return {
    zoom,
    setZoom,
    pan,
    setPan,
    dragState,
    isPanning: Boolean(panDragRef.current),
    handleHexPointerDown,
    handleContainerPointerDown,
    handleContainerPointerMove,
    handleContainerPointerUp,
  };
}
