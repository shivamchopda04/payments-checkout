import "./globals.css";
import Link from "next/link";

export const metadata = { title: "Trips Hotels: Payments", description: "Razorpay sandbox payment assignment" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="top"><Link href="/">Trips Hotels</Link></header>
        <main>{children}</main>
      </body>
    </html>
  );
}
