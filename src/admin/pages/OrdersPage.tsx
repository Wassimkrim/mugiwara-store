import React, { useMemo, useState } from 'react';
import { Download, Image as ImageIcon, Search } from 'lucide-react';
import OrderDetailDrawer from '../components/OrderDetailDrawer';
import {
  getOrderCustomImageCount,
  hasNoDeliveryDetails,
  isCustomOrHasImagesOrder,
} from '../utils/orderCustomImages';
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

const STATUSES: OrderStatus[] = [
  'new',
  'confirmed',
  'shipped',
  'delivered',
  'returned',
  'cancelled',
];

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
  const [search, setSearch] = useState('');
  const [statusF, setStatusF] = useState<'all' | OrderStatus>('all');
  const [wilayaF, setWilayaF] = useState('all');
  const [deliveryF, setDeliveryF] = useState<'all' | 'home' | 'desk'>('all');
  const [couponF, setCouponF] = useState<'all' | 'yes' | 'no'>('all');
  const [customOnly, setCustomOnly] = useState(false);
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const currency = settings.currency_label || 'DA';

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
      if (customOnly && !isCustomOrHasImagesOrder(o)) return false;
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
  }, [orders, search, customOnly, statusF, wilayaF, deliveryF, couponF, dateFrom, dateTo]);

  const exportCsv = () => {
    const rows = [
      'order_number,is_custom,customer_name,phone,wilaya,commune,delivery_type,subtotal,discount,coupon,delivery_fee,total,status,date',
    ];
    for (const o of filtered) {
      rows.push(
        `${o.order_number},${o.is_custom ? 'yes' : 'no'},"${o.customer_name}",${o.phone},"${o.wilaya_name}","${o.commune}",${o.delivery_type},${o.subtotal},${o.discount || 0},${o.coupon_code || ''},${o.delivery_fee},${o.total},${o.status},${o.created_at.slice(0, 10)}`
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

  return (
    <div dir="rtl" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-arabic text-xl font-bold text-[#1B5870]">
          إدارة الطلبات ({filtered.length})
        </h2>
        <button
          type="button"
          onClick={exportCsv}
          className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 font-arabic text-xs text-slate-700 cursor-pointer"
        >
          <Download className="h-4 w-4" />
          <span>تصدير CSV</span>
        </button>
      </div>

      {/* Filters */}
      <div className="rounded-2xl bg-white border border-slate-200 p-3 space-y-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="بحث برقم الطلب، اسم العميل، أو رقم الهاتف..."
              className="w-full rounded-xl border border-slate-200 pr-9 pl-3 py-2 font-arabic text-sm"
            />
          </div>

          <label className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={customOnly}
              onChange={(e) => setCustomOnly(e.target.checked)}
              className="h-4 w-4 accent-[#00AEEF] rounded cursor-pointer"
            />
            <span className="font-arabic text-xs font-semibold text-[#1B5870]">
              الطلبات المخصصة فقط
            </span>
          </label>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2">
          <select
            value={statusF}
            onChange={(e) => setStatusF(e.target.value as 'all' | OrderStatus)}
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-arabic text-xs"
          >
            <option value="all">كل الحالات</option>
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {ORDER_STATUS_AR[s]}
              </option>
            ))}
          </select>
          <select
            value={wilayaF}
            onChange={(e) => setWilayaF(e.target.value)}
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-arabic text-xs"
          >
            <option value="all">كل الولايات</option>
            {deliveryRates.map((r) => (
              <option key={r.wilaya_code} value={String(r.wilaya_code)}>
                {r.wilaya_code} - {r.wilaya_name}
              </option>
            ))}
          </select>
          <select
            value={deliveryF}
            onChange={(e) => setDeliveryF(e.target.value as 'all' | 'home' | 'desk')}
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-arabic text-xs"
          >
            <option value="all">كل التوصيل</option>
            <option value="home">للمنزل</option>
            <option value="desk">مكتب ZR</option>
          </select>
          <select
            value={couponF}
            onChange={(e) => setCouponF(e.target.value as 'all' | 'yes' | 'no')}
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-arabic text-xs"
          >
            <option value="all">الكوبونات: الكل</option>
            <option value="yes">استخدم كوبون</option>
            <option value="no">بدون كوبون</option>
          </select>
          <input
            type="date"
            dir="ltr"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-latin text-xs"
          />
          <input
            type="date"
            dir="ltr"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            className="rounded-xl border border-slate-200 px-2.5 py-1.5 font-latin text-xs"
          />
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
            {filtered.map((o) => {
              const imgCount = getOrderCustomImageCount(o);
              return (
                <tr
                  key={o.id}
                  onClick={() => onSelectOrder(o)}
                  className="hover:bg-[#F7FBFE] cursor-pointer"
                >
                  <td className="p-3">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span dir="ltr" className="font-latin text-xs text-[#00AEEF]">
                        {o.order_number}
                      </span>
                      {o.is_custom && (
                        <span className="rounded-md bg-purple-100 px-1.5 py-0.5 font-arabic text-[10px] font-bold text-purple-800">
                          طلب مخصص
                        </span>
                      )}
                      {imgCount > 0 && (
                        <span className="inline-flex items-center gap-0.5 rounded-md bg-[#EBF7FD] px-1.5 py-0.5 font-arabic text-[10px] font-semibold text-[#1B5870]">
                          <ImageIcon className="h-2.5 w-2.5 text-[#00AEEF]" />
                          <span>{imgCount} صور</span>
                        </span>
                      )}
                    </div>
                  </td>
                  <td className="p-3">
                    <p className="font-arabic text-xs text-slate-800 font-bold">
                      {o.customer_name}
                    </p>
                    <p dir="ltr" className="font-latin text-[11px] text-slate-500 text-right">
                      {o.phone}
                    </p>
                  </td>
                  <td className="p-3 font-arabic text-xs text-slate-600">
                    {hasNoDeliveryDetails(o) ? (
                      <span className="text-slate-400">بدون بيانات توصيل</span>
                    ) : (
                      o.wilaya_name
                    )}
                  </td>
                  <td dir="ltr" className="p-3 font-latin text-xs text-[#2DBE3C] text-right">
                    {o.coupon_code || '—'}
                  </td>
                  <td dir="ltr" className="p-3 font-latin text-xs text-slate-900 text-right tabular-nums">
                    {o.total} {currency}
                  </td>
                  <td className="p-3">
                    <span className="rounded-full bg-[#EBF7FD] px-2.5 py-0.5 font-arabic text-[11px] text-[#1B5870]">
                      {ORDER_STATUS_AR[o.status]}
                    </span>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      {/* Shared Detail Drawer */}
      <OrderDetailDrawer
        selectedOrder={selectedOrder}
        products={products}
        productTypes={productTypes}
        settings={settings}
        onClose={() => onSelectOrder(null)}
        onUpdateSelected={onSelectOrder}
        onRefresh={onRefresh}
      />
    </div>
  );
}
