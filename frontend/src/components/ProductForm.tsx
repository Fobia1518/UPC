'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { FormEvent, useCallback, useEffect, useState } from 'react';
import { ApiError, api, getSession, nowUtcSeconds } from '../lib/api';
import { findDuplicateUpc, validateProductForm } from '../lib/validation';
import { Category, Product, ProductFormValues, Subcategory } from '../lib/types';

interface ProductFormProps {
  /** Producto a editar; en modo creación es `undefined`. */
  product?: Product;
}

const EMPTY_VALUES: ProductFormValues = {
  upcDescription: '',
  upcCode: '',
  categoryCode: '',
  subCategoryCode: '',
};

/**
 * Formulario de crear/editar (prompt 02 §3), solo admin.
 * - Carga categorías desde la API y subcategorías de la categoría elegida.
 * - Al cambiar de categoría se limpia la subcategoría y se recargan las opciones.
 * - Antes de guardar consulta el listado completo y descarta UPC duplicado.
 * - Envía DateAdded/AddedBy/UpdatedDate/ModifiedBy (HU-02-AC07).
 */
export default function ProductForm({ product }: ProductFormProps): React.JSX.Element {
  const router = useRouter();
  const isEdit = product !== undefined;

  const [values, setValues] = useState<ProductFormValues>(
    product
      ? {
          upcDescription: product.upcDescription,
          upcCode: product.upcCode,
          categoryCode: product.categoryCode,
          subCategoryCode: product.subCategoryCode,
        }
      : EMPTY_VALUES,
  );
  const [categories, setCategories] = useState<Category[]>([]);
  const [subcategories, setSubcategories] = useState<Subcategory[]>([]);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [username, setUsername] = useState<string>('');

  useEffect(() => {
    setUsername(getSession()?.username ?? '');
  }, []);

  const loadSubcategories = useCallback(async (categoryCode: string) => {
    if (!categoryCode) {
      setSubcategories([]);
      return;
    }
    try {
      const subs = await api.get<Subcategory[]>(
        `/categories/${encodeURIComponent(categoryCode)}/subcategories`,
      );
      setSubcategories(subs);
    } catch (error) {
      setSubcategories([]);
      setFormError(error instanceof ApiError ? error.message : 'Error cargando subcategorías');
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const list = await api.get<Category[]>('/categories');
        if (cancelled) return;
        setCategories(list);
        if (product) await loadSubcategories(product.categoryCode);
      } catch (error) {
        if (!cancelled) {
          setFormError(error instanceof ApiError ? error.message : 'Error cargando categorías');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [product, loadSubcategories]);

  function handleChange(
    event: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>,
  ): void {
    const { name, value } = event.target;
    setValues((current) => ({ ...current, [name]: value }));
    setErrors((current) => ({ ...current, [name]: '' }));
    setFormError(null);
    if (name === 'categoryCode') {
      // HU-02-AC06: al cambiar la categoría se limpia la subcategoría
      setValues((current) => ({ ...current, categoryCode: value, subCategoryCode: '' }));
      setSubcategories([]);
      void loadSubcategories(value);
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>): Promise<void> {
    event.preventDefault();
    setFormError(null);

    // 1) Validación en el Front (HU-02-AC04)
    const validationErrors = validateProductForm(values, subcategories);
    setErrors(validationErrors);
    if (Object.keys(validationErrors).length > 0) return;

    try {
      setSubmitting(true);

      // 2) Doble chequeo de duplicado contra el listado completo (HU-02-AC05)
      const products = await api.get<Product[]>('/products');
      const duplicate = findDuplicateUpc(
        products,
        values.upcCode,
        product?.id,
      );
      if (duplicate) {
        setErrors({
          upcCode: `El código UPC ${values.upcCode} ya existe (producto «${duplicate.upcDescription}»)`,
        });
        return;
      }

      // 3) Confirmación antes de guardar (prompt 02 §3)
      const question = isEdit
        ? '¿Guardar los cambios del producto?'
        : '¿Crear el nuevo producto?';
      if (!window.confirm(question)) return;

      // 4) Auditoría enviada por el Front (HU-02-AC07 / D-14)
      const session = getSession();
      const username = session?.username ?? '';
      const now = nowUtcSeconds();
      const body: Record<string, unknown> = isEdit
        ? {
            ...values,
            // Edición: conserva el alta original; actualiza la modificación
            dateAdded: product.dateAdded,
            addedBy: product.addedBy,
            updatedDate: now,
            modifiedBy: username,
          }
        : {
            ...values,
            dateAdded: now,
            addedBy: username,
            updatedDate: now,
            modifiedBy: username,
          };

      if (isEdit) {
        await api.put(`/products/${product.id}`, body);
      } else {
        await api.post('/products', body);
      }

      // 5) Volver al listado, que queda actualizado
      router.push('/products');
    } catch (error) {
      setFormError(error instanceof ApiError ? error.message : 'Error guardando el producto');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return <p className="state">Cargando formulario…</p>;
  }

  return (
    <form className="form-card" onSubmit={handleSubmit} noValidate>
      {formError && (
        <p className="alert alert--error" role="alert">
          {formError}
        </p>
      )}

      <div className="form-field">
        <label htmlFor="upcDescription">
          Descripción <span aria-hidden="true">*</span>
        </label>
        <input
          id="upcDescription"
          name="upcDescription"
          type="text"
          value={values.upcDescription}
          onChange={handleChange}
          aria-invalid={Boolean(errors.upcDescription)}
          aria-describedby={errors.upcDescription ? 'upcDescription-error' : undefined}
        />
        {errors.upcDescription && (
          <span className="field-error" id="upcDescription-error">
            {errors.upcDescription}
          </span>
        )}
      </div>

      <div className="form-field">
        <label htmlFor="upcCode">
          Código UPC (12 dígitos) <span aria-hidden="true">*</span>
        </label>
        <input
          id="upcCode"
          name="upcCode"
          type="text"
          inputMode="numeric"
          maxLength={12}
          value={values.upcCode}
          onChange={handleChange}
          aria-invalid={Boolean(errors.upcCode)}
          aria-describedby={errors.upcCode ? 'upcCode-error' : 'upcCode-help'}
        />
        <span className="field-help" id="upcCode-help">
          Se comprueba contra el listado completo antes de guardar.
        </span>
        {errors.upcCode && (
          <span className="field-error" id="upcCode-error">
            {errors.upcCode}
          </span>
        )}
      </div>

      <div className="form-row">
        <div className="form-field">
          <label htmlFor="categoryCode">
            Categoría <span aria-hidden="true">*</span>
          </label>
          <select
            id="categoryCode"
            name="categoryCode"
            value={values.categoryCode}
            onChange={handleChange}
            aria-invalid={Boolean(errors.categoryCode)}
            aria-describedby={errors.categoryCode ? 'categoryCode-error' : undefined}
          >
            <option value="">— Selecciona categoría —</option>
            {categories.map((category) => (
              <option key={category.categoryCode} value={category.categoryCode}>
                {category.categoryCode}
              </option>
            ))}
          </select>
          {errors.categoryCode && (
            <span className="field-error" id="categoryCode-error">
              {errors.categoryCode}
            </span>
          )}
        </div>

        <div className="form-field">
          <label htmlFor="subCategoryCode">
            Subcategoría <span aria-hidden="true">*</span>
          </label>
          <select
            id="subCategoryCode"
            name="subCategoryCode"
            value={values.subCategoryCode}
            onChange={handleChange}
            disabled={!values.categoryCode}
            aria-invalid={Boolean(errors.subCategoryCode)}
            aria-describedby={errors.subCategoryCode ? 'subCategoryCode-error' : undefined}
          >
            <option value="">
              {values.categoryCode
                ? '— Selecciona subcategoría —'
                : 'Selecciona primero una categoría'}
            </option>
            {subcategories.map((subcategory) => (
              <option
                key={subcategory.subCategoryCode}
                value={subcategory.subCategoryCode}
              >
                {subcategory.subCategoryCode}
              </option>
            ))}
          </select>
          {errors.subCategoryCode && (
            <span className="field-error" id="subCategoryCode-error">
              {errors.subCategoryCode}
            </span>
          )}
        </div>
      </div>

      <dl className="audit-info">
        <div>
          <dt>Fecha de alta</dt>
          <dd>{product ? product.dateAdded : 'Se registrará al guardar'}</dd>
        </div>
        <div>
          <dt>Alta por</dt>
          <dd>{product ? product.addedBy : username || '—'}</dd>
        </div>
        <div>
          <dt>Última modificación</dt>
          <dd>{product ? product.updatedDate : 'Se registrará al guardar'}</dd>
        </div>
        <div>
          <dt>Modificado por</dt>
          <dd>{username || '—'}</dd>
        </div>
      </dl>

      <div className="form-actions">
        <button type="submit" className="btn btn--primary" disabled={submitting}>
          {submitting ? 'Guardando…' : isEdit ? 'Guardar cambios' : 'Crear producto'}
        </button>
        <Link href="/products" className="btn btn--secondary">
          Cancelar
        </Link>
      </div>
    </form>
  );
}
