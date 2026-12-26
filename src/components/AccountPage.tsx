"use client";

import { ExternalLink, LogOut, ShieldCheck } from "lucide-react";
import Link from "next/link";
import { useId, useState } from "react";
import { HANDLE_MAX, cleanHandle, handleProblem, normalizeWhatsapp, safeUrl } from "@/lib/format";
import { useZineStore, type AuthUser } from "@/lib/store";

/** Pengaturan profil: yang tampil di halaman kreator, di rak, dan untuk pembeli. */
export function AccountPage() {
  const { user, ready, setAuthOpen, online } = useZineStore();

  if (!user) {
    return (
      <div className="lebar grid min-h-[60dvh] content-center py-20">
        {ready ? (
          <>
            <h1 className="judul text-5xl sm:text-6xl">Masuk dulu untuk mengatur profil.</h1>
            <p className="mt-4 max-w-[38rem] text-lg text-tinta-2">
              {online
                ? "Profil menyimpan nama pembuat, kota, dan kontak yang dipakai pembeli untuk menghubungimu."
                : "Situs ini belum terhubung ke server akun, jadi profilmu disimpan di browser ini saja."}
            </p>
            <button type="button" onClick={() => setAuthOpen(true)} className="tombol tombol-utama mt-6 w-max">
              {online ? "Masuk" : "Buat profil"}
            </button>
          </>
        ) : (
          <p role="status">Membuka profil…</p>
        )}
      </div>
    );
  }
  return <Settings key={user.id} user={user} />;
}

