import type { Metadata } from 'next';

export const metadata: Metadata = {
  title: 'Too Good To Go Clone | API & Backend',
  description: 'REST API i backend zarządzania dla platformy ratowania jedzenia',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pl">
      <body style={{ fontFamily: 'system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif', margin: 0, padding: 0, backgroundColor: '#F8F9FA', color: '#1F2937' }}>
        {children}
      </body>
    </html>
  );
}
