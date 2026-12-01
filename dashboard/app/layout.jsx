import "./globals.css";

export const metadata = {
  title: "Recipe App — Closed Beta Tester Telemetry",
  description: "Daily tester engagement and retention tracker for Google Play Closed Testing",
};

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
