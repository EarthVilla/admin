import { NextRequest } from 'next/server';
import { z } from 'zod';
import { getCategoriesForType, PropertyType } from '@/lib/constants';

export const propertyIdSchema = z
  .string()
  .regex(/^[a-z0-9][a-z0-9_-]{2,40}$/i, 'Invalid property identifier.');

export const destinationNameSchema = z
  .string()
  .trim()
  .min(2, 'Enter a destination name with at least 2 characters.')
  .max(45, 'Destination name is too long.');

export const safeDestinationImageSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) =>
      val === '' ||
      val.startsWith('/uploads/images/') ||
      val.startsWith('https://images.unsplash.com/'),
    'Invalid destination image URL.'
  );

export const destinationCreateSchema = z
  .object({
    name: destinationNameSchema,
    image: safeDestinationImageSchema.optional().default(''),
  })
  .strict();

export const destinationImageUpdateSchema = z
  .object({
    name: destinationNameSchema,
    image: safeDestinationImageSchema,
  })
  .strict();

export const loginSchema = z.object({
  email: z.string().trim().email('Enter a valid email address.').max(120),
  password: z.string().min(6, 'Password must be at least 6 characters.').max(128),
  remember: z.boolean().optional().default(false),
});

const safeImageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) =>
      val.startsWith('/uploads/images/') ||
      val.startsWith('https://images.unsplash.com/'),
    'Invalid image URL.'
  );

const safePdfUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine(
    (val) => val === '' || val.startsWith('/uploads/pdfs/'),
    'Invalid PDF URL.'
  );

export const propertyCreateSchema = z
  .object({
    name: z.string().trim().min(1, 'Property name is required.').max(90),
    type: z.enum(['Villa', 'Resort']),
    city: destinationNameSchema,
    category: z.string().trim().min(1).max(40),
    description: z.string().trim().max(1200).optional().default(''),
    amenities: z
      .union([z.array(z.string().trim().max(60)).max(100), z.string().max(2000)])
      .optional()
      .default([]),
    images: z.array(safeImageUrlSchema).max(12).optional(),
    pdfUrl: safePdfUrlSchema.optional().default(''),
    pdfName: z.string().trim().max(160).optional().default(''),
    active: z.boolean().optional().default(true),
  })
  .strict()
  .superRefine((data, ctx) => {
    const allowed = getCategoriesForType(data.type as PropertyType);
    if (!allowed.includes(data.category)) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ['category'],
        message: 'Invalid BHK / room category for selected property type.',
      });
    }
  });

export const propertyUpdateSchema = z
  .object({
    name: z.string().trim().min(1).max(90).optional(),
    type: z.enum(['Villa', 'Resort']).optional(),
    city: destinationNameSchema.optional(),
    category: z.string().trim().min(1).max(40).optional(),
    description: z.string().trim().max(1200).optional(),
    amenities: z.array(z.string().trim().max(60)).max(100).optional(),
    images: z.array(safeImageUrlSchema).max(12).optional(),
    pdfUrl: safePdfUrlSchema.optional(),
    pdfName: z.string().trim().max(160).optional(),
    active: z.boolean().optional(),
  })
  .strict();

export function getClientIp(request: NextRequest): string {
  const fwd = request.headers.get('x-forwarded-for');
  if (fwd) return fwd.split(',')[0].trim();
  return request.headers.get('x-real-ip') || '127.0.0.1';
}

export function verifySameOrigin(request: NextRequest): boolean {
  const method = request.method.toUpperCase();
  if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
    return true;
  }
  const origin = request.headers.get('origin');
  const host = request.headers.get('host');
  if (!origin) {
    // Allow same-origin requests without Origin header only if Sec-Fetch-Site is same-origin
    const fetchSite = request.headers.get('sec-fetch-site');
    return fetchSite === 'same-origin' || fetchSite === 'none';
  }
  try {
    const parsed = new URL(origin);
    return parsed.host === host;
  } catch {
    return false;
  }
}

const rateBuckets = new Map<string, { count: number; resetAt: number }>();

export function checkMemoryRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): { allowed: boolean; retryAfterSec: number } {
  const now = Date.now();
  const entry = rateBuckets.get(key);
  if (!entry || entry.resetAt <= now) {
    rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return { allowed: true, retryAfterSec: 0 };
  }
  if (entry.count >= maxRequests) {
    return {
      allowed: false,
      retryAfterSec: Math.ceil((entry.resetAt - now) / 1000),
    };
  }
  entry.count += 1;
  return { allowed: true, retryAfterSec: 0 };
}

export function validateImageMagicBytes(
  buffer: Buffer,
  mimeType: string
): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47 &&
      buffer[4] === 0x0d &&
      buffer[5] === 0x0a &&
      buffer[6] === 0x1a &&
      buffer[7] === 0x0a
    );
  }
  if (mimeType === 'image/webp') {
    return (
      buffer.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buffer.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

export function validatePdfMagicBytes(buffer: Buffer): boolean {
  if (buffer.length < 5) return false;
  return buffer.subarray(0, 5).toString('ascii') === '%PDF-';
}
