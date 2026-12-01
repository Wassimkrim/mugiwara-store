import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Building2,
  Download,
  Home,
  MapPin,
  Pencil,
  Phone,
  Plus,
  RotateCcw,
  Search,
  Trash2,
  Truck,
  Upload,
  X,
} from 'lucide-react';
import NumberInput from '../components/NumberInput';
import ConfirmDialog from '../components/ConfirmDialog';
import { useAdminToast } from '../components/Toast';
import {
  DEFAULT_ZR_OFFICES,
  WILAYA_DELIVERY_MODE_LABELS,
  getAllZrOffices,
  normalizeLocationText,
  resolveWilayaDeliveryMode,
} from '../../data/zrOfficesData';
import { fetchCommunesByWilaya, type CommuneItem } from '../../services/communes';
import {
  saveWilayaDeliveryModes,
  saveZrOffices,
  updateDeliveryRate,
} from '../../services/adminService';
import type {
  DeliveryRate,
  StoreSettings,
  WilayaDeliveryMode,
  ZrOffice,
} from '../../types/store';

interface DeliveryPageProps {
  rates: DeliveryRate[];
  settings: StoreSettings;
  onRefresh: () => Promise<void>;
}

const SOUTH_CODES = new Set([1, 3, 7, 8, 11, 30, 32, 33, 37, 39, 45, 47, 49, 50, 51, 52, 53, 54, 55, 56, 57, 58]);
const PLATEAU_CODES = new Set([4, 5, 12, 14, 17, 19, 20, 26, 28, 34, 38, 40, 41, 43, 46]);

