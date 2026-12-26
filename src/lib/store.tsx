"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  CatalogItem,
  ContentReport,
  CreatorProfile,
  ModerationAction,
  ReportStatus,
  ZineProject,
} from "@/types/zine";
import { SEED_CATALOG, SEED_CREATORS } from "@/lib/seed-data";
import { readDevice, writeDevice } from "@/lib/device-storage";
import { handleProblem, slugify } from "@/lib/format";
import { friendlyError, signInProblem } from "@/lib/moderation";
import { getSupabaseClient } from "@/lib/supabase";
import * as cloud from "@/lib/cloud";

export interface AuthUser extends CreatorProfile {
  id: string;
  mode: "local" | "supabase";
}

export type Result = { ok: true } | { ok: false; message: string };

interface ReportPayload {
  itemId: string;
  reason: string;
  notes?: string;
}

export interface ModerationData {
  reports: ContentReport[];
  items: CatalogItem[];
  actions: ModerationAction[];
}

interface ZineStore {
  /** Benar setelah data di perangkat selesai dibaca. */
  ready: boolean;
  online: boolean;
  /** Karya yang tampil untuk umum. */
  catalog: CatalogItem[];
  /** Termasuk karya yang disembunyikan moderator (hanya terlihat oleh pemilik dan moderator). */
  allItems: CatalogItem[];
  isModerator: boolean;
  creators: CreatorProfile[];
  drafts: ZineProject[];
  user: AuthUser | null;
  authOpen: boolean;
  setAuthOpen: (open: boolean) => void;
  /** Kenapa tautan masuknya gagal, bila baru saja gagal. */
  authNotice: string;
  /** Mengambil karya atau kreator yang tidak ikut dimuat di rak. Selesai juga bila tidak ada. */
  lookUpItem: (slug: string) => Promise<void>;
  lookUpCreator: (handle: string) => Promise<void>;
  signInLocal: (profile: { displayName: string; city: string }) => void;
  signInWithEmail: (email: string) => Promise<Result>;
  signInWithGoogle: () => Promise<Result>;
  signOut: () => Promise<void>;
  updateProfile: (patch: Partial<CreatorProfile>) => Promise<Result>;
  saveDraft: (project: ZineProject) => Promise<Result>;
  saveDraftToAccount: (project: ZineProject) => Promise<Result>;
  deleteDraft: (id: string) => Promise<void>;
  publish: (item: CatalogItem) => Promise<Result & { slug?: string }>;
  unpublish: (item: CatalogItem) => Promise<Result>;
  /** `left`: sisa barang; 0 berarti habis, kosong berarti tersedia tanpa hitungan. */
  setStock: (item: CatalogItem, left?: number) => Promise<Result>;
  /** Menghapus akun di server, atau profil dan karya di browser ini. Draf di perangkat tetap ada. */
  deleteAccount: () => Promise<Result>;
  report: (payload: ReportPayload) => Promise<Result>;
  loadModeration: () => Promise<(Result & { data?: ModerationData })>;
  hideItem: (itemId: string, reason: string) => Promise<Result>;
  showItem: (itemId: string) => Promise<Result>;
  markReport: (reportId: string, status: ReportStatus, note?: string) => Promise<Result>;
}

const StoreContext = createContext<ZineStore | null>(null);

const KEYS = {
  items: "karya-saya",
  drafts: "draf",
  user: "profil",
  reports: "laporan",
};

const reason = friendlyError;

/** Data baru menggantikan yang lama; sisanya tetap. */
function mergeBy<T>(key: (value: T) => string, prev: T[], next: T[]): T[] {
  const fresh = new Set(next.map(key));
  return [...next, ...prev.filter((value) => !fresh.has(key(value)))];
}
const mergeItems = (prev: CatalogItem[], next: CatalogItem[]) => mergeBy((i) => i.id, prev, next);
const mergeCreators = (prev: CreatorProfile[], next: CreatorProfile[]) => mergeBy((c) => c.handle, prev, next);

/** Kembali ke halaman ini sesudah masuk, tanpa sisa galat atau token di alamatnya. */
const returnUrl = () => window.location.origin + window.location.pathname;

