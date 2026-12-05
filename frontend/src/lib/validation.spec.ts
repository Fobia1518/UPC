import { findDuplicateUpc, validateProductForm } from './validation';
import { Product } from './types';

describe('validateProductForm (HU-02-AC04)', () => {
  const subcategories = [
    { subCategoryCode: 'LAC-LEC', categoryCode: 'LAC' },
    { subCategoryCode: 'LAC-YOG', categoryCode: 'LAC' },
  ];

  const valid = {
    upcDescription: 'Leche entera 1L',
    upcCode: '775000000015',
    categoryCode: 'LAC',
    subCategoryCode: 'LAC-LEC',
  };

  it('acepta un formulario válido sin errores', () => {
    expect(validateProductForm(valid, subcategories)).toEqual({});
  });

  it('exige upcCode con exactamente 12 dígitos', () => {
    expect(
      validateProductForm({ ...valid, upcCode: '' }, subcategories).upcCode,
    ).toContain('obligatorio');
    expect(
      validateProductForm({ ...valid, upcCode: '123' }, subcategories).upcCode,
    ).toContain('12 dígitos');
    expect(
      validateProductForm({ ...valid, upcCode: '775000000001x' }, subcategories)
        .upcCode,
    ).toContain('12 dígitos');
  });

  it('exige descripción, categoría y subcategoría', () => {
    const errors = validateProductForm(
      { upcDescription: '', upcCode: valid.upcCode, categoryCode: '', subCategoryCode: '' },
      subcategories,
    );
    expect(errors.upcDescription).toContain('obligatorio');
    expect(errors.categoryCode).toContain('obligatorio');
    expect(errors.subCategoryCode).toContain('obligatorio');
  });

  it('rechaza una subcategoría que no pertenece a la categoría (HU-02-AC06)', () => {
    const errors = validateProductForm(
      { ...valid, categoryCode: 'BEB' },
      subcategories,
    );
    expect(errors.subCategoryCode).toContain('no pertenece a la categoría');
  });

  it('la subcategoría válida para la categoría elegida no produce error', () => {
    const errors = validateProductForm(
      { ...valid, subCategoryCode: 'LAC-YOG' },
      subcategories,
    );
    expect(errors.subCategoryCode).toBeUndefined();
  });
});

describe('findDuplicateUpc (HU-02-AC05)', () => {
  const products: Product[] = [
    {
      id: 1,
      sourceId: 1,
      upcDescription: 'Producto A',
      upcCode: '775000000015',
      categoryCode: 'LAC',
      subCategoryCode: 'LAC-LEC',
      dateAdded: '2025-11-26T17:03:38Z',
      updatedDate: '2025-11-30T17:03:38Z',
      addedBy: 'admin@prueba.local',
      modifiedBy: 'admin@prueba.local',
    },
    {
      id: 2,
      sourceId: 2,
      upcDescription: 'Producto B',
      upcCode: '775000000022',
      categoryCode: 'PAN',
      subCategoryCode: 'PAN-PAN',
      dateAdded: '2025-11-26T17:03:38Z',
      updatedDate: '2025-11-30T17:03:38Z',
      addedBy: 'admin@prueba.local',
      modifiedBy: 'admin@prueba.local',
    },
  ];

  it('detecta el duplicado comparando contra el listado completo', () => {
    expect(findDuplicateUpc(products, '775000000015')?.id).toBe(1);
  });

  it('devuelve undefined si el UPC no existe', () => {
    expect(findDuplicateUpc(products, '775000000039')).toBeUndefined();
  });

  it('en edición excluye el propio producto', () => {
    expect(
      findDuplicateUpc(products, '775000000015', 1),
    ).toBeUndefined();
  });

  it('normaliza espacios al comparar', () => {
    expect(findDuplicateUpc(products, ' 775000000022 ')?.id).toBe(2);
  });
});
