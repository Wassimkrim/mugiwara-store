import React, { useState } from 'react';
import { Phone, Save } from 'lucide-react';
import ImageUploader from '../components/ImageUploader';
import { useAdminToast } from '../components/Toast';
import AdminConfirmBar from '../components/AdminConfirmBar';
import { saveSettingsMap } from '../../services/adminService';
import type { StoreSettings } from '../../types/store';

interface AboutContactPageProps {
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}

export default function AboutContactPage({ settings, onRefresh }: AboutContactPageProps) {
  const { showToast } = useAdminToast();
  const [form, setForm] = useState({
    about_title: settings.about_title,
    about_title_ar: settings.about_title_ar,
    about_text: settings.about_text,
    about_text_ar: settings.about_text_ar,
    about_image: settings.about_image,
    phone: settings.phone,
    whatsapp: settings.whatsapp,
    facebook: settings.facebook,
    instagram: settings.instagram,
    tiktok: settings.tiktok,
    address: settings.address,
    working_hours: settings.working_hours,
  });
  const [saving, setSaving] = useState(false);

  const buildBaseline = () => ({
    about_title: settings.about_title,
    about_title_ar: settings.about_title_ar,
    about_text: settings.about_text,
    about_text_ar: settings.about_text_ar,
    about_image: settings.about_image,
    phone: settings.phone,
    whatsapp: settings.whatsapp,
    facebook: settings.facebook,
    instagram: settings.instagram,
    tiktok: settings.tiktok,
    address: settings.address,
    working_hours: settings.working_hours,
  });

  const isDirty = JSON.stringify(form) !== JSON.stringify(buildBaseline());

  const handleRevert = () => {
    setForm(buildBaseline());
    showToast('info', 'تم التراجع عن التعديلات');
  };

  const handleSave = async (e?: React.FormEvent) => {
    e?.preventDefault();
    setSaving(true);
    try {
      await saveSettingsMap({ ...settings, ...form });
      await onRefresh();
      showToast('success', 'تم حفظ بيانات من نحن واتصل بنا');
    } catch {
      showToast('error', 'تعذر الحفظ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <form dir="rtl" onSubmit={handleSave} className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-arabic text-xl font-bold text-[#1B5870] flex items-center gap-2">
          <Phone className="h-5 w-5 text-[#00AEEF]" />
          <span>صفحة من نحن واتصل بنا</span>
        </h2>
        <button type="submit" disabled={saving} className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-5 py-2 font-arabic text-xs text-white cursor-pointer">
          <Save className="h-4 w-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
        </button>
      </div>

      {/* About Us */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <h3 className="font-arabic text-base font-bold text-[#1B5870]">محتوى صفحة من نحن (ABOUT US)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">العنوان بالعربية</label>
            <input type="text" value={form.about_title_ar} onChange={(e) => setForm({ ...form, about_title_ar: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">العنوان بالإنجليزية</label>
            <input type="text" dir="ltr" value={form.about_title} onChange={(e) => setForm({ ...form, about_title: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm" />
          </div>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">النص بالعربية</label>
            <textarea rows={4} value={form.about_text_ar} onChange={(e) => setForm({ ...form, about_text_ar: e.target.value })} className="w-full rounded-xl border border-slate-200 p-3 font-arabic text-sm" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">النص بالإنجليزية</label>
            <textarea rows={4} dir="ltr" value={form.about_text} onChange={(e) => setForm({ ...form, about_text: e.target.value })} className="w-full rounded-xl border border-slate-200 p-3 font-latin text-sm" />
          </div>
        </div>
        <ImageUploader
          folder="about"
          label="صورة صفحة من نحن"
          ratioHint="الموصى به: 1200 × 800 بكسل (أفقي أو مربع بجودة واضحة)"
          value={form.about_image}
          onChange={(about_image) => setForm({ ...form, about_image })}
        />
      </div>

      {/* Contact Info */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <h3 className="font-arabic text-base font-bold text-[#1B5870]">بيانات التواصل (CONTACT US)</h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">رقم الهاتف</label>
            <input type="text" dir="ltr" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">رقم واتساب</label>
            <input type="text" dir="ltr" value={form.whatsapp} onChange={(e) => setForm({ ...form, whatsapp: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">Instagram</label>
            <input type="text" dir="ltr" value={form.instagram} onChange={(e) => setForm({ ...form, instagram: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">Facebook</label>
            <input type="text" dir="ltr" value={form.facebook} onChange={(e) => setForm({ ...form, facebook: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">TikTok</label>
            <input type="text" dir="ltr" value={form.tiktok} onChange={(e) => setForm({ ...form, tiktok: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs" />
          </div>
          <div>
            <label className="block font-arabic text-xs text-slate-600 mb-1">ساعات العمل</label>
            <input type="text" value={form.working_hours} onChange={(e) => setForm({ ...form, working_hours: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm" />
          </div>
        </div>
        <div>
          <label className="block font-arabic text-xs text-slate-600 mb-1">العنوان</label>
          <input type="text" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm" />
        </div>
      </div>

      <AdminConfirmBar
        visible={isDirty}
        saving={saving}
        message="تم تعديل بيانات من نحن أو التواصل — تأكيد أم رجوع؟"
        confirmLabel="تأكيد التعديل"
        cancelLabel="رجوع"
        onConfirm={() => void handleSave()}
        onCancel={handleRevert}
      />
    </form>
  );
}
