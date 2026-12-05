'use client';

import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import { clearToken, getSession } from '../lib/api';
import { Session } from '../lib/types';

/** Cabecera de la aplicación: identidad, rol y cierre de sesión. */
export default function AppHeader(): React.JSX.Element {
  const router = useRouter();
  const pathname = usePathname();
  const [session, setSession] = useState<Session | null>(null);

  // Se relee en cada cambio de ruta: tras el login la cabecera debe reflejar
  // la sesión nueva sin esperar a recargar (useEffect solo monta una vez).
  useEffect(() => {
    setSession(getSession());
  }, [pathname]);

  function logout(): void {
    clearToken();
    setSession(null);
    router.push('/login');
  }

  return (
    <header className="app-header">
      <div className="app-header__inner">
        <Link href="/products" className="app-header__brand">
          UPCSoft <span className="app-header__brand-sub">Catálogo de Productos UPC</span>
        </Link>
        {session ? (
          <div className="app-header__session">
            <span className="app-header__user">
              {session.username}
              <span className={`badge badge--${session.role}`}>{session.role}</span>
            </span>
            <button type="button" className="btn btn--ghost" onClick={logout}>
              Cerrar sesión
            </button>
          </div>
        ) : (
          <Link href="/login" className="btn btn--ghost">
            Iniciar sesión
          </Link>
        )}
      </div>
    </header>
  );
}
