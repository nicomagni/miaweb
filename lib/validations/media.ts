import { z } from "zod";

export const mediaUploadSchema = z.object({
  bucket: z.enum(["site-public", "site-private"]).default("site-public"),
  kind: z.enum([
    "general",
    "collection-cover",
    "collection-color-card",
    "collection-item",
    "provider-image",
  ]),
  title: z.string().trim().optional().default(""),
  altText: z.string().trim().optional().default(""),
});

export const mediaMimeTypes = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/svg+xml",
] as const;

export const mediaFileSchema = mediaUploadSchema.extend({
  fileName: z.string().min(1).max(255),
  mimeType: z.enum(mediaMimeTypes, {
    error: "Elegí una imagen JPG, PNG, WebP, AVIF o SVG.",
  }),
  sizeBytes: z
    .number()
    .int()
    .positive()
    .max(15 * 1024 * 1024, {
      error: "El archivo supera el máximo de 15 MB.",
    }),
});
