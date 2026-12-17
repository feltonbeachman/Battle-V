import React, { useMemo, useState } from 'react';
import {
  ARMOUR_EGO_META,
  TALISMAN_FORM_META,
  WEAPON_BRAND_META,
  getItemDef,
} from '../game/content';
import { getTomeSpellIds } from '../game/simulation';
import type { DungeonBazaarVault, HudSnapshot, ItemDef } from '../game/types';
import { isItemEquipped } from './ItemTooltip';
import { ShopItem3DPreview } from './ShopItem3DPreview';

interface DungeonBazaarModalProps {
  hud: HudSnapshot;
  bazaar: DungeonBazaarVault;
  onBuyItem: (itemId: string) => void;
  onClose: () => void;
}

function compactBazaarStatLine(def: ItemDef): string {
  const parts: string[] = [];
  if (def.damage) parts.push(`DMG ${def.damage}`);
  if (def.acBonus) parts.push(`AC +${def.acBonus}`);
  if (def.shBonus) parts.push(`SH +${def.shBonus}`);
  if (def.evBonus) parts.push(`EV ${def.evBonus > 0 ? `+${def.evBonus}` : def.evBonus}`);
  if (def.mrBonus) parts.push(`MR +${def.mrBonus}`);
  if (def.strBonus) parts.push(`STR +${def.strBonus}`);
  if (def.intBonus) parts.push(`INT +${def.intBonus}`);
  if (def.dexBonus) parts.push(`DEX +${def.dexBonus}`);
  if (def.weaponBrand && WEAPON_BRAND_META[def.weaponBrand]) {
    parts.push(WEAPON_BRAND_META[def.weaponBrand].label.toUpperCase());
  }
  if (def.armourEgo && ARMOUR_EGO_META[def.armourEgo]) {
    parts.push(ARMOUR_EGO_META[def.armourEgo].label.toUpperCase());
  }
  if (def.talismanForm && TALISMAN_FORM_META[def.talismanForm]) {
    parts.push(TALISMAN_FORM_META[def.talismanForm].name.toUpperCase());
  }
  if (def.category === 'tome') {
    const ids = getTomeSpellIds(def);
    if (ids.length > 0) parts.push(`${ids.length} SPELL${ids.length > 1 ? 'S' : ''}`);
  }
  return parts.length > 0 ? parts.join('  ') : def.description;
}

export const DungeonBazaarModal: React.FC<DungeonBazaarModalProps> = ({
  hud,
  bazaar,
  onBuyItem,
  onClose,
}) => {
  const [selectedIdx, setSelectedIdx] = useState(0);

  const buyRows = useMemo(
    () =>
      bazaar.stock
        .filter((entry) => entry.stock > 0)
        .map((entry) => {
          const def = getItemDef(entry.itemId);
          const owned = hud.inventory.find((e) => e.itemId === entry.itemId)?.quantity ?? 0;
          return {
            itemId: entry.itemId,
            def,
            price: entry.price,
            stock: entry.stock,
            owned,
          };
        })
        .filter((x): x is NonNullable<typeof x> & { def: ItemDef } => Boolean(x.def)),
    [bazaar.stock, hud.inventory],
  );

  const activeBuy =
    buyRows[Math.min(selectedIdx, Math.max(0, buyRows.length - 1))] ?? null;
  const previewDef = activeBuy?.def ?? null;

  return (
    <div
      data-testid="dungeon-bazaar-modal"
      className="fixed inset-0 z-50 flex flex-col justify-between p-5 sm:p-8 select-none"
      style={{ backgroundColor: 'rgba(6, 7, 10, 0.34)' }}
      onClick={onClose}
    >
      {/* TOP BAR: Exact same King's Field III shop layout as Town Shops */}
      <div
        className="mx-auto flex w-full max-w-[920px] items-start justify-between gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              className="kf-btn kf-btn-active kf-tall px-5 py-1.5 text-[28px] tracking-[0.12em] uppercase cursor-default"
            >
              BUY
            </button>
          </div>
        </div>

        {/* Top-Right GOLD & OWNED boxes matching Town Shop */}
        <div className="flex flex-col gap-1.5 min-w-[250px]">
          <div className="kf-window kf-tall flex items-baseline justify-between px-4 py-1 text-[31px] tracking-[0.1em] text-[#f0f3f7] kf-text-shadow">
            <span>GOLD</span>
            <span>{hud.gold}G</span>
          </div>
          {previewDef && (
            <div className="kf-window kf-tall flex items-baseline justify-between px-4 py-1 text-[27px] tracking-[0.1em] text-[#dce3ec] kf-text-shadow">
              <span>OWNED</span>
              <span>x {activeBuy ? activeBuy.owned : 0}</span>
            </div>
          )}
        </div>
      </div>

      {/* CENTER: Floating rotating 3D item preview + compact stat line */}
      <div
        className="mx-auto my-auto flex w-full max-w-[820px] flex-col items-center justify-center text-center"
        onClick={(e) => e.stopPropagation()}
      >
        {previewDef && (
          <div className="flex flex-col items-center">
            <ShopItem3DPreview
              itemId={previewDef.id}
              className="w-[340px] h-[230px]"
            />
            <div className="kf-dialogue-text mt-1 text-[22px] max-w-[600px]">
              {compactBazaarStatLine(previewDef)}
            </div>
          </div>
        )}
      </div>

      {/* BOTTOM: Exact same translucent stone item list + KF3 Footer as Town Shops */}
      <div
        className="mx-auto w-full max-w-[920px]"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="kf-window-solid max-h-[225px] overflow-y-auto px-3 py-2">
          {buyRows.length === 0 ? (
            <div className="kf-tall py-4 text-center text-[26px] text-[#c4ccd6]">
              NO STOCK REMAINING
            </div>
          ) : (
            buyRows.map((row, idx) => {
              const selected = idx === selectedIdx;
              const canAfford = hud.gold >= row.price;
              const worn = isItemEquipped(hud.equipment, row.itemId);
              return (
                <button
                  key={row.itemId}
                  type="button"
                  onMouseEnter={() => setSelectedIdx(idx)}
                  onClick={() => {
                    setSelectedIdx(idx);
                    if (canAfford) onBuyItem(row.itemId);
                  }}
                  className={`kf-tall flex w-full items-center justify-between px-3 py-1 text-left text-[28px] tracking-[0.08em] uppercase cursor-pointer ${
                    selected ? 'kf-row-selected' : 'kf-row'
                  } ${canAfford ? '' : 'opacity-55'}`}
                >
                  <span className="flex items-center gap-2.5 min-w-0 pr-4">
                    <span className="truncate">{row.def.name}</span>
                    {worn && (
                      <span className="kf-pixel shrink-0 px-1.5 py-0.5 text-[13px] leading-none uppercase bg-[#1b2e21] text-[#86efac] border border-[#4ade80]/60">
                        EQUIPPED
                      </span>
                    )}
                  </span>
                  <span className="flex shrink-0 items-center gap-6 tabular-nums">
                    <span>{row.price}G</span>
                    <span className="w-[54px] text-right text-[#c5cfd9]">x {row.stock}</span>
                  </span>
                </button>
              );
            })
          )}
        </div>

        <div className="mt-2.5 flex items-center justify-center gap-8 kf-tall text-[22px] tracking-[0.14em] uppercase text-[#eef2f6] kf-text-shadow">
          <span>[CLICK] SELECT</span>
          <button
            type="button"
            onClick={onClose}
            className="cursor-pointer hover:text-white"
          >
            [ESC] RETURN
          </button>
        </div>
      </div>
    </div>
  );
};
