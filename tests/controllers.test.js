const test = require('node:test');
const assert = require('node:assert/strict');

const User = require('../models/user');
const Cart = require('../models/cart');
const Order = require('../models/order');
const authController = require('../controllers/authController');
const userController = require('../controllers/userController');
const orderController = require('../controllers/orderController');

const createMockRes = () => {
  const res = {
    statusCode: 200,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(payload) {
      this.body = payload;
      return this;
    },
  };
  return res;
};

test('registerUser rejects admin creation without matching ADMIN_SECRET', async () => {
  process.env.ADMIN_SECRET = 'super-secret-code';
  const req = {
    body: {
      name: 'Test User',
      email: 'attacker@example.com',
      phone: '9876543210',
      password: 'Password1!',
      isAdmin: true,
      adminCode: 'admin2025',
    },
  };
  const res = createMockRes();

  await authController.registerUser(req, res);
  assert.equal(res.statusCode, 403);
  assert.match(res.body.message, /Invalid admin authorization code/i);
});

test('deleteUser uses User.findByIdAndDelete and cleans up Cart (Mongoose 8 safe)', async () => {
  const origFindDelete = User.findByIdAndDelete;
  const origCartDelete = Cart.deleteOne;
  let deletedUserId = null;
  let deletedCartFilter = null;

  User.findByIdAndDelete = async (id) => {
    deletedUserId = id;
    return { _id: id };
  };
  Cart.deleteOne = async (filter) => {
    deletedCartFilter = filter;
    return { deletedCount: 1 };
  };

  try {
    const req = { user: { _id: 'user-123' } };
    const res = createMockRes();
    await userController.deleteUser(req, res);

    assert.equal(res.statusCode, 200);
    assert.equal(deletedUserId, 'user-123');
    assert.deepEqual(deletedCartFilter, { user: 'user-123' });
  } finally {
    User.findByIdAndDelete = origFindDelete;
    Cart.deleteOne = origCartDelete;
  }
});

test('updateOrderStatus accepts processing and rejects unknown statuses', async () => {
  const origFindById = Order.findById;
  const validId = '507f1f77bcf86cd799439011';
  const fakeOrder = {
    _id: validId,
    orderType: 'dine-in',
    tableNumber: '4',
    orderItems: [],
    totalPrice: 250,
    status: 'pending',
    paymentMethod: 'Cash',
    toObject() {
      return { ...this };
    },
    async save() {
      return this;
    },
  };
  Order.findById = async () => fakeOrder;

  try {
    const resOk = createMockRes();
    await orderController.updateOrderStatus(
      { params: { id: validId }, body: { status: 'processing' } },
      resOk
    );
    assert.equal(resOk.statusCode, 200);
    assert.equal(resOk.body.order.status, 'processing');

    const resBad = createMockRes();
    await orderController.updateOrderStatus(
      { params: { id: validId }, body: { status: 'delivered' } },
      resBad
    );
    assert.equal(resBad.statusCode, 400);

    const resBadId = createMockRes();
    await orderController.updateOrderStatus(
      { params: { id: 'not-an-id' }, body: { status: 'processing' } },
      resBadId
    );
    assert.equal(resBadId.statusCode, 400);
  } finally {
    Order.findById = origFindById;
  }
});
