import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { Product } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { formatDate, parseUtcStrict } from '../common/utils/date.util';
import { CreateProductDto, UpdateProductDto } from './dto/product.dto';

/** Respuesta de producto con claves camelCase y fechas en el formato del PDF. */
export interface ProductResponse {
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

@Injectable()
export class ProductsService {
  constructor(private readonly prisma: PrismaService) {}

  async findAll(): Promise<ProductResponse[]> {
    const rows = await this.prisma.product.findMany({
      orderBy: { id: 'asc' },
      include: { Subcategory: true },
    });
    return rows.map((row) => this.toResponse(row));
  }

  async findOne(id: number): Promise<ProductResponse> {
    const row = await this.prisma.product.findUnique({
      where: { id },
      include: { Subcategory: true },
    });
    if (!row) throw new NotFoundException(`El producto ${id} no existe`);
    return this.toResponse(row);
  }

  async create(dto: CreateProductDto, actor: string): Promise<ProductResponse> {
    await this.assertSubcategoryBelongsTo(dto.categoryCode, dto.subCategoryCode);
    await this.assertUpcAvailable(dto.upcCode);

    const now = new Date();
    const dateAdded = this.parseAuditDate(dto.dateAdded, 'dateAdded') ?? now;
    const updatedDate = this.parseAuditDate(dto.updatedDate, 'updatedDate') ?? now;

    const row = await this.prisma.product.create({
      data: {
        UpcCode: dto.upcCode,
        UpcDescription: dto.upcDescription,
        SubCategoryCode: dto.subCategoryCode,
        DateAdded: dateAdded,
        UpdatedDate: updatedDate,
        AddedBy: dto.addedBy ?? actor,
        ModifiedBy: dto.modifiedBy ?? actor,
      },
      include: { Subcategory: true },
    });
    return this.toResponse(row);
  }

  async update(
    id: number,
    dto: UpdateProductDto,
    actor: string,
  ): Promise<ProductResponse> {
    const existing = await this.prisma.product.findUnique({
      where: { id },
      include: { Subcategory: true },
    });
    if (!existing) throw new NotFoundException(`El producto ${id} no existe`);

    const categoryCode = dto.categoryCode ?? existing.Subcategory.CategoryCode;
    const subCategoryCode = dto.subCategoryCode ?? existing.SubCategoryCode;
    if (dto.categoryCode || dto.subCategoryCode) {
      await this.assertSubcategoryBelongsTo(categoryCode, subCategoryCode);
    }
    if (dto.upcCode && dto.upcCode !== existing.UpcCode) {
      await this.assertUpcAvailable(dto.upcCode, id);
    }

    const now = new Date();
    const dateAdded =
      this.parseAuditDate(dto.dateAdded, 'dateAdded') ?? existing.DateAdded;
    const updatedDate =
      this.parseAuditDate(dto.updatedDate, 'updatedDate') ?? now;

    const row = await this.prisma.product.update({
      where: { id },
      data: {
        ...(dto.upcCode !== undefined && { UpcCode: dto.upcCode }),
        ...(dto.upcDescription !== undefined && {
          UpcDescription: dto.upcDescription,
        }),
        ...(dto.subCategoryCode !== undefined && {
          SubCategoryCode: dto.subCategoryCode,
        }),
        DateAdded: dateAdded,
        UpdatedDate: updatedDate,
        AddedBy: dto.addedBy ?? existing.AddedBy,
        ModifiedBy: dto.modifiedBy ?? actor,
      },
      include: { Subcategory: true },
    });
    return this.toResponse(row);
  }

  /** DELETE /products/:id → 204 sin cuerpo (D-08). */
  async remove(id: number): Promise<void> {
    const { count } = await this.prisma.product.deleteMany({ where: { id } });
    if (count === 0) {
      throw new NotFoundException(`El producto ${id} no existe`);
    }
  }

  // --- Reglas de negocio ---

  private async assertUpcAvailable(
    upcCode: string,
    excludeId?: number,
  ): Promise<void> {
    const duplicate = await this.prisma.product.findUnique({
      where: { UpcCode: upcCode },
    });
    if (duplicate && duplicate.id !== excludeId) {
      throw new ConflictException(`El código UPC ${upcCode} ya existe`);
    }
  }

  private async assertSubcategoryBelongsTo(
    categoryCode: string,
    subCategoryCode: string,
  ): Promise<void> {
    const subcategory = await this.prisma.subcategory.findUnique({
      where: { SubCategoryCode: subCategoryCode },
    });
    if (!subcategory) {
      throw new BadRequestException(`La subcategoría ${subCategoryCode} no existe`);
    }
    if (subcategory.CategoryCode !== categoryCode) {
      throw new BadRequestException(
        `La subcategoría ${subCategoryCode} no pertenece a la categoría ${categoryCode}`,
      );
    }
  }

  private parseAuditDate(value: string | undefined, field: string): Date | null {
    if (value === undefined) return null;
    const parsed = parseUtcStrict(value);
    if (!parsed) {
      throw new BadRequestException(
        `${field} debe ser una fecha UTC válida con formato YYYY-MM-DDTHH:mm:ssZ`,
      );
    }
    return parsed;
  }

  private toResponse(row: Product & { Subcategory: { CategoryCode: string } }): ProductResponse {
    return {
      id: row.id,
      sourceId: row.SourceId,
      upcDescription: row.UpcDescription,
      upcCode: row.UpcCode,
      categoryCode: row.Subcategory.CategoryCode,
      subCategoryCode: row.SubCategoryCode,
      dateAdded: formatDate(row.DateAdded),
      updatedDate: formatDate(row.UpdatedDate),
      addedBy: row.AddedBy,
      modifiedBy: row.ModifiedBy,
    };
  }
}
