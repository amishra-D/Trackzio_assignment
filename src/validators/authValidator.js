const { z } = require('zod');

const registerSchema = z.object({
  username: z.string()
    .min(3, { message: 'Username must be at least 3 characters long' })
    .max(30, { message: 'Username cannot exceed 30 characters' })
    .regex(/^[a-zA-Z0-9_]+$/, { message: 'Username can only contain alphanumeric and underscore characters' }),
  email: z.string()
    .email({ message: 'Invalid email address' })
    .trim()
    .toLowerCase(),
  password: z.string()
    .min(6, { message: 'Password must be at least 6 characters long' })
    .max(100, { message: 'Password cannot exceed 100 characters' }),
});

const loginSchema = z.object({
  email: z.string()
    .email({ message: 'Invalid email address' })
    .trim()
    .toLowerCase(),
  password: z.string().min(1, { message: 'Password is required' }),
});

const refreshSchema = z.object({
  refreshToken: z.string().min(1, { message: 'Refresh token is required' }),
});

module.exports = {
  registerSchema,
  loginSchema,
  refreshSchema,
};
