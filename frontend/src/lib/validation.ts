import { Product, ProductFormValues, Subcategory } from './types';

/**
 * Validación de formulario en el Front (HU-02-AC04): la misma regla que la
 * API, para informar antes de enviar. La API sigue validando igualmente.
 */
export function validateProductForm(
  values: ProductFormValues,
  categorySubcategories: Subcategory[] = [],
): Record<string, string> {
  const errors: Record<string, string> = {};

  if (!values.upcCode.trim()) {
    errors.upcCode = 'upcCode es obligatorio';
  } else if (!/^\d{12}$/.test(values.upcCode.trim())) {
    errors.upcCode = 'upcCode debe ser una cadena exacta de 12 dígitos';
  }

  if (!values.upcDescription.trim()) {
    errors.upcDescription = 'upcDescription es obligatorio';
  }

  if (!values.categoryCode.trim()) {
    errors.categoryCode = 'categoryCode es obligatorio';
  }

  if (!values.subCategoryCode.trim()) {
    errors.subCategoryCode = 'subCategoryCode es obligatorio';
  } else if (
    values.categoryCode.trim() &&
    !categorySubcategories.some(
      (sub) =>
        sub.subCategoryCode === values.subCategoryCode.trim() &&
        sub.categoryCode === values.categoryCode.trim(),
    )
  ) {
    // HU-02-AC06: la subcategoría debe pertenecer a la categoría elegida
    errors.subCategoryCode = `La subcategoría ${values.subCategoryCode} no pertenece a la categoría ${values.categoryCode}`;
  }

  return errors;
}

/**
 * HU-02-AC05: antes de guardar se consulta el listado completo y se revisa
 * el UPC. En edición se excluye el propio producto.
 */
export function findDuplicateUpc(
  products: Product[],
  upcCode: string,
  excludeId?: number,
): Product | undefined {
  const normalized = upcCode.trim();
  return products.find(
    (product) => product.upcCode === normalized && product.id !== excludeId,
  );
}
