const express = require('express');
const router = express.Router();
const {
  getCart,
  addItem,
  updateItemQuantity,
  removeItem,
  clearCart,
  getCheckoutSummary
} = require('../controllers/cartController');
const protect = require('../middleware/auth');
const validate = require('../middleware/validate');
const { addItemSchema, updateItemSchema } = require('../validators/cartValidator');

router.use(protect);

router.get('/', getCart);
router.post('/items', validate(addItemSchema), addItem);
router.put('/items/:productId', validate(updateItemSchema), updateItemQuantity);
router.delete('/items/:productId', removeItem);
router.delete('/', clearCart);
router.get('/checkout', getCheckoutSummary);

module.exports = router;
