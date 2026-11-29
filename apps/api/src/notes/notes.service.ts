import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateNoteDto, UpdateNoteDto } from './dto/notes.dto';

@Injectable()
export class NotesService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(userId: string, q?: string, tag?: string) {
    const query = q?.trim();
    const tagFilter = tag?.trim();

    return this.prisma.note.findMany({
      where: {
        userId,
        ...(tagFilter ? { tags: { has: tagFilter } } : {}),
        ...(query
          ? {
              OR: [
                { title: { contains: query, mode: 'insensitive' } },
                { body: { contains: query, mode: 'insensitive' } },
                { tags: { has: query } },
              ],
            }
          : {}),
      },
      orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }],
    });
  }

  create(userId: string, dto: CreateNoteDto) {
    const tags = (dto.tags ?? []).map((t) => t.trim().toLowerCase()).filter(Boolean);
    return this.prisma.note.create({
      data: {
        userId,
        title: dto.title.trim(),
        body: dto.body ?? '',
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
        ? Array.from(new Set(dto.tags.map((t) => t.trim().toLowerCase()).filter(Boolean)))
        : undefined;

    return this.prisma.note.update({
      where: { id },
      data: {
        title: dto.title !== undefined ? dto.title.trim() : undefined,
        body: dto.body,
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
