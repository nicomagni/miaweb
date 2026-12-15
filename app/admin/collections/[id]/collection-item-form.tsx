import Link from "next/link";
import { MediaPicker } from "@/components/admin/media-picker";
import type { collectionItems, mediaAssets } from "@/db/schema";
import { createCollectionItemAction, updateCollectionItemAction } from "../actions";

type Item = typeof collectionItems.$inferSelect;
type Asset = Pick<
  typeof mediaAssets.$inferSelect,
  "id" | "title" | "fileName" | "kind" | "bucket" | "objectPath"
>;

export function CollectionItemForm({
  collectionId,
  item,
  imageAsset,
  nextOrder,
}: {
  collectionId: string;
  item?: Item;
  imageAsset?: Asset;
  nextOrder?: number;
}) {
  return (
    <form
      action={item ? updateCollectionItemAction : createCollectionItemAction}
      className="admin-form admin-form--two-col"
    >
      <input type="hidden" name="collectionId" value={collectionId} />
      {item && <input type="hidden" name="id" value={item.id} />}
      <label className="admin-field">
        <span>Nombre</span>
        <input name="name" defaultValue={item?.name} required />
      </label>
      <label className="admin-field">
        <span>Color visible</span>
        <input name="colorName" defaultValue={item?.colorName ?? ""} />
      </label>
      <label className="admin-field">
        <span>SKU</span>
        <input name="sku" defaultValue={item?.sku ?? ""} />
      </label>
      <label className="admin-field">
        <span>HEX</span>
        <input
          name="colorHex"
          defaultValue={item?.colorHex ?? ""}
          placeholder="#d4d4d4"
          pattern="#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})"
          title="Usá un código HEX como #d4d4d4"
        />
      </label>
      <div className="admin-field admin-field--full">
        <span>Imagen del color</span>
        <MediaPicker
          name="imageAssetId"
          label="Imagen del color"
          defaultAsset={imageAsset}
          defaultValue={item?.imageAssetId}
          allowedKinds={["general", "collection-item"]}
        />
        <Link href="/admin/media" className="admin-link-inline">
          Abrir Media
        </Link>
      </div>
      <label className="admin-field admin-field--full">
        <span>Fallback imagen legacy</span>
        <input
          name="imagePath"
          defaultValue={item?.imagePath ?? ""}
          placeholder="/images/hilados/..."
        />
      </label>
      <label className="admin-field">
        <span>Orden</span>
        <input
          name="sortOrder"
          type="number"
          min={-2147483648}
          max={2147483647}
          defaultValue={item?.sortOrder}
          placeholder={item ? undefined : `Automático (${nextOrder})`}
          required={Boolean(item)}
        />
      </label>
      <label className="admin-field admin-field--checkbox">
        <input name="isActive" type="checkbox" defaultChecked={item?.isActive ?? true} />
        <span>Activo</span>
      </label>
      <div className="admin-field--full">
        <button className="admin-submit-button" type="submit">
          {item ? "Guardar color" : "Agregar color"}
        </button>
      </div>
    </form>
  );
}
