import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Image as ImageIcon, Search, Sparkles } from 'lucide-react';
import OrderDetailDrawer from '../components/OrderDetailDrawer';
import {
  getSignedCustomDesignUrlMap,
  normalizeCustomDesignPath,
} from '../../services/adminService';
import {
  getOrderAllImageEntries,
  getOrderCustomImageCount,
  hasNoDeliveryDetails,
  isCustomOrHasImagesOrder,
} from '../utils/orderCustomImages';
import {
  ORDER_STATUS_AR,
  type Order,
  type Product,
  type ProductType,
  type StoreSettings,
} from '../../types/store';

interface CustomOrdersPageProps {
  orders: Order[];
  products: Product[];
  productTypes: ProductType[];
  settings: StoreSettings;
  selectedOrder: Order | null;
  onSelectOrder: (o: Order | null) => void;
  onRefresh: () => Promise<void>;
}

export default function CustomOrdersPage({
  orders,
  products,
  productTypes,
  settings,
  selectedOrder,
  onSelectOrder,
  onRefresh,
}: CustomOrdersPageProps) {
  const [search, setSearch] = useState('');
  const [thumbMap, setThumbMap] = useState<Record<string, string>>({});

  const customOrders = useMemo(() => {
    const q = search.trim().toLowerCase();
    return orders
      .filter((o) => isCustomOrHasImagesOrder(o))
      .filter((o) => {
        if (!q) return true;
        return (
          o.customer_name.toLowerCase().includes(q) ||
          o.phone.includes(q) ||
          o.order_number.toLowerCase().includes(q) ||
          o.wilaya_name.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => (b.created_at || '').localeCompare(a.created_at || ''));
  }, [orders, search]);

  const firstImageEntriesKey = useMemo(() => {
    const entries = customOrders
      .map((o) => getOrderAllImageEntries(o)[0] || '')
      .filter(Boolean);
    return entries.join('|');
  }, [customOrders]);

  useEffect(() => {
    if (!firstImageEntriesKey) {
      setThumbMap({});
      return;
    }
    let active = true;
    const entries = firstImageEntriesKey.split('|').filter(Boolean);
    getSignedCustomDesignUrlMap(entries)
      .then((res) => {
        if (active) setThumbMap(res.urlMap);
      })
      .catch(() => {
        if (active) setThumbMap({});
      });
    return () => {
      active = false;
    };
  }, [firstImageEntriesKey]);

  return (
    <div dir="rtl" className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-[#00AEEF]" />
          <h2 className="font-arabic text-xl font-bold text-[#1B5870]">
            الطلبات المخصصة ({customOrders.length})
          </h2>
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 p-3">
        <div className="relative">
          <Search className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="بحث برقم الطلب، العميل، الهاتف، أو الولاية..."
            className="w-full rounded-xl border border-slate-200 pr-9 pl-3 py-2 font-arabic text-sm"
          />
        </div>
      </div>

      <div className="rounded-2xl bg-white border border-slate-200 overflow-x-auto">
        {customOrders.length === 0 ? (
          <p className="py-12 text-center font-arabic text-sm text-slate-400">
            لا توجد طلبات مخصصة حالياً
          </p>
        ) : (
          <table className="w-full text-right text-sm">
            <thead className="bg-slate-50 text-slate-600 font-arabic text-xs">
              <tr>
                <th className="p-3">المعاينة</th>
                <th className="p-3">رقم الطلب</th>
                <th className="p-3">العميل</th>
                <th className="p-3">الهاتف</th>
                <th className="p-3">الولاية</th>
                <th className="p-3">الصور</th>
                <th className="p-3">الحالة</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {customOrders.map((o) => {
                const entries = getOrderAllImageEntries(o);
                const firstRaw = entries[0] || '';
                const firstNorm = firstRaw ? normalizeCustomDesignPath(firstRaw) : '';
                const thumbUrl = firstRaw
                  ? thumbMap[firstRaw] || (firstNorm ? thumbMap[firstNorm] : '') || ''
                  : '';
                const imgCount = getOrderCustomImageCount(o);

                return (
                  <tr
                    key={o.id}
                    onClick={() => onSelectOrder(o)}
                    className="hover:bg-[#F7FBFE] cursor-pointer"
                  >
                    <td className="p-3">
                      <div className="h-12 w-12 rounded-xl overflow-hidden border border-slate-200 bg-slate-100 flex items-center justify-center shrink-0">
                        {thumbUrl ? (
                          <img
                            src={thumbUrl}
                            alt={o.order_number}
                            className="h-full w-full object-cover"
                          />
                        ) : imgCount > 0 ? (
                          <ImageIcon className="h-5 w-5 text-[#00AEEF]" />
                        ) : (
                          <AlertTriangle className="h-5 w-5 text-amber-500" />
                        )}
                      </div>
                    </td>
                    <td className="p-3">
                      <span dir="ltr" className="font-latin text-xs text-[#00AEEF]">
                        {o.order_number}
                      </span>
                    </td>
                    <td className="p-3 font-arabic text-xs font-bold text-slate-800">
                      {o.customer_name}
                    </td>
                    <td dir="ltr" className="p-3 font-latin text-xs text-slate-600 text-right">
                      {o.phone}
                    </td>
                    <td className="p-3 font-arabic text-xs text-slate-600">
                      {hasNoDeliveryDetails(o) ? (
                        <span className="text-slate-400">بدون بيانات توصيل</span>
                      ) : (
                        o.wilaya_name
                      )}
                    </td>
                    <td className="p-3">
                      <span className="inline-flex items-center gap-1 rounded-md bg-[#EBF7FD] px-2 py-0.5 font-arabic text-[11px] font-semibold text-[#1B5870]">
                        <ImageIcon className="h-3 w-3 text-[#00AEEF]" />
                        <span>{imgCount} صور</span>
                      </span>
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
        )}
      </div>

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
