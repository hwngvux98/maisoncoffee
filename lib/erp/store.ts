"use client";

import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";
import { blankData, seedData } from "./seed";
import { todayISO } from "./format";
import type { ErpData } from "./types";

export const ERP_STORAGE_KEY = "maison-erp-v1";

interface ErpState {
  data: ErpData | null;
  hydrated: boolean;
  /** Apply a pure operation from ops.ts. Throws (ErpError) on business-rule violations. */
  apply: (op: (d: ErpData) => ErpData) => void;
  loadDemo: () => void;
  loadBlank: () => void;
  importData: (data: ErpData) => void;
  setHydrated: () => void;
}

export const useErp = create<ErpState>()(
  persist(
    (set, get) => ({
      data: null,
      hydrated: false,
      apply: (op) => {
        const current = get().data;
        if (!current) throw new Error("Dữ liệu chưa sẵn sàng.");
        set({ data: op(current) });
      },
      loadDemo: () => set({ data: seedData(todayISO()) }),
      loadBlank: () => set({ data: blankData(todayISO()) }),
      importData: (data) => {
        if (!data || data.version !== 1 || !Array.isArray(data.orders) || !Array.isArray(data.items))
          throw new Error("File sao lưu không hợp lệ.");
        set({ data });
      },
      setHydrated: () => set({ hydrated: true }),
    }),
    {
      name: ERP_STORAGE_KEY,
      storage: createJSONStorage(() => localStorage),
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

/**
 * Run an operation and report the outcome. Returns an error message
 * (Vietnamese, user-facing) or null on success.
 */
export function runOp(op: (d: ErpData) => ErpData): string | null {
  try {
    useErp.getState().apply(op);
    return null;
  } catch (e) {
    return e instanceof Error ? e.message : String(e);
  }
}
