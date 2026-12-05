'use client';

import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, api, getSession } from '../../../lib/api';
import { Product, Session } from '../../../lib/types';

/** Detalle de producto (HU-04): solo lectura, con acciones de admin. */
export default function ProductDetailPage(): React.JSX.Element {
  const router = useRouter();
  const params = useParams<{ id: string }>();
  const id = Number(params.id);

  const [session, setSession] = useState<Session | null>(null);
  const [product, setProduct] = useState<Product | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(null);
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
    const current = getSession();
    if (!current) {
      router.replace('/login');
      return;
    }
    setSession(current);
    if (!Number.isInteger(id) || id <= 0) {
      setError('Identificador de producto no válido');
      setLoading(false);
      return;
    }
    void load();
  }, [router, id, load]);

  async function handleDelete(): Promise<void> {
    if (!product) return;
    const confirmed = window.confirm(
      `¿Eliminar el producto «${product.upcDescription}» (UPC ${product.upcCode})? Esta acción no se puede deshacer.`,
    );
    if (!confirmed) return;

    try {
      setDeleting(true);
      await api.delete(`/products/${product.id}`);
      router.push('/products');
    } catch (err) {
      setDeleting(false);
      if (err instanceof ApiError && err.status === 401) return;
      setError(err instanceof ApiError ? err.message : 'Error eliminando el producto');
    }
  }

  if (loading) return <p className="state">Cargando producto…</p>;

  if (error || !product) {
    return (
      <>
        <p className="alert alert--error" role="alert">
          {error ?? 'Producto no encontrado'}
        </p>
        <Link href="/products" className="btn btn--secondary">
          Volver al catálogo
        </Link>
      </>
    );
  }

  const isAdmin = session?.role === 'admin';

  return (
    <>
      <div className="page-head">
        <div>
          <p className="breadcrumb">
            <Link href="/products">Catálogo</Link> / detalle
          </p>
          <h1>{product.upcDescription}</h1>
        </div>
        <div className="page-actions">
          <Link href="/products" className="btn btn--secondary">
            Volver
          </Link>
          {isAdmin && (
            <>
              <Link
                href={`/products/${product.id}/edit`}
                className="btn btn--primary"
              >
                Editar
              </Link>
              <button
                type="button"
                className="btn btn--danger"
                disabled={deleting}
                onClick={() => void handleDelete()}
              >
                {deleting ? 'Eliminando…' : 'Eliminar'}
              </button>
            </>
          )}
        </div>
      </div>

      <dl className="detail-grid">
        <div>
          <dt>ID</dt>
          <dd>{product.id}</dd>
        </div>
        <div>
          <dt>ID de origen (SourceId)</dt>
          <dd>{product.sourceId ?? '—'}</dd>
        </div>
        <div>
          <dt>Código UPC</dt>
          <dd>
            <code className="upc">{product.upcCode}</code>
          </dd>
        </div>
        <div>
          <dt>Descripción</dt>
          <dd>{product.upcDescription}</dd>
        </div>
        <div>
          <dt>Categoría</dt>
          <dd>{product.categoryCode}</dd>
        </div>
        <div>
          <dt>Subcategoría</dt>
          <dd>{product.subCategoryCode}</dd>
        </div>
        <div>
          <dt>Fecha de alta</dt>
          <dd>{product.dateAdded}</dd>
        </div>
        <div>
          <dt>Alta por</dt>
          <dd>{product.addedBy}</dd>
        </div>
        <div>
          <dt>Última modificación</dt>
          <dd>{product.updatedDate}</dd>
        </div>
        <div>
          <dt>Modificado por</dt>
          <dd>{product.modifiedBy}</dd>
        </div>
      </dl>
    </>
  );
}
