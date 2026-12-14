"use client";

import { useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft, ArrowRight, ExternalLink, Images, Loader2, Replace, RotateCcw, Upload, X } from "lucide-react";
import { uploadWebImage } from "@/app/admin/erp-actions";
import { useData, useErp } from "@/lib/erp/store";
import { LIMITS } from "@/lib/erp/web";
import { LOCALES, SITE_IMAGE_SLOTS, type SiteImage, type SiteImageSlot } from "@/lib/site-images";
import type { Locale } from "@/lib/i18n";
import { Badge, Button, Card, Modal, PageHeader, act, cx, inputClass, toastError } from "../ui";
import { shrinkForUpload } from "./WebsiteView";

const LANG_LABEL: Record<Locale, string> = { vi: "VI", en: "EN", zh: "中文" };

const same = (a: SiteImage[], b: SiteImage[]) => JSON.stringify(a) === JSON.stringify(b);

/** Admin → Website → Ảnh các trang: the photos on the home, export and brewing pages. */
export function SiteImagesView() {
  const data = useData();
  const stored = useMemo(() => data.siteImages ?? {}, [data.siteImages]);
  const pages = useMemo(() => {
    const out = new Map<string, SiteImageSlot[]>();
    for (const s of SITE_IMAGE_SLOTS) out.set(s.page, [...(out.get(s.page) ?? []), s]);
    return [...out];
  }, []);

  // Every photo already on the site, to reuse without uploading again.
  const library = useMemo(() => {
    const all: SiteImage[] = [
      ...SITE_IMAGE_SLOTS.flatMap((s) => s.defaults),
      ...Object.values(stored).flat(),
      ...data.webProducts.flatMap((p) => p.images.map((im) => ({ src: im.src, alt: { vi: im.alt, en: im.alt, zh: im.alt } }))),
    ];
    return [...new Map(all.map((im) => [im.src, im])).values()];
  }, [stored, data.webProducts]);

  const changed = SITE_IMAGE_SLOTS.filter((s) => stored[s.id]?.length).length;

  return (
    <>
      <PageHeader
        title="Ảnh các trang"
        subtitle={
          <>
            Ảnh ở trang chủ, Xuất khẩu &amp; Bán sỉ, Hướng dẫn pha và mã QR WeChat. Ảnh sản phẩm sửa trong{" "}
            <Link href="/admin/website" className="text-green-700 underline">Sản phẩm trên website</Link>. Website cập nhật ngay khi bấm Lưu.
            {changed > 0 && ` Đã thay ${changed}/${SITE_IMAGE_SLOTS.length} vị trí.`}
          </>
        }
      />
      <nav aria-label="Các trang" className="mb-5 flex flex-wrap gap-2">
        {pages.map(([page]) => (
          <a key={page} href={`#${anchor(page)}`} className="rounded-full border border-line bg-white px-3 py-1 text-sm text-ink-700 hover:bg-cream-050">
            {page}
          </a>
        ))}
      </nav>
      <div className="flex flex-col gap-8">
        {pages.map(([page, slots]) => (
          <section key={page} id={anchor(page)} className="scroll-mt-20">
            <h2 className="mb-3 text-lg font-semibold text-ink-900">{page}</h2>
            <div className="flex flex-col gap-4">
              {slots.map((slot) => (
                <SlotEditor key={`${slot.id}:${JSON.stringify(stored[slot.id] ?? null)}`} slot={slot} stored={stored[slot.id]} library={library} />
              ))}
            </div>
          </section>
        ))}
      </div>
    </>
  );
}

