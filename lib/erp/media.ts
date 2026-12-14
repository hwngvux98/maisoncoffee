import "server-only";
import { createHash } from "node:crypto";
import sharp, { type OutputInfo } from "sharp";
import { ensureSchema, sql } from "./db";

/**
 * Images uploaded in Admin → Website, stored in PostgreSQL next to the ERP
 * data (no separate file storage to set up). Every upload is re-encoded to
 * WebP, at most MAX_SIDE pixels on its longest side, and stored under the hash
 * of its bytes, so a URL never changes meaning and can be cached forever.
 */

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
const MAX_SIDE = 2000;
const ACCEPTED = new Set(["image/jpeg", "image/png", "image/webp", "image/avif", "image/heic", "image/heif"]);

export interface MediaInfo {
  id: string;
  src: string;
  width: number;
  height: number;
  size: number;
}

export class MediaError extends Error {}

export async function saveMedia(file: Blob, name: string, by: string): Promise<MediaInfo> {
  if (file.size > MAX_UPLOAD_BYTES) throw new MediaError("Ảnh lớn hơn 15 MB.");
  if (file.type && !ACCEPTED.has(file.type)) throw new MediaError("Chỉ nhận ảnh JPG, PNG, WebP hoặc AVIF.");
  const input = Buffer.from(await file.arrayBuffer());
  let out: { data: Buffer; info: OutputInfo };
  try {
    out = await sharp(input, { limitInputPixels: 80_000_000 })
      .rotate() // respect the camera's orientation, then drop EXIF (location etc.)
      .resize(MAX_SIDE, MAX_SIDE, { fit: "inside", withoutEnlargement: true })
      .webp({ quality: 82 })
      .toBuffer({ resolveWithObject: true });
  } catch {
    throw new MediaError("Không đọc được file ảnh.");
  }
  const id = createHash("sha256").update(out.data).digest("hex").slice(0, 32);
  await ensureSchema();
  await sql()`
    insert into erp_media (id, mime, width, height, size, bytes, name, created_by)
    values (${id}, 'image/webp', ${out.info.width}, ${out.info.height}, ${out.data.length}, ${out.data},
            ${name.slice(0, 200)}, ${by.slice(0, 120)})
    on conflict (id) do nothing`;
  return { id, src: `/media/${id}.webp`, width: out.info.width, height: out.info.height, size: out.data.length };
}

export async function readMedia(id: string): Promise<{ mime: string; bytes: Buffer } | null> {
  if (!/^[a-f0-9]{16,64}$/.test(id)) return null;
  await ensureSchema();
  const [row] = await sql()<{ mime: string; bytes: Buffer }[]>`select mime, bytes from erp_media where id = ${id}`;
  return row ?? null;
}
