'use client';

import { useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** Raíz: según la sesión, al catálogo o al login. */
export default function HomePage(): React.JSX.Element {
  const router = useRouter();

  useEffect(() => {
    router.replace('/products');
  }, [router]);

  return <p className="state">Redirigiendo…</p>;
}
