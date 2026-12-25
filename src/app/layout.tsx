import type { Metadata } from "next";
import { Suspense } from "react";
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
