import { Router } from 'express';
import verifyToken from '../middleware/verifyToken.js';
import verifyAdmin from '../middleware/verifyAdmin.js';
import {
  getCategories, getSubcategories,
  createCategory, createSubcategory,
  updateCategory, deleteCategory,
  updateSubcategory, deleteSubcategory,
} from '../controllers/category.js';

const router = Router();

// Public
router.get('/', getCategories);
router.get('/:id/subcategories', getSubcategories);

// Admin only — categories
router.post('/', verifyToken, verifyAdmin, createCategory);
router.put('/:id', verifyToken, verifyAdmin, updateCategory);
router.delete('/:id', verifyToken, verifyAdmin, deleteCategory);

// Admin only — subcategories
router.post('/subcategories', verifyToken, verifyAdmin, createSubcategory);
router.put('/subcategories/:id', verifyToken, verifyAdmin, updateSubcategory);
router.delete('/subcategories/:id', verifyToken, verifyAdmin, deleteSubcategory);

export default router;
