const Cart = require('../models/cart');
const Item = require('../models/item');

/**
 * Populate cart items and prune any orphaned references (deleted menu items).
 */
const hydrateCart = async (cart) => {
  if (!cart) return { items: [] };
  await cart.populate('items.item');
  const validItems = cart.items.filter((entry) => Boolean(entry.item));
  if (validItems.length !== cart.items.length) {
    cart.items = validItems;
    await cart.save();
  }
  return cart;
};

// @desc Get current user's cart
// @route GET /api/cart
// @access Private
exports.getCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });
    const hydrated = await hydrateCart(cart);
    return res.status(200).json(hydrated);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc Add an item to the cart
// @route POST /api/cart
// @access Private
exports.addToCart = async (req, res) => {
  const { itemId, quantity = 1 } = req.body;
  const qty = Number(quantity);

  if (!itemId || Number.isNaN(qty) || qty <= 0) {
    return res.status(400).json({ message: 'Invalid item ID or quantity' });
  }

  try {
    const item = await Item.findById(itemId);
    if (!item) return res.status(404).json({ message: 'Item not found' });

    let cart = await Cart.findOne({ user: req.user._id });
    if (!cart) {
      cart = new Cart({ user: req.user._id, items: [] });
    }

    const cartItemIndex = cart.items.findIndex(
      (cartItem) => cartItem.item && cartItem.item.toString() === itemId
    );

    if (cartItemIndex > -1) {
      cart.items[cartItemIndex].quantity += qty;
    } else {
      cart.items.push({ item: itemId, quantity: qty });
    }

    await cart.save();
    const hydrated = await hydrateCart(cart);

    return res.status(200).json({ message: 'Item added to cart', cart: hydrated });
  } catch (error) {
    return res.status(500).json({ message: 'Error adding item to cart' });
  }
};

// @desc Remove an item from the cart
// @route DELETE /api/cart/:itemId
// @access Private
exports.removeFromCart = async (req, res) => {
  const { itemId } = req.params;

  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ message: 'Cart not found' });

    cart.items = cart.items.filter(
      (cartItem) => cartItem.item && cartItem.item.toString() !== itemId
    );

    await cart.save();
    const hydrated = await hydrateCart(cart);
    return res.status(200).json(hydrated);
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};

// @desc Update item quantity in cart
// @route PUT /api/cart/:itemId
// @access Private
exports.updateCartQuantity = async (req, res) => {
  const { itemId } = req.params;
  const qty = Number(req.body.quantity);

  if (Number.isNaN(qty) || qty <= 0) {
    return res.status(400).json({ message: 'Quantity must be at least 1' });
  }

  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(404).json({ message: 'Cart not found' });

    const itemIndex = cart.items.findIndex(
      (cartItem) => cartItem.item && cartItem.item.toString() === itemId
    );
    if (itemIndex === -1) return res.status(404).json({ message: 'Item not found in cart' });

    cart.items[itemIndex].quantity = qty;

    await cart.save();
    const hydrated = await hydrateCart(cart);
    return res.status(200).json({ message: 'Cart updated', cart: hydrated });
  } catch (error) {
    return res.status(500).json({ message: 'Error updating cart quantity', error: error.message });
  }
};

// @desc Clear current user's cart
// @route DELETE /api/cart
// @access Private
exports.clearCart = async (req, res) => {
  try {
    const cart = await Cart.findOne({ user: req.user._id });
    if (!cart) return res.status(200).json({ items: [] });

    cart.items = [];
    await cart.save();
    return res.status(200).json({ message: 'Cart cleared', items: [] });
  } catch (error) {
    return res.status(500).json({ message: error.message });
  }
};
