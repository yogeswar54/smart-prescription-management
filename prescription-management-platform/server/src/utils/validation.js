/**
 * Zod validation schemas for all authentication inputs.
 *
 * We validate on the backend even though the frontend also validates.
 * Never trust the client — backend validation is the real security boundary.
 */
const { z } = require('zod');

// ----- Reusable field definitions -----

const emailSchema = z
  .string({ required_error: 'Email is required' })
  .email('Please enter a valid email address')
  .toLowerCase()
  .trim();

const passwordSchema = z
  .string({ required_error: 'Password is required' })
  .min(8, 'Password must be at least 8 characters')
  .max(72, 'Password must not exceed 72 characters') // bcrypt limit
  .regex(/[A-Z]/, 'Password must contain at least one uppercase letter')
  .regex(/[a-z]/, 'Password must contain at least one lowercase letter')
  .regex(/[0-9]/, 'Password must contain at least one number');

const phoneSchema = z
  .string()
  .regex(/^\+?[1-9]\d{6,14}$/, 'Please enter a valid phone number')
  .optional()
  .or(z.literal(''));

// ----- Schemas -----

const patientRegisterSchema = z
  .object({
    name: z
      .string({ required_error: 'Name is required' })
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(100, 'Name must not exceed 100 characters'),
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    confirmPassword: z.string({ required_error: 'Please confirm your password' }),
    preferredLanguage: z
      .enum(['en', 'te', 'hi', 'ta', 'kn', 'ml'], {
        errorMap: () => ({ message: 'Please select a supported language' }),
      })
      .default('en'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const pharmacyRegisterSchema = z
  .object({
    name: z
      .string({ required_error: 'Contact person name is required' })
      .trim()
      .min(2, 'Name must be at least 2 characters')
      .max(100),
    email: emailSchema,
    phone: phoneSchema,
    password: passwordSchema,
    confirmPassword: z.string({ required_error: 'Please confirm your password' }),
    pharmacyName: z
      .string({ required_error: 'Pharmacy name is required' })
      .trim()
      .min(2, 'Pharmacy name must be at least 2 characters')
      .max(200),
    address: z
      .string({ required_error: 'Address is required' })
      .trim()
      .min(5, 'Please enter a valid address'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

const loginSchema = z.object({
  email: emailSchema,
  password: z.string({ required_error: 'Password is required' }).min(1, 'Password is required'),
});

const changePasswordSchema = z
  .object({
    currentPassword: z
      .string({ required_error: 'Current password is required' })
      .min(1, 'Current password is required'),
    newPassword: passwordSchema,
    confirmPassword: z.string({ required_error: 'Please confirm your new password' }),
  })
  .refine((data) => data.newPassword === data.confirmPassword, {
    message: 'New passwords do not match',
    path: ['confirmPassword'],
  });

/**
 * Parse a Zod result into a flat array of { field, message } errors.
 * Used in the controller to build consistent error responses.
 */
function formatZodErrors(zodError) {
  return zodError.errors.map((e) => ({
    field: e.path.join('.'),
    message: e.message,
  }));
}

module.exports = {
  patientRegisterSchema,
  pharmacyRegisterSchema,
  loginSchema,
  changePasswordSchema,
  formatZodErrors,
};
