import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, Loader2, Search, Trash2, X } from 'lucide-react';
import {
  deleteSiteImageByPath,
  listSiteImages,
  type SiteImageFile,
} from '../../services/adminService';
import { useAdminToast } from './Toast';
import ConfirmDialog from './ConfirmDialog';

interface ImageLibraryModalProps {
  open: boolean;
  onClose: () => void;
  onSelect: (url: string) => void;
}

export default function ImageLibraryModal({
  open,
  onClose,
  onSelect,
}: ImageLibraryModalProps) {
  const { showToast } = useAdminToast();
  const [images, setImages] = useState<SiteImageFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [copiedPath, setCopiedPath] = useState<string | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<SiteImageFile | null>(null);

  const load = async () => {
    setLoading(true);
    try {
      const list = await listSiteImages();
      setImages(list);
    } catch {
      showToast('error', 'تعذر تحميل مكتبة الصور');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (open) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return images;
    return images.filter(
      (img) => img.name.toLowerCase().includes(q) || img.path.toLowerCase().includes(q)
    );
  }, [images, search]);

  const handleCopy = async (img: SiteImageFile) => {
    try {
      await navigator.clipboard.writeText(img.url);
      setCopiedPath(img.path);
      showToast('success', 'تم نسخ رابط الصورة');
      setTimeout(() => setCopiedPath(null), 1500);
    } catch {
      showToast('error', 'تعذر نسخ الرابط');
    }
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteSiteImageByPath(deleteTarget.path);
      setImages((prev) => prev.filter((x) => x.path !== deleteTarget.path));
      showToast('success', 'تم حذف الصورة');
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'تعذر حذف الصورة');
    } finally {
      setDeleteTarget(null);
    }
  };

  if (!open) return null;

  return (
    <div
      dir="rtl"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/55 p-3 sm:p-6"
      onClick={onClose}
    >
      <div
        className="w-full max-w-3xl max-h-[86vh] flex flex-col rounded-2xl bg-white shadow-2xl overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b px-4 py-3">
          <h3 className="font-arabic text-base font-bold text-[#1B5870]">
            اختيار صورة من المكتبة ({filtered.length})
          </h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق"
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-3 border-b bg-slate-50">
          <div className="relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث باسم الملف أو المجلد..."
              className="w-full rounded-xl border border-slate-200 bg-white pr-9 pl-3 py-2 font-arabic text-sm"
            />
          </div>
        </div>

        <div className="flex-1 overflow-y-auto p-4">
          {loading ? (
            <div className="flex justify-center py-12 text-[#00AEEF]">
              <Loader2 className="h-7 w-7 animate-spin" />
            </div>
          ) : filtered.length === 0 ? (
            <p className="py-12 text-center font-arabic text-sm text-slate-400">
              لا توجد صور مرفوعة بعد.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
              {filtered.map((img) => (
                <div
                  key={img.path}
                  className="group rounded-xl border border-slate-200 bg-slate-50 overflow-hidden flex flex-col"
                >
                  <button
                    type="button"
                    onClick={() => {
                      onSelect(img.url);
                      onClose();
                    }}
                    className="aspect-square w-full bg-slate-100 overflow-hidden cursor-pointer"
                  >
                    <img
                      src={img.url}
                      alt={img.name}
                      loading="lazy"
                      className="h-full w-full object-cover group-hover:scale-105 transition"
                    />
                  </button>
                  <div className="p-2 flex items-center justify-between gap-1 bg-white">
                    <button
                      type="button"
                      onClick={() => {
                        onSelect(img.url);
                        onClose();
                      }}
                      className="font-arabic text-[11px] text-[#00AEEF] hover:underline truncate cursor-pointer"
                    >
                      اختيار
                    </button>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(img)}
                        title="نسخ الرابط"
                        className="p-1 rounded text-slate-500 hover:bg-slate-100 cursor-pointer"
                      >
                        {copiedPath === img.path ? (
                          <Check className="h-3.5 w-3.5 text-[#2DBE3C]" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(img)}
                        title="حذف"
                        className="p-1 rounded text-red-500 hover:bg-red-50 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        message={`هل تريد حذف الصورة "${deleteTarget?.name || ''}" من التخزين؟`}
        confirmLabel="حذف"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
