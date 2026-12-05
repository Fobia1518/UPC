import {
  BadRequestException,
  ConflictException,
  NotFoundException,
} from '@nestjs/common';
import { ProductsService } from './products.service';

describe('ProductsService', () => {
  const actor = 'admin@prueba.local';
  let service: ProductsService;

  const prismaMock = {
    product: {
      findUnique: jest.fn(),
      findMany: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      deleteMany: jest.fn(),
    },
    subcategory: { findUnique: jest.fn() },
  };

  beforeEach(() => {
    service = new ProductsService(prismaMock as never);
  });

  const validDto = {
    upcCode: '012345678905',
    upcDescription: 'Producto de prueba',
    categoryCode: 'LAC',
    subCategoryCode: 'LAC-LEC',
  };

  describe('create', () => {
    it('400 si la subcategoría no existe', async () => {
      prismaMock.subcategory.findUnique.mockResolvedValue(null);
      await expect(service.create(validDto, actor)).rejects.toThrow(
        BadRequestException,
      );
    });

    it('400 si la subcategoría no pertenece a la categoría (HU-02-AC06)', async () => {
      prismaMock.subcategory.findUnique.mockResolvedValue({
        SubCategoryCode: 'LAC-LEC',
        CategoryCode: 'LAC',
      });
      await expect(
        service.create({ ...validDto, categoryCode: 'BEB' }, actor),
      ).rejects.toThrow('no pertenece a la categoría');
    });

    it('409 si el UPC ya existe (D-09)', async () => {
      prismaMock.subcategory.findUnique.mockResolvedValue({
        SubCategoryCode: 'LAC-LEC',
        CategoryCode: 'LAC',
      });
      prismaMock.product.findUnique.mockResolvedValue({ id: 99 });
      await expect(service.create(validDto, actor)).rejects.toThrow(
        ConflictException,
      );
    });

    it('crea con fechas en el formato del PDF (sin milisegundos) y auditoría por defecto (D-14)', async () => {
      prismaMock.subcategory.findUnique.mockResolvedValue({
        SubCategoryCode: 'LAC-LEC',
        CategoryCode: 'LAC',
      });
      prismaMock.product.findUnique.mockResolvedValue(null);
      prismaMock.product.create.mockImplementation(({ data }: { data: Record<string, unknown> }) =>
        Promise.resolve({
          id: 1,
          SourceId: null,
          UpcCode: data.UpcCode,
          UpcDescription: data.UpcDescription,
          SubCategoryCode: data.SubCategoryCode,
          DateAdded: data.DateAdded,
          UpdatedDate: data.UpdatedDate,
          AddedBy: data.AddedBy,
          ModifiedBy: data.ModifiedBy,
          Subcategory: { CategoryCode: 'LAC' },
        }),
      );

      const response = await service.create(validDto, actor);

      expect(response.dateAdded).toMatch(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/,
      );
      expect(response.dateAdded).not.toContain('.');
      expect(response.categoryCode).toBe('LAC');
      expect(response.addedBy).toBe(actor);
      expect(response.modifiedBy).toBe(actor);
    });
  });

  describe('update', () => {
    it('404 si el producto no existe', async () => {
      prismaMock.product.findUnique.mockResolvedValue(null);
      await expect(service.update(404, validDto, actor)).rejects.toThrow(
        NotFoundException,
      );
    });

    it('409 si el UPC nuevo ya pertenece a otro producto', async () => {
      prismaMock.product.findUnique
        .mockResolvedValueOnce({
          id: 5,
          UpcCode: '012345678905',
          SubCategoryCode: 'LAC-LEC',
          Subcategory: { CategoryCode: 'LAC' },
          DateAdded: new Date(),
          AddedBy: 'otro',
        })
        .mockResolvedValueOnce({ id: 6 });
      await expect(
        service.update(5, { upcCode: '012345678901' }, actor),
      ).rejects.toThrow(ConflictException);
    });
  });

  describe('remove (D-08)', () => {
    it('404 si no existe', async () => {
      prismaMock.product.deleteMany.mockResolvedValue({ count: 0 });
      await expect(service.remove(7)).rejects.toThrow(NotFoundException);
    });

    it('elimina sin devolver contenido (el 204 lo pone el controlador)', async () => {
      prismaMock.product.deleteMany.mockResolvedValue({ count: 1 });
      await expect(service.remove(7)).resolves.toBeUndefined();
    });
  });

  describe('findOne', () => {
    it('404 con mensaje claro si no existe (HU-02-AC03)', async () => {
      prismaMock.product.findUnique.mockResolvedValue(null);
      await expect(service.findOne(1234)).rejects.toThrow('no existe');
    });
  });
});
