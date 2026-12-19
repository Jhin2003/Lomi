import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { AccountCardType, AssetCategory, InvestmentType } from '@prisma/client';
import { IsEnum, IsNumber, IsOptional, IsString, Matches, MaxLength, Min, MinLength } from 'class-validator';

export class CreateAccountCardDto {
  @ApiProperty({ example: 'Main Checking' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  nickname: string;

  @ApiProperty({ example: 'Chase' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  bankName: string;

  @ApiProperty({ enum: AccountCardType, example: AccountCardType.BANK })
  @IsEnum(AccountCardType)
  type: AccountCardType;

  @ApiPropertyOptional({ example: '4242', description: 'Last 4 digits only — never store full card numbers or CVV' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}$/, { message: 'lastFour must be exactly 4 digits' })
  lastFour?: string;

  @ApiPropertyOptional({ example: 10000 })
  @IsOptional()
  @IsNumber()
  @Min(0)
  creditLimit?: number;

  @ApiProperty({ example: 5400.5 })
  @IsNumber()
  balance: number;
}

export class UpdateAccountCardDto extends PartialType(CreateAccountCardDto) {}

export class CreatePhysicalAssetDto {
  @ApiProperty({ example: 'Omega Speedmaster' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  name: string;

  @ApiProperty({ enum: AssetCategory, example: AssetCategory.WATCHES })
  @IsEnum(AssetCategory)
  category: AssetCategory;

  @ApiProperty({ example: 5500 })
  @IsNumber()
  @Min(0)
  purchaseValue: number;

  @ApiProperty({ example: 6200 })
  @IsNumber()
  @Min(0)
  currentValue: number;

  @ApiPropertyOptional({ example: 'Full box and papers' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;

  @ApiPropertyOptional({ example: '/uploads/assets/watch.jpg' })
  @IsOptional()
  @IsString()
  @MaxLength(500)
  imageUrl?: string | null;
}

export class UpdatePhysicalAssetDto extends PartialType(CreatePhysicalAssetDto) {}

export class CreateInvestmentDto {
  @ApiProperty({ example: 'Vanguard' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  platform: string;

  @ApiProperty({ example: 'S&P 500 ETF' })
  @IsString()
  @MinLength(1)
  @MaxLength(120)
  assetName: string;

  @ApiPropertyOptional({ example: 'VOO' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  ticker?: string;

  @ApiProperty({ enum: InvestmentType, example: InvestmentType.ETF })
  @IsEnum(InvestmentType)
  assetType: InvestmentType;

  @ApiProperty({ example: 25 })
  @IsNumber()
  @Min(0)
  quantity: number;

  @ApiProperty({ example: 420 })
  @IsNumber()
  @Min(0)
  averageCost: number;

  @ApiProperty({ example: 12500 })
  @IsNumber()
  @Min(0)
  currentValue: number;
}

export class UpdateInvestmentDto extends PartialType(CreateInvestmentDto) {}
