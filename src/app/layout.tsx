import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

// "Obra Já" é um nome provisório, até a marca ser definida.
export const metadata: Metadata = {
  title: {
    default: "Obra Já: profissionais de obra e manutenção no Vale do Itajaí",
    template: "%s | Obra Já",
  },
  description:
    "Descreva o serviço, receba propostas de profissionais da sua região e contrate com mais segurança.",
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} h-full antialiased`}>
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
