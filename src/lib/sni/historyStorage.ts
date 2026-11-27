import type { AllModuleInputs } from "./defaults";
import type { BuildingTypologyId } from "./types";

export interface CalculationHistoryKpis {
  lightingKw: number;
  electricalKva: number;
  trafoKva: number;
  gensetKva: number;
  gwtM3: number;
  roofTankM3: number;
  hvacTr: number;
  stpM3: number;
  hydrantPumpLpm: number;
}

export interface CalculationHistoryEntry {
  id: string;
  savedAtIso: string;
  projectName: string;
  projectCode: string;
  projectLocation: string;
  typology: BuildingTypologyId;
  buildingTypeLabel: string;
  massCount: number;
  totalAreaM2: number;
  populationCount: number;
  importedRoomCount: number;
  importedFileLabel?: string;
  cadFileName?: string;
  kpis: CalculationHistoryKpis;
  inputs: AllModuleInputs;
}

export interface ActiveSessionSnapshot {
  updatedAtIso: string;
  activeTab: string;
  draftInputs: AllModuleInputs;
  committedInputs: AllModuleInputs;
}

const DB_NAME = "mep_calc_sni_db";
const DB_VERSION = 1;
const STORE_HISTORY = "calculation_history";
const STORE_SESSION = "active_session";
const ACTIVE_SESSION_KEY = "latest";
const LS_HISTORY_KEY = "mep_calc_sni_history_v1";
const LS_SESSION_KEY = "mep_calc_sni_session_v1";
const MAX_HISTORY_ITEMS = 50;

function openHistoryDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof window === "undefined" || typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_HISTORY)) {
        db.createObjectStore(STORE_HISTORY, { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains(STORE_SESSION)) {
        db.createObjectStore(STORE_SESSION);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("Failed to open IndexedDB"));
  });
}

function txPromise<T>(req: IDBRequest<T>): Promise<T> {
  return new Promise((resolve, reject) => {
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error("IDB request error"));
  });
}

function stripHeavyThumbnailsForLocalStorage(inputs: AllModuleInputs): AllModuleInputs {
  if (!inputs.global.cadBimAnalysis?.previewImageDataUrl) return inputs;
  return {
    ...inputs,
    global: {
      ...inputs.global,
      cadBimAnalysis: {
        ...inputs.global.cadBimAnalysis,
        previewImageDataUrl: undefined,
      },
    },
  };
}

export async function loadHistoryEntries(): Promise<CalculationHistoryEntry[]> {
  if (typeof window === "undefined") return [];
  try {
    const db = await openHistoryDb();
    const tx = db.transaction(STORE_HISTORY, "readonly");
    const store = tx.objectStore(STORE_HISTORY);
    const items = (await txPromise(store.getAll())) as CalculationHistoryEntry[];
    db.close();
    return (items ?? []).sort((a, b) => b.savedAtIso.localeCompare(a.savedAtIso));
  } catch {
    try {
      const raw = localStorage.getItem(LS_HISTORY_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw) as CalculationHistoryEntry[];
      return Array.isArray(parsed)
        ? parsed.sort((a, b) => b.savedAtIso.localeCompare(a.savedAtIso))
        : [];
    } catch {
      return [];
    }
  }
}

export async function saveHistoryEntry(
  entry: CalculationHistoryEntry
): Promise<CalculationHistoryEntry[]> {
  if (typeof window === "undefined") return [];
  const existing = await loadHistoryEntries();

  // Replace top entry if inputs are identical to avoid duplicate clutter on repeated clicks
  const serializedNew = JSON.stringify(entry.inputs);
  const deduped = existing.filter((item, idx) => {
    if (item.id === entry.id) return false;
    if (idx === 0 && JSON.stringify(item.inputs) === serializedNew) return false;
    return true;
  });

  const nextList = [entry, ...deduped].slice(0, MAX_HISTORY_ITEMS);

  try {
    const db = await openHistoryDb();
    const tx = db.transaction(STORE_HISTORY, "readwrite");
    const store = tx.objectStore(STORE_HISTORY);
    await txPromise(store.clear());
    for (const item of nextList) {
      store.put(item);
    }
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("IDB write error"));
    });
    db.close();
  } catch {
    try {
      const slimList = nextList.slice(0, 15).map((item) => ({
        ...item,
        inputs: stripHeavyThumbnailsForLocalStorage(item.inputs),
      }));
      localStorage.setItem(LS_HISTORY_KEY, JSON.stringify(slimList));
    } catch {
      // ignore storage quota errors gracefully
    }
  }

  return nextList;
}

export async function deleteHistoryEntry(id: string): Promise<CalculationHistoryEntry[]> {
  if (typeof window === "undefined") return [];
  const existing = await loadHistoryEntries();
  const nextList = existing.filter((item) => item.id !== id);

  try {
    const db = await openHistoryDb();
    const tx = db.transaction(STORE_HISTORY, "readwrite");
    tx.objectStore(STORE_HISTORY).delete(id);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("IDB delete error"));
    });
    db.close();
  } catch {
    try {
      localStorage.setItem(LS_HISTORY_KEY, JSON.stringify(nextList));
    } catch {
      // ignore
    }
  }

  return nextList;
}

export async function clearAllHistoryEntries(): Promise<CalculationHistoryEntry[]> {
  if (typeof window === "undefined") return [];
  try {
    const db = await openHistoryDb();
    const tx = db.transaction(STORE_HISTORY, "readwrite");
    tx.objectStore(STORE_HISTORY).clear();
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("IDB clear error"));
    });
    db.close();
  } catch {
    try {
      localStorage.removeItem(LS_HISTORY_KEY);
    } catch {
      // ignore
    }
  }
  return [];
}

export async function saveActiveSession(snapshot: ActiveSessionSnapshot): Promise<void> {
  if (typeof window === "undefined") return;
  try {
    const db = await openHistoryDb();
    const tx = db.transaction(STORE_SESSION, "readwrite");
    tx.objectStore(STORE_SESSION).put(snapshot, ACTIVE_SESSION_KEY);
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error ?? new Error("IDB session save error"));
    });
    db.close();
  } catch {
    try {
      const slim: ActiveSessionSnapshot = {
        ...snapshot,
        draftInputs: stripHeavyThumbnailsForLocalStorage(snapshot.draftInputs),
        committedInputs: stripHeavyThumbnailsForLocalStorage(snapshot.committedInputs),
      };
      localStorage.setItem(LS_SESSION_KEY, JSON.stringify(slim));
    } catch {
      // ignore storage limits
    }
  }
}

export async function loadActiveSession(): Promise<ActiveSessionSnapshot | null> {
  if (typeof window === "undefined") return null;
  try {
    const db = await openHistoryDb();
    const tx = db.transaction(STORE_SESSION, "readonly");
    const item = (await txPromise(
      tx.objectStore(STORE_SESSION).get(ACTIVE_SESSION_KEY)
    )) as ActiveSessionSnapshot | undefined;
    db.close();
    if (item && item.draftInputs && item.committedInputs) {
      return item;
    }
  } catch {
    // fallback below
  }
  try {
    const raw = localStorage.getItem(LS_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ActiveSessionSnapshot;
    if (parsed && parsed.draftInputs && parsed.committedInputs) {
      return parsed;
    }
  } catch {
    // ignore
  }
  return null;
}
