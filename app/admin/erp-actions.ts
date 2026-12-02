"use server";

import { cookies } from "next/headers";
import { revalidateTag } from "next/cache";
import { CATALOG_TAG } from "@/lib/storefront/catalog";
import { SESSION_COOKIE, USER_COOKIE, isValidSession } from "@/lib/erp/auth";
import { COMMAND_TYPES, type Command } from "@/lib/erp/commands";
import {
  dbConfigured,
  executeCommand,
  readLog,
  readSnapshotData,
  readSnapshots,
  readState,
  readVersion,
  type ExecOutcome,
  type LogEntry,
  type SnapshotInfo,
} from "@/lib/erp/db";
import type { ErpData } from "@/lib/erp/types";

/**
 * Server Functions are reachable by direct POST, so every one of them
 * re-checks the session cookie before touching the database.
 */
async function requireSession(): Promise<string> {
  const store = await cookies();
  if (!(await isValidSession(store.get(SESSION_COOKIE)?.value))) throw new Error("Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.");
  if (!dbConfigured()) throw new Error("Máy chủ chưa cấu hình DATABASE_URL.");
  const raw = store.get(USER_COOKIE)?.value;
  let name = "";
  try {
    name = raw ? decodeURIComponent(raw) : "";
  } catch {
    name = "";
  }
  return name || "Quản trị";
}

export async function loadErp(): Promise<{ version: number; data: ErpData }> {
  await requireSession();
  const { version, data } = await readState();
  return { version, data };
}

export async function erpVersion(): Promise<number> {
  await requireSession();
  return (await readVersion()).version;
}

export async function runCommand(cmd: Command): Promise<ExecOutcome> {
  let actor: string;
  try {
    actor = await requireSession();
  } catch (e) {
    return { ok: false, error: (e as Error).message };
  }
  if (!cmd || typeof cmd !== "object" || !COMMAND_TYPES.has(cmd.type)) return { ok: false, error: "Thao tác không hợp lệ." };
  try {
    const result = await executeCommand(cmd, actor);
    // Prices, stock and store settings feed the website: refresh its cached catalog.
    if (result.ok) revalidateTag(CATALOG_TAG, "max");
    return result;
  } catch (e) {
    console.error("[erp] command failed", cmd.type, e);
    return { ok: false, error: "Lỗi máy chủ khi lưu dữ liệu. Vui lòng thử lại." };
  }
}

export async function activityLog(): Promise<LogEntry[]> {
  await requireSession();
  return readLog(200);
}

export async function snapshots(): Promise<SnapshotInfo[]> {
  await requireSession();
  return readSnapshots();
}

export async function restoreSnapshot(id: string): Promise<ExecOutcome> {
  const actor = await requireSession();
  const data = await readSnapshotData(String(id));
  if (!data) return { ok: false, error: "Không tìm thấy bản lưu." };
  const result = await executeCommand({ type: "import", data }, actor);
  if (result.ok) revalidateTag(CATALOG_TAG, "max");
  return result;
}
