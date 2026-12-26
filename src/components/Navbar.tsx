"use client";

import { Menu, X } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { MoodSwitch } from "@/components/Suasana";
import { useZineStore } from "@/lib/store";

const LINKS = [
  { href: "/maker", label: "Bikin zine" },
  { href: "/arsip", label: "Rak arsip" },
  { href: "/lapak", label: "Lapak" },
  { href: "/upload", label: "Titip karya" },
];

export function Wordmark() {
  return (
    <span className="judul flex items-center gap-2.5 text-[1.55rem] leading-none">
      <svg viewBox="0 0 32 32" className="size-8 shrink-0" aria-hidden="true">
        <path d="M3 7l13 4v18L3 24z" fill="var(--riso)" />
        <path d="M29 7l-13 4v18l13-5z" fill="var(--kasir)" />
        <path d="M3 7l13-4 13 4-13 4z" fill="var(--logo-atas)" />
      </svg>
      On The Other Zine
    </span>
  );
}

export function Navbar() {
  const pathname = usePathname();
  const { user, setAuthOpen, ready } = useZineStore();
  const [open, setOpen] = useState(false);

  useEffect(() => setOpen(false), [pathname]);

  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);

  const account = user ? (
    <Link
      href="/akun"
      aria-current={isActive("/akun") ? "page" : undefined}
      className="tombol tombol-garis max-w-48 aria-[current=page]:bg-kasir aria-[current=page]:text-pekat"
    >
      <span className="truncate">{user.displayName}</span>
    </Link>
  ) : (
    <button
      type="button"
      onClick={() => setAuthOpen(true)}
      disabled={!ready}
      className="tombol tombol-garis"
    >
      Masuk
    </button>
  );

  return (
    <header className="sticky top-0 z-40 bg-kertas-terang shadow-kertas">
      <div className="lebar flex h-16 items-center justify-between gap-6">
        <Link href="/" aria-label="On The Other Zine, ke beranda">
          <Wordmark />
        </Link>
        <nav aria-label="Utama" className="hidden items-center gap-1 lg:flex">
          {LINKS.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              aria-current={isActive(link.href) ? "page" : undefined}
              className="rounded-[3px] px-3.5 py-2.5 font-semibold hover:bg-kertas-redup aria-[current=page]:bg-kasir aria-[current=page]:text-pekat"
            >
              {link.label}
            </Link>
          ))}
        </nav>
        <div className="hidden items-center gap-3 lg:flex">
          <MoodSwitch />
          {account}
        </div>
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          aria-expanded={open}
          aria-controls="menu-hp"
          aria-label={open ? "Tutup menu" : "Buka menu"}
          className="grid size-11 place-items-center lg:hidden"
        >
          {open ? <X className="size-6" /> : <Menu className="size-6" />}
        </button>
      </div>
      {open && (
        <nav id="menu-hp" aria-label="Utama" className="lebar border-t border-garis py-3 lg:hidden">
          <ul>
            {LINKS.map((link) => (
              <li key={link.href}>
                <Link
                  href={link.href}
                  aria-current={isActive(link.href) ? "page" : undefined}
                  className="judul block rounded-[3px] px-2 py-3 text-3xl aria-[current=page]:bg-kasir aria-[current=page]:text-pekat"
                >
                  {link.label}
                </Link>
              </li>
            ))}
          </ul>
          <div className="space-y-3 px-2 py-3">
            <MoodSwitch labelled />
            {account}
          </div>
        </nav>
      )}
    </header>
  );
}
