const { z } = require('zod');
const { STATUSES } = require('../models/Application');

// Required string with one message for both "missing" and "empty".
const requiredString = (message, max) => z.string({ error: message }).trim().min(1, message).max(max);

const registerSchema = z.object({
  name: requiredString('Name is required', 60),
  email: z.email('A valid email is required').trim().toLowerCase(),
  password: z.string({ error: 'Password is required' }).min(8, 'Password must be at least 8 characters').max(128),
});

const loginSchema = z.object({
  email: z.email('A valid email is required').trim().toLowerCase(),
  password: z.string({ error: 'Password is required' }).min(1, 'Password is required'),
});

// Only http(s): the URL is rendered as a link, so `javascript:` URLs would be an XSS vector.
const optionalUrl = z
  .union([z.url({ protocol: /^https?$/, message: 'Job URL must be a valid http(s) URL' }), z.literal('')])
  .optional();

// Accept ISO strings / yyyy-mm-dd from the form; empty string or null clears it.
// null and '' must be matched before z.coerce.date(), which turns null into 1970-01-01.
const optionalDate = z.union([z.null(), z.literal('').transform(() => null), z.coerce.date()]);

const applicationBase = {
  company: requiredString('Company is required', 100),
  role: requiredString('Role is required', 100),
  status: z.enum(STATUSES),
  location: z.string().trim().max(100),
  jobUrl: optionalUrl,
  salary: z.string().trim().max(50),
  appliedDate: optionalDate,
  followUpDate: optionalDate,
  notes: z.string().max(2000),
};

const createApplicationSchema = z.object({
  ...applicationBase,
  status: applicationBase.status.default('wishlist'),
  location: applicationBase.location.optional(),
  salary: applicationBase.salary.optional(),
  appliedDate: applicationBase.appliedDate.optional(),
  followUpDate: applicationBase.followUpDate.optional(),
  notes: applicationBase.notes.optional(),
});

const updateApplicationSchema = z
  .object(applicationBase)
  .partial()
  .strict()
  .refine((obj) => Object.keys(obj).length > 0, { message: 'Provide at least one field to update' });

const listQuerySchema = z.object({
  status: z.enum(STATUSES).optional(),
  search: z.string().trim().max(100).optional(),
  sort: z.enum(['newest', 'oldest', 'company']).default('newest'),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});

module.exports = {
  registerSchema,
  loginSchema,
  createApplicationSchema,
  updateApplicationSchema,
  listQuerySchema,
};
