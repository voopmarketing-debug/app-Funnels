"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Icon } from "@/components/Icon";
import { setPageCover } from "@/lib/pageCoverActions";

/** Pictures uploaded for the wall, by "template:<id>", "saved:<id>" or "page:<id>". Ratio is height / width. */
export type Covers = Record<string, { url: string; ratio: number }>;

/** A phone photo can weigh 10 MB: it goes up at the size the wall uses. */
async function shrink(file: File): Promise<{ blob: Blob; ratio: number }> {
  const bitmap = await createImageBitmap(file);
  const width = Math.min(1000, bitmap.width);
  const height = Math.round((bitmap.height * width) / bitmap.width);
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("canvas");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, width, height);
  ctx.drawImage(bitmap, 0, 0, width, height);
  bitmap.close();
  const blob = await new Promise<Blob | null>((done) => canvas.toBlob(done, "image/jpeg", 0.86));
  if (!blob) throw new Error("blob");
  return { blob, ratio: height / width };
}

/** The two options of a three-dots menu that change the picture of a pin. */
export function CoverOptions({ businessId, coverKey, custom, onError }: { businessId: string; coverKey: string; custom: boolean; onError: (message: string | null) => void }) {
  const router = useRouter();
  const [busy, start] = useTransition();

  function save(file: File | null) {
    onError(null);
    start(async () => {
      const form = new FormData();
      if (file) {
        try {
          const { blob, ratio } = await shrink(file);
          form.set("image", new File([blob], "portada.jpg", { type: "image/jpeg" }));
          form.set("ratio", String(ratio));
        } catch {
          onError("No pudimos leer esa imagen. Usa un JPG, PNG o WEBP.");
          return;
        }
      }
      const result = await setPageCover(businessId, coverKey, form);
      if (!result.ok) onError(result.error);
      else router.refresh();
    });
  }

  return (
    <>
      <label className="pn-op sw-subir">
        <Icon name="camera" /> {busy ? "Subiendo…" : custom ? "Cambiar portada" : "Poner una portada"}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file) save(file);
          }}
        />
      </label>
      {custom && (
        <button type="button" className="pn-op" disabled={busy} onClick={() => save(null)}>
          <Icon name="refresh" /> Volver a la original
        </button>
      )}
    </>
  );
}
