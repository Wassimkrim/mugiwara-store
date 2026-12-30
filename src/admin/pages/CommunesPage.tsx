import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Loader2, MapPin, Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import { useAdminToast } from '../components/Toast';
import { useAdminConfirm } from '../components/AdminConfirmDialog';
import ConfirmDialog from '../components/ConfirmDialog';
import {
  createCommune,
  deleteCommune,
  fetchAdminCommunes,
  updateCommune,
  type CommuneItem,
} from '../../services/communes';
import type { DeliveryRate } from '../../types/store';

interface CommunesPageProps {
  deliveryRates: DeliveryRate[];
}

function normalizeSearchText(input: string): string {
  return input
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[\u064B-\u065F\u0670]/g, '')
    .replace(/[أإآ]/g, 'ا')
    .toLowerCase()
    .trim();
}

export default function CommunesPage({ deliveryRates }: CommunesPageProps) {
  const { showToast } = useAdminToast();
  const { confirmChange } = useAdminConfirm();
  const [selectedWilaya, setSelectedWilaya] = useState<string>('all');
  const [search, setSearch] = useState('');
  const [communes, setCommunes] = useState<CommuneItem[]>([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<CommuneItem | null>(null);
  const [formWilaya, setFormWilaya] = useState<number>(16);
  const [formNameAr, setFormNameAr] = useState('');
  const [formName, setFormName] = useState('');
  const [saving, setSaving] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<CommuneItem | null>(null);

  const wilayaMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const r of deliveryRates) {
      map.set(Number(r.wilaya_code), `${r.wilaya_code} - ${r.wilaya_name}`);
    }
    return map;
  }, [deliveryRates]);

  const loadCommunes = useCallback(async () => {
    setLoading(true);
    try {
      const code = selectedWilaya === 'all' ? undefined : Number(selectedWilaya);
      const list = await fetchAdminCommunes(code);
      setCommunes(list);
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر تحميل البلديات');
    } finally {
      setLoading(false);
    }
  }, [selectedWilaya, showToast]);

  useEffect(() => {
    loadCommunes();
  }, [loadCommunes]);

  const filtered = useMemo(() => {
    const q = normalizeSearchText(search);
    if (!q) return communes;
    return communes.filter(
      (c) =>
        normalizeSearchText(c.name_ar || '').includes(q) ||
        normalizeSearchText(c.name || '').includes(q)
    );
  }, [communes, search]);

  const openAddModal = () => {
    setEditing(null);
    setFormWilaya(
      selectedWilaya !== 'all'
        ? Number(selectedWilaya)
        : Number(deliveryRates[0]?.wilaya_code || 16)
    );
    setFormNameAr('');
    setFormName('');
    setFormOpen(true);
  };

  const openEditModal = (c: CommuneItem) => {
    setEditing(c);
    setFormWilaya(Number(c.wilaya_code || 16));
    setFormNameAr(c.name_ar || '');
    setFormName(c.name || '');
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() && !formNameAr.trim()) {
      showToast('error', 'يرجى إدخال اسم البلدية');
      return;
    }
    const ok = await confirmChange({
      title: editing ? 'تأكيد تعديل البلدية' : 'تأكيد إضافة بلدية',
      message: editing
        ? `هل تريد حفظ التعديلات على بلدية "${formNameAr.trim() || formName.trim()}"؟`
        : `هل تريد إضافة بلدية "${formNameAr.trim() || formName.trim()}"؟`,
    });
    if (!ok) return;
    setSaving(true);
    try {
      if (editing) {
        await updateCommune(
          editing.id,
          {
            wilaya_code: formWilaya,
            name: formName.trim() || formNameAr.trim(),
            name_ar: formNameAr.trim() || formName.trim(),
          },
          editing.wilaya_code
        );
        showToast('success', 'تم تحديث البلدية بنجاح');
      } else {
        await createCommune({
          wilaya_code: formWilaya,
          name: formName.trim() || formNameAr.trim(),
          name_ar: formNameAr.trim() || formName.trim(),
        });
        showToast('success', 'تمت إضافة البلدية بنجاح');
      }
      setFormOpen(false);
      await loadCommunes();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر حفظ البلدية');
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    try {
      await deleteCommune(deleteTarget.id, deleteTarget.wilaya_code);
      showToast('success', 'تم حذف البلدية بنجاح');
      setDeleteTarget(null);
      await loadCommunes();
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر حذف البلدية');
    }
  };

  return (
    <div dir="rtl" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-arabic text-xl font-bold text-[#1B5870] flex items-center gap-2">
          <MapPin className="h-5 w-5 text-[#00AEEF]" />
          <span>البلديات ({filtered.length})</span>
        </h2>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs text-white shadow-xs hover:brightness-105 cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>إضافة بلدية</span>
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-slate-200 p-3 grid grid-cols-1 sm:grid-cols-2 gap-2.5">
        <div>
          <label className="block font-arabic text-[11px] text-slate-500 mb-1">تصفية حسب الولاية</label>
          <select
            value={selectedWilaya}
            onChange={(e) => setSelectedWilaya(e.target.value)}
            className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-arabic text-xs text-slate-900"
          >
            <option value="all">كل الولايات ({deliveryRates.length})</option>
            {deliveryRates.map((r) => (
              <option key={r.wilaya_code} value={String(r.wilaya_code)}>
                {r.wilaya_code} - {r.wilaya_name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block font-arabic text-[11px] text-slate-500 mb-1">بحث</label>
          <div className="relative">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="ابحث باسم البلدية بالعربية أو اللاتينية..."
              className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white pr-9 pl-3 py-1.5 font-arabic text-xs text-slate-900"
            />
          </div>
        </div>
      </div>

      {/* Table */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        {loading ? (
          <div className="flex items-center justify-center py-12 text-[#00AEEF]">
            <Loader2 className="h-6 w-6 animate-spin" />
          </div>
        ) : filtered.length === 0 ? (
          <p className="py-10 text-center font-arabic text-sm text-slate-400">
            لا توجد بلديات مطابقة
          </p>
        ) : (
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 text-slate-600 font-arabic text-xs">
              <tr>
                <th className="p-3">الولاية</th>
                <th className="p-3">الاسم بالعربية</th>
                <th className="p-3">الاسم باللاتينية</th>
                <th className="p-3 text-center">إجراءات</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.map((c) => (
                <tr key={c.id} className="hover:bg-[#F7FBFE]">
                  <td className="p-3 font-arabic text-xs text-slate-600 whitespace-nowrap">
                    {c.wilaya_code ? wilayaMap.get(c.wilaya_code) || c.wilaya_code : '-'}
                  </td>
                  <td className="p-3 font-arabic text-xs font-bold text-slate-800">
                    {c.name_ar || '-'}
                  </td>
                  <td dir="ltr" className="p-3 font-latin text-xs text-slate-700 text-right">
                    {c.name}
                  </td>
                  <td className="p-3">
                    <div className="flex items-center justify-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openEditModal(c)}
                        aria-label="تعديل"
                        className="rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-[#EBF7FD] hover:text-[#00AEEF] cursor-pointer"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(c)}
                        aria-label="حذف"
                        className="rounded-lg bg-red-50 p-1.5 text-red-600 hover:bg-red-100 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Add / Edit Modal */}
      {formOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setFormOpen(false)}
        >
          <form
            dir="rtl"
            onSubmit={handleSave}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-arabic text-base font-bold text-[#1B5870]">
                {editing ? 'تعديل بلدية' : 'إضافة بلدية جديدة'}
              </h3>
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block font-arabic text-xs text-slate-600 mb-1">الولاية</label>
              <select
                value={formWilaya}
                onChange={(e) => setFormWilaya(Number(e.target.value))}
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-arabic text-xs"
              >
                {deliveryRates.map((r) => (
                  <option key={r.wilaya_code} value={r.wilaya_code}>
                    {r.wilaya_code} - {r.wilaya_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-arabic text-xs text-slate-600 mb-1">
                الاسم بالعربية (name_ar)
              </label>
              <input
                type="text"
                required
                value={formNameAr}
                onChange={(e) => setFormNameAr(e.target.value)}
                placeholder="مثال: باب الزوار"
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-arabic text-sm"
              />
            </div>

            <div>
              <label className="block font-arabic text-xs text-slate-600 mb-1">
                الاسم باللاتينية (name)
              </label>
              <input
                type="text"
                dir="ltr"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="Bab Ezzouar"
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-latin text-sm"
              />
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFormOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-arabic text-xs text-slate-600 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-xl bg-[#00AEEF] px-5 py-2 font-arabic text-xs text-white disabled:opacity-50 cursor-pointer"
              >
                {saving ? 'جاري الحفظ...' : 'حفظ'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="حذف البلدية"
        message="هل أنت متأكد؟"
        confirmLabel="حذف"
        cancelLabel="إلغاء"
        danger
        onConfirm={handleConfirmDelete}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
}
