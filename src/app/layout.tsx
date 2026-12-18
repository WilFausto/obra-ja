import type { Metadata, Viewport } from "next";
import { Geist } from "next/font/google";
import { Header, MobileNav } from "@/components/header";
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

// Sem bloquear o zoom: quem enxerga pouco precisa poder ampliar a tela.
export const viewport: Viewport = {
  themeColor: "#0f766e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pt-BR" className={`${geistSans.variable} h-full antialiased`}>
      <body className="pb-mobile-nav flex min-h-full flex-col bg-canvas text-body text-ink lg:pb-0">
        <Header />
        {children}
        <MobileNav />
      </body>
    </html>
  );
}
