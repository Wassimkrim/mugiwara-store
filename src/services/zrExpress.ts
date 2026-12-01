import type { Order } from '../types/store';

export interface ZrExpressShipmentResult {
  success: boolean;
  tracking_number?: string;
  message: string;
}

/**
 * Placeholder service for ZR EXPRESS shipment creation.
 * IMPORTANT: The real ZR EXPRESS API call MUST be executed from a Supabase Edge Function
 * (e.g., supabase.functions.invoke('create-zr-shipment', { body: { orderId: order.id } }))
 * so that the ZR EXPRESS API token/key stays strictly secret on the server and is never
 * exposed in the browser bundle.
 */
export async function createZrExpressShipment(
  order: Order
): Promise<ZrExpressShipmentResult> {
  if (import.meta.env.DEV) {
    console.info('[ZR EXPRESS placeholder] Ready to dispatch order:', order.order_number);
  }
  return {
    success: false,
    message:
      'تم تجهيز الطلب. لإرسال الشحنة تلقائياً، قم بربط دالة Supabase Edge Function الخاصة بـ ZR EXPRESS وأدخل رمز التتبع يدوياً حالياً.',
  };
}
