'use client';

import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';
import ProductForm from '../../../components/ProductForm';
import { getSession } from '../../../lib/api';

/** Alta de producto (HU-02): solo admin. */
export default function NewProductPage(): React.JSX.Element {
  const router = useRouter();
  const [allowed, setAllowed] = useState<boolean | null>(null);

  useEffect(() => {
    const session = getSession();
    if (!session) {
      router.replace('/login');
      return;
    }
    if (session.role !== 'admin') {
      router.replace('/products');
      return;
    }
    setAllowed(true);
  }, [router]);

  if (allowed !== true) return <p className="state">Comprobando permisos…</p>;

  return (
    <>
      <div className="page-head">
        <div>
          <p className="breadcrumb">
            <a href="/products">Catálogo</a> / nuevo producto
          </p>
          <h1>Nuevo producto</h1>
        </div>
      </div>
      <ProductForm />
    </>
  );
}
