import mongoose from 'mongoose';
import { integer, methods, paymentStates, ref, settlementCurrency, shipping, text } from './fields.js';

const item = new mongoose.Schema({
  productId: ref('Product'), variantId: ref('ProductVariant'), sku: text, title: text,
  attributes: { type: Map, of: String, default: () => ({}) },
  quantity: integer(1), unitPriceCents: integer(1),
}, { _id: false });

const facilityTypes = ['ORIGIN_WAREHOUSE', 'REGIONAL_HUB', 'SORTING_GODOWN', 'LOCAL_DISPATCH', 'DESTINATION'];

const trackingEvent = new mongoose.Schema({
  status: { type: String, required: true, trim: true },
  title: { type: String, required: true, trim: true },
  description: { type: String, trim: true, default: '' },
  location: { type: String, required: true, trim: true },
  hubCode: { type: String, trim: true, default: '' },
  facilityType: { type: String, enum: facilityTypes, required: true },
  lng: { type: Number, required: true },
  lat: { type: Number, required: true },
  timestamp: { type: Date, required: true },
}, { _id: false });

const routeStop = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  hubCode: { type: String, required: true, trim: true },
  city: { type: String, required: true, trim: true },
  state: { type: String, trim: true, default: '' },
  facilityType: { type: String, enum: facilityTypes, required: true },
  lng: { type: Number, required: true },
  lat: { type: Number, required: true },
  status: { type: String, enum: ['PASSED', 'CURRENT', 'UPCOMING'], required: true },
  arrivedAt: Date,
}, { _id: false });

const trackingSchema = new mongoose.Schema({
  trackingNumber: { type: String, trim: true },
  carrier: { type: String, trim: true },
  estimatedDeliveryAt: Date,
  events: { type: [trackingEvent], default: [] },
  route: {
    origin: {
      name: String,
      hubCode: String,
      city: String,
      state: String,
      lng: Number,
      lat: Number,
    },
    stops: { type: [routeStop], default: [] },
    destination: {
      city: String,
      state: String,
      postalCode: String,
      lng: Number,
      lat: Number,
    },
    progress: { type: Number, min: 0, max: 1 },
    currentPosition: {
      lng: Number,
      lat: Number,
      label: String,
    },
  },
}, { _id: false });

const schema = new mongoose.Schema({
  orderNumber: { ...text, unique: true },
  userId: ref('User'),
  items: { type: [item], validate: items => items.length > 0 },
  cartVersion: integer(),
  currency: settlementCurrency,
  subtotalCents: integer(1), discountCents: integer(), shippingCents: integer(),
  taxCents: integer(), totalCents: integer(),
  couponCode: String,
  shippingAddressSnapshot: { type: new mongoose.Schema(shipping, { _id: false }), required: true },
  paymentMethod: { ...text, enum: methods },
  paymentStatus: { ...text, enum: paymentStates },
  orderStatus: { ...text, enum: ['PENDING_PAYMENT', 'CONFIRMED', 'SHIPPED', 'DELIVERED', 'CANCELLED'] },
  tracking: { type: trackingSchema, default: undefined },
}, { timestamps: true });
schema.index({ userId: 1, createdAt: -1 });
schema.index({ userId: 1, couponCode: 1, orderStatus: 1 });
export const Order = mongoose.model('Order', schema);
