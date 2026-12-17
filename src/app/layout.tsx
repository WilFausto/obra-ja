import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { Header } from "@/components/header";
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
  themeColor: "#0f766e",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-zinc-50 text-zinc-900">
        <Header />
        {children}
      </body>
    </html>
  );
}
