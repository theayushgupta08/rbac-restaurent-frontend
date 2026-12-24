import { PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  ArrayMinSize,
  ArrayUnique,
  IsArray,
  IsBase64,
  IsBoolean,
  IsEnum,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  IsTimeZone,
  IsUUID,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
  ValidateIf,
  ValidateNested,
} from 'class-validator';
import {
  Diet,
  DiningOrderStatus,
  ServiceRequestType,
  SessionPaymentMethod,
  StaffRole,
  TaxPricingMode,
} from '@prisma/client';
import { Trim } from '../auth/dto';
import { SUPPORTED_CURRENCIES } from './money';

/** Optional, but unlike IsOptional it rejects an explicit null. */
const Omittable = () => ValidateIf((_, value) => value !== undefined);

export class UpdateRestaurantDto {
  @Omittable()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @Omittable()
  @IsIn(SUPPORTED_CURRENCIES)
  currencyCode?: string;

  @Omittable()
  @IsTimeZone()
  timezone?: string;

  @Omittable()
  @IsEnum(TaxPricingMode)
  taxPricingMode?: TaxPricingMode;

  @Omittable()
  @IsBoolean()
  autoAcceptOrders?: boolean;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  address?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(30)
  phone?: string | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(30)
  taxId?: string | null;

  @IsOptional()
  @Trim()
  @Matches(/^[\w.-]{2,}@[A-Za-z][A-Za-z0-9.-]+$/, {
    message: 'UPI ID should look like name@bank',
  })
  @MaxLength(100)
  upiId?: string | null;
}

export class CreateInviteDto {
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(100)
  name: string;

  @IsEnum(StaffRole)
  role: StaffRole;
}

export class UpdateMemberDto {
  @Omittable()
  @IsEnum(StaffRole)
  role?: StaffRole;

  @Omittable()
  @IsBoolean()
  isActive?: boolean;
}

export class CreateCategoryDto {
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name: string;

  @IsInt()
  @Min(0)
  @Max(10000)
  taxRateBps: number;
}

export class UpdateCategoryDto {
  @Omittable()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name?: string;

  @Omittable()
  @IsInt()
  @Min(0)
  @Max(10000)
  taxRateBps?: number;

  @Omittable()
  @IsBoolean()
  isActive?: boolean;
}

export class ReorderCategoriesDto {
  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(200)
  @ArrayUnique()
  @IsUUID(undefined, { each: true })
  ids: string[];
}

export class CreateMenuItemDto {
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(400)
  description?: string | null;

  @IsInt()
  @Min(0)
  @Max(100_000_000)
  priceMinor: number;

  @IsOptional()
  @IsUUID()
  categoryId?: string | null;

  /** Overrides the category's rate when set. */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(10000)
  taxRateBps?: number | null;

  @IsOptional()
  @IsEnum(Diet)
  diet?: Diet | null;

  @Omittable()
  @IsBoolean()
  isFeatured?: boolean;
}

export class UpdateMenuItemDto extends PartialType(CreateMenuItemDto, {
  skipNullProperties: false,
}) {
  @Omittable()
  @IsBoolean()
  isActive?: boolean;
}

export class SetAvailabilityDto {
  @IsBoolean()
  isAvailable: boolean;
}

export class UploadImageDto {
  @IsBase64()
  @MaxLength(600_000)
  dataBase64: string;
}

export class CreateTableDto {
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name: string;
}

export class CreateTablesDto {
  @IsInt()
  @Min(1)
  @Max(60)
  count: number;
}

export class UpdateTableDto {
  @Omittable()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(40)
  name?: string;

  @Omittable()
  @IsBoolean()
  isActive?: boolean;
}

export class OrderLineDto {
  @IsUUID()
  menuItemId: string;

  @IsInt()
  @Min(1)
  @Max(50)
  quantity: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(140)
  note?: string;
}

export class SubmitOrderDto {
  /** Reused on retry so a dropped connection never orders twice. */
  @IsUUID()
  idempotencyKey: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(50)
  @ArrayUnique((item: OrderLineDto) => item?.menuItemId)
  @ValidateNested({ each: true })
  @Type(() => OrderLineDto)
  items: OrderLineDto[];

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  notes?: string;
}

export class ReasonDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(200)
  reason?: string;
}

export class UpdateOrderStatusDto extends ReasonDto {
  @IsEnum(DiningOrderStatus)
  status: DiningOrderStatus;
}

export class CreateServiceRequestDto {
  @IsEnum(ServiceRequestType)
  type: ServiceRequestType;
}

export class SettleSessionDto {
  @IsEnum(SessionPaymentMethod)
  method: SessionPaymentMethod;

  /** The total the cashier saw; settlement fails if the bill has changed. */
  @IsInt()
  @Min(0)
  expectedTotalMinor: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  reference?: string;
}
