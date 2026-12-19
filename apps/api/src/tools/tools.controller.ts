import { Body, Controller, Get, HttpCode, HttpStatus, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { ToolsService } from './tools.service';
import { AiTalkDto } from './dto/tools.dto';

@ApiTags('Tools')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('tools')
export class ToolsController {
  constructor(private readonly toolsService: ToolsService) {}

  @Get('ai-talk/status')
  @ApiOperation({ summary: 'Check Ollama connection and configured model status' })
  getAiStatus() {
    return this.toolsService.getAiStatus();
  }

  @Post('ai-talk')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({ summary: 'Send chat messages to local Ollama AI assistant with optional Notes & Mind Graph RAG' })
  aiTalk(@CurrentUser() user: AuthUser, @Body() dto: AiTalkDto) {
    return this.toolsService.aiTalk(user.id, dto);
  }
}