export default function DeliveryPage({ rates, settings, onRefresh }: DeliveryPageProps) {
  const { showToast } = useAdminToast();
  const csvRef = useRef<HTMLInputElement | null>(null);
  const officesCsvRef = useRef<HTMLInputElement | null>(null);

  const [activeTab, setActiveTab] = useState<'rates' | 'offices'>('rates');

  // --- Tab 1: Delivery rates & per-wilaya mode ---
  const [search, setSearch] = useState('');
  const [modeFilter, setModeFilter] = useState<'all' | WilayaDeliveryMode | 'disabled'>('all');
  const [selected, setSelected] = useState<number[]>([]);
  const [bulkHome, setBulkHome] = useState(600);
  const [bulkDesk, setBulkDesk] = useState(400);
  const [bulkMode, setBulkMode] = useState<WilayaDeliveryMode>('both');
  const [busy, setBusy] = useState(false);

  // --- Tab 2: ZR EXPRESS Offices ---
  const [officeWilayaFilter, setOfficeWilayaFilter] = useState<string>('all');
  const [officeStatusFilter, setOfficeStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [officeSearch, setOfficeSearch] = useState('');
  const [officeFormOpen, setOfficeFormOpen] = useState(false);
  const [editingOffice, setEditingOffice] = useState<ZrOffice | null>(null);
  const [formWilaya, setFormWilaya] = useState<number>(16);
  const [formCommune, setFormCommune] = useState('');
  const [formName, setFormName] = useState('');
  const [formAddress, setFormAddress] = useState('');
  const [formPhone, setFormPhone] = useState('');
  const [formActive, setFormActive] = useState(true);
  const [formCommunesList, setFormCommunesList] = useState<CommuneItem[]>([]);
  const [formCommunesLoading, setFormCommunesLoading] = useState(false);
  const [savingOffice, setSavingOffice] = useState(false);
  const [deleteOfficeTarget, setDeleteOfficeTarget] = useState<ZrOffice | null>(null);

  const modesMap = useMemo(
    () => settings.wilaya_delivery_modes || {},
    [settings.wilaya_delivery_modes]
  );

  const offices = useMemo(() => getAllZrOffices(settings), [settings]);

  const wilayaNameMap = useMemo(() => {
    const map = new Map<number, string>();
    for (const r of rates) {
      map.set(Number(r.wilaya_code), r.wilaya_name);
    }
    return map;
  }, [rates]);

  const officeCountByWilaya = useMemo(() => {
    const map = new Map<number, { total: number; active: number }>();
    for (const o of offices) {
      const code = Number(o.wilaya_code);
      const prev = map.get(code) || { total: 0, active: 0 };
      prev.total += 1;
      if (o.active !== false) prev.active += 1;
      map.set(code, prev);
    }
    return map;
  }, [offices]);

  useEffect(() => {
    if (!officeFormOpen) return;
    let active = true;
    setFormCommunesLoading(true);
    fetchCommunesByWilaya(formWilaya)
      .then((res) => {
        if (active) setFormCommunesList(res.communes);
      })
      .finally(() => {
        if (active) setFormCommunesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [officeFormOpen, formWilaya]);

  const filteredRates = useMemo(() => {
    const q = search.trim().toLowerCase();
    return rates.filter((r) => {
      if (q && !r.wilaya_name.toLowerCase().includes(q) && !String(r.wilaya_code).includes(q)) {
        return false;
      }
      if (modeFilter === 'disabled') return !r.enabled;
      if (modeFilter !== 'all') {
        const m = resolveWilayaDeliveryMode(settings, r.wilaya_code);
        return r.enabled && m === modeFilter;
      }
      return true;
    });
  }, [rates, search, modeFilter, settings]);

  const filteredOffices = useMemo(() => {
    const q = normalizeLocationText(officeSearch);
    return offices
      .filter((o) => {
        if (officeWilayaFilter !== 'all' && Number(o.wilaya_code) !== Number(officeWilayaFilter)) {
          return false;
        }
        if (officeStatusFilter === 'active' && o.active === false) return false;
        if (officeStatusFilter === 'inactive' && o.active !== false) return false;
        if (q) {
          const wName = normalizeLocationText(wilayaNameMap.get(Number(o.wilaya_code)) || '');
          const match =
            normalizeLocationText(o.name).includes(q) ||
            normalizeLocationText(o.commune).includes(q) ||
            normalizeLocationText(o.address || '').includes(q) ||
            normalizeLocationText(o.phone || '').includes(q) ||
            wName.includes(q) ||
            String(o.wilaya_code).includes(q);
          if (!match) return false;
        }
        return true;
      })
      .sort((a, b) => a.wilaya_code - b.wilaya_code || a.commune.localeCompare(b.commune, 'ar'));
  }, [offices, officeWilayaFilter, officeStatusFilter, officeSearch, wilayaNameMap]);

  const selectRegion = (region: 'north' | 'plateau' | 'south' | 'all' | 'none') => {
    if (region === 'none') return setSelected([]);
    if (region === 'all') return setSelected(rates.map((r) => r.wilaya_code));
    if (region === 'south') {
      return setSelected(rates.filter((r) => SOUTH_CODES.has(Number(r.wilaya_code))).map((r) => r.wilaya_code));
    }
    if (region === 'plateau') {
      return setSelected(rates.filter((r) => PLATEAU_CODES.has(Number(r.wilaya_code))).map((r) => r.wilaya_code));
    }
    setSelected(
      rates
        .filter((r) => !SOUTH_CODES.has(Number(r.wilaya_code)) && !PLATEAU_CODES.has(Number(r.wilaya_code)))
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

  const applyBulkDeliveryMode = async () => {
    if (selected.length === 0) return;
    setBusy(true);
    try {
      const nextModes: Record<string, WilayaDeliveryMode> = { ...modesMap };
      for (const code of selected) {
        nextModes[String(code)] = bulkMode;
      }
      await saveWilayaDeliveryModes(nextModes);
      await onRefresh();
      showToast('success', `تم تحديث طريقة التوصيل لـ ${selected.length} ولاية`);
    } catch {
      showToast('error', 'تعذر تحديث طريقة التوصيل');
    } finally {
      setBusy(false);
    }
  };

  const handleSingleModeChange = async (wilayaCode: number, mode: WilayaDeliveryMode) => {
    setBusy(true);
    try {
      const nextModes: Record<string, WilayaDeliveryMode> = {
        ...modesMap,
        [String(wilayaCode)]: mode,
      };
      await saveWilayaDeliveryModes(nextModes);
      await onRefresh();
      showToast('success', `تم تحديث طريقة توصيل ${wilayaNameMap.get(wilayaCode) || wilayaCode}`);
    } catch {
      showToast('error', 'تعذر حفظ طريقة التوصيل');
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const lines = ['wilaya_code,wilaya_name,home_price,desk_price,enabled,delivery_mode'];
    for (const r of rates) {
      const mode = resolveWilayaDeliveryMode(settings, r.wilaya_code);
      lines.push(`${r.wilaya_code},"${r.wilaya_name}",${r.home_price},${r.desk_price},${r.enabled},${mode}`);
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
      const nextModes: Record<string, WilayaDeliveryMode> = { ...modesMap };
      let modesTouched = false;
      for (const line of lines) {
        const parts = line.split(',');
        if (parts.length < 4) continue;
        const code = Number(parts[0].trim());
        const existing = rates.find((r) => Number(r.wilaya_code) === code);
        if (!existing) continue;
        const maybeMode = parts[parts.length - 1].trim();
        const hasMode = maybeMode === 'both' || maybeMode === 'home_only' || maybeMode === 'desk_only';
        const home = Number(parts[hasMode ? parts.length - 4 : parts.length - 3]);
        const desk = Number(parts[hasMode ? parts.length - 3 : parts.length - 2]);
        const en = parts[hasMode ? parts.length - 2 : parts.length - 1].trim().toLowerCase() !== 'false';
        if (!Number.isNaN(home) && !Number.isNaN(desk)) {
          await updateDeliveryRate({ ...existing, home_price: home, desk_price: desk, enabled: en });
          if (hasMode) {
            nextModes[String(code)] = maybeMode as WilayaDeliveryMode;
            modesTouched = true;
          }
          updated++;
        }
      }
      if (modesTouched) {
        await saveWilayaDeliveryModes(nextModes);
      }
      await onRefresh();
      showToast('success', `تم استيراد ${updated} ولاية`);
    } catch {
      showToast('error', 'صيغة CSV غير صالحة');
    } finally {
      setBusy(false);
    }
  };

  // --- Office CRUD handlers ---
  const openAddOffice = () => {
    setEditingOffice(null);
    const defaultW =
      officeWilayaFilter !== 'all'
        ? Number(officeWilayaFilter)
        : Number(rates[0]?.wilaya_code || 16);
    setFormWilaya(defaultW);
    setFormCommune('');
    setFormName('');
    setFormAddress('');
    setFormPhone('');
    setFormActive(true);
    setOfficeFormOpen(true);
  };

  const openEditOffice = (office: ZrOffice) => {
    setEditingOffice(office);
    setFormWilaya(Number(office.wilaya_code || 16));
    setFormCommune(office.commune || '');
    setFormName(office.name || '');
    setFormAddress(office.address || '');
    setFormPhone(office.phone || '');
    setFormActive(office.active !== false);
    setOfficeFormOpen(true);
  };

  const handleSaveOffice = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanCommune = formCommune.trim();
    const cleanName = formName.trim();
    if (!cleanCommune || !cleanName) {
      showToast('error', 'يرجى تحديد البلدية وكتابة اسم المكتب');
      return;
    }
    setSavingOffice(true);
    try {
      const nextItem: ZrOffice = {
        id: editingOffice?.id || `zr-${formWilaya}-${Date.now().toString(36)}`,
        wilaya_code: Number(formWilaya),
        commune: cleanCommune,
        name: cleanName,
        address: formAddress.trim(),
        phone: formPhone.trim(),
        active: formActive,
      };
      const nextList = editingOffice
        ? offices.map((o) => (o.id === editingOffice.id ? nextItem : o))
        : [...offices, nextItem];

      await saveZrOffices(nextList);
      await onRefresh();
      setOfficeFormOpen(false);
      showToast('success', editingOffice ? 'تم تحديث بيانات المكتب' : 'تمت إضافة المكتب بنجاح');
    } catch {
      showToast('error', 'تعذر حفظ بيانات المكتب');
    } finally {
      setSavingOffice(false);
    }
  };

  const handleToggleOfficeActive = async (office: ZrOffice) => {
    setBusy(true);
    try {
      const nextList = offices.map((o) =>
        o.id === office.id ? { ...o, active: o.active === false } : o
      );
      await saveZrOffices(nextList);
      await onRefresh();
      showToast('success', office.active !== false ? 'تم تعطيل المكتب' : 'تم تفعيل المكتب');
    } catch {
      showToast('error', 'تعذر تحديث حالة المكتب');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmDeleteOffice = async () => {
    if (!deleteOfficeTarget) return;
    setBusy(true);
    try {
      const nextList = offices.filter((o) => o.id !== deleteOfficeTarget.id);
      await saveZrOffices(nextList);
      await onRefresh();
      setDeleteOfficeTarget(null);
      showToast('success', 'تم حذف المكتب بنجاح');
    } catch {
      showToast('error', 'تعذر حذف المكتب');
    } finally {
      setBusy(false);
    }
  };

  const handleImportMissingDefaults = async () => {
    setBusy(true);
    try {
      const existingIds = new Set(offices.map((o) => o.id));
      const existingKeys = new Set(
        offices.map((o) => `${o.wilaya_code}|${normalizeLocationText(o.commune)}|${normalizeLocationText(o.name)}`)
      );
      const additions = DEFAULT_ZR_OFFICES.filter(
        (d) =>
          !existingIds.has(d.id) &&
          !existingKeys.has(`${d.wilaya_code}|${normalizeLocationText(d.commune)}|${normalizeLocationText(d.name)}`)
      );
      if (additions.length === 0) {
        showToast('info', 'كل مكاتب ZR EXPRESS الافتراضية مضافة بالفعل');
        return;
      }
      await saveZrOffices([...offices, ...additions]);
      await onRefresh();
      showToast('success', `تمت إضافة ${additions.length} مكتب افتراضي`);
    } catch {
      showToast('error', 'تعذر استيراد المكاتب الافتراضية');
    } finally {
      setBusy(false);
    }
  };

  const exportOfficesCsv = () => {
    const esc = (v: string) => `"${(v || '').replace(/"/g, '""')}"`;
    const lines = ['wilaya_code,commune,name,address,phone,active'];
    for (const o of offices) {
      lines.push(
        `${o.wilaya_code},${esc(o.commune)},${esc(o.name)},${esc(o.address || '')},${esc(o.phone || '')},${o.active !== false}`
      );
    }
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'zr-express-offices.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const importOfficesCsv = async (file: File | undefined) => {
    if (!file) return;
    setBusy(true);
    try {
      const text = await file.text();
      const lines = text.split(/\r?\n/).slice(1).filter((l) => l.trim());
      const parsed: ZrOffice[] = [];
      for (let i = 0; i < lines.length; i++) {
        const cols = lines[i].match(/("([^"]|"")*"|[^,]*)/g)?.filter((_, idx) => idx % 2 === 0) || [];
        if (cols.length < 3) continue;
        const clean = (s: string) => s.replace(/^"|"$/g, '').replace(/""/g, '"').trim();
        const wCode = Number(clean(cols[0]));
        const commune = clean(cols[1]);
        const name = clean(cols[2]);
        const address = cols[3] ? clean(cols[3]) : '';
        const phone = cols[4] ? clean(cols[4]) : '';
        const active = cols[5] ? clean(cols[5]).toLowerCase() !== 'false' : true;
        if (!wCode || Number.isNaN(wCode) || !commune || !name) continue;
        parsed.push({
          id: `zr-csv-${wCode}-${i}-${Date.now().toString(36)}`,
          wilaya_code: wCode,
          commune,
          name,
          address,
          phone,
          active,
        });
      }
      if (parsed.length === 0) {
        showToast('error', 'لم يتم العثور على مكاتب صالحة في الملف');
        return;
      }
      await saveZrOffices(parsed);
      await onRefresh();
      showToast('success', `تم استيراد ${parsed.length} مكتب ZR EXPRESS`);
    } catch {
      showToast('error', 'تعذر قراءة ملف CSV');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div dir="rtl" className="space-y-4">
      {/* Page Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-arabic text-xl font-bold text-[#1B5870] flex items-center gap-2">
          <Truck className="h-5 w-5 text-[#00AEEF]" />
          <span>إدارة توصيل ZR EXPRESS والولايات والمكاتب</span>
        </h2>

        <div className="inline-flex rounded-xl bg-white border border-slate-200 p-1 gap-1">
          <button
            type="button"
            onClick={() => setActiveTab('rates')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-arabic text-xs transition cursor-pointer ${
              activeTab === 'rates'
                ? 'bg-[#00AEEF] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Truck className="h-3.5 w-3.5" />
            <span>طرق وأسعار التوصيل ({rates.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('offices')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 font-arabic text-xs transition cursor-pointer ${
              activeTab === 'offices'
                ? 'bg-[#00AEEF] text-white shadow-xs'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Building2 className="h-3.5 w-3.5" />
            <span>مكاتب ZR EXPRESS ({offices.length})</span>
          </button>
        </div>
      </div>

      {activeTab === 'rates' ? (
        <>
          {/* CSV Actions + Filter Pills */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'all', label: 'الكل' },
                  { id: 'both', label: 'المنزل والمكتب' },
                  { id: 'home_only', label: 'للمنزل فقط' },
                  { id: 'desk_only', label: 'للمكتب فقط' },
                  { id: 'disabled', label: 'معطلة' },
                ] as const
              ).map((pill) => (
                <button
                  key={pill.id}
                  type="button"
                  onClick={() => setModeFilter(pill.id)}
                  className={`rounded-xl px-3 py-1.5 font-arabic text-xs border transition cursor-pointer ${
                    modeFilter === pill.id
                      ? 'border-[#00AEEF] bg-[#EBF7FD] text-[#1B5870] font-bold'
                      : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={csvRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  importCsv(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => csvRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-xs text-slate-700 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>استيراد CSV</span>
              </button>
              <button
                type="button"
                onClick={exportCsv}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-xs text-slate-700 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>تصدير CSV</span>
              </button>
            </div>
          </div>

          {/* Region shortcuts + Uniform price + Uniform delivery mode */}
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
              <NumberInput min={0} value={bulkHome} onValueChange={(v) => setBulkHome(v ?? 0)} className="w-24 rounded-lg border border-slate-200 px-2.5 py-1.5 font-latin text-xs" />
              <label className="font-arabic text-xs text-slate-600">للمكتب:</label>
              <NumberInput min={0} value={bulkDesk} onValueChange={(v) => setBulkDesk(v ?? 0)} className="w-24 rounded-lg border border-slate-200 px-2.5 py-1.5 font-latin text-xs" />
              <button
                type="button"
                disabled={busy || selected.length === 0}
                onClick={applyUniform}
                className="rounded-xl bg-[#00AEEF] px-4 py-1.5 font-arabic text-xs text-white disabled:opacity-50 cursor-pointer"
              >
                تطبيق سعر موحّد ({selected.length})
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
              <label className="font-arabic text-xs text-slate-600">طريقة التوصيل للولايات المحددة:</label>
              <select
                value={bulkMode}
                onChange={(e) => setBulkMode(e.target.value as WilayaDeliveryMode)}
                className="rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 font-arabic text-xs text-slate-800"
              >
                <option value="both">{WILAYA_DELIVERY_MODE_LABELS.both}</option>
                <option value="home_only">{WILAYA_DELIVERY_MODE_LABELS.home_only}</option>
                <option value="desk_only">{WILAYA_DELIVERY_MODE_LABELS.desk_only}</option>
              </select>
              <button
                type="button"
                disabled={busy || selected.length === 0}
                onClick={applyBulkDeliveryMode}
                className="rounded-xl bg-[#1B5870] px-4 py-1.5 font-arabic text-xs text-white disabled:opacity-50 cursor-pointer"
              >
                تطبيق طريقة التوصيل ({selected.length})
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

          {/* Wilayas Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {filteredRates.map((r) => {
              const isSel = selected.includes(r.wilaya_code);
              const mode = resolveWilayaDeliveryMode(settings, r.wilaya_code);
              const officeStats = officeCountByWilaya.get(Number(r.wilaya_code)) || { total: 0, active: 0 };
              const homeDisabledByMode = mode === 'desk_only';
              const deskDisabledByMode = mode === 'home_only';

              return (
                <div
                  key={r.wilaya_code}
                  className={`rounded-2xl bg-white border p-3 space-y-2.5 ${
                    !r.enabled
                      ? 'border-slate-200 opacity-65'
                      : isSel
                        ? 'border-[#00AEEF] ring-1 ring-[#00AEEF]/30'
                        : 'border-slate-200'
                  }`}
                >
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
                      <span>{r.wilaya_code} - {r.wilaya_name}</span>
                    </label>
                    <label className="inline-flex items-center gap-1.5 font-arabic text-[10px] text-slate-500 cursor-pointer">
                      <span>{r.enabled ? 'مفعلة' : 'معطلة'}</span>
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
                    </label>
                  </div>

                  {/* Delivery Mode Selector */}
                  <div>
                    <span className="block font-arabic text-[10px] text-slate-400 mb-1">
                      طريقة التوصيل المتاحة لهذه الولاية
                    </span>
                    <div className="grid grid-cols-3 gap-1">
                      {(
                        [
                          { key: 'both', label: 'الاثنين', icon: Truck },
                          { key: 'home_only', label: 'منزل فقط', icon: Home },
                          { key: 'desk_only', label: 'مكتب فقط', icon: Building2 },
                        ] as const
                      ).map((opt) => {
                        const Icon = opt.icon;
                        const active = mode === opt.key;
                        return (
                          <button
                            key={opt.key}
                            type="button"
                            disabled={busy}
                            onClick={() => handleSingleModeChange(r.wilaya_code, opt.key)}
                            className={`flex items-center justify-center gap-1 rounded-lg border px-1.5 py-1.5 font-arabic text-[10.5px] transition cursor-pointer ${
                              active
                                ? 'border-[#00AEEF] bg-[#EBF7FD] text-[#1B5870] font-bold'
                                : 'border-slate-200 bg-slate-50 text-slate-600 hover:bg-slate-100'
                            }`}
                          >
                            <Icon className="h-3 w-3 shrink-0" />
                            <span>{opt.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div className={homeDisabledByMode ? 'opacity-45' : ''}>
                      <span className="block font-arabic text-[10px] text-slate-400 mb-0.5">
                        للمنزل (DA) {homeDisabledByMode ? '· غير متاح' : ''}
                      </span>
                      <NumberInput
                        min={0}
                        value={r.home_price}
                        onCommit={async (v) => {
                          if (v !== r.home_price) {
                            await updateDeliveryRate({ ...r, home_price: v });
                            await onRefresh();
                            showToast('success', `تم حفظ سعر ${r.wilaya_name}`);
                          }
                        }}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1 font-latin text-xs"
                      />
                    </div>
                    <div className={deskDisabledByMode ? 'opacity-45' : ''}>
                      <span className="block font-arabic text-[10px] text-slate-400 mb-0.5">
                        للمكتب (DA) {deskDisabledByMode ? '· غير متاح' : ''}
                      </span>
                      <NumberInput
                        min={0}
                        value={r.desk_price}
                        onCommit={async (v) => {
                          if (v !== r.desk_price) {
                            await updateDeliveryRate({ ...r, desk_price: v });
                            await onRefresh();
                            showToast('success', `تم حفظ سعر ${r.wilaya_name}`);
                          }
                        }}
                        className="w-full rounded-lg border border-slate-200 px-2 py-1 font-latin text-xs"
                      />
                    </div>
                  </div>

                  {/* Quick link to manage offices in this wilaya */}
                  <div className="pt-1 border-t border-slate-100 flex items-center justify-between">
                    <span className="font-arabic text-[10.5px] text-slate-500">
                      مكاتب ZR المتاحة: <strong className="font-latin text-[#1B5870]">{officeStats.active}</strong>
                      {officeStats.total > officeStats.active && (
                        <span className="text-slate-400"> ({officeStats.total} إجمالي)</span>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        setOfficeWilayaFilter(String(r.wilaya_code));
                        setActiveTab('offices');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-[#F0F9FE] px-2 py-1 font-arabic text-[10.5px] text-[#00AEEF] hover:bg-[#E0F2FE] cursor-pointer"
                    >
                      <Building2 className="h-3 w-3" />
                      <span>إدارة المكاتب</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      ) : (
        /* TAB 2: ZR EXPRESS OFFICES BY WILAYA & COMMUNE */
        <>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openAddOffice}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs text-white shadow-xs hover:brightness-105 cursor-pointer"
              >
                <Plus className="h-4 w-4" />
                <span>إضافة مكتب ZR EXPRESS</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleImportMissingDefaults}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#8ED8F8] bg-[#EBF7FD] px-3.5 py-2 font-arabic text-xs text-[#1B5870] hover:bg-[#DCF1FC] disabled:opacity-50 cursor-pointer"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>إضافة المكاتب الافتراضية</span>
              </button>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={officesCsvRef}
                type="file"
                accept=".csv"
                className="hidden"
                onChange={(e) => {
                  importOfficesCsv(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <button
                type="button"
                onClick={() => officesCsvRef.current?.click()}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-xs text-slate-700 cursor-pointer"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>استيراد CSV</span>
              </button>
              <button
                type="button"
                onClick={exportOfficesCsv}
                className="inline-flex items-center gap-1 rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-xs text-slate-700 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>تصدير CSV</span>
              </button>
            </div>
          </div>

          {/* Offices Filters */}
          <div className="rounded-2xl bg-white border border-slate-200 p-3 grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div>
              <label className="block font-arabic text-[11px] text-slate-500 mb-1">الولاية</label>
              <select
                value={officeWilayaFilter}
                onChange={(e) => setOfficeWilayaFilter(e.target.value)}
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-arabic text-xs text-slate-900"
              >
                <option value="all">كل الولايات ({offices.length} مكتب)</option>
                {rates.map((r) => {
                  const cnt = officeCountByWilaya.get(Number(r.wilaya_code))?.total || 0;
                  return (
                    <option key={r.wilaya_code} value={String(r.wilaya_code)}>
                      {r.wilaya_code} - {r.wilaya_name} ({cnt})
                    </option>
                  );
                })}
              </select>
            </div>

            <div>
              <label className="block font-arabic text-[11px] text-slate-500 mb-1">الحالة</label>
              <select
                value={officeStatusFilter}
                onChange={(e) => setOfficeStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-arabic text-xs text-slate-900"
              >
                <option value="all">الكل</option>
                <option value="active">نشط فقط</option>
                <option value="inactive">معطل فقط</option>
              </select>
            </div>

            <div>
              <label className="block font-arabic text-[11px] text-slate-500 mb-1">بحث</label>
              <div className="relative">
                <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={officeSearch}
                  onChange={(e) => setOfficeSearch(e.target.value)}
                  placeholder="ابحث باسم المكتب أو البلدية أو العنوان..."
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white pr-9 pl-3 py-1.5 font-arabic text-xs text-slate-900"
                />
              </div>
            </div>
          </div>

          {/* Offices List */}
          <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
            {filteredOffices.length === 0 ? (
              <div className="py-12 text-center space-y-2">
                <p className="font-arabic text-sm text-slate-400">
                  لا توجد مكاتب ZR EXPRESS مطابقة للبحث الحالي
                </p>
                <button
                  type="button"
                  onClick={openAddOffice}
                  className="inline-flex items-center gap-1 rounded-xl bg-[#00AEEF] px-4 py-2 font-arabic text-xs text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>إضافة مكتب لهذه الولاية</span>
                </button>
              </div>
            ) : (
              <table className="w-full text-right text-sm">
                <thead className="bg-slate-50 text-slate-600 font-arabic text-xs">
                  <tr>
                    <th className="p-3">الولاية</th>
                    <th className="p-3">البلدية</th>
                    <th className="p-3">اسم المكتب</th>
                    <th className="p-3">العنوان والهاتف</th>
                    <th className="p-3 text-center">مفعل</th>
                    <th className="p-3 text-center">إجراءات</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredOffices.map((office) => (
                    <tr
                      key={office.id}
                      className={`hover:bg-[#F7FBFE] ${office.active === false ? 'opacity-55' : ''}`}
                    >
                      <td className="p-3 font-arabic text-xs text-slate-600 whitespace-nowrap">
                        {office.wilaya_code} - {wilayaNameMap.get(Number(office.wilaya_code)) || ''}
                      </td>
                      <td className="p-3 font-arabic text-xs font-bold text-[#1B5870] whitespace-nowrap">
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3 w-3 text-[#00AEEF]" />
                          <span>{office.commune}</span>
                        </span>
                      </td>
                      <td className="p-3 font-arabic text-xs font-bold text-slate-900">
                        {office.name}
                      </td>
                      <td className="p-3 text-xs text-slate-600">
                        {office.address && <p className="font-arabic">{office.address}</p>}
                        {office.phone && (
                          <p dir="ltr" className="font-latin text-[11px] text-[#00AEEF] text-right inline-flex items-center gap-1">
                            <Phone className="h-3 w-3" />
                            <span>{office.phone}</span>
                          </p>
                        )}
                        {!office.address && !office.phone && <span className="text-slate-300">—</span>}
                      </td>
                      <td className="p-3 text-center">
                        <input
                          type="checkbox"
                          checked={office.active !== false}
                          disabled={busy}
                          onChange={() => handleToggleOfficeActive(office)}
                          className="h-4 w-4 accent-[#2DBE3C] cursor-pointer"
                          aria-label="تفعيل المكتب"
                        />
                      </td>
                      <td className="p-3">
                        <div className="flex items-center justify-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditOffice(office)}
                            aria-label="تعديل"
                            className="rounded-lg bg-slate-100 p-1.5 text-slate-700 hover:bg-[#EBF7FD] hover:text-[#00AEEF] cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteOfficeTarget(office)}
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
        </>
      )}

      {/* Add / Edit Office Modal */}
      {officeFormOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
          onClick={() => setOfficeFormOpen(false)}
        >
          <form
            dir="rtl"
            onSubmit={handleSaveOffice}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-2xl bg-white p-5 shadow-2xl border border-slate-200 space-y-3.5"
          >
            <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
              <h3 className="font-arabic text-base font-bold text-[#1B5870] flex items-center gap-1.5">
                <Building2 className="h-4 w-4 text-[#00AEEF]" />
                <span>{editingOffice ? 'تعديل مكتب ZR EXPRESS' : 'إضافة مكتب ZR EXPRESS جديد'}</span>
              </h3>
              <button
                type="button"
                onClick={() => setOfficeFormOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div>
              <label className="block font-arabic text-xs text-slate-600 mb-1">
                الولاية <span className="text-red-500">*</span>
              </label>
              <select
                value={formWilaya}
                onChange={(e) => {
                  setFormWilaya(Number(e.target.value));
                  setFormCommune('');
                }}
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-arabic text-xs text-slate-900"
              >
                {rates.map((r) => (
                  <option key={r.wilaya_code} value={r.wilaya_code}>
                    {r.wilaya_code} - {r.wilaya_name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block font-arabic text-xs text-slate-600 mb-1">
                البلدية <span className="text-red-500">*</span>
              </label>
              {formCommunesList.length > 0 && (
                <select
                  value={
                    formCommunesList.some((c) => (c.name_ar || c.name) === formCommune)
                      ? formCommune
                      : ''
                  }
                  onChange={(e) => {
                    if (e.target.value) setFormCommune(e.target.value);
                  }}
                  className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 font-arabic text-xs text-slate-900 mb-1.5"
                >
                  <option value="">
                    {formCommunesLoading ? 'جاري تحميل البلديات...' : 'اختر البلدية من القائمة...'}
                  </option>
                  {formCommunesList.map((c) => {
                    const label = c.name_ar || c.name;
                    return (
                      <option key={c.id} value={label}>
                        {label}{c.name && c.name_ar ? ` (${c.name})` : ''}
                      </option>
                    );
                  })}
                </select>
              )}
              <input
                type="text"
                required
                value={formCommune}
                onChange={(e) => setFormCommune(e.target.value)}
                placeholder="أو اكتب اسم البلدية (مثال: باب الزوار)"
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-arabic text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block font-arabic text-xs text-slate-600 mb-1">
                اسم المكتب / الوكالة <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                required
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                placeholder="مثال: مكتب باب الزوار"
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-arabic text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block font-arabic text-xs text-slate-600 mb-1">
                العنوان / المعلم القريب (اختياري)
              </label>
              <input
                type="text"
                value={formAddress}
                onChange={(e) => setFormAddress(e.target.value)}
                placeholder="مثال: حي 5 جويلية قرب الجامعة"
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-arabic text-sm text-slate-900"
              />
            </div>

            <div>
              <label className="block font-arabic text-xs text-slate-600 mb-1">
                رقم هاتف المكتب (اختياري)
              </label>
              <input
                type="text"
                dir="ltr"
                value={formPhone}
                onChange={(e) => setFormPhone(e.target.value)}
                placeholder="05XXXXXXXX"
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-latin text-sm text-slate-900 text-left"
              />
            </div>

            <label className="flex items-center gap-2 font-arabic text-xs text-slate-700 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={formActive}
                onChange={(e) => setFormActive(e.target.checked)}
                className="h-4 w-4 accent-[#2DBE3C]"
              />
              <span>المكتب متاح حالياً لاستلام الطرود (Stop Desk)</span>
            </label>

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setOfficeFormOpen(false)}
                className="rounded-xl border border-slate-200 px-4 py-2 font-arabic text-xs text-slate-600 cursor-pointer"
              >
                إلغاء
              </button>
              <button
                type="submit"
                disabled={savingOffice}
                className="rounded-xl bg-[#00AEEF] px-5 py-2 font-arabic text-xs text-white disabled:opacity-50 cursor-pointer"
              >
                {savingOffice ? 'جاري الحفظ...' : 'حفظ'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteOfficeTarget)}
        title="حذف مكتب ZR EXPRESS"
        message={`هل أنت متأكد من حذف "${deleteOfficeTarget?.name || ''}"؟`}
        confirmLabel="حذف"
        cancelLabel="إلغاء"
        danger
        onConfirm={handleConfirmDeleteOffice}
        onCancel={() => setDeleteOfficeTarget(null)}
      />
    </div>
  );
}
