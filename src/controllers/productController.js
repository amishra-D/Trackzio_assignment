const Product = require('../models/Product');

const getProducts = async (req, res, next) => {
  try {
    const products = await Product.find({});
    res.json({
      success: true,
      count: products.length,
      products,
    });
  } catch (error) {
    next(error);
  }
};

const createProduct = async (req, res, next) => {
  try {
    const { name, description, category, price, stock } = req.body;
    const product = await Product.create({
      name,
      description,
      category,
      price,
      stock,
    });
    res.status(201).json({
      success: true,
      product,
    });
  } catch (error) {
    next(error);
  }
};

const seedProducts = async (req, res, next) => {
  try {
    await Product.deleteMany({});

    const sampleProducts = [
      {
        name: 'Wireless Bluetooth Headphones',
        description: 'High-quality wireless headphones with active noise cancellation.',
        category: 'Electronics',
        price: 99.99,
        stock: 50,
      },
      {
        name: 'Mechanical Gaming Keyboard',
        description: 'RGB mechanical gaming keyboard with blue switches.',
        category: 'Electronics',
        price: 79.99,
        stock: 30,
      },
      {
        name: 'Ergonomic Office Chair',
        description: 'Comfortable mesh office chair with lumbar support.',
        category: 'Furniture',
        price: 199.99,
        stock: 15,
      },
      {
        name: 'Stainless Steel Water Bottle',
        description: 'Double-walled vacuum insulated water bottle (32oz).',
        category: 'Kitchenware',
        price: 24.99,
        stock: 100,
      },
      {
        name: 'Organic Green Tea (50 bags)',
        description: 'Premium organic loose leaf green tea bags.',
        category: 'Groceries',
        price: 12.99,
        stock: 200,
      },
    ];

    const seeded = await Product.insertMany(sampleProducts);

    res.json({
      success: true,
      message: 'Product catalog seeded successfully!',
      count: seeded.length,
      products: seeded,
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProducts,
  createProduct,
  seedProducts,
};
