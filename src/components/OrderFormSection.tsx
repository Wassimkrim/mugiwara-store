import React, { useEffect, useMemo, useState } from 'react';
import confetti from 'canvas-confetti';
import { motion } from 'motion/react';
import { CheckCircle2, Truck, Banknote, Loader2, AlertCircle, Plus, Minus, Tag, X } from 'lucide-react';
import { useStore } from '../context/StoreContext';
import { fetchEnabledWilayas } from '../services/delivery';
import { fetchCommunesByWilaya, type CommuneItem } from '../services/communes';
import { checkCouponRpc, submitOrderRpc, type CheckCouponResult } from '../services/storeService';
import type { DeliveryRate, DeliveryType, OrderItemPayload } from '../types/store';
import CommuneCombobox from './CommuneCombobox';

interface OrderFormSectionProps {
  items: OrderItemPayload[];
  allowQtyEdit?: boolean;
  isCustom?: boolean;
  customDesignUrls?: string[];
  extraNotesPrefix?: string;
  onSuccessClearCart?: () => void;
  onClose?: () => void;
  validateBeforeSubmit?: () => string | null;
}

const ALGERIAN_PHONE_REGEX = /^0[567]\d{8}$/;

export default function OrderFormSection({
  items: initialItems,
  allowQtyEdit = false,
  isCustom = false,
  customDesignUrls = [],
  extraNotesPrefix = '',
  onSuccessClearCart,
  onClose,
  validateBeforeSubmit,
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
  const [deskName, setDeskName] = useState('');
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
    if (wilayaCode === null) {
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
  }, [wilayaCode]);

  const handleWilayaChange = (rawVal: string) => {
    const nextCode = rawVal ? Number(rawVal) : null;
    setWilayaCode(nextCode);
    setCommune('');
    setCommunes([]);
    setCommunesError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (submitting) return;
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
    const finalCommune = commune.trim();

    if (cleanName.length < 3) {
      setErrorMsg('يرجى إدخال الاسم الكامل (3 أحرف على الأقل).');
      return;
    }
    if (!ALGERIAN_PHONE_REGEX.test(cleanPhone)) {
      setErrorMsg('رقم الهاتف غير صحيح. يجب أن يبدأ بـ 05 أو 06 أو 07 ويتكون من 10 أرقام.');
      return;
    }
    if (wilayaCode === null || !selectedRate) {
      setErrorMsg('يرجى اختيار الولاية.');
      return;
    }
    if (!finalCommune) {
      setErrorMsg('يرجى اختيار أو كتابة البلدية.');
      return;
    }
    if (deliveryType === 'home' && address.trim().length < 4) {
      setErrorMsg('يرجى إدخال العنوان الكامل للتوصيل إلى المنزل.');
      return;
    }
    if (deliveryType === 'desk' && deskName.trim().length < 2) {
      setErrorMsg('يرجى كتابة اسم مكتب أو وكالة ZR EXPRESS.');
      return;
    }

    setSubmitting(true);
    try {
      const combinedNotes = [extraNotesPrefix, notes.trim()].filter(Boolean).join(' | ');
      const result = await submitOrderRpc({
        customer_name: cleanName,
        phone: cleanPhone,
        wilaya_code: Number(selectedRate.wilaya_code),
        commune: finalCommune,
        address: deliveryType === 'home' ? address.trim() : deskName.trim(),
        delivery_type: deliveryType,
        desk_name: deliveryType === 'desk' ? deskName.trim() : undefined,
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

      try {
        confetti({
          particleCount: 80,
          spread: 70,
          origin: { y: 0.6 },
        });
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
      <motion.div
        dir="rtl"
        initial={{ scale: 0.9, opacity: 0 }}
        animate={{ scale: 1, opacity: 1 }}
        className="flex flex-col items-center text-center py-6 px-4"
      >
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          transition={{ type: 'spring', stiffness: 260, damping: 16 }}
          className="flex h-20 w-20 items-center justify-center rounded-full bg-[#2DBE3C]/15 text-[#2DBE3C] mb-4"
        >
          <CheckCircle2 className="h-12 w-12" />
        </motion.div>

        <h3 className="font-arabic text-2xl text-slate-900">
          تم تسجيل طلبك بنجاح!
        </h3>
        <p className="font-arabic text-sm text-slate-600 mt-2 max-w-sm">
          شكراً لتعاملك مع <span className="font-latin text-[#00AEEF]">{settings.store_name || 'MUGIWARA STORE'}</span>. سنتصل بك قريباً لتأكيد طلبك وشحنه عبر ZR EXPRESS.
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
      </motion.div>
    );
  }

  return (
    <form dir="rtl" onSubmit={handleSubmit} className="space-y-3.5 text-right">
      {/* ZR EXPRESS & COD Trust Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl bg-[#EBF7FD] border border-[#8ED8F8]/60 px-3.5 py-2.5">
        <div className="flex items-center gap-2">
          <Truck className="h-4 w-4 text-[#00AEEF]" />
          <span className="font-arabic text-xs text-[#1B5870]">
            التوصيل السريع عبر <strong className="font-latin">ZR EXPRESS</strong>
          </span>
        </div>
        <div className="flex items-center gap-1.5 text-[#2DBE3C]">
          <Banknote className="h-4 w-4" />
          <span className="font-arabic text-xs">الدفع عند الاستلام</span>
        </div>
      </div>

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

      {/* Wilaya + Commune */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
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
          />
        </div>
      </div>

      {/* Delivery Type */}
      <div>
        <label className="block font-arabic text-xs text-slate-700 mb-1.5">
          نوع التوصيل
        </label>
        <div className="grid grid-cols-2 gap-2.5">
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
          <button
            type="button"
            onClick={() => setDeliveryType('desk')}
            className={`min-h-[48px] rounded-xl border p-2.5 text-center transition-all cursor-pointer ${
              deliveryType === 'desk'
                ? 'border-[#00AEEF] bg-[#EBF7FD] text-[#1B5870] shadow-xs'
                : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
            }`}
          >
            <div className="font-arabic text-xs sm:text-sm">توصيل إلى مكتب ZR EXPRESS</div>
            <div dir="ltr" className="font-latin text-xs mt-0.5 text-[#00AEEF] tabular-nums">
              {selectedRate ? `${selectedRate.desk_price} ${currency}` : '--'}
            </div>
          </button>
        </div>
      </div>

      {/* Address or Desk Name */}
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
        <div>
          <label className="block font-arabic text-xs text-slate-700 mb-1">
            اسم مكتب / وكالة ZR EXPRESS <span className="text-red-500">*</span>
          </label>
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
                <span dir="ltr" className="font-latin text-slate-800 tabular-nums shrink-0">
                  {(it.price || 0) * it.qty} {currency}
                </span>
              </div>
            ))}
          </div>
        )}
        {!isCustom && (
          <div className="flex items-center justify-between text-xs text-slate-600">
            <span className="font-arabic">سعر المنتجات ({effectiveItems.reduce((s, i) => s + i.qty, 0)})</span>
            <span dir="ltr" className="font-latin text-slate-900 tabular-nums">
              {subtotal} {currency}
            </span>
          </div>
        )}
        {couponDiscount > 0 && (
          <div className="flex items-center justify-between text-xs text-[#2DBE3C]">
            <span className="font-arabic">الخصم ({appliedCoupon?.code})</span>
            <span dir="ltr" className="font-latin tabular-nums">
              -{couponDiscount} {currency}
            </span>
          </div>
        )}
        <div className="flex items-center justify-between text-xs text-slate-600">
          <span className="font-arabic">سعر التوصيل (تقديري)</span>
          {isFreeDelivery ? (
            <span className="font-arabic text-[#2DBE3C]">توصيل مجاني!</span>
          ) : (
            <span dir="ltr" className="font-latin text-slate-900 tabular-nums">
              {deliveryFee} {currency}
            </span>
          )}
        </div>
        {!isCustom && (
          <div className="border-t border-slate-200 pt-2 flex items-center justify-between">
            <span className="font-arabic text-sm text-slate-900">المجموع الكلي</span>
            <span dir="ltr" className="font-latin text-xl text-[#E03A3E] tabular-nums">
              {estimatedTotal} {currency}
            </span>
          </div>
        )}
      </div>

      {errorMsg && (
        <div className="flex items-center gap-2 rounded-xl bg-red-50 border border-red-200 p-3 text-red-700">
          <AlertCircle className="h-4 w-4 shrink-0" />
          <p className="font-arabic text-xs">{errorMsg}</p>
        </div>
      )}

      <button
        type="submit"
        disabled={submitting}
        className="w-full min-h-[50px] rounded-2xl py-3 font-arabic text-lg text-white shadow-md flex items-center justify-center gap-2 transition-transform active:scale-[0.98] disabled:opacity-60 cursor-pointer btn-order-glow"
        style={{ backgroundColor: 'var(--color-red-accent)' }}
      >
        {submitting ? (
          <>
            <Loader2 className="h-5 w-5 animate-spin" />
            <span>جاري تأكيد الطلب...</span>
          </>
        ) : (
          <span>تأكيد الطلب</span>
        )}
      </button>
    </form>
  );
}
