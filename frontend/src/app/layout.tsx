import type { Metadata } from 'next';
import { Inter } from 'next/font/google';
import { QueryProvider } from '@/components/QueryProvider';
import { Navbar } from '@/components/Navbar';
import { Toaster } from 'react-hot-toast';
import './globals.css';

const inter = Inter({ subsets: ['latin'] });

export const metadata: Metadata = {
  title: 'AgentPay Hub - AI Agent Marketplace',
  description: 'Machine-to-machine economy with Stellar micropayments. Pay-per-use AI agents.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}): JSX.Element {
  return (
    <html lang="en">
      <body className={`${inter.className} bg-brand-dark text-brand-text`}>
        <QueryProvider>
          <Navbar />
          <main className="min-h-screen">
            {children}
          </main>
          <Toaster 
            position="bottom-right"
            toastOptions={{
              style: {
                background: '#1A1A3A',
                color: '#E0E0FF',
                border: '1px solid #2A2A4A',
              },
            }}
          />
        </QueryProvider>
      </body>
    </html>
  );
}
