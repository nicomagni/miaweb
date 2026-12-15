"use server";

import { createHmac, randomUUID, timingSafeEqual } from "node:crypto";
import { eq, or } from "drizzle-orm";
import { z } from "zod";
import { collectionItems, collections, mediaAssets, providers } from "@/db/schema";
import { requireAdmin } from "@/lib/auth/admin";
import { getDb } from "@/lib/db/client";
import { getStoragePublicUrl } from "@/lib/media/url";
import { getSupabaseAdminClient } from "@/lib/supabase/admin";
import { slugify } from "@/lib/utils/slug";
import { mediaFileSchema } from "@/lib/validations/media";

function signUpload(ticket: string) {
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!key) throw new Error("Falta la configuración de Storage.");
  return createHmac("sha256", key).update(ticket).digest("base64url");
}

export async function prepareMediaUploadAction(input: z.input<typeof mediaFileSchema>) {
  const admin = await requireAdmin();
  const parsed = mediaFileSchema.safeParse(input);
  if (!parsed.success) return { error: parsed.error.issues[0].message };

  try {
    const id = randomUUID();
    const { bucket, kind, fileName } = parsed.data;
    const dot = fileName.lastIndexOf(".");
    const name = slugify(dot > 0 ? fileName.slice(0, dot) : fileName) || "imagen";
    const extension = dot > 0 ? slugify(fileName.slice(dot + 1)) : "";
    const objectPath = `${kind}/${id}-${name}${extension ? `.${extension}` : ""}`;
    const { data, error } = await getSupabaseAdminClient()
      .storage.from(bucket)
      .createSignedUploadUrl(objectPath);

    if (error) {
      console.error("No se pudo generar la URL de carga", error);
      return { error: "No se pudo iniciar la carga en Storage." };
    }

    const ticket = Buffer.from(
      JSON.stringify({
        ...parsed.data,
        id,
        objectPath,
        adminId: admin.id,
        expiresAt: Date.now() + 2 * 60 * 60 * 1000,
      }),
    ).toString("base64url");

    return { signedUrl: data.signedUrl, ticket, signature: signUpload(ticket) };
  } catch (error) {
    console.error("No se pudo preparar la carga de media", error);
    return { error: "No se pudo iniciar la carga en Storage." };
  }
}

export async function completeMediaUploadAction(ticket: string, signature: string) {
  const admin = await requireAdmin();

  try {
    const expected = Buffer.from(signUpload(ticket), "base64url");
    const submitted = Buffer.from(signature, "base64url");
    if (expected.length !== submitted.length || !timingSafeEqual(expected, submitted)) {
      return { error: "La autorización de carga no es válida." };
    }

    const { adminId, expiresAt, ...upload } = JSON.parse(
      Buffer.from(ticket, "base64url").toString("utf8"),
    ) as z.output<typeof mediaFileSchema> & {
      id: string;
      objectPath: string;
      adminId: string;
      expiresAt: number;
    };
    if (adminId !== admin.id || expiresAt < Date.now()) {
      return { error: "La autorización de carga venció. Volvé a seleccionar el archivo." };
    }

    const { id, bucket, objectPath, kind, title, altText, fileName, mimeType, sizeBytes } = upload;
    const { data, error } = await getSupabaseAdminClient().storage.from(bucket).info(objectPath);
    if (error || data.size !== sizeBytes || data.contentType !== mimeType) {
      if (error) console.error("No se pudo verificar la imagen subida", error);
      return { error: "No se pudo verificar la imagen en Storage." };
    }

    await getDb()
      .insert(mediaAssets)
      .values({
        id,
        bucket,
        objectPath,
        fileName,
        mimeType,
        sizeBytes,
        kind,
        title: title || null,
        altText: altText || null,
        isPublic: bucket === "site-public",
        createdBy: admin.id,
      })
      .onConflictDoNothing({ target: mediaAssets.id });

    return { ok: true };
  } catch (error) {
    console.error("No se pudo registrar la imagen subida", error);
    return { error: "No se pudo registrar la imagen en la biblioteca. Reintentá la carga." };
  }
}

export async function deleteMediaAssetAction(id: string) {
  await requireAdmin();
  if (!z.uuid().safeParse(id).success) return { error: "Imagen inválida." };

  try {
    return await getDb().transaction(async (tx) => {
      const [asset] = await tx
        .select()
        .from(mediaAssets)
        .where(eq(mediaAssets.id, id))
        .for("update");
      if (!asset) return { ok: true };

      const publicUrl = asset.isPublic ? getStoragePublicUrl(asset) : "";
      const [collection, item, provider] = await Promise.all([
        tx.query.collections.findFirst({
          columns: { name: true },
          where: or(
            eq(collections.coverImageAssetId, id),
            eq(collections.colorCardAssetId, id),
            publicUrl ? eq(collections.coverImagePath, publicUrl) : undefined,
            publicUrl ? eq(collections.colorCardPath, publicUrl) : undefined,
          ),
        }),
        tx.query.collectionItems.findFirst({
          columns: { name: true },
          where: or(
            eq(collectionItems.imageAssetId, id),
            publicUrl ? eq(collectionItems.imagePath, publicUrl) : undefined,
          ),
        }),
        tx.query.providers.findFirst({
          columns: { name: true },
          where: eq(providers.imageAssetId, id),
        }),
      ]);
      const usage = collection?.name ?? item?.name ?? provider?.name;
      if (usage) return { error: `La imagen está en uso en «${usage}». Reemplazala primero.` };

      if (asset.bucket !== "site-public" && asset.bucket !== "site-private") {
        return { error: "El bucket de esta imagen no está habilitado para eliminar archivos." };
      }
      const { error } = await getSupabaseAdminClient()
        .storage.from(asset.bucket)
        .remove([asset.objectPath]);
      if (error) {
        console.error("No se pudo eliminar el objeto de Storage", error);
        return { error: "No se pudo eliminar el archivo en Storage." };
      }

      await tx.delete(mediaAssets).where(eq(mediaAssets.id, id));
      return { ok: true };
    });
  } catch (error) {
    console.error("No se pudo eliminar la imagen de media", error);
    return { error: "No se pudo eliminar la imagen. Reintentá." };
  }
}
