import { HeroDesk } from "@/components/home/HeroDesk";
import { PrinterCounter } from "@/components/home/PrinterCounter";
import { ArchiveShelf, BringYours, LapakTarp } from "@/components/home/ShopFloor";

export default function HomePage() {
  return (
    <>
      <HeroDesk />
      <PrinterCounter />
      <ArchiveShelf />
      <LapakTarp />
      <BringYours />
    </>
  );
}
