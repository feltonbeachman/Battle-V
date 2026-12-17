import {
  CASTLE_COURTIER_LINES,
  CASTLE_JESTER_JESTS,
  CASTLE_RULER_GREETINGS,
  DARK_UNDERCURRENT_RUMORS,
  pickCounterChat,
} from './lore';
import type {
  BuildingInteriorKind,
  DaggerfallQuest,
  TavernLayout,
  TavernObstacle,
  TavernPatron,
  TownBuilding,
  TownNpcRole,
  WorldSettlement,
} from './types';
import { generateFinalAscentQuest, generateNpcName, generateRoyalQuestForRuler } from './world';

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return h >>> 0;
}

const TAVERN_PATRON_LINES = [
  ...DARK_UNDERCURRENT_RUMORS.slice(0, 5),
  'The ale tastes of wet iron and fond memories. Sit by the hearth before the damp takes your boots.',
  'My uncle went into a marbled barrow carrying three cheeses and came back speaking exclusively in bells.',
  'Listen closely to the floorboards — this inn was built from timbers salvaged off a weeping barge.',
  'I saw a stray cat walk out of the guildhall with a silver key in its teeth. Nobody dared stop it.',
  'Do not linger too long in any dungeon floor. Xyrathok counts every footstep in the dark.',
];

const SHOP_BROWSER_LINES = [
  ...DARK_UNDERCURRENT_RUMORS.slice(5, 9),
  'Checking the balance on these blades — a dull edge is an invitation to tragedy.',
  'Prices rose two coppers after the last caravan saw a giant eye over the pasture.',
  'If you find a ring of willpower in the barrows, wear it. Hexes ruin a fine afternoon.',
  'Stock up on arrows and scrolls of blinking before heading deep. Pride never outran a swarm.',
];

const TEMPLE_SUPPLICANT_LINES = [
  'Step softly beneath the arches. Even the marble listens when a traveler speaks plainly.',
  'Light a candle for those who marched down the stone steps and never came back up.',
  'The High Priest says the gods answer deeds more readily than flattery.',
  'Whether you pledge to Varkhal or walk unsworn, a quiet moment in the sanctuary steadies the heart.',
];

const GUILD_KNIGHT_LINES = [
  'Our war-table maps have been redrawn four times this season — whole barrows keep surfacing.',
  'Keep your shield arm up and your spells ready. Glory is mostly surviving what should have killed you.',
  'We drink to the fallen, sharpen our steel, and leave a chair open for whoever returns next.',
  'Speak with the guildmaster outside if you want an active contract — the deeper vaults pay richly.',
];

const RESIDENT_LINES = [
  'Come in out of the wind, traveler! Mind the rug — I swept it twice and it still looks melancholic.',
  'Make yourself at home by the hearth. Not many adventurers bother knocking on honest doors anymore.',
  'My grandmother built this cottage with her own two hands and swore at the sky every Tuesday.',
  'Tea is nearly warm, though the kettle has been sighing softly since noon. How fares the road?',
  'If you spot a stray dog or tabby down our lane, give them a scratch behind the ears for me.',
  'We are simple folk here — we mend wool, bake rye loaves, and try not to look directly at weird skies.',
];

const PATRON_TITLES = [
  'Weary Halberdier',
  'Off-Duty Watchman',
  'Wandering Bard',
  'Salt-Road Peddler',
  'Retired Cartographer',
  'Weeping Scribe',
  'Lantern Maker',
  'Pilgrim of the North',
  'Guild Scout',
  'Clockmaker',
];

const CUSTOMER_TITLES = [
  'Townsfolk Shopper',
  'Caravan Guard',
  'Apprentice Scribe',
  'Mercenary',
  'Local Baker',
  'Traveling Herbalist',
];

const RESIDENT_TITLES = [
  'Homeowner',
  'Town Weaver',
  'Retired Mason',
  'Hearthkeeper',
  'Candle-Maker',
  'Woodcarver',
];

export function resolveBuildingInteriorKind(building: TownBuilding): BuildingInteriorKind {
  if (building.kind === 'castle') return 'castle';
  if (building.shopKind === 'tavern' || building.kind === 'tavern') return 'tavern';
  if (building.shopKind === 'armoury' || building.kind === 'armoury') return 'armoury';
  if (building.shopKind === 'alchemist' || building.kind === 'alchemist') return 'apothecary';
  if (building.shopKind === 'arcane' || building.kind === 'arcane') return 'arcane';
  if (building.shopKind === 'general') return 'general';
  if (building.shopKind === 'pawn' || building.kind === 'pawn') return 'pawn';
  if (building.shopKind === 'temple' || building.kind === 'temple') return 'temple';
  if (building.shopKind === 'guild' || building.kind === 'guild') return 'guildhall';
  return 'house';
}

function makeObstacle(
  id: string,
  kind: TavernObstacle['kind'],
  x: number,
  z: number,
  halfW: number,
  halfD: number,
  height: number,
  facing?: 'N' | 'S' | 'E' | 'W',
): TavernObstacle {
  return {
    id,
    kind,
    x,
    z,
    halfW,
    halfD,
    minX: x - halfW,
    maxX: x + halfW,
    minZ: z - halfD,
    maxZ: z + halfD,
    height,
    facing,
  };
}

/**
 * Generates a fully walkable, furnished 3D interior for ANY town building:
 * Taverns, Blacksmiths/Armouries, Arcane Emporiums, Apothecaries, General Stores,
 * Temples, Guildhalls, and Townhouses/Cottages!
 */
