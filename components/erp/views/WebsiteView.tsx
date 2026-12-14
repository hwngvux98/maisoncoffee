"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  ArrowDown, ArrowLeft, ArrowRight, ArrowUp, Copy, ExternalLink, Eye, EyeOff, ImagePlus, Images, Loader2, Plus, Star, Trash2, Upload, X,
} from "lucide-react";
import { uploadWebImage } from "@/app/admin/erp-actions";
import { useData, useErp, useRole } from "@/lib/erp/store";
import { money } from "@/lib/erp/format";
import { bySort, LIMITS, SLUG_RE, slugify, webGrinds, webOptions } from "@/lib/erp/web";
import { GRIND_LABELS, GRINDS } from "@/lib/grinds";
import type { Item, WebProduct, WebProductImage, WebProductOption } from "@/lib/erp/types";
import { Badge, Button, Card, Empty, Field, Modal, NumberInput, PageHeader, TableWrap, act, cx, inputClass, td, tdR, th, thR, toast, toastError } from "../ui";

/* ---------------------------------------------------------------- helpers */

function linkedItem(items: Item[], slug: string): Item | undefined {
  return items.find((i) => i.kind === "finished" && i.productSlug === slug);
}

/** The record with its sizes and grinds spelled out (older records have none stored). */
function editable(p: WebProduct): WebProduct & { options: WebProductOption[] } {
  return { ...structuredClone(p), options: webOptions(p).map((o) => ({ ...o })), grinds: webGrinds(p) };
}

function blankProduct(): WebProduct & { options: WebProductOption[] } {
  return {
    id: `web-${Math.random().toString(36).slice(2, 10)}`,
    slug: "",
    name: "",
    variant: "",
    priceVnd: 0,
    badge: "",
    form: "whole-bean",
    images: [],
    flavorNotes: ["", "", ""],
    spec: { farm: "", region: "Mai Sơn, Sơn La, Vietnam", altitude: "", process: "", roast: "" },
    brewGuides: [],
    options: [{ key: "", label: "", priceVnd: 0 }],
    grinds: [],
    published: false,
    sort: 0,
  };
}

/**
 * Phone photos are often 5–15 MB. Shrink them in the browser before upload
 * (the server re-encodes to WebP anyway) so uploads stay fast and under the
 * hosting platform's request size limit.
 */
export async function shrinkForUpload(file: File): Promise<Blob> {
  if (file.size <= 3_000_000) return file;
  try {
    const bitmap = await createImageBitmap(file);
    const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")!.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/webp", 0.9));
    // Browsers without WebP encoding return PNG, which can be larger than the original.
    return blob && blob.type === "image/webp" && blob.size < file.size ? blob : file;
  } catch {
    return file;
  }
}

/* ------------------------------------------------------------------- list */

