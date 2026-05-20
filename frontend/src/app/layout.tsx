import type { Metadata } from 'next';
import './globals.css';
import { AuthProvider } from '../context/AuthContext';
import { ToastProvider } from '../context/ToastContext';
import QueryProvider from '../components/QueryProvider';

export const metadata: Metadata = {
  title: 'Aura - Issue Management Hub',
  description: 'A modern, minimal, AI-powered issue and task management platform.',
};

export default function RootLayout({
  children,
  modal,
}: Readonly<{
  children: React.ReactNode;
  modal?: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full scroll-smooth antialiased dark">
      <body className="min-h-full bg-glow-radial text-slate-100 flex flex-col font-sans">
        <QueryProvider>
          <ToastProvider>
            <AuthProvider>
              {children}
              {modal}
            </AuthProvider>
          </ToastProvider>
        </QueryProvider>
      </body>
    </html>
  );
}
