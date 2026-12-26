"use client";

import "./globals.css";
import { ErrorView } from "@/components/ErrorView";
import { MOOD_SCRIPT } from "@/lib/suasana";

/** Galat di tata letak paling luar. Berdiri sendiri: tanpa font, toko, dan navigasi. */
export default function GlobalError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="id" data-suasana="siang" suppressHydrationWarning>
      <head>
        <title>Kertasnya macet | On The Other Zine</title>
        <script dangerouslySetInnerHTML={{ __html: MOOD_SCRIPT }} />
      </head>
      <body>
        <main>
          <ErrorView error={error} retry={retry} />
        </main>
      </body>
    </html>
  );
}
