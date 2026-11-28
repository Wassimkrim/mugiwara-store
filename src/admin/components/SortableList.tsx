import React, { useState } from 'react';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';

interface SortableListProps<T extends { id: string }> {
  items: T[];
  onReorder: (nextItems: T[]) => void;
  renderItem: (item: T, index: number) => React.ReactNode;
  className?: string;
}

export default function SortableList<T extends { id: string }>({
  items,
  onReorder,
  renderItem,
  className = 'space-y-2',
}: SortableListProps<T>) {
  const [draggedId, setDraggedId] = useState<string | null>(null);

  const moveItem = (fromIdx: number, toIdx: number) => {
    if (toIdx < 0 || toIdx >= items.length || fromIdx === toIdx) return;
    const copy = [...items];
    const [moved] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, moved);
    onReorder(copy);
  };

  return (
    <div className={className}>
      {items.map((item, idx) => (
        <div
          key={item.id}
          draggable
          onDragStart={() => setDraggedId(item.id)}
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => {
            if (!draggedId || draggedId === item.id) return;
            const fromIdx = items.findIndex((x) => x.id === draggedId);
            setDraggedId(null);
            if (fromIdx !== -1) moveItem(fromIdx, idx);
          }}
          className={`flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-2.5 transition ${
            draggedId === item.id ? 'opacity-60 border-[#00AEEF]' : ''
          }`}
        >
          <span
            className="hidden sm:flex items-center justify-center text-slate-400 cursor-grab active:cursor-grabbing shrink-0"
            title="اسحب لإعادة الترتيب"
          >
            <GripVertical className="h-4 w-4" />
          </span>

          <div className="min-w-0 flex-1">{renderItem(item, idx)}</div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              disabled={idx === 0}
              onClick={() => moveItem(idx, idx - 1)}
              aria-label="رفع للأعلى"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={idx === items.length - 1}
              onClick={() => moveItem(idx, idx + 1)}
              aria-label="إنزال للأسفل"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100 disabled:opacity-30 cursor-pointer"
            >
              <ArrowDown className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ))}
    </div>
  );
}
