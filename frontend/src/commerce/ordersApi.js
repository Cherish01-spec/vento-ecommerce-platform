import { withProgress } from '../activity';
import { apiUrl, getSessionToken } from '../auth/api';

export function downloadOrderInvoice(orderNumber) {
  return withProgress(downloadInvoice(orderNumber));
}

async function downloadInvoice(orderNumber) {
  const token = getSessionToken();
  const response = await fetch(apiUrl('orders/' + encodeURIComponent(orderNumber) + '/invoice'), {
    credentials: 'include',
    cache: 'no-store',
    ...(token && { headers: { Authorization: `Bearer ${token}` } }),
  });
  if (!response.ok) {
    let message = 'Could not download invoice.';
    try {
      const json = await response.json();
      if (json?.error?.message) message = json.error.message;
    } catch {
      // Ignore non-JSON failure bodies.
    }
    throw new Error(message);
  }
  const blob = await response.blob();
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `vento-invoice-${orderNumber}.pdf`;
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export const orderStatusLabels = {
  PENDING_PAYMENT: 'Pending payment',
  CONFIRMED: 'Confirmed',
  SHIPPED: 'Shipped',
  DELIVERED: 'Delivered',
  CANCELLED: 'Cancelled',
};

export const paymentStatusLabels = {
  PENDING: 'Pending',
  DUE: 'Due on delivery',
  PAID: 'Paid',
  FAILED: 'Failed',
  EXPIRED: 'Expired',
  CANCELLED: 'Cancelled',
  REFUND_PENDING: 'Refund pending',
  REFUNDED: 'Refunded',
};

export const paymentMethodLabels = {
  STRIPE: 'Stripe Sandbox',
  DEMO_SIM: 'Demo Simulator',
  COD: 'Cash on Delivery',
};
