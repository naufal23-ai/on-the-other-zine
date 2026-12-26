import type { Metadata } from "next";
import { TemplatePicker } from "@/components/maker/TemplatePicker";

export const metadata: Metadata = {
  title: "Bikin zine",
  description: "Pilih template mini zine, booklet staples, atau poster lipat, lalu cetak di fotokopian mana saja.",
};

export default function MakerPage() {
  return <TemplatePicker />;
}
