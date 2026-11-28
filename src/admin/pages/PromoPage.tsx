import React, { useState } from 'react';
import { Megaphone, Plus, Save, Trash2 } from 'lucide-react';
import { useAdminToast } from '../components/Toast';
import { saveSettingKey } from '../../services/adminService';
import type { PromoMessage, StoreSettings } from '../../types/store';

interface PromoPageProps {
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}

export default function PromoPage({ settings, onRefresh }: PromoPageProps) {
  const { showToast } = useAdminToast();
  const [enabled, setEnabled] = useState(settings.promo_strip?.enabled !== false);
  const [messages, setMessages] = useState<PromoMessage[]>(() => {
    const existing = settings.promo_strip?.messages || [];
    if (existing.length > 0) return existing;
    if (settings.promo_strip?.text) {
      return [
        {
          id: 'default-1',
          text: settings.promo_strip.text,
          text_en: '',
          link: settings.promo_strip.link || '/mugs',
          active: true,
        },
      ];
    }
    return [];
  });
  const [saving, setSaving] = useState(false);

  const addMessage = () => {
    setMessages((prev) => [
      ...prev,
      {
        id: `promo-${Date.now()}`,
        text: '',
        text_en: '',
        link: '/mugs',
        starts_at: '',
        ends_at: '',
        active: true,
      },
    ]);
  };

  const updateMsg = (id: string, patch: Partial<PromoMessage>) => {
    setMessages((prev) => prev.map((m) => (m.id === id ? { ...m, ...patch } : m)));
  };

  const handleSave = async () => {
    setSaving(true);
    try {
      const clean = messages.filter((m) => m.text.trim());
      await saveSettingKey('promo_strip', {
        enabled,
        text: clean[0]?.text || '',
        link: clean[0]?.link || '/sections',
        messages: clean,
      });
      await onRefresh();
      showToast('success', 'تم حفظ رسائل الشريط الترويجي');
    } catch (err) {
      showToast('error', err instanceof Error ? err.message : 'تعذر الحفظ');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Megaphone className="h-5 w-5 text-[#00AEEF]" />
          <h2 className="font-arabic text-xl font-bold text-[#1B5870]">الشريط الترويجي</h2>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={addMessage}
            className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-xs text-[#1B5870] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>إضافة رسالة</span>
          </button>
          <button
            type="button"
            disabled={saving}
            onClick={handleSave}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs text-white cursor-pointer"
          >
            <Save className="h-4 w-4" />
            <span>{saving ? 'جاري الحفظ...' : 'حفظ التغييرات'}</span>
          </button>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-4 flex items-center justify-between">
        <div>
          <p className="font-arabic text-sm font-bold text-slate-800">تفعيل الشريط الترويجي</p>
          <p className="font-arabic text-xs text-slate-500">
            يظهر الشريط أسفل أنواع المنتجات في صفحة الأكواب ويتناوب تلقائياً عند وجود أكثر من رسالة.
          </p>
        </div>
        <input
          type="checkbox"
          checked={enabled}
          onChange={(e) => setEnabled(e.target.checked)}
          className="h-5 w-5 accent-[#00AEEF] cursor-pointer"
        />
      </div>

      <div className="space-y-3">
        {messages.length === 0 ? (
          <div className="rounded-2xl bg-white border border-slate-200 p-8 text-center">
            <p className="font-arabic text-sm text-slate-500">لا توجد رسائل ترويجية حالياً</p>
          </div>
        ) : (
          messages.map((msg, idx) => (
            <div key={msg.id} className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-arabic text-xs font-bold text-[#1B5870]">رسالة #{idx + 1}</span>
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-1.5 font-arabic text-xs text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={msg.active}
                      onChange={(e) => updateMsg(msg.id, { active: e.target.checked })}
                      className="h-4 w-4 accent-[#2DBE3C]"
                    />
                    مفعلة
                  </label>
                  <button
                    type="button"
                    onClick={() => setMessages((prev) => prev.filter((x) => x.id !== msg.id))}
                    className="p-1.5 rounded-lg bg-red-50 text-red-600 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  value={msg.text}
                  onChange={(e) => updateMsg(msg.id, { text: e.target.value })}
                  placeholder="النص بالعربية (مثال: توصيل مجاني للطلبات فوق 4000 دج)"
                  className="rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
                />
                <input
                  type="text"
                  dir="ltr"
                  value={msg.text_en || ''}
                  onChange={(e) => updateMsg(msg.id, { text_en: e.target.value })}
                  placeholder="English text (optional)"
                  className="rounded-xl border border-slate-200 px-3 py-2 font-latin text-sm"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  dir="ltr"
                  value={msg.link}
                  onChange={(e) => updateMsg(msg.id, { link: e.target.value })}
                  placeholder="/mugs أو /custom-order"
                  className="rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
                />
                <input
                  type="date"
                  dir="ltr"
                  value={msg.starts_at ? msg.starts_at.slice(0, 10) : ''}
                  onChange={(e) => updateMsg(msg.id, { starts_at: e.target.value || null })}
                  className="rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
                />
                <input
                  type="date"
                  dir="ltr"
                  value={msg.ends_at ? msg.ends_at.slice(0, 10) : ''}
                  onChange={(e) => updateMsg(msg.id, { ends_at: e.target.value || null })}
                  className="rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
                />
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}
