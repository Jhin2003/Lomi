import { Injectable } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { FinanceService } from '../finance/finance.service';
import { LifestyleService } from '../lifestyle/lifestyle.service';

@Injectable()
export class DashboardService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly financeService: FinanceService,
    private readonly lifestyleService: LifestyleService,
  ) {}

  async getOverview(userId: string) {
    const now = new Date();
    const startOfToday = new Date(now);
    startOfToday.setHours(0, 0, 0, 0);

    const [finance, tasks, goals, upcomingEvents, habits, recentCheckIns, pinnedNotes] =
      await Promise.all([
        this.financeService.getSummary(userId),
        this.prisma.task.findMany({
          where: { userId },
          orderBy: [{ completed: 'asc' }, { dueDate: 'asc' }, { createdAt: 'desc' }],
          take: 8,
        }),
        this.prisma.goal.findMany({
          where: { userId },
          orderBy: [{ period: 'asc' }, { createdAt: 'desc' }],
          take: 6,
        }),
        this.prisma.calendarEvent.findMany({
          where: { userId, endTime: { gte: startOfToday } },
          orderBy: { startTime: 'asc' },
          take: 5,
        }),
        this.lifestyleService.listHabits(userId),
        this.prisma.dailyCheckIn.findMany({
          where: { userId },
          orderBy: { date: 'desc' },
          take: 1,
        }),
        this.prisma.note.findMany({
          where: { userId },
          orderBy: [{ pinned: 'desc' }, { updatedAt: 'desc' }],
          take: 4,
        }),
      ]);

    const completedTasksCount = tasks.filter((t) => t.completed).length;
    const completedHabitsToday = habits.filter((h) => h.completedToday).length;

    return {
      finance,
      tasks: {
        items: tasks,
        completedCount: completedTasksCount,
        totalCount: tasks.length,
      },
      goals,
      upcomingEvents,
      lifestyle: {
        habits,
        completedTodayCount: completedHabitsToday,
        totalHabitsCount: habits.length,
        latestCheckIn: recentCheckIns[0] ?? null,
      },
      recentNotes: pinnedNotes,
    };
  }
}