export function generateTavernLayout(
  building: TownBuilding,
  settlement: WorldSettlement,
  worldSeed = 1996,
  playerXl = 1,
  existingActiveQuests: DaggerfallQuest[] = [],
  completedQuestIds: Set<string> = new Set(),
  questsCompleted = 0,
  offerFinalAscent = false,
  worldRank?: number,
): TavernLayout {
  const seed = hashStr(`${settlement.id}:${building.id}:${building.label}`);
  const rng = mulberry32(seed);
  const interiorKind = resolveBuildingInteriorKind(building);
  const usedNames = new Set<string>([building.keeperName.split(' ')[0]]);

  let halfW = 9.0;
  let halfD = 7.0;
  let ceilingH = 4.6;
  let hearthPos = { x: -7.8, y: 0, z: -0.6 };
  let barPos = { x: 0.6, z: -4.1 };
  let interiorVariant = 0;
  let interiorStyleName = 'Timber Hall';
  let wallTheme: TavernLayout['wallTheme'] = 'wood';
  let rugColorHex: number | undefined;
  const obstacles: TavernObstacle[] = [];
  const patrons: TavernPatron[] = [];

  const keeperGender: 'male' | 'female' =
    building.keeperGender ?? (rng() < 0.5 ? 'female' : 'male');

  const femaleBase = Math.floor(rng() * 6);
  const maleBase = Math.floor(rng() * 6);
  let femaleIdx = 0;
  let maleIdx = 0;

  const nextPatronVariant = (gender: 'male' | 'female'): number =>
    gender === 'female' ? 6 + ((femaleBase + femaleIdx++) % 6) : (maleBase + maleIdx++) % 6;

  const pushKeeper = (
    role: TavernPatron['role'],
    roleLabel: string,
    spriteRole: TownNpcRole,
    x: number,
    z: number,
    line: string,
  ) => {
    patrons.push({
      id: `int_keeper_${seed.toString(36)}`,
      name: building.keeperName,
      gender: keeperGender,
      role,
      roleLabel,
      isInnkeeper: true,
      spriteRole,
      variant: 0,
      x,
      y: 0,
      z,
      facingYaw: 0,
      chatter: line,
      line,
      animPhase: 0.4,
      weeping: false,
    });
  };

  const pushVisitor = (
    idx: number,
    role: TavernPatron['role'],
    titles: string[],
    lines: string[],
    x: number,
    z: number,
    weeping = false,
  ) => {
    const pGender: 'male' | 'female' = idx % 2 === 0 ? 'female' : 'male';
    const lineText = lines[(Math.floor(rng() * lines.length) + idx) % lines.length];
    const roleLabel = titles[(Math.floor(rng() * titles.length) + idx) % titles.length];
    patrons.push({
      id: `int_visitor_${seed.toString(36)}_${idx}`,
      name: generateNpcName(rng, pGender, usedNames),
      gender: pGender,
      role,
      roleLabel,
      isInnkeeper: false,
      variant: nextPatronVariant(pGender),
      x: x + (rng() - 0.5) * 0.28,
      y: 0,
      z: z + (rng() - 0.5) * 0.28,
      facingYaw: rng() * Math.PI * 2,
      chatter: lineText,
      line: lineText,
      animPhase: rng() * Math.PI * 2,
      weeping,
    });
  };

  if (interiorKind === 'tavern') {
    interiorVariant = Math.abs(seed >>> 3) % 3;
    if (interiorVariant === 0) {
      interiorStyleName = 'Hearthside Common Room';
      wallTheme = 'wood';
      rugColorHex = 0x99322c;
      halfW = 9.0;
      halfD = 7.0;
      ceilingH = 4.6;
      hearthPos = { x: -7.8, y: 0, z: -0.6 };
      barPos = { x: 1.0, z: -4.2 };
      obstacles.push(
        makeObstacle('bar_counter', 'bar', 1.0, -4.2, 4.4, 0.72, 1.15),
        makeObstacle('kegs_ne', 'barrel', 7.4, -5.4, 1.1, 1.4, 1.4),
        makeObstacle('hearth_west', 'hearth', -8.1, -0.6, 1.05, 2.3, 3.2),
        makeObstacle('table_sw', 'table', -4.4, 3.1, 1.45, 1.05, 0.9),
        makeObstacle('table_nw', 'table', -4.6, -3.2, 1.35, 0.95, 0.9),
        makeObstacle('table_se', 'table', 4.5, 2.8, 1.5, 1.1, 0.9),
        makeObstacle('table_e', 'table', 5.4, -0.8, 1.3, 0.95, 0.9),
        makeObstacle('pillar_w', 'pillar', -3.2, -0.2, 0.42, 0.42, 4.6),
        makeObstacle('pillar_e', 'pillar', 2.6, -0.2, 0.42, 0.42, 4.6),
      );
      pushKeeper('innkeeper', 'Innkeeper', 'innkeeper', 1.0, -5.55, pickCounterChat('tavern', seed));
      const spots = [
        { x: -2.2, z: -1.4 },
        { x: -6.1, z: 0.6 },
        { x: -4.2, z: 1.5 },
        { x: 4.3, z: 1.1 },
        { x: 4.2, z: -1.6 },
      ];
      for (let i = 0; i < 4 + (rng() < 0.5 ? 1 : 0); i++) {
        pushVisitor(i, 'patron', PATRON_TITLES, TAVERN_PATRON_LINES, spots[i].x, spots[i].z, i % 3 === 0);
      }
    } else if (interiorVariant === 1) {
      interiorStyleName = 'Long-Hall Alehouse';
      wallTheme = 'plaster';
      rugColorHex = 0x5c4228;
      halfW = 10.0;
      halfD = 6.4;
      ceilingH = 4.9;
      hearthPos = { x: 8.8, y: 0, z: -0.4 };
      barPos = { x: -4.8, z: -3.8 };
      obstacles.push(
        makeObstacle('bar_counter', 'bar', -4.8, -3.8, 3.8, 0.72, 1.15),
        makeObstacle('kegs_nw', 'barrel', -8.4, -5.0, 1.0, 1.2, 1.4),
        makeObstacle('hearth_east', 'hearth', 9.0, -0.4, 1.05, 2.4, 3.4),
        makeObstacle('feast_table_w', 'table', -3.8, 2.0, 2.3, 0.95, 0.9),
        makeObstacle('feast_table_e', 'table', 3.4, 2.0, 2.3, 0.95, 0.9),
        makeObstacle('feast_table_n', 'table', 3.8, -2.8, 1.9, 0.95, 0.9),
        makeObstacle('pillar_c1', 'pillar', 0.0, -1.8, 0.45, 0.45, 4.9),
        makeObstacle('pillar_c2', 'pillar', 0.0, 2.4, 0.45, 0.45, 4.9),
      );
      pushKeeper('innkeeper', 'Innkeeper', 'innkeeper', -4.8, -5.1, pickCounterChat('tavern', seed));
      const spots = [
        { x: -2.0, z: -0.9 },
        { x: 6.4, z: -0.8 },
        { x: 3.4, z: 0.4 },
        { x: -3.8, z: 0.4 },
        { x: 4.8, z: -1.6 },
      ];
      for (let i = 0; i < 4 + (rng() < 0.5 ? 1 : 0); i++) {
        pushVisitor(i, 'patron', PATRON_TITLES, TAVERN_PATRON_LINES, spots[i].x, spots[i].z, i % 3 === 1);
      }
    } else {
      interiorStyleName = 'Vaulted Cellar Taproom';
      wallTheme = 'stone';
      rugColorHex = 0x6e2e46;
      halfW = 8.4;
      halfD = 7.8;
      ceilingH = 4.3;
      hearthPos = { x: 0, y: 0, z: -6.8 };
      barPos = { x: 0, z: -4.4 };
      obstacles.push(
        makeObstacle('bar_counter', 'bar', 0, -4.4, 4.2, 0.72, 1.15),
        makeObstacle('kegs_w', 'barrel', -7.2, -5.6, 1.05, 1.6, 1.45),
        makeObstacle('kegs_e', 'barrel', 7.2, -5.6, 1.05, 1.6, 1.45),
        makeObstacle('table_sw', 'table', -4.8, 2.8, 1.4, 1.1, 0.9),
        makeObstacle('table_se', 'table', 4.8, 2.8, 1.4, 1.1, 0.9),
        makeObstacle('table_mw', 'table', -5.2, -1.0, 1.35, 1.0, 0.9),
        makeObstacle('table_me', 'table', 5.2, -1.0, 1.35, 1.0, 0.9),
        makeObstacle('pillar_nw', 'pillar', -2.6, -1.6, 0.46, 0.46, 4.3),
        makeObstacle('pillar_ne', 'pillar', 2.6, -1.6, 0.46, 0.46, 4.3),
        makeObstacle('pillar_sw', 'pillar', -2.6, 3.0, 0.46, 0.46, 4.3),
        makeObstacle('pillar_se', 'pillar', 2.6, 3.0, 0.46, 0.46, 4.3),
      );
      pushKeeper('innkeeper', 'Innkeeper', 'innkeeper', 0, -5.7, pickCounterChat('tavern', seed));
      const spots = [
        { x: -2.2, z: -1.5 },
        { x: 2.4, z: -1.5 },
        { x: -4.4, z: 0.9 },
        { x: 4.4, z: 0.9 },
        { x: 0, z: 1.4 },
      ];
      for (let i = 0; i < 4 + (rng() < 0.5 ? 1 : 0); i++) {
        pushVisitor(i, 'patron', PATRON_TITLES, TAVERN_PATRON_LINES, spots[i].x, spots[i].z, i === 2);
      }
    }
  } else if (interiorKind === 'armoury') {
    interiorVariant = Math.abs(seed >>> 3) % 2;
    const mirror = interiorVariant === 1 ? -1 : 1;
    interiorStyleName = interiorVariant === 0 ? 'Ironworks Smithy' : 'War-Master Arsenal';
    wallTheme = interiorVariant === 0 ? 'stone' : 'obsidian';
    rugColorHex = interiorVariant === 0 ? 0x7c3424 : 0x4b535e;
    halfW = interiorVariant === 0 ? 8.0 : 8.6;
    halfD = interiorVariant === 0 ? 6.2 : 6.6;
    ceilingH = 4.4;
    hearthPos = { x: -6.9 * mirror, y: 0, z: -1.4 };
    barPos = { x: 0.6 * mirror, z: -3.5 };
    obstacles.push(
      makeObstacle('smith_counter', 'bar', 0.6 * mirror, -3.5, 3.6, 0.68, 1.12),
      makeObstacle('forge_side', 'forge', -7.0 * mirror, -1.4, 1.0, 2.1, 3.0),
      makeObstacle('anvil_side', 'anvil', -4.4 * mirror, -1.0, 0.72, 0.72, 1.0),
      makeObstacle('rack_far_n', 'rack', 6.8 * mirror, -1.5, 0.75, 2.1, 2.4),
      makeObstacle('rack_far_s', 'rack', 6.8 * mirror, 2.5, 0.75, 1.8, 2.4),
      makeObstacle('rack_near', 'rack', -5.4 * mirror, 3.2, 1.5, 0.75, 2.2),
      makeObstacle('quench_barrel', 'barrel', -4.2 * mirror, -3.5, 0.75, 0.75, 1.15),
    );
    pushKeeper('shopkeeper', 'Master Smith', 'merchant', 0.6 * mirror, -4.75, pickCounterChat('armoury', seed));
    pushVisitor(0, 'patron', CUSTOMER_TITLES, SHOP_BROWSER_LINES, 4.4 * mirror, 0.4);
    pushVisitor(1, 'patron', CUSTOMER_TITLES, SHOP_BROWSER_LINES, -2.2 * mirror, 2.2);
  } else if (interiorKind === 'arcane') {
    interiorVariant = Math.abs(seed >>> 3) % 2;
    interiorStyleName = interiorVariant === 0 ? 'Astral Scriptorium' : 'Veiled Observatory';
    wallTheme = interiorVariant === 0 ? 'marble' : 'obsidian';
    rugColorHex = interiorVariant === 0 ? 0x524294 : 0x2c6878;
    halfW = interiorVariant === 0 ? 8.2 : 8.8;
    halfD = interiorVariant === 0 ? 6.4 : 7.0;
    ceilingH = interiorVariant === 0 ? 4.8 : 5.4;
    hearthPos = { x: 0, y: 0, z: -5.4 };
    barPos = { x: 0, z: -3.6 };
    obstacles.push(
      makeObstacle('arcane_counter', 'bar', 0, -3.6, 3.4, 0.68, 1.12),
      makeObstacle('shelf_w1', 'shelf', -halfW + 0.9, -2.0, 0.75, 2.2, 3.2),
      makeObstacle('shelf_w2', 'shelf', -halfW + 0.9, 2.4, 0.75, 2.0, 3.2),
      makeObstacle('shelf_e1', 'shelf', halfW - 0.9, -2.0, 0.75, 2.2, 3.2),
      makeObstacle('shelf_e2', 'shelf', halfW - 0.9, 2.4, 0.75, 2.0, 3.2),
      makeObstacle('crystal_w', 'crystal', -halfW + 2.45, 0.2, 0.68, 0.68, 2.1),
      makeObstacle('crystal_e', 'crystal', halfW - 2.45, 0.2, 0.68, 0.68, 2.1),
    );
    pushKeeper('shopkeeper', 'Arcane Factor', 'sage', 0, -4.85, pickCounterChat('arcane', seed));
    pushVisitor(0, 'patron', CUSTOMER_TITLES, SHOP_BROWSER_LINES, -4.6, -1.6);
    pushVisitor(1, 'patron', CUSTOMER_TITLES, SHOP_BROWSER_LINES, 4.4, 2.4);
  } else if (interiorKind === 'apothecary') {
    interiorVariant = Math.abs(seed >>> 3) % 2;
    const mirror = interiorVariant === 1 ? -1 : 1;
    interiorStyleName = interiorVariant === 0 ? 'Herbalist Stillroom' : 'Alchemical Dispensary';
    wallTheme = interiorVariant === 0 ? 'wood' : 'plaster';
    rugColorHex = interiorVariant === 0 ? 0x3f7550 : 0x6b5c34;
    halfW = 7.6;
    halfD = 6.0;
    ceilingH = 4.3;
    hearthPos = { x: -4.4 * mirror, y: 0, z: -0.6 };
    barPos = { x: 0.4 * mirror, z: -3.4 };
    obstacles.push(
      makeObstacle('apoth_counter', 'bar', 0.4 * mirror, -3.4, 3.3, 0.68, 1.12),
      makeObstacle('cauldron_side', 'cauldron', -4.6 * mirror, -0.5, 0.95, 0.95, 1.25),
      makeObstacle('shelf_near', 'shelf', -6.6 * mirror, 2.0, 0.7, 2.2, 2.8),
      makeObstacle('shelf_far1', 'shelf', 6.6 * mirror, -1.4, 0.7, 2.0, 2.8),
      makeObstacle('shelf_far2', 'shelf', 6.6 * mirror, 2.2, 0.7, 1.8, 2.8),
      makeObstacle('herb_table', 'table', 3.4 * mirror, 1.6, 1.25, 0.85, 0.9),
    );
    pushKeeper('shopkeeper', 'Apothecary', 'sage', 0.4 * mirror, -4.65, pickCounterChat('alchemist', seed));
    pushVisitor(0, 'patron', CUSTOMER_TITLES, SHOP_BROWSER_LINES, -2.5 * mirror, 2.1);
    pushVisitor(1, 'patron', CUSTOMER_TITLES, SHOP_BROWSER_LINES, 4.2 * mirror, -1.1);
  } else if (interiorKind === 'general') {
    interiorVariant = Math.abs(seed >>> 3) % 2;
    interiorStyleName = interiorVariant === 0 ? 'Caravan Outfitter' : 'Dry-Goods Emporium';
    wallTheme = interiorVariant === 0 ? 'wood' : 'plaster';
    rugColorHex = interiorVariant === 0 ? 0x8a5e32 : 0x526b48;
    halfW = interiorVariant === 0 ? 8.0 : 8.6;
    halfD = 6.2;
    ceilingH = 4.4;
    hearthPos = { x: interiorVariant === 0 ? -6.8 : 6.8, y: 0, z: -3.6 };
    barPos = { x: 0, z: -3.5 };
    obstacles.push(
      makeObstacle('gen_counter', 'bar', 0, -3.5, 3.8, 0.68, 1.12),
      makeObstacle('crates_w1', 'crate', -6.4, -1.2, 1.15, 1.4, 1.5),
      makeObstacle('crates_w2', 'crate', -6.4, 2.4, 1.1, 1.3, 1.3),
      makeObstacle('crates_e1', 'crate', 6.4, -1.2, 1.15, 1.4, 1.5),
      makeObstacle('barrels_e2', 'barrel', 6.3, 2.4, 1.0, 1.2, 1.3),
      makeObstacle('table_mid_w', 'table', -3.2, 1.5, 1.25, 0.85, 0.9),
      makeObstacle('table_mid_e', 'table', 3.4, 1.5, 1.25, 0.85, 0.9),
    );
    pushKeeper('shopkeeper', 'Merchant', 'merchant', 0, -4.75, pickCounterChat('general', seed));
    pushVisitor(0, 'patron', CUSTOMER_TITLES, SHOP_BROWSER_LINES, -1.6, -0.2);
    pushVisitor(1, 'patron', CUSTOMER_TITLES, SHOP_BROWSER_LINES, 3.8, -0.4);
  } else if (interiorKind === 'pawn') {
    interiorVariant = Math.abs(seed >>> 3) % 2;
    interiorStyleName = interiorVariant === 0 ? 'Brass-Scale Pawnshop' : 'Curio & Appraisal Hall';
    wallTheme = 'wood';
    rugColorHex = interiorVariant === 0 ? 0x6b3a4a : 0x7d5824;
    halfW = 8.2;
    halfD = 6.4;
    ceilingH = 4.4;
    hearthPos = { x: -7.0, y: 0, z: -3.6 };
    barPos = { x: 0, z: -3.4 };
    obstacles.push(
      makeObstacle('pawn_counter', 'bar', 0, -3.4, 4.0, 0.68, 1.12),
      makeObstacle('pawn_shelf_w', 'shelf', -7.2, -0.8, 0.72, 2.2, 3.1),
      makeObstacle('pawn_shelf_e', 'shelf', 7.2, -0.8, 0.72, 2.2, 3.1),
      makeObstacle('pawn_chest_w', 'chest', -5.4, 3.2, 1.1, 0.72, 0.95),
      makeObstacle('pawn_chest_e', 'chest', 5.4, 3.2, 1.1, 0.72, 0.95),
      makeObstacle('pawn_table_w', 'table', -2.9, 1.2, 1.2, 0.8, 0.9),
      makeObstacle('pawn_table_e', 'table', 2.9, 1.2, 1.2, 0.8, 0.9),
    );
    pushKeeper(
      'shopkeeper',
      'Pawnbroker',
      'merchant',
      0,
      -4.65,
      'Bring me honest dungeon steel, rings, or stray armor. I weigh every ounce fair and pay in stamped gold.',
    );
    pushVisitor(0, 'patron', ['Salvager', 'Debt-Payer', 'Curio Hunter'], SHOP_BROWSER_LINES, -1.8, -0.3);
    pushVisitor(1, 'patron', CUSTOMER_TITLES, SHOP_BROWSER_LINES, 3.4, 0.2);
  } else if (interiorKind === 'temple') {
    const godId = building.templeGodId ?? 'elyvilon';
    interiorVariant = Math.abs(seed >>> 3) % 2;
    if (godId === 'okawaru') {
      interiorStyleName = 'Iron War-Basilica of Varkhal';
      wallTheme = 'obsidian';
      rugColorHex = 0x8f2820;
      halfW = 9.2;
      halfD = 8.4;
      ceilingH = 5.9;
    } else if (godId === 'trog') {
      interiorStyleName = 'Kiln-Furnace Pit of Khorgath';
      wallTheme = 'obsidian';
      rugColorHex = 0xa82818;
      halfW = 9.4;
      halfD = 8.4;
      ceilingH = 5.8;
    } else if (godId === 'wuJian') {
      interiorStyleName = 'Jade Wind Pavilion of Shen-Kai';
      wallTheme = 'wood';
      rugColorHex = 0x2a7a5c;
      halfW = 9.0;
      halfD = 8.2;
      ceilingH = 6.0;
    } else if (godId === 'vehumet') {
      interiorStyleName = 'Star-Glass Observatory of Veth-Ra';
      wallTheme = 'marble';
      rugColorHex = 0x264b8c;
      halfW = 9.0;
      halfD = 8.4;
      ceilingH = 6.4;
    } else if (godId === 'sifMuna') {
      interiorStyleName = 'Grand Scriptorium of Orphela';
      wallTheme = 'marble';
      rugColorHex = 0x28568f;
      halfW = 9.2;
      halfD = 8.4;
      ceilingH = 6.3;
    } else if (godId === 'makhleb') {
      interiorStyleName = 'Charnel Brazier Sanctum of Humwawa';
      wallTheme = 'obsidian';
      rugColorHex = 0x6e1a24;
      halfW = 9.2;
      halfD = 8.4;
      ceilingH = 6.0;
    } else if (godId === 'kikubaaqudgha') {
      interiorStyleName = 'Ossuary Choir of Morvath';
      wallTheme = 'obsidian';
      rugColorHex = 0x3f2454;
      halfW = 9.0;
      halfD = 8.4;
      ceilingH = 6.2;
    } else if (godId === 'hepliaklqana') {
      interiorStyleName = 'Hall of Ancestors of Solvane';
      wallTheme = 'marble';
      rugColorHex = 0x4b6a8c;
      halfW = 9.1;
      halfD = 8.2;
      ceilingH = 6.1;
    } else if (godId === 'dithmenos') {
      interiorStyleName = 'Umbral Cloister of Nyxalis';
      wallTheme = 'obsidian';
      rugColorHex = 0x2a2442;
      halfW = 8.8;
      halfD = 8.4;
      ceilingH = 6.1;
    } else if (godId === 'qazlal') {
      interiorStyleName = 'Tempest Spire of Vorthex';
      wallTheme = 'stone';
      rugColorHex = 0x286b7a;
      halfW = 9.2;
      halfD = 8.4;
      ceilingH = 6.5;
    } else if (godId === 'gozag') {
      interiorStyleName = 'Gilded Counting Vault of Kallix';
      wallTheme = 'stone';
      rugColorHex = 0x9c7422;
      halfW = 9.4;
      halfD = 8.2;
      ceilingH = 5.8;
    } else if (godId === 'shiningOne') {
      interiorStyleName = 'Radiant Solar Basilica';
      wallTheme = 'marble';
      rugColorHex = 0xd99b26;
      halfW = 9.4;
      halfD = 8.6;
      ceilingH = 6.5;
    } else if (godId === 'zin') {
      interiorStyleName = 'Silver Axiom Court of Caldrex';
      wallTheme = 'marble';
      rugColorHex = 0x64748b;
      halfW = 9.2;
      halfD = 8.4;
      ceilingH = 6.3;
    } else if (godId === 'ru') {
      interiorStyleName = 'Silent Ascetic Cloister of Thaloren';
      wallTheme = 'stone';
      rugColorHex = 0x52525b;
      halfW = 8.8;
      halfD = 8.0;
      ceilingH = 5.8;
    } else if (godId === 'ashenzari') {
      interiorStyleName = 'Fettered Observatory of Veilkarn';
      wallTheme = 'obsidian';
      rugColorHex = 0x1d4ed8;
      halfW = 9.0;
      halfD = 8.4;
      ceilingH = 6.4;
    } else if (godId === 'xom') {
      interiorStyleName = 'Crooked Whimsy Hall of Jestrav';
      wallTheme = 'plaster';
      rugColorHex = 0xdb2777;
      halfW = 9.2;
      halfD = 8.2;
      ceilingH = 6.2;
    } else if (godId === 'jiyva') {
      interiorStyleName = 'Gelatinous Cistern of Glorrath';
      wallTheme = 'stone';
      rugColorHex = 0x16a34a;
      halfW = 9.0;
      halfD = 8.2;
      ceilingH = 5.9;
    } else if (godId === 'cheibriados') {
      interiorStyleName = 'Pendulum Abbey of Mordren';
      wallTheme = 'marble';
      rugColorHex = 0x0e7490;
      halfW = 9.2;
      halfD = 8.4;
      ceilingH = 6.5;
    } else if (godId === 'uskayaw') {
      interiorStyleName = 'Crimson Revelry Stage of Kadenza';
      wallTheme = 'wood';
      rugColorHex = 0xbe123c;
      halfW = 9.4;
      halfD = 8.4;
      ceilingH = 6.0;
    } else if (godId === 'fedhas') {
      interiorStyleName = 'Overgrown Conservatory of Mycelor';
      wallTheme = 'wood';
      rugColorHex = 0x3f6212;
      halfW = 9.2;
      halfD = 8.4;
      ceilingH = 6.2;
    } else if (godId === 'lugonu') {
      interiorStyleName = 'Abyssal Rift-Gate Chapel of Ulvaris';
      wallTheme = 'obsidian';
      rugColorHex = 0x6d28d9;
      halfW = 9.2;
      halfD = 8.4;
      ceilingH = 6.4;
    } else {
      interiorStyleName = 'Sunlit Cloister Abbey of Saelis';
      wallTheme = 'marble';
      rugColorHex = 0x2f6e52;
      halfW = 8.9;
      halfD = 8.2;
      ceilingH = 6.0;
    }
    // Give every god's temple pocket-world grand soaring ceiling & deep ceremonial apse
    halfW = Math.max(halfW, 9.2);
    halfD = Math.max(halfD, 8.6);
    ceilingH = Math.max(ceilingH, 6.8);

    // Rear apse focal point sits BEHIND the priest; service counter sits IN FRONT of the priest
    hearthPos = { x: 0, y: 0, z: -halfD + 1.2 };
    barPos = { x: 0, z: -3.75 };
    obstacles.push(
      // Sleek low service counter (0.88m tall) so the High Priest standing behind it is 100% unobstructed
      makeObstacle('altar_n', 'altar', 0, -3.75, 2.2, 0.68, 0.88),
    );
    // High Priest stands directly behind the low counter on a subtle sanctuary step, framed by the colossal god statue behind them!
    pushKeeper('priest', 'High Priest', 'priest', 0, -4.95, pickCounterChat('temple', seed));
    const priestPatron = patrons[patrons.length - 1];
    if (priestPatron) priestPatron.y = 0.22;
    pushVisitor(0, 'patron', ['Supplicant', 'Pilgrim', 'Acolyte'], TEMPLE_SUPPLICANT_LINES, -4.4, 1.2, true);
    pushVisitor(1, 'patron', ['Supplicant', 'Pilgrim', 'Acolyte'], TEMPLE_SUPPLICANT_LINES, 4.4, 2.6);
  } else if (interiorKind === 'guildhall') {
    interiorVariant = Math.abs(seed >>> 3) % 2;
    const mirror = interiorVariant === 1 ? -1 : 1;
    interiorStyleName = interiorVariant === 0 ? 'War-Room Chapterhouse' : 'Mercenary Great-Lodge';
    wallTheme = interiorVariant === 0 ? 'wood' : 'stone';
    rugColorHex = interiorVariant === 0 ? 0x35548c : 0x7a382c;
    halfW = 9.0;
    halfD = 7.2;
    ceilingH = 4.9;
    hearthPos = { x: -7.9 * mirror, y: 0, z: -0.5 };
    barPos = { x: 0, z: -0.6 };
    obstacles.push(
      makeObstacle('war_table', 'wartable', 0, -0.8, 2.5, 1.35, 1.0),
      makeObstacle('hearth_side', 'hearth', -8.0 * mirror, -0.5, 1.0, 2.2, 3.2),
      makeObstacle('rack_n', 'rack', 7.6 * mirror, -2.8, 0.75, 2.0, 2.4),
      makeObstacle('rack_s', 'rack', 7.6 * mirror, 2.2, 0.75, 2.0, 2.4),
      makeObstacle('shelf_n', 'shelf', 0, -6.2, 3.2, 0.65, 3.0),
      makeObstacle('pillar_w', 'pillar', -4.2, -3.6, 0.48, 0.48, 4.9),
      makeObstacle('pillar_e', 'pillar', 4.2, -3.6, 0.48, 0.48, 4.9),
    );
    pushKeeper('guildmaster', 'Guild Steward', 'guildmaster', 0, -3.4, pickCounterChat('guild', seed));
    pushVisitor(0, 'patron', ['Guild Knight', 'Veteran Scout', 'Battle-Mage'], GUILD_KNIGHT_LINES, -3.6, 0.4);
    pushVisitor(1, 'patron', ['Guild Knight', 'Veteran Scout', 'Battle-Mage'], GUILD_KNIGHT_LINES, 3.6, -0.6);
    pushVisitor(2, 'patron', ['Guild Knight', 'Veteran Scout', 'Battle-Mage'], GUILD_KNIGHT_LINES, 4.4, 3.0);
  } else if (interiorKind === 'castle') {
    // 3 Distinct Grand Castle Throne Room Architecture Variants!
    interiorVariant = Math.abs(seed >>> 3) % 3;
    if (interiorVariant === 0) {
      interiorStyleName = 'Sovereign Basilica';
      wallTheme = 'stone';
      rugColorHex = 0x992626;
      halfW = 10.6;
      halfD = 11.8;
      ceilingH = 7.2;
      hearthPos = { x: -9.4, y: 0, z: -1.8 };
      barPos = { x: 0, z: -7.4 };
      obstacles.push(
        makeObstacle('royal_dais', 'dais', 0, -8.4, 4.8, 2.2, 0.65),
        makeObstacle('royal_throne', 'throne', 0, -9.2, 1.25, 0.95, 2.8),
        makeObstacle('hearth_castle_w', 'hearth', -9.6, -1.8, 1.05, 2.4, 4.4),
        makeObstacle('pillar_nw', 'pillar', -6.2, -5.2, 0.62, 0.62, 7.2),
        makeObstacle('pillar_ne', 'pillar', 6.2, -5.2, 0.62, 0.62, 7.2),
        makeObstacle('pillar_mw', 'pillar', -6.2, 0.6, 0.62, 0.62, 7.2),
        makeObstacle('pillar_me', 'pillar', 6.2, 0.6, 0.62, 0.62, 7.2),
        makeObstacle('pillar_sw', 'pillar', -6.2, 6.4, 0.62, 0.62, 7.2),
        makeObstacle('pillar_se', 'pillar', 6.2, 6.4, 0.62, 0.62, 7.2),
        makeObstacle('court_table_e', 'table', 8.2, -1.6, 1.2, 2.1, 0.95),
      );
    } else if (interiorVariant === 1) {
      interiorStyleName = 'Marble Audience Rotunda';
      wallTheme = 'marble';
      rugColorHex = 0x2c4b8a;
      halfW = 12.2;
      halfD = 10.8;
      ceilingH = 7.8;
      hearthPos = { x: -10.8, y: 0, z: 0.4 };
      barPos = { x: 0, z: -6.8 };
      obstacles.push(
        makeObstacle('royal_dais', 'dais', 0, -7.8, 5.2, 2.2, 0.65),
        makeObstacle('royal_throne', 'throne', 0, -8.6, 1.3, 0.95, 2.9),
        makeObstacle('hearth_castle_w', 'hearth', -11.0, 0.4, 1.05, 2.4, 4.6),
        makeObstacle('hearth_castle_e', 'hearth', 11.0, 0.4, 1.05, 2.4, 4.6),
        makeObstacle('council_wartable', 'wartable', 0, 1.6, 2.3, 1.35, 1.0),
        makeObstacle('pillar_nw', 'pillar', -7.2, -4.6, 0.72, 0.72, 7.8),
        makeObstacle('pillar_ne', 'pillar', 7.2, -4.6, 0.72, 0.72, 7.8),
        makeObstacle('pillar_sw', 'pillar', -7.2, 5.2, 0.72, 0.72, 7.8),
        makeObstacle('pillar_se', 'pillar', 7.2, 5.2, 0.72, 0.72, 7.8),
        makeObstacle('archive_nw', 'shelf', -9.8, -6.2, 0.8, 2.4, 3.6),
        makeObstacle('archive_ne', 'shelf', 9.8, -6.2, 0.8, 2.4, 3.6),
      );
    } else {
      interiorStyleName = 'War-Keep Great Hall';
      wallTheme = 'obsidian';
      rugColorHex = 0x2b6644;
      halfW = 10.2;
      halfD = 12.4;
      ceilingH = 6.8;
      hearthPos = { x: 9.0, y: 0, z: -2.4 };
      barPos = { x: 0, z: -8.0 };
      obstacles.push(
        makeObstacle('royal_dais', 'dais', 0, -9.0, 4.6, 2.2, 0.65),
        makeObstacle('royal_throne', 'throne', 0, -9.8, 1.25, 0.95, 2.8),
        makeObstacle('hearth_castle_e', 'hearth', 9.2, -2.4, 1.05, 2.5, 4.4),
        makeObstacle('feast_hall_w', 'table', -5.4, 2.2, 1.3, 3.4, 0.95),
        makeObstacle('feast_hall_e', 'table', 5.4, 2.2, 1.3, 3.4, 0.95),
        makeObstacle('armory_rack_w', 'rack', -9.0, -3.2, 0.75, 2.4, 2.6),
        makeObstacle('armory_rack_w2', 'rack', -9.0, 3.6, 0.75, 2.4, 2.6),
        makeObstacle('pillar_nw', 'pillar', -4.8, -5.0, 0.58, 0.58, 6.8),
        makeObstacle('pillar_ne', 'pillar', 4.8, -5.0, 0.58, 0.58, 6.8),
        makeObstacle('pillar_sw', 'pillar', -4.8, 7.2, 0.58, 0.58, 6.8),
        makeObstacle('pillar_se', 'pillar', 4.8, 7.2, 0.58, 0.58, 6.8),
      );
    }

    // Deterministic Royal Quest — or the 15-Floor Final Sovereign Ascent Mandate once The Abyss is cleared!
    const generatedRoyal = offerFinalAscent
      ? generateFinalAscentQuest(worldSeed, settlement, building.keeperName)
      : generateRoyalQuestForRuler(
          worldSeed,
          settlement,
          building.keeperName,
          playerXl,
          questsCompleted,
          worldRank,
        );
    const activeMatch = existingActiveQuests.find((q) => q.id === generatedRoyal.id);
    const rulerQuest: DaggerfallQuest | null = activeMatch
      ? { ...activeMatch }
      : completedQuestIds.has(generatedRoyal.id)
        ? { ...generatedRoyal, status: 'completed' }
        : generatedRoyal;

    const rulerZ = interiorVariant === 1 ? -6.3 : interiorVariant === 2 ? -7.5 : -6.9;
    const rulerGreeting = offerFinalAscent
      ? 'You bear the Heart of the Shifting Abyss! Only one trial remains: descend the Fifteen-Fold Sovereign Vault, seize The Sarxolith Prime on Floor 15, and fight your way BACK UP through every floor alive!'
      : CASTLE_RULER_GREETINGS[Math.abs(seed) % CASTLE_RULER_GREETINGS.length];
    patrons.push({
      id: `castle_ruler_${settlement.id}`,
      name: building.keeperName,
      gender: keeperGender,
      role: 'ruler',
      roleLabel: offerFinalAscent ? 'High Sovereign (Final Mandate)' : 'Sovereign Ruler',
      isInnkeeper: true,
      spriteRole: 'ruler',
      variant: 0,
      x: 0,
      y: 0.55,
      z: rulerZ,
      facingYaw: 0,
      chatter: rulerGreeting,
      line: rulerGreeting,
      animPhase: 0.2,
      weeping: false,
      quest: rulerQuest,
    });

    // Capering Court Jester near the royal dais
    const jesterGender: 'male' | 'female' = rng() < 0.5 ? 'male' : 'female';
    const jesterLine = CASTLE_JESTER_JESTS[Math.abs(seed + 7) % CASTLE_JESTER_JESTS.length];
    patrons.push({
      id: `castle_jester_${settlement.id}`,
      name: `${generateNpcName(rng, jesterGender, usedNames)} the Fool`,
      gender: jesterGender,
      role: 'jester',
      roleLabel: 'Court Jester',
      isInnkeeper: false,
      spriteRole: 'jester',
      variant: 0,
      x: interiorVariant === 2 ? -3.4 : 3.6,
      y: 0,
      z: rulerZ + 2.1,
      facingYaw: interiorVariant === 2 ? 0.5 : -0.5,
      chatter: jesterLine,
      line: jesterLine,
      animPhase: 1.4,
      weeping: false,
    });

    // Two Royal Guards flanking the dais steps
    for (const [gIdx, gx] of [
      [0, -4.4],
      [1, 4.4],
    ] as [number, number][]) {
      const gGender: 'male' | 'female' = gIdx === 0 ? 'male' : 'female';
      const gLine =
        gIdx === 0
          ? `Halt and keep your steel peace-bound before ${building.keeperName}. The Crown watches all.`
          : `No offensive hexes or weapons drawn in the Throne Hall. State your petition to the Sovereign.`;
      patrons.push({
        id: `castle_guard_${settlement.id}_${gIdx}`,
        name: generateNpcName(rng, gGender, usedNames),
        gender: gGender,
        role: 'patron',
        roleLabel: 'Royal Guard',
        isInnkeeper: false,
        spriteRole: 'guard',
        variant: gIdx,
        x: gx,
        y: 0,
        z: rulerZ + 1.3,
        facingYaw: 0,
        chatter: gLine,
        line: gLine,
        animPhase: gIdx * 1.1,
        weeping: false,
      });
    }

    // Three Courtiers & Ministers conversing along the royal nave
    const courtierSpots: [number, number][] =
      interiorVariant === 1
        ? [
            [-4.6, -1.2],
            [4.6, 0.8],
            [-4.2, 4.6],
          ]
        : interiorVariant === 2
          ? [
              [-2.8, -1.4],
              [2.8, 1.4],
              [-2.6, 5.2],
            ]
          : [
              [-4.1, -0.8],
              [4.2, 0.9],
              [-3.8, 4.2],
            ];
    for (let c = 0; c < courtierSpots.length; c++) {
      const cGender: 'male' | 'female' = c % 2 === 0 ? 'female' : 'male';
      const cLine = CASTLE_COURTIER_LINES[(Math.abs(seed) + c) % CASTLE_COURTIER_LINES.length];
      patrons.push({
        id: `castle_courtier_${settlement.id}_${c}`,
        name: generateNpcName(rng, cGender, usedNames),
        gender: cGender,
        role: 'courtier',
        roleLabel: c === 0 ? 'Royal Chancellor' : c === 1 ? 'Court Astrologer' : 'Noble Envoy',
        isInnkeeper: false,
        spriteRole: c === 1 ? 'sage' : undefined,
        variant: nextPatronVariant(cGender),
        x: courtierSpots[c][0],
        y: 0,
        z: courtierSpots[c][1],
        facingYaw: c % 2 === 0 ? 1.2 : -1.2,
        chatter: cLine,
        line: cLine,
        animPhase: rng() * Math.PI * 2,
        weeping: c === 2,
      });
    }
  } else {
    // 4 Distinct Walkable Residential Home Interiors — beds anchored flush against walls facing into open rooms, hearths opening cleanly inward!
    interiorVariant = Math.abs(seed >>> 3) % 4;
    if (interiorVariant === 0) {
      interiorStyleName = 'Hearth Cottage';
      wallTheme = 'wood';
      rugColorHex = 0x87623e;
      halfW = 6.6;
      halfD = 5.6;
      ceilingH = 3.9;
      hearthPos = { x: -5.85, y: 0, z: -0.6 };
      barPos = { x: -1.4, z: -0.6 };
      obstacles.push(
        makeObstacle('cottage_hearth', 'hearth', -5.85, -0.6, 0.75, 1.65, 2.8, 'E'),
        makeObstacle('cottage_bed', 'bed', 4.6, -4.05, 1.05, 1.55, 0.85, 'S'),
        makeObstacle('cottage_table', 'table', -1.4, -0.6, 1.25, 0.85, 0.9),
        makeObstacle('cottage_shelf', 'shelf', -2.2, -5.05, 1.6, 0.55, 2.6, 'S'),
        makeObstacle('cottage_crate', 'crate', 5.4, 3.2, 0.85, 0.9, 1.0),
      );
      pushKeeper('resident', 'Homeowner', 'innkeeper', -1.6, -2.5, RESIDENT_LINES[Math.floor(rng() * RESIDENT_LINES.length)]);
      if (rng() < 0.72) {
        pushVisitor(0, 'resident', RESIDENT_TITLES, RESIDENT_LINES, 2.4, 0.8, rng() < 0.35);
      }
    } else if (interiorVariant === 1) {
      interiorStyleName = 'Scholar’s Study';
      wallTheme = 'plaster';
      rugColorHex = 0x3b4e7a;
      halfW = 6.2;
      halfD = 6.6;
      ceilingH = 4.2;
      hearthPos = { x: 0, y: 0, z: -5.85 };
      barPos = { x: 0, z: -1.6 };
      obstacles.push(
        makeObstacle('study_hearth', 'hearth', 0, -5.85, 1.65, 0.75, 2.9, 'S'),
        makeObstacle('study_desk', 'wartable', 0, -1.6, 1.5, 0.85, 0.95),
        makeObstacle('study_shelf_w', 'shelf', -5.6, -2.6, 0.6, 2.0, 2.9, 'E'),
        makeObstacle('study_shelf_e1', 'shelf', 5.6, -2.0, 0.6, 2.1, 2.9, 'W'),
        makeObstacle('study_shelf_e2', 'shelf', 5.6, 2.4, 0.6, 1.6, 2.9, 'W'),
        makeObstacle('study_cot', 'bed', -4.65, 1.8, 1.55, 1.05, 0.85, 'E'),
        makeObstacle('study_orb', 'crystal', 3.8, -4.8, 0.58, 0.58, 1.8),
      );
      pushKeeper('resident', 'Archivist', 'sage', 0, -3.5, RESIDENT_LINES[Math.floor(rng() * RESIDENT_LINES.length)]);
      if (rng() < 0.68) {
        pushVisitor(0, 'resident', RESIDENT_TITLES, RESIDENT_LINES, 2.8, 1.0, rng() < 0.3);
      }
    } else if (interiorVariant === 2) {
      interiorStyleName = 'Artisan Workshop';
      wallTheme = 'stone';
      rugColorHex = 0x456b48;
      halfW = 7.6;
      halfD = 5.6;
      ceilingH = 4.0;
      hearthPos = { x: -6.85, y: 0, z: -2.4 };
      barPos = { x: 3.0, z: -1.4 };
      obstacles.push(
        makeObstacle('work_hearth', 'hearth', -6.85, -2.4, 0.75, 1.55, 2.8, 'E'),
        makeObstacle('work_bed', 'bed', -6.05, 2.4, 1.55, 1.05, 0.85, 'E'),
        makeObstacle('work_bench', 'table', 3.0, -1.4, 1.75, 0.9, 0.9),
        makeObstacle('work_anvil', 'anvil', 5.6, -3.4, 0.72, 0.72, 1.0),
        makeObstacle('work_crates', 'crate', 6.4, 1.4, 0.85, 1.05, 1.2),
        makeObstacle('work_barrels', 'barrel', 5.8, 3.4, 0.8, 0.85, 1.2),
        makeObstacle('work_pillar_n', 'pillar', -1.6, -3.4, 0.4, 0.4, 4.0),
        makeObstacle('work_pillar_s', 'pillar', -1.6, 3.4, 0.4, 0.4, 4.0),
      );
      pushKeeper('resident', 'Craftsman', 'merchant', 2.6, -3.2, RESIDENT_LINES[Math.floor(rng() * RESIDENT_LINES.length)]);
      if (rng() < 0.7) {
        pushVisitor(0, 'resident', RESIDENT_TITLES, RESIDENT_LINES, -3.2, -0.4, rng() < 0.3);
      }
    } else {
      interiorStyleName = 'Merchant’s Parlor';
      wallTheme = 'marble';
      rugColorHex = 0x8c2c38;
      halfW = 7.8;
      halfD = 6.4;
      ceilingH = 4.6;
      hearthPos = { x: 0, y: 0, z: -5.6 };
      barPos = { x: -3.6, z: -0.4 };
      obstacles.push(
        makeObstacle('parlor_hearth', 'hearth', 0, -5.6, 1.85, 0.8, 3.1, 'S'),
        makeObstacle('parlor_table_w', 'table', -3.6, -0.4, 1.45, 1.0, 0.92),
        makeObstacle('parlor_bed_e', 'bed', 6.15, -2.4, 1.65, 1.15, 0.9, 'W'),
        makeObstacle('parlor_shelf_w', 'shelf', -7.15, -2.6, 0.65, 2.0, 3.0, 'E'),
        makeObstacle('parlor_shelf_e', 'shelf', 7.15, 2.2, 0.65, 1.8, 3.0, 'W'),
        makeObstacle('parlor_barrel', 'barrel', -6.6, 3.2, 0.85, 0.9, 1.25),
        makeObstacle('parlor_pillar_w', 'pillar', -3.2, -4.6, 0.42, 0.42, 4.6),
        makeObstacle('parlor_pillar_e', 'pillar', 3.2, -4.6, 0.42, 0.42, 4.6),
      );
      pushKeeper('resident', 'Householder', 'merchant', -1.0, -2.6, RESIDENT_LINES[Math.floor(rng() * RESIDENT_LINES.length)]);
      pushVisitor(0, 'resident', RESIDENT_TITLES, RESIDENT_LINES, 2.4, 1.0, rng() < 0.25);
    }
  }

  const tables = obstacles
    .filter((o) => o.kind === 'table' || o.kind === 'bar' || o.kind === 'wartable' || o.kind === 'altar')
    .map((o) => ({ x: o.x, z: o.z, w: o.halfW * 2, d: o.halfD * 2 }));

  const chandeliers =
    interiorKind === 'house' && interiorVariant < 3
      ? [{ x: 0, y: ceilingH - 0.8, z: -0.4 }]
      : [
          { x: -2.4, y: ceilingH - 0.9, z: 1.2 },
          { x: 2.6, y: ceilingH - 0.9, z: -1.4 },
        ];

  return {
    buildingId: building.id,
    interiorKind,
    shopKind: building.shopKind,
    templeGodId: building.templeGodId ?? null,
    tavernName: building.label,
    name: building.label,
    settlementName: settlement.name,
    keeperName: building.keeperName,
    rumor: building.rumor,
    description: building.description,
    seed,
    interiorVariant,
    interiorStyleName,
    wallTheme,
    rugColorHex,
    halfW,
    halfD,
    ceilingH,
    ceilingY: ceilingH,
    exitDoor: { x: 0, y: 0, z: halfD - 0.65 },
    hearthPos,
    barPos,
    playerSpawn: { x: 0, y: 0, z: halfD - 1.9, yaw: 0 },
    obstacles,
    patrons,
    tables,
    chandeliers,
  };
}

