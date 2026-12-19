'use client';

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  CreditCard,
  Gem,
  Image as ImageIcon,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Modal } from '@/components/ui/modal';
import { SelectField } from '@/components/ui/select';
import { useAuth } from '@/context/auth-context';
import { API_URL, ApiError, financeApi } from '@/lib/api';
import type {
  AccountCard,
  AccountCardType,
  AssetCategory,
  FinanceSummary,
  Investment,
  InvestmentType,
  PhysicalAsset,
} from '@/lib/types';
import { cn, formatCurrency, resolveUploadUrl } from '@/lib/utils';

const ASSET_CATEGORIES: { value: AssetCategory; label: string }[] = [
  { value: 'CASH', label: 'Cash on Hand' },
  { value: 'GOLD_JEWELRY', label: 'Gold / Jewelry' },
  { value: 'WATCHES', label: 'Watches' },
  { value: 'VEHICLES', label: 'Vehicles' },
  { value: 'REAL_ESTATE', label: 'Real Estate' },
  { value: 'EQUIPMENT', label: 'Equipment' },
  { value: 'OTHER', label: 'Other' },
];

const INVESTMENT_TYPES: { value: InvestmentType; label: string }[] = [
  { value: 'STOCKS', label: 'Stocks' },
  { value: 'CRYPTO', label: 'Crypto' },
  { value: 'ETF', label: 'ETFs' },
  { value: 'FUNDS', label: 'Funds' },
  { value: 'BONDS', label: 'Bonds' },
  { value: 'OTHER', label: 'Other' },
];

const ASSET_CATEGORY_LABELS: Record<AssetCategory, string> = Object.fromEntries(
  ASSET_CATEGORIES.map((c) => [c.value, c.label]),
) as Record<AssetCategory, string>;

const INPUT_CLASS =
  'w-full rounded-lg border border-white/[0.08] bg-zinc-950 px-3 py-2 text-sm text-zinc-100 placeholder-zinc-600 transition hover:border-white/[0.14] focus:border-white/[0.24] focus:outline-none';

