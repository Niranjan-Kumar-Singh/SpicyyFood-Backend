const mongoose = require('mongoose');
const Order = require('../models/order');
const Cart = require('../models/cart');
const User = require('../models/user');
const Item = require('../models/item');
const Category = require('../models/category');

const VALID_STATUSES = ['pending', 'processing', 'shipped', 'completed', 'canceled'];
const VALID_PAYMENT_METHODS = ['Cash', 'Card', 'UPI', 'Online'];

const formatOrder = (order) => ({
  _id: order._id,
  id: order._id,
  orderType: order.orderType,
  tableNumber: order.tableNumber || null,
  pickupTime: order.pickupTime || null,
  customerName: order.customerName || order.user?.name || null,
  customerPhone: order.customerPhone || order.user?.phone || null,
  user: order.user,
  totalPrice: order.totalPrice,
  status: order.status,
  paymentMethod: order.paymentMethod,
  createdAt: order.createdAt,
  updatedAt: order.updatedAt,
  orderItems: order.orderItems.map((item) => ({
    productId: item.product?._id || item.product,
    name: item.name || item.product?.name,
    quantity: item.quantity,
    price: item.price,
    image: item.product?.image || null,
  })),
});

// @desc Create Order (Checkout)
// @route POST /api/orders/checkout
// @access Private
exports.createOrder = async (req, res) => {
  try {
    const { orderType, tableNumber, pickupTime, paymentMethod, name, phone } = req.body;

    if (!['dine-in', 'takeaway'].includes(orderType)) {
      return res.status(400).json({ message: 'Invalid order type' });
    }

    if (!VALID_PAYMENT_METHODS.includes(paymentMethod)) {
      return res.status(400).json({ message: 'Invalid payment method' });
    }

    if (orderType === 'dine-in' && !tableNumber?.toString().trim()) {
      return res.status(400).json({ message: 'Table number is required for dine-in orders' });
    }

    if (orderType === 'takeaway' && !pickupTime?.toString().trim()) {
      return res.status(400).json({ message: 'Pickup time is required for takeaway orders' });
    }

    const cart = await Cart.findOne({ user: req.user._id }).populate('items.item');
    if (!cart || cart.items.length === 0) {
      return res.status(400).json({ message: 'Your cart is empty' });
    }

    const validCartItems = cart.items.filter((entry) => Boolean(entry.item));
    if (validCartItems.length === 0) {
      return res.status(400).json({ message: 'No available menu items in your cart' });
    }

    const orderItems = validCartItems.map((entry) => ({
      product: entry.item._id,
      quantity: entry.quantity,
      price: entry.item.price,
      name: entry.item.name,
    }));

    const rawTotal = orderItems.reduce((sum, entry) => sum + entry.quantity * entry.price, 0);
    const totalPrice = Number(rawTotal.toFixed(2));

    const order = new Order({
      user: req.user._id,
      customerName: name?.trim() || req.user.name,
      customerPhone: phone?.trim() || req.user.phone,
      orderItems,
      totalPrice,
      paymentMethod,
      status: 'pending',
      orderType,
      tableNumber: orderType === 'dine-in' ? tableNumber.toString().trim() : undefined,
      pickupTime: orderType === 'takeaway' ? pickupTime.toString().trim() : undefined,
    });

    await order.save();

    cart.items = [];
    await cart.save();

    return res.status(201).json({
      message: 'Order placed successfully',
      order: formatOrder(order.toObject()),
    });
  } catch (error) {
    console.error('Error placing order:', error);
    return res.status(500).json({ message: 'Error placing order' });
  }
};

// @desc Get Order History for Logged-in User
// @route GET /api/orders
// @access Private
exports.getUserOrders = async (req, res) => {
  try {
    const orders = await Order.find({ user: req.user._id })
      .sort({ createdAt: -1 })
      .populate('orderItems.product', 'name price image')
      .lean();

    return res.status(200).json(orders.map(formatOrder));
  } catch (error) {
    console.error('Error fetching user orders:', error);
    return res.status(500).json({ message: 'Failed to fetch orders', error: error.message });
  }
};

