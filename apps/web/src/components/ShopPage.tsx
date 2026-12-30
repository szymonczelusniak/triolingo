import React, { useCallback, useEffect, useState } from 'react';
import { Check, Coins, ShoppingBag } from 'lucide-react';
import {
  SHOP_CATEGORIES,
  type EquippedCosmeticsDTO,
  type ShopCategory,
  type ShopOverviewResponseDTO,
} from '@triolingo/shared';
import { api } from '../lib/api';

interface ShopPageProps {
  onCosmeticsChanged?: (equipped: EquippedCosmeticsDTO) => void;
}

const CATEGORY_LABELS: Record<ShopCategory | 'all', string> = {
  all: 'All',
  frame: 'Avatar Frames',
  theme: 'Paper Themes',
  brush: 'Hangul Brushes',
  title: 'Profile Titles',
  accent: 'Game Accents',
};

export const ShopPage: React.FC<ShopPageProps> = ({ onCosmeticsChanged }) => {
  const [data, setData] = useState<ShopOverviewResponseDTO | null>(null);
  const [category, setCategory] = useState<ShopCategory | 'all'>('all');
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<{ kind: 'ok' | 'err'; text: string } | null>(null);

  const loadShop = useCallback(async () => {
    setLoading(true);
    try {
      const overview = await api.getShop();
      setData(overview);
      onCosmeticsChanged?.(overview.equipped);
    } catch (err) {
      setNotice({
        kind: 'err',
        text: err instanceof Error ? err.message : 'Could not load cosmetic shop.',
      });
    } finally {
      setLoading(false);
    }
  }, [onCosmeticsChanged]);

  useEffect(() => {
    void loadShop();
  }, [loadShop]);

  const handlePurchase = async (itemId: string) => {
    setBusyId(itemId);
    setNotice(null);
    try {
      const next = await api.purchaseShopItem(itemId);
      setData(next);
      onCosmeticsChanged?.(next.equipped);
      setNotice({ kind: 'ok', text: 'Cosmetic unlocked and added to your collection.' });
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Purchase failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const handleEquip = async (cat: ShopCategory, itemId: string | null) => {
    setBusyId(itemId ?? cat);
    setNotice(null);
    try {
      const next = await api.equipShopItem(cat, itemId);
      setData(next);
      onCosmeticsChanged?.(next.equipped);
      setNotice({ kind: 'ok', text: itemId ? 'Cosmetic equipped.' : 'Unequipped cosmetic.' });
    } catch (err) {
      setNotice({ kind: 'err', text: err instanceof Error ? err.message : 'Equip failed.' });
    } finally {
      setBusyId(null);
    }
  };

  const visibleItems = (data?.items ?? []).filter(
    (item) => category === 'all' || item.category === category
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
        <div>
          <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--text-primary)] flex items-center gap-2">
            <ShoppingBag className="w-6 h-6 text-[var(--accent-indigo)]" aria-hidden="true" />
            <span>XP Cosmetic Shop</span>
          </h1>
          <p className="text-sm text-[var(--text-secondary)] mt-1">
            Spend earned XP on Korean-inspired frames, paper tints, Hangul brush styles, and titles. Lifetime XP stays untouched.
          </p>
        </div>

        <div className="editorial-card px-4 py-2.5 flex items-center gap-3">
          <Coins className="w-4 h-4 text-[var(--accent-ochre)]" aria-hidden="true" />
          <div className="text-right leading-tight">
            <p className="font-mono-num text-lg font-bold text-[var(--text-primary)]">
              {data ? data.xpBalance : 0} XP
            </p>
            <p className="font-mono-num text-[11px] text-[var(--text-secondary)]">
              Spendable ({data?.xpSpent ?? 0} spent)
            </p>
          </div>
        </div>
      </div>

      {notice && (
        <div
          role="status"
          className={`px-4 py-2.5 rounded-lg border text-xs font-medium ${
            notice.kind === 'ok'
              ? 'border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] text-[var(--accent-jade)]'
              : 'border-[var(--accent-coral)] bg-[var(--accent-coral-soft)] text-[var(--accent-coral)]'
          }`}
        >
          {notice.text}
        </div>
      )}

      <div className="flex flex-wrap gap-1.5" role="tablist" aria-label="Shop categories">
        {(['all', ...SHOP_CATEGORIES] as const).map((cat) => (
          <button
            key={cat}
            type="button"
            role="tab"
            aria-selected={category === cat}
            onClick={() => setCategory(cat)}
            className={`min-h-[40px] px-3.5 rounded-lg border text-xs font-semibold transition ${
              category === cat
                ? 'border-[var(--accent-indigo)] bg-[var(--accent-indigo-fill)] text-white'
                : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
            }`}
          >
            {CATEGORY_LABELS[cat]}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="editorial-card p-8 text-sm text-[var(--text-secondary)] text-center">
          Loading Korean cosmetic catalog...
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {visibleItems.map((item) => {
            const canAfford = (data?.xpBalance ?? 0) >= item.costXp;
            const busy = busyId === item.id;
            return (
              <div
                key={item.id}
                className={`editorial-card p-5 flex flex-col justify-between gap-4 ${
                  item.equipped ? 'border-[var(--accent-indigo)]' : ''
                }`}
              >
                <div className="space-y-3">
                  {/* Live preview block */}
                  <div className="h-20 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] flex items-center justify-center">
                    {item.category === 'frame' ? (
                      <div
                        className="w-12 h-12 rounded-lg bg-[var(--bg-surface)] flex items-center justify-center font-bold text-sm text-[var(--text-primary)]"
                        style={{ border: `3px solid ${item.previewValue}` }}
                      >
                        KO
                      </div>
                    ) : item.category === 'theme' ? (
                      <div
                        className="w-full h-full rounded-lg flex items-center justify-center text-xs font-semibold text-[#141413]"
                        style={{ backgroundColor: item.previewValue }}
                      >
                        Paper Preview
                      </div>
                    ) : item.category === 'brush' ? (
                      <span
                        className="font-hangul text-4xl font-bold"
                        style={{ color: item.previewValue }}
                      >
                        한
                      </span>
                    ) : item.category === 'title' ? (
                      <span className="px-3 py-1 rounded border border-[var(--accent-indigo)]/40 bg-[var(--accent-indigo-soft)] text-[var(--accent-indigo)] font-hangul text-sm font-semibold">
                        {item.previewValue}
                      </span>
                    ) : (
                      <div
                        className="w-10 h-10 rounded-full border-4"
                        style={{ borderColor: item.previewValue }}
                      />
                    )}
                  </div>

                  <div>
                    <div className="flex items-start justify-between gap-2">
                      <h2 className="font-display text-sm font-bold text-[var(--text-primary)]">
                        {item.name}
                      </h2>
                      <span className="font-hangul text-xs text-[var(--text-secondary)]">
                        {item.koreanName}
                      </span>
                    </div>
                    <p className="text-xs text-[var(--text-secondary)] mt-1">
                      {item.description}
                    </p>
                  </div>
                </div>

                <div className="flex items-center justify-between gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <span className="font-mono-num text-xs font-semibold text-[var(--accent-ochre)]">
                    {item.owned ? 'Owned' : `${item.costXp} XP`}
                  </span>

                  {!item.owned ? (
                    <button
                      type="button"
                      disabled={!canAfford || busy}
                      onClick={() => void handlePurchase(item.id)}
                      className="min-h-[40px] px-4 rounded-lg bg-[var(--accent-indigo-fill)] text-white text-xs font-semibold disabled:opacity-40"
                    >
                      {busy ? 'Buying...' : canAfford ? 'Buy' : 'Need XP'}
                    </button>
                  ) : item.equipped ? (
                    <button
                      type="button"
                      disabled={busy || (item.category !== 'title' && item.category !== 'accent')}
                      onClick={() => void handleEquip(item.category, null)}
                      className="min-h-[40px] px-3.5 rounded-lg border border-[var(--accent-jade)] bg-[var(--accent-jade-soft)] text-[var(--accent-jade)] text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-80"
                    >
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Equipped</span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void handleEquip(item.category, item.id)}
                      className="min-h-[40px] px-4 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] text-[var(--text-primary)] text-xs font-semibold hover:border-[var(--accent-indigo)]"
                    >
                      Equip
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
