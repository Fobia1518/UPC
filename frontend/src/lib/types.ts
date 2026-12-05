export interface Product {
  id: number;
  sourceId: number | null;
  upcDescription: string;
  upcCode: string;
  categoryCode: string;
  subCategoryCode: string;
  dateAdded: string;
  updatedDate: string;
  addedBy: string;
  modifiedBy: string;
}

export interface Category {
  categoryCode: string;
}

export interface Subcategory {
  subCategoryCode: string;
  categoryCode: string;
}

export interface Session {
  username: string;
  role: string;
}

/** Formulario de producto (crear/editar). */
export interface ProductFormValues {
  upcDescription: string;
  upcCode: string;
  categoryCode: string;
  subCategoryCode: string;
}
