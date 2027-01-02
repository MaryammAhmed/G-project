import type { Metadata } from "next";
import { Baloo_Bhaijaan_2, Geist, Geist_Mono } from "next/font/google";
import { cookies } from "next/headers";
import "./globals.css";
import { AuthProvider } from "@/context/AuthContext";
import BonesBuddy from "@/components/layout/BonesBuddy";
import { I18nProvider } from "@/lib/i18n";
export const viewport = {
  width: "device-width",
  initialScale: 1,
  minimumScale: 0.5,
  maximumScale: 5,
  userScalable: true,
};



const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

// Round and chunky like Bones, and one font draws both English and Arabic.
const bonesFont = Baloo_Bhaijaan_2({ variable: "--font-bones", subsets: ["latin", "arabic"] });

export const metadata: Metadata = {
  title: "CyberGuard",
  description: "Cybersecurity awareness and AI risk training",
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const localeCookie = (await cookies()).get("cg-locale")?.value;
  const locale = localeCookie === "ar" ? "ar" : "en";
  const direction = locale === "ar" ? "rtl" : "ltr";

  return (
    <html
      lang={locale}
      dir={direction}
      className={`${geistSans.variable} ${geistMono.variable} ${bonesFont.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {/* AuthProvider wraps the whole app here so that EVERY page,
            no matter which one, can check login status or call
            login()/logout() via the useAuth() hook. This is the one
            spot in the whole project where that connection is made. */}
        <I18nProvider initialLocale={locale}>
          <AuthProvider>{children}<BonesBuddy /></AuthProvider>
        </I18nProvider>
      </body>
    </html>
  );
}
