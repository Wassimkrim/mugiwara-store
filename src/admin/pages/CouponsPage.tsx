import React, { useMemo, useState } from 'react';
import { Dices, Edit3, Plus, Tag, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import NumberInput from '../components/NumberInput';
import { useAdminToast } from '../components/Toast';
import { useAdminConfirm } from '../components/AdminConfirmDialog';
import { deleteCoupon, upsertCoupon } from '../../services/adminService';
import type { Coupon, CouponType, Order, StoreSettings } from '../../types/store';

interface CouponsPageProps {
  coupons: Coupon[];
  orders: Order[];
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}

const EMPTY_FORM: Partial<Coupon> = {
  code: '',
  type: 'percent',
  value: 10,
  min_order: 0,
  max_uses: null,
  starts_at: '',
  ends_at: '',
  active: true,
};

export default function CouponsPage({
  coupons,
  orders,
  settings,
  onRefresh,
}: CouponsPageProps) {
  const { showToast } = useAdminToast();
  const { confirmChange } = useAdminConfirm();
  const [form, setForm] = useState<Partial<Coupon>>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Coupon | null>(null);
  const currency = settings.currency_label || 'DA';

  const discountByCode = useMemo(() => {
    const map = new Map<string, number>();
    for (const o of orders) {
      if (!o.coupon_code) continue;
      map.set(o.coupon_code, (map.get(o.coupon_code) || 0) + Number(o.discount || 0));
    }
    return map;
  }, [orders]);

  const generateCode = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let out = 'MUGI-';
    for (let i = 0; i < 5; i++) {
      out += chars[Math.floor(Math.random() * chars.length)];
    }
    setForm((prev) => ({ ...prev, code: out }));
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCode = (form.code || '').trim().toUpperCase();
    if (!cleanCode) {
      showToast('error', 'يرجى إدخال كود الخصم');
      return;
    }
    const ok = await confirmChange({
      title: form.id ? 'تأكيد تعديل الكوبون' : 'تأكيد إضافة كوبون',
      message: form.id
        ? `هل تريد حفظ التعديلات على الكوبون "${cleanCode}"؟`
        : `هل تريد إضافة الكوبون "${cleanCode}"؟`,
    });
    if (!ok) return;
    setSaving(true);
    try {
      await upsertCoupon({
        ...form,
        code: cleanCode,
        value: form.type === 'free_shipping' ? 0 : Number(form.value || 0),
        min_order: Number(form.min_order || 0),
        max_uses: form.max_uses ? Number(form.max_uses) : null,
        starts_at: form.starts_at || null,
        ends_at: form.ends_at || null,
      });
      setForm(EMPTY_FORM);
      await onRefresh();
      showToast('success', 'تم حفظ كود الخصم');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر الحفظ');
    } finally {
      setSaving(false);
    }
  };

  const typeLabel = (t: CouponType) =>
    t === 'percent' ? 'نسبة مئوية %' : t === 'fixed' ? 'مبلغ ثابت' : 'توصيل مجاني';

  return (
    <div dir="rtl" className="space-y-6">
      <h2 className="font-arabic text-xl font-bold text-[#1B5870] flex items-center gap-2">
        <Tag className="h-5 w-5 text-[#2DBE3C]" />
        <span>أكواد الخصم / الكوبونات ({coupons.length})</span>
      </h2>

      <form onSubmit={handleSave} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">الكود</label>
            <div className="flex gap-1.5">
              <input
                type="text"
                dir="ltr"
                value={form.code || ''}
                onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
                placeholder="MUGI10"
                className="flex-1 rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm uppercase"
              />
              <button
                type="button"
                onClick={generateCode}
                title="توليد كود عشوائي"
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 text-slate-700 hover:bg-slate-100 cursor-pointer"
              >
                <Dices className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">النوع</label>
            <select
              value={form.type || 'percent'}
              onChange={(e) => setForm({ ...form, type: e.target.value as CouponType })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
            >
              <option value="percent">نسبة مئوية (%)</option>
              <option value="fixed">مبلغ ثابت ({currency})</option>
              <option value="free_shipping">توصيل مجاني</option>
            </select>
          </div>

          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">
              {form.type === 'percent' ? 'النسبة (%)' : form.type === 'fixed' ? `القيمة (${currency})` : 'التوصيل مجاني'}
            </label>
            <NumberInput
              min={0}
              disabled={form.type === 'free_shipping'}
              value={form.type === 'free_shipping' ? 0 : form.value ?? 0}
              onValueChange={(v) => setForm((prev) => ({ ...prev, value: v ?? 0 }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm disabled:bg-slate-100"
            />
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">الحد الأدنى للطلب</label>
            <NumberInput
              min={0}
              value={form.min_order ?? 0}
              onValueChange={(v) => setForm((prev) => ({ ...prev, min_order: v ?? 0 }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
            />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">أقصى عدد استخدامات</label>
            <NumberInput
              allowNull
              min={1}
              placeholder="غير محدود"
              value={form.max_uses ?? null}
              onValueChange={(v) => setForm((prev) => ({ ...prev, max_uses: v }))}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
            />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">يبدأ في</label>
            <input
              type="date"
              dir="ltr"
              value={form.starts_at ? form.starts_at.slice(0, 10) : ''}
              onChange={(e) => setForm({ ...form, starts_at: e.target.value || null })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
            />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">ينتهي في</label>
            <input
              type="date"
              dir="ltr"
              value={form.ends_at ? form.ends_at.slice(0, 10) : ''}
              onChange={(e) => setForm({ ...form, ends_at: e.target.value || null })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
            />
          </div>
        </div>

        <div className="flex items-center justify-between pt-1">
          <label className="flex items-center gap-2 font-arabic text-xs text-slate-700 cursor-pointer">
            <input type="checkbox" checked={Boolean(form.active)} onChange={(e) => setForm({ ...form, active: e.target.checked })} className="h-4 w-4 accent-[#00AEEF]" />
            مفعل
          </label>
          <div className="flex gap-2">
            {form.id && (
              <button type="button" onClick={() => setForm(EMPTY_FORM)} className="rounded-xl border border-slate-200 px-3 py-2 font-arabic text-xs text-slate-600 cursor-pointer">
                إلغاء
              </button>
            )}
            <button type="submit" disabled={saving} className="inline-flex items-center gap-1 rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs text-white cursor-pointer">
              <Plus className="h-4 w-4" />
              <span>{form.id ? 'تحديث الكود' : 'إنشاء كود'}</span>
            </button>
          </div>
        </div>
      </form>

      {/* Coupons table */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-right text-sm">
          <thead className="bg-slate-50 text-slate-600 font-arabic text-xs">
            <tr>
              <th className="p-3">الكود</th>
              <th className="p-3">النوع والقيمة</th>
              <th className="p-3">الاستخدام</th>
              <th className="p-3">الخصم المحقق</th>
              <th className="p-3">الحالة</th>
              <th className="p-3">إجراءات</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {coupons.map((c) => (
              <tr key={c.id} className="hover:bg-slate-50/70">
                <td dir="ltr" className="p-3 font-latin text-xs font-bold text-[#1B5870] text-right">{c.code}</td>
                <td className="p-3 font-arabic text-xs text-slate-700">
                  {typeLabel(c.type)}{' '}
                  {c.type === 'percent' ? `(${c.value}%)` : c.type === 'fixed' ? `(${c.value} ${currency})` : ''}
                </td>
                <td dir="ltr" className="p-3 font-latin text-xs text-slate-700 text-right tabular-nums">
                  {c.used_count} / {c.max_uses ?? '∞'}
                </td>
                <td dir="ltr" className="p-3 font-latin text-xs text-[#E03A3E] text-right tabular-nums">
                  {(discountByCode.get(c.code) || 0).toLocaleString()} {currency}
                </td>
                <td className="p-3">
                  <button
                    type="button"
                    onClick={async () => {
                      await upsertCoupon({ id: c.id, active: !c.active });
                      await onRefresh();
                    }}
                    className={`rounded-full px-2.5 py-0.5 font-arabic text-[11px] cursor-pointer ${
                      c.active ? 'bg-green-50 text-[#2DBE3C]' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {c.active ? 'مفعل' : 'معطل'}
                  </button>
                </td>
                <td className="p-3 flex items-center gap-1">
                  <button type="button" onClick={() => setForm(c)} className="p-1.5 rounded-lg bg-slate-100 text-slate-700 cursor-pointer"><Edit3 className="h-3.5 w-3.5" /></button>
                  <button type="button" onClick={() => setDeleteTarget(c)} className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer"><Trash2 className="h-3.5 w-3.5" /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        message={`هل تريد حذف الكود "${deleteTarget?.code || ''}"؟`}
        confirmLabel="حذف"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteCoupon(deleteTarget.id);
          setDeleteTarget(null);
          await onRefresh();
          showToast('success', 'تم حذف الكود');
        }}
      />
    </div>
  );
}
