import type { Metadata } from 'next';
import AppHeader from '../components/AppHeader';
import './globals.css';

export const metadata: Metadata = {
  title: 'UPCSoft — Catálogo de Productos UPC',
  description:
    'Prueba técnica: catálogo de productos con carga inicial del CSV, CRUD con roles y autenticación JWT.',
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>): React.JSX.Element {
  return (
    <html lang="es">
      <body>
        <AppHeader />
        <main className="container">{children}</main>
      </body>
    </html>
  );
}
