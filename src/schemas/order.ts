import { z } from 'zod';

// Contract of the Orders API. Responses are validated against it in tests,
// so a renamed or retyped field fails fast with a readable diff.
export const OrderSchema = z.strictObject({
  id: z.number().int().positive(),
  productId: z.number().int().positive(),
  productName: z.string().min(1),
  quantity: z.number().int().min(1).max(100),
  total: z.number().positive(),
  status: z.enum(['NEW', 'CANCELLED']),
  createdAt: z.iso.datetime(),
});

export const ProductSchema = z.strictObject({
  id: z.number().int().positive(),
  name: z.string().min(1),
  price: z.number().positive(),
  stock: z.number().int().min(0),
});

export const ErrorSchema = z.strictObject({ error: z.string().min(1) });

export type Order = z.infer<typeof OrderSchema>;
export type Product = z.infer<typeof ProductSchema>;
