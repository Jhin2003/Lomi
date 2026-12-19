import { Injectable, NotFoundException } from '@nestjs/common';
import { Prisma } from '@prisma/client';
import { PrismaService } from '../prisma/prisma.service';
import { CreateNoteDto, UpdateNoteDto } from './dto/notes.dto';
import { buildNoteGraph } from './note-graph.util';

export type NoteSortOption = 'updatedAt' | 'createdAt' | 'title';

@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(userId: string, q?: string, tag?: string, folder?: string, sort?: NoteSortOption) {
    const query = q?.trim();
    const tagFilter = tag?.trim().toLowerCase();
    const folderFilter = folder?.trim();

    let orderBy: Prisma.NoteOrderByWithRelationInput[];
    if (sort === 'title') {
      orderBy = [{ pinned: 'desc' }, { title: 'asc' }];
    } else if (sort === 'createdAt') {
      orderBy = [{ pinned: 'desc' }, { createdAt: 'desc' }];
    } else {
      orderBy = [{ pinned: 'desc' }, { updatedAt: 'desc' }];
    }

    return this.prisma.note.findMany({
      where: {
        userId,
        ...(tagFilter ? { tags: { has: tagFilter } } : {}),
        ...(folderFilter ? { folder: { equals: folderFilter, mode: 'insensitive' } } : {}),
        ...(query
          ? {
              OR: [
                { title: { contains: query, mode: 'insensitive' } },
                { body: { contains: query, mode: 'insensitive' } },
                { folder: { contains: query, mode: 'insensitive' } },
                { tags: { has: query.toLowerCase() } },
              ],
            }
          : {}),
      },
      orderBy,
    });
  }

  async getGraph(userId: string) {
    const notes = await this.prisma.note.findMany({
      where: { userId },
      orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }],
    });
    return buildNoteGraph(notes);
  }

  create(userId: string, dto: CreateNoteDto) {
    const tags = (dto.tags ?? []).map((t) => t.trim().toLowerCase().replace(/^#/, '')).filter(Boolean);
    const folder = dto.folder?.trim() || 'General';
    return this.prisma.note.create({
      data: {
        userId,
        title: dto.title.trim(),
        body: dto.body ?? '',
        folder,
        tags: Array.from(new Set(tags)),
        pinned: dto.pinned ?? false,
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateNoteDto) {
    const existing = await this.prisma.note.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Note not found');

    const tags =
      dto.tags !== undefined
        ? Array.from(new Set(dto.tags.map((t) => t.trim().toLowerCase().replace(/^#/, '')).filter(Boolean)))
        : undefined;

    return this.prisma.note.update({
      where: { id },
      data: {
        title: dto.title !== undefined ? dto.title.trim() : undefined,
        body: dto.body,
        folder: dto.folder !== undefined ? dto.folder.trim() || 'General' : undefined,
        tags,
        pinned: dto.pinned,
      },
    });
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.note.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Note not found');
    return this.prisma.note.delete({ where: { id } });
  }
}
