"use client";

import { create } from "zustand";
import { persist, createJSONStorage, type StateStorage } from "zustand/middleware";
import { applyCommand, type Command } from "./commands";
import { seedData } from "./seed";
import { todayISO } from "./format";
import { erpVersion, loadErp, runCommand } from "@/app/admin/erp-actions";
import type { ErpData } from "./types";

export const ERP_STORAGE_KEY = "maison-erp-v1";

/**
 * "remote": shared PostgreSQL database (DATABASE_URL set on the server) —
 *           every change is a Server Action; other users' changes are pulled
 *           by polling the version number.
 * "local":  no database configured — data lives in this browser only.
 */
export type ErpMode = "local" | "remote";

export type ExecResult = { ok: true; createdId?: string } | { ok: false; error: string };

interface ErpState {
  mode: ErpMode;
  data: ErpData | null;
  version: number;
  hydrated: boolean;
  loadError: string | null;
  /** True while a command is being saved; further commands are rejected. */
  saving: boolean;
  lastSyncedAt: number | null;
}

export const useErp = create<ErpState>()(
  persist(
    (): ErpState => ({
      mode: "local",
      data: null,
      version: 0,
      hydrated: false,
      loadError: null,
      saving: false,
      lastSyncedAt: null,
    }),
    {
      name: ERP_STORAGE_KEY,
      // Only local mode writes to localStorage; in shared mode the browser
      // copy (if any) is left untouched so it can still be migrated.
      storage: createJSONStorage((): StateStorage => ({
        getItem: (k) => localStorage.getItem(k),
        setItem: (k, v) => {
          if (useErp.getState().mode === "local") localStorage.setItem(k, v);
        },
        removeItem: (k) => localStorage.removeItem(k),
      })),
      skipHydration: true,
      partialize: (s) => ({ data: s.data }),
    }
  )
);

/** Read the loaded dataset. Only call inside the hydrated admin shell. */
export function useData(): ErpData {
  const data = useErp((s) => s.data);
  if (!data) throw new Error("ERP data not loaded");
  return data;
}

/** Load data for the given mode. Called once by the admin shell. */
export async function initErp(mode: ErpMode): Promise<void> {
  useErp.setState({ mode, loadError: null });
  if (mode === "local") {
    await useErp.persist.rehydrate();
    if (!useErp.getState().data) useErp.setState({ data: seedData(todayISO()) });
    useErp.setState({ hydrated: true });
    return;
  }
  try {
    const { version, data } = await loadErp();
    useErp.setState({ data, version, hydrated: true, lastSyncedAt: Date.now() });
  } catch (e) {
    useErp.setState({ loadError: e instanceof Error ? e.message : "Không tải được dữ liệu từ máy chủ." });
  }
}

/** Pull other users' changes if the server has a newer version. */
export async function syncErp(): Promise<void> {
  const s = useErp.getState();
  if (s.mode !== "remote" || s.saving || !s.hydrated) return;
  try {
    const v = await erpVersion();
    if (v !== useErp.getState().version && !useErp.getState().saving) {
      const { version, data } = await loadErp();
      useErp.setState({ data, version });
    }
    useErp.setState({ lastSyncedAt: Date.now() });
  } catch {
    // transient network error: the next poll retries
  }
}

/** Run a command against the current storage. Never throws. */
export async function exec(cmd: Command): Promise<ExecResult> {
  const s = useErp.getState();
  if (!s.data) return { ok: false, error: "Dữ liệu chưa sẵn sàng." };
  if (s.saving) return { ok: false, error: "Đang lưu thao tác trước, vui lòng đợi." };

  if (s.mode === "local") {
    try {
      const r = applyCommand(s.data, cmd);
      useErp.setState({ data: r.data });
      return { ok: true, createdId: r.createdId };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  }

  useErp.setState({ saving: true });
  try {
    const r = await runCommand(cmd);
    if (!r.ok) {
      // Our copy may be stale (someone else changed the data) — refresh it.
      useErp.setState({ saving: false });
      void syncErp();
      return r;
    }
    useErp.setState({ data: r.data, version: r.version, saving: false, lastSyncedAt: Date.now() });
    return { ok: true, createdId: r.createdId };
  } catch {
    useErp.setState({ saving: false });
    return { ok: false, error: "Mất kết nối tới máy chủ. Thao tác chưa được lưu, vui lòng thử lại." };
  }
}

/** Data saved in this browser by local mode, if any (for migrating to the shared database). */
export function readLocalCopy(): ErpData | null {
  try {
    const raw = localStorage.getItem(ERP_STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as { state?: { data?: ErpData } }) : null;
    return parsed?.state?.data ?? null;
  } catch {
    return null;
  }
}
