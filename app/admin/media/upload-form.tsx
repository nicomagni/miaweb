"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { mediaFileSchema, mediaMimeTypes } from "@/lib/validations/media";
import { completeMediaUploadAction, prepareMediaUploadAction } from "./actions";

type Upload = {
  file: File;
  error?: string;
  receipt?: { ticket: string; signature: string };
};

export function MediaUploadForm() {
  const router = useRouter();
  const [queue, setQueue] = useState<Upload[]>([]);
  const [progress, setProgress] = useState<{ current: number; total: number }>();
  const [message, setMessage] = useState("");

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!queue.length || progress) return;
    const form = event.currentTarget;
    const fields = new FormData(form);
    const failed: Upload[] = [];
    setMessage("");

    for (const [index, entry] of queue.entries()) {
      setProgress({ current: index + 1, total: queue.length });
      const { file } = entry;
      let receipt = entry.receipt;

      try {
        if (!receipt) {
          const parsed = mediaFileSchema.safeParse({
            bucket: fields.get("bucket"),
            kind: fields.get("kind"),
            title: queue.length === 1 ? fields.get("title") : "",
            altText: queue.length === 1 ? fields.get("altText") : "",
            fileName: file.name,
            mimeType: file.type,
            sizeBytes: file.size,
          });
          if (!parsed.success) throw new Error(parsed.error.issues[0].message);

          const prepared = await prepareMediaUploadAction(parsed.data);
          if ("error" in prepared) throw new Error(prepared.error);

          const body = new FormData();
          body.append("cacheControl", "3600");
          body.append("", file);
          const response = await fetch(prepared.signedUrl, { method: "PUT", body });
          if (!response.ok) {
            const failure = await response.json().catch(() => null);
            throw new Error(failure?.message || "Storage rechazó la carga de la imagen.");
          }
          receipt = { ticket: prepared.ticket, signature: prepared.signature };
        }

        const result = await completeMediaUploadAction(receipt.ticket, receipt.signature);
        if (result.error) throw new Error(result.error);
      } catch (error) {
        failed.push({
          file,
          receipt,
          error: error instanceof Error ? error.message : "Error de carga.",
        });
      }
    }

    const succeeded = queue.length - failed.length;
    setQueue(failed);
    setProgress(undefined);
    setMessage(`Imágenes subidas: ${succeeded}. Pendientes: ${failed.length}.`);
    if (!failed.length) form.reset();
    if (succeeded) router.refresh();
  }

  return (
    <form onSubmit={upload} className="admin-form admin-form--two-col">
      <label className="admin-field admin-field--full">
        <span>Imágenes</span>
        <input
          type="file"
          name="files"
          multiple
          accept={mediaMimeTypes.join(",")}
          disabled={Boolean(progress)}
          onChange={(event) => {
            setQueue(Array.from(event.target.files ?? [], (file) => ({ file })));
            setMessage("");
          }}
        />
        <small>Podés elegir varias imágenes del mismo tipo. Máximo 15 MB por archivo.</small>
      </label>
      <label className="admin-field">
        <span>Bucket</span>
        <select name="bucket" defaultValue="site-public" disabled={Boolean(progress)}>
          <option value="site-public">Público</option>
          <option value="site-private">Privado</option>
        </select>
      </label>
      <label className="admin-field">
        <span>Tipo</span>
        <select name="kind" defaultValue="general" disabled={Boolean(progress)}>
          <option value="general">General</option>
          <option value="collection-cover">Portada de colección</option>
          <option value="collection-color-card">Carta de colores</option>
          <option value="collection-item">Foto de un color</option>
          <option value="provider-image">Imagen de proveedor</option>
        </select>
      </label>
      <label className="admin-field">
        <span>Título interno (una imagen)</span>
        <input name="title" disabled={Boolean(progress) || queue.length > 1} />
      </label>
      <label className="admin-field">
        <span>Texto alternativo (una imagen)</span>
        <input name="altText" disabled={Boolean(progress) || queue.length > 1} />
      </label>
      <div className="admin-field admin-field--full">
        <div>
          <button
            className="admin-submit-button"
            type="submit"
            disabled={!queue.length || Boolean(progress)}
          >
            {progress ? `Subiendo ${progress.current} de ${progress.total}…` : "Subir imágenes"}
          </button>
        </div>
        <div role="status" aria-live="polite">
          {progress ? <progress max={progress.total} value={progress.current - 1} /> : message}
        </div>
        {queue.some((entry) => entry.error) && (
          <ul>
            {queue
              .filter((entry) => entry.error)
              .map((entry, index) => (
                <li key={index}>
                  {entry.file.name}. {entry.error}
                </li>
              ))}
          </ul>
        )}
      </div>
    </form>
  );
}
