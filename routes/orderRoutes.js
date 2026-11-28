const express = require('express');
const {
  createOrder,
  updateOrderStatus,
  getUserOrders,
  getAllOrders,
  getOrderStats,
  cancelUserOrder,
} = require('../controllers/orderController');
const { authenticateUser, isAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

router.post('/checkout', authenticateUser, createOrder);
router.get('/all', authenticateUser, isAdmin, getAllOrders);
router.get('/stats', authenticateUser, isAdmin, getOrderStats);
router.get('/', authenticateUser, getUserOrders);
router.patch('/:id/cancel', authenticateUser, cancelUserOrder);
router.put('/:id/status', authenticateUser, isAdmin, updateOrderStatus);

module.exports = router;
