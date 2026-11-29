import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { IsInt, IsNumber, IsOptional, IsString, Matches, Max, MaxLength, Min, MinLength } from 'class-validator';

export class CreateHabitDto {
  @ApiProperty({ example: 'Morning Workout' })
  @IsString()
  @MinLength(1)
  @MaxLength(100)
  name: string;

  @ApiPropertyOptional({ example: '30 mins strength or cardio' })
  @IsOptional()
  @IsString()
  @MaxLength(300)
  description?: string;

  @ApiPropertyOptional({ example: '#10b981' })
  @IsOptional()
  @IsString()
  @MaxLength(20)
  color?: string;

  @ApiPropertyOptional({ example: 5 })
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(7)
  targetPerWeek?: number;
}

export class UpdateHabitDto extends PartialType(CreateHabitDto) {}

export class ToggleHabitLogDto {
  @ApiPropertyOptional({ example: '2026-11-29', description: 'YYYY-MM-DD date string (defaults to today)' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be in YYYY-MM-DD format' })
  date?: string;
}

export class UpsertDailyCheckInDto {
  @ApiPropertyOptional({ example: '2026-11-29', description: 'YYYY-MM-DD date string (defaults to today)' })
  @IsOptional()
  @IsString()
  @Matches(/^\d{4}-\d{2}-\d{2}$/, { message: 'date must be in YYYY-MM-DD format' })
  date?: string;

  @ApiProperty({ example: 4, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  mood: number;

  @ApiProperty({ example: 4, minimum: 1, maximum: 5 })
  @IsInt()
  @Min(1)
  @Max(5)
  energy: number;

  @ApiProperty({ example: 7.5, minimum: 0, maximum: 24 })
  @IsNumber()
  @Min(0)
  @Max(24)
  sleepHours: number;

  @ApiPropertyOptional({ example: 'Productive deep-work morning and great gym session.' })
  @IsOptional()
  @IsString()
  @MaxLength(2000)
  reflection?: string;
}
