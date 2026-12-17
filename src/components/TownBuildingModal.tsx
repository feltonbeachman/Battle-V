import React, { useEffect, useMemo, useState } from 'react';
import { GODS, GOD_LIST, TAVERN_FOOD_MENU, getItemDef } from '../game/content';
import { getGodIconUrl } from '../game/icons';
import { pickCounterChat } from '../game/lore';
import { canBuildingAcceptSales, getRankAdjustedShopPrice } from '../game/simulation';
import { getItemSellPrice } from '../game/town';
import type { GodId, HudSnapshot, ItemDef, RpActionKind, TownBuilding } from '../game/types';
import { getEquippedSlotLabel, isItemEquipped } from './ItemTooltip';
import { ShopItem3DPreview } from './ShopItem3DPreview';

interface TownBuildingModalProps {
  hud: HudSnapshot;
  building: TownBuilding;
  onClose: () => void;
  onBuyItem: (buildingId: string, itemId: string) => void;
  onSellItem?: (buildingId: string, itemId: string) => void;
  onRestAtTavern: (buildingId: string, feast: boolean) => void;
  onBuyTavernFood: (buildingId: string, foodId: string) => void;
  onPrayAtTemple: (buildingId: string) => void;
  onJoinGod: (godId: Exclude<GodId, 'none'>) => void;
  onCompleteCourierQuests: () => void;
  onRpAction: (action: RpActionKind, targetName: string) => string;
}

type ShopMode = 'buy' | 'sell' | 'service' | 'talk';

function compactStatLine(def: ItemDef): string {
  const parts: string[] = [];
  if (def.damage) parts.push(`DMG ${def.damage}`);
  if (def.acBonus) parts.push(`AC +${def.acBonus}`);
  if (def.shBonus) parts.push(`SH +${def.shBonus}`);
  if (def.evBonus) parts.push(`EV +${def.evBonus}`);
  if (def.mrBonus) parts.push(`MR +${def.mrBonus}`);
  if (def.strBonus) parts.push(`STR +${def.strBonus}`);
  if (def.intBonus) parts.push(`INT +${def.intBonus}`);
  if (def.dexBonus) parts.push(`DEX +${def.dexBonus}`);
  if (def.weaponBrand) parts.push(def.weaponBrand.toUpperCase());
  if (def.armourEgo) parts.push(def.armourEgo.toUpperCase());
  return parts.length > 0 ? parts.join('  ') : def.description;
}

