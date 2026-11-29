import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateGoalDto, CreateTaskDto, UpdateGoalDto, UpdateTaskDto } from './dto/tasks.dto';

@Injectable()
export class TasksService {
  constructor(private readonly prisma: PrismaService) {}

  listTasks(userId: string) {
    return this.prisma.task.findMany({
      where: { userId },
      orderBy: [{ completed: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
    });
  }

  createTask(userId: string, dto: CreateTaskDto) {
    return this.prisma.task.create({
      data: {
        userId,
        title: dto.title.trim(),
        description: dto.description?.trim() || null,
        priority: dto.priority ?? 'MEDIUM',
        dueDate: dto.dueDate ? new Date(dto.dueDate) : null,
        completed: dto.completed ?? false,
        completedAt: dto.completed ? new Date() : null,
      },
    });
  }

  async updateTask(userId: string, id: string, dto: UpdateTaskDto) {
    const existing = await this.prisma.task.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Task not found');

    let completedAt: Date | null | undefined = undefined;
    if (dto.completed !== undefined && dto.completed !== existing.completed) {
      completedAt = dto.completed ? new Date() : null;
    }

    return this.prisma.task.update({
      where: { id },
      data: {
        title: dto.title !== undefined ? dto.title.trim() : undefined,
        description: dto.description !== undefined ? dto.description?.trim() || null : undefined,
        priority: dto.priority,
        dueDate: dto.dueDate !== undefined ? (dto.dueDate ? new Date(dto.dueDate) : null) : undefined,
        completed: dto.completed,
        completedAt,
      },
    });
  }

  async deleteTask(userId: string, id: string) {
    const existing = await this.prisma.task.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Task not found');
    return this.prisma.task.delete({ where: { id } });
  }

  // Goals
  listGoals(userId: string) {
    return this.prisma.goal.findMany({
      where: { userId },
      orderBy: [{ period: 'asc' }, { createdAt: 'desc' }],
    });
  }

  createGoal(userId: string, dto: CreateGoalDto) {
    return this.prisma.goal.create({
      data: {
        userId,
        title: dto.title.trim(),
        period: dto.period,
        targetCount: dto.targetCount,
        currentCount: dto.currentCount ?? 0,
        unit: dto.unit?.trim() || null,
      },
    });
  }

  async updateGoal(userId: string, id: string, dto: UpdateGoalDto) {
    const existing = await this.prisma.goal.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Goal not found');
    return this.prisma.goal.update({
      where: { id },
      data: {
        title: dto.title !== undefined ? dto.title.trim() : undefined,
        period: dto.period,
        targetCount: dto.targetCount,
        currentCount: dto.currentCount,
        unit: dto.unit !== undefined ? dto.unit?.trim() || null : undefined,
      },
    });
  }

  async deleteGoal(userId: string, id: string) {
    const existing = await this.prisma.goal.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Goal not found');
    return this.prisma.goal.delete({ where: { id } });
  }
}