function anchor(page: string) {
  return `trang-${page.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/đ/gi, "d").toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

function SlotEditor({ slot, stored, library }: { slot: SiteImageSlot; stored: SiteImage[] | undefined; library: SiteImage[] }) {
  const mode = useErp((s) => s.mode);
  const saved = stored?.length ? stored : slot.defaults;
  const [draft, setDraft] = useState<SiteImage[]>(saved);
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(0);
  /** Where a picked or uploaded photo goes: replace that index, or add at the end (null). */
  const [target, setTarget] = useState<number | null>(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const dirty = !same(draft, saved);
  const customised = !!stored?.length;
  const single = slot.max === 1;

  const put = (im: SiteImage, at: number | null) =>
    setDraft((d) => {
      if (at !== null && at < d.length) return d.map((x, k) => (k === at ? { src: im.src, alt: x.alt } : x));
      if (d.length >= slot.max) return d;
      return [...d, im];
    });

  const chooseFile = (at: number | null) => {
    setTarget(at);
    fileRef.current?.click();
  };

  const openPicker = (at: number | null) => {
    setTarget(at);
    setPickerOpen(true);
  };

  const upload = async (files: FileList | null) => {
    if (!files?.length) return;
    const at = target;
    const room = at !== null ? 1 : slot.max - draft.length;
    const list = [...files].slice(0, Math.max(0, room));
    if (!list.length) return toastError(`“${slot.title}” có tối đa ${slot.max} ảnh.`);
    setUploading((n) => n + list.length);
    for (const file of list) {
      try {
        const form = new FormData();
        form.append("file", await shrinkForUpload(file), file.name);
        const r = await uploadWebImage(form);
        if (!r.ok) toastError(`${file.name}: ${r.error}`);
        else put({ src: r.media.src, alt: at !== null ? draft[at].alt : { vi: "", en: "", zh: "" } }, at);
      } catch {
        toastError(`${file.name}: không tải lên được (ảnh quá lớn hoặc mất kết nối).`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
    if (fileRef.current) fileRef.current.value = "";
  };

  const move = (i: number, dir: -1 | 1) =>
    setDraft((d) => {
      const j = i + dir;
      if (j < 0 || j >= d.length) return d;
      const out = [...d];
      [out[i], out[j]] = [out[j], out[i]];
      return out;
    });

  const setAlt = (i: number, l: Locale, text: string) =>
    setDraft((d) => d.map((x, k) => (k === i ? { ...x, alt: { ...x.alt, [l]: text } } : x)));

  const save = async () => {
    if (!slot.decorative) {
      const missing = draft.findIndex((im) => !im.alt.vi.trim() && !im.alt.en.trim());
      if (missing >= 0) return toastError(`Ảnh ${missing + 1}: nhập mô tả (ít nhất tiếng Việt hoặc tiếng Anh).`);
    }
    setSaving(true);
    await act({ type: "setSiteImages", slot: slot.id, images: draft }, `Đã lưu ảnh “${slot.title}”`);
    setSaving(false);
  };

  const reset = async () => {
    setSaving(true);
    const r = await act({ type: "setSiteImages", slot: slot.id, images: null }, `Đã khôi phục ảnh gốc “${slot.title}”`);
    setSaving(false);
    setConfirmReset(false);
    if (r) setDraft(slot.defaults);
  };

  const busy = saving || uploading > 0;
  const usedSrcs = new Set(draft.map((im) => im.src));
  const choices = library.filter((im) => !usedSrcs.has(im.src));

  return (
    <Card
      title={
        <span className="flex flex-wrap items-center gap-2">
          {slot.title}
          {!single && <span className="text-sm font-normal text-ink-500">({draft.length}/{slot.max})</span>}
          {customised ? <Badge tone="info">Đã thay</Badge> : <Badge>Ảnh gốc</Badge>}
          {dirty && <Badge tone="warn">Chưa lưu</Badge>}
        </span>
      }
      actions={
        <>
          <Link href={slot.path} target="_blank" className="inline-flex h-8 items-center gap-1 rounded-lg px-2.5 text-[13px] text-green-700 hover:bg-cream-050">
            <ExternalLink size={14} /> Xem trang
          </Link>
          {!single && (
            <>
              <Button size="sm" disabled={busy || draft.length >= slot.max} onClick={() => openPicker(null)}><Images size={15} /> Ảnh có sẵn</Button>
              <Button size="sm" disabled={busy || mode === "local" || draft.length >= slot.max} onClick={() => chooseFile(null)}>
                {uploading ? <Loader2 size={15} className="animate-spin" /> : <Upload size={15} />} {uploading ? `Đang tải ${uploading} ảnh…` : "Thêm ảnh"}
              </Button>
            </>
          )}
          <input
            ref={fileRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/avif"
            multiple={!single}
            className="hidden"
            aria-label={`Tải ảnh lên cho ${slot.title}`}
            onChange={(e) => upload(e.target.files)}
          />
        </>
      }
    >
      <div className="p-4">
        {slot.hint && <p className="mb-3 text-sm text-ink-500">{slot.hint}</p>}
        {slot.caption && <p className="mb-3 text-sm text-ink-500">Mô tả hiện thành chú thích trên ảnh.</p>}
        {mode === "local" && <p className="mb-3 text-sm text-amber-800">Tải ảnh lên cần cơ sở dữ liệu (DATABASE_URL). Bạn vẫn dùng được ảnh có sẵn.</p>}
        <ul className={cx("grid gap-3", single ? "sm:grid-cols-2 xl:grid-cols-3" : "sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4")}>
          {draft.map((im, i) => (
            <li key={im.src + i} className="rounded-lg border border-line p-2">
              <div className="relative aspect-[4/3] overflow-hidden rounded-md bg-cream-100">
                <Image src={im.src} alt={im.alt.vi || im.alt.en} fill sizes="(min-width: 1280px) 300px, (min-width: 640px) 45vw, 90vw" className="object-contain" />
                {!single && <span className="absolute left-2 top-2 rounded-full bg-ink-900/70 px-2 py-0.5 text-[11px] font-medium text-cream-050">{i + 1}</span>}
              </div>
              {!slot.decorative && (
                <div className="mt-2 flex flex-col gap-1">
                  {LOCALES.map((l) => (
                    <label key={l} className="flex items-start gap-1.5">
                      <span className="mt-1.5 w-8 shrink-0 text-[11px] font-semibold text-ink-500">{LANG_LABEL[l]}</span>
                      <textarea
                        rows={2}
                        maxLength={LIMITS.alt}
                        aria-label={`Mô tả ảnh ${i + 1} (${LANG_LABEL[l]})`}
                        className={cx(inputClass, "h-auto py-1.5 text-xs")}
                        placeholder={l === "vi" ? "Mô tả ảnh (cho Google và người khiếm thị)" : "Để trống: dùng bản tiếng Anh"}
                        value={im.alt[l]}
                        onChange={(e) => setAlt(i, l, e.target.value)}
                      />
                    </label>
                  ))}
                </div>
              )}
              <div className="mt-1 flex flex-wrap items-center justify-between gap-1">
                <div className="flex gap-1">
                  {!single && (
                    <>
                      <Button size="sm" variant="ghost" aria-label={`Ảnh ${i + 1} lên trước`} disabled={busy || i === 0} onClick={() => move(i, -1)}><ArrowLeft size={14} /></Button>
                      <Button size="sm" variant="ghost" aria-label={`Ảnh ${i + 1} ra sau`} disabled={busy || i === draft.length - 1} onClick={() => move(i, 1)}><ArrowRight size={14} /></Button>
                    </>
                  )}
                </div>
                <div className="flex gap-1">
                  <Button size="sm" variant="ghost" disabled={busy || mode === "local"} aria-label={`Tải ảnh khác thay ảnh ${i + 1}`} onClick={() => chooseFile(i)}>
                    {uploading && target === i ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} Thay
                  </Button>
                  <Button size="sm" variant="ghost" disabled={busy} title="Chọn ảnh có sẵn" aria-label={`Chọn ảnh có sẵn thay ảnh ${i + 1}`} onClick={() => openPicker(i)}><Replace size={14} /></Button>
                  {!single && (
                    <Button
                      size="sm"
                      variant="ghost"
                      disabled={busy || draft.length <= slot.min}
                      title={draft.length <= slot.min ? `Cần ít nhất ${slot.min} ảnh` : undefined}
                      aria-label={`Xóa ảnh ${i + 1}`}
                      onClick={() => setDraft((d) => d.filter((_, k) => k !== i))}
                    >
                      <X size={14} />
                    </Button>
                  )}
                </div>
              </div>
            </li>
          ))}
        </ul>
        <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
          {customised && (
            <Button variant="ghost" disabled={busy} onClick={() => setConfirmReset(true)}><RotateCcw size={15} /> Khôi phục ảnh gốc</Button>
          )}
          <Button disabled={busy || !dirty} onClick={() => setDraft(saved)}>Hủy thay đổi</Button>
          <Button variant="primary" disabled={busy || !dirty} onClick={save}>
            {saving && <Loader2 size={15} className="animate-spin" />} Lưu
          </Button>
        </div>
      </div>

      <Modal open={pickerOpen} onClose={() => setPickerOpen(false)} title={target !== null ? `Chọn ảnh thay ảnh ${target + 1}` : "Chọn ảnh có sẵn"} wide>
        {choices.length ? (
          <ul className="grid grid-cols-3 gap-3 sm:grid-cols-4">
            {choices.map((im) => (
              <li key={im.src}>
                <button
                  type="button"
                  className="relative block aspect-square w-full overflow-hidden rounded-md border border-line bg-cream-100 hover:ring-2 hover:ring-green-600"
                  onClick={() => {
                    put(im, target);
                    setPickerOpen(false);
                  }}
                >
                  <Image src={im.src} alt={im.alt.vi || im.alt.en} fill sizes="160px" className="object-contain" />
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-ink-500">Chưa có ảnh nào khác. Hãy tải ảnh mới lên.</p>
        )}
      </Modal>

      <Modal
        open={confirmReset}
        onClose={() => setConfirmReset(false)}
        title="Khôi phục ảnh gốc?"
        footer={
          <>
            <Button onClick={() => setConfirmReset(false)}>Thôi</Button>
            <Button variant="danger" disabled={saving} onClick={reset}>Khôi phục</Button>
          </>
        }
      >
        <p className="text-sm">“{slot.title}” sẽ dùng lại {slot.defaults.length} ảnh ban đầu của website. Ảnh đã tải lên vẫn còn trong mục Ảnh có sẵn.</p>
      </Modal>
    </Card>
  );
}
