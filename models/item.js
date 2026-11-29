const mongoose = require('mongoose');

const itemSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    price: { type: Number, required: true, min: 0 },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    image: { type: String, required: true },
    isBestSeller: { type: Boolean, default: false },
    isSpecial: { type: Boolean, default: false },
    isVeg: { type: Boolean, default: true },
    spiceLevel: {
      type: String,
      enum: ['mild', 'medium', 'hot'],
      default: 'medium',
    },
    isAvailable: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Performance indexes
itemSchema.index({ categoryId: 1 });
itemSchema.index({ isBestSeller: 1 });
itemSchema.index({ isSpecial: 1 });
itemSchema.index({ isVeg: 1 });
itemSchema.index({ name: 'text', description: 'text' });

module.exports = mongoose.model('Item', itemSchema);
