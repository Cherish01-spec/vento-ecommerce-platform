import mongoose from 'mongoose';

export const slugPattern = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
export const attributePattern = /^(?!constructor$|prototype$)[a-z][a-z0-9_-]{0,39}$/;

const template = new mongoose.Schema({
  key: { type: String, required: true, trim: true, lowercase: true, match: attributePattern },
  label: { type: String, required: true, trim: true },
  values: [{ type: String, trim: true, required: true }],
}, { _id: false });

const categorySchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  slug: { type: String, required: true, unique: true, lowercase: true, trim: true, match: slugPattern },
  parentId: { type: mongoose.Schema.Types.ObjectId, ref: 'Category', default: null, index: true },
  attributeTemplates: {
    type: [template],
    validate: items => new Set(items.map(item => item.key)).size === items.length,
  },
}, { timestamps: true });

categorySchema.pre('validate', async function () {
  if (!this.isModified('parentId')) return;
  const visited = new Set([this.id]);
  let parent = this.parentId;
  while (parent) {
    if (visited.has(String(parent))) return this.invalidate('parentId', 'Category cycle.');
    visited.add(String(parent));
    const row = await this.constructor.findById(parent).select('parentId').session(this.$session()).lean();
    if (!row) return this.invalidate('parentId', 'Parent category does not exist.');
    parent = row.parentId;
  }
});

export const Category = mongoose.model('Category', categorySchema);