// @desc Cancel a pending order owned by the logged-in user
// @route PATCH /api/orders/:id/cancel
// @access Private
exports.cancelUserOrder = async (req, res) => {
  try {
    if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
      return res.status(400).json({ message: 'Invalid order ID' });
    }
    const order = await Order.findOne({ _id: req.params.id, user: req.user._id });
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    if (order.status !== 'pending') {
      return res.status(400).json({ message: 'Only pending orders can be canceled' });
    }

    order.status = 'canceled';
    await order.save();

    return res.status(200).json({
      message: 'Order canceled successfully',
      order: formatOrder(order.toObject()),
    });
  } catch (error) {
    console.error('Error canceling order:', error);
    return res.status(500).json({ message: 'Failed to cancel order' });
  }
};

// @desc Admin: Get all orders across all users
// @route GET /api/orders/all
// @access Private (Admin)
exports.getAllOrders = async (req, res) => {
  try {
    const filter = {};
    if (req.query.status && VALID_STATUSES.includes(req.query.status.toLowerCase())) {
      filter.status = req.query.status.toLowerCase();
    }

    const orders = await Order.find(filter)
      .sort({ createdAt: -1 })
      .populate('user', 'name email phone')
      .populate('orderItems.product', 'name price image')
      .lean();

    return res.status(200).json(orders.map(formatOrder));
  } catch (error) {
    console.error('Error fetching all orders:', error);
    return res.status(500).json({ message: 'Failed to fetch orders' });
  }
};

// @desc Admin: Dashboard summary stats
// @route GET /api/orders/stats
// @access Private (Admin)
exports.getOrderStats = async (req, res) => {
  try {
    const [orderAgg, totalUsers, totalItems, totalCategories] = await Promise.all([
      Order.aggregate([
        {
          $group: {
            _id: null,
            totalOrders: { $sum: 1 },
            pendingOrders: {
              $sum: { $cond: [{ $in: ['$status', ['pending', 'processing']] }, 1, 0] },
            },
            completedOrders: {
              $sum: { $cond: [{ $eq: ['$status', 'completed'] }, 1, 0] },
            },
            totalRevenue: {
              $sum: { $cond: [{ $ne: ['$status', 'canceled'] }, { $ifNull: ['$totalPrice', 0] }, 0] },
            },
          },
        },
      ]),
      User.countDocuments(),
      Item.countDocuments(),
      Category.countDocuments(),
    ]);

    const summary = orderAgg[0] || {};
    return res.status(200).json({
      totalOrders: summary.totalOrders || 0,
      pendingOrders: summary.pendingOrders || 0,
      completedOrders: summary.completedOrders || 0,
      totalRevenue: Number((summary.totalRevenue || 0).toFixed(2)),
      totalUsers,
      totalItems,
      totalCategories,
    });
  } catch (error) {
    console.error('Error fetching order stats:', error);
    return res.status(500).json({ message: 'Failed to load dashboard statistics' });
  }
};

// @desc Admin: Update Order Status
// @route PUT /api/orders/:id/status
// @access Private (Admin)
exports.updateOrderStatus = async (req, res) => {
  const normalizedStatus = req.body.status?.toLowerCase();

  if (!VALID_STATUSES.includes(normalizedStatus)) {
    return res.status(400).json({
      message: `Invalid status. Valid statuses are: ${VALID_STATUSES.join(', ')}`,
    });
  }

  if (!mongoose.Types.ObjectId.isValid(req.params.id)) {
    return res.status(400).json({ message: 'Invalid order ID' });
  }

  try {
    const order = await Order.findById(req.params.id);
    if (!order) {
      return res.status(404).json({ message: 'Order not found' });
    }

    order.status = normalizedStatus;
    await order.save();

    return res.status(200).json({
      message: `Order status updated to ${normalizedStatus}`,
      order: formatOrder(order.toObject()),
    });
  } catch (error) {
    console.error('Error updating order status:', error);
    return res.status(500).json({ message: 'Internal server error', error: error.message });
  }
};
