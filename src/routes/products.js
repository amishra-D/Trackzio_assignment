const express = require('express');
const router = express.Router();
const { getProducts, createProduct, seedProducts } = require('../controllers/productController');
const validate = require('../middleware/validate');
const { createProductSchema } = require('../validators/cartValidator');
const protect = require('../middleware/auth');

router.get('/', getProducts);
router.use(protect);
router.post('/', validate(createProductSchema), createProduct);
router.post('/seed', seedProducts);

module.exports = router;
