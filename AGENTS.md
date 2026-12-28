<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Aturan Branch Dashboard Admin (`naufal23-ai/Dashboar-Admin`)

Aturan ini berlaku untuk seluruh agen dan sesi yang bekerja di worktree/branch `naufal23-ai/Dashboar-Admin`:

1. **Isolasi terhadap `main` dan web utama**
   - Semua commit dan push hanya diarahkan ke branch `naufal23-ai/Dashboar-Admin` (`origin/naufal23-ai/Dashboar-Admin`).
   - **Dilarang** commit, push, atau merge langsung ke `main`, `origin/main`, atau `naufal23-ai/OnTheOtherZine-Landing` tanpa persetujuan eksplisit pengguna.
   - Integrasi ke `main` dilakukan bertahap (Tahap 1 → 2 → 3 → 4) lewat Pull Request setelah lolos `npm run typecheck`, `npm run test`, dan `npm run build`.

2. **Sinkronisasi dengan `origin/main`**
   - Sebelum memulai tahap baru atau mengubah area bersama (`supabase/schema.sql`, auth/profil, `catalog_items`, atau halaman toko), jalankan `git fetch origin` dan periksa apakah `origin/main` sudah maju.
   - Jika `origin/main` lebih baru, sinkronkan branch ini terlebih dahulu agar pengembangan `/admin` selalu berbasis kode web utama terbaru.
   - Jangan jalankan `git push --force` / `--force-with-lease` ke remote tanpa izin eksplisit pengguna.

3. **Kompatibilitas web utama & gerbang rilis**
   - Perubahan pada tabel bersama (seperti `catalog_items.stock_count` dan `profiles`) harus menjaga kompatibilitas dengan web utama.
   - Ikuti urutan bangun dan spesifikasi di `docs/dashboard-admin/README.md` serta desain kanonik `docs/dashboard-admin/buku-toko-gelap.figcraft`.
   - Jangan membangun atau merilis Tahap 4 (payment gateway & dana kreator) ataupun mengubah pernyataan pembayaran di `PRODUCT.md`, `PRD.md`, dan `/panduan-aman` sebelum syarat QRIS, tarif, dan izin penampungan dana kreator dikonfirmasi pengguna.

4. **Higiene commit & file**
   - Gunakan Conventional Commits berbahasa Indonesia sesuai riwayat repo (`feat:`, `fix:`, `docs:`, `refactor:`, `test:`).
   - Jangan commit berkas sementara/rahasia (`HANDOFF.md`, `.env*`, token, cookie, atau hasil ekspor sementara).
   - Jangan hapus atau ubah blok `<!-- BEGIN:nextjs-agent-rules -->` dan `<!-- BEGIN:nextjs-agent-upgrade -->` di berkas ini.

