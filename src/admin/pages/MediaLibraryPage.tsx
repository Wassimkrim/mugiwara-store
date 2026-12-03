import React, { useEffect, useMemo, useState } from 'react';
import { Check, Copy, FolderOpen, Info, RefreshCw, Search, Trash2 } from 'lucide-react';
import ConfirmDialog from '../components/ConfirmDialog';
import ImageUploader from '../components/ImageUploader';
import { useAdminToast } from '../components/Toast';
import {
  deleteSiteImageByPath,
  listSiteImages,
  type SiteImageFile,
} from '../../services/adminService';

const IMAGE_DIMENSIONS_GUIDE = [
  {
    folder: 'hero',
    title: 'البانر الرئيسي (Hero Slides)',
    dimensions: '1920 × 700 أو 1600 × 600 px',
    ratio: 'عرض كامل (2:1 / ~3:1)',
    note: 'ضع النصوص والعناصر المهمة في منتصف الصورة.',
  },
  {
    folder: 'sections',
    title: 'بطاقات الأقسام الأربعة',
    dimensions: '1280 × 720 px',
    ratio: 'أفقي 16:9',
    note: 'مناسبة لبطاقات الصفحة الرئيسية وأسفل الصفحات.',
  },
  {
    folder: 'products',
    title: 'صور المنتجات والألوان',
    dimensions: '1000 × 1000 px',
    ratio: 'مربع 1:1 (أدنى 800 × 800)',
    note: 'تُستخدم في البطاقات ومعرض صفحة المنتج والمصغرات.',
  },
  {
    folder: 'types',
    title: 'أنواع المنتجات (Mug / Magic)',
    dimensions: '1000 × 1000 أو 1000 × 800 px',
    ratio: '1:1 على الهاتف و5:4 على الكمبيوتر',
    note: 'اترك هامشاً بسيطاً فوق وأسفل الكوب.',
  },
  {
    folder: 'categories',
    title: 'أيقونات التصنيفات الدائرية',
    dimensions: '512 × 512 px',
    ratio: 'مربع داخل دائرة 1:1',
    note: 'اترك فراغاً صغيراً في الأطراف لأن الإطار دائري.',
  },
  {
    folder: 'branding',
    title: 'شعار المتجر (Logo) والـ Favicon',
    dimensions: '512 × 512 px / 128 × 128 px',
    ratio: 'مربع 1:1 (PNG / WebP شفاف)',
    note: 'الشعار بخلفية شفافة للهيدر وشاشة البداية.',
  },
  {
    folder: 'backgrounds',
    title: 'صور الخلفية المتموجة (BG1 / BG2)',
    dimensions: '1080 × 1920 px',
    ratio: 'عمودي 9:16',
    note: 'للمحافظة على نفس تموج الخلفية الأصلية.',
  },
  {
    folder: 'about',
    title: 'صورة صفحة من نحن (About)',
    dimensions: '1200 × 800 px',
    ratio: 'أفقي 3:2 أو مربع',
    note: 'تظهر في صفحة من نحن.',
  },
];

const FOLDER_HINTS: Record<string, string> = {
  products: 'الموصى به: 1000 × 1000 بكسل (مربع 1:1)',
  categories: 'الموصى به: 512 × 512 بكسل (إطار دائري 1:1)',
  sections: 'الموصى به: 1280 × 720 بكسل (أفقي 16:9)',
  hero: 'الموصى به: 1920 × 700 أو 1600 × 600 بكسل',
  types: 'الموصى به: 1000 × 1000 أو 1000 × 800 بكسل',
  branding: 'الموصى به: 512 × 512 بكسل (PNG / WebP شفاف)',
  backgrounds: 'الموصى به: 1080 × 1920 بكسل (عمودي 9:16)',
  about: 'الموصى به: 1200 × 800 بكسل',
};

