import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
const inter=Inter({subsets:["latin"]});
export const metadata:Metadata={title:"TrustProof — Bukti kesepakatan digital",description:"Buat, tandatangani, dan verifikasi kesepakatan peminjaman dengan kriptografi ECC.",applicationName:"TrustProof"};
export default function RootLayout({children}:{children:React.ReactNode}){return <html lang="id"><body className={inter.className}>{children}</body></html>}