export const TownBuildingModal: React.FC<TownBuildingModalProps> = ({
  hud,
  building,
  onClose,
  onBuyItem,
  onSellItem,
  onRestAtTavern,
  onBuyTavernFood,
  onPrayAtTemple,
  onJoinGod,
}) => {
  const isTavern = building.shopKind === 'tavern' || building.kind === 'tavern';
  const isTemple = building.shopKind === 'temple' || building.kind === 'temple';
  const canSell = canBuildingAcceptSales(building) && Boolean(onSellItem);
  const hasStock = building.stock.length > 0;

  const [mode, setMode] = useState<ShopMode>(
    hasStock ? 'buy' : canSell ? 'sell' : isTavern || isTemple ? 'service' : 'talk',
  );
  const [selectedIdx, setSelectedIdx] = useState(0);
  const [chatStep, setChatStep] = useState(0);
  const [chatLine, setChatLine] = useState<string>(
    building.rumor || `${building.keeperName} eyes your gear in silence.`,
  );

  const buyRows = useMemo(() => {
    return building.stock
      .filter((s) => s.stock > 0)
      .map((s) => {
        const def = getItemDef(s.itemId);
        const price = getRankAdjustedShopPrice(s.price, hud.rank);
        const owned = hud.inventory.find((e) => e.itemId === s.itemId)?.quantity ?? 0;
        return { itemId: s.itemId, def, price, stock: s.stock, owned };
      })
      .filter((r): r is NonNullable<typeof r> & { def: ItemDef } => Boolean(r.def));
  }, [building.stock, hud.rank, hud.inventory]);

  const sellRows = useMemo(() => {
    if (!canSell) return [];
    return hud.inventory
      .filter((e) => e.quantity > 0)
      .map((e) => {
        const def = getItemDef(e.itemId);
        if (!def) return null;
        return {
          itemId: e.itemId,
          def,
          price: getItemSellPrice(e.itemId),
          quantity: e.quantity,
        };
      })
      .filter((r): r is NonNullable<typeof r> => r !== null);
  }, [canSell, hud.inventory]);

  const templeGods = useMemo(() => {
    if (building.templeGodId && GODS[building.templeGodId]) {
      return [GODS[building.templeGodId]];
    }
    return GOD_LIST.slice(0, 6);
  }, [building.templeGodId]);

  const [selectedGodId, setSelectedGodId] = useState<Exclude<GodId, 'none'> | null>(
    templeGods[0]?.id ?? null,
  );

  useEffect(() => {
    setSelectedGodId(templeGods[0]?.id ?? null);
  }, [building.id, templeGods]);

  const previewGod = useMemo(() => {
    if (!isTemple || mode !== 'service') return null;
    if (selectedGodId && GODS[selectedGodId]) return GODS[selectedGodId];
    return templeGods[0] ?? null;
  }, [isTemple, mode, selectedGodId, templeGods]);

  const activeBuy = mode === 'buy' ? buyRows[Math.min(selectedIdx, Math.max(0, buyRows.length - 1))] : null;
  const activeSell =
    canSell && mode === 'sell'
      ? sellRows[Math.min(selectedIdx, Math.max(0, sellRows.length - 1))]
      : null;
  const previewDef = activeBuy?.def ?? activeSell?.def ?? null;

  return (
    <div
      data-testid="town-building-modal"
      className="fixed inset-0 z-40 flex flex-col justify-between p-5 sm:p-8 select-none"
      style={{ backgroundColor: 'rgba(6, 7, 10, 0.34)' }}
      onClick={onClose}
    >
      {/* TOP BAR: Exact King's Field III BUY/MODE top-left + GOLD/QTY top-right (3D keeper visible in center!) */}
      <div
        className="mx-auto flex w-full max-w-[920px] items-start justify-between gap-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-col gap-1.5">
          <div className="flex flex-wrap gap-1.5">
            {hasStock && (
              <button
                type="button"
                onClick={() => {
                  setMode('buy');
                  setSelectedIdx(0);
                }}
                className={`kf-btn kf-tall px-5 py-1.5 text-[28px] tracking-[0.12em] uppercase cursor-pointer ${
                  mode === 'buy' ? 'kf-btn-active' : ''
                }`}
              >
                BUY
              </button>
            )}
            {canSell && (
              <button
                type="button"
                data-testid="shop-sell-tab"
                onClick={() => {
                  setMode('sell');
                  setSelectedIdx(0);
                }}
                className={`kf-btn kf-tall px-5 py-1.5 text-[28px] tracking-[0.12em] uppercase cursor-pointer ${
                  mode === 'sell' ? 'kf-btn-active' : ''
                }`}
              >
                SELL
              </button>
            )}
            {(isTavern || isTemple) && (
              <button
                type="button"
                onClick={() => setMode('service')}
                className={`kf-btn kf-tall px-5 py-1.5 text-[28px] tracking-[0.12em] uppercase cursor-pointer ${
                  mode === 'service' ? 'kf-btn-active' : ''
                }`}
              >
                {isTavern ? 'INN & FOOD' : 'ALTAR'}
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                setMode('talk');
                const next = chatStep + 1;
                setChatStep(next);
                setChatLine(
                  pickCounterChat(
                    building.shopKind ?? 'general',
                    hud.worldSeed + next * 31,
                  ),
                );
              }}
              className={`kf-btn kf-tall px-5 py-1.5 text-[28px] tracking-[0.12em] uppercase cursor-pointer ${
                mode === 'talk' ? 'kf-btn-active' : ''
              }`}
            >
              TALK
            </button>
          </div>
        </div>

        {/* Top-Right GOLD & QTY boxes matching KF3 screenshot 111 */}
        <div className="flex flex-col gap-1.5 min-w-[250px]">
          <div className="kf-window kf-tall flex items-baseline justify-between px-4 py-1 text-[31px] tracking-[0.1em] text-[#f0f3f7] kf-text-shadow">
            <span>GOLD</span>
            <span>{hud.gold}G</span>
          </div>
          {previewDef && (
            <div className="kf-window kf-tall flex items-baseline justify-between px-4 py-1 text-[27px] tracking-[0.1em] text-[#dce3ec] kf-text-shadow">
              <span>OWNED</span>
              <span>
                x {activeBuy ? activeBuy.owned : activeSell ? activeSell.quantity : 0}
              </span>
            </div>
          )}
        </div>
      </div>

      {/* CENTER: Floating item preview, centered dialogue, OR Temple Deity Benefits panel */}
      <div
        className="mx-auto my-auto flex w-full max-w-[820px] flex-col items-center justify-center text-center"
        onClick={(e) => e.stopPropagation()}
      >
        {mode === 'talk' ? (
          <div>
            <div className="kf-tall text-[30px] tracking-[0.16em] uppercase text-[#c4d0e6] kf-text-shadow mb-3">
              {building.keeperName}
            </div>
            <p className="kf-dialogue-text text-[26px]">{chatLine}</p>
          </div>
        ) : previewGod ? (
          <div
            data-testid="temple-god-benefits"
            className="kf-window-solid w-full text-left px-5 py-4 text-[#dce4ee] max-h-[430px] overflow-y-auto"
          >
            <div className="flex items-center justify-between gap-3 pb-2.5 border-b border-white/20">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={getGodIconUrl(previewGod.id)}
                  alt={previewGod.name}
                  className="w-12 h-12 shrink-0 object-contain pixel-canvas"
                />
                <div className="min-w-0">
                  <div className="flex flex-wrap items-baseline gap-2.5">
                    <span
                      className="kf-tall text-[32px] leading-none uppercase kf-text-shadow"
                      style={{ color: previewGod.color }}
                    >
                      {previewGod.name}
                    </span>
                    <span className="kf-pixel text-base uppercase text-[#b8c4d4]">
                      {previewGod.title}
                    </span>
                  </div>
                  <div className="kf-pixel text-sm text-[#9fb0c4] mt-0.5">
                    PIETY: {previewGod.pietySourceText}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                {previewGod.forbidsSpells && (
                  <span className="kf-pixel px-2 py-0.5 text-sm uppercase bg-[#2a1519] border border-[#ef4444]/60 text-[#fca5a5]">
                    NO SPELLS
                  </span>
                )}
                <span className="kf-pixel px-2 py-0.5 text-sm uppercase bg-[#1a2230] border border-white/20 text-[#d0dbea]">
                  {hud.godId === previewGod.id ? 'SWORN' : previewGod.category}
                </span>
              </div>
            </div>

            <div className="mt-2.5 p-2.5 bg-[#151a22] border border-white/15 kf-pixel text-base text-[#e6edf5] leading-snug">
              <span className="text-[#facc15] uppercase mr-2">BLESSING:</span>
              {previewGod.passiveText}
            </div>

            <div className="mt-2.5 grid grid-cols-1 sm:grid-cols-2 gap-2">
              {previewGod.abilities.map((ab) => (
                <div key={ab.id} className="p-2.5 bg-[#141920] border border-white/15">
                  <div className="flex items-center justify-between kf-tall text-xl leading-none text-[#f1f5f9]">
                    <span>{ab.name}</span>
                    <span className="kf-pixel text-sm text-[#86efac]">{ab.minStars}★</span>
                  </div>
                  <p className="kf-pixel text-sm text-[#b4c1d1] mt-1 leading-snug">
                    {ab.description}
                  </p>
                </div>
              ))}
            </div>

            {hud.godId !== 'none' && hud.godId !== previewGod.id && (
              <div className="mt-2.5 kf-pixel text-sm uppercase text-[#fca5a5]">
                Abandoning {GODS[hud.godId].name} incurs divine wrath.
              </div>
            )}
          </div>
        ) : previewDef && (mode === 'buy' || (canSell && mode === 'sell')) ? (
          <div className="flex flex-col items-center">
            <ShopItem3DPreview
              itemId={previewDef.id}
              className="w-[340px] h-[230px]"
            />
            <div className="kf-dialogue-text mt-1 text-[22px] max-w-[600px]">
              {compactStatLine(previewDef)}
            </div>
          </div>
        ) : null}
      </div>

      {/* BOTTOM: Exact King's Field III Translucent Stone Item/Service List + Footer */}
      <div
        className="mx-auto w-full max-w-[920px]"
        onClick={(e) => e.stopPropagation()}
      >
        {mode === 'buy' && (
          <div className="kf-window-solid max-h-[225px] overflow-y-auto px-3 py-2">
            {buyRows.length === 0 ? (
              <div className="kf-tall py-4 text-center text-[26px] text-[#c4ccd6]">
                NO STOCK REMAINING
              </div>
            ) : (
              buyRows.map((row, idx) => {
                const selected = idx === selectedIdx;
                const canAfford = hud.gold >= row.price;
                return (
                  <button
                    key={row.itemId}
                    type="button"
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => {
                      setSelectedIdx(idx);
                      if (canAfford) onBuyItem(building.id, row.itemId);
                    }}
                    className={`kf-tall flex w-full items-center justify-between px-3 py-1 text-left text-[28px] tracking-[0.08em] uppercase cursor-pointer ${
                      selected ? 'kf-row-selected' : 'kf-row'
                    } ${canAfford ? '' : 'opacity-55'}`}
                  >
                    <span className="truncate pr-4">{row.def.name}</span>
                    <span className="flex shrink-0 items-center gap-6 tabular-nums">
                      <span>{row.price}G</span>
                      <span className="w-[54px] text-right text-[#c5cfd9]">x {row.stock}</span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}

        {mode === 'sell' && canSell && onSellItem && (
          <div className="kf-window-solid max-h-[215px] overflow-y-auto px-3 py-2">
            {sellRows.length === 0 ? (
              <div className="kf-tall py-4 text-center text-[22px] text-[#c4ccd6]">
                PACK IS EMPTY
              </div>
            ) : (
              sellRows.map((row, idx) => {
                const selected = idx === selectedIdx;
                const worn = isItemEquipped(hud.equipment, row.itemId);
                const slotTag = getEquippedSlotLabel(hud.equipment, row.itemId);
                const cannotSellLastEquipped = worn && row.quantity <= 1;
                return (
                  <button
                    key={row.itemId}
                    type="button"
                    data-testid={`pawn-sell-row-${row.itemId}`}
                    data-equipped={worn ? 'true' : 'false'}
                    disabled={cannotSellLastEquipped}
                    onMouseEnter={() => setSelectedIdx(idx)}
                    onClick={() => {
                      setSelectedIdx(idx);
                      if (!cannotSellLastEquipped) {
                        onSellItem(building.id, row.itemId);
                      }
                    }}
                    className={`kf-tall flex w-full items-center justify-between px-3 py-1 text-left text-[24px] tracking-[0.08em] uppercase ${
                      selected ? 'kf-row-selected' : 'kf-row'
                    } ${cannotSellLastEquipped ? 'opacity-65 cursor-not-allowed' : 'cursor-pointer'}`}
                  >
                    <span className="flex items-center gap-2.5 min-w-0 pr-4">
                      <span className="truncate">{row.def.name}</span>
                      {worn && (
                        <span
                          data-testid={`pawn-equipped-badge-${row.itemId}`}
                          className="kf-pixel shrink-0 px-1.5 py-0.5 text-[13px] leading-none uppercase bg-[#1b2e21] text-[#86efac] border border-[#4ade80]/60"
                        >
                          EQUIPPED{slotTag ? ` · ${slotTag}` : ''}
                        </span>
                      )}
                    </span>
                    <span className="flex shrink-0 items-center gap-6 tabular-nums">
                      <span className={cannotSellLastEquipped ? 'text-[#86efac]' : ''}>
                        {cannotSellLastEquipped ? 'WORN' : `+${row.price}G`}
                      </span>
                      <span className="w-[54px] text-right text-[#c5cfd9]">x {row.quantity}</span>
                    </span>
                  </button>
                );
              })
            )}
          </div>
        )}

        {mode === 'service' && isTavern && (
          <div className="kf-window-solid max-h-[220px] overflow-y-auto px-3 py-2">
            <button
              type="button"
              onClick={() => onRestAtTavern(building.id, false)}
              className="kf-row kf-tall flex w-full items-center justify-between px-3 py-1 text-[24px] tracking-[0.08em] uppercase cursor-pointer"
            >
              <span>RENT ROOM (REST &amp; REFILL MP)</span>
              <span>15G</span>
            </button>
            <button
              type="button"
              onClick={() => onRestAtTavern(building.id, true)}
              className="kf-row kf-tall flex w-full items-center justify-between px-3 py-1 text-[24px] tracking-[0.08em] uppercase cursor-pointer"
            >
              <span>HEARTY FEAST &amp; BED</span>
              <span>35G</span>
            </button>
            {TAVERN_FOOD_MENU.map((food) => (
              <button
                key={food.id}
                type="button"
                onClick={() => onBuyTavernFood(building.id, food.id)}
                className="kf-row kf-tall flex w-full items-center justify-between px-3 py-1 text-[24px] tracking-[0.08em] uppercase cursor-pointer"
              >
                <span>{food.name}</span>
                <span>{food.price}G</span>
              </button>
            ))}
          </div>
        )}

        {mode === 'service' && isTemple && (
          <div className="kf-window-solid max-h-[220px] overflow-y-auto px-3 py-2">
            <button
              type="button"
              onClick={() => onPrayAtTemple(building.id)}
              className="kf-row kf-tall flex w-full items-center justify-between px-3 py-1 text-[24px] tracking-[0.08em] uppercase cursor-pointer"
            >
              <span>TEMPLE HEALING &amp; PURIFICATION</span>
              <span>25G</span>
            </button>
            {templeGods.map((god) => {
              const isWorshipped = hud.godId === god.id;
              const isSelected = previewGod?.id === god.id;
              return (
                <button
                  key={god.id}
                  type="button"
                  onMouseEnter={() => setSelectedGodId(god.id)}
                  onFocus={() => setSelectedGodId(god.id)}
                  onClick={() => {
                    setSelectedGodId(god.id);
                    onJoinGod(god.id);
                  }}
                  className={`kf-tall flex w-full items-center justify-between px-3 py-1 text-[24px] tracking-[0.08em] uppercase cursor-pointer ${
                    isWorshipped || isSelected ? 'kf-row-selected' : 'kf-row'
                  }`}
                >
                  <span>WORSHIP {god.name}</span>
                  <span className="text-[18px] text-[#c4d0e6]">
                    {isWorshipped ? 'SWORN' : god.title}
                  </span>
                </button>
              );
            })}
          </div>
        )}

        {/* KF3 Footer */}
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
