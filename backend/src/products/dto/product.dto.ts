import { PartialType } from '@nestjs/mapped-types';
import {
  IsNotEmpty,
  IsOptional,
  IsString,
  Matches,
} from 'class-validator';

const DATE_FORMAT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;
const UPC_FORMAT = /^\d{12}$/;

/**
 * Campos de auditoría enviados por el Front (HU-02-AC07, D-14).
 * Opcionales: la API aplica los defaults documentados en api-contracts.md §3.
 */
class ProductAuditDto {
  @IsOptional()
  @IsString()
  @Matches(DATE_FORMAT, {
    message: 'dateAdded debe tener formato YYYY-MM-DDTHH:mm:ssZ',
  })
  dateAdded?: string;

  @IsOptional()
  @IsString()
  @Matches(DATE_FORMAT, {
    message: 'updatedDate debe tener formato YYYY-MM-DDTHH:mm:ssZ',
  })
  updatedDate?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'addedBy no puede estar vacío' })
  addedBy?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'modifiedBy no puede estar vacío' })
  modifiedBy?: string;
}

export class CreateProductDto extends ProductAuditDto {
  @IsString()
  @IsNotEmpty({ message: 'upcCode es obligatorio' })
  @Matches(UPC_FORMAT, {
    message: 'upcCode debe ser una cadena exacta de 12 dígitos',
  })
  upcCode!: string;

  @IsString()
  @IsNotEmpty({ message: 'upcDescription es obligatorio' })
  upcDescription!: string;

  @IsString()
  @IsNotEmpty({ message: 'categoryCode es obligatorio' })
  categoryCode!: string;

  @IsString()
  @IsNotEmpty({ message: 'subCategoryCode es obligatorio' })
  subCategoryCode!: string;

  /** Token de sesión en el body para crear/editar (PDF §7); no se persiste. */
  @IsOptional()
  @IsString()
  token?: string;
}

export class UpdateProductDto extends PartialType(CreateProductDto) {}
