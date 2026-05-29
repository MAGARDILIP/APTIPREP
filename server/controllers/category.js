import Category from '../models/Category.js';
import Subcategory from '../models/Subcategory.js';

// Get all categories with subcategories
export const getCategories = async (req, res) => {
  try {
    const categories = await Category.find().sort({ order: 1 });
    const subcategories = await Subcategory.find().sort({ order: 1 });

    const result = categories.map(cat => ({
      ...cat.toJSON(),
      subcategories: subcategories.filter(
        sub => sub.categoryId.toString() === cat._id.toString()
      ),
    }));

    res.json({ categories: result });
  } catch (error) {
    console.error('Get categories error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Get subcategories for a category
export const getSubcategories = async (req, res) => {
  try {
    const { id } = req.params;
    const subcategories = await Subcategory.find({ categoryId: id }).sort({ order: 1 });
    res.json({ subcategories });
  } catch (error) {
    console.error('Get subcategories error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Admin: Create category
export const createCategory = async (req, res) => {
  try {
    const { name, icon, description } = req.body;
    const slug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

    const existing = await Category.findOne({ slug });
    if (existing) {
      return res.status(409).json({ message: 'Category already exists' });
    }

    const maxOrder = await Category.findOne().sort({ order: -1 });
    const order = (maxOrder?.order || 0) + 1;

    const category = await Category.create({ name, slug, icon: icon || '📚', description, order });
    res.status(201).json({ message: 'Category created', category });
  } catch (error) {
    console.error('Create category error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Admin: Create subcategory
export const createSubcategory = async (req, res) => {
  try {
    const { categoryId, name, description } = req.body;
    const slug = name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');

    const category = await Category.findById(categoryId);
    if (!category) {
      return res.status(404).json({ message: 'Category not found' });
    }

    const existing = await Subcategory.findOne({ categoryId, slug });
    if (existing) {
      return res.status(409).json({ message: 'Subcategory already exists in this category' });
    }

    const maxOrder = await Subcategory.findOne({ categoryId }).sort({ order: -1 });
    const order = (maxOrder?.order || 0) + 1;

    const subcategory = await Subcategory.create({ categoryId, name, slug, description, order });
    res.status(201).json({ message: 'Subcategory created', subcategory });
  } catch (error) {
    console.error('Create subcategory error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Admin: Update category
export const updateCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = {};
    if (req.body.name) {
      updates.name = req.body.name;
      updates.slug = req.body.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    }
    if (req.body.icon) updates.icon = req.body.icon;
    if (req.body.description !== undefined) updates.description = req.body.description;
    if (req.body.isActive !== undefined) updates.isActive = req.body.isActive;

    const category = await Category.findByIdAndUpdate(id, updates, { new: true });
    if (!category) return res.status(404).json({ message: 'Category not found' });

    res.json({ message: 'Category updated', category });
  } catch (error) {
    console.error('Update category error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Admin: Delete category (Archive)
export const deleteCategory = async (req, res) => {
  try {
    const { id } = req.params;
    const category = await Category.findByIdAndUpdate(id, { isActive: false }, { new: true });
    if (!category) return res.status(404).json({ message: 'Category not found' });
    res.json({ message: 'Category archived successfully', category });
  } catch (error) {
    console.error('Delete category error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Admin: Update subcategory
export const updateSubcategory = async (req, res) => {
  try {
    const { id } = req.params;
    const updates = {};
    if (req.body.name) {
      updates.name = req.body.name;
      updates.slug = req.body.name.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
    }
    if (req.body.description !== undefined) updates.description = req.body.description;

    const subcategory = await Subcategory.findByIdAndUpdate(id, updates, { new: true });
    if (!subcategory) return res.status(404).json({ message: 'Subcategory not found' });

    res.json({ message: 'Subcategory updated', subcategory });
  } catch (error) {
    console.error('Update subcategory error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};

// Admin: Delete subcategory
export const deleteSubcategory = async (req, res) => {
  try {
    const { id } = req.params;
    const subcategory = await Subcategory.findByIdAndDelete(id);
    if (!subcategory) return res.status(404).json({ message: 'Subcategory not found' });
    res.json({ message: 'Subcategory deleted' });
  } catch (error) {
    console.error('Delete subcategory error:', error);
    res.status(500).json({ message: 'Server error' });
  }
};
