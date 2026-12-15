import Link from "next/link";
import { asc, eq, inArray } from "drizzle-orm";
import { collectionItems, collections, mediaAssets } from "@/db/schema";
import { MediaPicker } from "@/components/admin/media-picker";
import { requireAdmin } from "@/lib/auth/admin";
import { getDb } from "@/lib/db/client";
import { getStoragePublicUrl } from "@/lib/media/url";
import { deleteCollectionItemAction, updateCollectionAction } from "../actions";
import { CollectionItemForm } from "./collection-item-form";

export default async function CollectionDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  await requireAdmin({ roles: ["superadmin", "editor", "sales"] });
  const { id } = await params;
  const db = getDb();
  const collection = await db.query.collections.findFirst({
    where: eq(collections.id, id),
  });

  if (!collection) {
    return (
      <section className="admin-card">
        <h1>Colección no encontrada</h1>
      </section>
    );
  }

  const items = await db
    .select()
    .from(collectionItems)
    .where(eq(collectionItems.collectionId, collection.id))
    .orderBy(asc(collectionItems.sortOrder), asc(collectionItems.name));
  const nextOrder = Math.min((items.at(-1)?.sortOrder ?? -1) + 1, 2147483647);
  const selectedAssetIds = [
    ...new Set(
      [
        collection.coverImageAssetId,
        collection.colorCardAssetId,
        ...items.map((item) => item.imageAssetId),
      ].filter((assetId): assetId is string => Boolean(assetId)),
    ),
  ];
  const assetOptions = selectedAssetIds.length
    ? await db
        .select({
          id: mediaAssets.id,
          title: mediaAssets.title,
          fileName: mediaAssets.fileName,
          kind: mediaAssets.kind,
          bucket: mediaAssets.bucket,
          objectPath: mediaAssets.objectPath,
        })
        .from(mediaAssets)
        .where(inArray(mediaAssets.id, selectedAssetIds))
    : [];
  const assetMap = new Map(assetOptions.map((asset) => [asset.id, asset]));
  const coverAsset = assetMap.get(collection.coverImageAssetId ?? "");
  const colorCardAsset = assetMap.get(collection.colorCardAssetId ?? "");
  const coverPreviewUrl = coverAsset
    ? getStoragePublicUrl({ bucket: coverAsset.bucket, objectPath: coverAsset.objectPath })
    : "";
  const colorCardPreviewUrl = colorCardAsset
    ? getStoragePublicUrl({ bucket: colorCardAsset.bucket, objectPath: colorCardAsset.objectPath })
    : "";

  return (
    <div className="admin-stack">
      <section className="admin-card">
        <p className="admin-eyebrow">Colección</p>
        <h1>{collection.name}</h1>
        {(coverPreviewUrl || colorCardPreviewUrl) && (
          <div className="admin-asset-preview-grid">
            {coverPreviewUrl ? (
              <div className="admin-asset-preview">
                <img
                  src={coverPreviewUrl}
                  alt={`${collection.name} portada`}
                  className="admin-asset-preview__image"
                />
                <div className="admin-asset-preview__meta">
                  <strong>Portada actual</strong>
                  <span>{coverAsset?.title || coverAsset?.fileName}</span>
                </div>
              </div>
            ) : null}
            {colorCardPreviewUrl ? (
              <div className="admin-asset-preview">
                <img
                  src={colorCardPreviewUrl}
                  alt={`${collection.name} carta de colores`}
                  className="admin-asset-preview__image"
                />
                <div className="admin-asset-preview__meta">
                  <strong>Carta actual</strong>
                  <span>{colorCardAsset?.title || colorCardAsset?.fileName}</span>
                </div>
              </div>
            ) : null}
          </div>
        )}
        <form action={updateCollectionAction} className="admin-form admin-form--two-col">
          <input type="hidden" name="id" value={collection.id} />
          <label className="admin-field">
            <span>Nombre</span>
            <input name="name" defaultValue={collection.name} />
          </label>
          <label className="admin-field">
            <span>Estado</span>
            <select name="status" defaultValue={collection.status}>
              <option value="draft">draft</option>
              <option value="published">published</option>
              <option value="archived">archived</option>
            </select>
          </label>
          <label className="admin-field">
            <span>Badge corto</span>
            <input name="shortDescription" defaultValue={collection.shortDescription ?? ""} />
          </label>
          <label className="admin-field">
            <span>Orden</span>
            <input name="sortOrder" type="number" defaultValue={collection.sortOrder} />
          </label>
          <label className="admin-field admin-field--full">
            <span>Descripción</span>
            <textarea
              name="longDescription"
              rows={4}
              defaultValue={collection.longDescription ?? ""}
            />
          </label>
          <div className="admin-field">
            <span>Asset portada</span>
            <MediaPicker
              label="Asset portada"
              name="coverImageAssetId"
              defaultAsset={coverAsset}
              defaultValue={collection.coverImageAssetId}
              allowedKinds={["general", "collection-cover"]}
            />
            <Link href="/admin/media" className="admin-link-inline">
              Abrir media library
            </Link>
          </div>
          <div className="admin-field">
            <span>Asset carta de colores</span>
            <MediaPicker
              label="Asset carta de colores"
              name="colorCardAssetId"
              defaultAsset={colorCardAsset}
              defaultValue={collection.colorCardAssetId}
              allowedKinds={["general", "collection-color-card"]}
            />
            <Link href="/admin/media" className="admin-link-inline">
              Abrir media library
            </Link>
          </div>
          <label className="admin-field">
            <span>Fallback portada legacy</span>
            <input name="coverImagePath" defaultValue={collection.coverImagePath ?? ""} />
          </label>
          <label className="admin-field">
            <span>Fallback carta legacy</span>
            <input name="colorCardPath" defaultValue={collection.colorCardPath ?? ""} />
          </label>
          <label className="admin-field">
            <span>SEO title</span>
            <input name="seoTitle" defaultValue={collection.seoTitle ?? ""} />
          </label>
          <label className="admin-field">
            <span>SEO description</span>
            <input name="seoDescription" defaultValue={collection.seoDescription ?? ""} />
          </label>
          <div className="admin-actions">
            <button className="admin-submit-button" type="submit">
              Guardar colección
            </button>
            <Link href="/admin/collections" className="admin-link-button">
              Volver al listado
            </Link>
          </div>
        </form>
      </section>
      <section className="admin-card">
        <h2>Nuevo color</h2>
        <CollectionItemForm key={items.length} collectionId={collection.id} nextOrder={nextOrder} />
      </section>
      <section className="admin-card">
        <h2>Colores actuales</h2>
        {items.length === 0 && <p className="admin-muted">Todavía no hay colores cargados.</p>}
        <div className="admin-stack">
          {items.map((item) => (
            <details key={item.id} className="admin-color-editor">
              <summary>
                <strong>{item.name}</strong>
                {" · "}Orden {item.sortOrder}
                {!item.isActive && " · Inactivo"}
              </summary>
              <CollectionItemForm
                key={item.updatedAt.toISOString()}
                collectionId={collection.id}
                item={item}
                imageAsset={assetMap.get(item.imageAssetId ?? "")}
              />
              <form action={deleteCollectionItemAction}>
                <input type="hidden" name="id" value={item.id} />
                <input type="hidden" name="collectionId" value={collection.id} />
                <button className="admin-link-inline admin-link-inline--danger" type="submit">
                  Eliminar color
                </button>
              </form>
            </details>
          ))}
        </div>
      </section>
    </div>
  );
}
