import type { Metadata, Viewport } from "next";
import { Space_Grotesk, JetBrains_Mono } from "next/font/google";
import "./globals.css";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const jetbrainsMono = JetBrains_Mono({
  variable: "--font-jetbrains-mono",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

export const metadata: Metadata = {
  title: "THPS3 PS1 (SLUS-01419) — Engenharia Reversa Total, 3D, Áudio, Offsets & Emulador",
  description:
    "Arquivo técnico definitivo de engenharia reversa de Tony Hawk's Pro Skater 3 (PlayStation 1 / SLUS-01419 / Shaba Games): Emulador PS1 no navegador, 535 áudios e SFX, 19 vídeos STR, 35 modelos 3D, 237 Gaps, 175 manobras, 110 coletáveis, mapa de memória RAM e 353 offsets verificados.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  viewportFit: "cover",
  themeColor: "#07090f",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="pt-BR" className="dark">
      <body
        className={`${spaceGrotesk.variable} ${jetbrainsMono.variable} font-sans antialiased bg-[#07090f] text-slate-100`}
      >
        {children}
      </body>
    </html>
  );
}
