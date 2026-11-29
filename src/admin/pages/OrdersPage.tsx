import React, { useEffect, useMemo, useState } from 'react';
import { Download, MessageCircle, Phone, Printer, Search, X } from 'lucide-react';
import { useAdminToast } from '../components/Toast';
import PuzzleOrderDetail from '../components/PuzzleOrderDetail';
import { DEFAULT_PUZZLE_CONFIG } from '../../data/demoData';
import { getSignedCustomDesignUrls, updateOrderAdmin } from '../../services/adminService';
import {
  ORDER_STATUS_AR,
  type DeliveryRate,
  type Order,
  type OrderStatus,
  type Product,
  type ProductType,
  type StoreSettings,
} from '../../types/store';

interface OrdersPageProps {
  orders: Order[];
  products: Product[];
  productTypes: ProductType[];
  deliveryRates: DeliveryRate[];
  settings: StoreSettings;
  selectedOrder: Order | null;
  onSelectOrder: (o: Order | null) => void;
  onRefresh: () => Promise<void>;
}

const STATUSES: OrderStatus[] = ['new', 'confirmed', 'shipped', 'delivered', 'returned', 'cancelled'];

export default function OrdersPage({
  orders,
  products,
  productTypes,
  deliveryRates,
  settings,
  selectedOrder,
  onSelectOrder,
  onRefresh,
}: OrdersPageProps) {
  const { showToast } = useAdminToast();
  const [search, setSearch] = useState('');
  const [statusF, setStatusF] = useState<'all' | OrderStatus>('all');
  const [wilayaF, setWilayaF] = useState('all');
  const [deliveryF, setDeliveryF] = useState<'all' | 'home' | 'desk'>('all');
  const [couponF, setCouponF] = useState<'all' | 'yes' | 'no'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [tracking, setTracking] = useState('');
  const [notes, setNotes] = useState('');
  const [signedDesigns, setSignedDesigns] = useState<string[]>([]);
  const [puzzleCustomUrlMap, setPuzzleCustomUrlMap] = useState<Record<string, string>>({});
  const currency = settings.currency_label || 'DA';
  const puzzleConfig = settings.puzzle_config || DEFAULT_PUZZLE_CONFIG;

  useEffect(() => {
    if (!selectedOrder) return;
    setTracking(selectedOrder.tracking_number || '');
    setNotes(selectedOrder.notes || '');
    setSignedDesigns([]);
    setPuzzleCustomUrlMap({});

    if (selectedOrder.custom_design_urls?.length) {
      getSignedCustomDesignUrls(selectedOrder.custom_design_urls)
        .then(setSignedDesigns)
        .catch(() => setSignedDesigns([]));
    }

    const puzzlePaths = new Set<string>();
    for (const it of selectedOrder.items || []) {
      if (it.kind === 'puzzle' && Array.isArray(it.cells)) {
        for (const c of it.cells) {
          if ('custom_path' in c && c.custom_path) puzzlePaths.add(c.custom_path);
        }
      }
    }
    const pathList = Array.from(puzzlePaths);
    if (pathList.length > 0) {
      getSignedCustomDesignUrls(pathList)
        .then((urls) => {
          const map: Record<string, string> = {};
          pathList.forEach((p, idx) => {
            if (urls[idx]) map[p] = urls[idx];
          });
          setPuzzleCustomUrlMap(map);
        })
        .catch(() => setPuzzleCustomUrlMap({}));
    }
  }, [selectedOrder]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders.filter((o) => {
      if (
        q &&
        !o.customer_name.toLowerCase().includes(q) &&
        !o.phone.includes(q) &&
        !o.order_number.toLowerCase().includes(q)
      ) {
        return false;
      }
      if (statusF !== 'all' && o.status !== statusF) return false;
      if (wilayaF !== 'all' && String(o.wilaya_code) !== wilayaF) return false;
      if (deliveryF !== 'all' && o.delivery_type !== deliveryF) return false;
      if (couponF === 'yes' && !o.coupon_code) return false;
      if (couponF === 'no' && o.coupon_code) return false;
      const d = o.created_at.slice(0, 10);
      if (dateFrom && d < dateFrom) return false;
      if (dateTo && d > dateTo) return false;
      return true;
    });
  }, [orders, search, statusF, wilayaF, deliveryF, couponF, dateFrom, dateTo]);

  const resolveColorMeta = (productId: string, colorName?: string) => {
    if (!colorName) return null;
    const prod = products.find((p) => p.id === productId);
    const match = prod?.colors?.find(
      (c) => c.name.toLowerCase() === colorName.toLowerCase() || c.name_ar === colorName
    );
    return {
      label: match?.name_ar || colorName,
      hex: match?.hex || '#94a3b8',
    };
  };

  const exportCsv = () => {
    const rows = ['order_number,customer_name,phone,wilaya,commune,delivery_type,subtotal,discount,coupon,delivery_fee,total,status,date'];
    for (const o of filtered) {
      rows.push(
        `${o.order_number},"${o.customer_name}",${o.phone},"${o.wilaya_name}","${o.commune}",${o.delivery_type},${o.subtotal},${o.discount || 0},${o.coupon_code || ''},${o.delivery_fee},${o.total},${o.status},${o.created_at.slice(0, 10)}`
      );
    }
    const blob = new Blob([rows.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mugiwara-orders.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  const saveDetail = async (nextStatus?: OrderStatus) => {
    if (!selectedOrder) return;
    try {
      await updateOrderAdmin(selectedOrder.id, {
        status: nextStatus || selectedOrder.status,
        tracking_number: tracking,
        notes,
      });
      await onRefresh();
      onSelectOrder({
        ...selectedOrder,
        status: nextStatus || selectedOrder.status,
        tracking_number: tracking,
        notes,
      });
      showToast('success', 'تم تحديث بيانات الطلب');
    } catch {
      showToast('error', 'تعذر تحديث الطلب');
    }
  };

  return (
    <div dir="rtl" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-arabic text-xl font-bold text-[#1B5870]">
          إدارة الطلبات ({filtered.length})
        </h2>
        <button type="button" onClick={exportCsv} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-arabic text-xs text-slate-700 cursor-pointer">
          <Download className="h-4 w-4" />
          <span>تصدير CSV</span>
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2.5">
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم الطلب، اسم العميل، أو رقم الهاتف..."
            className="w-full rounded-xl border border-slate-200 pr-9 pl-3 py-2 font-arabic text-sm"
          />
        </div>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          <select value={statusF} onChange={(e) => setStatusF(e.target.value as 'all' | OrderStatus)} className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-arabic text-xs">
            <option value="all">كل الحالات</option>
            {STATUSES.map((s) => <option key={s} value={s}>{ORDER_STATUS_AR[s]}</option>)}
          </select>
          <select value={wilayaF} onChange={(e) => setWilayaF(e.target.value)} className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-arabic text-xs">
            <option value="all">كل الولايات</option>
            {deliveryRates.map((r) => (
              <option key={r.wilaya_code} value={String(r.wilaya_code)}>
                {r.wilaya_code} - {r.wilaya_name}
              </option>
            ))}
          </select>
          <select value={deliveryF} onChange={(e) => setDeliveryF(e.target.value as 'all' | 'home' | 'desk')} className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-arabic text-xs">
            <option value="all">كل التوصيل</option>
            <option value="home">للمنزل</option>
            <option value="desk">مكتب ZR</option>
          </select>
          <select value={couponF} onChange={(e) => setCouponF(e.target.value as 'all' | 'yes' | 'no')} className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-arabic text-xs">
            <option value="all">الكوبونات: الكل</option>
            <option value="yes">استخدم كوبون</option>
            <option value="no">بدون كوبون</option>
          </select>
          <input type="date" dir="ltr" value={dateFrom} onChange={(e) => setDateFrom(e.target.value)} className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-latin text-xs" />
          <input type="date" dir="ltr" value={dateTo} onChange={(e) => setDateTo(e.target.value)} className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-latin text-xs" />
        </div>
      </div>

      {/* Orders list */}
      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        <table className="w-full text-right text-sm">
          <thead className="bg-slate-50 text-slate-600 font-arabic text-xs">
            <tr>
              <th className="p-3">الطلب</th>
              <th className="p-3">العميل</th>
              <th className="p-3">الولاية</th>
              <th className="p-3">الكوبون</th>
              <th className="p-3">المجموع</th>
              <th className="p-3">الحالة</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((o) => (
              <tr key={o.id} onClick={() => onSelectOrder(o)} className="hover:bg-[#F7FBFE] cursor-pointer">
                <td dir="ltr" className="p-3 font-latin text-xs text-[#00AEEF] text-right">{o.order_number}</td>
                <td className="p-3">
                  <p className="font-arabic text-xs text-slate-800 font-bold">{o.customer_name}</p>
                  <p dir="ltr" className="font-latin text-[11px] text-slate-500 text-right">{o.phone}</p>
                </td>
                <td className="p-3 font-arabic text-xs text-slate-600">{o.wilaya_name}</td>
                <td dir="ltr" className="p-3 font-latin text-xs text-[#2DBE3C] text-right">{o.coupon_code || '—'}</td>
                <td dir="ltr" className="p-3 font-latin text-xs text-slate-900 text-right tabular-nums">{o.total} {currency}</td>
                <td className="p-3">
                  <span className="rounded-full bg-[#EBF7FD] px-2.5 py-0.5 font-arabic text-[11px] text-[#1B5870]">
                    {ORDER_STATUS_AR[o.status]}
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Detail Drawer */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/50" onClick={() => onSelectOrder(null)}>
          <div className="w-full max-w-md h-full bg-white shadow-2xl flex flex-col overflow-y-auto p-5 space-y-4" onClick={(e) => e.stopPropagation()}>
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 dir="ltr" className="font-latin text-lg text-[#00AEEF]">{selectedOrder.order_number}</h3>
                <p className="font-arabic text-xs text-slate-400">{selectedOrder.created_at.slice(0, 16).replace('T', ' ')}</p>
              </div>
              <button type="button" onClick={() => onSelectOrder(null)} className="p-1.5 rounded-lg bg-slate-100 cursor-pointer"><X className="h-5 w-5" /></button>
            </div>

            {/* Customer + actions */}
            <div className="rounded-xl bg-slate-50 p-3 space-y-2">
              <p className="font-arabic text-sm font-bold text-slate-800">{selectedOrder.customer_name}</p>
              <p className="font-arabic text-xs text-slate-600">
                {selectedOrder.wilaya_name} - {selectedOrder.commune} ({selectedOrder.delivery_type === 'home' ? 'منزل' : 'مكتب ZR'})
              </p>
              <p className="font-arabic text-xs text-slate-600">{selectedOrder.address}</p>
              <div className="flex gap-2 pt-1 no-print">
                <a href={`tel:${selectedOrder.phone}`} className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#00AEEF] py-1.5 font-arabic text-xs text-white">
                  <Phone className="h-3.5 w-3.5" />
                  <span>اتصال</span>
                </a>
                <a href={`https://wa.me/213${selectedOrder.phone.replace(/^0/, '')}`} target="_blank" rel="noreferrer" className="flex-1 inline-flex items-center justify-center gap-1 rounded-lg bg-[#2DBE3C] py-1.5 font-arabic text-xs text-white">
                  <MessageCircle className="h-3.5 w-3.5" />
                  <span>واتساب</span>
                </a>
                <button type="button" onClick={() => window.print()} className="inline-flex items-center justify-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 font-arabic text-xs text-slate-700 cursor-pointer">
                  <Printer className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Items with color circle + name */}
            <div className="space-y-2">
              <h4 className="font-arabic text-xs font-bold text-[#1B5870]">المنتجات المطلوبة</h4>
              {selectedOrder.items.map((it, idx) => {
                if (it.kind === 'puzzle') {
                  return (
                    <PuzzleOrderDetail
                      key={idx}
                      orderNumber={selectedOrder.order_number}
                      item={it}
                      config={puzzleConfig}
                      products={products}
                      customUrlMap={puzzleCustomUrlMap}
                      currency={currency}
                    />
                  );
                }
                const col = resolveColorMeta(it.product_id || '', it.color);
                const typeLabel =
                  it.type_name ||
                  (it.type_id ? productTypes.find((pt) => pt.id === it.type_id)?.name : undefined);
                return (
                  <div key={idx} className="flex items-center justify-between rounded-xl border border-slate-200 p-2.5 text-xs">
                    <div>
                      <p dir="ltr" className="font-latin text-slate-800">{it.name || it.product_id}</p>
                      {(typeLabel || it.size) && (
                        <p dir="ltr" className="font-latin text-[10.5px] uppercase text-[#00AEEF] mt-0.5 text-right">
                          {[typeLabel, it.size].filter(Boolean).join(' · ')}
                        </p>
                      )}
                      {col && (
                        <div className="flex items-center gap-1.5 mt-0.5">
                          <span className="h-3 w-3 rounded-full border border-slate-300" style={{ backgroundColor: col.hex }} />
                          <span className="font-arabic text-[11px] text-slate-600">{col.label}</span>
                        </div>
                      )}
                    </div>
                    <span dir="ltr" className="font-latin text-slate-900 tabular-nums">×{it.qty}</span>
                  </div>
                );
              })}
            </div>

            {/* Custom designs */}
            {signedDesigns.length > 0 && (
              <div className="space-y-2">
                <h4 className="font-arabic text-xs font-bold text-[#1B5870]">تصاميم العميل المرفوعة</h4>
                <div className="grid grid-cols-3 gap-2">
                  {signedDesigns.map((url, idx) => (
                    <a key={idx} href={url} target="_blank" rel="noreferrer" className="aspect-square rounded-lg overflow-hidden border">
                      <img src={url} alt="" className="h-full w-full object-cover" />
                    </a>
                  ))}
                </div>
              </div>
            )}

            {/* Financials */}
            <div className="rounded-xl bg-[#F7FBFE] border border-[#8ED8F8] p-3 space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="font-arabic text-slate-600">المنتجات:</span>
                <span dir="ltr" className="font-latin">{selectedOrder.subtotal} {currency}</span>
              </div>
              {Number(selectedOrder.discount || 0) > 0 && (
                <div className="flex justify-between text-[#2DBE3C]">
                  <span className="font-arabic">الخصم ({selectedOrder.coupon_code || 'كوبون'}):</span>
                  <span dir="ltr" className="font-latin">-{selectedOrder.discount} {currency}</span>
                </div>
              )}
              <div className="flex justify-between">
                <span className="font-arabic text-slate-600">التوصيل:</span>
                <span dir="ltr" className="font-latin">{selectedOrder.delivery_fee} {currency}</span>
              </div>
              <div className="flex justify-between font-bold text-sm border-t pt-1">
                <span className="font-arabic">الإجمالي:</span>
                <span dir="ltr" className="font-latin text-[#E03A3E]">{selectedOrder.total} {currency}</span>
              </div>
            </div>

            {/* Status, Tracking & Notes */}
            <div className="space-y-2.5 no-print">
              <select
                value={selectedOrder.status}
                onChange={(e) => saveDetail(e.target.value as OrderStatus)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-arabic text-sm"
              >
                {STATUSES.map((s) => <option key={s} value={s}>{ORDER_STATUS_AR[s]}</option>)}
              </select>
              <input
                type="text"
                dir="ltr"
                value={tracking}
                onChange={(e) => setTracking(e.target.value)}
                placeholder="رقم التتبع ZR EXPRESS"
                className="w-full rounded-xl border border-slate-200 px-3 py-2 font-latin text-xs"
              />
              <textarea
                rows={2}
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="ملاحظات داخلية..."
                className="w-full rounded-xl border border-slate-200 p-2.5 font-arabic text-xs"
              />
              <button type="button" onClick={() => saveDetail()} className="w-full rounded-xl bg-[#00AEEF] py-2 font-arabic text-xs text-white cursor-pointer">
                حفظ التتبع والملاحظات
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
