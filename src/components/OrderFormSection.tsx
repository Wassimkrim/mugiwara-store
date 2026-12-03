import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { m } from 'motion/react';
import {
  AlertCircle,
  Banknote,
  Building2,
  Check,
  CheckCircle2,
  Loader2,
  MapPin,
  Minus,
  Phone,
  Plus,
  Search,
  Tag,
  Truck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext';
import {
  WILAYA_DELIVERY_MODE_LABELS,
  doesOfficeMatchCommune,
  getAllZrOffices,
  getWilayaOffices,
  normalizeLocationText,
  resolveWilayaDeliveryMode,
} from '../data/zrOfficesData';
import { fetchEnabledWilayas } from '../services/delivery';
import { fetchCommunesByWilaya, type CommuneItem } from '../services/communes';
import { checkCouponRpc, submitOrderRpc, type CheckCouponResult } from '../services/storeService';
import { notifyOrderTelegram } from '../services/telegramService';
import type { DeliveryRate, DeliveryType, OrderItemPayload, ZrOffice } from '../types/store';
import CommuneCombobox from './CommuneCombobox';

interface OrderFormSectionProps {
  items: OrderItemPayload[];
  allowQtyEdit?: boolean;
  isCustom?: boolean;
  hideDelivery?: boolean;
  customDesignUrls?: string[];
  extraNotesPrefix?: string;
  onSuccessClearCart?: () => void;
  onClose?: () => void;
  validateBeforeSubmit?: () => string | null;
  uploadPending?: boolean;
  submitBlocked?: boolean;
  secondaryAction?: React.ReactNode;
}

const ALGERIAN_PHONE_REGEX = /^0[567]\d{8}$/;

export default function OrderFormSection({
  items: initialItems,
  allowQtyEdit = false,
  isCustom = false,
  hideDelivery = false,
  customDesignUrls = [],
  extraNotesPrefix = '',
  onSuccessClearCart,
  onClose,
  validateBeforeSubmit,
  uploadPending = false,
  submitBlocked = false,
  secondaryAction,
}: OrderFormSectionProps) {
  const { deliveryRates, settings } = useStore();
  const currency = settings.currency_label || 'DA';
  const freeThreshold = settings.free_delivery_threshold?.amount || 0;

  const [singleQty, setSingleQty] = useState(initialItems[0]?.qty || 1);
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('');
  const [wilayasList, setWilayasList] = useState<DeliveryRate[]>(deliveryRates);
  const [wilayaCode, setWilayaCode] = useState<number | null>(null);
  const [commune, setCommune] = useState('');
  const [communes, setCommunes] = useState<CommuneItem[]>([]);
  const [communesLoading, setCommunesLoading] = useState(false);
  const [communesError, setCommunesError] = useState<{ message: string; code?: string } | null>(null);
  const [deliveryType, setDeliveryType] = useState<DeliveryType>('home');
  const [selectedOfficeId, setSelectedOfficeId] = useState<string | null>(null);
  const [manualDeskMode, setManualDeskMode] = useState(false);
  const [deskName, setDeskName] = useState('');
  const [officesModalOpen, setOfficesModalOpen] = useState(false);
  const [officesModalQuery, setOfficesModalQuery] = useState('');
  const [address, setAddress] = useState('');
  const [notes, setNotes] = useState('');
  const [couponInput, setCouponInput] = useState('');
  const [couponLoading, setCouponLoading] = useState(false);
  const [couponError, setCouponError] = useState<string | null>(null);
  const [appliedCoupon, setAppliedCoupon] = useState<CheckCouponResult | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successOrderNum, setSuccessOrderNum] = useState<string | null>(null);
  const [isDemoOrder, setIsDemoOrder] = useState(false);

  useEffect(() => {
    if (deliveryRates.length > 0) {
      setWilayasList(deliveryRates);
      return;
    }
    let active = true;
    fetchEnabledWilayas().then((res) => {
      if (active && res.rates.length > 0) {
        setWilayasList(res.rates);
      }
    });
    return () => {
      active = false;
    };
  }, [deliveryRates]);

  const effectiveItems = useMemo(() => {
    if (allowQtyEdit && initialItems.length === 1) {
      return [{ ...initialItems[0], qty: singleQty }];
    }
    return initialItems;
  }, [allowQtyEdit, initialItems, singleQty]);

  const subtotal = useMemo(() => {
    return effectiveItems.reduce((sum, i) => sum + (i.price || 0) * i.qty, 0);
  }, [effectiveItems]);

  // Re-validate applied coupon whenever subtotal changes
  useEffect(() => {
    if (!appliedCoupon?.valid) return;
    let active = true;
    checkCouponRpc(appliedCoupon.code, subtotal).then((res) => {
      if (!active) return;
      if (res.valid) {
        setAppliedCoupon(res);
        setCouponError(null);
      } else {
        setAppliedCoupon(null);
        setCouponError(res.message || 'كود الخصم غير صالح');
      }
    });
    return () => {
      active = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [subtotal]);

  const enabledRates = useMemo(
    () => wilayasList.filter((r) => r.enabled),
    [wilayasList]
  );

  const selectedRate = useMemo(
    () => (wilayaCode !== null ? enabledRates.find((r) => Number(r.wilaya_code) === Number(wilayaCode)) : undefined),
    [enabledRates, wilayaCode]
  );

  const wilayaDeliveryMode = useMemo(
    () => resolveWilayaDeliveryMode(settings, wilayaCode),
    [settings, wilayaCode]
  );

  const wilayaOffices = useMemo(
    () => getWilayaOffices(settings, wilayaCode, true),
    [settings, wilayaCode]
  );

  const sortedWilayaOffices = useMemo(() => {
    if (wilayaOffices.length === 0) return [];
    if (deliveryType !== 'home' || !commune) return wilayaOffices;
    const matching: ZrOffice[] = [];
    const others: ZrOffice[] = [];
    for (const office of wilayaOffices) {
      if (doesOfficeMatchCommune(office, commune, communes)) {
        matching.push(office);
      } else {
        others.push(office);
      }
    }
    return [...matching, ...others];
  }, [wilayaOffices, deliveryType, commune, communes]);

  const formatOfficeLabel = (office: ZrOffice) =>
    `${office.name} — ${office.commune}${office.address ? ` (${office.address})` : ''}`;

  const rawDeliveryFee = selectedRate
    ? deliveryType === 'home'
      ? selectedRate.home_price
      : selectedRate.desk_price
    : 0;

  const isFreeDelivery =
    (!isCustom && freeThreshold > 0 && subtotal >= freeThreshold) ||
    Boolean(appliedCoupon?.valid && appliedCoupon.free_shipping);
  const deliveryFee = isFreeDelivery ? 0 : rawDeliveryFee;
  const couponDiscount = !isCustom && appliedCoupon?.valid ? appliedCoupon.discount : 0;
  const estimatedTotal = Math.max(0, subtotal - couponDiscount) + deliveryFee;

  const handleApplyCoupon = async () => {
    if (couponLoading) return;
    const clean = couponInput.trim().toUpperCase();
    if (!clean) {
      setCouponError('يرجى إدخال كود الخصم');
      return;
    }
    setCouponLoading(true);
    setCouponError(null);
    try {
      const res = await checkCouponRpc(clean, subtotal);
      if (res.valid) {
        setAppliedCoupon(res);
        setCouponInput(res.code);
      } else {
        setAppliedCoupon(null);
        setCouponError(res.message || 'كود الخصم غير صالح أو منتهي');
      }
    } finally {
      setCouponLoading(false);
    }
  };

  useEffect(() => {
    if (hideDelivery || wilayaCode === null || deliveryType !== 'home') {
      setCommunes([]);
      setCommunesError(null);
      setCommunesLoading(false);
      return;
    }
    let active = true;
    setCommunesLoading(true);
    setCommunesError(null);
    fetchCommunesByWilaya(wilayaCode)
      .then((res) => {
        if (!active) return;
        setCommunes(res.communes);
        setCommunesError(res.error);
      })
      .finally(() => {
        if (active) setCommunesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [wilayaCode, deliveryType]);

  useEffect(() => {
    if (wilayaDeliveryMode === 'home_only' && deliveryType !== 'home') {
      setDeliveryType('home');
    } else if (wilayaDeliveryMode === 'desk_only' && deliveryType !== 'desk') {
      setDeliveryType('desk');
      setCommune('');
    }
  }, [wilayaDeliveryMode, deliveryType]);

  const selectedOfficeIdRef = useRef<string | null>(selectedOfficeId);
  selectedOfficeIdRef.current = selectedOfficeId;

  // Auto-select matching ZR EXPRESS office when wilaya/commune changes
  useEffect(() => {
    if (wilayaOffices.length === 0 || manualDeskMode) return;

    const communeMatch = commune
      ? wilayaOffices.find((o) => doesOfficeMatchCommune(o, commune, communes))
      : undefined;

    if (communeMatch) {
      setSelectedOfficeId(communeMatch.id);
      setDeskName(formatOfficeLabel(communeMatch));
      return;
    }

    const currentId = selectedOfficeIdRef.current;
    const currentStillValid = currentId
      ? wilayaOffices.find((o) => o.id === currentId)
      : undefined;

    if (currentStillValid) return;

    if (wilayaOffices.length === 1) {
      setSelectedOfficeId(wilayaOffices[0].id);
      setDeskName(formatOfficeLabel(wilayaOffices[0]));
    } else {
      setSelectedOfficeId(null);
      setDeskName('');
    }
  }, [wilayaCode, wilayaOffices, commune, communes, manualDeskMode]);

  const allActiveOfficesByWilaya = useMemo(() => {
    const q = normalizeLocationText(officesModalQuery);
    const activeAll = getAllZrOffices(settings).filter((o) => o.active !== false);
    const enabledCodes = new Set(enabledRates.map((r) => Number(r.wilaya_code)));

    return enabledRates
      .map((rate) => {
        const mode = resolveWilayaDeliveryMode(settings, rate.wilaya_code);
        const wOffices = activeAll.filter((o) => Number(o.wilaya_code) === Number(rate.wilaya_code));
        return { rate, mode, offices: wOffices };
      })
      .filter((entry) => {
        if (!enabledCodes.has(Number(entry.rate.wilaya_code))) return false;
        if (!q) return true;
        const wilayaMatch =
          normalizeLocationText(entry.rate.wilaya_name).includes(q) ||
          String(entry.rate.wilaya_code).includes(q);
        if (wilayaMatch) return true;
        return entry.offices.some(
          (o) =>
            normalizeLocationText(o.name).includes(q) ||
            normalizeLocationText(o.commune).includes(q) ||
            normalizeLocationText(o.address || '').includes(q)
        );
      });
  }, [settings, enabledRates, officesModalQuery]);

  const handleWilayaChange = (rawVal: string) => {
    const nextCode = rawVal ? Number(rawVal) : null;
    setWilayaCode(nextCode);
    setCommune('');
    setCommunes([]);
    setCommunesError(null);
    setSelectedOfficeId(null);
    setManualDeskMode(false);
    setDeskName('');
    if (nextCode !== null) {
      const nextMode = resolveWilayaDeliveryMode(settings, nextCode);
      if (nextMode === 'home_only') setDeliveryType('home');
      else if (nextMode === 'desk_only') setDeliveryType('desk');
    }
  };

  const handleSelectDirectoryOffice = (rate: DeliveryRate, office: ZrOffice) => {
    const mode = resolveWilayaDeliveryMode(settings, rate.wilaya_code);
    setWilayaCode(rate.wilaya_code);
    if (mode !== 'home_only') {
      setDeliveryType('desk');
      setCommune('');
    } else {
      setDeliveryType('home');
      setCommune(office.commune);
    }
    setManualDeskMode(false);
    setSelectedOfficeId(office.id);
    setDeskName(formatOfficeLabel(office));
    setOfficesModalOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting || uploadPending) return;
    setErrorMsg(null);

    if (validateBeforeSubmit) {
      const customErr = validateBeforeSubmit();
      if (customErr) {
        setErrorMsg(customErr);
        return;
      }
    }

    const cleanName = customerName.trim();
    const cleanPhone = phone.replace(/\s+/g, '').trim();
    const selectedOffice = selectedOfficeId
      ? wilayaOffices.find((o) => o.id === selectedOfficeId)
      : undefined;
    const finalCommune =
      deliveryType === 'desk'
        ? selectedOffice?.commune || deskName.trim() || selectedRate?.wilaya_name || 'مكتب ZR EXPRESS'
        : commune.trim();

    if (cleanName.length < 3) {
      setErrorMsg('يرجى إدخال الاسم الكامل (3 أحرف على الأقل).');
      return;
    }
    if (!ALGERIAN_PHONE_REGEX.test(cleanPhone)) {
      setErrorMsg('رقم الهاتف غير صحيح. يجب أن يبدأ بـ 05 أو 06 أو 07 ويتكون من 10 أرقام.');
      return;
    }
    if (!hideDelivery) {
      if (wilayaCode === null || !selectedRate) {
        setErrorMsg('يرجى اختيار الولاية.');
        return;
      }
      if (deliveryType === 'home' && !finalCommune) {
        setErrorMsg('يرجى اختيار أو كتابة البلدية.');
        return;
      }
      if (deliveryType === 'home' && address.trim().length < 4) {
        setErrorMsg('يرجى إدخال العنوان الكامل للتوصيل إلى المنزل.');
        return;
      }
      if (deliveryType === 'desk' && deskName.trim().length < 2) {
        setErrorMsg(
          wilayaOffices.length > 0 && !manualDeskMode
            ? 'يرجى اختيار مكتب ZR EXPRESS المتاح.'
            : 'يرجى كتابة اسم مكتب أو وكالة ZR EXPRESS.'
        );
        return;
      }
    }

    const fallbackWilayaCode = Number(
      enabledRates[0]?.wilaya_code ?? wilayasList[0]?.wilaya_code ?? 16
    );

    setSubmitting(true);
    try {
      const combinedNotes = [extraNotesPrefix, notes.trim()].filter(Boolean).join(' | ');
      const result = await submitOrderRpc({
        customer_name: cleanName,
        phone: cleanPhone,
        wilaya_code: hideDelivery ? fallbackWilayaCode : Number(selectedRate!.wilaya_code),
        commune: hideDelivery ? 'غير محدد' : finalCommune,
        address: hideDelivery
          ? 'طلب مخصص — بدون بيانات توصيل'
          : deliveryType === 'home'
            ? address.trim()
            : deskName.trim(),
        delivery_type: hideDelivery ? 'home' : deliveryType,
        desk_name: !hideDelivery && deliveryType === 'desk' ? deskName.trim() : undefined,
        notes: combinedNotes || undefined,
        coupon_code: appliedCoupon?.valid ? appliedCoupon.code : undefined,
        items: isCustom
          ? []
          : (effectiveItems.map((i) =>
              i.kind === 'puzzle'
                ? {
                    kind: 'puzzle' as const,
                    cells: i.cells,
                  }
                : {
                    product_id: i.product_id,
                    qty: i.qty,
                    ...(i.color ? { color: i.color } : {}),
                    ...(i.type_id ? { type_id: i.type_id } : {}),
                    ...(i.size ? { size: i.size } : {}),
                  }
            ) as unknown as OrderItemPayload[]),
        is_custom: isCustom,
        custom_design_urls: customDesignUrls.length > 0 ? customDesignUrls : undefined,
      });

      setSuccessOrderNum(result.order_number);
      setIsDemoOrder(Boolean(result.demo));
      onSuccessClearCart?.();

      if (!result.demo && settings.telegram_notifications_enabled !== false) {
        void notifyOrderTelegram({
          order_number: result.order_number,
          customer_name: cleanName,
          phone: cleanPhone,
          wilaya_code: hideDelivery ? fallbackWilayaCode : Number(selectedRate!.wilaya_code),
          wilaya_name: hideDelivery ? undefined : selectedRate?.wilaya_name,
          commune: hideDelivery ? undefined : finalCommune,
          address: hideDelivery
            ? undefined
            : deliveryType === 'home'
              ? address.trim()
              : deskName.trim(),
          delivery_type: hideDelivery ? 'home' : deliveryType,
          desk_name: !hideDelivery && deliveryType === 'desk' ? deskName.trim() : undefined,
          hide_delivery: hideDelivery,
          notes: combinedNotes || undefined,
          coupon_code: appliedCoupon?.valid ? appliedCoupon.code : undefined,
          discount: couponDiscount,
          subtotal,
          delivery_fee: hideDelivery ? 0 : deliveryFee,
          total: hideDelivery ? subtotal : estimatedTotal,
          currency,
          is_custom: isCustom,
          custom_design_count: customDesignUrls.length,
          items: effectiveItems,
        });
      }

      try {
        void import('canvas-confetti')
          .then(({ default: fireConfetti }) => {
            fireConfetti({
              particleCount: 80,
              spread: 70,
              origin: { y: 0.6 },
            });
          })
          .catch(() => {});
      } catch {
        // ignore confetti error in reduced environments
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'حدث خطأ أثناء تسجيل الطلب.');
    } finally {
      setSubmitting(false);
    }
  };

  if (successOrderNum) {
    return (
      <m.div
        dir="rtl"
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="flex flex-col items-center text-center py-6 px-4"
      >
        <m.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 16 }}
          className="flex h-20 w-20 items-center justify-center rounded-full bg-[#2DBE3C]/15 text-[#2DBE3C] mb-4"
        >
          <CheckCircle2 className="h-12 w-12" />
        </m.div>

        <h3 className="font-arabic text-2xl text-slate-900">
          تم تسجيل طلبك بنجاح!
        </h3>
        <p className="font-arabic text-sm text-slate-600 mt-2 max-w-sm">
          شكراً لتعاملك مع <span className="font-latin text-[#00AEEF]">{settings.store_name || 'MUGIWARA STORE'}</span>.{' '}
          {hideDelivery || isCustom
            ? 'سنتصل بك قريباً لتأكيد تفاصيل طلبك المخصص.'
            : 'سنتصل بك قريباً لتأكيد طلبك وشحنه عبر ZR EXPRESS.'}
        </p>

        <div className="mt-5 w-full max-w-xs rounded-2xl bg-[#F0F9FE] border border-[#8ED8F8] p-4">
          <p className="font-arabic text-xs text-slate-500">رقم الطلب</p>
          <p dir="ltr" className="font-latin text-2xl text-[#00AEEF] mt-1 tracking-wider">
            {successOrderNum}
          </p>
          {!isCustom && effectiveItems.length > 0 && (
            <div className="mt-3 pt-2.5 border-t border-[#8ED8F8]/50 space-y-1.5 text-right">
              {effectiveItems.map((it, idx) => (
                <div key={`${it.product_id || it.kind || 's'}-${idx}`} className="text-[11px] text-slate-700">
                  <div className="flex items-center justify-between gap-2">
                    <span dir="ltr" className="font-latin text-slate-900 truncate">
                      {it.name || 'Product'}
                    </span>
                    <span dir="ltr" className="font-latin text-slate-500 shrink-0">
                      ×{it.qty}
                    </span>
                  </div>
                  {(it.type_name || it.size) && (
                    <p dir="ltr" className="font-latin text-[10px] uppercase text-slate-500 text-right truncate">
                      {[it.type_name, it.size].filter(Boolean).join(' · ')}
                    </p>
                  )}
                  {it.kind === 'puzzle' && it.puzzle_summary && (
                    <p className="font-arabic text-[10.5px] text-[#1B5870]">
                      {it.puzzle_summary.cellCount} سداسي
                      {it.puzzle_summary.customCount > 0 && ` (${it.puzzle_summary.customCount} خاصة)`}
                    </p>
                  )}
                </div>
              ))}
            </div>
          )}
          {isDemoOrder && (
            <p className="font-arabic text-[11px] text-amber-700 mt-2">
              (وضع المعاينة: اربط Supabase لحفظ الطلبات فعلياً في قاعدة البيانات)
            </p>
          )}
        </div>

        {onClose && (
          <button
            type="button"
            onClick={onClose}
            className="mt-6 min-h-[44px] rounded-full px-8 py-2.5 font-arabic text-white shadow cursor-pointer"
            style={{ backgroundColor: 'var(--color-blue-primary)' }}
          >
            متابعة التسوق
          </button>
        )}
      </m.div>
    );
  }

  return (
    <form dir="rtl" onSubmit={handleSubmit} className="space-y-3.5 text-right">
      {/* ZR EXPRESS & COD Trust Bar */}
      {!hideDelivery && (
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#EBF7FD] border border-[#8ED8F8]/60 px-3.5 py-2.5">
          <div className="flex items-center gap-2">
            <Truck className="h-4 w-4 text-[#00AEEF]" />
            <span className="font-arabic text-xs text-[#1B5870]">
              التوصيل السريع عبر <strong className="font-latin">ZR EXPRESS</strong>
            </span>
            <button
              type="button"
              onClick={() => setOfficesModalOpen(true)}
              className="inline-flex items-center gap-1 rounded-full bg-white border border-[#8ED8F8] px-2.5 py-0.5 font-arabic text-[10.5px] font-bold text-[#00AEEF] hover:bg-[#F0F9FE] cursor-pointer"
            >
              <Building2 className="h-3 w-3" />
              <span>المكاتب المتاحة</span>
            </button>
          </div>
          <div className="flex items-center gap-1.5 text-[#2DBE3C]">
            <Banknote className="h-4 w-4" />
            <span className="font-arabic text-xs">الدفع عند الاستلام</span>
          </div>
        </div>
      )}

      {/* Single product quantity stepper */}
      {allowQtyEdit && initialItems.length === 1 && (
        <div className="flex items-center justify-between rounded-2xl bg-slate-50 px-3.5 py-2.5 border border-slate-200">
          <div className="min-w-0 flex-1">
            <p dir="ltr" className="font-latin text-xs text-[#00A3E0] truncate text-right">
              {initialItems[0].name}
            </p>
            {(initialItems[0].type_name || initialItems[0].size) && (
              <p dir="ltr" className="mt-0.5 font-latin text-[10.5px] uppercase text-slate-500 text-right truncate">
                {[initialItems[0].type_name, initialItems[0].size].filter(Boolean).join(' · ')}
              </p>
            )}
            {(initialItems[0].color || initialItems[0].color_ar) && (
              <div className="mt-0.5 flex items-center gap-1.5">
                {initialItems[0].color_hex && (
                  <span
                    className="inline-block h-3 w-3 rounded-full border border-slate-300"
                    style={{ backgroundColor: initialItems[0].color_hex }}
                  />
                )}
                <span className="font-arabic text-[11px] text-slate-600">
                  {initialItems[0].color_ar || initialItems[0].color}
                </span>
              </div>
            )}
            <p dir="ltr" className="font-latin text-xs text-slate-700 text-right tabular-nums">
              {initialItems[0].price} {currency}
            </p>
          </div>
          <div className="flex items-center gap-2 mr-3">
            <button
              type="button"
              onClick={() => setSingleQty((q) => Math.max(1, q - 1))}
              aria-label="إنقاص الكمية"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Minus className="h-4 w-4" />
            </button>
            <span className="font-latin text-base min-w-[24px] text-center tabular-nums">
              {singleQty}
            </span>
            <button
              type="button"
              onClick={() => setSingleQty((q) => q + 1)}
              aria-label="زيادة الكمية"
              className="flex h-9 w-9 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 cursor-pointer"
            >
              <Plus className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* Name + Phone */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div>
          <label className="block font-arabic text-xs text-slate-700 mb-1">
            الاسم الكامل <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            value={customerName}
            onChange={(e) => setCustomerName(e.target.value)}
            placeholder="مثال: أمين بن علي"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-sm text-slate-900 focus:border-[#00AEEF] focus:outline-none"
          />
        </div>
        <div>
          <label className="block font-arabic text-xs text-slate-700 mb-1">
            رقم الهاتف <span className="text-red-500">*</span>
          </label>
          <input
            type="tel"
            dir="ltr"
            required
            inputMode="numeric"
            maxLength={10}
            value={phone}
            onChange={(e) => setPhone(e.target.value.replace(/[^\d]/g, ''))}
            placeholder="05XXXXXXXX"
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 font-latin text-sm text-slate-900 text-left focus:border-[#00AEEF] focus:outline-none tabular-nums"
          />
        </div>
      </div>

      {/* Wilaya + Commune + Delivery Type + Address (hidden when hideDelivery is true) */}
      {!hideDelivery && (
      <>
      {/* Wilaya + Commune (hidden when desk delivery is selected) */}
      <div className={`grid grid-cols-1 gap-3 ${deliveryType === 'home' ? 'sm:grid-cols-2' : ''}`}>
        <div>
          <label className="block font-arabic text-xs text-slate-700 mb-1">
            الولاية <span className="text-red-500">*</span>
          </label>
          <select
            required
            value={wilayaCode ?? ''}
            onChange={(e) => handleWilayaChange(e.target.value)}
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-sm text-slate-900 focus:border-[#00AEEF] focus:outline-none"
          >
            <option value="">اختر الولاية...</option>
            {enabledRates.map((rate) => (
              <option key={rate.wilaya_code} value={rate.wilaya_code}>
                {rate.wilaya_code} - {rate.wilaya_name}
              </option>
            ))}
          </select>
        </div>

        {deliveryType === 'home' && (
          <div>
            <label className="block font-arabic text-xs text-slate-700 mb-1">
              البلدية <span className="text-red-500">*</span>
            </label>
            <CommuneCombobox
              wilayaCode={wilayaCode}
              communes={communes}
              loading={communesLoading}
              error={communesError}
              value={commune}
              onChange={setCommune}
              officeCommunes={wilayaOffices.map((o) => o.commune)}
            />
          </div>
        )}
      </div>

      {/* Delivery Type */}
      <div>
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label className="block font-arabic text-xs text-slate-700">
            نوع التوصيل
          </label>
          {wilayaCode !== null && wilayaDeliveryMode !== 'both' && (
            <span className="font-arabic text-[11px] font-bold text-[#00AEEF]">
              {WILAYA_DELIVERY_MODE_LABELS[wilayaDeliveryMode]}
            </span>
          )}
        </div>

        <div className={`grid gap-2.5 ${wilayaDeliveryMode === 'both' ? 'grid-cols-2' : 'grid-cols-1'}`}>
          {wilayaDeliveryMode !== 'desk_only' && (
            <button
              type="button"
              onClick={() => setDeliveryType('home')}
              className={`min-h-[48px] rounded-xl border p-2.5 text-center transition-all cursor-pointer ${
                deliveryType === 'home'
                  ? 'border-[#00AEEF] bg-[#EBF7FD] text-[#1B5870] shadow-xs'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              <div className="font-arabic text-xs sm:text-sm">توصيل إلى المنزل</div>
              <div dir="ltr" className="font-latin text-xs mt-0.5 text-[#00AEEF] tabular-nums">
                {selectedRate ? `${selectedRate.home_price} ${currency}` : '--'}
              </div>
            </button>
          )}

          {wilayaDeliveryMode !== 'home_only' && (
            <button
              type="button"
              onClick={() => {
                setDeliveryType('desk');
                setCommune('');
              }}
              className={`min-h-[48px] rounded-xl border p-2.5 text-center transition-all cursor-pointer ${
                deliveryType === 'desk'
                  ? 'border-[#00AEEF] bg-[#EBF7FD] text-[#1B5870] shadow-xs'
                  : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
              }`}
            >
              <div className="font-arabic text-xs sm:text-sm">
                توصيل إلى مكتب ZR EXPRESS
                {wilayaCode !== null && wilayaOffices.length > 0 && (
                  <span className="mr-1 text-[10.5px] font-bold text-[#00AEEF]">
                    ({wilayaOffices.length} متاح)
                  </span>
                )}
              </div>
              <div dir="ltr" className="font-latin text-xs mt-0.5 text-[#00AEEF] tabular-nums">
                {selectedRate ? `${selectedRate.desk_price} ${currency}` : '--'}
              </div>
            </button>
          )}
        </div>
      </div>

      {/* Address or ZR EXPRESS Office Picker */}
      {deliveryType === 'home' ? (
        <div>
          <label className="block font-arabic text-xs text-slate-700 mb-1">
            العنوان الكامل <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            required
            value={address}
            onChange={(e) => setAddress(e.target.value)}
            placeholder="الحي، الشارع، رقم العمارة..."
            className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-sm text-slate-900 focus:border-[#00AEEF] focus:outline-none"
          />
        </div>
      ) : (
        <div className="space-y-2">
          <div className="flex items-center justify-between gap-2">
            <label className="block font-arabic text-xs text-slate-700">
              اختر مكتب ZR EXPRESS المتاح <span className="text-red-500">*</span>
            </label>
            {wilayaOffices.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setManualDeskMode((prev) => {
                    const next = !prev;
                    if (next) {
                      setSelectedOfficeId(null);
                      setDeskName('');
                    }
                    return next;
                  });
                }}
                className="font-arabic text-[11px] text-[#00AEEF] hover:underline cursor-pointer"
              >
                {manualDeskMode ? 'الاختيار من قائمة المكاتب' : 'مكتب آخر غير مدرج؟'}
              </button>
            )}
          </div>

          {wilayaCode === null ? (
            <div className="rounded-xl border border-dashed border-slate-300 bg-slate-50 px-3 py-3 text-center font-arabic text-xs text-slate-500">
              يرجى اختيار الولاية أولاً لعرض مكاتب ZR EXPRESS المتاحة فيها
            </div>
          ) : wilayaOffices.length > 0 && !manualDeskMode ? (
            <div className="max-h-56 overflow-y-auto space-y-1.5 rounded-xl border border-slate-200 bg-slate-50/70 p-2">
              {sortedWilayaOffices.map((office) => {
                const isSelected = selectedOfficeId === office.id;
                const isInCommune = Boolean(
                  commune && doesOfficeMatchCommune(office, commune, communes)
                );
                return (
                  <button
                    key={office.id}
                    type="button"
                    onClick={() => {
                      setSelectedOfficeId(office.id);
                      setDeskName(formatOfficeLabel(office));
                    }}
                    className={`w-full rounded-xl border p-2.5 text-right transition flex items-start justify-between gap-2 cursor-pointer ${
                      isSelected
                        ? 'border-[#00AEEF] bg-[#EBF7FD] shadow-xs'
                        : 'border-slate-200 bg-white hover:border-[#8ED8F8]'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-0.5">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-arabic text-xs sm:text-sm font-bold text-[#1B5870]">
                          {office.name}
                        </span>
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-slate-100 px-1.5 py-0.5 font-arabic text-[10px] text-slate-700">
                          <MapPin className="h-2.5 w-2.5 text-[#00AEEF]" />
                          <span>{office.commune}</span>
                        </span>
                        {isInCommune && (
                          <span className="rounded-md bg-[#2DBE3C]/15 px-1.5 py-0.5 font-arabic text-[10px] font-bold text-[#2DBE3C]">
                            في بلديتك
                          </span>
                        )}
                      </div>
                      {office.address && (
                        <p className="font-arabic text-[11px] text-slate-500">
                          {office.address}
                        </p>
                      )}
                      {office.phone && (
                        <p dir="ltr" className="font-latin text-[11px] text-[#00AEEF] text-right inline-flex items-center gap-1">
                          <Phone className="h-3 w-3" />
                          <span>{office.phone}</span>
                        </p>
                      )}
                    </div>
                    <div
                      className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full border ${
                        isSelected
                          ? 'border-[#00AEEF] bg-[#00AEEF] text-white'
                          : 'border-slate-300 bg-white'
                      }`}
                    >
                      {isSelected && <Check className="h-3 w-3" />}
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-1">
              {wilayaOffices.length === 0 && (
                <p className="font-arabic text-[11px] text-slate-500">
                  اكتب اسم مكتب أو وكالة ZR EXPRESS في هذه الولاية:
                </p>
              )}
              <input
                type="text"
                required
                value={deskName}
                onChange={(e) => setDeskName(e.target.value)}
                placeholder="مثال: مكتب باب الزوار / مكتب وهران..."
                className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-sm text-slate-900 focus:border-[#00AEEF] focus:outline-none"
              />
            </div>
          )}
        </div>
      )}
      </>
      )}

      {/* Notes */}
      <div>
        <label className="block font-arabic text-xs text-slate-700 mb-1">
          ملاحظات (اختياري)
        </label>
        <input
          type="text"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          placeholder="أي تفاصيل إضافية..."
          className="w-full min-h-[44px] rounded-xl border border-slate-200 bg-white px-3 py-2 font-arabic text-sm text-slate-900 focus:border-[#00AEEF] focus:outline-none"
        />
      </div>

      {/* Optional Coupon Code Input (right above total) */}
      {!isCustom && (
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Tag className="absolute right-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                dir="ltr"
                value={couponInput}
                onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                placeholder="كود الخصم (اختياري)"
                disabled={Boolean(appliedCoupon?.valid)}
                className="w-full min-h-[40px] rounded-xl border border-slate-200 bg-white pr-8 pl-3 py-1.5 font-latin text-xs text-slate-900 placeholder:font-arabic placeholder:text-right focus:border-[#00AEEF] focus:outline-none disabled:bg-slate-100"
              />
            </div>
            {appliedCoupon?.valid ? (
              <button
                type="button"
                onClick={() => {
                  setAppliedCoupon(null);
                  setCouponInput('');
                  setCouponError(null);
                }}
                aria-label="إزالة الكوبون"
                className="min-h-[40px] rounded-xl bg-slate-200 px-3 py-1.5 font-arabic text-xs text-slate-700 hover:bg-slate-300 flex items-center gap-1 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
                <span>إلغاء</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={handleApplyCoupon}
                disabled={couponLoading || !couponInput.trim()}
                className="min-h-[40px] rounded-xl bg-[#00AEEF] px-4 py-1.5 font-arabic text-xs text-white hover:brightness-105 disabled:opacity-50 cursor-pointer"
              >
                {couponLoading ? '...' : 'تطبيق'}
              </button>
            )}
          </div>
          {couponError && (
            <p className="font-arabic text-[11px] text-red-600">{couponError}</p>
          )}
          {appliedCoupon?.valid && (
            <p className="font-arabic text-[11px] text-[#2DBE3C]">
              تم تفعيل الكود {appliedCoupon.code} بنجاح
            </p>
          )}
        </div>
      )}

      {/* Summary */}
      {!(hideDelivery && isCustom) && (
      <div className="rounded-2xl bg-slate-50 border border-slate-200 p-3.5 space-y-2">
        {!isCustom && !allowQtyEdit && effectiveItems.length > 0 && (
          <div className="space-y-1.5 pb-2 border-b border-slate-200/80">
            {effectiveItems.map((it, idx) => (
              <div key={`${it.product_id || it.kind || 'item'}-${it.color || ''}-${it.type_id || ''}-${it.size || idx}`} className="flex items-start justify-between gap-2 text-[11px] text-slate-600">
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5 min-w-0">
                    <span dir="ltr" className="font-latin text-slate-800 truncate">{it.name || 'Product'}</span>
                    <span className="font-latin text-slate-400">×{it.qty}</span>
                    {(it.color_ar || it.color) && (
                      <span className="inline-flex items-center gap-1 font-arabic text-slate-600 shrink-0">
                        {it.color_hex && (
                          <span
                            className="inline-block h-2.5 w-2.5 rounded-full border border-slate-300"
                            style={{ backgroundColor: it.color_hex }}
                          />
                        )}
                        ({it.color_ar || it.color})
                      </span>
                    )}
                  </div>
                  {it.kind === 'puzzle' && it.puzzle_summary && (
                    <p className="font-arabic text-[10.5px] text-[#1B5870] mt-0.5">
                      <strong className="font-latin">{it.puzzle_summary.cellCount}</strong> سداسي
                      {it.puzzle_summary.customCount > 0 && (
                        <span> ({it.puzzle_summary.customCount} خاصة)</span>
                      )}
                      {it.puzzle_summary.discountPercent > 0 && (
                        <span className="text-[#E03A3E]"> · خصم {it.puzzle_summary.discountPercent}%</span>
                      )}
                    </p>
                  )}
                  {(it.type_name || it.size) && (
                    <p dir="ltr" className="font-latin text-[10px] uppercase text-slate-500 text-right truncate">
                      {[it.type_name, it.size].filter(Boolean).join(' · ')}
                    </p>
                  )}
                </div>
                <span dir="ltr" className="font-latin text-sm font-bold text-slate-900 tabular-nums shrink-0">
                  {(it.price || 0) * it.qty} {currency}
                </span>
              </div>
            ))}
          </div>
        )}
        {!isCustom && (
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-arabic">سعر المنتجات ({effectiveItems.reduce((s, i) => s + i.qty, 0)})</span>
            <span dir="ltr" className="font-latin text-sm font-bold text-slate-900 tabular-nums">
              {subtotal} {currency}
            </span>
          </div>
        )}
        {couponDiscount > 0 && (
          <div className="flex items-center justify-between text-xs text-[#2DBE3C]">
            <span className="font-arabic">الخصم ({appliedCoupon?.code})</span>
            <span dir="ltr" className="font-latin text-sm font-bold tabular-nums">
              -{couponDiscount} {currency}
            </span>
          </div>
        )}
        {!hideDelivery && (
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-arabic">سعر التوصيل (تقديري)</span>
            {isFreeDelivery ? (
              <span className="font-arabic text-[#2DBE3C]">توصيل مجاني!</span>
            ) : (
              <span dir="ltr" className="font-latin text-sm font-bold text-slate-900 tabular-nums">
                {deliveryFee} {currency}
              </span>
            )}
          </div>
        )}
        {!isCustom && (
          <div className="border-t border-slate-200 pt-2 flex items-center justify-between">
            <span className="font-arabic text-base font-bold text-slate-900">المجموع الكلي</span>
            <span dir="ltr" className="font-latin text-2xl font-extrabold text-[#E03A3E] tabular-nums">
              {estimatedTotal} {currency}
            </span>
          </div>
        )}
      </div>
      )}

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <p className="font-arabic text-xs">{errorMsg}</p>
        </div>
      )}

      <div className={secondaryAction ? 'grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-stretch' : ''}>
        <button
          type="submit"
          disabled={submitting || uploadPending || submitBlocked}
          className="w-full min-h-[50px] rounded-2xl py-3 px-4 font-arabic text-base sm:text-lg text-white shadow-md flex items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:opacity-60 disabled:cursor-not-allowed cursor-pointer btn-order-glow"
          style={{ backgroundColor: 'var(--color-red-accent)' }}
        >
          {uploadPending ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>جاري رفع الصور...</span>
            </>
          ) : submitting ? (
            <>
              <Loader2 className="h-5 w-5 animate-spin" />
              <span>جاري تأكيد الطلب...</span>
            </>
          ) : (
            <span>تأكيد الطلب</span>
          )}
        </button>

        {secondaryAction}
      </div>

      {/* Searchable ZR EXPRESS Offices Directory Modal */}
      {!hideDelivery &&
        officesModalOpen &&
        typeof document !== 'undefined' &&
        createPortal(
          <div
            dir="rtl"
            className="fixed inset-0 z-[110] flex items-center justify-center bg-black/55 p-3 sm:p-4"
            onClick={() => setOfficesModalOpen(false)}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-xl max-h-[85vh] flex flex-col rounded-3xl bg-white shadow-2xl border border-slate-200 overflow-hidden"
            >
              <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-[#F0F9FE]">
                <div className="flex items-center gap-2">
                  <Building2 className="h-5 w-5 text-[#00AEEF]" />
                  <div>
                    <h3 className="font-arabic text-sm sm:text-base font-bold text-[#1B5870]">
                      مكاتب ZR EXPRESS المتاحة في الولايات والبلديات
                    </h3>
                    <p className="font-arabic text-[11px] text-slate-500">
                      اضغط على أي مكتب لاختياره مباشرة في الطلب
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOfficesModalOpen(false)}
                  aria-label="إغلاق"
                  className="flex h-9 w-9 items-center justify-center rounded-full bg-white border border-slate-200 text-slate-600 cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="p-3 border-b border-slate-100 bg-slate-50">
                <div className="relative">
                  <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                  <input
                    type="text"
                    value={officesModalQuery}
                    onChange={(e) => setOfficesModalQuery(e.target.value)}
                    placeholder="ابحث بالولاية، البلدية، أو اسم المكتب..."
                    className="w-full min-h-[42px] rounded-xl border border-slate-200 bg-white pr-9 pl-3 py-2 font-arabic text-sm text-slate-900 focus:border-[#00AEEF] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-3 space-y-3">
                {allActiveOfficesByWilaya.length === 0 ? (
                  <p className="py-10 text-center font-arabic text-sm text-slate-400">
                    لا توجد نتائج مطابقة لبحثك
                  </p>
                ) : (
                  allActiveOfficesByWilaya.map(({ rate, mode, offices: wOffices }) => (
                    <div
                      key={rate.wilaya_code}
                      className="rounded-2xl border border-slate-200 bg-white overflow-hidden"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 bg-slate-50 px-3 py-2 border-b border-slate-100">
                        <span className="font-arabic text-xs sm:text-sm font-bold text-[#1B5870]">
                          {rate.wilaya_code} - {rate.wilaya_name}
                        </span>
                        <div className="flex items-center gap-1.5 text-[10.5px]">
                          <span className="rounded-md bg-[#EBF7FD] px-2 py-0.5 font-arabic text-[#1B5870]">
                            {WILAYA_DELIVERY_MODE_LABELS[mode]}
                          </span>
                          {mode !== 'home_only' && (
                            <span dir="ltr" className="font-latin font-bold text-[#00AEEF] tabular-nums">
                              {rate.desk_price} {currency}
                            </span>
                          )}
                        </div>
                      </div>

                      {mode === 'home_only' ? (
                        <p className="px-3 py-2.5 font-arabic text-xs text-slate-500">
                          هذه الولاية مفعّلة للتوصيل إلى المنزل فقط ({rate.home_price} {currency}).
                        </p>
                      ) : wOffices.length === 0 ? (
                        <p className="px-3 py-2.5 font-arabic text-xs text-slate-400">
                          لا توجد مكاتب مسجلة لهذه الولاية حالياً.
                        </p>
                      ) : (
                        <div className="divide-y divide-slate-100">
                          {wOffices.map((o) => (
                            <button
                              key={o.id}
                              type="button"
                              onClick={() => handleSelectDirectoryOffice(rate, o)}
                              className="w-full px-3 py-2.5 text-right hover:bg-[#F0F9FE] transition flex items-center justify-between gap-2 cursor-pointer"
                            >
                              <div className="min-w-0 space-y-0.5">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-arabic text-xs font-bold text-slate-900">
                                    {o.name}
                                  </span>
                                  <span className="inline-flex items-center gap-0.5 rounded bg-[#EBF7FD] px-1.5 py-0.5 font-arabic text-[10px] text-[#1B5870]">
                                    <MapPin className="h-2.5 w-2.5 text-[#00AEEF]" />
                                    <span>{o.commune}</span>
                                  </span>
                                </div>
                                {o.address && (
                                  <p className="font-arabic text-[11px] text-slate-500">{o.address}</p>
                                )}
                                {o.phone && (
                                  <p dir="ltr" className="font-latin text-[11px] text-[#00AEEF] text-right">
                                    {o.phone}
                                  </p>
                                )}
                              </div>
                              <span className="shrink-0 rounded-lg bg-[#00AEEF] px-2.5 py-1 font-arabic text-[11px] text-white">
                                اختيار
                              </span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
    </form>
  );
}
