const { z } = require('zod');

const objectIdRegex = /^[0-9a-fA-F]{24}$/;
const objectIdSchema = z.string().regex(objectIdRegex, { message: 'Invalid Product ID format' });

const addItemSchema = z.object({
  productId: objectIdSchema,
  quantity: z.number()
    .int({ message: 'Quantity must be an integer' })
    .min(1, { message: 'Quantity must be at least 1' }),
});

const updateItemSchema = z.object({
  quantity: z.number()
    .int({ message: 'Quantity must be an integer' })
    .min(1, { message: 'Quantity must be at least 1' }),
});

const createProductSchema = z.object({
  name: z.string().min(1, { message: 'Product name is required' }).trim(),
  description: z.string().optional().default(''),
  category: z.string().min(1, { message: 'Category is required' }).trim(),
  price: z.number().nonnegative({ message: 'Price must be a non-negative number' }),
  stock: z.number().int({ message: 'Stock must be an integer' }).nonnegative({ message: 'Stock must be non-negative' }),
});

module.exports = {
  addItemSchema,
  updateItemSchema,
  createProductSchema,
};
