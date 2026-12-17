import { getItemDef, SPELLS } from './content';
import type { HudSnapshot, SpellCircle } from './types';

const SPELL_CIRCLES: SpellCircle[] = [1, 2, 3, 4, 5, 6, 7];

export function sumSpellPool(pool: Record<SpellCircle, number> | undefined): number {
  if (!pool) return 0;
  let total = 0;
  for (const c of SPELL_CIRCLES) {
    total += Math.max(0, Math.floor(pool[c] ?? 0));
  }
  return total;
}

export interface ActiveBoundHudDisplay {
  kind: 'item' | 'spell' | 'none';
  id: string | null;
  label: string;
  countText: string;
  pct: number;
  showBar: boolean;
  barGradient: string;
}

/**
 * Resolves what `[E]` is currently bound to for the top-left HUD box & Inventory drawer.
 * When the player binds a quick-use item (e.g., Heal Wounds potion or scroll), `[E]` uses that
 * item first, so the HUD must display that bound item's name and stock instead of the fallback spell!
 */
export function resolveActiveBoundAction(
  hud: Pick<
    HudSnapshot,
    'equipment' | 'inventory' | 'knownSpells' | 'spellSlots' | 'maxSpellSlots'
  >,
): ActiveBoundHudDisplay {
  const boundItemId = hud.equipment.equippedQuickItemId ?? null;
  if (boundItemId) {
    const def = getItemDef(boundItemId);
    const invEntry = hud.inventory.find((e) => e.itemId === boundItemId);
    const qty = Math.max(0, Math.floor(invEntry?.quantity ?? 0));
    if (def) {
      return {
        kind: 'item',
        id: def.id,
        label: def.name.toUpperCase(),
        countText: `x${qty}`,
        pct: 0,
        showBar: false,
        barGradient: 'none',
      };
    }
  }

  const activeSpellId = hud.equipment.equippedSpellId ?? hud.knownSpells[0] ?? null;
  const activeSpell = activeSpellId ? SPELLS[activeSpellId] : null;
  if (activeSpell) {
    const curCasts = Math.max(0, Math.floor(hud.spellSlots[activeSpell.circle] ?? 0));
    const maxCasts = Math.max(0, Math.floor(hud.maxSpellSlots[activeSpell.circle] ?? 0));
    const pct = maxCasts > 0 ? Math.max(0, Math.min(100, (curCasts / maxCasts) * 100)) : 0;
    return {
      kind: 'spell',
      id: activeSpell.id,
      label: activeSpell.name.toUpperCase(),
      countText: maxCasts > 0 ? `${curCasts}/${maxCasts}` : '0/0',
      pct,
      showBar: true,
      barGradient: 'linear-gradient(180deg, #5672e0 0%, #2f3fa8 100%)',
    };
  }

  const curPool = sumSpellPool(hud.spellSlots);
  const maxPool = sumSpellPool(hud.maxSpellSlots);
  return {
    kind: 'none',
    id: null,
    label: 'NO SPELL',
    countText: maxPool > 0 ? `${curPool}/${maxPool}` : '0/0',
    pct: maxPool > 0 ? Math.max(0, Math.min(100, (curPool / maxPool) * 100)) : 0,
    showBar: true,
    barGradient: 'linear-gradient(180deg, #5672e0 0%, #2f3fa8 100%)',
  };
}