const fail = (message: string): Result => ({ ok: false, message });

export function ZineStoreProvider({ children }: { children: React.ReactNode }) {
  const client = getSupabaseClient();
  const [ready, setReady] = useState(false);
  const [localItems, setLocalItems] = useState<CatalogItem[]>([]);
  const [remoteItems, setRemoteItems] = useState<CatalogItem[]>([]);
  const [remoteCreators, setRemoteCreators] = useState<CreatorProfile[]>([]);
  const [drafts, setDrafts] = useState<ZineProject[]>([]);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authOpen, setAuthOpenState] = useState(false);
  const [authNotice, setAuthNotice] = useState("");
  const [isModerator, setIsModerator] = useState(false);
  const draftsRef = useRef<ZineProject[]>([]);

  const setAuthOpen = useCallback((open: boolean) => {
    setAuthOpenState(open);
    if (!open) setAuthNotice("");
  }, []);

  const commitDrafts = useCallback(async (next: ZineProject[]) => {
    draftsRef.current = next;
    setDrafts(next);
    await writeDevice(KEYS.drafts, next);
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      try {
        const [items, savedDrafts, savedUser] = await Promise.all([
          readDevice<CatalogItem[]>(KEYS.items),
          readDevice<ZineProject[]>(KEYS.drafts),
          readDevice<AuthUser>(KEYS.user),
        ]);
        if (!alive) return;
        setLocalItems(items ?? []);
        draftsRef.current = savedDrafts ?? [];
        setDrafts(savedDrafts ?? []);
        if (!client && savedUser) setUser(savedUser);
      } catch {
        // Mode privat tanpa IndexedDB: situs tetap jalan, hanya tidak menyimpan.
      }
      if (alive) setReady(true);
    })();
    return () => {
      alive = false;
    };
  }, [client]);

  useEffect(() => {
    if (!client) return;
    let alive = true;
    cloud
      .fetchShelves(client)
      .then(({ items, creators }) => {
        if (!alive) return;
        setRemoteItems((prev) => mergeItems(prev, items));
        setRemoteCreators((prev) => mergeCreators(prev, creators));
      })
      .catch((error) => console.error("Rak tidak bisa dimuat:", error));

    // Tautan masuk yang gagal kembali ke situs dengan alasannya di alamat.
    const { hash, search, pathname } = window.location;
    const why = [hash.slice(1), search.slice(1)].map((s) => new URLSearchParams(s)).find((p) => p.has("error"));
    if (why) {
      setAuthNotice(signInProblem(why.get("error_code") ?? why.get("error")));
      setAuthOpenState(true);
      // Ditunda: saat halaman baru dibuka, router masih menulis ulang alamatnya.
      setTimeout(() => window.history.replaceState(null, "", pathname), 500);
    }

    const { data } = client.auth.onAuthStateChange((_event, session) => {
      const account = session?.user;
      if (!account) {
        setUser(null);
        setIsModerator(false);
        return;
      }
      // Panggilan Supabase di dalam callback ini harus ditunda agar tidak macet.
      setTimeout(async () => {
        try {
          const profile = await cloud.loadOrCreateProfile(client, account);
          if (!alive) return;
          setUser({ ...profile, id: account.id, mode: "supabase" });
          cloud
            .isModerator(client)
            .then((yes) => alive && setIsModerator(yes))
            .catch(() => alive && setIsModerator(false));
          const remote = await cloud.fetchProjects(client);
          if (!alive) return;
          const merged = new Map(draftsRef.current.map((d) => [d.id, d]));
          for (const project of remote) {
            const mine = merged.get(project.id);
            if (!mine || mine.updatedAt < project.updatedAt) {
              merged.set(project.id, project);
            }
          }
          await commitDrafts([...merged.values()]);
        } catch (error) {
          console.error("Profil tidak bisa dimuat:", error);
        }
      }, 0);
    });
    return () => {
      alive = false;
      data.subscription.unsubscribe();
    };
  }, [client, commitDrafts]);

  const allItems = useMemo(() => {
    // Isi contoh mundur begitu ada karya sungguhan di server.
    const samples = remoteItems.some((i) => !i.hiddenAt) ? [] : SEED_CATALOG;
    return [...localItems, ...remoteItems, ...samples];
  }, [localItems, remoteItems]);
  const catalog = useMemo(() => allItems.filter((i) => !i.hiddenAt), [allItems]);

  const creators = useMemo(() => {
    const samples = remoteItems.some((i) => !i.hiddenAt) ? [] : SEED_CREATORS;
    const others = remoteCreators.filter((c) => c.handle !== user?.handle);
    return [...(user ? [user] : []), ...others, ...samples];
  }, [remoteCreators, remoteItems, user]);

  const lookUpItem = useCallback<ZineStore["lookUpItem"]>(
    async (slug) => {
      const item = client && (await cloud.fetchItem(client, slug).catch(() => null));
      if (item) setRemoteItems((prev) => mergeItems(prev, [item]));
    },
    [client]
  );

  const lookUpCreator = useCallback<ZineStore["lookUpCreator"]>(
    async (handle) => {
      const found = client && (await cloud.fetchCreator(client, handle).catch(() => null));
      if (!found) return;
      if (found.creator) setRemoteCreators((prev) => mergeCreators(prev, [found.creator!]));
      setRemoteItems((prev) => mergeItems(prev, found.items));
    },
    [client]
  );

  const signInLocal: ZineStore["signInLocal"] = ({ displayName, city }) => {
    const handle = slugify(displayName);
    const taken = SEED_CREATORS.some((c) => c.handle === handle);
    const next: AuthUser = {
      id: `perangkat-${handle}`,
      mode: "local",
      handle: taken ? `${handle}-2` : handle,
      displayName,
      city,
      bio: "",
      avatarAccent: "#1d4fb8",
      joinedAt: new Date().toISOString(),
      specialty: "",
    };
    setUser(next);
    void writeDevice(KEYS.user, next).catch(() => undefined);
    setAuthOpen(false);
  };

  const signInWithEmail: ZineStore["signInWithEmail"] = async (email) => {
    if (!client) return fail("Server akun belum dihubungkan.");
    const { error } = await client.auth.signInWithOtp({
      email,
      options: { emailRedirectTo: returnUrl() },
    });
    return error ? fail(signInProblem(error.code)) : { ok: true };
  };

  const signInWithGoogle: ZineStore["signInWithGoogle"] = async () => {
    if (!client) return fail("Server akun belum dihubungkan.");
    const { error } = await client.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: returnUrl() },
    });
    return error ? fail(signInProblem(error.code)) : { ok: true };
  };

  const signOut = async () => {
    if (client) await client.auth.signOut();
    setUser(null);
    setIsModerator(false);
    await writeDevice(KEYS.user, undefined).catch(() => undefined);
  };

  const updateProfile: ZineStore["updateProfile"] = async (patch) => {
    if (!user) return fail("Kamu belum masuk.");
    const next = { ...user, ...patch };
    if (next.handle !== user.handle) {
      const taken = creators.filter((c) => c.handle !== user.handle).map((c) => c.handle);
      const problem = handleProblem(next.handle, taken);
      if (problem) return fail(problem);
    }
    // Karya yang sudah terpasang ikut berganti nama pembuat.
    const rename = (item: CatalogItem): CatalogItem =>
      item.creatorHandle === user.handle
        ? { ...item, creatorHandle: next.handle, creatorName: next.displayName, city: next.city }
        : item;
    try {
      if (client && user.mode === "supabase") {
        await cloud.updateProfile(client, user.id, next);
        setRemoteItems((prev) => prev.map(rename));
        setRemoteCreators((prev) => prev.map((c) => (c.handle === user.handle ? { ...c, ...patch } : c)));
      } else {
        const items = localItems.map(rename);
        await writeDevice(KEYS.user, next);
        await writeDevice(KEYS.items, items);
        setLocalItems(items);
      }
    } catch (error) {
      return fail(`Profil belum tersimpan. ${reason(error)}`);
    }
    setUser(next);
    return { ok: true };
  };

  const saveDraft = useCallback<ZineStore["saveDraft"]>(
    async (project) => {
      const others = draftsRef.current.filter((d) => d.id !== project.id);
      try {
        await commitDrafts([project, ...others]);
        return { ok: true };
      } catch {
        return fail(
          "Penyimpanan browser penuh atau dikunci. Unduh PDF-nya dulu supaya tidak hilang."
        );
      }
    },
    [commitDrafts]
  );

  const saveDraftToAccount: ZineStore["saveDraftToAccount"] = async (project) => {
    if (!client || user?.mode !== "supabase") return fail("Masuk dulu untuk menyimpan ke akun.");
    try {
      await cloud.saveProject(client, user.id, project);
      return { ok: true };
    } catch (error) {
      return fail(`Belum tersimpan ke akun. ${reason(error)}`);
    }
  };

  const deleteDraft = async (id: string) => {
    await commitDrafts(draftsRef.current.filter((d) => d.id !== id)).catch(
      () => undefined
    );
    if (client && user?.mode === "supabase") {
      await cloud.removeProject(client, id).catch((error) =>
        console.error("Draf di akun tidak terhapus:", error)
      );
    }
  };

  const publish: ZineStore["publish"] = async (input) => {
    if (!user) return fail("Masuk dulu supaya karyamu punya nama pembuat.");
    const paid = input.kind !== "archive-zine";
    const taken = allItems.some((i) => i.slug === input.slug);
    const item: CatalogItem = {
      ...input,
      slug: taken ? `${input.slug}-${crypto.randomUUID().slice(0, 4)}` : input.slug,
      // Karya berbayar: halaman di luar pratinjau tidak pernah disimpan.
      pages: paid ? input.pages.slice(0, input.previewPageLimit) : input.pages,
      creatorHandle: user.handle,
      creatorName: user.displayName,
      city: user.city,
    };
    try {
      if (client && user.mode === "supabase") {
        const saved = await cloud.publishItem(client, user.id, item);
        setRemoteItems((prev) => [saved, ...prev]);
        return { ok: true, slug: saved.slug };
      }
      const next = [item, ...localItems];
      await writeDevice(KEYS.items, next);
      setLocalItems(next);
      return { ok: true, slug: item.slug };
    } catch (error) {
      return fail(`Karyamu belum terpasang. ${reason(error)}`);
    }
  };

  const unpublish: ZineStore["unpublish"] = async (item) => {
    try {
      if (remoteItems.some((i) => i.id === item.id)) {
        if (!client) return fail("Server belum dihubungkan.");
        const clean = await cloud.removeItem(client, item);
        setRemoteItems((prev) => prev.filter((i) => i.id !== item.id));
        if (!clean) {
          return fail("Karyamu sudah turun, tapi gambarnya masih tertinggal di server. Hapus lewat dasbor Supabase.");
        }
      } else {
        const next = localItems.filter((i) => i.id !== item.id);
        await writeDevice(KEYS.items, next);
        setLocalItems(next);
      }
      return { ok: true };
    } catch (error) {
      return fail(`Karya belum diturunkan. ${reason(error)}`);
    }
  };

  const setStock: ZineStore["setStock"] = async (item, left) => {
    const change = { stockStatus: left === 0 ? ("habis" as const) : ("tersedia" as const), stockCount: left || undefined };
    try {
      if (remoteItems.some((i) => i.id === item.id)) {
        if (!client) return fail("Server belum dihubungkan.");
        const saved = await cloud.updateStock(client, item.id, change.stockStatus, change.stockCount);
        setRemoteItems((prev) => prev.map((i) => (i.id === item.id ? saved : i)));
      } else {
        const next = localItems.map((i) => (i.id === item.id ? { ...i, ...change } : i));
        await writeDevice(KEYS.items, next);
        setLocalItems(next);
      }
      return { ok: true };
    } catch (error) {
      return fail(`Stoknya belum berubah. ${reason(error)}`);
    }
  };

  const deleteAccount: ZineStore["deleteAccount"] = async () => {
    if (!user) return fail("Kamu belum masuk.");
    try {
      if (client && user.mode === "supabase") {
        await cloud.deleteAccount(client, user.id);
        setRemoteItems((prev) => prev.filter((i) => i.creatorHandle !== user.handle));
        setRemoteCreators((prev) => prev.filter((c) => c.handle !== user.handle));
        // Akunnya sudah tidak ada, jadi cukup sesi di browser ini yang dibuang.
        await client.auth.signOut({ scope: "local" });
      } else {
        const items = localItems.filter((i) => i.creatorHandle !== user.handle);
        await writeDevice(KEYS.items, items);
        await writeDevice(KEYS.user, undefined);
        setLocalItems(items);
      }
    } catch (error) {
      return fail(`Akunmu belum terhapus. ${reason(error)}`);
    }
    setUser(null);
    setIsModerator(false);
    return { ok: true };
  };

  const report: ZineStore["report"] = async (payload) => {
    try {
      if (client) {
        await cloud.sendReport(client, payload);
      } else {
        const before = (await readDevice<unknown[]>(KEYS.reports)) ?? [];
        await writeDevice(KEYS.reports, [
          ...before,
          { ...payload, createdAt: new Date().toISOString() },
        ]);
      }
      return { ok: true };
    } catch (error) {
      return fail(`Laporan belum terkirim. ${reason(error)}`);
    }
  };

  const moderator = () => (client && isModerator ? client : null);

  const loadModeration: ZineStore["loadModeration"] = async () => {
    const db = moderator();
    if (!db) return fail("Halaman ini khusus moderator.");
    try {
      return { ok: true, data: await cloud.fetchModeration(db) };
    } catch (error) {
      return fail(`Laporan tidak bisa dimuat. ${reason(error)}`);
    }
  };

  const setHidden = (itemId: string, hiddenAt?: string, hiddenReason?: string) =>
    setRemoteItems((prev) => prev.map((i) => (i.id === itemId ? { ...i, hiddenAt, hiddenReason } : i)));

  const hideItem: ZineStore["hideItem"] = async (itemId, why) => {
    const db = moderator();
    if (!db) return fail("Halaman ini khusus moderator.");
    try {
      await cloud.hideItem(db, itemId, why);
      setHidden(itemId, new Date().toISOString(), why.trim());
      return { ok: true };
    } catch (error) {
      return fail(`Karya belum disembunyikan. ${reason(error)}`);
    }
  };

  const showItem: ZineStore["showItem"] = async (itemId) => {
    const db = moderator();
    if (!db) return fail("Halaman ini khusus moderator.");
    try {
      await cloud.showItem(db, itemId);
      setHidden(itemId);
      return { ok: true };
    } catch (error) {
      return fail(`Karya belum ditampilkan lagi. ${reason(error)}`);
    }
  };

  const markReport: ZineStore["markReport"] = async (reportId, status, note) => {
    const db = moderator();
    if (!db) return fail("Halaman ini khusus moderator.");
    try {
      await cloud.markReport(db, reportId, status, note);
      return { ok: true };
    } catch (error) {
      return fail(`Laporan belum ditandai. ${reason(error)}`);
    }
  };

  return (
    <StoreContext.Provider
      value={{
        ready,
        online: Boolean(client),
        catalog,
        allItems,
        isModerator,
        creators,
        drafts,
        user,
        authOpen,
        setAuthOpen,
        authNotice,
        lookUpItem,
        lookUpCreator,
        signInLocal,
        signInWithEmail,
        signInWithGoogle,
        signOut,
        updateProfile,
        saveDraft,
        saveDraftToAccount,
        deleteDraft,
        publish,
        unpublish,
        setStock,
        deleteAccount,
        report,
        loadModeration,
        hideItem,
        showItem,
        markReport,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useZineStore(): ZineStore {
  const ctx = useContext(StoreContext);
  if (!ctx) {
    throw new Error("useZineStore harus dipakai di dalam ZineStoreProvider");
  }
  return ctx;
}
