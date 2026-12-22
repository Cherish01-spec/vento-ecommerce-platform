import PDFDocument from 'pdfkit';

import { inRupees } from './rupees.js';

// PDFKit's built-in Helvetica has no rupee glyph. Use the ISO code for reliable printing.
const rupees = new Intl.NumberFormat('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
export function formatMoney(paise) {
  return 'INR ' + rupees.format(paise / 100);
}

function formatAttributes(attributes) {
  if (!attributes) return '';
  const entries = attributes instanceof Map
    ? [...attributes.entries()]
    : Object.entries(attributes);
  return entries.map(([key, value]) => `${key}: ${value}`).join(', ');
}

export function streamOrderInvoice(res, snapshot, customer) {
  const order = inRupees(snapshot);
  const safeNumber = String(order.orderNumber).replace(/[^a-zA-Z0-9._-]/g, '_');
  res.set({
    'Content-Type': 'application/pdf',
    'Content-Disposition': `attachment; filename="vento-invoice-${safeNumber}.pdf"`,
    'Cache-Control': 'no-store',
  });

  const doc = new PDFDocument({ size: 'A4', margin: 48 });
  doc.pipe(res);

  const addr = order.shippingAddressSnapshot ?? {};
  const created = order.createdAt ? new Date(order.createdAt).toISOString().slice(0, 10) : '';

  doc.fontSize(22).font('Helvetica-Bold').text('VENTO', 48, 48);
  doc.fontSize(10).font('Helvetica').fillColor('#555555')
    .text(snapshot.currency === 'usd' ? 'Order receipt | INR equivalent at fixed rate 85'
      : 'Official Order Receipt & Tax Invoice', 48, 74);

  doc.fillColor('#000000').fontSize(10).font('Helvetica-Bold')
    .text(`Invoice #`, 360, 48, { width: 185, align: 'right' });
  doc.font('Helvetica').text(order.orderNumber, 360, 62, { width: 185, align: 'right' });
  doc.text(`Date: ${created}`, 360, 76, { width: 185, align: 'right' });
  doc.text(`Order Status: ${order.orderStatus}`, 360, 90, { width: 185, align: 'right' });
  doc.text(`Payment: ${order.paymentMethod} (${order.paymentStatus})`, 360, 104, { width: 185, align: 'right' });

  doc.moveTo(48, 128).lineTo(547, 128).strokeColor('#dddddd').stroke();

  doc.fontSize(11).font('Helvetica-Bold').fillColor('#000000').text('Bill / Ship To', 48, 144);
  doc.fontSize(10).font('Helvetica').fillColor('#222222');
  let addrY = 162;
  const addrLines = [
    addr.recipientName || customer?.name,
    customer?.email,
    addr.line1,
    addr.line2,
    [addr.city, addr.state, addr.postalCode].filter(Boolean).join(', '),
    addr.country,
    addr.phone,
  ].filter(Boolean);
  for (const line of addrLines) {
    doc.text(String(line), 48, addrY);
    addrY += 14;
  }

  let y = Math.max(addrY + 18, 260);
  const drawHeader = top => {
    doc.rect(48, top, 499, 24).fill('#f2f4f8');
    doc.fillColor('#111111').font('Helvetica-Bold').fontSize(9);
    doc.text('ITEM / SKU', 56, top + 7, { width: 240 });
    doc.text('QTY', 300, top + 7, { width: 45, align: 'right' });
    doc.text('UNIT PRICE', 355, top + 7, { width: 90, align: 'right' });
    doc.text('TOTAL', 450, top + 7, { width: 90, align: 'right' });
    return top + 30;
  };

  y = drawHeader(y);

  for (const item of order.items ?? []) {
    if (y > 700) {
      doc.addPage();
      y = drawHeader(48);
    }
    const attrs = formatAttributes(item.attributes);
    const label = attrs ? `${item.title}\nSKU: ${item.sku} · ${attrs}` : `${item.title}\nSKU: ${item.sku}`;
    const rowHeight = Math.max(28, doc.heightOfString(label, { width: 240 }) + 10);

    doc.fillColor('#000000').font('Helvetica-Bold').fontSize(9.5)
      .text(item.title, 56, y, { width: 240 });
    const titleHeight = doc.heightOfString(item.title, { width: 240 });
    doc.fillColor('#555555').font('Helvetica').fontSize(8.5)
      .text(attrs ? `SKU: ${item.sku} · ${attrs}` : `SKU: ${item.sku}`, 56, y + titleHeight + 2, { width: 240 });

    doc.fillColor('#000000').font('Helvetica').fontSize(9.5);
    doc.text(String(item.quantity), 300, y, { width: 45, align: 'right' });
    doc.text(formatMoney(item.unitPriceCents), 355, y, { width: 90, align: 'right' });
    doc.text(formatMoney(item.unitPriceCents * item.quantity), 450, y, { width: 90, align: 'right' });

    y += rowHeight + 4;
    doc.moveTo(48, y - 4).lineTo(547, y - 4).strokeColor('#eeeeee').stroke();
  }

  if (y > 670) {
    doc.addPage();
    y = 48;
  }

  y += 12;
  const summaryRows = [
    ['Subtotal', formatMoney(order.subtotalCents)],
    ...(order.discountCents > 0
      ? [[`Discount${order.couponCode ? ` (${order.couponCode})` : ''}`, `-${formatMoney(order.discountCents)}`]]
      : []),
    ['Shipping', order.shippingCents === 0 ? 'Free' : formatMoney(order.shippingCents)],
    ['Tax', formatMoney(order.taxCents)],
  ];

  doc.fontSize(10).font('Helvetica').fillColor('#333333');
  for (const [label, value] of summaryRows) {
    doc.text(label, 350, y, { width: 95, align: 'right' });
    doc.text(value, 450, y, { width: 90, align: 'right' });
    y += 18;
  }

  doc.moveTo(350, y).lineTo(547, y).strokeColor('#111111').stroke();
  y += 8;
  doc.fontSize(12).font('Helvetica-Bold').fillColor('#000000');
  doc.text('Total', 325, y, { width: 78, align: 'right' });
  doc.text(formatMoney(order.totalCents), 408, y, { width: 132, align: 'right' });

  doc.fontSize(8.5).font('Helvetica').fillColor('#666666')
    .text('Thank you for shopping with Vento.', 48, 760, { width: 499, align: 'center' });

  doc.end();
}
