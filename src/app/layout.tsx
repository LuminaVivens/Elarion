import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Elarion — Przebudzenie Rdzenia",
  description: "Spokojny city-builder online w uniwersum Lumina Vivens. Rozbuduj płytę, zasil magistrale i przebudź Rdzeń.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="pl" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
