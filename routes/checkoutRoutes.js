const express = require('express');
const { authenticateUser, isAdmin } = require('../middleware/authMiddleware');
const {
  createOrder,
  getUserOrders,
  updateOrderStatus,
} = require('../controllers/orderController');

const router = express.Router();

// Backward-compatible aliases routed through unified orderController
router.post('/', authenticateUser, createOrder);
router.get('/', authenticateUser, getUserOrders);
router.put('/:id/status', authenticateUser, isAdmin, updateOrderStatus);

module.exports = router;
