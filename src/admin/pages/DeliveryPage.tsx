import React, { useMemo, useRef, useState } from 'react';
import { Download, Search, Truck, Upload } from 'lucide-react';
import { useAdminToast } from '../components/Toast';
import { updateDeliveryRate } from '../../services/adminService';
import type { DeliveryRate } from '../../types/store';

interface DeliveryPageProps {
  rates: DeliveryRate[];
  onRefresh: () => Promise<void>;
}

const SOUTH_CODES = new Set(['01', '03', '07', '08', '11', '30', '32', '33', '37', '39', '45', '47', '49', '50', '51', '52', '53', '54', '55', '56', '57', '58']);
const PLATEAU_CODES = new Set(['04', '05', '12', '14', '17', '19', '20', '26', '28', '34', '38', '40', '41', '43', '46']);

export default function DeliveryPage({ rates, onRefresh }: DeliveryPageProps) {
  const { showToast } = useAdminToast();
  const csvRef = useRef<HTMLInputElement | null>(null);
  const [search, setSearch] = useState('');
  const [selected, setSelected] = useState<string[]>([]);
  const [bulkHome, setBulkHome] = useState(600);
  const [bulkDesk, setBulkDesk] = useState(400);
  const [busy, setBusy] = useState(false);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return rates;
    return rates.filter((r) => r.wilaya_name.toLowerCase().includes(q) || r.wilaya_code.includes(q));
  }, [rates, search]);

  const selectRegion = (region: 'north' | 'plateau' | 'south' | 'all' | 'none') => {
    if (region === 'none') return setSelected([]);
    if (region === 'all') return setSelected(rates.map((r) => r.wilaya_code));
    if (region === 'south') return setSelected(rates.filter((r) => SOUTH_CODES.has(r.wilaya_code)).map((r) => r.wilaya_code));
    if (region === 'plateau') return setSelected(rates.filter((r) => PLATEAU_CODES.has(r.wilaya_code)).map((r) => r.wilaya_code));
    setSelected(
      rates
        .filter((r) => !SOUTH_CODES.has(r.wilaya_code) && !PLATEAU_CODES.has(r.wilaya_code))
        .map((r) => r.wilaya_code)
    );
  };

  const applyUniform = async () => {
    if (selected.length === 0) return;
    setBusy(true);
    try {
      const targets = rates.filter((r) => selected.includes(r.wilaya_code));
      await Promise.all(
        targets.map((r) =>
          updateDeliveryRate({ ...r, home_price: bulkHome, desk_price: bulkDesk })
        )
      );
      await onRefresh();
      showToast('success', `تم تطبيق الأسعار على ${targets.length} ولاية`);
    } catch {
      showToast('error', 'تعذر تحديث الأسعار');
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const lines = ['wilaya_code,wilaya_name,home_price,desk_price,enabled'];
    for (const r of rates) {
      lines.push(`${r.wilaya_code},"${r.wilaya_name}",${r.home_price},${r.desk_price},${r.enabled}`);
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zr-express-rates.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importCsv = async (file: File | undefined) => {
    if (!file) return;
    const text = await file.text();
    const lines = text.split(/\r?\n/).slice(1).filter(Boolean);
    setBusy(true);
    try {
      let updated = 0;
      for (const line of lines) {
        const parts = line.split(',');
        if (parts.length < 4) continue;
        const code = parts[0].trim().padStart(2, '0');
        const existing = rates.find((r) => r.wilaya_code === code);
        if (!existing) continue;
        const home = Number(parts[parts.length - 3]);
        const desk = Number(parts[parts.length - 2]);
        const en = parts[parts.length - 1].trim().toLowerCase() !== 'false';
        if (!Number.isNaN(home) && !Number.isNaN(desk)) {
          await updateDeliveryRate({ ...existing, home_price: home, desk_price: desk, enabled: en });
          updated++;
        }
      }
      await onRefresh();
      showToast('success', `تم استيراد ${updated} ولاية`);
    } catch {
      showToast('error', 'صيغة CSV غير صالحة');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-arabic text-xl font-bold text-[#1B5870] flex items-center gap-2">
          <Truck className="h-5 w-5 text-[#00AEEF]" />
          <span>أسعار التوصيل ZR EXPRESS (58 ولاية)</span>
        </h2>

        <div className="flex items-center gap-2">
          <input ref={csvRef} type="file" accept=".csv" className="hidden" onChange={(e) => { importCsv(e.target.files?.[0]); e.target.value = ''; }} />
          <button type="button" onClick={() => csvRef.current?.click()} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-xs text-slate-700 cursor-pointer">
            <Upload className="h-3.5 w-3.5" />
            <span>استيراد CSV</span>
          </button>
          <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-xs text-slate-700 cursor-pointer">
            <Download className="h-3.5 w-3.5" />
            <span>تصدير CSV</span>
          </button>
        </div>
      </div>

      {/* Region shortcuts + Uniform price */}
      <div className="rounded-2xl bg-white border border-slate-200 p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="font-arabic text-xs text-slate-600">تحديد سريع:</span>
          <button type="button" onClick={() => selectRegion('north')} className="rounded-lg bg-slate-100 px-2.5 py-1 font-arabic text-xs cursor-pointer">الشمال</button>
          <button type="button" onClick={() => selectRegion('plateau')} className="rounded-lg bg-slate-100 px-2.5 py-1 font-arabic text-xs cursor-pointer">الهضاب</button>
          <button type="button" onClick={() => selectRegion('south')} className="rounded-lg bg-slate-100 px-2.5 py-1 font-arabic text-xs cursor-pointer">الجنوب</button>
          <button type="button" onClick={() => selectRegion('all')} className="rounded-lg bg-slate-100 px-2.5 py-1 font-arabic text-xs cursor-pointer">الكل</button>
          <button type="button" onClick={() => selectRegion('none')} className="rounded-lg bg-slate-100 px-2.5 py-1 font-arabic text-xs cursor-pointer">إلغاء التحديد</button>
        </div>

        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <label className="font-arabic text-xs text-slate-600">للمنزل:</label>
          <input type="number" dir="ltr" value={bulkHome} onChange={(e) => setBulkHome(Number(e.target.value))} className="w-24 rounded-lg border border-slate-200 px-2.5 py-1.5 font-latin text-xs" />
          <label className="font-arabic text-xs text-slate-600">للمكتب:</label>
          <input type="number" dir="ltr" value={bulkDesk} onChange={(e) => setBulkDesk(Number(e.target.value))} className="w-24 rounded-lg border border-slate-200 px-2.5 py-1.5 font-latin text-xs" />
          <button
            type="button"
            disabled={busy || selected.length === 0}
            onClick={applyUniform}
            className="rounded-xl bg-[#00AEEF] px-4 py-1.5 font-arabic text-xs text-white disabled:opacity-50 cursor-pointer"
          >
            تطبيق سعر موحّد على المحدد ({selected.length})
          </button>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="ابحث باسم الولاية أو الرقم (مثال: 16 أو الجزائر)..."
          className="w-full rounded-xl border border-slate-200 bg-white pr-9 pl-3 py-2 font-arabic text-sm"
        />
      </div>

      {/* Desktop table + mobile cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
        {filtered.map((r) => {
          const isSel = selected.includes(r.wilaya_code);
          return (
            <div key={r.wilaya_code} className={`rounded-2xl bg-white border p-3 space-y-2 ${isSel ? 'border-[#00AEEF]' : 'border-slate-200'}`}>
              <div className="flex items-center justify-between gap-2">
                <label className="flex items-center gap-2 font-arabic text-xs font-bold text-[#1B5870] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isSel}
                    onChange={(e) =>
                      setSelected((prev) =>
                        e.target.checked ? [...prev, r.wilaya_code] : prev.filter((c) => c !== r.wilaya_code)
                      )
                    }
                  />
                  <span>{r.wilaya_name}</span>
                </label>
                <input
                  type="checkbox"
                  checked={r.enabled}
                  onChange={async (e) => {
                    await updateDeliveryRate({ ...r, enabled: e.target.checked });
                    await onRefresh();
                  }}
                  className="h-4 w-4 accent-[#2DBE3C] cursor-pointer"
                  title="تفعيل الولاية"
                />
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <span className="block font-arabic text-[10px] text-slate-400 mb-0.5">للمنزل (DA)</span>
                  <input
                    type="number"
                    dir="ltr"
                    defaultValue={r.home_price}
                    onBlur={async (e) => {
                      const v = Number(e.target.value);
                      if (!Number.isNaN(v) && v !== r.home_price) {
                        await updateDeliveryRate({ ...r, home_price: v });
                        await onRefresh();
                        showToast('success', `تم حفظ سعر ${r.wilaya_name}`);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 px-2 py-1 font-latin text-xs"
                  />
                </div>
                <div>
                  <span className="block font-arabic text-[10px] text-slate-400 mb-0.5">للمكتب (DA)</span>
                  <input
                    type="number"
                    dir="ltr"
                    defaultValue={r.desk_price}
                    onBlur={async (e) => {
                      const v = Number(e.target.value);
                      if (!Number.isNaN(v) && v !== r.desk_price) {
                        await updateDeliveryRate({ ...r, desk_price: v });
                        await onRefresh();
                        showToast('success', `تم حفظ سعر ${r.wilaya_name}`);
                      }
                    }}
                    className="w-full rounded-lg border border-slate-200 px-2 py-1 font-latin text-xs"
                  />
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
