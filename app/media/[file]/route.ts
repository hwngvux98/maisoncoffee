import { dbConfigured } from "@/lib/erp/db";
import { readMedia } from "@/lib/erp/media";

/** Images uploaded in Admin → Website. The id is the hash of the bytes, so responses never change. */
export async function GET(_request: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const match = /^([a-f0-9]{16,64})\.webp$/.exec(file);
  if (!match || !dbConfigured()) return new Response("Not found", { status: 404 });
  const media = await readMedia(match[1]).catch(() => null);
  if (!media) return new Response("Not found", { status: 404, headers: { "Cache-Control": "public, max-age=60" } });
  return new Response(new Uint8Array(media.bytes), {
    headers: {
      "Content-Type": media.mime,
      "Content-Length": String(media.bytes.length),
      "Cache-Control": "public, max-age=31536000, s-maxage=31536000, immutable",
      "X-Content-Type-Options": "nosniff",
    },
  });
}
