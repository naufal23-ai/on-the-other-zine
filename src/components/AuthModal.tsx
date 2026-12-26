"use client";

import Link from "next/link";
import { useState } from "react";
import { Dialog } from "@/components/Dialog";
import { useZineStore } from "@/lib/store";

export function AuthModal() {
  const { authOpen, setAuthOpen, online } = useZineStore();
  return (
    <Dialog
      open={authOpen}
      onClose={() => setAuthOpen(false)}
      title={online ? "Masuk" : "Buat profil"}
      className="w-[min(26rem,calc(100vw-2rem))]"
    >
      <div className="p-5">{online ? <OnlineForm /> : <DeviceForm />}</div>
    </Dialog>
  );
}

function OnlineForm() {
  const { signInWithEmail, signInWithGoogle, authNotice, setAuthOpen } = useZineStore();
  const [email, setEmail] = useState("");
  const [state, setState] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");

  if (state === "sent") {
    return (
      <p role="status">
        Tautan masuk sudah dikirim ke <strong>{email}</strong>. Buka dari perangkat ini juga.
      </p>
    );
  }

  return (
    <>
      {authNotice && !error && (
        <p role="alert" className="mb-4 font-medium text-merah">
          {authNotice}
        </p>
      )}
      <button
        type="button"
        className="tombol tombol-tinta w-full"
        onClick={async () => {
          const result = await signInWithGoogle();
          if (!result.ok) setError(result.message);
        }}
      >
        Masuk dengan Google
      </button>
      <p className="my-4 text-center text-sm text-tinta-2">atau lewat email</p>
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setError("");
          setState("sending");
          const result = await signInWithEmail(email);
          if (result.ok) {
            setState("sent");
          } else {
            setState("idle");
            setError(result.message);
          }
        }}
      >
        <label className="label" htmlFor="email-masuk">
          Email
        </label>
        <input
          id="email-masuk"
          type="email"
          required
          autoComplete="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          className="isian"
        />
        <button type="submit" disabled={state === "sending"} className="tombol tombol-utama mt-3 w-full">
          {state === "sending" ? "Mengirim…" : "Kirim tautan masuk"}
        </button>
      </form>
      <p className="mt-4 text-sm text-tinta-2">
        Dengan masuk, kamu setuju dengan{" "}
        <Link href="/aturan" onClick={() => setAuthOpen(false)} className="font-semibold text-tinta underline">
          aturan komunitas
        </Link>{" "}
        dan{" "}
        <Link href="/privasi" onClick={() => setAuthOpen(false)} className="font-semibold text-tinta underline">
          kebijakan privasi
        </Link>
        .
      </p>
      {error && (
        <p role="alert" className="mt-3 text-sm font-medium text-merah">
          {error}
        </p>
      )}
    </>
  );
}

function DeviceForm() {
  const { signInLocal } = useZineStore();
  const [name, setName] = useState("");
  const [city, setCity] = useState("");
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        signInLocal({ displayName: name.trim(), city: city.trim() });
      }}
      className="space-y-4"
    >
      <p className="text-sm text-tinta-2">
        Situs ini belum terhubung ke server akun, jadi profil dan karyamu disimpan di browser ini
        saja dan belum terlihat orang lain.
      </p>
      <div>
        <label className="label" htmlFor="nama-profil">
          Nama atau nama kolektif
        </label>
        <input
          id="nama-profil"
          required
          maxLength={60}
          pattern=".*\S.*"
          title="Isi namanya dulu"
          value={name}
          onChange={(e) => setName(e.target.value)}
          className="isian"
        />
      </div>
      <div>
        <label className="label" htmlFor="kota-profil">
          Kota
        </label>
        <input
          id="kota-profil"
          required
          maxLength={60}
          value={city}
          onChange={(e) => setCity(e.target.value)}
          className="isian"
        />
      </div>
      <button type="submit" className="tombol tombol-utama w-full">
        Buat profil
      </button>
    </form>
  );
}
