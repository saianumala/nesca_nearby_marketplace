import "./globals.css";

export const metadata = {
  title: "Nearby | NESCA",
  description: "Find local businesses on Google Maps.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
