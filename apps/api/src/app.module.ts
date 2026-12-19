import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { PrismaModule } from './prisma/prisma.module';
import { AuthModule } from './auth/auth.module';
import { FinanceModule } from './finance/finance.module';
import { CalendarModule } from './calendar/calendar.module';
import { TasksModule } from './tasks/tasks.module';
import { NotesModule } from './notes/notes.module';
import { LifestyleModule } from './lifestyle/lifestyle.module';
import { DashboardModule } from './dashboard/dashboard.module';
import { ToolsModule } from './tools/tools.module';
import { HealthController } from './health.controller';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    PrismaModule,
    AuthModule,
    FinanceModule,
    CalendarModule,
    TasksModule,
    NotesModule,
    LifestyleModule,
    DashboardModule,
    ToolsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
