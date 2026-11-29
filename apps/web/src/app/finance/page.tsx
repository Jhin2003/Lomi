'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CreditCard,
  Gem,
  Pencil,
  Plus,
  ShieldCheck,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { AppShell } from '@/components/layout/app-shell';
import { Modal } from '@/components/ui/modal';
import { useAuth } from '@/context/auth-context';
import { ApiError, financeApi } from '@/lib/api';
import type {
  AccountCard,
  AccountCardType,
  AssetCategory,
  FinanceSummary,
  Investment,
  InvestmentType,
  PhysicalAsset,
} from '@/lib/types';
import { cn, formatCurrency } from '@/lib/utils';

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

  // Asset Modal
  const [assetModalOpen, setAssetModalOpen] = useState(false);
  const [editingAsset, setEditingAsset] = useState<PhysicalAsset | null>(null);
  const [assetForm, setAssetForm] = useState({
    name: '',
    category: 'CASH' as AssetCategory,
    purchaseValue: '',
    currentValue: '',
    notes: '',
  });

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
    setAssetForm({ name: '', category: 'CASH', purchaseValue: '', currentValue: '', notes: '' });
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
    });
    setAssetModalOpen(true);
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

  return (
    <AppShell>
      <div className="space-y-6">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wider text-indigo-400">
            Personal Finance
          </p>
          <h1 className="mt-1 text-2xl font-bold text-white sm:text-3xl">Finance & Net Worth</h1>
        </div>

        {error && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-300">
            {error}
          </div>
        )}

        {/* Summary Header */}
        <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="rounded-2xl border border-indigo-500/30 bg-gradient-to-br from-indigo-950/80 to-surface-900 p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-indigo-300">
              <Wallet className="h-4 w-4" />
              <span>Total Net Worth</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-white">
              {loading ? '—' : formatCurrency(summary?.totalNetWorth ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-400">Auto-calculated across all categories</p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-surface-900 p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-sky-400">
              <CreditCard className="h-4 w-4" />
              <span>Accounts / Cards Subtotal</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-white">
              {loading ? '—' : formatCurrency(summary?.accountsCards.subtotal ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              Cash/Debit {formatCurrency((summary?.accountsCards.bankBalance ?? 0) + (summary?.accountsCards.debitBalance ?? 0))} · Credit{' '}
              {formatCurrency(summary?.accountsCards.creditBalance ?? 0)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-surface-900 p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
              <Gem className="h-4 w-4" />
              <span>Physical Assets Subtotal</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-white">
              {loading ? '—' : formatCurrency(summary?.physicalAssets.subtotal ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {summary?.physicalAssets.count ?? 0} assets · Cost{' '}
              {formatCurrency(summary?.physicalAssets.purchaseTotal ?? 0)}
            </p>
          </div>

          <div className="rounded-2xl border border-slate-800 bg-surface-900 p-5">
            <div className="flex items-center gap-2 text-xs font-medium text-violet-400">
              <TrendingUp className="h-4 w-4" />
              <span>Investments Subtotal</span>
            </div>
            <p className="mt-2 text-2xl font-bold text-white">
              {loading ? '—' : formatCurrency(summary?.investments.subtotal ?? 0)}
            </p>
            <p className="mt-1 text-xs text-slate-400">
              {summary?.investments.count ?? 0} holdings · {summary?.investments.byPlatform.length ?? 0} platforms
            </p>
          </div>
        </section>

        {/* 1. Bank Accounts & Cards */}
        <section className="rounded-2xl border border-slate-800 bg-surface-900 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-white">Bank Accounts & Cards</h2>
              <p className="text-xs text-slate-400">
                Subtotal: <strong className="text-sky-300">{formatCurrency(summary?.accountsCards.subtotal ?? 0)}</strong>{' '}
                · Only last 4 digits stored for security
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateAccount}
              className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-500"
            >
              <Plus className="h-4 w-4" />
              <span>Add Account / Card</span>
            </button>
          </div>

          {accounts.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No bank accounts or cards tracked yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-800/80">
              {accounts.map((acc) => {
                const utilization =
                  acc.type === 'CREDIT' && acc.creditLimit && acc.creditLimit > 0
                    ? Math.round((acc.balance / acc.creditLimit) * 100)
                    : null;
                return (
                  <div
                    key={acc.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-white">{acc.nickname}</p>
                        <span
                          className={cn(
                            'rounded-md px-2 py-0.5 text-[10px] font-semibold uppercase',
                            acc.type === 'BANK' && 'bg-sky-500/15 text-sky-300',
                            acc.type === 'DEBIT' && 'bg-emerald-500/15 text-emerald-300',
                            acc.type === 'CREDIT' && 'bg-amber-500/15 text-amber-300',
                          )}
                        >
                          {acc.type}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        {acc.bankName}
                        {acc.lastFour ? ` · •••• ${acc.lastFour}` : ''}
                        {acc.type === 'CREDIT' && acc.creditLimit !== null
                          ? ` · Limit ${formatCurrency(acc.creditLimit)} (${utilization ?? 0}% used)`
                          : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <p
                        className={cn(
                          'text-sm font-semibold',
                          acc.type === 'CREDIT' ? 'text-amber-300' : 'text-white',
                        )}
                      >
                        {acc.type === 'CREDIT' ? `-${formatCurrency(acc.balance)}` : formatCurrency(acc.balance)}
                      </p>
                      <button
                        type="button"
                        onClick={() => openEditAccount(acc)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                        aria-label="Edit account"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAccount(acc.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                        aria-label="Delete account"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 2. Physical Assets */}
        <section className="rounded-2xl border border-slate-800 bg-surface-900 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-white">Physical Assets</h2>
              <p className="text-xs text-slate-400">
                Estimated Value Subtotal:{' '}
                <strong className="text-emerald-300">
                  {formatCurrency(summary?.physicalAssets.subtotal ?? 0)}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateAsset}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-emerald-500"
            >
              <Plus className="h-4 w-4" />
              <span>Add Physical Asset</span>
            </button>
          </div>

          {assets.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No physical assets tracked yet.
            </p>
          ) : (
            <div className="mt-4 divide-y divide-slate-800/80">
              {assets.map((asset) => {
                const delta = asset.currentValue - asset.purchaseValue;
                return (
                  <div
                    key={asset.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-3.5"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <p className="text-sm font-semibold text-white">{asset.name}</p>
                        <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-emerald-300">
                          {ASSET_CATEGORY_LABELS[asset.category]}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-slate-400">
                        Purchase: {formatCurrency(asset.purchaseValue)}
                        {asset.notes ? ` · ${asset.notes}` : ''}
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <p className="text-sm font-semibold text-white">
                          {formatCurrency(asset.currentValue)}
                        </p>
                        <p
                          className={cn(
                            'text-xs',
                            delta >= 0 ? 'text-emerald-400' : 'text-red-400',
                          )}
                        >
                          {delta >= 0 ? '+' : ''}
                          {formatCurrency(delta)}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => openEditAsset(asset)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <Pencil className="h-4 w-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteAsset(asset.id)}
                        className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* 3. Platform Investments */}
        <section className="rounded-2xl border border-slate-800 bg-surface-900 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="text-lg font-semibold text-white">Platform Investments</h2>
              <p className="text-xs text-slate-400">
                Overall Investments Subtotal:{' '}
                <strong className="text-violet-300">
                  {formatCurrency(summary?.investments.subtotal ?? 0)}
                </strong>
              </p>
            </div>
            <button
              type="button"
              onClick={openCreateInvestment}
              className="inline-flex items-center gap-1.5 rounded-xl bg-violet-600 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-violet-500"
            >
              <Plus className="h-4 w-4" />
              <span>Add Investment</span>
            </button>
          </div>

          {investmentsByPlatform.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">
              No investments tracked yet.
            </p>
          ) : (
            <div className="mt-5 space-y-5">
              {investmentsByPlatform.map((group) => (
                <div
                  key={group.platform}
                  className="rounded-xl border border-slate-800 bg-surface-950/50 p-4"
                >
                  <div className="mb-3 flex items-center justify-between border-b border-slate-800/80 pb-2.5">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-white">{group.platform}</span>
                      <span className="rounded-md bg-slate-800 px-2 py-0.5 text-[11px] text-slate-400">
                        {group.items.length} {group.items.length === 1 ? 'asset' : 'assets'}
                      </span>
                    </div>
                    <span className="text-sm font-semibold text-violet-300">
                      {formatCurrency(group.subtotal)}
                    </span>
                  </div>

                  <div className="divide-y divide-slate-800/60">
                    {group.items.map((inv) => {
                      const costBasis = inv.quantity * inv.averageCost;
                      const pnl = inv.currentValue - costBasis;
                      return (
                        <div
                          key={inv.id}
                          className="flex flex-wrap items-center justify-between gap-3 py-2.5"
                        >
                          <div>
                            <div className="flex items-center gap-2">
                              <p className="text-sm font-medium text-white">
                                {inv.assetName}
                                {inv.ticker ? ` (${inv.ticker})` : ''}
                              </p>
                              <span className="rounded-md bg-violet-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-violet-300">
                                {inv.assetType}
                              </span>
                            </div>
                            <p className="text-xs text-slate-400">
                              {inv.quantity} units @ avg {formatCurrency(inv.averageCost)}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <div className="text-right">
                              <p className="text-sm font-semibold text-white">
                                {formatCurrency(inv.currentValue)}
                              </p>
                              <p
                                className={cn(
                                  'text-xs',
                                  pnl >= 0 ? 'text-emerald-400' : 'text-red-400',
                                )}
                              >
                                {pnl >= 0 ? '+' : ''}
                                {formatCurrency(pnl)}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() => openEditInvestment(inv)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteInvestment(inv.id)}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-500/10 hover:text-red-400"
                            >
                              <Trash2 className="h-4 w-4" />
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
        subtitle="Only enter the last 4 digits — never store full card numbers or CVVs."
      >
        <form onSubmit={saveAccount} className="space-y-4">
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/20 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-300">
            <ShieldCheck className="h-4 w-4 shrink-0" />
            <span>Sensitive card numbers &amp; CVVs are never collected or stored.</span>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Nickname</label>
            <input
              type="text"
              required
              value={accountForm.nickname}
              onChange={(e) => setAccountForm({ ...accountForm, nickname: e.target.value })}
              placeholder="e.g. Everyday Checking"
              className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Bank / Issuer</label>
              <input
                type="text"
                required
                value={accountForm.bankName}
                onChange={(e) => setAccountForm({ ...accountForm, bankName: e.target.value })}
                placeholder="e.g. Chase"
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Type</label>
              <select
                value={accountForm.type}
                onChange={(e) =>
                  setAccountForm({ ...accountForm, type: e.target.value as AccountCardType })
                }
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                <option value="BANK">Bank Account</option>
                <option value="DEBIT">Debit Card</option>
                <option value="CREDIT">Credit Card</option>
              </select>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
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
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                {accountForm.type === 'CREDIT' ? 'Current Owed Balance' : 'Current Balance'}
              </label>
              <input
                type="number"
                step="0.01"
                required
                value={accountForm.balance}
                onChange={(e) => setAccountForm({ ...accountForm, balance: e.target.value })}
                placeholder="5000"
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          {accountForm.type === 'CREDIT' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Credit Limit</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={accountForm.creditLimit}
                onChange={(e) => setAccountForm({ ...accountForm, creditLimit: e.target.value })}
                placeholder="15000"
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          )}
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAccountModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-500 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingAccount ? 'Save Changes' : 'Add Account'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Physical Asset Modal */}
      <Modal
        open={assetModalOpen}
        onClose={() => setAssetModalOpen(false)}
        title={editingAsset ? 'Edit Physical Asset' : 'Add Physical Asset'}
      >
        <form onSubmit={saveAsset} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Asset Name</label>
            <input
              type="text"
              required
              value={assetForm.name}
              onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })}
              placeholder="e.g. Gold Bullion / Watch / Vehicle"
              className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Category</label>
            <select
              value={assetForm.category}
              onChange={(e) =>
                setAssetForm({ ...assetForm, category: e.target.value as AssetCategory })
              }
              className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            >
              {ASSET_CATEGORIES.map((c) => (
                <option key={c.value} value={c.value}>
                  {c.label}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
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
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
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
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Notes (optional)</label>
            <textarea
              rows={3}
              value={assetForm.notes}
              onChange={(e) => setAssetForm({ ...assetForm, notes: e.target.value })}
              placeholder="Condition, serial number, storage location..."
              className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAssetModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60"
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
              <label className="mb-1 block text-xs font-medium text-slate-300">
                Platform / Broker
              </label>
              <input
                type="text"
                required
                value={investmentForm.platform}
                onChange={(e) => setInvestmentForm({ ...investmentForm, platform: e.target.value })}
                placeholder="e.g. Vanguard, Coinbase"
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Asset Type</label>
              <select
                value={investmentForm.assetType}
                onChange={(e) =>
                  setInvestmentForm({
                    ...investmentForm,
                    assetType: e.target.value as InvestmentType,
                  })
                }
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              >
                {INVESTMENT_TYPES.map((t) => (
                  <option key={t.value} value={t.value}>
                    {t.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div className="col-span-2">
              <label className="mb-1 block text-xs font-medium text-slate-300">Asset Name</label>
              <input
                type="text"
                required
                value={investmentForm.assetName}
                onChange={(e) =>
                  setInvestmentForm({ ...investmentForm, assetName: e.target.value })
                }
                placeholder="e.g. S&P 500 ETF"
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Ticker</label>
              <input
                type="text"
                value={investmentForm.ticker}
                onChange={(e) => setInvestmentForm({ ...investmentForm, ticker: e.target.value })}
                placeholder="VOO"
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm uppercase text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="grid grid-cols-3 gap-3">
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Quantity</label>
              <input
                type="number"
                step="any"
                min="0"
                required
                value={investmentForm.quantity}
                onChange={(e) => setInvestmentForm({ ...investmentForm, quantity: e.target.value })}
                placeholder="25"
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Avg Cost</label>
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
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">Current Value</label>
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
                className="w-full rounded-xl border border-slate-700 bg-surface-950 px-3.5 py-2 text-sm text-white focus:border-indigo-500 focus:outline-none"
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setInvestmentModalOpen(false)}
              className="rounded-xl px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-violet-600 px-4 py-2 text-xs font-semibold text-white hover:bg-violet-500 disabled:opacity-60"
            >
              {saving ? 'Saving...' : editingInvestment ? 'Save Changes' : 'Add Investment'}
            </button>
          </div>
        </form>
      </Modal>
    </AppShell>
  );
}
