import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateCalendarEventDto, UpdateCalendarEventDto } from './dto/calendar.dto';

@Injectable()
export class CalendarService {
  constructor(private readonly prisma: PrismaService) {}

  findAll(userId: string, start?: string, end?: string) {
    const where: Record<string, unknown> = { userId };
    if (start || end) {
      where.startTime = {
        ...(start ? { gte: new Date(start) } : {}),
        ...(end ? { lte: new Date(end) } : {}),
      };
    }
    return this.prisma.calendarEvent.findMany({
      where,
      orderBy: { startTime: 'asc' },
    });
  }

  create(userId: string, dto: CreateCalendarEventDto) {
    const startTime = new Date(dto.startTime);
    const endTime = new Date(dto.endTime);
    if (endTime < startTime) {
      throw new BadRequestException('endTime cannot be before startTime');
    }
    return this.prisma.calendarEvent.create({
      data: {
        userId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        startTime,
        endTime,
        category: dto.category?.trim() || 'General',
        color: dto.color?.trim() || '#6366f1',
        allDay: dto.allDay ?? false,
      },
    });
  }

  async update(userId: string, id: string, dto: UpdateCalendarEventDto) {
    const existing = await this.prisma.calendarEvent.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Calendar event not found');

    const startTime = dto.startTime ? new Date(dto.startTime) : existing.startTime;
    const endTime = dto.endTime ? new Date(dto.endTime) : existing.endTime;
    if (endTime < startTime) {
      throw new BadRequestException('endTime cannot be before startTime');
    }

    return this.prisma.calendarEvent.update({
      where: { id },
      data: {
        title: dto.title !== undefined ? dto.title.trim() : undefined,
        description: dto.description !== undefined ? dto.description?.trim() || null : undefined,
        startTime: dto.startTime ? startTime : undefined,
        endTime: dto.endTime ? endTime : undefined,
        category: dto.category !== undefined ? dto.category.trim() : undefined,
        color: dto.color !== undefined ? dto.color.trim() : undefined,
        allDay: dto.allDay,
      },
    });
  }

  async remove(userId: string, id: string) {
    const existing = await this.prisma.calendarEvent.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Calendar event not found');
    return this.prisma.calendarEvent.delete({ where: { id } });
  }
}
