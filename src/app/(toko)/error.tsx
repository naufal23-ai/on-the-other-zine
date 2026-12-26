"use client";

import { ErrorView } from "@/components/ErrorView";

export default function ShopError({ error, retry }: { error: unknown; retry: () => void }) {
  return <ErrorView error={error} retry={retry} />;
}
