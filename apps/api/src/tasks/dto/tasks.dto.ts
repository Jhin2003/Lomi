import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { GoalPeriod, TaskPriority } from '@prisma/client';
import { IsBoolean, IsDateString, IsEnum, IsInt, IsOptional, IsString, MaxLength, Min, MinLength } from 'class-validator';

export class CreateTaskDto {
  @ApiProperty({ example: 'Pay monthly utility bills' })
  @IsString()
  @MinLength(1)
  @MaxLength(200)
  title: string;

  @ApiPropertyOptional({ example: 'Electricity and internet' })
  @IsOptional()
  @IsString()
  @MaxLength(1000)
  description?: string;

  @ApiPropertyOptional({ enum: TaskPriority, example: TaskPriority.HIGH })
  @IsOptional()
  @IsEnum(TaskPriority)
  priority?: TaskPriority;

  @ApiPropertyOptional({ example: '2026-11-30T18:00:00.000Z' })
  @IsOptional()
  @IsDateString()
  dueDate?: string;

  @ApiPropertyOptional({ example: false })
  @IsOptional()
  @IsBoolean()
  completed?: boolean;
}

export class UpdateTaskDto extends PartialType(CreateTaskDto) {}

export class CreateGoalDto {
  @ApiProperty({ example: 'Deep work focus sessions' })
  @IsString()
  @MinLength(1)
  @MaxLength(160)
  title: string;

  @ApiProperty({ enum: GoalPeriod, example: GoalPeriod.DAILY })
  @IsEnum(GoalPeriod)
  period: GoalPeriod;

  @ApiProperty({ example: 4 })
  @IsInt()
  @Min(1)
  targetCount: number;

  @ApiPropertyOptional({ example: 1 })
  @IsOptional()
  @IsInt()
  @Min(0)
  currentCount?: number;

  @ApiPropertyOptional({ example: 'sessions' })
  @IsOptional()
  @IsString()
  @MaxLength(30)
  unit?: string;
}

export class UpdateGoalDto extends PartialType(CreateGoalDto) {}
