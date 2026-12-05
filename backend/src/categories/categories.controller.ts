import { Controller, Get, NotFoundException, Param } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

/** Categorías y subcategorías: solo lectura (PDF §9). */
@Controller('categories')
export class CategoriesController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  async findAll(): Promise<{ categoryCode: string }[]> {
    const rows = await this.prisma.category.findMany({
      orderBy: { CategoryCode: 'asc' },
    });
    return rows.map((row) => ({ categoryCode: row.CategoryCode }));
  }

  @Get(':categoryCode/subcategories')
  async findSubcategories(
    @Param('categoryCode') categoryCode: string,
  ): Promise<{ subCategoryCode: string; categoryCode: string }[]> {
    const category = await this.prisma.category.findUnique({
      where: { CategoryCode: categoryCode },
    });
    if (!category) {
      throw new NotFoundException(`La categoría ${categoryCode} no existe`);
    }
    const rows = await this.prisma.subcategory.findMany({
      where: { CategoryCode: categoryCode },
      orderBy: { SubCategoryCode: 'asc' },
    });
    return rows.map((row) => ({
      subCategoryCode: row.SubCategoryCode,
      categoryCode: row.CategoryCode,
    }));
  }
}
