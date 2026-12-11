import { ApiProperty } from '@nestjs/swagger';
import { IsString, IsEnum, IsBoolean, IsOptional } from 'class-validator';
import { Country } from '@prisma/client';

export class CreateRestaurantDto {
  @ApiProperty({ example: 'Tasty Bites' })
  @IsString()
  name: string;

  @ApiProperty({ enum: Country, example: Country.India })
  @IsEnum(Country)
  country: Country;

  @ApiProperty({ required: false, default: true })
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
