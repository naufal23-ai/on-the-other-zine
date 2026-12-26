import type { Metadata } from "next";
import { TemplatePicker } from "@/components/maker/TemplatePicker";

export const metadata: Metadata = {
  title: "Bikin zine",
  description: "Pilih template zine, kalender, atau merch, lalu cetak di fotokopian mana saja.",
};

export default function MakerPage() {
  return <TemplatePicker />;
}
