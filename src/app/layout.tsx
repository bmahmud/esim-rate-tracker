import type { Metadata, Viewport } from "next";
import { Atkinson_Hyperlegible_Mono, Atkinson_Hyperlegible_Next, Big_Shoulders } from "next/font/google";
import Link from "next/link";
import { ThemeToggle } from "@/components/theme-toggle";
import "./globals.css";

const text = Atkinson_Hyperlegible_Next({ variable: "--font-text", subsets: ["latin", "latin-ext"], display: "swap" });
const mono = Atkinson_Hyperlegible_Mono({ variable: "--font-mono", subsets: ["latin"], display: "swap" });
const display = Big_Shoulders({ variable: "--font-display", subsets: ["latin", "latin-ext"], weight: "800", display: "swap" });

export const metadata: Metadata = {
  title: { default: "eSIM Rate Tracker: compare eSIM prices by country", template: "%s · eSIM Rate Tracker" },
  description:
    "Pick a country, a data size and a trip length. See what each eSIM provider charges, cheapest first, with the time every price was checked.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#E8E1D4" },
    { media: "(prefers-color-scheme: dark)", color: "#15120F" },
  ],
};

// Applies the saved theme before first paint, so the page never flashes the wrong theme.
const themeScript = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`;

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${text.variable} ${mono.variable} ${display.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body>
        <a className="skip" href="#main">
          Skip to content
        </a>
        <header className="site-head">
          <div className="wrap head-row">
            <Link href="/" className="brand" aria-label="eSIM Rate Tracker home">
              <span className="brand-mark" aria-hidden="true" />
              eSIM Rate Tracker
            </Link>
            <nav aria-label="Main" className="head-nav">
              <Link href="/providers">Providers</Link>
              <Link href="/how-prices-work">How prices work</Link>
              <ThemeToggle />
            </nav>
          </div>
        </header>
        <main id="main" className="wrap main">
          {children}
        </main>
        <footer className="site-foot">
          <div className="wrap foot-row">
            <p>
              Prices from{" "}
              <a href="https://esimdata.app" rel="noopener noreferrer">
                esimdata.app
              </a>{" "}
              and{" "}
              <a href="https://esimadvice.com" rel="noopener noreferrer">
                eSIMAdvice
              </a>{" "}
              (
              <a href="https://creativecommons.org/licenses/by/4.0/" rel="noopener noreferrer">
                CC BY 4.0
              </a>
              ), plus a few providers&apos; own pages. We sell nothing and take no payments.
            </p>
            <p>
              <Link href="/how-prices-work">How prices work</Link> · <Link href="/providers">All providers</Link>
            </p>
          </div>
        </footer>
      </body>
    </html>
  );
}
