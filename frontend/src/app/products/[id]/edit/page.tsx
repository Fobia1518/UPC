'use client';

import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import ProductForm from '../../../../components/ProductForm';
import { ApiError, api, getSession } from '../../../../lib/api';
import { Product } from '../../../../lib/types';

/** Edición de producto (HU-02): solo admin. PUT y PATCH son equivalentes. */
export default function EditProductPage(): React.JSX.Element {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);

  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    try {
      const data = await api.get<Product>(`/products/${id}`);
      setProduct(data);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setError(err instanceof ApiError ? err.message : 'Error cargando el producto');
    } finally {
      setLoading(false);
    }
  }, [id]);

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
    if (!Number.isInteger(id) || id <= 0) {
      setError('Identificador de producto no válido');
      setLoading(false);
      return;
    }
    void load();
  }, [router, id, load]);

  if (allowed !== true) return <p className="state">Comprobando permisos…</p>;
  if (loading) return <p className="state">Cargando producto…</p>;

  if (error || !product) {
    return (
      <>
        <p className="alert alert--error" role="alert">
          {error ?? 'Producto no encontrado'}
        </p>
        <a href="/products" className="btn btn--secondary">
          Volver al catálogo
        </a>
      </>
    );
  }

  return (
    <>
      <div className="page-head">
        <div>
          <p className="breadcrumb">
            <a href="/products">Catálogo</a> /{' '}
            <a href={`/products/${product.id}`}>{product.upcCode}</a> / editar
          </p>
          <h1>Editar producto</h1>
        </div>
      </div>
      <ProductForm product={product} />
    </>
  );
}
