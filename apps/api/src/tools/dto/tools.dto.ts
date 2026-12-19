import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from 'class-validator';

export class AiChatMessageDto {
  @ApiProperty({ enum: ['user', 'assistant', 'system'], example: 'user' })
  @IsIn(['user', 'assistant', 'system'])
  role: 'user' | 'assistant' | 'system';

  @ApiProperty({ example: 'Help me plan my week efficiently.' })
  @IsString()
  @MinLength(1)
  @MaxLength(16000)
  content: string;
}

export class AiTalkDto {
  @ApiProperty({ type: [AiChatMessageDto] })
  @IsArray()
  @ArrayMinSize(1)
  @ValidateNested({ each: true })
  @Type(() => AiChatMessageDto)
  messages: AiChatMessageDto[];

  @ApiPropertyOptional({
    description: 'Ground the assistant response in relevant user notes',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  useNotes?: boolean;

  @ApiPropertyOptional({
    description: 'Expand note retrieval 1-2 hops along Mind Graph relationships',
    default: false,
  })
  @IsOptional()
  @IsBoolean()
  includeGraphContext?: boolean;
}