function Settings({ user }: { user: AuthUser }) {
  const { updateProfile, creators, signOut, isModerator } = useZineStore();
  const id = useId();
  const field = (name: string) => `${id}-${name}`;
  const [handle, setHandle] = useState(user.handle);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState(false);
  const [problems, setProblems] = useState<Record<string, string>>({});

  const taken = creators.filter((c) => c.handle !== user.handle).map((c) => c.handle);
  const handleIssue = problems.handle ?? (handle === user.handle ? null : handleProblem(handle, taken));

  const submit = async (form: HTMLFormElement) => {
    const data = new FormData(form);
    const get = (name: string) => String(data.get(name) ?? "").trim();
    const found: Record<string, string> = {};
    const nextHandle = cleanHandle(get("handle"));
    const handleError = nextHandle === user.handle ? null : handleProblem(nextHandle, taken);
    if (handleError) found.handle = handleError;
    if (!get("displayName")) found.displayName = "Tulis nama yang mau ditampilkan.";
    const link = get("storeUrl");
    if (link && !safeUrl(link)) found.storeUrl = "Tautannya tidak valid. Contoh: https://trakteer.id/namamu";
    const phone = get("whatsapp") ? normalizeWhatsapp(get("whatsapp")) : "";
    if (phone && !/^62\d{8,13}$/.test(phone)) found.whatsapp = "Nomornya belum lengkap. Contoh: 0812 3456 7890";
    setProblems(found);
    if (Object.keys(found).length > 0) {
      setError("Ada yang perlu dibetulkan.");
      form.querySelector<HTMLElement>(`#${CSS.escape(field(Object.keys(found)[0]))}`)?.focus();
      return;
    }
    setBusy(true);
    setError("");
    const result = await updateProfile({
      handle: nextHandle,
      displayName: get("displayName"),
      city: get("city"),
      specialty: get("specialty"),
      bio: get("bio"),
      instagram: get("instagram").replace(/^@/, "") || undefined,
      whatsapp: phone || undefined,
      storeUrl: safeUrl(link) ?? undefined,
    });
    setBusy(false);
    if (result.ok) {
      setHandle(nextHandle);
      setSaved(true);
    } else {
      setError(result.message);
      if (/handle/i.test(result.message)) setProblems({ handle: result.message });
    }
  };

  const problem = (name: string) =>
    problems[name] && (
      <p id={field(`${name}-salah`)} className="mt-1.5 text-sm font-medium text-merah">
        {problems[name]}
      </p>
    );
  const invalid = (name: string) =>
    problems[name] ? { "aria-invalid": true as const, "aria-describedby": field(`${name}-salah`) } : {};

  return (
    <div className="lebar grid gap-x-16 gap-y-10 py-12 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:py-16">
      <div>
        <h1 className="judul text-5xl sm:text-7xl">Profilmu</h1>
        <p className="mt-4 max-w-[38rem] text-lg text-tinta-2">
          Yang kamu isi di sini tampil di{" "}
          <Link href={`/kreator/${user.handle}`} className="font-semibold text-tinta underline">
            halaman kreatormu
          </Link>{" "}
          dan di setiap karya yang kamu pasang.
        </p>

        <form
          noValidate
          className="mt-10 max-w-[40rem] space-y-10"
          onChange={() => setSaved(false)}
          onSubmit={(e) => {
            e.preventDefault();
            void submit(e.currentTarget);
          }}
        >
          <fieldset className="space-y-5">
            <legend className="judul mb-4 text-3xl">Nama di rak</legend>
            <div>
              <label htmlFor={field("displayName")} className="label">
                Nama atau nama kolektif
              </label>
              <input
                id={field("displayName")}
                name="displayName"
                required
                maxLength={80}
                defaultValue={user.displayName}
                autoComplete="nickname"
                className="isian"
                {...invalid("displayName")}
              />
              {problem("displayName")}
            </div>
            <div>
              <label htmlFor={field("handle")} className="label">
                Handle
              </label>
              <div className="flex items-stretch">
                <span className="grid place-items-center rounded-l-[3px] border-[1.5px] border-r-0 border-garis-tegas bg-kertas-redup px-3 font-mono text-[0.8125rem] text-tinta-2">
                  /kreator/
                </span>
                <input
                  id={field("handle")}
                  name="handle"
                  required
                  maxLength={HANDLE_MAX}
                  value={handle}
                  onChange={(e) => {
                    setHandle(cleanHandle(e.target.value));
                    setProblems(({ handle: _, ...rest }) => rest);
                  }}
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  className="isian rounded-l-none font-mono text-[0.9375rem]"
                  aria-invalid={handleIssue ? true : undefined}
                  aria-describedby={field("handle-catatan")}
                />
              </div>
              <p
                id={field("handle-catatan")}
                className={`mt-1.5 text-sm ${handleIssue ? "font-medium text-merah" : "text-tinta-2"}`}
              >
                {handleIssue ??
                  (handle === user.handle
                    ? "Huruf kecil, angka, dan tanda hubung."
                    : "Alamat lama tidak dialihkan. Perbarui tautan yang sudah kamu bagikan.")}
              </p>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor={field("city")} className="label">
                  Kota
                </label>
                <input id={field("city")} name="city" maxLength={60} defaultValue={user.city} autoComplete="address-level2" className="isian" />
              </div>
              <div>
                <label htmlFor={field("specialty")} className="label">
                  Biasanya bikin apa
                </label>
                <input id={field("specialty")} name="specialty" maxLength={80} defaultValue={user.specialty} placeholder="Zine puisi, poster riso" className="isian" />
              </div>
            </div>
            <div>
              <label htmlFor={field("bio")} className="label">
                Tentang kamu
              </label>
              <textarea id={field("bio")} name="bio" rows={5} maxLength={600} defaultValue={user.bio} className="isian" />
            </div>
          </fieldset>

          <fieldset className="space-y-5">
            <legend className="judul mb-2 text-3xl">Kontak untuk pembeli</legend>
            <p className="text-tinta-2">
              Kontak ini tampil di halaman kreatormu dan bisa dilihat siapa saja. Kosongkan yang tidak
              ingin kamu bagikan.
            </p>
            <div className="grid gap-5 sm:grid-cols-2">
              <div>
                <label htmlFor={field("whatsapp")} className="label">
                  WhatsApp
                </label>
                <input
                  id={field("whatsapp")}
                  name="whatsapp"
                  type="tel"
                  inputMode="tel"
                  defaultValue={user.whatsapp}
                  placeholder="0812…"
                  className="isian"
                  {...invalid("whatsapp")}
                />
                {problem("whatsapp")}
              </div>
              <div>
                <label htmlFor={field("instagram")} className="label">
                  Instagram
                </label>
                <input id={field("instagram")} name="instagram" maxLength={60} defaultValue={user.instagram} placeholder="namaakun" autoCapitalize="none" className="isian" />
              </div>
            </div>
            <div>
              <label htmlFor={field("storeUrl")} className="label">
                Tautan toko atau pembayaran
              </label>
              <input
                id={field("storeUrl")}
                name="storeUrl"
                type="url"
                inputMode="url"
                maxLength={300}
                defaultValue={user.storeUrl}
                placeholder="https://"
                className="isian"
                {...invalid("storeUrl")}
              />
              {problem("storeUrl")}
            </div>
          </fieldset>

          <div className="flex flex-wrap items-center gap-4 border-t border-garis pt-6">
            <button type="submit" disabled={busy} className="tombol tombol-utama min-h-12 px-6">
              {busy ? "Menyimpan…" : "Simpan profil"}
            </button>
            <p role="status" aria-live="polite" className="text-sm font-medium">
              {saved && (
                <>
                  Tersimpan.{" "}
                  <Link href={`/kreator/${handle}`} className="underline">
                    Lihat halaman kreatormu
                  </Link>
                </>
              )}
            </p>
            {error && (
              <p role="alert" className="w-full text-sm font-medium text-merah">
                {error}
              </p>
            )}
          </div>
        </form>
      </div>

      <aside className="space-y-6 lg:sticky lg:top-24 lg:self-start">
        <section className="meja-kasir selalu-terang p-6 shadow-kertas" aria-labelledby={field("akun")}>
          <h2 id={field("akun")} className="text-lg font-bold">
            Akun
          </h2>
          <p className="mt-2">
            {user.mode === "supabase"
              ? "Kamu masuk dengan akun. Profil dan karya tersimpan di server."
              : "Profil ini tersimpan di browser ini saja dan belum terlihat orang lain."}
          </p>
          <div className="mt-5 flex flex-col gap-2.5">
            <Link href={`/kreator/${user.handle}`} className="tombol tombol-tinta">
              <ExternalLink className="size-5" /> Halaman kreatormu
            </Link>
            {isModerator && (
              <Link href="/moderasi" className="tombol tombol-kertas">
                <ShieldCheck className="size-5" /> Meja moderasi
              </Link>
            )}
            <button type="button" onClick={signOut} className="tombol tombol-garis">
              <LogOut className="size-5" /> Keluar
            </button>
          </div>
        </section>
        <p className="text-sm text-tinta-2">
          Berjualan di lapak? Baca{" "}
          <Link href="/panduan-aman" className="font-semibold text-tinta underline">
            panduan aman bertransaksi
          </Link>{" "}
          supaya pembelimu juga tenang.
        </p>
        <DeleteAccount user={user} />
      </aside>
    </div>
  );
}