export function WebsiteView() {
  const data = useData();
  const mode = useErp((s) => s.mode);
  const list = useMemo(() => [...data.webProducts].sort(bySort), [data.webProducts]);
  const [busy, setBusy] = useState(false);

  const move = async (idx: number, dir: -1 | 1) => {
    const ids = list.map((p) => p.id);
    const j = idx + dir;
    if (j < 0 || j >= ids.length) return;
    [ids[idx], ids[j]] = [ids[j], ids[idx]];
    setBusy(true);
    await act({ type: "reorderWebProducts", ids }, "Đã đổi thứ tự sản phẩm trên website");
    setBusy(false);
  };

  const togglePublish = async (p: WebProduct) => {
    setBusy(true);
    await act(
      { type: "upsertWebProduct", product: { ...p, published: !p.published }, at: new Date().toISOString() },
      p.published ? `Đã ẩn ${p.name} · ${p.variant} khỏi website` : `Đã hiển thị ${p.name} · ${p.variant} trên website`
    );
    setBusy(false);
  };

  const shown = list.filter((p) => p.published).length;
  const unlinked = list.filter((p) => p.published && webOptions(p).some((o) => !linkedItem(data.items, o.key))).length;

  return (
    <>
      <PageHeader
        title="Sản phẩm trên website"
        subtitle={
          <>
            Nội dung trang <Link href="/shop" target="_blank" className="text-green-700 underline">Cửa hàng</Link>: tên, ảnh, hương vị, thông số, hướng dẫn pha.
            Thứ tự ở đây là thứ tự hiển thị; 3 sản phẩm đầu xuất hiện ở trang chủ.
          </>
        }
        actions={
          <>
            <Link href="/admin/website/images" className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line-strong bg-white px-4 text-sm font-medium text-ink-900 hover:bg-cream-050">
              <Images size={16} /> Ảnh các trang
            </Link>
            <Link href="/admin/website/new" className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-green-700 px-4 text-sm font-medium text-cream-050 hover:bg-green-800">
              <Plus size={16} /> Thêm sản phẩm
            </Link>
          </>
        }
      />
      {mode === "local" && (
        <p className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          ERP đang chạy không có cơ sở dữ liệu: thay đổi chỉ lưu trên trình duyệt này và không cập nhật lên website.
        </p>
      )}
      {unlinked > 0 && (
        <p className="mb-4 rounded-lg bg-amber-50 px-4 py-3 text-sm text-amber-800">
          {unlinked} sản phẩm đang hiển thị có khối lượng chưa gắn mặt hàng kho: khách xem được nhưng chưa đặt được khối lượng đó.
          Quản trị gắn mặt hàng trong trang sửa sản phẩm (mục “Bán hàng &amp; kho”) hoặc tại Kho.
        </p>
      )}
      <Card title={`${list.length} sản phẩm · ${shown} đang hiển thị`}>
        {list.length ? (
          <TableWrap>
            <thead>
              <tr>
                <th className={th}>Sản phẩm</th>
                <th className={th}>Đường dẫn</th>
                <th className={th}>Mặt hàng kho</th>
                <th className={thR}>Giá bán</th>
                <th className={th}>Trạng thái</th>
                <th className={thR}>Thứ tự</th>
              </tr>
            </thead>
            <tbody>
              {list.map((p, idx) => {
                const opts = webOptions(p).map((o) => ({ ...o, item: linkedItem(data.items, o.key) }));
                const prices = opts.map((o) => (o.item ? o.item.price : o.priceVnd));
                const img = p.images[0];
                return (
                  <tr key={p.id}>
                    <td className={td}>
                      <Link href={`/admin/website/${p.id}`} className="flex items-center gap-3">
                        <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-md bg-cream-100">
                          {img && <Image src={img.src} alt="" fill sizes="48px" className="object-contain" />}
                        </span>
                        <span>
                          <span className="block font-medium text-green-700 hover:underline">{p.name}</span>
                          <span className="block text-xs text-ink-500">{p.variant}{p.badge ? ` · ${p.badge}` : ""}</span>
                        </span>
                      </Link>
                    </td>
                    <td className={td}><span className="whitespace-nowrap font-mono text-xs text-ink-700">/shop/{p.slug}</span></td>
                    <td className={td}>
                      <ul className="grid gap-0.5">
                        {opts.map((o) => (
                          <li key={o.key} className="whitespace-nowrap text-sm">
                            {o.label && <span className="text-ink-500">{o.label}: </span>}
                            {o.item ? (
                              <>
                                {o.item.sku}
                                {o.item.active ? "" : <Badge tone="neutral">Ngừng KD</Badge>}
                              </>
                            ) : (
                              <Badge tone="warn">Chưa gắn kho</Badge>
                            )}
                          </li>
                        ))}
                      </ul>
                    </td>
                    <td className={tdR}>
                      {Math.min(...prices) === Math.max(...prices) ? money(prices[0]) : `${money(Math.min(...prices))} – ${money(Math.max(...prices))}`}
                    </td>
                    <td className={td}>
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => togglePublish(p)}
                        className="inline-flex items-center gap-1.5 disabled:opacity-50"
                        title={p.published ? "Bấm để ẩn khỏi website" : "Bấm để hiển thị trên website"}
                      >
                        {p.published ? <Badge tone="good"><Eye size={12} /> Đang hiển thị</Badge> : <Badge tone="neutral"><EyeOff size={12} /> Đang ẩn</Badge>}
                      </button>
                    </td>
                    <td className={tdR}>
                      <div className="inline-flex gap-1">
                        <Button size="sm" variant="ghost" aria-label={`Đưa ${p.name} ${p.variant} lên`} disabled={busy || idx === 0} onClick={() => move(idx, -1)}><ArrowUp size={15} /></Button>
                        <Button size="sm" variant="ghost" aria-label={`Đưa ${p.name} ${p.variant} xuống`} disabled={busy || idx === list.length - 1} onClick={() => move(idx, 1)}><ArrowDown size={15} /></Button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </TableWrap>
        ) : (
          <Empty>Chưa có sản phẩm nào trên website.</Empty>
        )}
      </Card>
    </>
  );
}

/* ----------------------------------------------------------------- editor */

export function WebProductEditor({ id, copyFrom }: { id: string; copyFrom?: string }) {
  const data = useData();
  const role = useRole();
  const mode = useErp((s) => s.mode);
  const router = useRouter();
  const isNew = id === "new";
  const saved = isNew ? undefined : data.webProducts.find((p) => p.id === id);

  const [draft, setDraft] = useState(() => {
    if (saved) return editable(saved);
    const source = copyFrom ? data.webProducts.find((p) => p.id === copyFrom) : undefined;
    if (!source) return blankProduct();
    const base = blankProduct();
    const copy = editable(source);
    return {
      ...copy,
      id: base.id,
      slug: `${source.slug}-copy`.slice(0, LIMITS.slug),
      // New keys are made from the new slug when saving.
      options: copy.options.map((o) => ({ ...o, key: "" })),
      published: false,
      sort: 0,
      updatedAt: undefined,
    };
  });
  const [slugTouched, setSlugTouched] = useState(!isNew || Boolean(copyFrom));
  const [saving, setSaving] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [uploading, setUploading] = useState(0);
  const fileRef = useRef<HTMLInputElement>(null);

  // ERP item linked to each size (same order as draft.options).
  const linkedIds = (opts: WebProductOption[]) => opts.map((o) => (o.key ? linkedItem(data.items, o.key)?.id ?? "" : ""));
  const [links, setLinks] = useState<string[]>(() => linkedIds(draft.options));
  const currentLinks = linkedIds(draft.options);

  const dirty = isNew || JSON.stringify(saved && editable(saved)) !== JSON.stringify(draft) || links.join() !== currentLinks.join();
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (!isNew && !saved) return <Empty>Không tìm thấy sản phẩm (có thể đã bị xóa).</Empty>;

  const set = <K extends keyof typeof draft>(k: K, v: (typeof draft)[K]) =>
    setDraft((d) => {
      const next = { ...d, [k]: v };
      if (!slugTouched && (k === "name" || k === "variant")) next.slug = slugify(`${next.name} ${next.variant}`);
      return next;
    });
  const setSpec = (k: keyof WebProduct["spec"], v: string) => setDraft((d) => ({ ...d, spec: { ...d.spec, [k]: v } }));
  const setImages = (images: WebProductImage[]) => setDraft((d) => ({ ...d, images }));
  const setGuides = (brewGuides: WebProduct["brewGuides"]) => setDraft((d) => ({ ...d, brewGuides }));
  const setOption = (i: number, patch: Partial<WebProductOption>) =>
    setDraft((d) => ({ ...d, options: d.options.map((o, k) => (k === i ? { ...o, ...patch } : o)) }));
  const addOption = () => {
    setDraft((d) => ({ ...d, options: [...d.options, { key: "", label: "", priceVnd: d.options[d.options.length - 1]?.priceVnd ?? 0 }] }));
    setLinks((l) => [...l, ""]);
  };
  const removeOption = (i: number) => {
    setDraft((d) => ({ ...d, options: d.options.filter((_, k) => k !== i) }));
    setLinks((l) => l.filter((_, k) => k !== i));
  };

  const moveIn = <T,>(list: T[], i: number, dir: -1 | 1): T[] => {
    const j = i + dir;
    if (j < 0 || j >= list.length) return list;
    const out = [...list];
    [out[i], out[j]] = [out[j], out[i]];
    return out;
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const room = LIMITS.images - draft.images.length;
    const list = [...files].slice(0, Math.max(0, room));
    if (!list.length) return toastError(`Tối đa ${LIMITS.images} ảnh cho một sản phẩm.`);
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        const form = new FormData();
        form.append("file", await shrinkForUpload(file), file.name);
        const r = await uploadWebImage(form);
        if (!r.ok) toastError(`${file.name}: ${r.error}`);
        else {
          const alt = `${draft.name} ${draft.variant}`.trim();
          setDraft((d) => ({ ...d, images: [...d.images, { src: r.media.src, alt }] }));
        }
      } catch {
        toastError(`${file.name}: không tải lên được (ảnh quá lớn hoặc mất kết nối).`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const save = async () => {
    if (!draft.name.trim()) return toastError("Nhập tên sản phẩm.");
    if (!SLUG_RE.test(draft.slug)) return toastError("Đường dẫn chỉ gồm chữ thường không dấu, số và dấu gạch ngang.");
    if (draft.published && !draft.images.length) return toastError("Thêm ít nhất một ảnh trước khi hiển thị sản phẩm trên website.");
    if (draft.options.length > 1 && draft.options.some((o) => !o.label.trim())) return toastError("Nhập tên cho từng khối lượng, ví dụ: 250g.");
    const chosen = links.filter(Boolean);
    if (new Set(chosen).size !== chosen.length) return toastError("Mỗi mặt hàng kho chỉ gắn với một khối lượng.");
    // Keys: a product sold in one size is sold under its own slug; a new size gets slug-label.
    const options = draft.options.map((o) => {
      const label = o.label.trim();
      const key = draft.options.length === 1 && !label ? draft.slug : o.key || slugify(`${draft.slug}-${label}`);
      return { ...o, label, key };
    });
    setSaving(true);
    const r = await act(
      { type: "upsertWebProduct", product: { ...draft, options, sort: isNew ? 0 : draft.sort }, at: new Date().toISOString() },
      isNew ? "Đã thêm sản phẩm" : "Đã lưu sản phẩm. Website đã cập nhật."
    );
    if (r && role === "admin") {
      // Link each size to the chosen ERP item (and unlink the one it replaces).
      for (const [i, o] of options.entries()) {
        const items = useErp.getState().data?.items ?? [];
        const cur = linkedItem(items, o.key);
        if ((cur?.id ?? "") === links[i]) continue;
        if (cur) await act({ type: "upsertItem", item: { ...cur, productSlug: undefined } }, `Đã bỏ liên kết ${cur.sku}`);
        const next = (useErp.getState().data?.items ?? []).find((it) => it.id === links[i]);
        if (next) await act({ type: "upsertItem", item: { ...next, productSlug: o.key } }, `Đã gắn ${next.sku} với ${o.label || `/shop/${draft.slug}`}`);
      }
    }
    setSaving(false);
    if (r && isNew) router.replace(`/admin/website/${r.createdId ?? draft.id}`);
    else if (r) {
      const rec = useErp.getState().data?.webProducts.find((p) => p.id === draft.id);
      if (rec) setDraft(editable(rec));
    }
  };

  const remove = async () => {
    if (!saved) return;
    setSaving(true);
    const r = await act({ type: "deleteWebProduct", id: saved.id }, `Đã xóa ${saved.name} · ${saved.variant} khỏi website`);
    setSaving(false);
    if (r) router.push("/admin/website");
  };

  const finished = data.items.filter((i) => i.kind === "finished");
  const ownKeys = new Set(saved ? webOptions(saved).map((o) => o.key) : []);
  const linkedNow = currentLinks.map((id) => data.items.find((i) => i.id === id)).filter((i): i is Item => Boolean(i));
  const usedSrcs = new Set(draft.images.map((i) => i.src));
  const library = [...new Map(data.webProducts.flatMap((p) => p.images).filter((im) => !usedSrcs.has(im.src)).map((im) => [im.src, im])).values()];

  return (
    <>
      <div className="mb-3">
        <Link href="/admin/website" className="inline-flex items-center gap-1 text-sm text-ink-500 hover:text-ink-900">
          <ArrowLeft size={16} /> Sản phẩm trên website
        </Link>
      </div>
      <PageHeader
        title={isNew ? "Thêm sản phẩm" : `${saved!.name} · ${saved!.variant}`}
        subtitle={
          saved?.updatedAt
            ? `Sửa lần cuối ${new Date(saved.updatedAt).toLocaleString("vi-VN")}`
            : isNew ? "Điền nội dung, thêm ảnh rồi bấm Lưu. Sản phẩm mới ở trạng thái ẩn cho đến khi bạn bật “Hiển thị”." : undefined
        }
        actions={
          <>
            {saved && saved.published && (
              <a href={`/shop/${saved.slug}`} target="_blank" rel="noreferrer" className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line-strong bg-white px-4 text-sm font-medium hover:bg-cream-050">
                <ExternalLink size={16} /> Xem trên web
              </a>
            )}
            {saved && (
              <Link href={`/admin/website/new?from=${saved.id}`} className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-line-strong bg-white px-4 text-sm font-medium hover:bg-cream-050">
                <Copy size={16} /> Nhân bản
              </Link>
            )}
            {saved && <Button variant="danger" onClick={() => setConfirmDelete(true)}><Trash2 size={16} /> Xóa</Button>}
            <Button variant="primary" disabled={saving || uploading > 0 || !dirty} onClick={save}>
              {saving ? <Loader2 size={16} className="animate-spin" /> : null} {isNew ? "Lưu sản phẩm" : "Lưu thay đổi"}
            </Button>
          </>
        }
      />

      <div className="grid gap-4 xl:grid-cols-[1fr_380px]">
        <div className="grid min-w-0 gap-4">
          <Card title="Thông tin chung">
            <div className="grid gap-3 p-4 sm:grid-cols-2">
              <Field label="Tên sản phẩm">
                {(fid) => <input id={fid} className={inputClass} maxLength={LIMITS.name} value={draft.name} placeholder="Maison Premium" onChange={(e) => set("name", e.target.value)} />}
              </Field>
              <Field label="Phân loại" hint="Hiện phía trên tên, ví dụ: Washed · Whole Bean. Khối lượng nhập ở mục “Khối lượng & giá”.">
                {(fid) => <input id={fid} className={inputClass} maxLength={LIMITS.variant} value={draft.variant} placeholder="Whole Bean" onChange={(e) => set("variant", e.target.value)} />}
              </Field>
              <Field label="Đường dẫn" hint={`Trang sản phẩm: /shop/${draft.slug || "…"}${!isNew && saved && saved.slug !== draft.slug ? " — đổi đường dẫn làm link cũ ngừng hoạt động" : ""}`}>
                {(fid) => (
                  <input
                    id={fid}
                    className={cx(inputClass, "font-mono", draft.slug && !SLUG_RE.test(draft.slug) && "border-flag-red")}
                    maxLength={LIMITS.slug}
                    value={draft.slug}
                    onChange={(e) => {
                      setSlugTouched(true);
                      setDraft((d) => ({ ...d, slug: e.target.value.toLowerCase().replace(/\s+/g, "-") }));
                    }}
                  />
                )}
              </Field>
              <Field label="Nhãn trên ảnh" hint="Ví dụ: Bestseller, Mới, Dùng thử. Để trống nếu không cần.">
                {(fid) => <input id={fid} className={inputClass} maxLength={LIMITS.badge} value={draft.badge ?? ""} onChange={(e) => set("badge", e.target.value)} />}
              </Field>
              <Field label="Dạng sản phẩm">
                {(fid) => (
                  <select id={fid} className={inputClass} value={draft.form} onChange={(e) => set("form", e.target.value as WebProduct["form"])}>
                    <option value="whole-bean">Cà phê hạt (whole bean)</option>
                    <option value="drip">Túi lọc (drip bag)</option>
                  </select>
                )}
              </Field>
              <Field label="Hiển thị trên website">
                {(fid) => (
                  <label htmlFor={fid} className="flex h-10 items-center gap-2 text-sm">
                    <input id={fid} type="checkbox" className="h-4 w-4 accent-green-700" checked={draft.published} onChange={(e) => set("published", e.target.checked)} />
                    {draft.published ? "Đang hiển thị trong Cửa hàng" : "Đang ẩn (chỉ thấy trong ERP)"}
                  </label>
                )}
              </Field>
            </div>
          </Card>

          <Card
            title={`Hình ảnh (${draft.images.length}/${LIMITS.images})`}
            actions={
              <>
                {library.length > 0 && <Button size="sm" onClick={() => setPickerOpen(true)}><Images size={15} /> Ảnh có sẵn</Button>}
                <Button size="sm" variant="primary" disabled={mode === "local" || uploading > 0 || draft.images.length >= LIMITS.images} onClick={() => fileRef.current?.click()}>
                  {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} {uploading ? `Đang tải ${uploading} ảnh…` : "Tải ảnh lên"}
                </Button>
                <input ref={fileRef} type="file" accept="image/jpeg,image/png,image/webp,image/avif" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
              </>
            }
          >
            <div className="p-4">
              {mode === "local" && <p className="mb-3 text-sm text-amber-800">Tải ảnh lên cần cơ sở dữ liệu (DATABASE_URL). Bạn vẫn dùng được ảnh có sẵn.</p>}
              {draft.images.length ? (
                <ul className="grid gap-3 sm:grid-cols-2 2xl:grid-cols-3">
                  {draft.images.map((im, i) => (
                    <li key={im.src} className={cx("rounded-lg border p-2", i === 0 ? "border-green-600 ring-1 ring-green-600" : "border-line")}>
                      <div className="relative aspect-square overflow-hidden rounded-md bg-cream-100">
                        <Image src={im.src} alt={im.alt} fill sizes="(min-width: 1536px) 220px, (min-width: 640px) 300px, 90vw" className="object-contain" />
                        {i === 0 && <span className="absolute left-2 top-2 rounded-full bg-green-700 px-2 py-0.5 text-[11px] font-medium text-cream-050">Ảnh chính</span>}
                      </div>
                      <label className="mt-2 block">
                        <span className="sr-only">Mô tả ảnh {i + 1}</span>
                        <textarea
                          rows={2}
                          maxLength={LIMITS.alt}
                          className={cx(inputClass, "h-auto py-1.5 text-xs")}
                          placeholder="Mô tả ảnh (cho Google và người khiếm thị)"
                          value={im.alt}
                          onChange={(e) => setImages(draft.images.map((x, k) => (k === i ? { ...x, alt: e.target.value } : x)))}
                        />
                      </label>
                      <div className="mt-1 flex items-center justify-between">
                        <div className="flex gap-1">
                          <Button size="sm" variant="ghost" aria-label={`Ảnh ${i + 1} sang trái`} disabled={i === 0} onClick={() => setImages(moveIn(draft.images, i, -1))}><ArrowLeft size={14} /></Button>
                          <Button size="sm" variant="ghost" aria-label={`Ảnh ${i + 1} sang phải`} disabled={i === draft.images.length - 1} onClick={() => setImages(moveIn(draft.images, i, 1))}><ArrowRight size={14} /></Button>
                          {i > 0 && (
                            <Button size="sm" variant="ghost" title="Đặt làm ảnh chính" aria-label={`Đặt ảnh ${i + 1} làm ảnh chính`} onClick={() => setImages([im, ...draft.images.filter((_, k) => k !== i)])}>
                              <Star size={14} />
                            </Button>
                          )}
                        </div>
                        <Button size="sm" variant="ghost" aria-label={`Bỏ ảnh ${i + 1}`} onClick={() => setImages(draft.images.filter((_, k) => k !== i))}><X size={14} /></Button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <button
                  type="button"
                  disabled={mode === "local"}
                  onClick={() => fileRef.current?.click()}
                  className="flex w-full flex-col items-center gap-2 rounded-lg border-2 border-dashed border-line-strong py-10 text-sm text-ink-500 hover:bg-cream-050 disabled:cursor-not-allowed"
                >
                  <ImagePlus size={28} /> Chưa có ảnh. Bấm để tải ảnh lên (JPG, PNG, WebP).
                </button>
              )}
              <p className="mt-3 text-xs text-ink-500">Ảnh đầu tiên là ảnh chính (thẻ sản phẩm, giỏ hàng, khi chia sẻ link). Ảnh được tự thu nhỏ còn tối đa 2000px và chuyển sang WebP.</p>
            </div>
          </Card>

          <Card
            title="Hướng dẫn pha"
            actions={<Button size="sm" disabled={draft.brewGuides.length >= LIMITS.brewGuides} onClick={() => setGuides([...draft.brewGuides, { title: "", body: "" }])}><Plus size={15} /> Thêm mục</Button>}
          >
            <div className="grid gap-3 p-4">
              {draft.brewGuides.length === 0 && <p className="text-sm text-ink-500">Chưa có hướng dẫn. Ví dụ: Espresso, Pour-over, Phin, Bảo quản.</p>}
              {draft.brewGuides.map((g, i) => (
                <div key={i} className="grid gap-2 rounded-lg border border-line p-3">
                  <div className="flex gap-2">
                    <label className="flex-1">
                      <span className="sr-only">Tiêu đề mục {i + 1}</span>
                      <input className={inputClass} maxLength={LIMITS.guideTitle} placeholder="Tiêu đề, ví dụ: Espresso" value={g.title} onChange={(e) => setGuides(draft.brewGuides.map((x, k) => (k === i ? { ...x, title: e.target.value } : x)))} />
                    </label>
                    <Button size="sm" variant="ghost" className="h-10" aria-label={`Mục ${i + 1} lên`} disabled={i === 0} onClick={() => setGuides(moveIn(draft.brewGuides, i, -1))}><ArrowUp size={14} /></Button>
                    <Button size="sm" variant="ghost" className="h-10" aria-label={`Mục ${i + 1} xuống`} disabled={i === draft.brewGuides.length - 1} onClick={() => setGuides(moveIn(draft.brewGuides, i, 1))}><ArrowDown size={14} /></Button>
                    <Button size="sm" variant="ghost" className="h-10" aria-label={`Xóa mục ${i + 1}`} onClick={() => setGuides(draft.brewGuides.filter((_, k) => k !== i))}><Trash2 size={14} /></Button>
                  </div>
                  <label>
                    <span className="sr-only">Nội dung mục {i + 1}</span>
                    <textarea rows={3} maxLength={LIMITS.guideBody} className={cx(inputClass, "h-auto py-2")} placeholder="Cỡ xay, tỉ lệ, nhiệt độ nước, thời gian…" value={g.body} onChange={(e) => setGuides(draft.brewGuides.map((x, k) => (k === i ? { ...x, body: e.target.value } : x)))} />
                  </label>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="grid h-fit min-w-0 gap-4">
          <Card
            title="Khối lượng & giá"
            actions={<Button size="sm" disabled={draft.options.length >= LIMITS.options} onClick={addOption}><Plus size={15} /> Thêm khối lượng</Button>}
          >
            <div className="grid gap-3 p-4">
              {draft.options.map((o, i) => {
                const chosen = data.items.find((it) => it.id === links[i]);
                return (
                  <div key={i} className="grid gap-2 rounded-lg border border-line p-3">
                    <div className="flex items-end gap-1">
                      <Field label={`Khối lượng ${draft.options.length > 1 ? i + 1 : ""}`.trim()} className="flex-1">
                        {(fid) => (
                          <input
                            id={fid}
                            className={inputClass}
                            maxLength={LIMITS.optionLabel}
                            value={o.label}
                            placeholder={draft.options.length > 1 ? "250g" : "250g (để trống nếu chỉ bán một loại)"}
                            onChange={(e) => setOption(i, { label: e.target.value })}
                          />
                        )}
                      </Field>
                      {draft.options.length > 1 && (
                        <>
                          <Button size="sm" variant="ghost" className="h-10" aria-label={`Khối lượng ${i + 1} lên`} disabled={i === 0} onClick={() => { setDraft((d) => ({ ...d, options: moveIn(d.options, i, -1) })); setLinks((l) => moveIn(l, i, -1)); }}><ArrowUp size={14} /></Button>
                          <Button size="sm" variant="ghost" className="h-10" aria-label={`Khối lượng ${i + 1} xuống`} disabled={i === draft.options.length - 1} onClick={() => { setDraft((d) => ({ ...d, options: moveIn(d.options, i, 1) })); setLinks((l) => moveIn(l, i, 1)); }}><ArrowDown size={14} /></Button>
                          <Button size="sm" variant="ghost" className="h-10" aria-label={`Bỏ khối lượng ${i + 1}`} onClick={() => removeOption(i)}><Trash2 size={14} /></Button>
                        </>
                      )}
                    </div>
                    {role === "admin" ? (
                      <Field label="Mặt hàng kho">
                        {(fid) => (
                          <select id={fid} className={inputClass} value={links[i] ?? ""} onChange={(e) => setLinks((l) => l.map((x, k) => (k === i ? e.target.value : x)))}>
                            <option value="">— Chưa gắn —</option>
                            {finished.map((it) => {
                              const taken = it.productSlug && !ownKeys.has(it.productSlug);
                              return (
                                <option key={it.id} value={it.id} disabled={Boolean(taken)}>
                                  {it.sku} · {it.name}{taken ? ` (đang gắn ${it.productSlug})` : ""}
                                </option>
                              );
                            })}
                          </select>
                        )}
                      </Field>
                    ) : (
                      <p className="text-sm">
                        Mặt hàng kho: {chosen ? <strong>{chosen.sku} · {chosen.name}</strong> : <Badge tone="warn">Chưa gắn</Badge>}
                      </p>
                    )}
                    {chosen ? (
                      <p className="rounded-lg bg-cream-050 px-3 py-2 text-sm">
                        Giá bán: <strong>{money(chosen.price)}</strong>
                        <span className="block text-xs text-ink-500">Sửa giá tại Kho → {chosen.sku}.{chosen.active ? "" : " Mặt hàng đang ngừng kinh doanh: khối lượng này bị ẩn khỏi website."}</span>
                      </p>
                    ) : (
                      <Field label="Giá hiển thị (VND)" hint="Dùng khi chưa gắn mặt hàng kho; chưa gắn thì khách chưa đặt được.">
                        {(fid) => <NumberInput id={fid} value={o.priceVnd} onChange={(v) => setOption(i, { priceVnd: v })} />}
                      </Field>
                    )}
                  </div>
                );
              })}
              <p className="text-xs text-ink-500">
                Mỗi khối lượng là một mặt hàng kho riêng (giá và tồn kho riêng). Khách chọn khối lượng ngay trên trang sản phẩm.
                {role === "admin" ? "" : " Quản trị gắn mặt hàng kho."}
              </p>
            </div>
          </Card>

          <Card title="Mức xay">
            <div className="grid gap-2 p-4">
              {GRINDS.map((g) => (
                <label key={g} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    className="h-4 w-4 accent-green-700"
                    checked={(draft.grinds ?? []).includes(g)}
                    onChange={(e) => set("grinds", GRINDS.filter((x) => (x === g ? e.target.checked : (draft.grinds ?? []).includes(x))))}
                  />
                  {GRIND_LABELS.vi[g]}
                </label>
              ))}
              <p className="text-xs text-ink-500">
                Khách chọn một mức xay khi mua; mức xay ghi trên đơn hàng để xay khi đóng gói (không tách tồn kho). Bỏ chọn hết nếu sản phẩm không có lựa chọn xay (ví dụ túi lọc).
              </p>
            </div>
          </Card>

          <Card title="Hương vị">
            <div className="grid gap-2 p-4">
              {draft.flavorNotes.map((n, i) => (
                <div key={i} className="flex gap-2">
                  <label className="flex-1">
                    <span className="sr-only">Nốt hương {i + 1}</span>
                    <input className={inputClass} maxLength={LIMITS.text} value={n} placeholder={["Caramel", "Dark chocolate", "Black tea"][i] ?? ""} onChange={(e) => set("flavorNotes", draft.flavorNotes.map((x, k) => (k === i ? e.target.value : x)))} />
                  </label>
                  <Button size="sm" variant="ghost" className="h-10" aria-label={`Bỏ nốt hương ${i + 1}`} onClick={() => set("flavorNotes", draft.flavorNotes.filter((_, k) => k !== i))}><X size={14} /></Button>
                </div>
              ))}
              {draft.flavorNotes.length < LIMITS.flavorNotes && (
                <Button size="sm" variant="ghost" className="justify-start" onClick={() => set("flavorNotes", [...draft.flavorNotes, ""])}><Plus size={14} /> Thêm nốt hương</Button>
              )}
            </div>
          </Card>

          <Card title="Thông số">
            <div className="grid gap-3 p-4">
              {([
                ["farm", "Nông trại", "Bích Thảo farm"],
                ["region", "Vùng trồng", "Mai Sơn, Sơn La, Vietnam"],
                ["altitude", "Độ cao", "800–1,100m"],
                ["process", "Sơ chế", "Washed / Honey processed"],
                ["roast", "Mức rang", "Medium-light"],
              ] as const).map(([k, label, ph]) => (
                <Field key={k} label={label}>
                  {(fid) => <input id={fid} className={inputClass} maxLength={LIMITS.text} value={draft.spec[k]} placeholder={ph} onChange={(e) => setSpec(k, e.target.value)} />}
                </Field>
              ))}
              <p className="text-xs text-ink-500">Nội dung sản phẩm hiện dùng chung cho cả 3 ngôn ngữ của website (EN/VI/ZH), nên viết bằng tiếng Anh như các sản phẩm hiện có.</p>
            </div>
          </Card>
        </div>
      </div>

      <Modal
        open={confirmDelete}
        onClose={() => setConfirmDelete(false)}
        title="Xóa sản phẩm khỏi website?"
        footer={
          <>
            <Button onClick={() => setConfirmDelete(false)}>Hủy</Button>
            <Button variant="danger" disabled={saving} onClick={remove}><Trash2 size={16} /> Xóa sản phẩm</Button>
          </>
        }
      >
        <p className="text-sm">
          Trang <span className="font-mono">/shop/{saved?.slug}</span> sẽ ngừng hoạt động và sản phẩm biến mất khỏi Cửa hàng.
          {linkedNow.length ? ` Mặt hàng kho ${linkedNow.map((i) => i.sku).join(", ")} vẫn giữ nguyên tồn kho và lịch sử, chỉ bỏ liên kết với website.` : ""}
        </p>
        <p className="mt-2 text-sm text-ink-500">Muốn tạm ngừng bán? Hãy bỏ “Hiển thị trên website” thay vì xóa.</p>
      </Modal>

      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title="Chọn ảnh có sẵn" wide>
        <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
          {library.map((im) => (
            <li key={im.src}>
              <button
                type="button"
                className="relative block aspect-square w-full overflow-hidden rounded-md border border-line bg-cream-100 hover:ring-2 hover:ring-green-600"
                onClick={() => {
                  if (draft.images.length >= LIMITS.images) return toastError(`Tối đa ${LIMITS.images} ảnh cho một sản phẩm.`);
                  setImages([...draft.images, { ...im }]);
                  toast("Đã thêm ảnh");
                }}
              >
                <Image src={im.src} alt={im.alt} fill sizes="160px" className="object-contain" />
              </button>
            </li>
          ))}
        </ul>
      </Modal>
    </>
  );
}
