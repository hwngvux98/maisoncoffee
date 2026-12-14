"use server";

import { revalidateTag, updateTag } from "next/cache";
import { CATALOG_TAG } from "@/lib/storefront/catalog";
import { COMMAND_TYPES, type Command } from "@/lib/erp/commands";
import {
  dbConfigured,
  executeCommand,
  logEvent,
  readChanges,
  readLog,
  readSnapshotData,
  readSnapshots,
  readState,
  type ExecOutcome,
  type LogEntry,
  type SnapshotInfo,
} from "@/lib/erp/db";
import type { Delta } from "@/lib/erp/delta";
import { canView, ROLES, type Role, type Section } from "@/lib/erp/permissions";
import { actorOf, getSessionUser, type SessionUser } from "@/lib/erp/session";
import { listUsers, saveUser, type SaveResult, type UserInfo, type UserInput } from "@/lib/erp/users";
import type { ErpData } from "@/lib/erp/types";
import { MediaError, saveMedia, type MediaInfo } from "@/lib/erp/media";

/**
 * Server Functions are reachable by direct POST, so every one of them checks
 * the session (and the role) before touching the database. Command
 * permissions are enforced inside executeCommand, against current data.
 */
async function requireUser(section?: Section): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) throw new Error("Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.");
  if (!dbConfigured()) throw new Error("Máy chủ chưa cấu hình DATABASE_URL.");
  if (section && !canView(user.role, section)) throw new Error("Bạn không có quyền truy cập mục này.");
  return user;
}

async function requireAdmin(): Promise<SessionUser> {
  const user = await requireUser();
  if (user.role !== "admin") throw new Error("Chỉ Quản trị được thực hiện thao tác này.");
  return user;
}

export async function loadErp(): Promise<{ version: number; data: ErpData }> {
  await requireUser();
  const { version, data } = await readState();
  return { version, data };
}

/** Changes since the version the browser holds; null when it is up to date. */
export async function erpChanges(since: number): Promise<{ version: number; delta: Delta } | null> {
  await requireUser();
  return readChanges(Number(since) || 0);
}

export async function runCommand(cmd: Command): Promise<ExecOutcome> {
  let user: SessionUser;
  try {
    user = await requireUser();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (!cmd || typeof cmd !== "object" || !COMMAND_TYPES.has(cmd.type)) return { ok: false, error: "Thao tác không hợp lệ." };
  try {
    const result = await executeCommand(cmd, actorOf(user));
    // Prices, stock, store settings and website products feed the website: refresh its cached
    // catalog. Product edits expire it at once, so the editor sees the page as saved.
    if (result.ok) {
      if (WEB_COMMANDS.has(cmd.type)) updateTag(CATALOG_TAG);
      else revalidateTag(CATALOG_TAG, "max");
    }
    return result;
  } catch (e) {
    console.error("[erp] command failed", cmd.type, e);
    return { ok: false, error: "Lỗi máy chủ khi lưu dữ liệu. Vui lòng thử lại." };
  }
}

const WEB_COMMANDS = new Set<Command["type"]>(["upsertWebProduct", "deleteWebProduct", "reorderWebProducts", "setSiteImages"]);

/** Upload one product image (Admin → Website). Returns its URL, to be saved with the product. */
export async function uploadWebImage(form: FormData): Promise<{ ok: true; media: MediaInfo } | { ok: false; error: string }> {
  let user: SessionUser;
  try {
    user = await requireUser("website");
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const file = form.get("file");
  if (!(file instanceof Blob) || !file.size) return { ok: false, error: "Chưa chọn ảnh." };
  try {
    const media = await saveMedia(file, file instanceof File ? file.name : "", actorOf(user).name);
    return { ok: true, media };
  } catch (e) {
    if (e instanceof MediaError) return { ok: false, error: e.message };
    console.error("[erp] image upload failed", e);
    return { ok: false, error: "Lỗi máy chủ khi lưu ảnh. Vui lòng thử lại." };
  }
}

export async function activityLog(): Promise<LogEntry[]> {
  await requireUser("settings");
  return readLog(200);
}

export async function snapshots(): Promise<SnapshotInfo[]> {
  await requireAdmin();
  return readSnapshots();
}

export async function restoreSnapshot(id: string): Promise<ExecOutcome> {
  const user = await requireAdmin();
  const data = await readSnapshotData(String(id));
  if (!data) return { ok: false, error: "Không tìm thấy bản lưu." };
  const result = await executeCommand({ type: "import", data }, actorOf(user));
  if (result.ok) revalidateTag(CATALOG_TAG, "max");
  return result;
}

/* ------------------------------------------------------------------ users */

export async function usersList(): Promise<UserInfo[]> {
  await requireAdmin();
  return listUsers();
}

export async function userSave(input: UserInput): Promise<SaveResult> {
  let admin: SessionUser;
  try {
    admin = await requireAdmin();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  const result = await saveUser(
    {
      id: input.id ? String(input.id) : undefined,
      email: String(input.email ?? ""),
      name: String(input.name ?? ""),
      role: input.role as Role,
      active: Boolean(input.active),
      password: input.password ? String(input.password) : undefined,
    },
    admin.legacy ? null : admin.id
  );
  if (result.ok) {
    const u = result.user;
    const what = input.id ? "Sửa" : "Tạo";
    const extra = [input.password && input.id ? "đặt lại mật khẩu" : "", u.active ? "" : "khóa tài khoản"].filter(Boolean).join(", ");
    await logEvent(actorOf(admin), "user", `${what} tài khoản ${u.email} · ${ROLES[u.role].label}${extra ? ` (${extra})` : ""}`);
  }
  return result;
}
