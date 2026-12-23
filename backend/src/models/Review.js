import mongoose from 'mongoose';

const reviewVoteSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  value: { type: String, enum: ['helpful', 'not_helpful'], required: true },
  updatedAt: { type: Date, default: Date.now },
}, { _id: false });

const reviewSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  productId: { type: mongoose.Schema.Types.ObjectId, ref: 'Product', required: true },
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true },
  authorName: { type: String, trim: true },
  authorLocation: { type: String, trim: true, default: '' },
  variantLabel: { type: String, trim: true, default: '' },
  rating: { type: Number, required: true, min: 1, max: 5, validate: Number.isInteger },
  title: { type: String, trim: true },
  body: { type: String, trim: true },
  helpfulCount: { type: Number, default: 0, min: 0 },
  notHelpfulCount: { type: Number, default: 0, min: 0 },
  votes: { type: [reviewVoteSchema], default: [], select: false },
  isVerifiedPurchase: { type: Boolean, default: false },
}, { timestamps: true });

reviewSchema.index({ userId: 1, productId: 1 }, { unique: true });
reviewSchema.index({ productId: 1, helpfulCount: -1, createdAt: -1 });
reviewSchema.index({ productId: 1, isVerifiedPurchase: 1, rating: 1, createdAt: -1 });
reviewSchema.index({ _id: 1, 'votes.userId': 1 });

export const Review = mongoose.model('Review', reviewSchema);