/** Handle diketik ulang, karena yang terhapus tidak bisa dikembalikan. */
function DeleteAccount({ user }: { user: AuthUser }) {
  const { deleteAccount } = useZineStore();
  const id = useId();
  const [typed, setTyped] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const online = user.mode === "supabase";
  const name = online ? "Hapus akun" : "Hapus profil";
  return (
    <details className="border-t border-garis pt-4">
      <summary className="flex min-h-11 w-max items-center text-sm font-semibold">{name}</summary>
      <form
        className="mt-3 space-y-3 text-sm"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          setError("");
          const result = await deleteAccount();
          if (result.ok) return;
          setBusy(false);
          setError(result.message);
        }}
      >
        <p>
          {online
            ? "Profil, semua karya yang terpasang, draf di akun, dan gambarnya dihapus dari server."
            : "Profil dan semua karya yang kamu pasang dihapus dari browser ini."}{" "}
          <strong>Tidak bisa dibatalkan.</strong> Draf di browser ini tetap ada
          {online ? ", tetapi fotonya bisa hilang. Unduh dulu PDF yang masih kamu perlukan." : "."}
        </p>
        <div>
          <label htmlFor={id} className="mb-1 block">
            Ketik <strong className="font-mono">{user.handle}</strong> untuk melanjutkan
          </label>
          <input
            id={id}
            value={typed}
            onChange={(e) => setTyped(e.target.value)}
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            className="isian font-mono"
          />
        </div>
        <button type="submit" disabled={busy || typed.trim() !== user.handle} className="tombol tombol-garis text-merah">
          {busy ? "Menghapus…" : name}
        </button>
        {error && (
          <p role="alert" className="font-medium text-merah">
            {error}
          </p>
        )}
      </form>
    </details>
  );
}
