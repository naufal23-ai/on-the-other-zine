import type { Metadata } from "next";
import { ModerationDesk } from "@/components/ModerationDesk";

export const metadata: Metadata = {
  title: "Meja moderasi",
  robots: { index: false, follow: false },
};

export default function ModerationRoute() {
  return <ModerationDesk />;
}
