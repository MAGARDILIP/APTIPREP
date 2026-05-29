import mongoose from 'mongoose';

const subcategorySchema = new mongoose.Schema({
  categoryId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Category',
    required: true,
  },
  name: {
    type: String,
    required: [true, 'Subcategory name is required'],
    trim: true,
  },
  slug: {
    type: String,
    required: true,
    lowercase: true,
  },
  description: {
    type: String,
    default: '',
  },
  order: {
    type: Number,
    default: 0,
  },
}, {
  timestamps: true,
});

subcategorySchema.index({ categoryId: 1 });
subcategorySchema.index({ slug: 1 });
subcategorySchema.index({ categoryId: 1, slug: 1 }, { unique: true });

const Subcategory = mongoose.model('Subcategory', subcategorySchema);
export default Subcategory;
