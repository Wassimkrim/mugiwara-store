import { useEffect, useState } from 'react';
import { Palette, RotateCcw, Save } from 'lucide-react';
import ColorPicker from '../components/ColorPicker';
import FontPicker from '../components/FontPicker';
import { useAdminToast } from '../components/Toast';
import AdminConfirmBar from '../components/AdminConfirmBar';
import { applyDynamicTheme } from '../../context/StoreContext';
import {
  DEFAULT_FONTS_CONFIG,
  DEFAULT_STORE_COLORS,
} from '../../data/demoData';
import { saveSettingKey } from '../../services/adminService';
import type { StoreFontsConfig, StoreSettings } from '../../types/store';

interface AppearancePageProps {
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}

function mergeFontsConfig(raw?: StoreFontsConfig): StoreFontsConfig {
  return {
    ...DEFAULT_FONTS_CONFIG,
    ...raw,
    latin: {
      ...DEFAULT_FONTS_CONFIG.latin,
      ...(raw?.latin || {}),
    },
    arabic: {
      ...DEFAULT_FONTS_CONFIG.arabic,
      ...(raw?.arabic || {}),
    },
  };
}

export default function AppearancePage({ settings, onRefresh }: AppearancePageProps) {
  const { showToast } = useAdminToast();
  const [fonts, setFonts] = useState<StoreFontsConfig>(() => mergeFontsConfig(settings.fonts));
  const [colors, setColors] = useState({ ...DEFAULT_STORE_COLORS, ...settings.colors });
  const [fontScale, setFontScale] = useState<number>(settings.font_scale ?? 1);
  const [saving, setSaving] = useState(false);

  const savedFonts = mergeFontsConfig(settings.fonts);
  const savedColors = { ...DEFAULT_STORE_COLORS, ...settings.colors };
  const savedScale = settings.font_scale ?? 1;

  const isDirty =
    JSON.stringify(fonts) !== JSON.stringify(savedFonts) ||
    JSON.stringify(colors) !== JSON.stringify(savedColors) ||
    fontScale !== savedScale;

  // Live preview in document while editing
  useEffect(() => {
    applyDynamicTheme(
      { ...settings, fonts, colors, font_scale: fontScale },
      { immediateFonts: true }
    );
  }, [fonts, colors, fontScale, settings]);

  const handleRevert = () => {
    setFonts(mergeFontsConfig(settings.fonts));
    setColors({ ...DEFAULT_STORE_COLORS, ...settings.colors });
    setFontScale(settings.font_scale ?? 1);
    applyDynamicTheme(settings, { immediateFonts: true });
    showToast('info', 'تم التراجع عن التعديلات');
  };

  const handleSaveAll = async () => {
    setSaving(true);
    try {
      await Promise.all([
        saveSettingKey('fonts', fonts),
        saveSettingKey('colors', colors),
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

  return (
    <div dir="rtl" className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-arabic text-xl font-bold text-[#1B5870] flex items-center gap-2">
          <Palette className="h-5 w-5 text-[#00AEEF]" />
          <span>الخطوط والألوان</span>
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

        <div className="rounded-xl bg-[#EBF7FD] border border-[#8ED8F8] p-4 space-y-1.5 text-center">
          <p className="font-arabic text-xs text-slate-500">معاينة حية للخطوط المختارة:</p>
          <p dir="ltr" className="font-latin text-xl text-[#00AEEF]">MUGIWARA STORE — 1200 DA</p>
          <p className="font-arabic text-lg text-[#1B5870]">للطلبات الخاصة — كوب وإطار سداسي بجودة عالية</p>
          <p className="font-arabic text-xs text-slate-600">نص عربي صغير للتجربة: متوفر في 3 من 3 أنواع</p>
        </div>

        <div>
          <label className="block font-arabic text-xs text-slate-600 mb-1">
            التحكم في حجم الخط العام للموقع ({Math.round(fontScale * 100)}%)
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

      <AdminConfirmBar
        visible={isDirty}
        saving={saving}
        message="تم تعديل الخطوط أو الألوان — هل تريد التأكيد أم الرجوع؟"
        confirmLabel="تأكيد التعديل"
        cancelLabel="رجوع"
        onConfirm={() => void handleSaveAll()}
        onCancel={handleRevert}
      />
    </div>
  );
}
