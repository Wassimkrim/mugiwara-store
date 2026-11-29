import React, { useEffect, useState } from 'react';
import { Palette, Plus, RotateCcw, Save, Trash2 } from 'lucide-react';
import ColorPicker from '../components/ColorPicker';
import FontPicker from '../components/FontPicker';
import SortableList from '../components/SortableList';
import { useAdminToast } from '../components/Toast';
import { applyDynamicTheme } from '../../context/StoreContext';
import {
  DEFAULT_COLOR_PALETTE,
  DEFAULT_FONTS_CONFIG,
  DEFAULT_STORE_COLORS,
} from '../../data/demoData';
import { saveSettingKey } from '../../services/adminService';
import type { ColorPaletteItem, StoreFontsConfig, StoreSettings } from '../../types/store';

interface AppearancePageProps {
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}

export default function AppearancePage({ settings, onRefresh }: AppearancePageProps) {
  const { showToast } = useAdminToast();
  const [fonts, setFonts] = useState<StoreFontsConfig>(settings.fonts || DEFAULT_FONTS_CONFIG);
  const [colors, setColors] = useState({ ...DEFAULT_STORE_COLORS, ...settings.colors });
  const [fontScale, setFontScale] = useState<number>(settings.font_scale ?? 1);
  const [palette, setPalette] = useState<ColorPaletteItem[]>(
    settings.color_palette || DEFAULT_COLOR_PALETTE
  );
  const [newPal, setNewPal] = useState<ColorPaletteItem>({ name: '', name_ar: '', hex: '#00AEEF' });
  const [saving, setSaving] = useState(false);

  // Live preview in document while editing
  useEffect(() => {
    applyDynamicTheme({ ...settings, fonts, colors, font_scale: fontScale });
  }, [fonts, colors, fontScale, settings]);

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await Promise.all([
        saveSettingKey('fonts', fonts),
        saveSettingKey('colors', colors),
        saveSettingKey('color_palette', palette),
        saveSettingKey('font_scale', fontScale),
      ]);
      await onRefresh();
      showToast('success', 'تم حفظ المظهر والخطوط والألوان وحجم الخط');
    } catch {
      showToast('error', 'تعذر حفظ الإعدادات');
    } finally {
      setSaving(false);
    }
  };

  const resetFonts = () => {
    setFonts(DEFAULT_FONTS_CONFIG);
    showToast('info', 'تم استرجاع الخطوط الأصلية (اضغط حفظ لتثبيتها)');
  };

  const resetColors = () => {
    setColors(DEFAULT_STORE_COLORS);
    showToast('info', 'تم استرجاع الألوان الأصلية (اضغط حفظ لتثبيتها)');
  };

  const addPaletteColor = () => {
    if (!newPal.name.trim() || !newPal.name_ar.trim()) return;
    setPalette((prev) => [...prev, { ...newPal, name: newPal.name.trim(), name_ar: newPal.name_ar.trim() }]);
    setNewPal({ name: '', name_ar: '', hex: '#00AEEF' });
  };

  return (
    <div dir="rtl" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-arabic text-xl font-bold text-[#1B5870] flex items-center gap-2">
          <Palette className="h-5 w-5 text-[#00AEEF]" />
          <span>الخطوط والألوان وباليت المنتجات</span>
        </h2>
        <button
          type="button"
          disabled={saving}
          onClick={handleSaveAll}
          className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-5 py-2 font-arabic text-xs text-white shadow-xs cursor-pointer"
        >
          <Save className="h-4 w-4" />
          <span>{saving ? 'جاري الحفظ...' : 'حفظ جميع التغييرات'}</span>
        </button>
      </div>

      {/* 1. Fonts */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-arabic text-base font-bold text-[#1B5870]">الخطوط</h3>
          <button type="button" onClick={resetFonts} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 font-arabic text-xs text-slate-600 cursor-pointer">
            <RotateCcw className="h-3.5 w-3.5" />
            <span>استرجاع الخطوط الأصلية</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <FontPicker kind="latin" value={fonts.latin} onChange={(latin) => setFonts({ ...fonts, latin })} />
          <FontPicker kind="arabic" value={fonts.arabic} onChange={(arabic) => setFonts({ ...fonts, arabic })} />
        </div>

        <div className="rounded-xl bg-[#EBF7FD] border border-[#8ED8F8] p-4 space-y-1 text-center">
          <p className="font-arabic text-xs text-slate-500">معاينة حية للخطوط المختارة:</p>
          <p dir="ltr" className="font-latin text-xl text-[#00AEEF]">MUGIWARA STORE — 1200 DA</p>
          <p className="font-arabic text-lg text-[#1B5870]">للطلبات الخاصة — كوب أنمي بجودة عالية</p>
        </div>

        <div>
          <label className="block font-arabic text-xs text-slate-600 mb-1">
            التحكم في حجم الخط العام ({Math.round(fontScale * 100)}%)
          </label>
          <input
            type="range"
            min={0.8}
            max={1.4}
            step={0.05}
            value={fontScale}
            onChange={(e) => setFontScale(Number(e.target.value))}
            className="w-full max-w-xs accent-[#00AEEF]"
          />
        </div>
      </div>

      {/* 2. Store Colors */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="font-arabic text-base font-bold text-[#1B5870]">ألوان الواجهة</h3>
          <button type="button" onClick={resetColors} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 px-3 py-1.5 font-arabic text-xs text-slate-600 cursor-pointer">
            <RotateCcw className="h-3.5 w-3.5" />
            <span>استرجاع الألوان الأصلية</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <ColorPicker label="الأزرق الرئيسي" value={colors.blue_primary} onChange={(v) => setColors({ ...colors, blue_primary: v })} />
          <ColorPicker label="خلفية الصفحة الفاتحة" value={colors.bg_pale} onChange={(v) => setColors({ ...colors, bg_pale: v })} />
          <ColorPicker label="الأحمر (اطلب من هنا / TRENDING)" value={colors.red_accent} onChange={(v) => setColors({ ...colors, red_accent: v })} />
          <ColorPicker label="الأخضر (للطلبات الخاصة)" value={colors.green_accent} onChange={(v) => setColors({ ...colors, green_accent: v })} />
          <ColorPicker label="الرمادي (أضف للسلة)" value={colors.gray_btn || '#8A8A8A'} onChange={(v) => setColors({ ...colors, gray_btn: v })} />
          <ColorPicker label="لون اسم المنتج" value={colors.product_title} onChange={(v) => setColors({ ...colors, product_title: v })} />
          <ColorPicker label="لون عناوين الأقسام" value={colors.section_teal} onChange={(v) => setColors({ ...colors, section_teal: v })} />
          <ColorPicker label="لون شريط الهيدر العلوي" value={colors.header_pill_color || '#006EA0'} onChange={(v) => setColors({ ...colors, header_pill_color: v })} />
        </div>

        <div>
          <label className="block font-arabic text-xs text-slate-600 mb-1">
            شفافية شريط الهيدر ({Math.round((colors.header_pill_opacity ?? 0.2) * 100)}%)
          </label>
          <input
            type="range"
            min={0.05}
            max={0.95}
            step={0.05}
            value={colors.header_pill_opacity ?? 0.2}
            onChange={(e) => setColors({ ...colors, header_pill_opacity: Number(e.target.value) })}
            className="w-full max-w-xs accent-[#00AEEF]"
          />
        </div>
      </div>

      {/* 3. Color Palette for Products */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <h3 className="font-arabic text-base font-bold text-[#1B5870]">
          باليت ألوان الأكواب والمنتجات ({palette.length})
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          <input type="text" value={newPal.name_ar} onChange={(e) => setNewPal({ ...newPal, name_ar: e.target.value })} placeholder="الاسم بالعربية (أسود)" className="rounded-xl border border-slate-200 px-3 py-1.5 font-arabic text-xs" />
          <input type="text" dir="ltr" value={newPal.name} onChange={(e) => setNewPal({ ...newPal, name: e.target.value })} placeholder="English (Black)" className="rounded-xl border border-slate-200 px-3 py-1.5 font-latin text-xs" />
          <input type="color" value={newPal.hex} onChange={(e) => setNewPal({ ...newPal, hex: e.target.value })} className="h-9 w-full rounded-xl border border-slate-200 cursor-pointer" />
          <button type="button" onClick={addPaletteColor} className="inline-flex items-center justify-center gap-1 rounded-xl bg-[#00AEEF] px-3 py-1.5 font-arabic text-xs text-white cursor-pointer">
            <Plus className="h-3.5 w-3.5" />
            <span>إضافة للباليت</span>
          </button>
        </div>

        <SortableList
          items={palette.map((p) => ({ ...p, id: `${p.name}-${p.hex}` }))}
          onReorder={(next) => setPalette(next.map(({ name, name_ar, hex }) => ({ name, name_ar, hex })))}
          renderItem={(item, idx) => (
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="h-5 w-5 rounded-full border border-slate-300" style={{ backgroundColor: item.hex }} />
                <span className="font-arabic text-xs font-bold text-slate-800">{item.name_ar}</span>
                <span dir="ltr" className="font-latin text-xs text-slate-400">({item.name} • {item.hex})</span>
              </div>
              <button type="button" onClick={() => setPalette((prev) => prev.filter((_, i) => i !== idx))} className="p-1 text-red-500 cursor-pointer">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          )}
        />
      </div>
    </div>
  );
}
