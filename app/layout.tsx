import './globals.css';
import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Pramana - Ayurvedic Herb Traceability',
  description: 'Blockchain-inspired traceability system for Ayurvedic herb supply chains.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body className="font-sans">{children}</body>
    </html>
  );
}
