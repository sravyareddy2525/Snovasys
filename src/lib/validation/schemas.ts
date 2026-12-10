import { z } from "zod";

export const uuidSchema = z.string().uuid("Invalid UUID format");

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Name must be at least 2 characters")
      .max(100, "Name must be at most 100 characters"),
    email: z
      .string()
      .trim()
      .email("Invalid email address")
      .max(255)
      .transform((e) => e.toLowerCase()),
    password: z
      .string()
      .min(12, "Password must be at least 12 characters")
      .max(128, "Password must be at most 128 characters")
      .regex(/[a-z]/, "Password must include a lowercase letter")
      .regex(/[A-Z]/, "Password must include an uppercase letter")
      .regex(/[0-9]/, "Password must include a number")
      .regex(/[^a-zA-Z0-9]/, "Password must include a special character"),
  })
  .strict();

export const loginSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("Invalid email address")
      .transform((e) => e.toLowerCase()),
    password: z.string().min(1, "Password is required").max(128),
  })
  .strict();

export const shareDocumentSchema = z
  .object({
    email: z
      .string()
      .trim()
      .email("Invalid collaborator email")
      .transform((e) => e.toLowerCase()),
    permissionLevel: z.enum(["VIEW", "DOWNLOAD"]),
  })
  .strict();

export const updatePermissionSchema = z
  .object({
    permissionLevel: z.enum(["VIEW", "DOWNLOAD"]),
  })
  .strict();

export const uploadMetadataSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(1, "Document name is required")
    .max(200, "Document name must be at most 200 characters")
    .optional(),
  description: z
    .string()
    .trim()
    .max(1000, "Description must be at most 1000 characters")
    .optional(),
});
