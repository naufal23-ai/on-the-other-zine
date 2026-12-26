import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["three"],
  // Hanya untuk `next dev`: HP di jaringan yang sama dan tautan ngrok ikut
  // menerima pembaruan kode. Tanpa ini tabnya mencampur kode lama dan baru.
  allowedDevOrigins: ["192.168.*.*", "*.ngrok-free.dev", "*.ngrok-free.app"],
  images: {
    unoptimized: true,
  },
};

export default nextConfig;
