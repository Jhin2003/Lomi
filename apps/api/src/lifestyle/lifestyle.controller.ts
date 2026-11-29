import { Body, Controller, Delete, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiOperation, ApiTags } from '@nestjs/swagger';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { LifestyleService } from './lifestyle.service';
import { CreateHabitDto, ToggleHabitLogDto, UpdateHabitDto, UpsertDailyCheckInDto } from './dto/lifestyle.dto';

@ApiTags('Lifestyle')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('lifestyle')
export class LifestyleController {
  constructor(private readonly lifestyleService: LifestyleService) {}

  @Get('habits')
  @ApiOperation({ summary: 'List habits with streak and completion status' })
  listHabits(@CurrentUser() user: AuthUser) {
    return this.lifestyleService.listHabits(user.id);
  }

  @Post('habits')
  @ApiOperation({ summary: 'Create a recurring habit' })
  createHabit(@CurrentUser() user: AuthUser, @Body() dto: CreateHabitDto) {
    return this.lifestyleService.createHabit(user.id, dto);
  }

  @Patch('habits/:id')
  @ApiOperation({ summary: 'Update a habit' })
  updateHabit(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateHabitDto) {
    return this.lifestyleService.updateHabit(user.id, id, dto);
  }

  @Delete('habits/:id')
  @ApiOperation({ summary: 'Delete a habit' })
  deleteHabit(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.lifestyleService.deleteHabit(user.id, id);
  }

  @Post('habits/:id/toggle')
  @ApiOperation({ summary: 'Toggle daily check-in for a habit' })
  toggleHabit(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: ToggleHabitLogDto) {
    return this.lifestyleService.toggleHabitLog(user.id, id, dto);
  }

  @Get('check-ins')
  @ApiOperation({ summary: 'List recent daily mood/energy/sleep check-ins' })
  listCheckIns(@CurrentUser() user: AuthUser) {
    return this.lifestyleService.listCheckIns(user.id);
  }

  @Post('check-ins')
  @ApiOperation({ summary: 'Create or update a daily check-in' })
  upsertCheckIn(@CurrentUser() user: AuthUser, @Body() dto: UpsertDailyCheckInDto) {
    return this.lifestyleService.upsertCheckIn(user.id, dto);
  }

  @Delete('check-ins/:id')
  @ApiOperation({ summary: 'Delete a daily check-in' })
  deleteCheckIn(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.lifestyleService.deleteCheckIn(user.id, id);
  }
}
