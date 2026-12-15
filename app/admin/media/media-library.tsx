"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { deleteMediaAssetAction } from "./actions";

type Asset = {
  id: string;
  title: string;
  alt: string;
  kind: string;
  path: string;
  previewUrl: string;
};

export function MediaLibrary({ assets }: { assets: Asset[] }) {
  const router = useRouter();
  const [checked, setChecked] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [errors, setErrors] = useState<string[]>([]);
  const selected = assets.filter((asset) => checked.includes(asset.id));

  async function remove() {
    if (!selected.length || busy) return;
    if (!window.confirm(`¿Eliminar definitivamente ${selected.length} imagen(es) de Media?`))
      return;
    setBusy(true);
    setMessage("");
    setErrors([]);
    const failed: string[] = [];
    const messages: string[] = [];

    for (const asset of selected) {
      const result = await deleteMediaAssetAction(asset.id).catch(() => ({
        error: "No se pudo completar la solicitud.",
      }));
      if (result.error) {
        failed.push(asset.id);
        messages.push(`${asset.title}. ${result.error}`);
      }
    }

    const removed = selected.length - failed.length;
    setChecked(failed);
    setErrors(messages);
    setMessage(`Imágenes eliminadas: ${removed}.`);
    setBusy(false);
    if (removed) router.refresh();
  }

  if (!assets.length && !message) return null;

  return (
    <>
      {assets.length > 0 && (
        <div className="admin-actions">
          <label>
            <input
              type="checkbox"
              checked={selected.length === assets.length}
              disabled={busy}
              onChange={(event) =>
                setChecked(event.target.checked ? assets.map(({ id }) => id) : [])
              }
            />{" "}
            Seleccionar esta página
          </label>
          <button
            className="admin-link-button"
            type="button"
            disabled={busy || !selected.length}
            onClick={remove}
          >
            {busy ? "Eliminando…" : `Eliminar selección (${selected.length})`}
          </button>
        </div>
      )}
      <div role="status">{message}</div>
      {errors.length > 0 && (
        <ul role="alert">
          {errors.map((error, index) => (
            <li key={index}>{error}</li>
          ))}
        </ul>
      )}
      <div className="admin-media-grid">
        {assets.map((asset) => (
          <article key={asset.id} className="admin-media-card">
            {asset.previewUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={asset.previewUrl} alt={asset.alt} className="admin-media-card__preview" />
            ) : (
              <div className="admin-media-card__placeholder">Privado</div>
            )}
            <div className="admin-media-card__body">
              <label>
                <input
                  type="checkbox"
                  checked={checked.includes(asset.id)}
                  disabled={busy}
                  onChange={(event) => {
                    setChecked((current) =>
                      event.target.checked
                        ? [...current, asset.id]
                        : current.filter((id) => id !== asset.id),
                    );
                  }}
                />{" "}
                <strong>{asset.title}</strong>
              </label>
              <span>{asset.kind}</span>
              <code>{asset.id}</code>
              <p>{asset.path}</p>
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
