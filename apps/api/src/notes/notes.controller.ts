import { Body, Controller, Delete, Get, Param, Patch, Post, Query, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiQuery, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { NoteSortOption, NotesService } from './notes.service';
import { CreateNoteDto, UpdateNoteDto } from './dto/notes.dto';

@ApiTags('Notes')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('notes')
export class NotesController {
  constructor(private readonly notesService: NotesService) {}

  @Get()
  @ApiOperation({ summary: 'List or search notes with folder, tag, and sort options' })
  @ApiQuery({ name: 'q', required: false })
  @ApiQuery({ name: 'tag', required: false })
  @ApiQuery({ name: 'folder', required: false })
  @ApiQuery({ name: 'sort', required: false, enum: ['updatedAt', 'createdAt', 'title'] })
  findAll(
    @CurrentUser() user: AuthUser,
    @Query('q') q?: string,
    @Query('tag') tag?: string,
    @Query('folder') folder?: string,
    @Query('sort') sort?: NoteSortOption,
  ) {
    return this.notesService.findAll(user.id, q, tag, folder, sort);
  }

  @Get('graph')
  @ApiOperation({ summary: 'Get the interactive Mind Graph of all user notes and relationships' })
  getGraph(@CurrentUser() user: AuthUser) {
    return this.notesService.getGraph(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a note' })
  create(@CurrentUser() user: AuthUser, @Body() dto: CreateNoteDto) {
    return this.notesService.create(user.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update or pin/unpin a note' })
  update(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateNoteDto) {
    return this.notesService.update(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a note' })
  remove(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.notesService.remove(user.id, id);
  }
}
