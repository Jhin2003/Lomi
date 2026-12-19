import { Injectable, NotFoundException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import {
  CreateAccountCardDto,
  CreateInvestmentDto,
  CreatePhysicalAssetDto,
  UpdateAccountCardDto,
  UpdateInvestmentDto,
  UpdatePhysicalAssetDto,
} from './dto/finance.dto';

@Injectable()
export class FinanceService {
  constructor(private readonly prisma: PrismaService) {}

  // --- Accounts & Cards ---
  listAccounts(userId: string) {
    return this.prisma.accountCard.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  createAccount(userId: string, dto: CreateAccountCardDto) {
    return this.prisma.accountCard.create({
      data: {
        userId,
        nickname: dto.nickname.trim(),
        bankName: dto.bankName.trim(),
        type: dto.type,
        lastFour: dto.lastFour || null,
        creditLimit: dto.type === 'CREDIT' ? (dto.creditLimit ?? null) : null,
        balance: dto.balance,
      },
    });
  }

  async updateAccount(userId: string, id: string, dto: UpdateAccountCardDto) {
    const existing = await this.prisma.accountCard.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Account or card not found');
    const nextType = dto.type ?? existing.type;
    return this.prisma.accountCard.update({
      where: { id },
      data: {
        nickname: dto.nickname !== undefined ? dto.nickname.trim() : undefined,
        bankName: dto.bankName !== undefined ? dto.bankName.trim() : undefined,
        type: dto.type,
        lastFour: dto.lastFour !== undefined ? dto.lastFour || null : undefined,
        creditLimit: nextType === 'CREDIT' ? (dto.creditLimit !== undefined ? dto.creditLimit : existing.creditLimit) : null,
        balance: dto.balance,
      },
    });
  }

  async deleteAccount(userId: string, id: string) {
    const existing = await this.prisma.accountCard.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Account or card not found');
    return this.prisma.accountCard.delete({ where: { id } });
  }

  // --- Physical Assets ---
  listAssets(userId: string) {
    return this.prisma.physicalAsset.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    });
  }

  createAsset(userId: string, dto: CreatePhysicalAssetDto) {
    return this.prisma.physicalAsset.create({
      data: {
        userId,
        name: dto.name.trim(),
        category: dto.category,
        purchaseValue: dto.purchaseValue,
        currentValue: dto.currentValue,
        notes: dto.notes?.trim() || null,
        imageUrl: dto.imageUrl?.trim() || null,
      },
    });
  }

  async updateAsset(userId: string, id: string, dto: UpdatePhysicalAssetDto) {
    const existing = await this.prisma.physicalAsset.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Physical asset not found');
    return this.prisma.physicalAsset.update({
      where: { id },
      data: {
        name: dto.name !== undefined ? dto.name.trim() : undefined,
        category: dto.category,
        purchaseValue: dto.purchaseValue,
        currentValue: dto.currentValue,
        notes: dto.notes !== undefined ? dto.notes?.trim() || null : undefined,
        imageUrl: dto.imageUrl !== undefined ? (dto.imageUrl ? dto.imageUrl.trim() : null) : undefined,
      },
    });
  }

  async deleteAsset(userId: string, id: string) {
    const existing = await this.prisma.physicalAsset.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Physical asset not found');
    return this.prisma.physicalAsset.delete({ where: { id } });
  }

  // --- Platform Investments ---
  listInvestments(userId: string) {
    return this.prisma.investment.findMany({
      where: { userId },
      orderBy: [{ platform: 'asc' }, { createdAt: 'desc' }],
    });
  }

  createInvestment(userId: string, dto: CreateInvestmentDto) {
    return this.prisma.investment.create({
      data: {
        userId,
        platform: dto.platform.trim(),
        assetName: dto.assetName.trim(),
        ticker: dto.ticker?.trim().toUpperCase() || null,
        assetType: dto.assetType,
        quantity: dto.quantity,
        averageCost: dto.averageCost,
        currentValue: dto.currentValue,
      },
    });
  }

  async updateInvestment(userId: string, id: string, dto: UpdateInvestmentDto) {
    const existing = await this.prisma.investment.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Investment not found');
    return this.prisma.investment.update({
      where: { id },
      data: {
        platform: dto.platform !== undefined ? dto.platform.trim() : undefined,
        assetName: dto.assetName !== undefined ? dto.assetName.trim() : undefined,
        ticker: dto.ticker !== undefined ? dto.ticker?.trim().toUpperCase() || null : undefined,
        assetType: dto.assetType,
        quantity: dto.quantity,
        averageCost: dto.averageCost,
        currentValue: dto.currentValue,
      },
    });
  }

  async deleteInvestment(userId: string, id: string) {
    const existing = await this.prisma.investment.findFirst({ where: { id, userId } });
    if (!existing) throw new NotFoundException('Investment not found');
    return this.prisma.investment.delete({ where: { id } });
  }

  // --- Summary & Net Worth ---
  async getSummary(userId: string) {
    const [accounts, assets, investments] = await Promise.all([
      this.prisma.accountCard.findMany({ where: { userId } }),
      this.prisma.physicalAsset.findMany({ where: { userId } }),
      this.prisma.investment.findMany({ where: { userId } }),
    ]);

    const bankBalance = accounts
      .filter((a) => a.type === 'BANK')
      .reduce((sum, a) => sum + a.balance, 0);
    const debitBalance = accounts
      .filter((a) => a.type === 'DEBIT')
      .reduce((sum, a) => sum + a.balance, 0);
    const creditBalance = accounts
      .filter((a) => a.type === 'CREDIT')
      .reduce((sum, a) => sum + a.balance, 0);
    const creditLimitTotal = accounts
      .filter((a) => a.type === 'CREDIT')
      .reduce((sum, a) => sum + (a.creditLimit ?? 0), 0);

    const accountsSubtotal = bankBalance + debitBalance - creditBalance;

    const assetsSubtotal = assets.reduce((sum, a) => sum + a.currentValue, 0);
    const assetsPurchaseTotal = assets.reduce((sum, a) => sum + a.purchaseValue, 0);

    const investmentsSubtotal = investments.reduce((sum, i) => sum + i.currentValue, 0);
    const investmentsCostBasis = investments.reduce((sum, i) => sum + i.quantity * i.averageCost, 0);

    const platformMap = new Map<string, { platform: string; subtotal: number; count: number }>();
    for (const inv of investments) {
      const entry = platformMap.get(inv.platform) ?? { platform: inv.platform, subtotal: 0, count: 0 };
      entry.subtotal += inv.currentValue;
      entry.count += 1;
      platformMap.set(inv.platform, entry);
    }

    const byPlatform = Array.from(platformMap.values()).sort((a, b) => b.subtotal - a.subtotal);
    const totalNetWorth = accountsSubtotal + assetsSubtotal + investmentsSubtotal;

    return {
      totalNetWorth,
      accountsCards: {
        subtotal: accountsSubtotal,
        bankBalance,
        debitBalance,
        creditBalance,
        creditLimitTotal,
        count: accounts.length,
      },
      physicalAssets: {
        subtotal: assetsSubtotal,
        purchaseTotal: assetsPurchaseTotal,
        count: assets.length,
      },
      investments: {
        subtotal: investmentsSubtotal,
        costBasisTotal: investmentsCostBasis,
        byPlatform,
        count: investments.length,
      },
    };
  }
}
