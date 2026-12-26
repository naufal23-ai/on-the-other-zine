"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { StandingBook } from "@/components/ItemCover";
import { ThingShape } from "@/components/LapakThing";
import { formatPrice, instagramLink, normalizeWhatsapp, safeUrl } from "@/lib/format";
import { useZineStore } from "@/lib/store";

export function CreatorPage({ handle }: { handle: string }) {
  const { creators, catalog, allItems, user, ready, signOut, lookUpCreator } = useZineStore();
  const [searched, setSearched] = useState("");
  // Selalu ditanyakan: karya lamanya bisa tidak ikut dimuat di rak.
  useEffect(() => {
    if (ready) void lookUpCreator(handle).then(() => setSearched(handle));
  }, [ready, handle, lookUpCreator]);
  const mine = user?.handle === handle;
  const creator = creators.find((c) => c.handle === handle);
  // Pemilik juga melihat karyanya yang disembunyikan moderator.
  const works = (mine ? allItems : catalog).filter((i) => i.creatorHandle === handle);

  if (!creator) {
    return (
      <div className="lebar grid min-h-[60dvh] content-center py-20">
        {ready && searched === handle ? (
          <>
            <h1 className="judul text-5xl">Kreator ini tidak ditemukan.</h1>
            <Link href="/lapak" className="tombol tombol-tinta mt-6 w-max">
              Lihat lapak
            </Link>
          </>
        ) : (
          <p role="status">Mencari kreator…</p>
        )}
      </div>
    );
  }

  const store = safeUrl(creator.storeUrl);
  return (
    <>
      <section className="meja-kasir selalu-terang">
        <div className="lebar grid gap-10 py-14 lg:grid-cols-[minmax(0,7fr)_minmax(0,4fr)] lg:py-20">
          <div>
            <h1 className="judul text-5xl sm:text-7xl">{creator.displayName}</h1>
            <p className="mt-3 text-lg font-semibold">
              {[creator.city, creator.specialty].filter(Boolean).join(", ")}
            </p>
            {creator.bio && <p className="mt-5 max-w-[40rem] text-lg whitespace-pre-line">{creator.bio}</p>}
            {creator.isDemo ? (
              <p className="mt-5 text-sm">Profil contoh buatan kami, bukan orang atau kolektif sungguhan.</p>
            ) : (
              <ul className="mt-6 flex flex-wrap gap-2.5">
                {creator.instagram && (
                  <li>
                    <a href={instagramLink(creator.instagram)} target="_blank" rel="noopener noreferrer" className="tombol tombol-tinta">
                      Instagram
                    </a>
                  </li>
                )}
                {creator.whatsapp && (
                  <li>
                    <a href={`https://wa.me/${normalizeWhatsapp(creator.whatsapp)}`} target="_blank" rel="noopener noreferrer" className="tombol tombol-tinta">
                      WhatsApp
                    </a>
                  </li>
                )}
                {store && (
                  <li>
                    <a href={store} target="_blank" rel="noopener noreferrer nofollow" className="tombol tombol-tinta">
                      Toko
                    </a>
                  </li>
                )}
              </ul>
            )}
          </div>
          {mine && (
            <div className="self-start bg-kertas-terang p-6 shadow-kertas">
              <p className="font-bold">Ini profilmu</p>
              <div className="mt-4 flex flex-wrap gap-2.5">
                <Link href="/akun" className="tombol tombol-utama">
                  Atur profil
                </Link>
                <button type="button" onClick={signOut} className="tombol tombol-garis">
                  Keluar
                </button>
              </div>
            </div>
          )}
        </div>
      </section>

      <section className="lebar py-16">
        <h2 className="judul text-4xl">Di rak dan lapak</h2>
        {works.length === 0 ? (
          <div className="mt-4">
            <p className="text-tinta-2">
              {mine ? "Belum ada yang kamu pasang." : "Belum ada karya yang dipasang."}
            </p>
            {mine && (
              <div className="mt-5 flex flex-wrap gap-2.5">
                <Link href="/maker" className="tombol tombol-utama">
                  Bikin zine
                </Link>
                <Link href="/upload" className="tombol tombol-garis">
                  Titip karya jadi
                </Link>
              </div>
            )}
          </div>
        ) : (
          <ul className="mt-10 grid grid-cols-2 items-end gap-x-10 gap-y-12 sm:grid-cols-3 lg:grid-cols-5">
            {works.map((item) => (
              <li key={item.id}>
                <Link href={`/karya/${item.slug}`} className="group block">
                  {item.kind === "archive-zine" ? (
                    <StandingBook item={item} />
                  ) : (
                    <span className="block drop-shadow-lg">
                      <ThingShape item={item} />
                    </span>
                  )}
                  <span className="mt-4 block leading-tight font-bold group-hover:underline">{item.title}</span>
                  <span className="text-sm text-tinta-2">
                    {item.kind === "archive-zine" ? "Arsip gratis" : formatPrice(item.priceIdr)}
                  </span>
                  {item.hiddenAt && (
                    <span className="mt-1 block text-sm font-semibold text-merah">Disembunyikan moderator</span>
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>
    </>
  );
}

