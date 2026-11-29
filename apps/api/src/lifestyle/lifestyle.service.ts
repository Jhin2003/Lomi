import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { CreateHabitDto, ToggleHabitLogDto, UpdateHabitDto, UpsertDailyCheckInDto } from './dto/lifestyle.dto';

function formatDateUTC(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function addDays(dateStr: string, delta: number): string {
  const d = new Date(`${dateStr}T00:00:00.000Z`);
  d.setUTCDate(d.getUTCDate() + delta);
  return formatDateUTC(d);
}

function calculateStreaks(dates: string[], today: string): { streak: number; longestStreak: number } {
  const uniqueSet = new Set(dates);
  if (uniqueSet.size === 0) return { streak: 0, longestStreak: 0 };

  // Current streak: consecutive days ending today or yesterday
  let streak = 0;
  let cursor = uniqueSet.has(today) ? today : addDays(today, -1);
  while (uniqueSet.has(cursor)) {
    streak += 1;
    cursor = addDays(cursor, -1);
  }

  // Longest streak
  const sorted = Array.from(uniqueSet).sort();
  let longest = 1;
  let run = 1;
  for (let i = 1; i < sorted.length; i += 1) {
    if (addDays(sorted[i - 1], 1) === sorted[i]) {
      run += 1;
      if (run > longest) longest = run;
    } else {
      run = 1;
    }
  }

  return { streak, longestStreak: longest };
}

@Injectable()
export class LifestyleService {
  constructor(private readonly prisma: PrismaService) {}

  async listHabits(userId: string) {
    const today = formatDateUTC(new Date());
    const habits = await this.prisma.habit.findMany({
      where: { userId },
      include: {
        logs: {
          where: { completed: true },
          orderBy: { date: 'desc' },
          take: 90,
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    return habits.map((habit) => {
      const completedDates = habit.logs.map((l) => l.date);
      const { streak, longestStreak } = calculateStreaks(completedDates, today);
      return {
        id: habit.id,
        name: habit.name,
        description: habit.description,
        color: habit.color,
        targetPerWeek: habit.targetPerWeek,
        createdAt: habit.createdAt,
        updatedAt: habit.updatedAt,
        completedToday: completedDates.includes(today),
        streak,
        longestStreak,
        recentDates: completedDates.slice(0, 14),
      };
    });
  }

  createHabit(userId: string, dto: CreateHabitDto) {
    return this.prisma.habit.create({
      data: {
        userId,
        name: dto.name.trim(),
        description: dto.description?.trim() || null,
        color: dto.color?.trim() || '#10b981',
        targetPerWeek: dto.targetPerWeek ?? 7,
      },
    });
  }

  async updateHabit(userId: string, id: string, dto: UpdateHabitDto) {
    const existing = await this.prisma.habit.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Habit not found');
    return this.prisma.habit.update({
      where: { id },
      data: {
        name: dto.name !== undefined ? dto.name.trim() : undefined,
        description: dto.description !== undefined ? dto.description?.trim() || null : undefined,
        color: dto.color !== undefined ? dto.color.trim() : undefined,
        targetPerWeek: dto.targetPerWeek,
      },
    });
  }

  async deleteHabit(userId: string, id: string) {
    const existing = await this.prisma.habit.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Habit not found');
    return this.prisma.habit.delete({ where: { id } });
  }

  async toggleHabitLog(userId: string, habitId: string, dto: ToggleHabitLogDto) {
    const habit = await this.prisma.habit.findFirst({ where: { id: habitId, userId } });
    if (!habit) throw new NotFoundException('Habit not found');

    const date = dto.date || formatDateUTC(new Date());
    const existing = await this.prisma.habitLog.findUnique({
      where: { habitId_date: { habitId, date } },
    });

    if (existing) {
      await this.prisma.habitLog.delete({ where: { id: existing.id } });
    } else {
      await this.prisma.habitLog.create({
        data: { habitId, userId, date, completed: true },
      });
    }

    const updated = await this.listHabits(userId);
    return updated.find((h) => h.id === habitId);
  }

  listCheckIns(userId: string) {
    return this.prisma.dailyCheckIn.findMany({
      where: { userId },
      orderBy: { date: 'desc' },
      take: 30,
    });
  }

  upsertCheckIn(userId: string, dto: UpsertDailyCheckInDto) {
    const date = dto.date || formatDateUTC(new Date());
    return this.prisma.dailyCheckIn.upsert({
      where: { userId_date: { userId, date } },
      create: {
        userId,
        date,
        mood: dto.mood,
        energy: dto.energy,
        sleepHours: dto.sleepHours,
        reflection: dto.reflection?.trim() || null,
      },
      update: {
        mood: dto.mood,
        energy: dto.energy,
        sleepHours: dto.sleepHours,
        reflection: dto.reflection?.trim() || null,
      },
    });
  }

  async deleteCheckIn(userId: string, id: string) {
    const existing = await this.prisma.dailyCheckIn.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Daily check-in not found');
    return this.prisma.dailyCheckIn.delete({ where: { id } });
  }
}
