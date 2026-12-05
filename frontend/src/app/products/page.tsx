'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { ApiError, api, clearToken, getSession } from '../../lib/api';
import { Product, Session } from '../../lib/types';

/**
 * HU-04: listado de productos con búsqueda y acciones según el rol.
 * - admin: crear, editar, eliminar (con confirmación).
 * - manager: solo lectura.
 */
export default function ProductsPage(): React.JSX.Element {
  const router = useRouter();
  const [session, setSession] = useState<Session | null>(null);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const load = useCallback(async () => {
    try {
      setError(null);
      const list = await api.get<Product[]>('/products');
      setProducts(list);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return; // ya redirigido
      setError(err instanceof ApiError ? err.message : 'Error cargando el catálogo');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const current = getSession();
    if (!current) {
      router.replace('/login');
      return;
    }
    setSession(current);
    void load();
  }, [router, load]);

  async function handleDelete(product: Product): Promise<void> {
    const confirmed = window.confirm(
      `¿Eliminar el producto «${product.upcDescription}» (UPC ${product.upcCode})? Esta acción no se puede deshacer.`,
    );
    if (!confirmed) return;

    try {
      setDeletingId(product.id);
      await api.delete(`/products/${product.id}`);
      setProducts((current) => current.filter((item) => item.id !== product.id));
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return;
      setError(err instanceof ApiError ? err.message : 'Error eliminando el producto');
    } finally {
      setDeletingId(null);
    }
  }

  function logout(): void {
    clearToken();
    router.push('/login');
  }

  const query = search.trim().toLowerCase();
  const filtered = query
    ? products.filter(
        (product) =>
          product.upcCode.includes(query) ||
          product.upcDescription.toLowerCase().includes(query) ||
          product.categoryCode.toLowerCase().includes(query) ||
          product.subCategoryCode.toLowerCase().includes(query),
      )
    : products;

  const isAdmin = session?.role === 'admin';

  if (loading) {
    return <p className="state">Cargando catálogo…</p>;
  }

  return (
    <>
      <div className="page-head">
        <div>
          <h1>Catálogo de productos</h1>
          <p className="page-sub">
            {products.length} producto{products.length === 1 ? '' : 's'} en la base de
            datos
            {!isAdmin && (
              <span className="badge badge--manager">solo lectura</span>
            )}
          </p>
        </div>
        <div className="page-actions">
          <input
            type="search"
            className="search-input"
            placeholder="Buscar por UPC, descripción o categoría…"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            aria-label="Buscar productos"
          />
          {isAdmin && (
            <Link href="/products/new" className="btn btn--primary">
              Nuevo producto
            </Link>
          )}
          <button type="button" className="btn btn--ghost" onClick={logout}>
            Cerrar sesión
          </button>
        </div>
      </div>

      {error && (
        <p className="alert alert--error" role="alert">
          {error}
        </p>
      )}

      {filtered.length === 0 ? (
        <p className="state">
          {error
            ? 'No se pudo cargar el catálogo; revisa el mensaje anterior.'
            : products.length === 0
              ? 'No hay productos en el catálogo.'
              : 'Ningún producto coincide con la búsqueda.'}
        </p>
      ) : (
        <div className="table-wrap">
          <table className="table">
            <thead>
              <tr>
                <th scope="col">UPC</th>
                <th scope="col">Descripción</th>
                <th scope="col">Categoría</th>
                <th scope="col">Subcategoría</th>
                <th scope="col">Fecha de alta</th>
                <th scope="col">Fecha de modificación</th>
                <th scope="col" className="table__actions">
                  Acciones
                </th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((product) => (
                <tr key={product.id}>
                  <td>
                    <code className="upc">{product.upcCode}</code>
                  </td>
                  <td>{product.upcDescription}</td>
                  <td>{product.categoryCode}</td>
                  <td>{product.subCategoryCode}</td>
                  <td>{product.dateAdded}</td>
                  <td>{product.updatedDate}</td>
                  <td className="table__actions">
                    <Link
                      href={`/products/${product.id}`}
                      className="btn btn--small btn--secondary"
                    >
                      Ver
                    </Link>
                    {isAdmin && (
                      <>
                        <Link
                          href={`/products/${product.id}/edit`}
                          className="btn btn--small btn--secondary"
                        >
                          Editar
                        </Link>
                        <button
                          type="button"
                          className="btn btn--small btn--danger"
                          disabled={deletingId === product.id}
                          onClick={() => void handleDelete(product)}
                        >
                          {deletingId === product.id ? '…' : 'Eliminar'}
                        </button>
                      </>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
