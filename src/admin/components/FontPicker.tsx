import React, { useRef, useState } from 'react';
import { Loader2, Upload } from 'lucide-react';
import { uploadFontAsset } from '../../services/adminService';
import type { SingleFontConfig } from '../../types/store';
import { useAdminToast } from './Toast';

const GOOGLE_LATIN_FONTS = [
  'Barlow',
  'Montserrat',
  'Poppins',
  'Roboto',
  'Outfit',
  'Bebas Neue',
  'Oswald',
  'Inter',
];

const GOOGLE_ARABIC_FONTS = [
  { family: 'Abdo Logo', label: 'Abdo Logo (الخط الأصلي)' },
  { family: 'Cairo', label: 'Cairo' },
  { family: 'Tajawal', label: 'Tajawal' },
  { family: 'Almarai', label: 'Almarai' },
  { family: 'Changa', label: 'Changa' },
  { family: 'IBM Plex Sans Arabic', label: 'IBM Plex Sans Arabic' },
  { family: 'Readex Pro', label: 'Readex Pro' },
];

const WEIGHTS = [400, 500, 600, 700, 800];

interface FontPickerProps {
  kind: 'latin' | 'arabic';
  value: SingleFontConfig;
  onChange: (next: SingleFontConfig) => void;
}

export default function FontPicker({ kind, value, onChange }: FontPickerProps) {
  const { showToast } = useAdminToast();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [uploading, setUploading] = useState(false);

  const handleUploadFont = async (file: File | undefined) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await uploadFontAsset(file, 'fonts');
      const baseName = file.name.replace(/\.[^.]+$/, '') || (kind === 'arabic' ? 'CustomArabic' : 'CustomLatin');
      onChange({
        ...value,
        source: 'file',
        family: baseName,
        url,
      });
      showToast('success', 'تم رفع ملف الخط وتفعيله للمعاينة');
    } catch (e) {
      showToast('error', e instanceof Error ? e.message : 'فشل رفع ملف الخط');
    } finally {
      setUploading(false);
    }
  };

  return (
    <div dir="rtl" className="rounded-2xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
      <div className="flex items-center justify-between">
        <h4 className="font-arabic text-sm font-bold text-[#1B5870]">
          {kind === 'latin' ? 'الخط اللاتيني (English / Numbers)' : 'الخط العربي (Arabic)'}
        </h4>
        <span className="rounded-full bg-[#EBF7FD] px-2.5 py-0.5 font-arabic text-[11px] text-[#00AEEF]">
          {value.source === 'file' ? 'ملف مرفوع' : 'Google Fonts'}
        </span>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-arabic text-xs text-slate-600 mb-1">اختر الخط</label>
          {kind === 'latin' ? (
            <select
              value={value.family}
              onChange={(e) =>
                onChange({
                  ...value,
                  family: e.target.value,
                  source: 'google',
                  url: '',
                })
              }
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-latin text-sm"
            >
              {GOOGLE_LATIN_FONTS.map((f) => (
                <option key={f} value={f}>
                  {f}
                </option>
              ))}
              {!GOOGLE_LATIN_FONTS.includes(value.family) && (
                <option value={value.family}>{value.family} (مخصص)</option>
              )}
            </select>
          ) : (
            <select
              value={value.family}
              onChange={(e) => {
                const fam = e.target.value;
                const isOriginal = fam === 'Abdo Logo';
                onChange({
                  ...value,
                  family: fam,
                  source: isOriginal ? 'file' : 'google',
                  url: isOriginal ? '/fonts/AbdoLogo-Regular.ttf' : '',
                });
              }}
              className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-sm"
            >
              {GOOGLE_ARABIC_FONTS.map((f) => (
                <option key={f.family} value={f.family}>
                  {f.label}
                </option>
              ))}
              {!GOOGLE_ARABIC_FONTS.some((f) => f.family === value.family) && (
                <option value={value.family}>{value.family} (مخصص)</option>
              )}
            </select>
          )}
        </div>

        <div>
          <label className="block font-arabic text-xs text-slate-600 mb-1">السُمك (Weight)</label>
          <select
            value={value.weight}
            onChange={(e) => onChange({ ...value, weight: Number(e.target.value) })}
            className="w-full rounded-xl border border-slate-200 bg-white px-3 py-2 font-latin text-sm"
          >
            {WEIGHTS.map((w) => (
              <option key={w} value={w}>
                {w}
              </option>
            ))}
          </select>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
        <input
          ref={fileRef}
          type="file"
          accept=".ttf,.otf,.woff,.woff2"
          className="hidden"
          onChange={(e) => {
            handleUploadFont(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          disabled={uploading}
          onClick={() => fileRef.current?.click()}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-arabic text-xs text-[#1B5870] hover:bg-slate-100 cursor-pointer"
        >
          {uploading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
          <span>رفع ملف خط (.ttf / .woff2)</span>
        </button>

        {value.url && (
          <span dir="ltr" className="font-latin text-[11px] text-slate-400 truncate max-w-[200px]">
            {value.url}
          </span>
        )}
      </div>
    </div>
  );
}
