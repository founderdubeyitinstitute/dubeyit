import type { Metadata } from "next";
import { Suspense } from "react";
import Script from "next/script";
import { Inter, Plus_Jakarta_Sans, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { ToastProvider } from "@/components/ui/toast";
import { AuthProvider } from "@/components/providers/auth-provider";
import { ReferralAndAnalyticsTracker } from "@/components/providers/referral-tracker";
import { SmartChatbot } from "@/components/shared/smart-chatbot";
import { BUSINESS } from "@/config/business";

const inter = Inter({
  subsets: ["latin"],
  variable: "--font-inter",
  display: "swap",
});

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  variable: "--font-plus-jakarta",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL(BUSINESS.siteUrl),
  title: {
    default: "Dubey IT Group — Institute, Hardware Store, IT Solutions & Training | Thane West",
    template: "%s | Dubey IT Group",
  },
  description:
    "Official platform of Dubey IT Group (Dubey IT Institute & Dubey IT Solutions), Patlipada, Thane West. Live AI/ML, Embedded STM32/ESP32, Full-Stack Next.js, Hardware Kits, Custom PCs, Software/IoT Services, College Training & Referral Partner Program.",
  keywords: [
    "Dubey IT Group",
    "Dubey IT Institute Thane",
    "AI ML GenAI live online course India",
    "Embedded Systems STM32 ESP32 training Thane Navi Mumbai Mumbai",
    "Final year engineering projects Thane",
    "Arduino ESP32 starter kits India",
    "Custom PC build Thane West",
    "Custom software IoT development Thane",
  ],
  authors: [{ name: BUSINESS.founder }],
  robots: { index: true, follow: true },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html
      lang="en-IN"
      className={`${inter.variable} ${plusJakarta.variable} ${jetbrainsMono.variable}`}
    >
      <body className="min-h-screen antialiased bg-background text-foreground">
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-PNBFHZV7"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
            title="Google Tag Manager"
          />
        </noscript>
        <Script
          id="gtm-script"
          strategy="afterInteractive"
          src="https://www.googletagmanager.com/gtm.js?id=GTM-PNBFHZV7"
        />
        <Script id="gtm-gtag-init" strategy="afterInteractive">
          {`window.dataLayer = window.dataLayer || [];
window.dataLayer.push({ 'gtm.start': new Date().getTime(), event: 'gtm.js' });
function gtag(){dataLayer.push(arguments);}
gtag('js', new Date());
gtag('config', 'G-RGS78BNL7E');`}
        </Script>
        <AuthProvider>
          <ToastProvider>
            <Suspense fallback={null}>
              <ReferralAndAnalyticsTracker />
            </Suspense>
            {children}
            <SmartChatbot />
          </ToastProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
