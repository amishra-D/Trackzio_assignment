const Cart = require('../models/Cart');
const Product = require('../models/Product');
const { calculatePricing } = require('../utils/campaignEngine');

const getCartAndSummary = async (userId) => {
  let cart = await Cart.findOne({ userId });
  if (!cart) {
    cart = await Cart.create({ userId, items: [] });
  }
  await cart.populate('items.productId');
  const validItems = cart.items.filter(item => item.productId !== null && item.productId !== undefined);
  if (validItems.length !== cart.items.length) {
    cart.items = validItems;
    await cart.save();
  }

  const formattedItems = cart.items.map(item => ({
    product: item.productId,
    quantity: item.quantity
  }));

  const pricingSummary = calculatePricing(formattedItems);

  return {
    cart: {
      userId: cart.userId,
      items: cart.items.map(item => ({
        product: {
          id: item.productId._id,
          name: item.productId.name,
          category: item.productId.category,
          price: item.productId.price,
          stock: item.productId.stock
        },
        quantity: item.quantity,
        subtotal: Math.round(item.productId.price * item.quantity * 100) / 100
      })),
      updatedAt: cart.updatedAt
    },
    summary: pricingSummary
  };
};


const getCart = async (req, res, next) => {
  try {
    const data = await getCartAndSummary(req.user._id);
    res.json({
      success: true,
      ...data
    });
  } catch (error) {
    next(error);
  }
};


const addItem = async (req, res, next) => {
  try {
    const { productId, quantity } = req.body;
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found in catalog'
      });
    }

    let cart = await Cart.findOne({ userId: req.user._id });
    if (!cart) {
      cart = await Cart.create({ userId: req.user._id, items: [] });
    }

    const existingItem = cart.items.find(item => item.productId.toString() === productId);
    const targetQuantity = existingItem ? existingItem.quantity + quantity : quantity;

    if (product.stock < targetQuantity) {
      return res.status(400).json({
        success: false,
        message: `Insufficient product stock. Available: ${product.stock}, Requested: ${targetQuantity}`
      });
    }

    if (existingItem) {
      existingItem.quantity = targetQuantity;
    } else {
      cart.items.push({ productId, quantity });
    }

    await cart.save();

    const data = await getCartAndSummary(req.user._id);
    res.json({
      success: true,
      message: 'Item added/updated in cart',
      ...data
    });
  } catch (error) {
    next(error);
  }
};

const updateItemQuantity = async (req, res, next) => {
  try {
    const { productId } = req.params;
    const { quantity } = req.body;
    const product = await Product.findById(productId);
    if (!product) {
      return res.status(404).json({
        success: false,
        message: 'Product not found in catalog'
      });
    }

    if (product.stock < quantity) {
      return res.status(400).json({
        success: false,
        message: `Insufficient product stock. Available: ${product.stock}, Requested: ${quantity}`
      });
    }

    const cart = await Cart.findOne({ userId: req.user._id });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found'
      });
    }

    const itemIndex = cart.items.findIndex(item => item.productId.toString() === productId);
    if (itemIndex === -1) {
      return res.status(404).json({
        success: false,
        message: 'Item not found in your cart'
      });
    }
    cart.items[itemIndex].quantity = quantity;
    await cart.save();

    const data = await getCartAndSummary(req.user._id);
    res.json({
      success: true,
      message: 'Cart item quantity updated',
      ...data
    });
  } catch (error) {
    next(error);
  }
};

const removeItem = async (req, res, next) => {
  try {
    const { productId } = req.params;

    const cart = await Cart.findOne({ userId: req.user._id });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found'
      });
    }

    const initialLength = cart.items.length;
    cart.items = cart.items.filter(item => item.productId.toString() !== productId);

    if (cart.items.length === initialLength) {
      return res.status(404).json({
        success: false,
        message: 'Item not found in your cart'
      });
    }

    await cart.save();

    const data = await getCartAndSummary(req.user._id);
    res.json({
      success: true,
      message: 'Item removed from cart',
      ...data
    });
  } catch (error) {
    next(error);
  }
};

const clearCart = async (req, res, next) => {
  try {
    const cart = await Cart.findOne({ userId: req.user._id });
    if (!cart) {
      return res.status(404).json({
        success: false,
        message: 'Cart not found'
      });
    }

    cart.items = [];
    await cart.save();

    const data = await getCartAndSummary(req.user._id);
    res.json({
      success: true,
      message: 'Cart cleared successfully',
      ...data
    });
  } catch (error) {
    next(error);
  }
};


const getCheckoutSummary = async (req, res, next) => {
  try {
    const data = await getCartAndSummary(req.user._id);
    res.json({
      success: true,
      message: 'Checkout summary calculated successfully',
      ...data
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getCart,
  addItem,
  updateItemQuantity,
  removeItem,
  clearCart,
  getCheckoutSummary
};
