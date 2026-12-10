import Link from "next/link";

/** Shown instead of a page the signed-in role may not open. */
export function NoAccess() {
  return (
    <div className="mx-auto max-w-md py-24 text-center text-sm">
      <p className="mb-2 font-display text-xl text-green-900">Bạn không có quyền xem mục này</p>
      <p className="mb-5 text-ink-500">Mục này dành cho vai trò khác. Nếu bạn cần truy cập, hãy nhờ Quản trị cấp quyền.</p>
      <Link href="/admin" className="rounded-lg bg-green-700 px-4 py-2 font-medium text-cream-050">Về Tổng quan</Link>
    </div>
  );
}
