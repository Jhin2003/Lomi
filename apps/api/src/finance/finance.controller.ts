import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBearerAuth, ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { randomUUID } from 'crypto';
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { AuthUser, CurrentUser } from '../auth/current-user.decorator';
import { FinanceService } from './finance.service';
import {
  CreateAccountCardDto,
  CreateInvestmentDto,
  CreatePhysicalAssetDto,
  UpdateAccountCardDto,
  UpdateInvestmentDto,
  UpdatePhysicalAssetDto,
} from './dto/finance.dto';

interface UploadedAssetFile {
  originalname: string;
  mimetype: string;
  size: number;
  buffer: Buffer;
}

const ALLOWED_MIME_EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
};

const MAX_UPLOAD_BYTES = 5 * 1024 * 1024; // 5MB

@ApiTags('Finance')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('finance')
export class FinanceController {
  constructor(private readonly financeService: FinanceService) {}

  @Get('summary')
  @ApiOperation({ summary: 'Get net worth and category subtotals' })
  getSummary(@CurrentUser() user: AuthUser) {
    return this.financeService.getSummary(user.id);
  }

  // Accounts & Cards
  @Get('accounts')
  @ApiOperation({ summary: 'List bank accounts and debit/credit cards' })
  listAccounts(@CurrentUser() user: AuthUser) {
    return this.financeService.listAccounts(user.id);
  }

  @Post('accounts')
  @ApiOperation({ summary: 'Create a bank account or card' })
  createAccount(@CurrentUser() user: AuthUser, @Body() dto: CreateAccountCardDto) {
    return this.financeService.createAccount(user.id, dto);
  }

  @Patch('accounts/:id')
  @ApiOperation({ summary: 'Update a bank account or card' })
  updateAccount(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateAccountCardDto) {
    return this.financeService.updateAccount(user.id, id, dto);
  }

  @Delete('accounts/:id')
  @ApiOperation({ summary: 'Delete a bank account or card' })
  deleteAccount(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.financeService.deleteAccount(user.id, id);
  }

  // Physical Assets
  @Get('assets')
  @ApiOperation({ summary: 'List physical assets' })
  listAssets(@CurrentUser() user: AuthUser) {
    return this.financeService.listAssets(user.id);
  }

  @Post('assets/upload')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({ summary: 'Upload an image for a physical asset (JPEG, PNG, WebP, max 5MB)' })
  @UseInterceptors(
    FileInterceptor('file', {
      limits: { fileSize: MAX_UPLOAD_BYTES },
      fileFilter: (_req, file, cb) => {
        if (ALLOWED_MIME_EXT[file.mimetype]) {
          cb(null, true);
        } else {
          cb(new BadRequestException('Only JPEG, PNG, and WebP images are allowed'), false);
        }
      },
    }),
  )
  async uploadAssetImage(@UploadedFile() file: UploadedAssetFile | undefined) {
    if (!file || !file.buffer) {
      throw new BadRequestException('No image file uploaded');
    }
    const ext = ALLOWED_MIME_EXT[file.mimetype];
    if (!ext) {
      throw new BadRequestException('Only JPEG, PNG, and WebP images are allowed');
    }

    const uploadsRoot = process.env.UPLOADS_DIR || join(process.cwd(), 'uploads');
    const assetsDir = join(uploadsRoot, 'assets');
    await mkdir(assetsDir, { recursive: true });

    const filename = `${Date.now()}-${randomUUID()}.${ext}`;
    await writeFile(join(assetsDir, filename), file.buffer);

    return { imageUrl: `/uploads/assets/${filename}` };
  }

  @Post('assets')
  @ApiOperation({ summary: 'Create a physical asset' })
  createAsset(@CurrentUser() user: AuthUser, @Body() dto: CreatePhysicalAssetDto) {
    return this.financeService.createAsset(user.id, dto);
  }

  @Patch('assets/:id')
  @ApiOperation({ summary: 'Update a physical asset' })
  updateAsset(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdatePhysicalAssetDto) {
    return this.financeService.updateAsset(user.id, id, dto);
  }

  @Delete('assets/:id')
  @ApiOperation({ summary: 'Delete a physical asset' })
  deleteAsset(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.financeService.deleteAsset(user.id, id);
  }

  // Platform Investments
  @Get('investments')
  @ApiOperation({ summary: 'List platform investments' })
  listInvestments(@CurrentUser() user: AuthUser) {
    return this.financeService.listInvestments(user.id);
  }

  @Post('investments')
  @ApiOperation({ summary: 'Create an investment entry' })
  createInvestment(@CurrentUser() user: AuthUser, @Body() dto: CreateInvestmentDto) {
    return this.financeService.createInvestment(user.id, dto);
  }

  @Patch('investments/:id')
  @ApiOperation({ summary: 'Update an investment entry' })
  updateInvestment(@CurrentUser() user: AuthUser, @Param('id') id: string, @Body() dto: UpdateInvestmentDto) {
    return this.financeService.updateInvestment(user.id, id, dto);
  }

  @Delete('investments/:id')
  @ApiOperation({ summary: 'Delete an investment entry' })
  deleteInvestment(@CurrentUser() user: AuthUser, @Param('id') id: string) {
    return this.financeService.deleteInvestment(user.id, id);
  }
}