/**
 * Resolves circle-vs-AABB collisions inside any walkable 3D Building Interior.
 */
export function resolveTavernCollisions(
  tavern: TavernLayout,
  x: number,
  z: number,
  radius: number,
): { x: number; z: number } {
  let rx = Math.max(-tavern.halfW + radius + 0.15, Math.min(tavern.halfW - radius - 0.15, x));
  let rz = Math.max(-tavern.halfD + radius + 0.15, Math.min(tavern.halfD - radius - 0.15, z));

  for (let pass = 0; pass < 2; pass++) {
    for (const ob of tavern.obstacles) {
      const minX = ob.x - ob.halfW - radius;
      const maxX = ob.x + ob.halfW + radius;
      const minZ = ob.z - ob.halfD - radius;
      const maxZ = ob.z + ob.halfD + radius;
      if (rx > minX && rx < maxX && rz > minZ && rz < maxZ) {
        const dxLeft = rx - minX;
        const dxRight = maxX - rx;
        const dzTop = rz - minZ;
        const dzBot = maxZ - rz;
        const minPen = Math.min(dxLeft, dxRight, dzTop, dzBot);
        if (minPen === dxLeft) rx = minX;
        else if (minPen === dxRight) rx = maxX;
        else if (minPen === dzTop) rz = minZ;
        else rz = maxZ;
      }
    }
  }

  return { x: rx, z: rz };
}