export default function MediaLibraryPage() {
  const { showToast } = useAdminToast();
  const [images, setImages] = useState<SiteImageFile[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [folder, setFolder] = useState('general');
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
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return images;
    return images.filter(
      (i) => i.name.toLowerCase().includes(q) || i.path.toLowerCase().includes(q)
    );
  }, [images, search]);

  const handleCopy = async (img: SiteImageFile) => {
    try {
      await navigator.clipboard.writeText(img.url);
      setCopiedPath(img.path);
      showToast('success', 'تم نسخ رابط الصورة');
      setTimeout(() => setCopiedPath(null), 1500);
    } catch {
      showToast('error', 'تعذر النسخ');
    }
  };

  return (
    <div dir="rtl" className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-arabic text-xl font-bold text-[#1B5870] flex items-center gap-2">
          <FolderOpen className="h-5 w-5 text-[#00AEEF]" />
          <span>مكتبة الصور ({filtered.length})</span>
        </h2>
        <button
          type="button"
          onClick={load}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-xs text-slate-700 cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث</span>
        </button>
      </div>

      {/* Upload directly into chosen folder */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex items-center gap-3">
          <label className="font-arabic text-xs text-slate-600">مجلد الرفع:</label>
          <select
            value={folder}
            onChange={(e) => setFolder(e.target.value)}
            className="rounded-xl border border-slate-200 px-3 py-1.5 font-latin text-xs"
          >
            <option value="products">products</option>
            <option value="categories">categories</option>
            <option value="sections">sections</option>
            <option value="hero">hero</option>
            <option value="types">types</option>
            <option value="branding">branding</option>
            <option value="backgrounds">backgrounds</option>
            <option value="about">about</option>
            <option value="misc">misc</option>
            <option value="general">general</option>
          </select>
        </div>

        <ImageUploader
          folder={folder}
          label="رفع صورة جديدة"
          ratioHint={FOLDER_HINTS[folder] || 'WebP / PNG / JPG بجودة عالية وحجم أقل من 500 KB'}
          value=""
          onChange={() => {
            load();
          }}
        />
      </div>

      {/* Recommended Image Dimensions Guide */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="font-arabic text-sm font-bold text-[#1B5870] flex items-center gap-1.5">
            <Info className="h-4 w-4 text-[#00AEEF]" />
            <span>دليل أبعاد الصور الموصى بها في الموقع</span>
          </h3>
          <span className="font-arabic text-[11px] text-slate-500">
            يفضّل WebP أو PNG شفاف للشعار • الحجم أقل من 500 KB
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          {IMAGE_DIMENSIONS_GUIDE.map((item) => (
            <div
              key={item.folder}
              className={`rounded-xl border p-3 transition ${
                folder === item.folder
                  ? 'border-[#00AEEF] bg-[#EBF7FD]/70'
                  : 'border-slate-200 bg-slate-50/70'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-arabic text-xs font-bold text-[#1B5870]">
                  {item.title}
                </span>
                <span
                  dir="ltr"
                  className="font-latin text-[11px] font-bold text-[#00AEEF] bg-white border border-[#8ED8F8] rounded-md px-2 py-0.5"
                >
                  {item.dimensions}
                </span>
              </div>
              <p className="mt-1 font-arabic text-[11px] text-slate-600">
                <span className="font-bold text-slate-700">{item.ratio}</span> — {item.note}
              </p>
            </div>
          ))}
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="بحث باسم الصورة أو المجلد..."
          className="w-full rounded-xl border border-slate-200 bg-white pr-9 pl-3 py-2 font-arabic text-sm"
        />
      </div>

      {/* Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-5 gap-3">
        {filtered.map((img) => (
          <div key={img.path} className="rounded-2xl bg-white border border-slate-200 overflow-hidden shadow-xs">
            <div className="aspect-square bg-slate-100">
              <img src={img.url} alt={img.name} loading="lazy" className="h-full w-full object-cover" />
            </div>
            <div className="p-2 flex items-center justify-between gap-1">
              <span dir="ltr" className="font-latin text-[10px] text-slate-500 truncate">{img.path}</span>
              <div className="flex items-center gap-1 shrink-0">
                <button type="button" onClick={() => handleCopy(img)} className="p-1 rounded hover:bg-slate-100 text-slate-600 cursor-pointer" title="نسخ الرابط">
                  {copiedPath === img.path ? <Check className="h-3.5 w-3.5 text-[#2DBE3C]" /> : <Copy className="h-3.5 w-3.5" />}
                </button>
                <button type="button" onClick={() => setDeleteTarget(img)} className="p-1 rounded hover:bg-red-50 text-red-500 cursor-pointer" title="حذف">
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        message={`هل تريد حذف "${deleteTarget?.name || ''}"؟`}
        confirmLabel="حذف"
        onCancel={() => setDeleteTarget(null)}
        onConfirm={async () => {
          if (!deleteTarget) return;
          await deleteSiteImageByPath(deleteTarget.path);
          setDeleteTarget(null);
          await load();
          showToast('success', 'تم حذف الصورة');
        }}
      />
    </div>
  );
}
