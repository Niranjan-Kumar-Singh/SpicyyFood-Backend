const express = require('express');
const {
  getAllCategories,
  getCategoriesOnly,
  addCategory,
  updateCategory,
  deleteCategory,
  getCategoryById,
} = require('../controllers/categoryController');
const { authenticateUser, isAdmin } = require('../middleware/authMiddleware');
const upload = require('../middleware/multerConfig');

const router = express.Router();

router.get('/', getAllCategories);
router.get('/names', getCategoriesOnly);
router.post('/', authenticateUser, isAdmin, upload.single('image'), addCategory);
router.put('/:id', authenticateUser, isAdmin, upload.single('image'), updateCategory);
router.delete('/:id', authenticateUser, isAdmin, deleteCategory);
router.get('/:id', getCategoryById);

module.exports = router;
