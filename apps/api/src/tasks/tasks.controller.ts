import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { TasksService } from './tasks.service';
import { CreateGoalDto, CreateTaskDto, UpdateGoalDto, UpdateTaskDto } from './dto/tasks.dto';

@ApiTags('Tasks & Goals')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('tasks')
export class TasksController {
  constructor(private readonly tasksService: TasksService) {}

  // Goals routes declared before :id to prevent route collision
  @Get('goals')
  @ApiOperation({ summary: 'List daily & weekly goals' })
  listGoals(@CurrentUser() user: AuthUser) {
    return this.tasksService.listGoals(user.id);
  }

  @Post('goals')
  @ApiOperation({ summary: 'Create a goal' })
  createGoal(@CurrentUser() user: AuthUser, @Body() dto: CreateGoalDto) {
    return this.tasksService.createGoal(user.id, dto);
  }

  @Patch('goals/:id')
  @ApiOperation({ summary: 'Update a goal' })
  updateGoal(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateGoalDto) {
    return this.tasksService.updateGoal(user.id, id, dto);
  }

  @Delete('goals/:id')
  @ApiOperation({ summary: 'Delete a goal' })
  deleteGoal(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.tasksService.deleteGoal(user.id, id);
  }

  // Tasks routes
  @Get()
  @ApiOperation({ summary: 'List tasks' })
  listTasks(@CurrentUser() user: AuthUser) {
    return this.tasksService.listTasks(user.id);
  }

  @Post()
  @ApiOperation({ summary: 'Create a task' })
  createTask(@CurrentUser() user: AuthUser, @Body() dto: CreateTaskDto) {
    return this.tasksService.createTask(user.id, dto);
  }

  @Patch(':id')
  @ApiOperation({ summary: 'Update a task' })
  updateTask(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateTaskDto) {
    return this.tasksService.updateTask(user.id, id, dto);
  }

  @Delete(':id')
  @ApiOperation({ summary: 'Delete a task' })
  deleteTask(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.tasksService.deleteTask(user.id, id);
  }
}
