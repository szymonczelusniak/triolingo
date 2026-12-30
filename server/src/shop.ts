import type { PrismaClient } from '@prisma/client';
import {
  DEFAULT_EQUIPPED_COSMETICS,
  SHOP_CATALOG,
  type EquippedCosmeticsDTO,
  type ShopActionResponseDTO,
  type ShopCategory,
  type ShopItemDTO,
  type ShopOverviewResponseDTO,
} from '@triolingo/shared';
import { safeJsonParse } from './services.js';

export function parseEquippedCosmetics(raw: string | null | undefined): EquippedCosmeticsDTO {
  const parsed = safeJsonParse<Partial<EquippedCosmeticsDTO>>(raw, {});
  return {
    frame: parsed.frame ?? DEFAULT_EQUIPPED_COSMETICS.frame,
    theme: parsed.theme ?? DEFAULT_EQUIPPED_COSMETICS.theme,
    brush: parsed.brush ?? DEFAULT_EQUIPPED_COSMETICS.brush,
    title: parsed.title ?? DEFAULT_EQUIPPED_COSMETICS.title,
    accent: parsed.accent ?? DEFAULT_EQUIPPED_COSMETICS.accent,
  };
}

function buildShopItems(ownedIds: Set<string>, equipped: EquippedCosmeticsDTO): ShopItemDTO[] {
  return SHOP_CATALOG.map((item) => {
    const owned = Boolean(item.defaultOwned) || ownedIds.has(item.id);
    const isEquipped = equipped[item.category] === item.id;
    return {
      ...item,
      owned,
      equipped: isEquipped,
    };
  });
}

export async function getShopOverview(
  db: PrismaClient,
  userId: string
): Promise<ShopOverviewResponseDTO> {
  const [user, purchases] = await Promise.all([
    db.userProfile.findUniqueOrThrow({ where: { id: userId } }),
    db.shopPurchase.findMany({ where: { userId } }),
  ]);

  const ownedIds = new Set(purchases.map((p) => p.itemId));
  const equipped = parseEquippedCosmetics(user.equippedCosmeticsJson);
  const xpBalance = Math.max(0, user.totalXp - user.xpSpent);

  return {
    totalXp: user.totalXp,
    xpSpent: user.xpSpent,
    xpBalance,
    equipped,
    items: buildShopItems(ownedIds, equipped),
  };
}

export async function purchaseShopItem(
  db: PrismaClient,
  userId: string,
  itemId: string
): Promise<{ ok: true; data: ShopActionResponseDTO } | { ok: false; status: number; error: string }> {
  const item = SHOP_CATALOG.find((c) => c.id === itemId);
  if (!item) {
    return { ok: false, status: 404, error: 'Cosmetic item not found' };
  }

  return db.$transaction(async (tx) => {
    const user = await tx.userProfile.findUniqueOrThrow({ where: { id: userId } });
    const existing = await tx.shopPurchase.findUnique({
      where: { userId_itemId: { userId, itemId } },
    });

    if (item.defaultOwned || existing) {
      return { ok: false, status: 409, error: 'Item is already owned' };
    }

    const spendable = Math.max(0, user.totalXp - user.xpSpent);
    if (spendable < item.costXp) {
      return {
        ok: false,
        status: 400,
        error: `Not enough spendable XP (need ${item.costXp} XP, have ${spendable} XP).`,
      };
    }

    await tx.shopPurchase.create({
      data: {
        userId,
        itemId: item.id,
        costXp: item.costXp,
      },
    });

    const updatedUser = await tx.userProfile.update({
      where: { id: userId },
      data: { xpSpent: { increment: item.costXp } },
    });

    const purchases = await tx.shopPurchase.findMany({ where: { userId } });
    const ownedIds = new Set(purchases.map((p) => p.itemId));
    const equipped = parseEquippedCosmetics(updatedUser.equippedCosmeticsJson);

    return {
      ok: true,
      data: {
        totalXp: updatedUser.totalXp,
        xpSpent: updatedUser.xpSpent,
        xpBalance: Math.max(0, updatedUser.totalXp - updatedUser.xpSpent),
        equipped,
        items: buildShopItems(ownedIds, equipped),
      },
    };
  });
}

export async function equipShopItem(
  db: PrismaClient,
  userId: string,
  category: ShopCategory,
  itemId: string | null
): Promise<{ ok: true; data: ShopActionResponseDTO } | { ok: false; status: number; error: string }> {
  const [user, purchases] = await Promise.all([
    db.userProfile.findUniqueOrThrow({ where: { id: userId } }),
    db.shopPurchase.findMany({ where: { userId } }),
  ]);

  const ownedIds = new Set(purchases.map((p) => p.itemId));
  const equipped = parseEquippedCosmetics(user.equippedCosmeticsJson);

  if (itemId === null) {
    if (category === 'title' || category === 'accent') {
      equipped[category] = null;
    } else {
      equipped[category] = DEFAULT_EQUIPPED_COSMETICS[category];
    }
  } else {
    const item = SHOP_CATALOG.find((c) => c.id === itemId);
    if (!item || item.category !== category) {
      return { ok: false, status: 400, error: 'Item does not match requested category' };
    }
    const owned = Boolean(item.defaultOwned) || ownedIds.has(item.id);
    if (!owned) {
      return { ok: false, status: 403, error: 'Purchase this cosmetic before equipping it' };
    }
    equipped[category] = item.id;
  }

  const updated = await db.userProfile.update({
    where: { id: userId },
    data: { equippedCosmeticsJson: JSON.stringify(equipped) },
  });

  return {
    ok: true,
    data: {
      totalXp: updated.totalXp,
      xpSpent: updated.xpSpent,
      xpBalance: Math.max(0, updated.totalXp - updated.xpSpent),
      equipped,
      items: buildShopItems(ownedIds, equipped),
    },
  };
}
