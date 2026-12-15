import { and, asc, eq, inArray } from "drizzle-orm";
import { collectionItems, collections, mediaAssets } from "@/db/schema";
import { getDb } from "@/lib/db/client";
import { resolvePublicMediaUrl } from "@/lib/media/url";
export type PublicCollection = {
  id: string;
  nombre: string;
  badge: string;
  desc: string;
  carta?: string | null;
  colores: Array<{
    n: string;
    c: string;
    img: string;
  }>;
};

export async function getPublishedCollectionsForPublic(): Promise<PublicCollection[]> {
  const db = getDb();
  const publishedCollections = await db
    .select()
    .from(collections)
    .where(eq(collections.status, "published"))
    .orderBy(asc(collections.sortOrder), asc(collections.name));

  if (!publishedCollections.length) return [];

  const items = await db
    .select()
    .from(collectionItems)
    .where(
      and(
        inArray(
          collectionItems.collectionId,
          publishedCollections.map((collection) => collection.id),
        ),
        eq(collectionItems.isActive, true),
      ),
    )
    .orderBy(asc(collectionItems.sortOrder), asc(collectionItems.name));

  const itemsByCollection = new Map<string, typeof items>();
  const assetIds = new Set<string>();
  for (const item of items) {
    const group = itemsByCollection.get(item.collectionId);
    if (group) group.push(item);
    else itemsByCollection.set(item.collectionId, [item]);
    if (item.imageAssetId) assetIds.add(item.imageAssetId);
  }
  for (const collection of publishedCollections) {
    if (collection.colorCardAssetId && itemsByCollection.has(collection.id)) {
      assetIds.add(collection.colorCardAssetId);
    }
  }

  const assets = assetIds.size
    ? await db
        .select({
          id: mediaAssets.id,
          bucket: mediaAssets.bucket,
          objectPath: mediaAssets.objectPath,
        })
        .from(mediaAssets)
        .where(inArray(mediaAssets.id, [...assetIds]))
    : [];
  const assetMap = new Map(assets.map((asset) => [asset.id, asset]));

  const results: PublicCollection[] = [];
  for (const collection of publishedCollections) {
    const items = itemsByCollection.get(collection.id);
    if (!items) continue;

    results.push({
      id: collection.slug,
      nombre: collection.name,
      badge: collection.shortDescription ?? "",
      desc: collection.longDescription ?? "",
      carta: resolvePublicMediaUrl(
        assetMap.get(collection.colorCardAssetId ?? "") ?? {},
        collection.colorCardPath,
      ),
      colores: items.map((item) => ({
        n: item.colorName || item.name,
        c: item.colorHex || "#d4d4d4",
        img: resolvePublicMediaUrl(assetMap.get(item.imageAssetId ?? "") ?? {}, item.imagePath),
      })),
    });
  }

  return results;
}