export default function FinancePage() {
  const { user } = useAuth();
  const [summary, setSummary] = useState<FinanceSummary | null>(null);
  const [accounts, setAccounts] = useState<AccountCard[]>([]);
  const [assets, setAssets] = useState<PhysicalAsset[]>([]);
  const [investments, setInvestments] = useState<Investment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Account Modal
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<AccountCard | null>(null);
  const [accountForm, setAccountForm] = useState({
    nickname: '',
    bankName: '',
    type: 'BANK' as AccountCardType,
    lastFour: '',
    creditLimit: '',
    balance: '',
  });

  // Asset Modal + Image Upload
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<PhysicalAsset | null>(null);
  const [assetForm, setAssetForm] = useState({
    name: '',
    category: 'CASH' as AssetCategory,
    purchaseValue: '',
    currentValue: '',
    notes: '',
    imageUrl: null as string | null,
  });
  const [uploadingImage, setUploadingImage] = useState(false);
  const [dragActive, setDragActive] = useState(false);

  // Investment Modal
  const [investmentModalOpen, setInvestmentModalOpen] = useState(false);
  const [editingInvestment, setEditingInvestment] = useState<Investment | null>(null);
  const [investmentForm, setInvestmentForm] = useState({
    platform: '',
    assetName: '',
    ticker: '',
    assetType: 'STOCKS' as InvestmentType,
    quantity: '',
    averageCost: '',
    currentValue: '',
  });

  const [saving, setSaving] = useState(false);

  const loadFinance = useCallback(async () => {
    try {
      const [s, acc, ass, inv] = await Promise.all([
        financeApi.summary(),
        financeApi.listAccounts(),
        financeApi.listAssets(),
        financeApi.listInvestments(),
      ]);
      setSummary(s);
      setAccounts(acc);
      setAssets(ass);
      setInvestments(inv);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to load finance data');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (user) loadFinance();
  }, [user, loadFinance]);

  const investmentsByPlatform = useMemo(() => {
    const groups = new Map<string, Investment[]>();
    for (const inv of investments) {
      const list = groups.get(inv.platform) ?? [];
      list.push(inv);
      groups.set(inv.platform, list);
    }
    return Array.from(groups.entries()).map(([platform, items]) => ({
      platform,
      items,
      subtotal: items.reduce((sum, i) => sum + i.currentValue, 0),
    }));
  }, [investments]);

  // --- Account handlers ---
  const openCreateAccount = () => {
    setEditingAccount(null);
    setAccountForm({ nickname: '', bankName: '', type: 'BANK', lastFour: '', creditLimit: '', balance: '' });
    setAccountModalOpen(true);
  };

  const openEditAccount = (acc: AccountCard) => {
    setEditingAccount(acc);
    setAccountForm({
      nickname: acc.nickname,
      bankName: acc.bankName,
      type: acc.type,
      lastFour: acc.lastFour ?? '',
      creditLimit: acc.creditLimit !== null ? String(acc.creditLimit) : '',
      balance: String(acc.balance),
    });
    setAccountModalOpen(true);
  };

  const saveAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: Partial<AccountCard> = {
        nickname: accountForm.nickname.trim(),
        bankName: accountForm.bankName.trim(),
        type: accountForm.type,
        lastFour: accountForm.lastFour.trim() || undefined,
        creditLimit:
          accountForm.type === 'CREDIT' && accountForm.creditLimit !== ''
            ? Number(accountForm.creditLimit)
            : undefined,
        balance: Number(accountForm.balance),
      };
      if (editingAccount) {
        await financeApi.updateAccount(editingAccount.id, payload);
      } else {
        await financeApi.createAccount(payload);
      }
      setAccountModalOpen(false);
      await loadFinance();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save account');
    } finally {
      setSaving(false);
    }
  };

  const deleteAccount = async (id: string) => {
    await financeApi.deleteAccount(id);
    await loadFinance();
  };

  // --- Asset handlers ---
  const openCreateAsset = () => {
    setEditingAsset(null);
    setAssetForm({
      name: '',
      category: 'CASH',
      purchaseValue: '',
      currentValue: '',
      notes: '',
      imageUrl: null,
    });
    setAssetModalOpen(true);
  };

  const openEditAsset = (asset: PhysicalAsset) => {
    setEditingAsset(asset);
    setAssetForm({
      name: asset.name,
      category: asset.category,
      purchaseValue: String(asset.purchaseValue),
      currentValue: String(asset.currentValue),
      notes: asset.notes ?? '',
      imageUrl: asset.imageUrl ?? null,
    });
    setAssetModalOpen(true);
  };

  const handleAssetImageFile = async (file: File | null | undefined) => {
    if (!file) return;
    const validTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (!validTypes.includes(file.type)) {
      setError('Only JPEG, PNG, and WebP images are supported.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setError('Image must be 5MB or smaller.');
      return;
    }

    setUploadingImage(true);
    setError(null);
    try {
      const { imageUrl } = await financeApi.uploadAssetImage(file);
      setAssetForm((prev) => ({ ...prev, imageUrl }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to upload image');
    } finally {
      setUploadingImage(false);
    }
  };

  const saveAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: Partial<PhysicalAsset> = {
        name: assetForm.name.trim(),
        category: assetForm.category,
        purchaseValue: Number(assetForm.purchaseValue),
        currentValue: Number(assetForm.currentValue),
        notes: assetForm.notes.trim() || undefined,
        imageUrl: assetForm.imageUrl,
      };
      if (editingAsset) {
        await financeApi.updateAsset(editingAsset.id, payload);
      } else {
        await financeApi.createAsset(payload);
      }
      setAssetModalOpen(false);
      await loadFinance();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save asset');
    } finally {
      setSaving(false);
    }
  };

  const deleteAsset = async (id: string) => {
    await financeApi.deleteAsset(id);
    await loadFinance();
  };

  // --- Investment handlers ---
  const openCreateInvestment = () => {
    setEditingInvestment(null);
    setInvestmentForm({
      platform: '',
      assetName: '',
      ticker: '',
      assetType: 'STOCKS',
      quantity: '',
      averageCost: '',
      currentValue: '',
    });
    setInvestmentModalOpen(true);
  };

  const openEditInvestment = (inv: Investment) => {
    setEditingInvestment(inv);
    setInvestmentForm({
      platform: inv.platform,
      assetName: inv.assetName,
      ticker: inv.ticker ?? '',
      assetType: inv.assetType,
      quantity: String(inv.quantity),
      averageCost: String(inv.averageCost),
      currentValue: String(inv.currentValue),
    });
    setInvestmentModalOpen(true);
  };

  const saveInvestment = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      const payload: Partial<Investment> = {
        platform: investmentForm.platform.trim(),
        assetName: investmentForm.assetName.trim(),
        ticker: investmentForm.ticker.trim() || undefined,
        assetType: investmentForm.assetType,
        quantity: Number(investmentForm.quantity),
        averageCost: Number(investmentForm.averageCost),
        currentValue: Number(investmentForm.currentValue),
      };
      if (editingInvestment) {
        await financeApi.updateInvestment(editingInvestment.id, payload);
      } else {
        await financeApi.createInvestment(payload);
      }
      setInvestmentModalOpen(false);
      await loadFinance();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Failed to save investment');
    } finally {
      setSaving(false);
    }
  };

  const deleteInvestment = async (id: string) => {
    await financeApi.deleteInvestment(id);
    await loadFinance();
  };

  const assetPreviewUrl = resolveUploadUrl(assetForm.imageUrl, API_URL);

  return (
    <AppShell>
      <div className="space-y-8">
        <div>
          <h1 className="text-xl font-medium tracking-tight text-zinc-100">Finance &amp; Net Worth</h1>
          <p className="mt-1 text-sm text-zinc-500">
            Track accounts, physical assets, and investments across platforms.
          </p>
        </div>

        {error && (
          <div className="rounded-lg border border-red-500/20 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {/* Summary Strip */}
        <section className="grid grid-cols-1 gap-px overflow-hidden rounded-xl border border-white/[0.06] bg-white/[0.06] sm:grid-cols-2 xl:grid-cols-4">
          <div className="bg-[#111113] p-5">
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <Wallet size={16} strokeWidth={1.5} className="text-zinc-400" />
              <span>Total Net Worth</span>
            </div>
            <p className="mt-2.5 text-2xl font-medium tracking-tight text-zinc-100 tabular-nums">
              {loading ? '—' : formatCurrency(summary?.totalNetWorth ?? 0)}
            </p>
            <p className="mt-1 text-xs text-zinc-500">Auto-calculated total</p>
          </div>

          <div className="bg-[#111113] p-5">
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <CreditCard size={16} strokeWidth={1.5} className="text-zinc-400" />
              <span>Accounts &amp; Cards</span>
            </div>
            <p className="mt-2.5 text-2xl font-medium tracking-tight text-zinc-100 tabular-nums">
              {loading ? '—' : formatCurrency(summary?.accountsCards.subtotal ?? 0)}
            </p>
            <p className="mt-1 text-xs text-zinc-500 tabular-nums">
              Cash {formatCurrency((summary?.accountsCards.bankBalance ?? 0) + (summary?.accountsCards.debitBalance ?? 0))} · Credit{' '}
              {formatCurrency(summary?.accountsCards.creditBalance ?? 0)}
            </p>
          </div>

          <div className="bg-[#111113] p-5">
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <Gem size={16} strokeWidth={1.5} className="text-zinc-400" />
              <span>Physical Assets</span>
            </div>
            <p className="mt-2.5 text-2xl font-medium tracking-tight text-zinc-100 tabular-nums">
              {loading ? '—' : formatCurrency(summary?.physicalAssets.subtotal ?? 0)}
            </p>
            <p className="mt-1 text-xs text-zinc-500 tabular-nums">
              {summary?.physicalAssets.count ?? 0} assets · Cost{' '}
              {formatCurrency(summary?.physicalAssets.purchaseTotal ?? 0)}
            </p>
          </div>

          <div className="bg-[#111113] p-5">
            <div className="flex items-center gap-2 text-xs text-zinc-500">
              <TrendingUp size={16} strokeWidth={1.5} className="text-zinc-400" />
              <span>Investments</span>
            </div>
            <p className="mt-2.5 text-2xl font-medium tracking-tight text-zinc-100 tabular-nums">
              {loading ? '—' : formatCurrency(summary?.investments.subtotal ?? 0)}
            </p>
            <p className="mt-1 text-xs text-zinc-500 tabular-nums">
              {summary?.investments.count ?? 0} holdings · {summary?.investments.byPlatform.length ?? 0} platforms
            </p>
          </div>
        </section>

        {/* 1. Bank Accounts & Cards */}
        <section className="rounded-xl border border-white/[0.06] bg-[#111113]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
            <div>
              <h2 className="text-sm font-medium text-zinc-100">Bank Accounts &amp; Cards</h2>
              <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                Subtotal {formatCurrency(summary?.accountsCards.subtotal ?? 0)} · Last 4 digits only
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateAccount}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-950 transition hover:bg-white"
            >
              <Plus size={15} strokeWidth={1.75} />
              <span>Add Account</span>
            </button>
          </div>

          {accounts.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500">
              No bank accounts or cards tracked yet.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {accounts.map((acc) => {
                const utilization =
                  acc.type === 'CREDIT' && acc.creditLimit && acc.creditLimit > 0
                    ? Math.round((acc.balance / acc.creditLimit) * 100)
                    : null;
                return (
                  <div
                    key={acc.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-white/[0.03]"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span
                        className={cn(
                          'h-1.5 w-1.5 shrink-0 rounded-full',
                          acc.type === 'CREDIT' ? 'bg-amber-400' : 'bg-emerald-400',
                        )}
                      />
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-medium text-zinc-100">{acc.nickname}</p>
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium uppercase text-zinc-400">
                            {acc.type}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                          {acc.bankName}
                          {acc.lastFour ? ` · •••• ${acc.lastFour}` : ''}
                          {acc.type === 'CREDIT' && acc.creditLimit !== null
                            ? ` · Limit ${formatCurrency(acc.creditLimit)} (${utilization ?? 0}% used)`
                            : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <p
                        className={cn(
                          'mr-2 text-sm font-medium tabular-nums',
                          acc.type === 'CREDIT' ? 'text-zinc-400' : 'text-zinc-100',
                        )}
                      >
                        {acc.type === 'CREDIT' ? `-${formatCurrency(acc.balance)}` : formatCurrency(acc.balance)}
                      </p>
                      <button
                        type="button"
                        onClick={() => openEditAccount(acc)}
                        className="rounded-md p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-100"
                        aria-label="Edit account"
                      >
                        <Pencil size={15} strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAccount(acc.id)}
                        className="rounded-md p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-red-400"
                        aria-label="Delete account"
                      >
                        <Trash2 size={15} strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 2. Physical Assets */}
        <section className="rounded-xl border border-white/[0.06] bg-[#111113]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
            <div>
              <h2 className="text-sm font-medium text-zinc-100">Physical Assets</h2>
              <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                Estimated Value Subtotal {formatCurrency(summary?.physicalAssets.subtotal ?? 0)}
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateAsset}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-950 transition hover:bg-white"
            >
              <Plus size={15} strokeWidth={1.75} />
              <span>Add Asset</span>
            </button>
          </div>

          {assets.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500">
              No physical assets tracked yet.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {assets.map((asset) => {
                const delta = asset.currentValue - asset.purchaseValue;
                const thumbUrl = resolveUploadUrl(asset.imageUrl, API_URL);
                return (
                  <div
                    key={asset.id}
                    className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5 transition hover:bg-white/[0.03]"
                  >
                    <div className="flex min-w-0 items-center gap-3.5">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-white/[0.06] bg-zinc-950">
                        {thumbUrl ? (
                          <img
                            src={thumbUrl}
                            alt={asset.name}
                            className="h-full w-full object-cover"
                          />
                        ) : (
                          <ImageIcon size={16} strokeWidth={1.5} className="text-zinc-600" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <p className="truncate text-sm font-medium text-zinc-100">{asset.name}</p>
                          <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium text-zinc-400">
                            {ASSET_CATEGORY_LABELS[asset.category]}
                          </span>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-zinc-500 tabular-nums">
                          Purchase {formatCurrency(asset.purchaseValue)}
                          {asset.notes ? ` · ${asset.notes}` : ''}
                        </p>
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="mr-2 text-right tabular-nums">
                        <p className="text-sm font-medium text-zinc-100">
                          {formatCurrency(asset.currentValue)}
                        </p>
                        <p className="text-xs text-zinc-500">
                          {delta >= 0 ? '+' : ''}
                          {formatCurrency(delta)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditAsset(asset)}
                        className="rounded-md p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-100"
                        aria-label="Edit asset"
                      >
                        <Pencil size={15} strokeWidth={1.5} />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAsset(asset.id)}
                        className="rounded-md p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-red-400"
                        aria-label="Delete asset"
                      >
                        <Trash2 size={15} strokeWidth={1.5} />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Platform Investments */}
        <section className="rounded-xl border border-white/[0.06] bg-[#111113]">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.06] px-5 py-4">
            <div>
              <h2 className="text-sm font-medium text-zinc-100">Platform Investments</h2>
              <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                Overall Subtotal {formatCurrency(summary?.investments.subtotal ?? 0)}
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateInvestment}
              className="inline-flex items-center gap-1.5 rounded-lg bg-zinc-100 px-3 py-1.5 text-xs font-medium text-zinc-950 transition hover:bg-white"
            >
              <Plus size={15} strokeWidth={1.75} />
              <span>Add Investment</span>
            </button>
          </div>

          {investmentsByPlatform.length === 0 ? (
            <p className="py-10 text-center text-sm text-zinc-500">
              No investments tracked yet.
            </p>
          ) : (
            <div className="divide-y divide-white/[0.06]">
              {investmentsByPlatform.map((group) => (
                <div key={group.platform}>
                  <div className="flex items-center justify-between bg-white/[0.02] px-5 py-2.5 border-b border-white/[0.04]">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-medium text-zinc-200">{group.platform}</span>
                      <span className="text-[11px] text-zinc-500 tabular-nums">
                        {group.items.length} {group.items.length === 1 ? 'asset' : 'assets'}
                      </span>
                    </div>
                    <span className="text-xs font-medium text-zinc-200 tabular-nums">
                      {formatCurrency(group.subtotal)}
                    </span>
                  </div>

                  <div className="divide-y divide-white/[0.04]">
                    {group.items.map((inv) => {
                      const costBasis = inv.quantity * inv.averageCost;
                      const pnl = inv.currentValue - costBasis;
                      return (
                        <div
                          key={inv.id}
                          className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 transition hover:bg-white/[0.03]"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium text-zinc-100">
                                {inv.assetName}
                                {inv.ticker ? ` (${inv.ticker})` : ''}
                              </p>
                              <span className="rounded bg-white/[0.06] px-1.5 py-0.5 text-[10px] font-medium uppercase text-zinc-400">
                                {inv.assetType}
                              </span>
                            </div>
                            <p className="mt-0.5 text-xs text-zinc-500 tabular-nums">
                              {inv.quantity} units @ avg {formatCurrency(inv.averageCost)}
                            </p>
                          </div>
                          <div className="flex items-center gap-2">
                            <div className="mr-2 text-right tabular-nums">
                              <p className="text-sm font-medium text-zinc-100">
                                {formatCurrency(inv.currentValue)}
                              </p>
                              <p className="text-xs text-zinc-500">
                                {pnl >= 0 ? '+' : ''}
                                {formatCurrency(pnl)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => openEditInvestment(inv)}
                              className="rounded-md p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-zinc-100"
                              aria-label="Edit investment"
                            >
                              <Pencil size={15} strokeWidth={1.5} />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteInvestment(inv.id)}
                              className="rounded-md p-1.5 text-zinc-500 transition hover:bg-white/[0.06] hover:text-red-400"
                              aria-label="Delete investment"
                            >
                              <Trash2 size={15} strokeWidth={1.5} />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {/* Account / Card Modal */}
      <Modal
        open={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        title={editingAccount ? 'Edit Account / Card' : 'Add Account / Card'}
        subtitle="Store only the last 4 digits — never full card numbers or CVVs."
      >
        <form onSubmit={saveAccount} className="space-y-4">
          <div className="flex items-center gap-2 rounded-lg border border-white/[0.06] bg-white/[0.03] px-3 py-2 text-xs text-zinc-400">
            <ShieldCheck size={15} strokeWidth={1.5} className="shrink-0 text-emerald-400" />
            <span>Full card numbers &amp; CVVs are never collected or stored.</span>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">Nickname</label>
            <input
              type="text"
              required
              value={accountForm.nickname}
              onChange={(e) => setAccountForm({ ...accountForm, nickname: e.target.value })}
              placeholder="e.g. Everyday Checking"
              className={INPUT_CLASS}
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Bank / Issuer</label>
              <input
                type="text"
                required
                value={accountForm.bankName}
                onChange={(e) => setAccountForm({ ...accountForm, bankName: e.target.value })}
                placeholder="e.g. Chase"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Type</label>
              <SelectField
                value={accountForm.type}
                onChange={(e) =>
                  setAccountForm({ ...accountForm, type: e.target.value as AccountCardType })
                }
              >
                <option value="BANK">Bank Account</option>
                <option value="DEBIT">Debit Card</option>
                <option value="CREDIT">Credit Card</option>
              </SelectField>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Last 4 Digits (optional)
              </label>
              <input
                type="text"
                maxLength={4}
                pattern="\d{4}"
                value={accountForm.lastFour}
                onChange={(e) =>
                  setAccountForm({
                    ...accountForm,
                    lastFour: e.target.value.replace(/\D/g, '').slice(0, 4),
                  })
                }
                placeholder="4242"
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                {accountForm.type === 'CREDIT' ? 'Current Owed Balance' : 'Current Balance'}
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={accountForm.balance}
                onChange={(e) => setAccountForm({ ...accountForm, balance: e.target.value })}
                placeholder="5000"
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
          </div>
          {accountForm.type === 'CREDIT' && (
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Credit Limit</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={accountForm.creditLimit}
                onChange={(e) => setAccountForm({ ...accountForm, creditLimit: e.target.value })}
                placeholder="15000"
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAccountModalOpen(false)}
              className="rounded-lg px-3.5 py-2 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingAccount ? 'Save Changes' : 'Add Account'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Physical Asset Modal with Image Upload */}
      <Modal
        open={assetModalOpen}
        onClose={() => setAssetModalOpen(false)}
        title={editingAsset ? 'Edit Physical Asset' : 'Add Physical Asset'}
      >
        <form onSubmit={saveAsset} className="space-y-4">
          {/* Image Upload Dropzone */}
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">
              Asset Photo (optional · JPEG, PNG, WebP · max 5MB)
            </label>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                handleAssetImageFile(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            {assetPreviewUrl ? (
              <div className="flex items-center gap-3 rounded-lg border border-white/[0.08] bg-zinc-950 p-2.5">
                <img
                  src={assetPreviewUrl}
                  alt="Asset preview"
                  className="h-16 w-16 rounded-md object-cover border border-white/[0.06]"
                />
                <div className="flex flex-1 flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={uploadingImage}
                    className="inline-flex items-center gap-1.5 rounded-md border border-white/[0.08] bg-white/[0.04] px-2.5 py-1.5 text-xs font-medium text-zinc-200 transition hover:bg-white/[0.08]"
                  >
                    <Upload size={14} strokeWidth={1.5} />
                    <span>{uploadingImage ? 'Uploading...' : 'Replace'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setAssetForm((prev) => ({ ...prev, imageUrl: null }))}
                    className="inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-red-400"
                  >
                    <X size={14} strokeWidth={1.5} />
                    <span>Remove</span>
                  </button>
                </div>
              </div>
            ) : (
              <div
                onClick={() => fileInputRef.current?.click()}
                onDragOver={(e) => {
                  e.preventDefault();
                  setDragActive(true);
                }}
                onDragLeave={() => setDragActive(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setDragActive(false);
                  handleAssetImageFile(e.dataTransfer.files?.[0]);
                }}
                className={cn(
                  'flex cursor-pointer flex-col items-center justify-center rounded-lg border border-dashed px-4 py-5 text-center transition',
                  dragActive
                    ? 'border-white/30 bg-white/[0.05]'
                    : 'border-white/[0.1] bg-zinc-950 hover:border-white/[0.2] hover:bg-white/[0.02]',
                )}
              >
                <Upload size={16} strokeWidth={1.5} className="text-zinc-400" />
                <p className="mt-2 text-xs text-zinc-300">
                  {uploadingImage ? 'Uploading image...' : 'Click or drop an image to upload'}
                </p>
                <p className="mt-0.5 text-[11px] text-zinc-500">JPEG, PNG, or WebP up to 5MB</p>
              </div>
            )}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">Asset Name</label>
            <input
              type="text"
              required
              value={assetForm.name}
              onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })}
              placeholder="e.g. Watch, Gold Bullion, Vehicle"
              className={INPUT_CLASS}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">Category</label>
            <SelectField
              value={assetForm.category}
              onChange={(e) =>
                setAssetForm({ ...assetForm, category: e.target.value as AssetCategory })
              }
            >
              {ASSET_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </SelectField>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Purchase Value
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={assetForm.purchaseValue}
                onChange={(e) => setAssetForm({ ...assetForm, purchaseValue: e.target.value })}
                placeholder="4500"
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Current Estimated Value
              </label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={assetForm.currentValue}
                onChange={(e) => setAssetForm({ ...assetForm, currentValue: e.target.value })}
                placeholder="5200"
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-zinc-400">Notes (optional)</label>
            <textarea
              rows={3}
              value={assetForm.notes}
              onChange={(e) => setAssetForm({ ...assetForm, notes: e.target.value })}
              placeholder="Condition, serial number, storage location..."
              className={INPUT_CLASS}
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAssetModalOpen(false)}
              className="rounded-lg px-3.5 py-2 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || uploadingImage}
              className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingAsset ? 'Save Changes' : 'Add Asset'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Investment Modal */}
      <Modal
        open={investmentModalOpen}
        onClose={() => setInvestmentModalOpen(false)}
        title={editingInvestment ? 'Edit Investment' : 'Add Investment'}
      >
        <form onSubmit={saveInvestment} className="space-y-4">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">
                Platform / Broker
              </label>
              <input
                type="text"
                required
                value={investmentForm.platform}
                onChange={(e) => setInvestmentForm({ ...investmentForm, platform: e.target.value })}
                placeholder="e.g. Vanguard, Coinbase"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Asset Type</label>
              <SelectField
                value={investmentForm.assetType}
                onChange={(e) =>
                  setInvestmentForm({
                    ...investmentForm,
                    assetType: e.target.value as InvestmentType,
                  })
                }
              >
                {INVESTMENT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </SelectField>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Asset Name</label>
              <input
                type="text"
                required
                value={investmentForm.assetName}
                onChange={(e) =>
                  setInvestmentForm({ ...investmentForm, assetName: e.target.value })
                }
                placeholder="e.g. S&P 500 ETF"
                className={INPUT_CLASS}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Ticker</label>
              <input
                type="text"
                value={investmentForm.ticker}
                onChange={(e) => setInvestmentForm({ ...investmentForm, ticker: e.target.value })}
                placeholder="VOO"
                className={cn(INPUT_CLASS, 'uppercase')}
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Quantity</label>
              <input
                type="number"
                step="any"
                min="0"
                required
                value={investmentForm.quantity}
                onChange={(e) => setInvestmentForm({ ...investmentForm, quantity: e.target.value })}
                placeholder="25"
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Avg Cost</label>
              <input
                type="number"
                step="any"
                min="0"
                required
                value={investmentForm.averageCost}
                onChange={(e) =>
                  setInvestmentForm({ ...investmentForm, averageCost: e.target.value })
                }
                placeholder="420"
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-zinc-400">Current Value</label>
              <input
                type="number"
                step="0.01"
                min="0"
                required
                value={investmentForm.currentValue}
                onChange={(e) =>
                  setInvestmentForm({ ...investmentForm, currentValue: e.target.value })
                }
                placeholder="12500"
                className={cn(INPUT_CLASS, 'tabular-nums')}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInvestmentModalOpen(false)}
              className="rounded-lg px-3.5 py-2 text-xs font-medium text-zinc-400 transition hover:bg-white/[0.06] hover:text-zinc-100"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-zinc-100 px-4 py-2 text-xs font-medium text-zinc-950 transition hover:bg-white disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingInvestment ? 'Save Changes' : 'Add Investment'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
