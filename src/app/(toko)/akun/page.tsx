import type { Metadata } from "next";
import { AccountPage } from "@/components/AccountPage";

export const metadata: Metadata = {
  title: "Profilmu",
  robots: { index: false, follow: false },
};

export default function AccountRoute() {
  return <AccountPage />;
}
