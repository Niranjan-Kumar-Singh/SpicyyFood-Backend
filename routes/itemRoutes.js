const express = require('express');
const { authenticateUser, isAdmin } = require('../middleware/authMiddleware');
const {
  addItem,
  getAllItems,
  getItemById,
  getItemsByCategory,
  updateItem,
  deleteItemById,
} = require('../controllers/itemController');
const upload = require('../middleware/multerConfig');

const router = express.Router();

router.post('/', authenticateUser, isAdmin, upload.single('image'), addItem);
router.get('/', getAllItems);
router.get('/category/:categoryId', getItemsByCategory);
router.get('/:id', getItemById);
router.put('/:id', authenticateUser, isAdmin, upload.single('image'), updateItem);
router.delete('/:itemId', authenticateUser, isAdmin, deleteItemById);

module.exports = router;
