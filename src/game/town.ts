import { GODS, GOD_LIST, ITEMS, getItemBasePrice, isUltraLootItem } from './content';
import { gridToWorldCenter, pickTreeKindForBiome } from './dungeon';
import { CHILD_CHATTER, DARK_CITIZEN_CHATTER, DARK_UNDERCURRENT_RUMORS } from './lore';
import { generateTownLore, pickAnimalIdentity } from './names';
import type {
  CardinalDir,
  DaggerfallQuest,
  DungeonTile,
  FloorStyle,
  GodId,
  MagicShopSpecialty,
  MysteryAnomalyKind,
  MysteryAnomalyProp,
  PropNode,
  ShopStockItem,
  SkyboxTheme,
  TimeOfDayPhase,
  TownAnimal,
  TownAnimalSpecies,
  TownArchetype,
  TownBrazier,
  TownBuilding,
  TownBuildingKind,
  TreeKind,
  TownCenterpiece,
  TownCitizen,
  TownDecorProp,
  TownGate,
  TownLayout,
  TownMarketStall,
  TownNpc,
  TownNpcRole,
  TownPaletteTint,
  TownPropCollider,
  TownRoofStyle,
  TownShopKind,
  WorldSettlement,
} from './types';
import {
  generateNpcName,
  generateQuestForNpc,
  getDeterministicTownNpcRoster,
  getSettlementsInBounds,
  isLocationNearWater,
} from './world';

export const TOWN_TILE_SIZE = 3.8;

/** Classic Daggerfall-inspired day/night cycle constants & pure schedule helpers */
export const DEFAULT_START_HOUR = 8.5; // 08:30 morning (all doors open)
export const MORNING_WAKE_HOUR = 7.0; // 07:00 wake-up when resting at an inn
export const WORLD_HOURS_PER_REAL_SEC = 1 / 45; // 1 in-game hour per 45 real seconds

export function normalizeWorldHour(hour: number): number {
  const mod = hour % 24;
  return mod < 0 ? mod + 24 : mod;
}

export function getTimeOfDayPhase(worldHour: number): TimeOfDayPhase {
  const h = normalizeWorldHour(worldHour);
  if (h >= 5.0 && h < 7.5) return 'dawn';
  if (h >= 7.5 && h < 17.5) return 'day';
  if (h >= 17.5 && h < 20.0) return 'dusk';
  return 'night';
}

export function isNightHour(worldHour: number): boolean {
  const h = normalizeWorldHour(worldHour);
  return h >= 20.0 || h < 6.0;
}

export function formatWorldClock(worldHour: number): string {
  const h = normalizeWorldHour(worldHour);
  const totalMinutes = Math.floor(h * 60 + 1e-6) % (24 * 60);
  const hh = Math.floor(totalMinutes / 60);
  const mm = totalMinutes % 60;
  return `${hh.toString().padStart(2, '0')}:${mm.toString().padStart(2, '0')}`;
}

export interface BuildingSchedule {
  openHour: number;
  closeHour: number;
  open24h: boolean;
}

/**
 * Daggerfall-style building business hours:
 * - Inns & Temples: open 24 hours (sanctuary & lodging never lock!)
 * - Shops (Armoury, Alchemist, Arcane, General, Pawn): 07:00 – 19:00
 * - Castles & Guildhalls: 08:00 – 18:00
 * - Private Homes & Cottages: 08:00 – 19:00 (strictly locked at dusk & night!)
 */
export function getBuildingSchedule(
  building: Pick<TownBuilding, 'shopKind' | 'kind'>,
): BuildingSchedule {
  if (building.shopKind === 'tavern' || building.shopKind === 'temple') {
    return { openHour: 0, closeHour: 24, open24h: true };
  }
  if (
    building.shopKind === 'armoury' ||
    building.shopKind === 'alchemist' ||
    building.shopKind === 'arcane' ||
    building.shopKind === 'general' ||
    building.shopKind === 'pawn'
  ) {
    return { openHour: 7, closeHour: 19, open24h: false };
  }
  if (building.shopKind === 'guild' || building.kind === 'castle') {
    return { openHour: 8, closeHour: 18, open24h: false };
  }
  // Private residences / cottages lock up strictly at evening curfew (19:00) through morning (08:00)
  return { openHour: 8, closeHour: 19, open24h: false };
}

export function isBuildingOpenAtHour(
  building: Pick<TownBuilding, 'shopKind' | 'kind'>,
  worldHour: number,
): boolean {
  const sched = getBuildingSchedule(building);
  if (sched.open24h) return true;
  const h = normalizeWorldHour(worldHour);
  return h >= sched.openHour && h < sched.closeHour;
}

export function getBuildingClosedReason(
  building: Pick<TownBuilding, 'shopKind' | 'kind'>,
  worldHour: number,
): string | null {
  if (isBuildingOpenAtHour(building, worldHour)) return null;
  const sched = getBuildingSchedule(building);
  const opensStr = `${sched.openHour.toString().padStart(2, '0')}:00`;
  if (building.shopKind === null && building.kind !== 'castle') {
    return `HOME LOCKED AT NIGHT · OPENS ${opensStr}`;
  }
  if (building.kind === 'castle' || building.shopKind === 'guild') {
    return `GATES LOCKED · OPENS ${opensStr}`;
  }
  return `CLOSED FOR THE NIGHT · OPENS ${opensStr}`;
}

/**
 * Most ambient villagers retire indoors at night (20:00 – 06:00),
 * leaving only ~25% late-night stragglers on the lamplit streets.
 */
export function isCitizenOutAtHour(
  citizenIndex: number,
  worldHour: number,
): boolean {
  if (!isNightHour(worldHour)) return true;
  return citizenIndex % 4 === 0;
}

/**
 * At night, guards, innkeepers, and NPCs with an active ready-to-turn-in or
 * incoming errand stay reachable on the streets, while ordinary merchants and
 * scholars retire indoors until morning.
 */
export function isNpcOutAtHour(
  npc: TownNpc,
  worldHour: number,
  activeQuests: readonly DaggerfallQuest[],
  settlementId: string,
): boolean {
  if (!isNightHour(worldHour)) return true;
  if (npc.role === 'guard' || npc.role === 'innkeeper') return true;
  if (npc.quest) {
    const activeMatch = activeQuests.find((q) => q.id === npc.quest!.id);
    if (activeMatch && activeMatch.status === 'readyToTurnIn') return true;
  }
  const hasIncomingErrand = activeQuests.some(
    (q) =>
      q.isNonCombat &&
      q.status === 'active' &&
      q.targetSettlementId === settlementId &&
      (!q.recipientNpcId || q.recipientNpcId === npc.id),
  );
  if (hasIncomingErrand) return true;
  return false;
}

/**
 * Computes smooth [0..1] lighting blend factors for the 3D town sky, fog,
 * sunlight/moonlight, and night-boosted golden street lanterns.
 */
export function computeTownDaylightFactors(worldHour: number): {
  daylight: number;
  duskWarmth: number;
  nightFactor: number;
} {
  const h = normalizeWorldHour(worldHour);
  let daylight = 1.0;
  if (h < 5.0 || h >= 20.5) {
    daylight = 0.0;
  } else if (h < 7.5) {
    daylight = (h - 5.0) / 2.5;
  } else if (h >= 17.5) {
    daylight = Math.max(0, 1 - (h - 17.5) / 3.0);
  }
  // Smoothstep easing
  const smoothDay = daylight * daylight * (3 - 2 * daylight);
  // Dawn (5.0..7.5) & Dusk (17.5..20.5) peak warm amber-rose glow
  const dawnPeak = h >= 5.0 && h < 8.0 ? Math.sin(((h - 5.0) / 3.0) * Math.PI) : 0;
  const duskPeak = h >= 17.0 && h < 20.5 ? Math.sin(((h - 17.0) / 3.5) * Math.PI) : 0;
  const duskWarmth = Math.max(dawnPeak, duskPeak);
  return {
    daylight: smoothDay,
    duskWarmth,
    nightFactor: 1 - smoothDay,
  };
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function pick<T>(rng: () => number, list: readonly T[]): T {
  return list[Math.floor(rng() * list.length) % list.length];
}

function shuffle<T>(rng: () => number, list: T[]): T[] {
  const arr = [...list];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

const ARCHETYPE_LIST: TownArchetype[] = [
  'grandBoulevard',
  'canalQuarter',
  'citadelRing',
  'marketSquare',
  'windingHamlet',
  'crossroads',
  'canalVenice',
  'terraceHill',
  'labyrinthCasbah',
  'seasidePort',
];

const ARCHETYPE_LABELS: Record<TownArchetype, string> = {
  crossroads: 'Crossroads Ward',
  grandBoulevard: 'Grand Imperial Boulevard',
  canalQuarter: 'Canal Quarter',
  citadelRing: 'Citadel Ring',
  marketSquare: 'Twin Bazaar Squares',
  windingHamlet: 'Winding Old-Quarter',
  canalVenice: 'Grand Twin-Canal Ward',
  terraceHill: 'Stepped Terrace Citadel',
  labyrinthCasbah: 'Red-Night Casbah Lanes',
  seasidePort: 'Seaside Harbor Port',
};

const CENTERPIECES: TownCenterpiece[] = [
  'fountain',
  'obelisk',
  'sakuraTree',
  'bellTower',
  'marketPavilion',
  'lanternGarden',
];

const REGIONAL_PALETTES: TownPaletteTint[] = [
  { name: 'Limestone Meadow', ground: 0x8ea878, paver: 0xc8c2b4, wall: 0xb7b0a0, trim: 0x4d463c, foliage: 0x3b7a4a },
  { name: 'Sunlit Terracotta', ground: 0xc2b088, paver: 0xcfb997, wall: 0xc29374, trim: 0x613a26, foliage: 0x4f8a48 },
  { name: 'Coastal Slate', ground: 0x8aa89c, paver: 0xb8c5cc, wall: 0x94a9b5, trim: 0x2b4c59, foliage: 0x367565 },
  { name: 'Highland Pine', ground: 0x7b9468, paver: 0xb4b8b0, wall: 0x969e98, trim: 0x3b4740, foliage: 0x295e3a },
  { name: 'Autumn Ochre', ground: 0xbda67c, paver: 0xc7b39d, wall: 0xb38a72, trim: 0x5c3424, foliage: 0xc96c32 },
  { name: 'Weeping Willow', ground: 0x7f9c88, paver: 0xb4c2c7, wall: 0x94a3ad, trim: 0x314554, foliage: 0x4e8c7a },
  { name: 'Sandstone Keep', ground: 0xd1c29b, paver: 0xd6cab0, wall: 0xc9bc9e, trim: 0x7a5c30, foliage: 0x62944a },
  { name: 'River Birch', ground: 0x92ad7e, paver: 0xc4c7be, wall: 0xb0b5ab, trim: 0x444f46, foliage: 0x5d9452 },
  { name: 'Red-Night Ochre', ground: 0xb68672, paver: 0xcab09c, wall: 0xc69682, trim: 0x4d232b, foliage: 0x6c6648 },
  { name: 'Port Roger Mirage', ground: 0x8ca684, paver: 0xc8c4ae, wall: 0xb4b89c, trim: 0x3c5244, foliage: 0x4d8260 },
  { name: 'Ba’dan Canal Silt', ground: 0x788e94, paver: 0xb6c0c4, wall: 0x9ea8b0, trim: 0x2c3448, foliage: 0x487670 },
  { name: 'Tamaghis Salt-Crater', ground: 0xbeb4aa, paver: 0xd0c6c2, wall: 0xc4b6b8, trim: 0x543c4e, foliage: 0x687266 },
];

const ROLE_COLORS: Record<TownNpcRole, [string, string]> = {
  guildmaster: ['#b83227', '#f2c14e'],
  innkeeper: ['#c96f28', '#f5e6c4'],
  priest: ['#275ea8', '#8cd8ff'],
  sage: ['#1e7e8c', '#9be8f2'],
  guard: ['#425466', '#f2c14e'],
  merchant: ['#237a57', '#f2d974'],
};

const ROLE_GREETINGS: Record<TownNpcRole, string[]> = {
  guildmaster: [
    'We still do not have the nouns for what came down the north road. Anyway, sign this ledger before the ink cools.',
    'The clouds looked right at my horse and now the horse refuses to eat Tuesday.',
    'Three couriers arrived from Waghdas carrying magnetized crates marked MACHINE PARTS. None of them know what a machine is.',
    'If the Calendar Priests keep cutting hours out of the week, our bounty deadlines will expire before dawn.',
    'The Sovereign at the Castle Keep has been signing royal writs all morning—pay your respects if you want heavier coin.',
    'Read the Articles nailed to the plaza board if you like; every town swears it was founded two centuries before it was built.',
  ],
  innkeeper: [
    'Are you in salt? No matter—the stew is hot and the back wall is only painted bamboo.',
    'The stew tastes like an apology from a lighthouse. Sit down if your knees still bend.',
    'Every pillow upstairs is damp from someone else’s Tuesday. Rent is still ten gold.',
    'Travelers from the Salt Marsh swear a hidden bazaar operates inside the deep vaults. Bring gold, not excuses.',
    'Keep offensive spells sheathed inside city walls—the civic wards hum loud enough to sour the ale.',
    'A passenger from Ba’dan paid with a coin minted next autumn. I bit it anyway; silver is silver.',
  ],
  priest: [
    'Only the stairs remain going up into the blue sky—sweep the top step every Thursday and ask no further.',
    'We rang the bell so hard it forgot it was bronze. Now it only hums like an onion.',
    'Please stop apologizing to the cobblestones. They have already forgiven the mud.',
    'Listen at vespers: the cathedral choir answers a hymn nobody remembers writing.',
    'Heavy Blue Silence presses against the outer gates. Tend your Willpower before stepping into the dark.',
    'The sky is thin as paper over this parish. Whisper your vows before the seam rips wider.',
  ],
  sage: [
    'I sighted the green flash through my brass tripod at dusk and saw three tall ships anchored in dry wheat.',
    'A cabbage told me your fortune, then immediately dissolved into saltwater.',
    'Do not look directly at the horizon when it sneezes. Here, hold this damp parchment.',
    'My astrolabe insists three galaxies overhead are wounded and bleeding salt-glass onto the frost pines.',
    'Flying pests—Glass Moths and Calendar Locusts—have been nesting above the subterranean ramps. Pack arrows or spells.',
    'The six cities were never destroyed; they simply stepped sideways out of the calendar while we were looking north.',
  ],
  guard: [
    'Customs pass, please. Expired empires are still honored at the South Booth on even-numbered mornings.',
    'A badger marched north wearing three hats. I saluted because my mother raised me right.',
    'Nobody leaves through the gate without wiping the copper dust off their boot soles.',
    'The Castle Keep stands open to loyal subjects, though the Jester has been mocking the watch since matins.',
    'Do not stare at that stone staircase leading into empty air on East Lane. It was here before the masonry guild.',
    'Inspect the iron cargo crates if you dare, traveler—compass needles spin backward within five paces of them.',
  ],
  merchant: [
    'Forged parchments aged two hundred years overnight! Slightly sorrowful nails too!',
    'I traded my last mule for a jar of fog and honestly the fog has better manners.',
    'Everything in stock is guaranteed not to remember your childhood. Mostly.',
    'No mythic dragon-steel on my shelves—you will have to pry that from a vault or barter at a hidden dungeon bazaar.',
    'Snow-covered timber from the north, ash-wood from the volcanic passes—everything smells of static this season.',
    'Half our stall awnings were painted in Port Roger style to look like cypress trees from the road. Don’t ask why.',
  ],
};

const RUMORS = [
  ...DARK_UNDERCURRENT_RUMORS,
  'Yesterday the sky cried so loudly my kettle confessed to a crime it never committed.',
  'A surveyor set up a brass tripod by the cistern and swore the whole east street was painted on linen.',
  'My uncle fell asleep during the Walkies and woke up haggling in a market that burned in 1702.',
  'The mayor tried to tax sadness and immediately drowned in loose coins.',
  'Someone left a staircase of nine limestone steps in the side courtyard; birds queue politely at the top step.',
  'At sunset a green flash split the western haze and a white three-masted hull hung in the mist for six seconds.',
  'The clouds have seams today—like stretched canvas trembling slightly in a draft.',
];

const CITIZEN_CHATTER = [
  ...DARK_CITIZEN_CHATTER,
  'We still don’t have the nouns, neighbor.',
  'Are you in salt, or just passing through to Tamaghis?',
  'Do not lean on the false-front wall by the alley—it wobbles when the wind shifts.',
  'That stone snail in the square faces east every morning and north by supper.',
  'My pocket compass points straight at the customs booth’s iron trunks.',
  'Wet socks. Paper sky. Good morning.',
  'I walked through the market on the Walkies and bought three oranges that tasted of rain.',
  'Someone swept the top step of the sky-stairs again. Who keeps going up there?',
  'The paper wind-wheel turns fastest when the air is dead still.',
  'Nothing is true, friend—yet the customs clerk still stamps every sleeve.',
];

const SHOP_PREFIXES = [
  'Salty', 'Iron', 'Weeping', 'Copper', 'Lantern', 'Drifting', 'Ochre',
  'Cloudy', 'Mossy', 'Timber', 'Quiet', 'Broken', 'Saltwater', 'Cerulean',
];

const ARMOURY_SUFFIXES = ['Anvil', 'Forge', 'Armory', 'Bladeworks', 'Steelhouse', 'Smithy'];
const ALCHEMIST_SUFFIXES = ['Apothecary', 'Vial', 'Elixirs', 'Mortar', 'Herbalist', 'Alembic'];
const GENERAL_SUFFIXES = ['Outfitter', 'Bazaar', 'Emporium', 'Provisions', 'Trading Post'];
const PAWN_SUFFIXES = ['Pawnshop', 'Curio & Loan', 'Salvage Exchange', 'Three-Ball Broker', 'Appraisal House'];

const BUILDING_PALETTES: Record<
  TownBuildingKind,
  {
    roofs: string[];
    walls: string[];
    trim: string;
    awning: string;
    hMin: number;
    hMax: number;
    roofStyles: TownRoofStyle[];
  }
> = {
  tavern: {
    roofs: ['#8f3a2e', '#9c4a32', '#7a3b2a'],
    walls: ['#e5d5bc', '#dfd0b8', '#e3d8c1'],
    trim: '#543927',
    awning: '#c94a38',
    hMin: 5.4,
    hMax: 6.8,
    roofStyles: ['gable', 'awning'],
  },
  temple: {
    roofs: ['#2b5e8a', '#356c85', '#2a4f78'],
    walls: ['#e8ebe6', '#dfe6e8', '#e4e8e0'],
    trim: '#c9a24b',
    awning: '#4ea8de',
    hMin: 9.0,
    hMax: 11.8,
    roofStyles: ['dome', 'spire'],
  },
  guild: {
    roofs: ['#34546b', '#6b3e2e', '#3c5e4e'],
    walls: ['#dcd8cc', '#d6d2c4', '#dfd8c8'],
    trim: '#b87d3b',
    awning: '#e6b84c',
    hMin: 7.0,
    hMax: 9.0,
    roofStyles: ['gable', 'spire'],
  },
  armoury: {
    roofs: ['#6e3b30', '#59423a', '#7d402c'],
    walls: ['#d6cec2', '#ccc5bc', '#d4c9bc'],
    trim: '#3a3e45',
    awning: '#d97724',
    hMin: 5.2,
    hMax: 6.6,
    roofStyles: ['gable', 'awning'],
  },
  alchemist: {
    roofs: ['#276955', '#29666e', '#38734c'],
    walls: ['#dce8df', '#d9e3dc', '#e2e8d5'],
    trim: '#334a44',
    awning: '#34b87a',
    hMin: 5.2,
    hMax: 6.8,
    roofStyles: ['dome', 'gable'],
  },
  arcane: {
    roofs: ['#23577a', '#2b6b84', '#1f4a6b'],
    walls: ['#d5e0e6', '#d0dce3', '#dae3e6'],
    trim: '#4fa3d1',
    awning: '#38bdf8',
    hMin: 7.8,
    hMax: 10.6,
    roofStyles: ['spire', 'dome'],
  },
  pawn: {
    roofs: ['#5c3a4f', '#6b4432', '#4a3f5c'],
    walls: ['#dfd4c2', '#d7ccb8', '#e2d7c5'],
    trim: '#b88b3a',
    awning: '#d49a3a',
    hMin: 5.0,
    hMax: 6.4,
    roofStyles: ['awning', 'gable'],
  },
  tower: {
    roofs: ['#2c5e63', '#3b526b', '#5e4638'],
    walls: ['#d1cec6', '#cbd2d6', '#d6d0c8'],
    trim: '#8f5640',
    awning: '#5c9cd4',
    hMin: 11.2,
    hMax: 15.6,
    roofStyles: ['spire', 'dome'],
  },
  market: {
    roofs: ['#b55936', '#a84a32', '#2e7d63', '#c28529'],
    walls: ['#ebd9be', '#e5d6be', '#ede0c8'],
    trim: '#573c2e',
    awning: '#e6b23a',
    hMin: 4.0,
    hMax: 5.0,
    roofStyles: ['awning', 'gable'],
  },
  castle: {
    roofs: ['#4e2426', '#2e3a4a', '#5c2b22'],
    walls: ['#bfb9ac', '#b6b2a8', '#c4beb2'],
    trim: '#c9a042',
    awning: '#b83227',
    hMin: 11.2,
    hMax: 14.4,
    roofStyles: ['spire', 'dome'],
  },
  house: {
    roofs: ['#42586b', '#754c3b', '#3f5c4e', '#695342', '#4a6354', '#7a4b3f'],
    walls: ['#e8e1d5', '#dfe3e0', '#e5dfd0', '#dce3e6', '#e8ddd2'],
    trim: '#453b32',
    awning: '#7d92a3',
    hMin: 4.4,
    hMax: 6.8,
    roofStyles: ['gable', 'awning'],
  },
};

export function getItemBuyPrice(itemId: string): number {
  return getItemBasePrice(itemId);
}

export function getItemSellPrice(itemId: string): number {
  return Math.max(8, Math.round(getItemBuyPrice(itemId) * 0.42));
}

const MAGIC_SHOP_META: Record<
  MagicShopSpecialty,
  {
    signText: string;
    titles: readonly string[];
    awning: string;
    roof: string;
    description: string;
    stockPool: readonly string[];
    highTierPool: readonly string[];
  }
> = {
  pyromancy: {
    signText: 'PYROMANCY',
    titles: ['The Cinder Scriptorium', 'Furnace of Red Ink', 'Ember & Ash Arcanum', 'Solaris Kiln-Books'],
    awning: '#d94826',
    roof: '#7a2c1f',
    description: 'Scorched vellum shelves reeking of sulfur. Fire & Alchemy Spellbooks, Staves of Fire, and evocation wands.',
    stockPool: [
      'bookFlames', 'bookAlchemy', 'bookMinorMagic', 'tomeFoxfire', 'tomeFireball',
      'staffOfFire', 'staffOfAlchemy', 'wizardHat', 'archmageRobe', 'wandFlame', 'wandAcid', 'ringProtectionFire',
    ],
    highTierPool: [
      'bookScorching', 'bookEverburning', 'bookDragon', 'bookTrismegistus',
      'tomeFireStorm', 'staffOfWizardry', 'ringWizardry', 'amuletMagicRegen', 'scarfResistance',
    ],
  },
  cryomancy: {
    signText: 'CRYOMANCY',
    titles: ['The Salt-Glass Sanctum', 'Hoarfrost Codex Hall', 'Glacier Astrolabe', 'Glacierbound Scriptorium'],
    awning: '#38bdf8',
    roof: '#225978',
    description: 'Rime-crusted shelves humming in the chill. Ice, Air & Translocation Spellbooks and Staves of Cold & Air.',
    stockPool: [
      'bookFrost', 'bookAir', 'bookSpatialTranslocations', 'tomeFreeze', 'tomeOzocubuArmour', 'tomeBlink',
      'staffOfCold', 'staffOfAir', 'wizardHat', 'wandIceblast', 'ringProtectionCold', 'ringIce',
    ],
    highTierPool: [
      'bookIce', 'bookOzocubu', 'bookSky', 'bookWarp', 'bookTundra',
      'tomeDispersal', 'ringWizardry', 'ringFlight', 'amuletReflection', 'crownOfWill',
    ],
  },
  hexNecro: {
    signText: 'HEX & NECRO',
    titles: ['The Ossuary Lectern', 'Malediction & Ledger', 'Black Bell Grimoires', 'Veiled Hex-Works'],
    awning: '#a855f7',
    roof: '#4b2363',
    description: 'Candle-waxed ledgers of Hexes, Necromancy & Summoning: Maledictions, Unlife, Callings & Staves of Death.',
    stockPool: [
      'bookMaledictions', 'bookNecromancy', 'bookCallings', 'tomePain', 'tomeSlow', 'tomeConfuse',
      'staffOfDeath', 'staffOfSummoning', 'wandMindburst', 'wandCharming', 'wandParalysis', 'ringPositiveEnergy',
    ],
    highTierPool: [
      'bookDebilitation', 'bookUnlife', 'bookDreams', 'bookFenFolio', 'bookMisfortune',
      'tomePetrify', 'tomeAgony', 'ringWillpower', 'ringStealth', 'amuletClarity', 'cloakMr',
    ],
  },
  conjuration: {
    signText: 'CONJURATION',
    titles: ['Tower of Iron & Spark', 'The Astral Conduit', 'Storm-Lens Arcanum', 'Minraud Tomeworks'],
    awning: '#5c8cff',
    roof: '#263f73',
    description: 'Crackling brass astrolabes and pure Conjuration, Earth & Battle Spellbooks, Staves, and Arcane Evocables.',
    stockPool: [
      'bookConjurations', 'bookGeomancy', 'bookMinorMagic', 'bookBattle', 'tomeMagicDart', 'tomeIronShot',
      'staffOfDestruction', 'staffOfEarth', 'staffOfWizardry', 'archmageRobe', 'wandLight', 'wandQuicksilver',
    ],
    highTierPool: [
      'bookIron', 'bookPower', 'bookStorms', 'bookEarth', 'bookMaxwellMemoranda',
      'staffOfPower', 'hatPondering', 'ringMagicalPower', 'ringWizardry', 'evokeLightningRod', 'evokeCrystalBall',
    ],
  },
};

const ALL_MAGIC_SPECIALTIES: readonly MagicShopSpecialty[] = [
  'pyromancy',
  'cryomancy',
  'hexNecro',
  'conjuration',
];

function generateShopStock(
  rng: () => number,
  shopKind: TownShopKind,
  settlementSize: WorldSettlement['size'],
  playerXl: number,
  magicSpecialty?: MagicShopSpecialty | null,
): ShopStockItem[] {
  const tierBoost =
    settlementSize === 'capital' ? 3 : settlementSize === 'city' ? 2 : settlementSize === 'town' ? 1 : 0;
  const count =
    shopKind === 'tavern' || shopKind === 'temple'
      ? 0
      : Math.min(8, 4 + tierBoost + (rng() < 0.5 ? 1 : 0));

  if (count === 0) return [];

  let pool: string[] = [];
  if (shopKind === 'armoury') {
    pool = [
      'arrowBundle',
      'boltBundle',
      'daggerIron',
      'shortSword',
      'quickDagger',
      'rapier',
      'falchion',
      'ironBroadsword',
      'handAxe',
      'warAxe',
      'broadAxe',
      'whipLeather',
      'flangedMace',
      'spikedClub',
      'ironSpear',
      'barbedTrident',
      'quarterstaff',
      'huntingSling',
      'shortbow',
      'boomerang',
      'buckler',
      'kiteShield',
      'leatherArmour',
      'animalHide',
      'ringMailPosEnergy',
      'clothTrousers',
      'leatherLeggings',
      'leatherGrips',
      'ironGauntlets',
      'ironHelm',
      'hornedHelm',
      'leatherBoots',
      'ironGreaves',
      'bootsRunning',
      'cloakEvasion',
      'scarfShadows',
    ];
    if (tierBoost >= 2 || playerXl >= 4) {
      pool.push(
        'rapierOfSpeed',
        'flamingScimitar',
        'scimitarFreezing',
        'doubleSword',
        'broadAxeFreezing',
        'venomBattleaxe',
        'shockMorningstar',
        'ironFlail',
        'direFlail',
        'cathedralHalberd',
        'orcbowFlaming',
        'longbow',
        'handCannonAcid',
        'silverJavelin',
        'throwingNet',
        'chainMail',
        'scaleMailFire',
        'steamDragonScales',
        'acidDragonScales',
        'kiteShieldReflection',
        'chainChausses',
        'studdedGreaves',
        'gauntletsStrength',
        'glovesArchery',
        'glovesSlaying',
        'shadowsilkGloves',
        'bootsJumping',
        'bootsRampage',
        'bootsShadowstep',
        'scarfResistance',
        'cloakPreservation',
        'helmSeeInvisible',
      );
    }
    if (tierBoost >= 3 || playerXl >= 7) {
      pool.push(
        'quickBlade',
        'krisOfPain',
        'freezingBlade',
        'claymore',
        'battleaxeVampiric',
        'stormExecutioner',
        'drainingEveningstar',
        'greatMaceHeavy',
        'glaiveOfReach',
        'lajatangOfSpeed',
        'arbalest',
        'longbowPenetration',
        'towerShield',
        'kiteShieldResistance',
        'plateOfMight',
        'swampDragonScales',
        'quicksilverDragonScales',
        'plateGreaves',
        'runedTassets',
        'spellweaverWraps',
        'glovesInfusion',
        'bootsArcaneStride',
        'bootsFlying',
        'bootsPurity',
        'ringSlaying',
        'ringEvasion',
        'ringStrength',
        'ringDexterity',
        'amuletReflection',
        'amuletAcrobat',
      );
    }
  } else if (shopKind === 'alchemist') {
    pool = [
      'potionHealing',
      'potionHealing',
      'potionHealWounds',
      'potionHealWounds',
      'potionEnlightenment',
      'potionHaste',
      'potionMight',
      'potionBrilliance',
      'potionResistance',
      'potionBerserk',
      'potionInvisibility',
      'potionLignification',
      'scrollBlink',
      'scrollTeleport',
      'scrollMapping',
      'scrollFog',
      'scrollFear',
      'scrollSilence',
      'scrollButterflies',
      'scrollPoison',
      'scrollAmnesia',
    ];
    if (tierBoost >= 2 || playerXl >= 4) {
      pool.push(
        'potionAmbrosia', 'potionAttraction', 'potionMutation',
        'scrollImmolation', 'scrollSummoning', 'scrollVulnerability', 'scrollBrandWeapon',
        'scrollEnchantWeapon', 'scrollEnchantArmour', 'scrollNoise', 'scrollAmnesia',
      );
    }
    if (tierBoost >= 3 || playerXl >= 7) {
      pool.push('potionExperience', 'scrollTorment', 'scrollAcquirement');
    }
  } else if (shopKind === 'arcane') {
    const spec = MAGIC_SHOP_META[magicSpecialty ?? 'conjuration'];
    pool = [...spec.stockPool, 'scrollAmnesia'];
    if (tierBoost >= 2 || playerXl >= 5) {
      pool.push(...spec.highTierPool, 'scrollAmnesia');
    }
  } else if (shopKind === 'pawn') {
    pool = [
      'leatherLeggings',
      'chainChausses',
      'leatherGrips',
      'ironGauntlets',
      'spellweaverWraps',
      'shadowsilkGloves',
      'leatherBoots',
      'bootsShadowstep',
      'bootsJumping',
      'bootsPurity',
      'ringProtection',
      'ringSlaying',
      'ringEvasion',
      'ringWillpower',
      'ringStealth',
      'ringSeeInvisible',
      'ringResistCorrosion',
      'amuletAcrobat',
      'amuletFaith',
      'amuletGuardianSpirit',
      'amuletRegeneration',
      'amuletVitality',
      'amuletWard',
      'talismanBeast',
      'talismanFlux',
      'talismanMaw',
      'talismanSerpent',
      'talismanBlade',
      'evokePhialOfFloods',
      'evokeTremorstones',
      'evokeBoxOfBeasts',
      'evokeSackOfSpiders',
      'evokeCondenserVane',
      'rapier',
      'broadAxe',
      'ironFlail',
      'wandFlame',
      'wandAcid',
      'wandDigging',
      'wandRoots',
      'scrollEnchantWeapon',
      'scrollEnchantArmour',
      'scrollBrandWeapon',
      'scrollAmnesia',
      'potionHealing',
    ];
  } else if (shopKind === 'guild') {
    pool = [
      'arrowBundle',
      'flamingScimitar',
      'warAxe',
      'shockMorningstar',
      'longbow',
      'silverJavelin',
      'throwingNet',
      'kiteShield',
      'chainMail',
      'chainChausses',
      'ironGauntlets',
      'bootsRunning',
      'scrollEnchantWeapon',
      'scrollEnchantArmour',
      'scrollBrandWeapon',
      'potionHealWounds',
      'potionHealing',
      'potionHaste',
      'potionBrilliance',
      'bookMinorMagic',
      'bookBattle',
      'tomeBlink',
      'ringSlaying',
      'ringWillpower',
      'amuletGuardianSpirit',
      'amuletFaith',
      'talismanBeast',
      'evokeBoxOfBeasts',
    ];
  } else {
    pool = [
      'arrowBundle',
      'boltBundle',
      'boomerang',
      'throwingNet',
      'potionHealing',
      'potionHealWounds',
      'potionBrilliance',
      'potionMight',
      'potionHaste',
      'potionEnlightenment',
      'scrollBlink',
      'scrollMapping',
      'scrollFog',
      'scrollTeleport',
      'shortSword',
      'huntingSling',
      'shortbow',
      'buckler',
      'leatherArmour',
      'clothTrousers',
      'leatherGrips',
      'leatherBoots',
      'bootsRunning',
      'bookMinorMagic',
      'tomeMagicDart',
      'talismanBeast',
      'amuletAcrobat',
    ];
  }

  // Strictly forbid Epic/Legendary/Relic top-tier treasures in normal town shops,
  // and keep Rare gear genuinely scarce in the early game!
  const filteredPool = Array.from(new Set(pool)).filter((id) => {
    if (isUltraLootItem(id)) return false;
    const def = ITEMS[id];
    if (!def) return false;
    const rar = def.rarity ?? 'common';
    if (rar === 'epic' || rar === 'legendary' || rar === 'relic') return false;
    if (rar === 'rare') {
      if (playerXl <= 2) return false;
      if (playerXl <= 4 && tierBoost < 2) return false;
    }
    return true;
  });
  const shuffled = shuffle(rng, filteredPool);
  const chosen: ShopStockItem[] = [];

  // Guarantee Armoury always stocks Arrows so archers never run dry in town
  if (shopKind === 'armoury' && ITEMS.arrowBundle) {
    chosen.push({
      itemId: 'arrowBundle',
      price: getItemBuyPrice('arrowBundle'),
      stock: 6,
    });
  }

  let rareInShop = 0;
  for (const itemId of shuffled) {
    if (chosen.length >= count) break;
    if (chosen.some((c) => c.itemId === itemId)) continue;
    const def = ITEMS[itemId];
    if (!def) continue;
    if ((def.rarity ?? 'common') === 'rare') {
      if (rareInShop >= (playerXl >= 7 ? 2 : 1) || (playerXl <= 5 && rng() > 0.25)) continue;
      rareInShop++;
    }
    const basePrice = getItemBuyPrice(itemId);
    const mult = 0.9 + rng() * 0.22;
    const price = Math.max(12, Math.round((basePrice * mult) / 5) * 5);
    const isConsumable =
      def.category === 'potion' ||
      def.category === 'scroll' ||
      def.category === 'tome' ||
      def.category === 'ammo' ||
      def.category === 'throwable';
    chosen.push({
      itemId,
      price,
      stock: isConsumable ? 3 + Math.floor(rng() * 4) : 1,
    });
  }
  return chosen;
}

export function buildShopSignText(
  shopKind: TownShopKind | null,
  magicSpecialty?: MagicShopSpecialty | null,
): string {
  switch (shopKind) {
    case 'armoury':
      return 'ARMORY';
    case 'alchemist':
      return 'ALCHEMY';
    case 'arcane':
      return magicSpecialty ? MAGIC_SHOP_META[magicSpecialty].signText : 'ARCANE';
    case 'tavern':
      return 'INN';
    case 'temple':
      return 'TEMPLE';
    case 'guild':
      return 'GUILD';
    case 'general':
      return 'MARKET';
    case 'pawn':
      return 'PAWN SHOP';
    default:
      return '';
  }
}

const TEMPLE_TITLES: Record<Exclude<GodId, 'none'>, readonly string[]> = {
  okawaru: ['Bastion of Varkhal', 'Iron Hall of Varkhal', 'Chapel of Varkhal'],
  trog: ['Red Kiln of Khorgath', 'Blood Hearth of Khorgath', 'Slaughter-Shrine of Khorgath'],
  wuJian: ['Dojo of Shen-Kai', 'Cloud Pavilion of Shen-Kai', 'Hall of the Stance'],
  vehumet: ['Sanctum of Veth-Ra', 'Spire of Veth-Ra', 'Observatory of Veth-Ra'],
  sifMuna: ['Atheneum of Orphela', 'Sunken Library of Orphela', 'Scriptorium of Orphela'],
  makhleb: ['Altar of Humwawa', 'Red Chapel of Humwawa', 'Charnel Shrine of Humwawa'],
  kikubaaqudgha: ['Ossuary of Morvath', 'Bone Choir of Morvath', 'Crypt-Chapel of Morvath'],
  hepliaklqana: ['Loom of Solvane', 'Hall of Ancestors', 'Memory Chapel of Solvane'],
  dithmenos: ['Eclipse Nave of Nyxalis', 'Velvet Cloister of Nyxalis', 'Dusk Shrine of Nyxalis'],
  qazlal: ['Tempest Spire of Vorthex', 'Brass Bell-Hall of Vorthex', 'Storm Nave of Vorthex'],
  elyvilon: ['Abbey of Saelis', 'Sanctuary of Saelis', 'Mercy Chapel of Saelis'],
  gozag: ['Vault of Kallix', 'Gilded House of Kallix', 'Counting Temple of Kallix'],
  shiningOne: ['Solar Cathedral', 'Halo Basilica of the Solar Sovereign', 'Radiant Chapterhouse'],
  zin: ['Silver Recitation Hall', 'Axiom Court of Caldrex', 'Sanctuary of Law'],
  ru: ['Silent Shrine of Thaloren', 'Hall of the Severed', 'Ascetic Cloister of Thaloren'],
  ashenzari: ['Bound Observatory', 'Fettered Nave of Veilkarn', 'Oracle Vault'],
  xom: ['Fool’s Chapel of Jestrav', 'Crooked Bell-House', 'Whimsy Pavilion'],
  jiyva: ['Gelatinous Cistern', 'Oozing Shrine of Glorrath', 'Acidic Cloister'],
  cheibriados: ['Pendulum Abbey', 'Hall of Measured Steps', 'Stillness Nave of Mordren'],
  uskayaw: ['Revelry Hall of Kadenza', 'Drum-Court of the Dancer', 'Crimson Stage'],
  fedhas: ['Overgrown Conservatory', 'Mycelial Chapel of Mycelor', 'Briar Sanctum'],
  lugonu: ['Rift-Gate Chapel', 'Crooked Altar of Ulvaris', 'Abyssal Threshold'],
};

const ECUMENICAL_SKYBOXES: readonly SkyboxTheme[] = [
  'alabasterHazeHorizon',
  'stratosphericVaporStreaks',
  'kojimaParticleGlare',
  'paleCyanVelocityMist',
  'overexposedSilverDrift',
  'twilightVioletHazeStream',
  'invertedCathedralSpires',
  'weepingUnblinkingEye',
  'floatingFacelessMonoliths',
  'hollowTwinMoons',
  'brokenAstrolabeHaze',
  'weepingMarbleBusts',
  'threeEclipsingRings',
  'drownedBellTowers',
  'redNightFurnace',
  'paperThinSky',
  'phosphorescentBlueTwilight',
  'saffronSmokeSky',
  'paintedMirageSky',
];

const ECUMENICAL_CITY_NAMES: readonly string[] = [
  'Pantheopolis',
  'Seven-Bell Crossing',
  'The Thousand Altars',
  'Votive Spire',
  'Choir of Marble',
  'Saintless Haven',
  'Litany Ward',
  'The Weeping Nave',
];

function buildShopDescription(
  shopKind: TownShopKind | null,
  settlement: WorldSettlement,
  templeGodId?: Exclude<GodId, 'none'> | null,
  magicSpecialty?: MagicShopSpecialty | null,
): string {
  switch (shopKind) {
    case 'armoury':
      return 'Forged weapons, shields, chest plates, leg armor, gauntlets, and boots.';
    case 'alchemist':
      return 'Distilled elixirs, cleansing tinctures, and tactical scrolls.';
    case 'arcane':
      return magicSpecialty
        ? MAGIC_SHOP_META[magicSpecialty].description
        : 'Grimoires, wands, and arcane instruments.';
    case 'pawn':
      return 'Buys dungeon salvage for honest coin and stocks second-hand curios, rings, and armor.';
    case 'tavern':
      return `${settlement.tavernName}. Warm hearth, local rumors, and lodging until dawn.`;
    case 'temple': {
      const god = templeGodId ? GODS[templeGodId] : null;
      return god
        ? `Sacred house of ${god.name} (${god.title}). ${god.passiveText}`
        : `${settlement.templeName}. A quiet stone altar under the sky.`;
    }
    case 'guild':
      return `${settlement.guildName}. Contracts, provisions, and iron-bound ledgers.`;
    case 'general':
      return 'Traveling packs, arrows, antidotes, and everyday supplies.';
    default:
      return `${settlement.name} residence.`;
  }
}

/**
 * Deterministically generates a radically varied, walkable 3D open-air Daggerfall Town or City.
 * Features 6 distinct street/plaza archetypes, regional color palettes, functional enterable shops,
 * naturally positioned quest-givers near their landmarks, and ambient walking townsfolk!
 */
/**
 * Ruler seats (Castles, Manors, and Governor's Estates) are rare landmarks of local power:
 * - Hamlets NEVER have a ruler seat.
 * - Small towns occasionally hold a Lord's Manor, Estate, or small keep (~26%).
 * - Cities often hold a Manor, Estate, or Castle (~48%).
 * - Provincial capitals ALWAYS boast a grand Castle or Imperial Estate.
 */
export function settlementHasCastle(settlement: WorldSettlement): boolean {
  if (settlement.size === 'hamlet') return false;
  if (settlement.size === 'capital') return true;
  const roll = Math.abs(((settlement.seed >>> 7) ^ Math.imul(settlement.seed | 0, 2654435761)) >>> 0) % 100;
  if (settlement.size === 'city') return roll < 48;
  return roll < 26;
}

export function resolveRulerSeatStyle(settlement: WorldSettlement): 'castle' | 'manor' | 'estate' {
  const roll = Math.abs(((settlement.seed >>> 4) ^ Math.imul(settlement.seed | 0, 1597334677)) >>> 0) % 100;
  if (settlement.size === 'town') {
    if (roll < 65) return 'manor';
    if (roll < 85) return 'estate';
    return 'castle';
  }
  if (settlement.size === 'city') {
    if (roll < 38) return 'manor';
    if (roll < 60) return 'estate';
    return 'castle';
  }
  // Capitals are predominantly grand castles, with occasional imperial estates or grand manors
  if (roll < 70) return 'castle';
  if (roll < 90) return 'estate';
  return 'manor';
}

export function castleHasMoat(
  settlement: WorldSettlement,
  seatStyle: 'castle' | 'manor' | 'estate',
): boolean {
  if (seatStyle !== 'castle') return false;
  const roll = Math.abs(((settlement.seed >>> 11) ^ Math.imul(settlement.seed | 0, 2246822519)) >>> 0) % 100;
  return roll < 58;
}

export function generateTownLayout(
  worldSeed: number,
  settlement: WorldSettlement,
  playerXl: number,
  existingActiveQuests: DaggerfallQuest[] = [],
  completedQuestIds: Set<string> = new Set(),
  questsCompleted = 0,
  options?: { ecumenicalCity?: boolean; forceCastle?: boolean; worldRank?: number },
): TownLayout {
  const isEcumenicalCity = Boolean(options?.ecumenicalCity);
  const hasCastle =
    !isEcumenicalCity && (Boolean(options?.forceCastle) || settlementHasCastle(settlement));
  const rng = mulberry32((settlement.seed ^ Math.imul(worldSeed | 0, 2654435761) ^ 0x51a7b3) >>> 0);
  const usedFirstNames = new Set<string>();
  const lore = isEcumenicalCity
    ? {
        motto: 'Every stone kneels to a different sky',
        history:
          'An unmapped pilgrimage city drifting between kingdoms, where rival chapels crowd every courtyard and bells ring out of tune.',
        signatureDish: 'Salt-wafer bread and candle-wine',
        omen: 'Travelers who stray between cities sometimes stumble upon a city where every street corner houses a different god.',
        notices: [
          'ECUMENICAL DECREE — All five shrines hold vigil simultaneously; swear your oath before leaving the gates.',
          'LOST PILGRIM — If your road vanished into checkered mist, follow any cardinal gate onward to your destination.',
          'BELL-RINGERS WANTED — Must tolerate contradictory hymns and weeping statuary.',
        ],
      }
    : generateTownLore(rng, settlement);
  const gridSize = isEcumenicalCity
    ? 40
    : settlement.size === 'capital'
      ? 48
      : settlement.size === 'city'
        ? 40
        : settlement.size === 'town'
          ? 32
          : 26;
  const tileSize = TOWN_TILE_SIZE;
  const mid = Math.floor(gridSize / 2);

  // Pick Archetype based on settlement seed + size bias (10 unique layouts; Seaside Ports are occasional ~15%)
  let archetypePool: TownArchetype[];
  if (settlement.size === 'hamlet') {
    archetypePool = ['windingHamlet', 'canalQuarter', 'marketSquare', 'crossroads', 'labyrinthCasbah'];
  } else if (settlement.size === 'capital') {
    archetypePool = ['grandBoulevard', 'citadelRing', 'canalVenice', 'terraceHill', 'marketSquare', 'seasidePort'];
  } else {
    archetypePool = ARCHETYPE_LIST;
  }
  const nearWater = isLocationNearWater(worldSeed, settlement.wx, settlement.wz);
  const portRoll = Math.abs(((settlement.seed >>> 9) ^ Math.imul(settlement.seed | 0, 1597334677)) >>> 0) % 100;
  const isCoastalPort =
    !isEcumenicalCity &&
    settlement.size !== 'hamlet' &&
    nearWater &&
    (settlement.isPort !== undefined ? settlement.isPort : portRoll < 78);
  const archetype: TownArchetype = isEcumenicalCity
    ? 'citadelRing'
    : isCoastalPort
      ? 'seasidePort'
      : archetypePool.filter((a) => a !== 'seasidePort')[
          Math.abs(settlement.seed >>> 2) % archetypePool.filter((a) => a !== 'seasidePort').length
        ];
  const archetypeLabel = isEcumenicalCity ? 'ECUMENICAL CITY OF TEMPLES' : ARCHETYPE_LABELS[archetype];
  const centerpiece: TownCenterpiece = isEcumenicalCity
    ? 'obelisk'
    : hasCastle
      ? // Keep the ceremonial sightline to the front-and-center Castle Keep unobstructed!
        ((settlement.seed >>> 5) & 1) === 0
        ? 'lanternGarden'
        : 'fountain'
      : CENTERPIECES[Math.abs(settlement.seed >>> 5) % CENTERPIECES.length];
  const paletteTint: TownPaletteTint = isEcumenicalCity
    ? {
        name: 'Checkered Sanctum',
        ground: 0x8f7c80,
        paver: 0xd4cbc2,
        wall: 0xbdaea8,
        trim: 0x5c363e,
        foliage: 0x456e64,
      }
    : REGIONAL_PALETTES[Math.abs(settlement.seed >>> 8) % REGIONAL_PALETTES.length];
  const isOpenTown = isEcumenicalCity
    ? false
    : settlement.size === 'hamlet' ||
      archetype === 'windingHamlet' ||
      (settlement.size === 'town' && ((settlement.seed >>> 11) & 1) === 1) ||
      (archetype === 'crossroads' && settlement.size !== 'capital');

  const baseFloor: FloorStyle = isEcumenicalCity
    ? 'marble'
    : settlement.biome === 'forest'
      ? 'forest'
      : settlement.biome === 'marble'
        ? 'marble'
        : settlement.biome === 'meat'
          ? 'meat'
          : settlement.biome === 'ice'
            ? 'ice'
            : settlement.biome === 'swamp'
              ? 'swamp'
              : settlement.biome === 'red_night'
                ? 'red_night'
                : 'flagstone';

  const tiles: DungeonTile[] = new Array(gridSize * gridSize);
  for (let gz = 0; gz < gridSize; gz++) {
    for (let gx = 0; gx < gridSize; gx++) {
      const isBorder = gx === 0 || gz === 0 || gx === gridSize - 1 || gz === gridSize - 1;
      tiles[gz * gridSize + gx] = {
        gx,
        gz,
        solid: isBorder,
        roomId: 0,
        elevation: 0,
        ceilingY: 32,
        openSky: true,
        isPlatform: false,
        pitFloorY: 0,
        rampDir: null,
        rampLowY: 0,
        rampHighY: 0,
        floorStyle: baseFloor,
        wallStyle: settlement.biome,
      };
    }
  }

  // Track street mask, plaza center tile, canal/harbor water tiles, piers/bridges & port boats
  const streetMask = new Uint8Array(gridSize * gridSize);
  const waterMask = new Uint8Array(gridSize * gridSize);
  const waterTiles: { gx: number; gz: number }[] = [];
  const bridges: { gx: number; gz: number; horizontal: boolean }[] = [];
  const portBoats: { x: number; z: number; yaw: number; sailColor: number; scale: number }[] = [];

  const markStreet = (gx: number, gz: number) => {
    if (gx <= 0 || gz <= 0 || gx >= gridSize - 1 || gz >= gridSize - 1) return;
    streetMask[gz * gridSize + gx] = 1;
    tiles[gz * gridSize + gx].floorStyle = 'flagstone';
  };

  const carveRectStreet = (x0: number, z0: number, x1: number, z1: number) => {
    for (let gz = Math.min(z0, z1); gz <= Math.max(z0, z1); gz++) {
      for (let gx = Math.min(x0, x1); gx <= Math.max(x0, x1); gx++) {
        markStreet(gx, gz);
      }
    }
  };

  // Determine asymmetric plaza center & spawn coordinates per archetype
  let plazaGx = mid;
  let plazaGz = mid;
  let gateGx = mid;
  let spawnGx = mid;
  let spawnGz = Math.min(gridSize - 4, mid + 6);

  if (archetype === 'grandBoulevard') {
    // Sweeping wide royal avenue N->S (7 tiles broad), twin promenades, and monumental plaza!
    plazaGx = mid;
    plazaGz = mid - 2;
    gateGx = mid;
    spawnGx = mid;
    spawnGz = gridSize - 5;

    carveRectStreet(mid - 3, 2, mid + 3, gridSize - 3);
    carveRectStreet(mid - 5, plazaGz - 4, mid + 5, plazaGz + 4);
    const westLane = Math.max(4, mid - 10);
    const eastLane = Math.min(gridSize - 5, mid + 10);
    carveRectStreet(westLane, 3, westLane + 2, gridSize - 4);
    carveRectStreet(eastLane - 2, 3, eastLane, gridSize - 4);
    carveRectStreet(3, 5, gridSize - 4, 7);
    carveRectStreet(3, mid + 4, gridSize - 4, mid + 6);
    carveRectStreet(3, gridSize - 4, gridSize - 4, gridSize - 3);
  } else if (archetype === 'canalQuarter') {
    // Shimmering East-West canal slicing a broad waterfront city with wide arched bridges & quays!
    const canalZ = mid + (rng() < 0.5 ? -1 : 1);
    plazaGx = mid + (rng() < 0.5 ? -3 : 3);
    plazaGz = Math.max(6, canalZ - 5);
    gateGx = mid;
    spawnGx = mid;
    spawnGz = Math.min(gridSize - 4, canalZ + 5);

    carveRectStreet(2, canalZ - 3, gridSize - 3, canalZ - 1);
    carveRectStreet(2, canalZ + 2, gridSize - 3, canalZ + 4);
    carveRectStreet(plazaGx - 4, plazaGz - 3, plazaGx + 4, plazaGz + 3);
    carveRectStreet(mid - 2, 2, mid + 2, gridSize - 3);
    carveRectStreet(2, 2, 3, gridSize - 3);
    carveRectStreet(gridSize - 4, 2, gridSize - 3, gridSize - 3);
    carveRectStreet(2, 2, gridSize - 3, 3);
    carveRectStreet(2, gridSize - 4, gridSize - 3, gridSize - 3);

    const bridgeXs = [Math.max(5, mid - 8), mid, Math.min(gridSize - 6, mid + 8)];
    const bridgeXSet = new Set<number>();
    for (const bx of bridgeXs) {
      bridgeXSet.add(bx);
      bridgeXSet.add(bx - 1);
      bridgeXSet.add(bx + 1);
    }

    for (let gz = canalZ; gz <= canalZ + 1; gz++) {
      for (let gx = 1; gx < gridSize - 1; gx++) {
        if (bridgeXSet.has(gx)) {
          markStreet(gx, gz);
          bridges.push({ gx, gz, horizontal: false });
        } else {
          waterMask[gz * gridSize + gx] = 1;
          streetMask[gz * gridSize + gx] = 0;
          tiles[gz * gridSize + gx].solid = true;
          waterTiles.push({ gx, gz });
        }
      }
    }
  } else if (archetype === 'citadelRing') {
    // Broad concentric ring-boulevard surrounding an expansive central plaza + wide radial avenues!
    plazaGx = mid;
    plazaGz = mid;
    gateGx = mid;
    spawnGx = mid;
    spawnGz = Math.min(gridSize - 4, mid + 8);

    const innerR = 5.4;
    const ringInner = Math.max(8.2, gridSize * 0.28);
    const ringOuter = ringInner + 3.0;

    for (let gz = 2; gz < gridSize - 2; gz++) {
      for (let gx = 2; gx < gridSize - 2; gx++) {
        const dist = Math.hypot(gx - mid, gz - mid);
        if (dist <= innerR || (dist >= ringInner && dist <= ringOuter)) {
          markStreet(gx, gz);
        }
      }
    }
    carveRectStreet(mid - 2, 2, mid + 2, gridSize - 3);
    carveRectStreet(2, mid - 2, gridSize - 3, mid + 2);
  } else if (archetype === 'marketSquare') {
    // Twin sprawling West & East Bazaar Plazas linked by a broad central esplanade!
    const offset = Math.max(6, Math.floor(gridSize * 0.21));
    plazaGx = mid - offset;
    plazaGz = mid;
    const eastPlazaGx = mid + offset;
    gateGx = mid;
    spawnGx = mid;
    spawnGz = gridSize - 4;

    carveRectStreet(plazaGx - 4, mid - 4, plazaGx + 4, mid + 4);
    carveRectStreet(eastPlazaGx - 4, mid - 4, eastPlazaGx + 4, mid + 4);
    carveRectStreet(plazaGx, mid - 2, eastPlazaGx, mid + 2);
    carveRectStreet(mid - 2, 2, mid + 2, gridSize - 3);
    carveRectStreet(3, 3, gridSize - 4, 4);
    carveRectStreet(3, gridSize - 5, gridSize - 4, gridSize - 4);
    carveRectStreet(2, 3, 3, gridSize - 4);
    carveRectStreet(gridSize - 4, 3, gridSize - 3, gridSize - 4);
  } else if (archetype === 'windingHamlet') {
    // Sweeping sunlit village green and wide meandering country roads!
    const dir = rng() < 0.5 ? -1 : 1;
    plazaGx = mid + dir * 3;
    plazaGz = mid - 1;
    gateGx = mid - dir * 2;
    spawnGx = mid + dir * 2;
    spawnGz = gridSize - 4;

    carveRectStreet(plazaGx - 4, plazaGz - 3, plazaGx + 4, plazaGz + 4);
    carveRectStreet(plazaGx - 2, Math.max(4, plazaGz - 6), plazaGx + 2, plazaGz);
    carveRectStreet(
      Math.min(plazaGx, gateGx) - 2,
      Math.max(4, plazaGz - 6),
      Math.max(plazaGx, gateGx) + 2,
      Math.max(6, plazaGz - 4),
    );
    carveRectStreet(gateGx - 2, 2, gateGx + 2, Math.max(6, plazaGz - 4));
    carveRectStreet(plazaGx - 2, plazaGz, plazaGx + 2, Math.min(gridSize - 5, plazaGz + 4));
    carveRectStreet(
      Math.min(plazaGx, spawnGx) - 2,
      Math.min(gridSize - 6, plazaGz + 3),
      Math.max(plazaGx, spawnGx) + 2,
      Math.min(gridSize - 4, plazaGz + 5),
    );
    carveRectStreet(spawnGx - 2, Math.min(gridSize - 6, plazaGz + 4), spawnGx + 2, gridSize - 3);
    carveRectStreet(3, mid + 2, gridSize - 4, mid + 4);
    carveRectStreet(3, 5, mid - dir * 1, 7);
    carveRectStreet(3, 4, 4, gridSize - 4);
    carveRectStreet(gridSize - 5, 4, gridSize - 4, gridSize - 4);
  } else if (archetype === 'canalVenice') {
    // Dual intersecting Grand Canals with wide sunlit quays & sweeping bridges!
    plazaGx = mid + 6;
    plazaGz = mid - 6;
    gateGx = mid - 5;
    spawnGx = mid - 5;
    spawnGz = gridSize - 4;

    carveRectStreet(2, 2, gridSize - 3, 3);
    carveRectStreet(2, gridSize - 4, gridSize - 3, gridSize - 3);
    carveRectStreet(2, 2, 3, gridSize - 3);
    carveRectStreet(gridSize - 4, 2, gridSize - 3, gridSize - 3);
    carveRectStreet(2, mid - 3, gridSize - 3, mid + 3);
    carveRectStreet(mid - 3, 2, mid + 3, gridSize - 3);
    carveRectStreet(plazaGx - 4, plazaGz - 4, plazaGx + 4, plazaGz + 4);
    carveRectStreet(gateGx - 2, 2, gateGx + 2, gridSize - 3);

    const bridgeCoords = new Set<string>();
    const markBridge = (bx: number, bz: number) => {
      for (let d = -1; d <= 1; d++) {
        bridgeCoords.add(`${bx + d},${bz}`);
        bridgeCoords.add(`${bx},${bz + d}`);
      }
    };
    markBridge(gateGx, mid);
    markBridge(plazaGx, mid);
    markBridge(mid, Math.max(5, mid - 7));
    markBridge(mid, Math.min(gridSize - 6, mid + 7));

    for (let i = 1; i < gridSize - 1; i++) {
      for (const [wx, wz, horiz] of [
        [i, mid, false],
        [mid, i, true],
      ] as [number, number, boolean][]) {
        if (bridgeCoords.has(`${wx},${wz}`)) {
          markStreet(wx, wz);
          if (!bridges.some((b) => b.gx === wx && b.gz === wz)) {
            bridges.push({ gx: wx, gz: wz, horizontal: horiz });
          }
        } else if (waterMask[wz * gridSize + wx] === 0) {
          waterMask[wz * gridSize + wx] = 1;
          streetMask[wz * gridSize + wx] = 0;
          tiles[wz * gridSize + wx].solid = true;
          waterTiles.push({ gx: wx, gz: wz });
        }
      }
    }
  } else if (archetype === 'terraceHill') {
    // Broad concentric stone terrace avenues ascending toward a monumental central court
    plazaGx = mid;
    plazaGz = mid;
    gateGx = mid;
    spawnGx = mid;
    spawnGz = gridSize - 4;

    const rOuter = Math.max(10, Math.floor(gridSize * 0.38));
    const rMid = Math.max(6, Math.floor(gridSize * 0.22));
    for (const r of [rOuter, rMid]) {
      carveRectStreet(mid - r, mid - r, mid + r, mid - r + 2);
      carveRectStreet(mid - r, mid + r - 2, mid + r, mid + r);
      carveRectStreet(mid - r, mid - r, mid - r + 2, mid + r);
      carveRectStreet(mid + r - 2, mid - r, mid + r, mid + r);
    }
    carveRectStreet(mid - 4, mid - 4, mid + 4, mid + 4);
    carveRectStreet(mid - 2, 2, mid + 2, gridSize - 3);
    carveRectStreet(2, mid - 2, gridSize - 3, mid + 2);
  } else if (archetype === 'labyrinthCasbah') {
    // Open sunlit casbah promenades linking 3 generous terraced squares
    plazaGx = mid - 3;
    plazaGz = mid - 2;
    gateGx = mid + 2;
    spawnGx = mid - 2;
    spawnGz = gridSize - 4;

    carveRectStreet(plazaGx - 3, plazaGz - 3, plazaGx + 3, plazaGz + 3);
    carveRectStreet(mid + 3, mid + 2, Math.min(gridSize - 4, mid + 8), Math.min(gridSize - 4, mid + 7));
    carveRectStreet(Math.max(3, mid - 9), mid + 3, Math.max(7, mid - 4), Math.min(gridSize - 4, mid + 7));

    carveRectStreet(gateGx - 2, 2, gateGx + 2, mid - 4);
    carveRectStreet(plazaGx, mid - 5, gateGx + 2, mid - 3);
    carveRectStreet(plazaGx - 2, plazaGz, plazaGx + 2, mid + 4);
    carveRectStreet(spawnGx - 2, mid + 3, spawnGx + 2, gridSize - 3);
    carveRectStreet(3, mid - 1, gridSize - 4, mid + 1);
    carveRectStreet(3, mid + 4, gridSize - 4, mid + 6);
    carveRectStreet(3, 4, 4, gridSize - 4);
    carveRectStreet(gridSize - 5, 4, gridSize - 4, gridSize - 4);
  } else if (archetype === 'seasidePort') {
    // Expansive Seaside Harbor Port: wide open ocean horizon, broad esplanade & timber piers!
    const quayGx = gridSize - 7;
    plazaGx = Math.max(8, quayGx - 7);
    plazaGz = mid;
    gateGx = Math.max(6, Math.floor(quayGx * 0.5));
    spawnGx = plazaGx;
    spawnGz = gridSize - 4;

    carveRectStreet(plazaGx - 4, plazaGz - 4, plazaGx + 4, plazaGz + 4);
    carveRectStreet(quayGx - 2, 2, quayGx, gridSize - 3);
    carveRectStreet(2, mid - 2, quayGx, mid + 2);
    carveRectStreet(gateGx - 2, 2, gateGx + 2, gridSize - 3);
    carveRectStreet(2, 3, quayGx, 5);
    carveRectStreet(2, gridSize - 5, quayGx, gridSize - 4);
    carveRectStreet(2, 3, 3, gridSize - 4);

    const pierZs = [Math.max(6, mid - 7), mid, Math.min(gridSize - 7, mid + 7)];
    const pierZSet = new Set<number>();
    for (const pz of pierZs) {
      pierZSet.add(pz);
      pierZSet.add(pz + 1);
    }
    for (let gz = 1; gz < gridSize - 1; gz++) {
      for (let gx = quayGx + 1; gx < gridSize - 1; gx++) {
        if (pierZSet.has(gz) && gx <= gridSize - 3) {
          markStreet(gx, gz);
          bridges.push({ gx, gz, horizontal: true });
        } else {
          waterMask[gz * gridSize + gx] = 1;
          streetMask[gz * gridSize + gx] = 0;
          tiles[gz * gridSize + gx].solid = true;
          waterTiles.push({ gx, gz });
        }
      }
    }
    const sailColors = [0xf2e8d2, 0xc94a38, 0x3b6ea5, 0xd9a63c];
    for (let pi = 0; pi < pierZs.length; pi++) {
      const boatGz = pierZs[pi] + (pi % 2 === 0 ? -2 : 3);
      if (boatGz > 2 && boatGz < gridSize - 3) {
        portBoats.push({
          x: gridToWorldCenter(Math.min(gridSize - 3, quayGx + 3), gridSize, tileSize),
          z: gridToWorldCenter(boatGz, gridSize, tileSize),
          yaw: pi % 2 === 0 ? Math.PI * 0.48 : -Math.PI * 0.52,
          sailColor: sailColors[(settlement.seed + pi) % sailColors.length],
          scale: 0.95 + (pi % 2) * 0.2,
        });
      }
    }
  } else {
    // 'crossroads' — sweeping grand crossroads square with 5-tile broad boulevards
    const shiftX = Math.floor((rng() - 0.5) * 4);
    const shiftZ = Math.floor((rng() - 0.5) * 4);
    plazaGx = Math.max(9, Math.min(gridSize - 10, mid + shiftX));
    plazaGz = Math.max(9, Math.min(gridSize - 10, mid + shiftZ));
    gateGx = plazaGx;
    spawnGx = plazaGx;
    spawnGz = Math.min(gridSize - 4, plazaGz + 7);

    carveRectStreet(plazaGx - 4, plazaGz - 4, plazaGx + 4, plazaGz + 4);
    carveRectStreet(plazaGx - 2, 2, plazaGx + 2, gridSize - 3);
    carveRectStreet(2, plazaGz - 2, gridSize - 3, plazaGz + 2);
    carveRectStreet(2, 2, gridSize - 3, 2);
    carveRectStreet(2, gridSize - 3, gridSize - 3, gridSize - 3);
    carveRectStreet(2, 2, 2, gridSize - 3);
    carveRectStreet(gridSize - 3, 2, gridSize - 3, gridSize - 3);
  }

  // Determine multi-directional cardinal town gates (North + South always, plus East & West; seaside ports keep East open to the ocean!)
  const southGateGx = spawnGx;
  const eastWestGz =
    archetype === 'canalQuarter'
      ? Math.max(4, Math.min(gridSize - 5, plazaGz))
      : Math.max(4, Math.min(gridSize - 5, plazaGz));
  const includeEastWest =
    isOpenTown ||
    archetype === 'crossroads' ||
    archetype === 'citadelRing' ||
    archetype === 'marketSquare' ||
    settlement.size === 'capital' ||
    ((settlement.seed >>> 13) & 1) === 1;

  const gates: TownGate[] = [
    {
      dir: 'N',
      gx: gateGx,
      gz: 1,
      x: gridToWorldCenter(gateGx, gridSize, tileSize),
      y: 0,
      z: gridToWorldCenter(2, gridSize, tileSize),
      label: 'North Gate',
      openRoad: isOpenTown,
    },
    {
      dir: 'S',
      gx: southGateGx,
      gz: gridSize - 2,
      x: gridToWorldCenter(southGateGx, gridSize, tileSize),
      y: 0,
      z: gridToWorldCenter(gridSize - 3, gridSize, tileSize),
      label: 'South Gate',
      openRoad: isOpenTown,
    },
  ];
  if (includeEastWest) {
    gates.push({
      dir: 'W',
      gx: 1,
      gz: eastWestGz,
      x: gridToWorldCenter(2, gridSize, tileSize),
      y: 0,
      z: gridToWorldCenter(eastWestGz, gridSize, tileSize),
      label: 'West Gate',
      openRoad: isOpenTown,
    });
    if (archetype !== 'seasidePort') {
      gates.push({
        dir: 'E',
        gx: gridSize - 2,
        gz: eastWestGz,
        x: gridToWorldCenter(gridSize - 3, gridSize, tileSize),
        y: 0,
        z: gridToWorldCenter(eastWestGz, gridSize, tileSize),
        label: 'East Gate',
        openRoad: isOpenTown,
      });
      carveRectStreet(2, eastWestGz - 1, gridSize - 3, eastWestGz + 1);
    } else {
      carveRectStreet(2, eastWestGz - 1, gridSize - 7, eastWestGz + 1);
    }
  }
  // Guarantee clean south road from spawn to South Gate
  carveRectStreet(southGateGx - 1, Math.min(spawnGz, gridSize - 4), southGateGx + 1, gridSize - 2);
  // Guarantee clean north road to North Gate
  carveRectStreet(gateGx - 1, 1, gateGx + 1, 4);

  // Reserve occupied mask (borders, streets, water, spawn & all gate clear zones)
  const occupied = new Uint8Array(gridSize * gridSize);
  for (let gz = 0; gz < gridSize; gz++) {
    for (let gx = 0; gx < gridSize; gx++) {
      if (
        gx <= 1 ||
        gz <= 1 ||
        gx >= gridSize - 2 ||
        gz >= gridSize - 2 ||
        streetMask[gz * gridSize + gx] ||
        waterMask[gz * gridSize + gx]
      ) {
        occupied[gz * gridSize + gx] = 1;
      }
    }
  }
  // Keep spawn & all gate pads strictly open & walkable
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      markStreet(spawnGx + dx, spawnGz + dz);
      const sgx = spawnGx + dx;
      const sgz = spawnGz + dz;
      if (sgx > 0 && sgz > 0 && sgx < gridSize - 1 && sgz < gridSize - 1) {
        occupied[sgz * gridSize + sgx] = 1;
        tiles[sgz * gridSize + sgx].solid = false;
      }
      for (const g of gates) {
        const ggx = Math.max(1, Math.min(gridSize - 2, g.gx + dx));
        const ggz = Math.max(1, Math.min(gridSize - 2, g.gz + dz));
        if (!waterMask[ggz * gridSize + ggx]) {
          markStreet(ggx, ggz);
          occupied[ggz * gridSize + ggx] = 1;
          tiles[ggz * gridSize + ggx].solid = false;
        }
      }
    }
  }

  const buildings: TownBuilding[] = [];

  const isWalkableFloor = (gx: number, gz: number): boolean => {
    if (gx <= 0 || gz <= 0 || gx >= gridSize - 1 || gz >= gridSize - 1) return false;
    return !tiles[gz * gridSize + gx].solid && waterMask[gz * gridSize + gx] === 0;
  };

  /**
   * Finds the best street-facing doorway right outside a building footprint.
   * For even-width faces (2x2 shops, 4x3 halls), verifies BOTH tiles spanning the wall center
   * so the centered 3D door always opens cleanly onto unobstructed paved ground!
   */
  const findDoorForFootprint = (
    gx: number,
    gz: number,
    gw: number,
    gd: number,
  ): {
    dir: CardinalDir;
    doorGx: number;
    doorGz: number;
    porchTiles: { gx: number; gz: number }[];
    onStreet: boolean;
  } | null => {
    const midX = gx + Math.floor(gw / 2);
    const midZ = gz + Math.floor(gd / 2);
    const spanX = gw % 2 === 0 ? [gx + gw / 2 - 1, gx + gw / 2] : [midX];
    const spanZ = gd % 2 === 0 ? [gz + gd / 2 - 1, gz + gd / 2] : [midZ];

    const candidates: {
      dir: CardinalDir;
      doorGx: number;
      doorGz: number;
      porchTiles: { gx: number; gz: number }[];
    }[] = [
      {
        dir: 'S',
        doorGx: midX,
        doorGz: gz + gd,
        porchTiles: spanX.map((tx) => ({ gx: tx, gz: gz + gd })),
      },
      {
        dir: 'N',
        doorGx: midX,
        doorGz: gz - 1,
        porchTiles: spanX.map((tx) => ({ gx: tx, gz: gz - 1 })),
      },
      {
        dir: 'E',
        doorGx: gx + gw,
        doorGz: midZ,
        porchTiles: spanZ.map((tz) => ({ gx: gx + gw, gz: tz })),
      },
      {
        dir: 'W',
        doorGx: gx - 1,
        doorGz: midZ,
        porchTiles: spanZ.map((tz) => ({ gx: gx - 1, gz: tz })),
      },
    ];
    // Sort by closeness to plaza so doors naturally face main public spaces!
    candidates.sort(
      (a, b) =>
        Math.hypot(a.doorGx - plazaGx, a.doorGz - plazaGz) -
        Math.hypot(b.doorGx - plazaGx, b.doorGz - plazaGz),
    );
    for (const c of candidates) {
      if (
        c.porchTiles.every((pt) => isWalkableFloor(pt.gx, pt.gz)) &&
        c.porchTiles.some((pt) => streetMask[pt.gz * gridSize + pt.gx] === 1)
      ) {
        return { ...c, onStreet: true };
      }
    }
    for (const c of candidates) {
      if (c.porchTiles.every((pt) => isWalkableFloor(pt.gx, pt.gz))) {
        return { ...c, onStreet: false };
      }
    }
    return null;
  };

  const canPlaceFootprint = (gx: number, gz: number, gw: number, gd: number): boolean => {
    if (gx < 2 || gz < 2 || gx + gw > gridSize - 2 || gz + gd > gridSize - 2) return false;
    for (let z = gz; z < gz + gd; z++) {
      for (let x = gx; x < gx + gw; x++) {
        if (occupied[z * gridSize + x]) return false;
      }
    }
    // 1-tile alley buffer from other buildings so players & citizens never get wedged
    for (const b of buildings) {
      if (
        gx - 1 < b.gx + b.gw &&
        gx + gw + 1 > b.gx &&
        gz - 1 < b.gz + b.gd &&
        gz + gd + 1 > b.gz
      ) {
        return false;
      }
    }
    return true;
  };

  const commitBuilding = (
    gx: number,
    gz: number,
    gw: number,
    gd: number,
    kind: TownBuildingKind,
    shopKind: TownShopKind | null,
    label: string,
    preferStreetDoor: boolean,
    explicitTempleGodId?: Exclude<GodId, 'none'> | null,
    explicitMagicSpecialty?: MagicShopSpecialty | null,
  ): TownBuilding | null => {
    if (!canPlaceFootprint(gx, gz, gw, gd)) return null;
    const door = findDoorForFootprint(gx, gz, gw, gd);
    if (!door) return null;
    if (preferStreetDoor && !door.onStreet) return null;

    for (let z = gz; z < gz + gd; z++) {
      for (let x = gx; x < gx + gw; x++) {
        occupied[z * gridSize + x] = 1;
        tiles[z * gridSize + x].solid = true;
      }
    }

    // Reserve ALL doorway porch tiles spanning the wall center so no future building blocks them & pave as flagstone!
    for (const pt of door.porchTiles) {
      occupied[pt.gz * gridSize + pt.gx] = 1;
      markStreet(pt.gx, pt.gz);
    }
    if (!door.onStreet) {
      // Connect non-street doorstep to the nearest paved street tile with a logical stone footpath
      let bestSx = plazaGx;
      let bestSz = plazaGz;
      let bestD = Infinity;
      for (let sz = 2; sz < gridSize - 2; sz++) {
        for (let sx = 2; sx < gridSize - 2; sx++) {
          if (streetMask[sz * gridSize + sx] && (sx !== door.doorGx || sz !== door.doorGz)) {
            const d = Math.abs(sx - door.doorGx) + Math.abs(sz - door.doorGz);
            if (d < bestD) {
              bestD = d;
              bestSx = sx;
              bestSz = sz;
            }
          }
        }
      }
      if (bestD <= 6) {
        let cxStep = door.doorGx;
        let czStep = door.doorGz;
        for (let step = 0; step < 8 && (cxStep !== bestSx || czStep !== bestSz); step++) {
          if (cxStep !== bestSx) {
            cxStep += cxStep < bestSx ? 1 : -1;
          } else if (czStep !== bestSz) {
            czStep += czStep < bestSz ? 1 : -1;
          }
          if (isWalkableFloor(cxStep, czStep)) {
            markStreet(cxStep, czStep);
          } else {
            break;
          }
        }
      }
    }

    const pal = BUILDING_PALETTES[kind];
    const cx = gridToWorldCenter(gx + (gw - 1) * 0.5, gridSize, tileSize);
    const cz = gridToWorldCenter(gz + (gd - 1) * 0.5, gridSize, tileSize);
    // Align doorX/doorZ dead-center with the 3D doorway wall center!
    const doorX =
      door.dir === 'E'
        ? cx + (gw * tileSize) * 0.5 + tileSize * 0.5
        : door.dir === 'W'
          ? cx - (gw * tileSize) * 0.5 - tileSize * 0.5
          : cx;
    const doorZ =
      door.dir === 'S'
        ? cz + (gd * tileSize) * 0.5 + tileSize * 0.5
        : door.dir === 'N'
          ? cz - (gd * tileSize) * 0.5 - tileSize * 0.5
          : cz;

    const resolvedTempleGodId: Exclude<GodId, 'none'> | null =
      shopKind === 'temple'
        ? explicitTempleGodId ??
          GOD_LIST[Math.abs((settlement.seed >>> 3) + buildings.length) % GOD_LIST.length].id
        : null;
    let resolvedMagicSpec: MagicShopSpecialty | null =
      shopKind === 'arcane'
        ? explicitMagicSpecialty ??
          ALL_MAGIC_SPECIALTIES[Math.abs((settlement.seed >>> 2) + buildings.length) % ALL_MAGIC_SPECIALTIES.length]
        : null;
    if (resolvedMagicSpec) {
      const existingSpecs = new Set(
        buildings
          .filter((eb) => eb.shopKind === 'arcane' && eb.magicSpecialty)
          .map((eb) => eb.magicSpecialty as MagicShopSpecialty),
      );
      if (existingSpecs.has(resolvedMagicSpec)) {
        const unused = ALL_MAGIC_SPECIALTIES.find((sp) => !existingSpecs.has(sp));
        if (unused) resolvedMagicSpec = unused;
      }
    }
    const magicMeta = resolvedMagicSpec ? MAGIC_SHOP_META[resolvedMagicSpec] : null;
    const godSpec = resolvedTempleGodId ? GODS[resolvedTempleGodId] : null;
    const finalLabel = godSpec
      ? label || pick(rng, TEMPLE_TITLES[resolvedTempleGodId!])
      : magicMeta
        ? label || pick(rng, magicMeta.titles)
        : label;

    const keeperGender: 'male' | 'female' = rng() < 0.5 ? 'female' : 'male';
    const isCastle = kind === 'castle';
    const sovereignTitle =
      settlement.size === 'capital'
        ? keeperGender === 'female'
          ? 'Empress '
          : 'Emperor '
        : settlement.size === 'city'
          ? keeperGender === 'female'
            ? 'Queen '
            : 'King '
          : keeperGender === 'female'
            ? 'Lady Sovereign '
            : 'Lord Sovereign ';
    const keeperBaseName = generateNpcName(rng, keeperGender, usedFirstNames);
    const b: TownBuilding = {
      id: `bldg_${settlement.id}_${buildings.length}`,
      gx,
      gz,
      gw,
      gd,
      x: cx,
      z: cz,
      w: gw * tileSize - 0.25,
      d: gd * tileSize - 0.25,
      h: pal.hMin + rng() * (pal.hMax - pal.hMin),
      kind,
      shopKind,
      magicSpecialty: resolvedMagicSpec,
      templeGodId: resolvedTempleGodId,
      roofStyle: pick(rng, pal.roofStyles),
      label: finalLabel,
      signText: isCastle
        ? ''
        : godSpec
          ? godSpec.name.toUpperCase()
          : buildShopSignText(shopKind, resolvedMagicSpec),
      keeperName: isCastle ? `${sovereignTitle}${keeperBaseName}` : keeperBaseName,
      keeperGender,
      description: isCastle
        ? `Seat of the Sovereign Ruler and Royal Court of ${settlement.name}. Seek royal commissions, address courtiers, or hear the jester.`
        : buildShopDescription(shopKind, settlement, resolvedTempleGodId, resolvedMagicSpec),
      rumor: pick(rng, RUMORS),
      stock: shopKind ? generateShopStock(rng, shopKind, settlement.size, playerXl, resolvedMagicSpec) : [],
      roofColor: godSpec ? godSpec.color : magicMeta ? magicMeta.roof : pick(rng, pal.roofs),
      wallColor: pick(rng, pal.walls),
      trimColor: pal.trim,
      awningColor: godSpec ? godSpec.color : magicMeta ? magicMeta.awning : pal.awning,
      doorDir: door.dir,
      doorX,
      doorZ,
    };
    buildings.push(b);
    return b;
  };

  /**
   * Scans candidate building plots with logical civic zoning:
   * - 'civic' (Temple, Inn/Tavern) clusters around the Central Plaza square.
   * - 'market' (Armoury, Market, Alchemist, Arcane, Pawn) fronts the South-Gate-to-Plaza commercial row & Plaza edges.
   * - 'perimeter' (Watchtowers) guards town gates & outer corners.
   */
  const placeSpecialBuilding = (
    kind: TownBuildingKind,
    shopKind: TownShopKind | null,
    label: string,
    gw: number,
    gd: number,
    maxDistFromPlaza: number,
    explicitTempleGodId?: Exclude<GodId, 'none'> | null,
    explicitMagicSpecialty?: MagicShopSpecialty | null,
    zone: 'civic' | 'market' | 'perimeter' = 'civic',
  ): TownBuilding | null => {
    const candidates: { gx: number; gz: number; score: number }[] = [];
    const avenueMidZ = (plazaGz + (gridSize - 4)) * 0.5;
    for (let gz = 2; gz <= gridSize - gd - 2; gz++) {
      for (let gx = 2; gx <= gridSize - gw - 2; gx++) {
        if (!canPlaceFootprint(gx, gz, gw, gd)) continue;
        const door = findDoorForFootprint(gx, gz, gw, gd);
        if (!door || !door.onStreet) continue;
        const cxPlot = gx + gw * 0.5;
        const czPlot = gz + gd * 0.5;
        const distPlaza = Math.hypot(cxPlot - plazaGx, czPlot - plazaGz);
        if (distPlaza > maxDistFromPlaza) continue;

        let zoneScore = distPlaza;
        if (zone === 'civic') {
          // Civic anchors sit right on the plaza ring with slight organic variation
          zoneScore = distPlaza * 0.9 + rng() * 2.2;
        } else if (zone === 'market') {
          // Trade row fronts the main South-Entry avenue and Plaza trade perimeter
          const distEntryAvenue =
            Math.abs(cxPlot - southGateGx) * 1.15 + Math.abs(czPlot - avenueMidZ) * 0.45;
          zoneScore = Math.min(distPlaza * 0.88, distEntryAvenue * 0.92) + rng() * 2.8;
        } else {
          // Perimeter watchtowers prefer near outer walls/gates
          const edgeDist = Math.min(gx - 2, gz - 2, gridSize - 2 - (gx + gw), gridSize - 2 - (gz + gd));
          zoneScore = edgeDist * 1.6 + rng() * 2.5;
        }
        candidates.push({ gx, gz, score: zoneScore });
      }
    }
    candidates.sort((a, b) => a.score - b.score);
    for (const c of candidates) {
      const placed = commitBuilding(
        c.gx,
        c.gz,
        gw,
        gd,
        kind,
        shopKind,
        label,
        true,
        explicitTempleGodId,
        explicitMagicSpecialty,
      );
      if (placed) return placed;
    }
    // Fallback: relax size to 2x2 and allow any street-adjacent spot in town
    for (let gz = 2; gz <= gridSize - 4; gz++) {
      for (let gx = 2; gx <= gridSize - 4; gx++) {
        const placed = commitBuilding(
          gx,
          gz,
          2,
          2,
          kind,
          shopKind,
          label,
          false,
          explicitTempleGodId,
          explicitMagicSpecialty,
        );
        if (placed) return placed;
      }
    }
    return null;
  };

  // Place Functional Shops & Landmark Buildings in randomized order so placements differ every town!
  const armouryName = `${pick(rng, SHOP_PREFIXES)} ${pick(rng, ARMOURY_SUFFIXES)}`;
  const alchemistName = `${pick(rng, SHOP_PREFIXES)} ${pick(rng, ALCHEMIST_SUFFIXES)}`;
  const generalName = `${pick(rng, SHOP_PREFIXES)} ${pick(rng, GENERAL_SUFFIXES)}`;

  interface SpecialSpec {
    kind: TownBuildingKind;
    shopKind: TownShopKind | null;
    label: string;
    gw: number;
    gd: number;
    maxDist: number;
    templeGodId?: Exclude<GodId, 'none'>;
    magicSpecialty?: MagicShopSpecialty;
  }

  let coreSpecials: SpecialSpec[];
  let placedCastle: TownBuilding | null = null;

  if (isEcumenicalCity) {
    // Ecumenical City of Temples: capped cleanly at 5 distinct god sanctuaries (no bloated chapel spam!)
    const featuredGods = shuffle(rng, [...GOD_LIST]).slice(0, 5);
    const cityTemples: SpecialSpec[] = featuredGods.map((g, idx) => ({
      kind: 'temple',
      shopKind: 'temple',
      label: pick(rng, TEMPLE_TITLES[g.id]),
      gw: idx < 2 ? 3 : 2,
      gd: idx < 2 ? 3 : 2,
      maxDist: 16,
      templeGodId: g.id,
    }));
    coreSpecials = [
      ...cityTemples,
      { kind: 'tavern', shopKind: 'tavern', label: 'The Pilgrim’s Sigh', gw: 3, gd: 2, maxDist: 16 },
      { kind: 'alchemist', shopKind: 'alchemist', label: 'Incense & Reliquary', gw: 2, gd: 2, maxDist: 17 },
    ];
  } else {
    // When a settlement possesses a Ruler's Seat (Castle Keep, Noble Manor, or Governor's Estate),
    // crown it FRONT AND CENTER on the north side of the main plaza with a ceremonial south entrance!
    if (hasCastle) {
      const seatStyle = options?.forceCastle
        ? 'castle'
        : resolveRulerSeatStyle(settlement);
      const hasMoat =
        seatStyle === 'castle' &&
        (Boolean(options?.forceCastle) || castleHasMoat(settlement, seatStyle));

      const cGw = seatStyle === 'castle' ? (settlement.size === 'capital' ? 5 : 4) : 4;
      const cGd = seatStyle === 'castle' ? (settlement.size === 'capital' ? 4 : 3) : 3;
      const cGx = Math.max(3, Math.min(gridSize - cGw - 3, plazaGx - Math.floor(cGw / 2)));
      const cGz = Math.max(3, Math.min(gridSize - cGd - 7, plazaGz - cGd - 2));

      // Clear any street/water conflicts on the ruler seat plinth & carve a ceremonial forecourt south of it
      for (let z = cGz; z < cGz + cGd; z++) {
        for (let x = cGx; x < cGx + cGw; x++) {
          waterMask[z * gridSize + x] = 0;
          occupied[z * gridSize + x] = 1;
          tiles[z * gridSize + x].solid = true;
        }
      }
      const foreTop = cGz + cGd;
      const foreBot = Math.min(gridSize - 3, Math.max(plazaGz + 2, spawnGz));
      for (let z = foreTop; z <= foreBot; z++) {
        for (let x = Math.max(2, cGx - 1); x <= Math.min(gridSize - 3, cGx + cGw); x++) {
          if (waterMask[z * gridSize + x]) {
            waterMask[z * gridSize + x] = 0;
          }
          tiles[z * gridSize + x].solid = false;
          markStreet(x, z);
          occupied[z * gridSize + x] = 1;
        }
      }

      const bridgeMinX = cGw % 2 === 0 ? cGx + cGw / 2 - 1 : cGx + Math.floor(cGw / 2);
      const bridgeMaxX = cGx + Math.floor(cGw / 2);
      const doorGz = cGz + cGd;

      // For moated castles, surround the keep perimeter with a shimmering 1-tile water moat
      // spanned by a centered walkable wooden drawbridge directly in front of the South barbican gate!
      let moatApplied = false;
      if (
        hasMoat &&
        cGx >= 2 &&
        cGz >= 2 &&
        cGx + cGw <= gridSize - 3 &&
        cGz + cGd <= gridSize - 5
      ) {
        moatApplied = true;
        for (let z = cGz - 1; z <= cGz + cGd; z++) {
          for (let x = cGx - 1; x <= cGx + cGw; x++) {
            const insideCastle = x >= cGx && x < cGx + cGw && z >= cGz && z < cGz + cGd;
            if (insideCastle) continue;
            const idx = z * gridSize + x;
            if (z === doorGz && x >= bridgeMinX && x <= bridgeMaxX) {
              // Walkable drawbridge causeway directly connecting plaza to the castle entrance
              waterMask[idx] = 0;
              tiles[idx].solid = false;
              markStreet(x, z);
              occupied[idx] = 1;
              if (!bridges.some((br) => br.gx === x && br.gz === z)) {
                bridges.push({ gx: x, gz: z, horizontal: false });
              }
            } else {
              waterMask[idx] = 1;
              tiles[idx].solid = true;
              occupied[idx] = 1;
              if (!waterTiles.some((wt) => wt.gx === x && wt.gz === z)) {
                waterTiles.push({ gx: x, gz: z });
              }
            }
          }
        }
        // Keep the landing tiles south of the drawbridge open & dry
        const landingGz = Math.min(gridSize - 3, doorGz + 1);
        for (let lx = Math.max(2, bridgeMinX - 1); lx <= Math.min(gridSize - 3, bridgeMaxX + 1); lx++) {
          const lIdx = landingGz * gridSize + lx;
          waterMask[lIdx] = 0;
          tiles[lIdx].solid = false;
          markStreet(lx, landingGz);
          occupied[lIdx] = 1;
        }
      }

      // Keep waterTiles array strictly synchronized with waterMask
      for (let i = waterTiles.length - 1; i >= 0; i--) {
        const wt = waterTiles[i];
        if (waterMask[wt.gz * gridSize + wt.gx] === 0) {
          waterTiles.splice(i, 1);
        }
      }

      const pal = BUILDING_PALETTES.castle;
      const keeperGender: 'male' | 'female' = rng() < 0.5 ? 'female' : 'male';
      const sovereignTitle =
        seatStyle === 'manor'
          ? keeperGender === 'female'
            ? 'Lady '
            : 'Lord '
          : seatStyle === 'estate'
            ? keeperGender === 'female'
              ? 'Governor '
              : 'Magistrate '
            : settlement.size === 'capital'
              ? keeperGender === 'female'
                ? 'Empress '
                : 'Emperor '
              : settlement.size === 'city'
                ? keeperGender === 'female'
                  ? 'Queen '
                  : 'King '
                : keeperGender === 'female'
                  ? 'Lady Sovereign '
                  : 'Lord Sovereign ';
      const keeperBaseName = generateNpcName(rng, keeperGender, usedFirstNames);
      const seatLabel =
        seatStyle === 'manor'
          ? `${settlement.name} Manor`
          : seatStyle === 'estate'
            ? `${settlement.name} Estate`
            : `Castle Keep of ${settlement.name}`;
      const seatDesc =
        seatStyle === 'manor'
          ? `Noble Manor House of ${settlement.name}, residence of ${sovereignTitle}${keeperBaseName}. Seek commissions or address the household.`
          : seatStyle === 'estate'
            ? `Governor’s Estate of ${settlement.name}, seat of ${sovereignTitle}${keeperBaseName}. Seek civic decrees or meet local ministers.`
            : `Seat of the Sovereign Ruler and Royal Court of ${settlement.name}. Seek royal commissions, address courtiers, or hear the jester.`;
      const seatWalls =
        seatStyle === 'manor'
          ? ['#d6cab6', '#cfc2ab', '#c4b8a4']
          : seatStyle === 'estate'
            ? ['#ded6c4', '#d2ccbe', '#cfc6b4']
            : pal.walls;
      const seatRoofs =
        seatStyle === 'manor'
          ? ['#4a3830', '#3d4652', '#5c382c']
          : seatStyle === 'estate'
            ? ['#465664', '#5c4e3e', '#4c5c50']
            : pal.roofs;

      const castleCenterX = gridToWorldCenter(cGx + (cGw - 1) * 0.5, gridSize, tileSize);
      const castleCenterZ = gridToWorldCenter(cGz + (cGd - 1) * 0.5, gridSize, tileSize);
      placedCastle = {
        id: `bldg_${settlement.id}_${buildings.length}`,
        gx: cGx,
        gz: cGz,
        gw: cGw,
        gd: cGd,
        x: castleCenterX,
        z: castleCenterZ,
        w: cGw * tileSize - 0.25,
        d: cGd * tileSize - 0.25,
        h:
          seatStyle === 'manor'
            ? 5.6 + rng() * 1.1
            : seatStyle === 'estate'
              ? 6.0 + rng() * 1.2
              : pal.hMin + rng() * (pal.hMax - pal.hMin),
        kind: 'castle',
        shopKind: null,
        templeGodId: null,
        rulerSeatStyle: seatStyle,
        hasMoat: moatApplied,
        roofStyle: 'gable',
        label: seatLabel,
        signText: '',
        keeperName: `${sovereignTitle}${keeperBaseName}`,
        keeperGender,
        description: seatDesc,
        rumor: pick(rng, RUMORS),
        stock: [],
        roofColor: pick(rng, seatRoofs),
        wallColor: pick(rng, seatWalls),
        trimColor: pal.trim,
        awningColor: pal.awning,
        doorDir: 'S',
        doorX: castleCenterX,
        doorZ: castleCenterZ + (cGd * tileSize) * 0.5 + tileSize * 0.5,
      };
      buildings.push(placedCastle);

      // Keep ceremonial south approach clear from the entrance/drawbridge down to the South Gate
      carveRectStreet(
        Math.min(bridgeMinX, southGateGx) - 1,
        Math.min(doorGz + (moatApplied ? 1 : 2), gridSize - 4),
        Math.max(bridgeMaxX, southGateGx) + 1,
        gridSize - 3,
      );
    }

    // Each regular settlement's temple is dedicated to ONE specific god!
    const townPatronGod = GOD_LIST[Math.abs(settlement.seed >>> 4) % GOD_LIST.length];
    const townTempleTitle = pick(rng, TEMPLE_TITLES[townPatronGod.id]);
    const isHamlet = settlement.size === 'hamlet';
    coreSpecials = [
      {
        kind: 'temple',
        shopKind: 'temple',
        label: townTempleTitle,
        gw: isHamlet ? 2 : 3,
        gd: isHamlet ? 2 : 3,
        maxDist: 14,
        templeGodId: townPatronGod.id,
      },
      { kind: 'tavern', shopKind: 'tavern', label: settlement.tavernName, gw: isHamlet ? 2 : 3, gd: 2, maxDist: 13 },
      { kind: 'armoury', shopKind: 'armoury', label: armouryName, gw: 2, gd: 2, maxDist: 14 },
      { kind: 'alchemist', shopKind: 'alchemist', label: alchemistName, gw: 2, gd: 2, maxDist: 15 },
    ];

    // Specialized Magic Shops: every settlement hosts at least 1 school-focused magic shop;
    // Cities & Capitals host 2 distinct Magic Schools so traveling between towns feels rewarding!
    const primaryMagicSpec =
      ALL_MAGIC_SPECIALTIES[Math.abs(settlement.seed >>> 3) % ALL_MAGIC_SPECIALTIES.length];
    const secondaryMagicSpec =
      ALL_MAGIC_SPECIALTIES[(Math.abs(settlement.seed >>> 3) + 1 + (settlement.seed & 1)) % ALL_MAGIC_SPECIALTIES.length];
    coreSpecials.push({
      kind: 'arcane',
      shopKind: 'arcane',
      label: pick(rng, MAGIC_SHOP_META[primaryMagicSpec].titles),
      gw: 2,
      gd: 2,
      maxDist: 16,
      magicSpecialty: primaryMagicSpec,
    });
    if (settlement.size === 'city' || settlement.size === 'capital') {
      coreSpecials.push({
        kind: 'arcane',
        shopKind: 'arcane',
        label: pick(rng, MAGIC_SHOP_META[secondaryMagicSpec].titles),
        gw: 2,
        gd: 2,
        maxDist: 17,
        magicSpecialty: secondaryMagicSpec,
      });
      const pawnLabel = `${pick(rng, SHOP_PREFIXES)} ${pick(rng, PAWN_SUFFIXES)}`;
      coreSpecials.push({
        kind: 'pawn',
        shopKind: 'pawn',
        label: pawnLabel,
        gw: 2,
        gd: 2,
        maxDist: 16,
      });
    }
    coreSpecials.push({
      kind: 'market',
      shopKind: 'general',
      label: generalName,
      gw: 2,
      gd: 2,
      maxDist: 16,
    });
  }

  const placedByShop = new Map<TownShopKind, TownBuilding>();
  // Place essential civic landmarks (temple, magic shop, tavern) first so compact hamlets never drop them,
  // while still shuffling within each priority band so layouts stay varied across every town!
  const essentialSpecs = coreSpecials.filter(
    (s) => s.shopKind === 'temple' || s.shopKind === 'arcane' || s.shopKind === 'tavern',
  );
  const secondarySpecs = coreSpecials.filter(
    (s) => s.shopKind !== 'temple' && s.shopKind !== 'arcane' && s.shopKind !== 'tavern',
  );
  for (const spec of [...shuffle(rng, essentialSpecs), ...shuffle(rng, secondarySpecs)]) {
    const zone: 'civic' | 'market' | 'perimeter' =
      spec.shopKind === 'temple' || spec.shopKind === 'tavern'
        ? 'civic'
        : 'market';
    const b = placeSpecialBuilding(
      spec.kind,
      spec.shopKind,
      spec.label,
      spec.gw,
      spec.gd,
      spec.maxDist,
      spec.templeGodId ?? null,
      spec.magicSpecialty ?? null,
      zone,
    );
    if (b && b.shopKind) {
      placedByShop.set(b.shopKind, b);
    }
  }

  // Place 1–2 defensive perimeter Watchtowers near the outer walls/gates (never stranded randomly mid-block!)
  const watchtowerCount = settlement.size === 'capital' ? 2 : settlement.size === 'city' ? 2 : settlement.size === 'town' ? 1 : 0;
  for (let wt = 0; wt < watchtowerCount; wt++) {
    placeSpecialBuilding(
      'tower',
      null,
      wt === 0 ? `${settlement.name} Signal Tower` : `${settlement.name} Perimeter Watchtower`,
      2,
      2,
      gridSize,
      null,
      null,
      'perimeter',
    );
  }

  // Keep cities open and uncluttered — broad sightlines between districts and plazas
  const extraTarget =
    settlement.size === 'capital'
      ? 24
      : settlement.size === 'city'
        ? 16
        : settlement.size === 'town'
          ? 9
          : 4;

  const houseFlavors = [
    'Cottage',
    'Townhouse',
    'Lodge',
    'Hearth-Home',
    'Chandler House',
    'Weaver Cottage',
    'Cobbler House',
    'Timber Dwelling',
    'Surveyor’s Loft',
    'Salt-Clerk’s Row',
    'Lantern-Maker’s House',
    'Parchment Bindery',
  ];
  const extraKinds: TownBuildingKind[] = ['house', 'house', 'house', 'house', 'market'];
  for (let attempt = 0; attempt < 360 && buildings.length < extraTarget + coreSpecials.length; attempt++) {
    const kind = pick(rng, extraKinds);
    const gw = 2 + (rng() < 0.32 ? 1 : 0);
    const gd = 2 + (rng() < 0.32 ? 1 : 0);
    const gx = 2 + Math.floor(rng() * (gridSize - gw - 4));
    const gz = 2 + Math.floor(rng() * (gridSize - gd - 4));
    const label =
      kind === 'market'
        ? `${pick(rng, SHOP_PREFIXES)} Stall`
        : `${settlement.name} ${pick(rng, houseFlavors)}`;
    // First 240 attempts strictly require street-fronting doors so houses form real street blocks
    const preferStreet = attempt < 240;
    commitBuilding(gx, gz, gw, gd, kind, null, label, preferStreet);
  }

  // Plaza center, Player Spawn & North Travel Gate
  const plazaCenter = {
    x: gridToWorldCenter(plazaGx, gridSize, tileSize),
    z: gridToWorldCenter(plazaGz, gridSize, tileSize),
  };

  // Spawn directly inside the town's primary entrance gate (South Gate) looking inward into town!
  const entryGate = gates.find((g) => g.dir === 'S') ?? gates[0];
  if (entryGate) {
    if (entryGate.dir === 'S') {
      spawnGx = entryGate.gx;
      spawnGz = gridSize - 5;
    } else if (entryGate.dir === 'N') {
      spawnGx = entryGate.gx;
      spawnGz = 4;
    } else if (entryGate.dir === 'W') {
      spawnGx = 4;
      spawnGz = entryGate.gz;
    } else {
      spawnGx = gridSize - 5;
      spawnGz = entryGate.gz;
    }
  }

  // Guarantee the entrance spawn pad is strictly walkable and unobstructed
  for (let dz = -1; dz <= 1; dz++) {
    for (let dx = -1; dx <= 1; dx++) {
      const sx = Math.max(2, Math.min(gridSize - 3, spawnGx + dx));
      const sz = Math.max(2, Math.min(gridSize - 3, spawnGz + dz));
      if (!waterMask[sz * gridSize + sx]) {
        tiles[sz * gridSize + sx].solid = false;
        markStreet(sx, sz);
      }
    }
  }
  if (!isWalkableFloor(spawnGx, spawnGz)) {
    tiles[spawnGz * gridSize + spawnGx].solid = false;
  }

  const spawnWorldX = gridToWorldCenter(spawnGx, gridSize, tileSize);
  const spawnWorldZ = gridToWorldCenter(spawnGz, gridSize, tileSize);
  const lookTargetX = placedCastle ? placedCastle.doorX : plazaCenter.x;
  const lookTargetZ = placedCastle ? placedCastle.doorZ : plazaCenter.z;
  const playerSpawn = {
    x: spawnWorldX,
    y: 0,
    z: spawnWorldZ,
    yaw: Math.atan2(-(lookTargetX - spawnWorldX), -(lookTargetZ - spawnWorldZ)),
  };

  const gatePos = {
    x: gridToWorldCenter(gateGx, gridSize, tileSize),
    y: 0,
    z: gridToWorldCenter(2, gridSize, tileSize),
  };

  // Collect all walkable street/plaza tiles for organic NPC & citizen placement
  const walkableStreetCells: { gx: number; gz: number }[] = [];
  for (let gz = 2; gz < gridSize - 2; gz++) {
    for (let gx = 2; gx < gridSize - 2; gx++) {
      if (isWalkableFloor(gx, gz) && streetMask[gz * gridSize + gx]) {
        walkableStreetCells.push({ gx, gz });
      }
    }
  }

  // Dedicated open ceremonial forecourt directly in front of any Castle / Keep / Manor / Estate entrance
  const isInCastleForecourt = (
    px: number,
    pz: number,
    halfWidth = 6.4,
    southDepth = 11.5,
  ): boolean => {
    if (!placedCastle) return false;
    const hw = Math.max(halfWidth, placedCastle.w * 0.48);
    const northEdge = placedCastle.z + placedCastle.d * 0.5 - 0.5;
    const southEdge =
      placedCastle.doorZ + (placedCastle.hasMoat ? Math.max(southDepth, 12.5) : southDepth);
    return Math.abs(px - placedCastle.doorX) <= hw && pz >= northEdge && pz <= southEdge;
  };

  // Place 6 Quest / Landmark NPCs ORGANICALLY near their respective buildings (NEVER in a fixed circle!)
  const usedNpcPositions: { x: number; z: number }[] = [{ x: playerSpawn.x, z: playerSpawn.z }];
  const pickOrganicSpotNear = (anchorX: number, anchorZ: number, minDist = 2.8, maxDist = 6.2): { x: number; z: number } => {
    const blocksDoor = (x: number, z: number) =>
      isInCastleForecourt(x, z, 4.4, 7.2) ||
      buildings.some((b) => (b.shopKind !== null || b.kind === 'castle') && Math.hypot(x - b.doorX, z - b.doorZ) < 2.8);
    const sorted = walkableStreetCells
      .map((c) => {
        const wx = gridToWorldCenter(c.gx, gridSize, tileSize);
        const wz = gridToWorldCenter(c.gz, gridSize, tileSize);
        const dAnchor = Math.hypot(wx - anchorX, wz - anchorZ);
        return { wx, wz, dAnchor, score: dAnchor + rng() * 2.2 };
      })
      .filter((c) => c.dAnchor >= minDist && c.dAnchor <= maxDist && !blocksDoor(c.wx, c.wz))
      .sort((a, b) => a.score - b.score);

    for (const c of sorted) {
      const tooClose = usedNpcPositions.some((p) => Math.hypot(p.x - c.wx, p.z - c.wz) < 3.0);
      if (!tooClose) {
        const jx = c.wx + (rng() - 0.5) * 0.55;
        const jz = c.wz + (rng() - 0.5) * 0.55;
        if (blocksDoor(jx, jz)) continue;
        usedNpcPositions.push({ x: jx, z: jz });
        return { x: jx, z: jz };
      }
    }

    // Fallback: any free walkable street tile closest to anchor and clear of doors
    const fallback = walkableStreetCells
      .map((c) => {
        const wx = gridToWorldCenter(c.gx, gridSize, tileSize);
        const wz = gridToWorldCenter(c.gz, gridSize, tileSize);
        return { wx, wz, d: Math.hypot(wx - anchorX, wz - anchorZ) };
      })
      .filter((c) => !blocksDoor(c.wx, c.wz))
      .sort((a, b) => a.d - b.d);

    for (const c of fallback) {
      if (!usedNpcPositions.some((p) => Math.hypot(p.x - c.wx, p.z - c.wz) < 2.2)) {
        usedNpcPositions.push({ x: c.wx, z: c.wz });
        return { x: c.wx, z: c.wz };
      }
    }
    return { x: plazaCenter.x + (rng() - 0.5) * 4, z: plazaCenter.z + (rng() - 0.5) * 4 };
  };

  const templeB = placedByShop.get('temple');
  const arcaneB = placedByShop.get('arcane') ?? placedByShop.get('alchemist');
  const tavernB = placedByShop.get('tavern');
  const marketB = placedByShop.get('armoury') ?? placedByShop.get('general');

  const npcPlans: { role: TownNpcRole; anchorX: number; anchorZ: number; hasQuest: boolean }[] = [
    {
      role: 'guildmaster',
      anchorX: tavernB ? tavernB.doorX + 2.8 : plazaCenter.x - 5,
      anchorZ: tavernB ? tavernB.doorZ : plazaCenter.z - 4,
      hasQuest: true,
    },
    {
      role: 'priest',
      anchorX: templeB ? templeB.doorX : plazaCenter.x + 5,
      anchorZ: templeB ? templeB.doorZ : plazaCenter.z - 4,
      hasQuest: true,
    },
    {
      role: 'sage',
      anchorX: arcaneB ? arcaneB.doorX : plazaCenter.x,
      anchorZ: arcaneB ? arcaneB.doorZ : plazaCenter.z - 6,
      hasQuest: true,
    },
    {
      role: 'innkeeper',
      anchorX: tavernB ? tavernB.doorX : plazaCenter.x - 6,
      anchorZ: tavernB ? tavernB.doorZ : plazaCenter.z + 4,
      hasQuest: false,
    },
    {
      role: 'merchant',
      anchorX: marketB ? marketB.doorX : plazaCenter.x + 6,
      anchorZ: marketB ? marketB.doorZ : plazaCenter.z + 4,
      hasQuest: true,
    },
    {
      role: 'guard',
      anchorX: gatePos.x + (rng() < 0.5 ? -2.2 : 2.2),
      anchorZ: gatePos.z + 4.2,
      hasQuest: false,
    },
  ];

  // Fetch nearby settlements on the continent so merchants & couriers can offer zero-combat town-to-town quests!
  const nearbySettlements = isEcumenicalCity
    ? []
    : getSettlementsInBounds(
        worldSeed,
        settlement.wx - 115,
        settlement.wx + 115,
        settlement.wz - 115,
        settlement.wz + 115,
      );

  const npcs: TownNpc[] = [];
  let questSlot = 0;

  const roster = getDeterministicTownNpcRoster(settlement);
  for (const r of roster) {
    const first = r.name.split(' ')[0];
    if (first) usedFirstNames.add(first);
  }

  for (let i = 0; i < npcPlans.length; i++) {
    const plan = npcPlans[i];
    const spot = pickOrganicSpotNear(plan.anchorX, plan.anchorZ, 1.8, 6.8);
    const identity = roster[i];
    const gender: 'male' | 'female' = identity ? identity.gender : i % 2 === 0 ? 'female' : 'male';
    const name = identity ? identity.name : generateNpcName(rng, gender, usedFirstNames);
    const npcId = identity ? identity.id : `npc_${settlement.id}_${i}`;
    const [primaryColor, accentColor] = ROLE_COLORS[plan.role];
    const greeting = pick(rng, ROLE_GREETINGS[plan.role]);
    const rumor = RUMORS[(i + Math.floor(rng() * RUMORS.length)) % RUMORS.length];

    let quest: DaggerfallQuest | null = null;
    if (plan.hasQuest) {
      const generated = generateQuestForNpc(
        worldSeed,
        settlement,
        questSlot,
        name,
        plan.role,
        playerXl,
        questsCompleted,
        nearbySettlements,
        options?.worldRank,
      );
      questSlot++;
      const activeMatch = existingActiveQuests.find((q) => q.id === generated.id);
      if (activeMatch) {
        quest = { ...activeMatch };
      } else if (completedQuestIds.has(generated.id)) {
        quest = { ...generated, status: 'completed' };
      } else {
        quest = generated;
      }
    }

    npcs.push({
      id: npcId,
      name,
      gender,
      role: plan.role,
      x: spot.x,
      y: 0,
      z: spot.z,
      facingYaw: Math.atan2(plazaCenter.x - spot.x, plazaCenter.z - spot.z),
      primaryColor,
      accentColor,
      greeting,
      rumor,
      quest,
    });
  }

  // Generate Random Ambient Townsfolk (pedestrians strolling streets, alleys & plazas going about their day!)
  const citizenCount =
    settlement.size === 'capital'
      ? 28
      : settlement.size === 'city'
        ? 22
        : settlement.size === 'town'
          ? 18
          : 14;

  // Helper: build a continuous walkable multi-tile street path for a citizen (straight segments along walkable tiles!)
  const buildCitizenWalkRoute = (startCell: { gx: number; gz: number }): { x: number; z: number }[] => {
    const waypoints: { x: number; z: number }[] = [];
    let cx = startCell.gx;
    let cz = startCell.gz;
    let lastDir = -1;
    const dirs = [
      [0, -1],
      [1, 0],
      [0, 1],
      [-1, 0],
    ];

    waypoints.push({
      x: gridToWorldCenter(cx, gridSize, tileSize) + (rng() - 0.5) * 0.9,
      z: gridToWorldCenter(cz, gridSize, tileSize) + (rng() - 0.5) * 0.9,
    });

    const legs = 4 + Math.floor(rng() * 4);
    for (let leg = 0; leg < legs; leg++) {
      const candidateDirs = shuffle(rng, [0, 1, 2, 3]).filter((d) => d !== ((lastDir + 2) % 4));
      let moved = false;
      for (const d of candidateDirs) {
        const [dx, dz] = dirs[d];
        const maxSteps = 3 + Math.floor(rng() * 6);
        let steps = 0;
        let nx = cx;
        let nz = cz;
        while (steps < maxSteps) {
          const tx = nx + dx;
          const tz = nz + dz;
          if (!isWalkableFloor(tx, tz) || !streetMask[tz * gridSize + tx]) break;
          // Avoid marching directly over centerpiece tile at plaza center
          if (Math.abs(tx - plazaGx) <= 0 && Math.abs(tz - plazaGz) <= 0) break;
          nx = tx;
          nz = tz;
          steps++;
        }
        if (steps >= 2) {
          cx = nx;
          cz = nz;
          lastDir = d;
          waypoints.push({
            x: gridToWorldCenter(cx, gridSize, tileSize) + (rng() - 0.5) * 0.85,
            z: gridToWorldCenter(cz, gridSize, tileSize) + (rng() - 0.5) * 0.85,
          });
          moved = true;
          break;
        }
      }
      if (!moved) break;
    }

    // Ping-pong back cleanly along the exact same walkable path so citizens never clip walls on wrap-around!
    if (waypoints.length >= 2) {
      for (let k = waypoints.length - 2; k >= 1; k--) {
        waypoints.push({ ...waypoints[k] });
      }
    }
    return waypoints;
  };

  const citizens: TownCitizen[] = [];
  const shuffledStreets = shuffle(rng, walkableStreetCells);
  const childTarget =
    settlement.size === 'capital' ? 6 : settlement.size === 'city' ? 5 : settlement.size === 'town' ? 4 : 3;
  let spawnedChildren = 0;

  for (let attempt = 0; citizens.length < citizenCount && attempt < citizenCount * 3 && shuffledStreets.length > 0; attempt++) {
    const startCell = shuffledStreets[attempt % shuffledStreets.length];
    if (Math.abs(startCell.gx - plazaGx) <= 0 && Math.abs(startCell.gz - plazaGz) <= 0) continue;
    const waypoints = buildCitizenWalkRoute(startCell);
    if (waypoints.length < 2) continue;
    const idx = citizens.length;
    const startIdx = Math.floor(rng() * waypoints.length);
    const p0 = waypoints[startIdx];
    const isChild = spawnedChildren < childTarget && idx % 3 === 1;
    if (isChild) spawnedChildren++;
    const citGender: 'male' | 'female' = idx % 2 === 0 ? 'female' : 'male';
    const citVariant = isChild
      ? citGender === 'female'
        ? rng() < 0.5
          ? 13
          : 15
        : rng() < 0.5
          ? 12
          : 14
      : citGender === 'female'
        ? 6 + Math.floor(rng() * 6)
        : rng() < 0.5
          ? Math.floor(rng() * 6)
          : 16 + Math.floor(rng() * 6);
    citizens.push({
      id: `cit_${settlement.id}_${idx}`,
      name: generateNpcName(rng, citGender, usedFirstNames),
      gender: citGender,
      isChild,
      variant: citVariant,
      x: p0.x,
      y: 0,
      z: p0.z,
      vx: 0,
      vz: 0,
      waypoints,
      waypointIdx: (startIdx + 1) % waypoints.length,
      waitTimer: isChild ? rng() * 0.7 : rng() * 1.4,
      walkSpeed: isChild ? 2.65 + rng() * 1.25 : 1.9 + rng() * 1.45,
      animPhase: rng() * Math.PI * 2,
      chatter: isChild ? pick(rng, CHILD_CHATTER) : pick(rng, CITIZEN_CHATTER),
    });
  }

  // Spawn RARE roaming town animals (cats & dogs): 0 (~38%), 1 (~47%), or 2 (~15%) per town
  const animals: TownAnimal[] = [];
  const animalRoll = rng();
  const targetAnimalCount = animalRoll < 0.38 ? 0 : animalRoll < 0.85 ? 1 : 2;
  for (let aIdx = 0; aIdx < targetAnimalCount && shuffledStreets.length > 0; aIdx++) {
    const startCell = shuffledStreets[(citizenCount + 7 + aIdx * 5) % shuffledStreets.length];
    const waypoints = buildCitizenWalkRoute(startCell);
    if (waypoints.length < 2) continue;
    const species: TownAnimalSpecies = rng() < 0.5 ? 'cat' : 'dog';
    const identity = pickAnimalIdentity(rng, species);
    const p0 = waypoints[0];
    const p1 = waypoints[1];
    animals.push({
      id: `animal_${settlement.id}_${aIdx}`,
      species,
      name: identity.name,
      coatLabel: identity.coatLabel,
      variant: identity.variant,
      x: p0.x,
      y: 0,
      z: p0.z,
      vx: 0,
      vz: 0,
      facingYaw: Math.atan2(p1.x - p0.x, p1.z - p0.z),
      waypoints,
      waypointIdx: 1 % waypoints.length,
      waitTimer: 0.6 + rng() * 1.8,
      walkSpeed: species === 'cat' ? 1.55 + rng() * 0.6 : 2.05 + rng() * 0.75,
      animPhase: rng() * Math.PI * 2,
      petted: false,
      reaction: identity.reaction,
    });
  }

  // Place street lanterns neatly along street CURBS/EDGES (never dead-center in walking lanes or doorways!)
  const lanterns: { x: number; y: number; z: number }[] = [];
  const tryPushLantern = (lx: number, lz: number) => {
    const gx = Math.floor(lx / tileSize + gridSize * 0.5);
    const gz = Math.floor(lz / tileSize + gridSize * 0.5);
    if (gx < 2 || gz < 2 || gx >= gridSize - 2 || gz >= gridSize - 2) return;
    if (!isWalkableFloor(gx, gz)) return;
    if (Math.hypot(lx - playerSpawn.x, lz - playerSpawn.z) < 4.0) return;
    if (isInCastleForecourt(lx, lz, 5.6, 11.8)) return;
    if (buildings.some((b) => Math.hypot(lx - b.doorX, lz - b.doorZ) < 3.4)) return;
    if (
      buildings.some(
        (b) => Math.abs(lx - b.x) < b.w * 0.5 + 0.95 && Math.abs(lz - b.z) < b.d * 0.5 + 0.95,
      )
    ) {
      return;
    }
    for (const [ox, oz] of [
      [0.85, 0],
      [-0.85, 0],
      [0, 0.85],
      [0, -0.85],
      [0.72, 0.72],
      [0.72, -0.72],
      [-0.72, 0.72],
      [-0.72, -0.72],
    ]) {
      const ngx = Math.floor((lx + ox) / tileSize + gridSize * 0.5);
      const ngz = Math.floor((lz + oz) / tileSize + gridSize * 0.5);
      const nt = tiles[ngz * gridSize + ngx];
      if (!nt || nt.solid || waterMask[ngz * gridSize + ngx]) return;
    }
    if (lanterns.some((o) => Math.hypot(lx - o.x, lz - o.z) < 4.6)) return;
    lanterns.push({ x: lx, y: 0, z: lz });
  };
  // Opposing avenue curb pairs leading north from the south entrance into the plaza
  for (let step = 1; step <= 3; step++) {
    const lz = playerSpawn.z - step * 8.5;
    if (lz > plazaCenter.z + 4.8) {
      tryPushLantern(plazaCenter.x - 4.7, lz);
      tryPushLantern(plazaCenter.x + 4.7, lz);
    }
  }
  // Place remaining street lamps cleanly tucked onto street curbs next to building walls or grass verges!
  for (let gz = 3; gz < gridSize - 3; gz += 3) {
    for (let gx = 3; gx < gridSize - 3; gx += 3) {
      if (lanterns.length >= 20) break;
      if (!isWalkableFloor(gx, gz) || !streetMask[gz * gridSize + gx]) continue;
      if (Math.abs(gx - plazaGx) <= 1 && Math.abs(gz - plazaGz) <= 1) continue;
      const curbDirs: [number, number][] = [
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ];
      const edgeDir = curbDirs.find(([dx, dz]) => {
        const nx = gx + dx;
        const nz = gz + dz;
        if (nx <= 0 || nz <= 0 || nx >= gridSize - 1 || nz >= gridSize - 1) return false;
        return !streetMask[nz * gridSize + nx] && !waterMask[nz * gridSize + nx];
      });
      if (!edgeDir) continue; // never drop a lamp post in the middle of an open road or plaza!
      if (rng() < 0.58) {
        const cx = gridToWorldCenter(gx, gridSize, tileSize) + edgeDir[0] * (tileSize * 0.25);
        const cz = gridToWorldCenter(gz, gridSize, tileSize) + edgeDir[1] * (tileSize * 0.25);
        tryPushLantern(cx, cz);
      }
    }
  }

  // Place biome-appropriate decorative trees (snow pines, gnarled deadwood, willows, evergreens) + rough rocks & bushes
  // Keep trees/rocks/bushes strictly off paved flagstones and streets so none sprout in the middle of roads!
  const trees: { x: number; z: number; scale: number; variant: number; treeKind?: TreeKind }[] = [];
  const rocks: PropNode[] = [];
  const bushes: PropNode[] = [];
  const anomalies: MysteryAnomalyProp[] = [];
  const allowBushes = settlement.biome !== 'volcano' && settlement.biome !== 'ice';

  for (let gz = 2; gz < gridSize - 2; gz += 2) {
    for (let gx = 2; gx < gridSize - 2; gx += 2) {
      const idx = gz * gridSize + gx;
      if (
        occupied[idx] ||
        waterMask[idx] ||
        streetMask[idx] ||
        tiles[idx].floorStyle === 'flagstone'
      ) {
        continue;
      }
      const wx = gridToWorldCenter(gx, gridSize, tileSize) + (rng() - 0.5) * 1.1;
      const wz = gridToWorldCenter(gz, gridSize, tileSize) + (rng() - 0.5) * 1.1;
      const roll = rng();
      if (roll < 0.34) {
        trees.push({
          x: wx,
          z: wz,
          scale: 0.85 + rng() * 0.58,
          variant: Math.floor(rng() * 3),
          treeKind: pickTreeKindForBiome(settlement.biome, rng),
        });
      } else if (roll < 0.54 && rocks.length < 28) {
        rocks.push({
          x: wx,
          y: 0,
          z: wz,
          scale: 0.65 + rng() * 0.72,
          variant: Math.floor(rng() * 4),
          rotationY: rng() * Math.PI * 2,
        });
      } else if (allowBushes && roll < 0.74 && bushes.length < 26) {
        bushes.push({
          x: wx,
          y: 0,
          z: wz,
          scale: 0.68 + rng() * 0.6,
          variant: Math.floor(rng() * 4),
          rotationY: rng() * Math.PI * 2,
        });
      }
    }
  }
  const halfExtent = gridSize * tileSize * 0.5;
  for (let i = 0; i < 36; i++) {
    const ang = (i / 36) * Math.PI * 2 + (rng() - 0.5) * 0.1;
    const rad = halfExtent + 7 + rng() * 24;
    trees.push({
      x: Math.cos(ang) * rad,
      z: Math.sin(ang) * rad,
      scale: 1.1 + rng() * 0.85,
      variant: Math.floor(rng() * 3),
      treeKind: pickTreeKindForBiome(settlement.biome, rng),
    });
    if (i % 3 === 0) {
      const rRad = halfExtent + 5 + rng() * 16;
      rocks.push({
        x: Math.cos(ang + 0.12) * rRad,
        y: 0,
        z: Math.sin(ang + 0.12) * rRad,
        scale: 0.9 + rng() * 0.9,
        variant: i % 4,
        rotationY: rng() * Math.PI * 2,
      });
    }
  }

  // Place 3 unsettling anomaly props along the outer town fringe
  const anomalyKinds: MysteryAnomalyKind[] = [
    'signalPylon',
    'calendarStela',
    'blueObelisk',
    'glassMonolith',
    'surveyTripod',
  ];
  for (let a = 0; a < 3; a++) {
    const ang = (a * 2.1 + 0.58) + (rng() - 0.5) * 0.42;
    const rad = halfExtent + 8.5 + rng() * 9;
    anomalies.push({
      kind: anomalyKinds[Math.floor(rng() * anomalyKinds.length)],
      x: Math.cos(ang) * rad,
      y: 0,
      z: Math.sin(ang) * rad,
      scale: 1.05 + rng() * 0.35,
      rotationY: rng() * Math.PI * 2,
    });
  }

  // Place coherent civic infrastructure + off-kilter Cities of the Red Night landmarks!
  const decorProps: TownDecorProp[] = [];
  const canPlaceTownDecor = (px: number, pz: number, minDoorDist = 3.0, minPropDist = 3.2): boolean => {
    const gx = Math.floor(px / tileSize + gridSize * 0.5);
    const gz = Math.floor(pz / tileSize + gridSize * 0.5);
    if (gx < 2 || gz < 2 || gx >= gridSize - 2 || gz >= gridSize - 2) return false;
    const t = tiles[gz * gridSize + gx];
    if (!t || t.solid) return false;
    for (const [ox, oz] of [
      [1.45, 0],
      [-1.45, 0],
      [0, 1.45],
      [0, -1.45],
      [1.2, 1.2],
      [1.2, -1.2],
      [-1.2, 1.2],
      [-1.2, -1.2],
    ]) {
      const ngx = Math.floor((px + ox) / tileSize + gridSize * 0.5);
      const ngz = Math.floor((pz + oz) / tileSize + gridSize * 0.5);
      const nt = tiles[ngz * gridSize + ngx];
      if (!nt || nt.solid || waterMask[ngz * gridSize + ngx]) return false;
    }
    if (waterTiles.some((w) => w.gx === gx && w.gz === gz)) return false;
    if (Math.hypot(px - playerSpawn.x, pz - playerSpawn.z) < 4.2) return false;
    if (Math.hypot(px - plazaCenter.x, pz - plazaCenter.z) < 3.6) return false;
    if (isInCastleForecourt(px, pz, 6.4, 11.8)) return false;
    if (gates.some((g) => Math.hypot(px - g.x, pz - g.z) < 4.0)) return false;
    if (buildings.some((b) => Math.hypot(px - b.doorX, pz - b.doorZ) < minDoorDist)) return false;
    if (
      buildings.some(
        (b) =>
          Math.abs(px - b.x) < b.w * 0.5 + 1.55 &&
          Math.abs(pz - b.z) < b.d * 0.5 + 1.55,
      )
    ) {
      return false;
    }
    if (npcs.some((n) => Math.hypot(px - n.x, pz - n.z) < 2.3)) return false;
    if (lanterns.some((l) => Math.hypot(px - l.x, pz - l.z) < 2.4)) return false;
    if (trees.some((tr) => Math.hypot(px - tr.x, pz - tr.z) < 2.4)) return false;
    if (decorProps.some((d) => Math.hypot(px - d.x, pz - d.z) < minPropDist)) return false;
    return true;
  };

  const placeLandmarkNear = (
    kind: TownDecorProp['kind'],
    anchorX: number,
    anchorZ: number,
    minR: number,
    maxR: number,
    scale = 1.0,
    fixedYaw?: number,
  ): boolean => {
    for (let tries = 0; tries < 36; tries++) {
      const ang = (tries / 36) * Math.PI * 2 + rng() * 0.35;
      const rad = minR + (tries % 5) * ((maxR - minR) / 4);
      const wx = anchorX + Math.cos(ang) * rad;
      const wz = anchorZ + Math.sin(ang) * rad;
      if (canPlaceTownDecor(wx, wz, 3.5, 3.8)) {
        decorProps.push({
          x: wx,
          y: 0,
          z: wz,
          scale,
          kind,
          rotationY: fixedYaw ?? Math.floor(rng() * 4) * (Math.PI * 0.5) + (rng() - 0.5) * 0.22,
          variant: Math.floor(rng() * 3),
        });
        return true;
      }
    }
    return false;
  };

  // 1a. Gatehouse Quarantine & Customs Inspection Booth + Magnetized Iron Cargo framing the South Entry Boulevard
  const entryZ = playerSpawn.z - 8.2;
  const placedCustoms = placeLandmarkNear(
    'customsBooth',
    playerSpawn.x + 4.1,
    entryZ,
    0.4,
    5.8,
    1.08,
    -Math.PI * 0.5,
  );
  if (!placedCustoms) {
    placeLandmarkNear('customsBooth', playerSpawn.x - 4.1, entryZ, 0.4, 7.2, 1.08, Math.PI * 0.5);
  }
  placeLandmarkNear('ironCargo', playerSpawn.x - 3.9, entryZ - 2.6, 0.4, 6.8, 1.06, 0.35);

  // 1b. Civic Charter & "Articles of the Free Commune" Noticeboard (flanking south/side square, clear of castle approach)
  placeLandmarkNear(
    'articlesBoard',
    placedCastle ? plazaCenter.x - 9.2 : plazaCenter.x - 3.8,
    plazaCenter.z + (placedCastle ? 7.6 : 6.4),
    0.8,
    8.5,
    1.08,
    0.2,
  );

  // 1c. Functional Town Water Infrastructure: Roofed Stone Well + Covered Rainwater Cistern
  // When a Castle/Keep is present, relocate water & cultural landmarks to East/West/South side quarters!
  placeLandmarkNear(
    'well',
    placedCastle ? plazaCenter.x - 12.5 : plazaCenter.x,
    placedCastle ? plazaCenter.z + 4.0 : plazaCenter.z,
    placedCastle ? 1.5 : 5.2,
    placedCastle ? 11.0 : 10.5,
    1.06,
  );
  placeLandmarkNear(
    'rainCistern',
    placedCastle ? plazaCenter.x + 12.5 : plazaCenter.x + 6.2,
    placedCastle ? plazaCenter.z + 3.5 : plazaCenter.z - 5.2,
    1.5,
    12.5,
    1.06,
  );

  // 1d. Off-Kilter Cities of the Red Night Landmarks spread cleanly across side avenues & outer plaza flanks!
  placeLandmarkNear(
    'windWheel',
    placedCastle ? plazaCenter.x + 10.5 : plazaCenter.x + 4.4,
    plazaCenter.z + (placedCastle ? 7.5 : 6.2),
    0.8,
    10.5,
    1.12,
  );
  placeLandmarkNear(
    'marbleSnail',
    placedCastle ? plazaCenter.x - 13.0 : plazaCenter.x - 6.6,
    placedCastle ? plazaCenter.z + 6.0 : plazaCenter.z - 4.8,
    1.8,
    13.5,
    1.08,
  );
  placeLandmarkNear(
    'stageFacade',
    placedCastle ? plazaCenter.x + 14.0 : plazaCenter.x + 8.5,
    placedCastle ? plazaCenter.z - 1.5 : plazaCenter.z - 6.2,
    2.0,
    15.0,
    1.04,
  );

  // 2. Place wooden market handcarts, barrel/crate stacks, street benches & directional signposts cleanly along street CURBS
  const streetDecorPool: ('cart' | 'barrelStack' | 'bench' | 'signpost')[] = [
    'bench',
    'barrelStack',
    'cart',
    'bench',
    'barrelStack',
    'signpost',
  ];
  const decorCurbDirs: [number, number, number][] = [
    [1, 0, -Math.PI * 0.5],
    [-1, 0, Math.PI * 0.5],
    [0, 1, Math.PI],
    [0, -1, 0],
  ];
  for (let i = 0; i < walkableStreetCells.length && decorProps.length < 18; i++) {
    const c = walkableStreetCells[(i * 7 + Math.floor(rng() * 5)) % walkableStreetCells.length];
    // Only place street props along open curbs/verges (next to a non-street walkable verge), never floating mid-road or wedged in walls!
    const curb = decorCurbDirs.find(([dx, dz]) => {
      const nx = c.gx + dx;
      const nz = c.gz + dz;
      if (nx <= 1 || nz <= 1 || nx >= gridSize - 2 || nz >= gridSize - 2) return false;
      const nIdx = nz * gridSize + nx;
      return !streetMask[nIdx] && !waterMask[nIdx] && !tiles[nIdx].solid;
    });
    if (!curb) continue;
    const [cdx, cdz, faceRoadYaw] = curb;
    const wx = gridToWorldCenter(c.gx, gridSize, tileSize) + cdx * (tileSize * 0.16);
    const wz = gridToWorldCenter(c.gz, gridSize, tileSize) + cdz * (tileSize * 0.16);
    if (!canPlaceTownDecor(wx, wz, 3.6, 4.2)) continue;
    const kind = streetDecorPool[decorProps.length % streetDecorPool.length];
    // Align benches & carts cleanly parallel/facing the street instead of crooked angles
    const alignedYaw =
      kind === 'bench'
        ? faceRoadYaw
        : kind === 'cart'
          ? faceRoadYaw + Math.PI * 0.5
          : faceRoadYaw + (rng() - 0.5) * 0.14;
    decorProps.push({
      x: wx,
      y: 0,
      z: wz,
      scale: kind === 'cart' ? 1.0 + rng() * 0.12 : 0.94 + rng() * 0.16,
      kind,
      rotationY: alignedYaw,
      variant: Math.floor(rng() * 3),
    });
  }

  // 3. Occasional Town Graveyard with Readable Headstones (in ~50% of towns, or crypt/bone/temple towns)
  const graves: {
    id: string;
    x: number;
    z: number;
    name: string;
    years: string;
    epitaph: string;
    style: 'headstone' | 'cross' | 'obelisk';
  }[] = [];
  let graveyardBounds: { minX: number; maxX: number; minZ: number; maxZ: number } | null = null;
  const hasGraveyard =
    !isEcumenicalCity &&
    (settlement.biome === 'crypt' ||
      settlement.biome === 'bone' ||
      settlement.biome === 'red_night' ||
      ((settlement.seed >>> 6) % 10) < 5);

  if (hasGraveyard) {
    const GRAVE_NAMES = [
      'Ser Aldric of the Watch',
      'Maren the Lantern-Keeper',
      'Oswin the Salt-Cartwright',
      'Sister Vela of the Bell',
      'Tomas Three-Fingers',
      'Lady Isolde Veren',
      'Bram the Delver',
      'Elara the Glassblower',
      'Cuthbert the Stern',
      'Freya of the Cold Road',
      'Garrick Iron-Belly',
      'Nadia the Apothecary',
      'Halvar the Shipwright',
      'Old Jonah of the Mill',
      'Inspector Clemens of Ba’dan',
      'Captain Mission of the Free Article',
    ];
    const GRAVE_EPITAPHS = [
      '“Descended three stairs too deep; brought back naught but a song.”',
      '“Held the North Gate alone until the red horizon faded.”',
      '“Never trusted a smiling customs clerk, yet died rich in forged passes.”',
      '“Walked up the nine empty steps on East Lane and forgot to come down.”',
      '“Asked the priest for one more lantern; left it burning green in the fog.”',
      '“Slipped past Xyrathok twice. The third bell tolls out of sequence.”',
      '“Forged the blades that kept this town standing through the copper winter.”',
      '“Left six magnetized trunks to the parish and zero nouns.”',
      '“Sighted the green flash over dry wheat; swore the sea was returning.”',
      '“Do not disturb these stones — the map buried here lists a sixth city.”',
    ];

    // Find an open 3x3 grass/courtyard patch near the Temple or quiet ward
    const anchorGx = templeB ? templeB.gx : Math.max(4, plazaGx - 6);
    const anchorGz = templeB ? templeB.gz : Math.max(4, plazaGz - 6);
    let bestYard: { gx: number; gz: number; dist: number } | null = null;
    for (let gz = 3; gz < gridSize - 5; gz++) {
      for (let gx = 3; gx < gridSize - 5; gx++) {
        let clear = true;
        for (let dz = 0; dz < 3 && clear; dz++) {
          for (let dx = 0; dx < 3 && clear; dx++) {
            const idx = (gz + dz) * gridSize + (gx + dx);
            if (tiles[idx].solid || waterMask[idx] || occupied[idx]) clear = false;
          }
        }
        if (!clear) continue;
        const cx = gridToWorldCenter(gx + 1, gridSize, tileSize);
        const cz = gridToWorldCenter(gz + 1, gridSize, tileSize);
        if (Math.hypot(cx - playerSpawn.x, cz - playerSpawn.z) < 7.0) continue;
        if (isInCastleForecourt(cx, cz, 7.5, 13.0)) continue;
        if (buildings.some((b) => Math.hypot(cx - b.doorX, cz - b.doorZ) < 4.5)) continue;
        const x0Try = gridToWorldCenter(gx, gridSize, tileSize) - tileSize * 0.42;
        const x1Try = gridToWorldCenter(gx + 2, gridSize, tileSize) + tileSize * 0.42;
        const z0Try = gridToWorldCenter(gz, gridSize, tileSize) - tileSize * 0.42;
        const z1Try = gridToWorldCenter(gz + 2, gridSize, tileSize) + tileSize * 0.42;
        if (
          decorProps.some(
            (dp) => dp.x >= x0Try - 2.4 && dp.x <= x1Try + 2.4 && dp.z >= z0Try - 2.4 && dp.z <= z1Try + 2.4,
          ) ||
          lanterns.some(
            (l) => l.x >= x0Try - 1.6 && l.x <= x1Try + 1.6 && l.z >= z0Try - 1.6 && l.z <= z1Try + 1.6,
          )
        ) {
          continue;
        }
        const d = Math.hypot(gx - anchorGx, gz - anchorGz);
        if (!bestYard || d < bestYard.dist) {
          bestYard = { gx, gz, dist: d };
        }
      }
    }

    if (bestYard) {
      const x0 = gridToWorldCenter(bestYard.gx, gridSize, tileSize) - tileSize * 0.42;
      const x1 = gridToWorldCenter(bestYard.gx + 2, gridSize, tileSize) + tileSize * 0.42;
      const z0 = gridToWorldCenter(bestYard.gz, gridSize, tileSize) - tileSize * 0.42;
      const z1 = gridToWorldCenter(bestYard.gz + 2, gridSize, tileSize) + tileSize * 0.42;
      graveyardBounds = { minX: x0, maxX: x1, minZ: z0, maxZ: z1 };
      const styles: ('headstone' | 'cross' | 'obelisk')[] = ['headstone', 'cross', 'headstone', 'obelisk'];
      const graveCoords: [number, number][] = [
        [x0 + 1.6, z0 + 1.6],
        [(x0 + x1) * 0.5, z0 + 1.6],
        [x1 - 1.6, z0 + 1.6],
        [x0 + 1.8, z1 - 1.8],
        [(x0 + x1) * 0.5, z1 - 1.8],
        [x1 - 1.8, z1 - 1.8],
      ];
      const count = 4 + (Math.abs(settlement.seed >>> 4) % 3);
      for (let gi = 0; gi < count && gi < graveCoords.length; gi++) {
        const [gxPos, gzPos] = graveCoords[gi];
        const born = 610 + Math.floor(rng() * 190);
        const died = born + 24 + Math.floor(rng() * 56);
        graves.push({
          id: `grave_${settlement.id}_${gi}`,
          x: gxPos + (rng() - 0.5) * 0.35,
          z: gzPos + (rng() - 0.5) * 0.35,
          name: GRAVE_NAMES[(Math.abs(settlement.seed) + gi * 3) % GRAVE_NAMES.length],
          years: `${born} — ${died}`,
          epitaph: GRAVE_EPITAPHS[(Math.abs(settlement.seed >>> 2) + gi * 5) % GRAVE_EPITAPHS.length],
          style: styles[(gi + settlement.seed) % styles.length],
        });
      }
    }
  }

  // 4. Deterministic plaza market stalls & fire-braziers (shared 1:1 between 3D mesh & solid collision!)
  const isClearForPlazaProp = (x: number, z: number, pad = 2.6): boolean => {
    if (isInCastleForecourt(x, z, 6.4, 11.8)) return false;
    for (const b of buildings) {
      if (Math.abs(x - b.x) < b.w * 0.5 + pad && Math.abs(z - b.z) < b.d * 0.5 + pad) {
        return false;
      }
      if (Math.hypot(x - b.doorX, z - b.doorZ) < pad + 1.4) return false;
    }
    if (Math.hypot(x - playerSpawn.x, z - playerSpawn.z) < 4.5) return false;
    if (npcs.some((n) => Math.hypot(x - n.x, z - n.z) < 2.2)) return false;
    if (decorProps.some((d) => Math.hypot(x - d.x, z - d.z) < 2.4)) return false;
    return true;
  };

  const marketStalls: TownMarketStall[] = [];
  // When a Castle/Keep dominates the north plaza, move market stalls to the East/West/South market flanks!
  const stallCandidates: [number, number, number][] = placedCastle
    ? [
        [plazaCenter.x - 10.5, plazaCenter.z + 6.5, Math.PI * 0.75],
        [plazaCenter.x + 10.5, plazaCenter.z + 6.5, -Math.PI * 0.75],
        [plazaCenter.x - 11.8, plazaCenter.z + 0.5, Math.PI * 0.5],
        [plazaCenter.x + 11.8, plazaCenter.z + 0.5, -Math.PI * 0.5],
      ]
    : [
        [plazaCenter.x - 7.5, plazaCenter.z - 7.5, Math.PI * 0.25],
        [plazaCenter.x + 7.5, plazaCenter.z - 7.5, -Math.PI * 0.25],
        [plazaCenter.x - 7.5, plazaCenter.z + 7.5, Math.PI * 0.75],
        [plazaCenter.x + 7.5, plazaCenter.z + 7.5, -Math.PI * 0.75],
      ];
  for (let si = 0; si < stallCandidates.length && marketStalls.length < 3; si++) {
    const [sx, sz, rotY] = stallCandidates[si];
    if (!isClearForPlazaProp(sx, sz, 2.2)) continue;
    marketStalls.push({ x: sx, z: sz, rotY, variant: marketStalls.length });
  }

  const braziers: TownBrazier[] = [];
  const brazierSpots: [number, number][] = placedCastle
    ? [
        [plazaCenter.x - 7.8, plazaCenter.z + 3.2],
        [plazaCenter.x + 7.8, plazaCenter.z + 3.2],
      ]
    : [
        [plazaCenter.x - 5.2, plazaCenter.z],
        [plazaCenter.x + 5.2, plazaCenter.z],
        [plazaCenter.x, plazaCenter.z - 5.2],
        [plazaCenter.x, plazaCenter.z + 5.2],
      ];
  for (const [bx, bz] of brazierSpots) {
    if (!isClearForPlazaProp(bx, bz, 1.2)) continue;
    braziers.push({ x: bx, z: bz });
  }

  // 5. Build solid physical colliders for stalls, braziers, carts, barrels, benches, wells, signposts, lanterns, trees, rocks, graves & centerpiece
  const colliders: TownPropCollider[] = [];
  const pushCollider = (c: TownPropCollider) => {
    // Guarantee player spawn is never trapped inside a prop collider
    if (Math.hypot(c.x - playerSpawn.x, c.z - playerSpawn.z) < 2.15) return;
    colliders.push(c);
  };

  for (const st of marketStalls) {
    pushCollider({ kind: 'obb', x: st.x, z: st.z, halfW: 1.38, halfD: 0.62, rotY: st.rotY });
  }
  for (const br of braziers) {
    pushCollider({ kind: 'circle', x: br.x, z: br.z, radius: 0.56 });
  }
  for (const dp of decorProps) {
    if (dp.kind === 'cart') {
      pushCollider({ kind: 'obb', x: dp.x, z: dp.z, halfW: 0.78 * dp.scale, halfD: 1.05 * dp.scale, rotY: dp.rotationY });
    } else if (dp.kind === 'barrelStack') {
      pushCollider({ kind: 'circle', x: dp.x, z: dp.z, radius: 0.85 * dp.scale });
    } else if (dp.kind === 'bench') {
      pushCollider({ kind: 'obb', x: dp.x, z: dp.z, halfW: 1.0 * dp.scale, halfD: 0.34 * dp.scale, rotY: dp.rotationY });
    } else if (dp.kind === 'well') {
      pushCollider({ kind: 'circle', x: dp.x, z: dp.z, radius: 1.08 * dp.scale });
    } else if (dp.kind === 'signpost') {
      pushCollider({ kind: 'circle', x: dp.x, z: dp.z, radius: 0.35 * dp.scale });
    } else if (dp.kind === 'articlesBoard') {
      pushCollider({ kind: 'obb', x: dp.x, z: dp.z, halfW: 1.05 * dp.scale, halfD: 0.42 * dp.scale, rotY: dp.rotationY });
    } else if (dp.kind === 'customsBooth') {
      pushCollider({ kind: 'obb', x: dp.x, z: dp.z, halfW: 1.15 * dp.scale, halfD: 0.92 * dp.scale, rotY: dp.rotationY });
    } else if (dp.kind === 'skyStairs') {
      pushCollider({ kind: 'obb', x: dp.x, z: dp.z, halfW: 0.92 * dp.scale, halfD: 1.55 * dp.scale, rotY: dp.rotationY });
    } else if (dp.kind === 'windWheel') {
      pushCollider({ kind: 'circle', x: dp.x, z: dp.z, radius: 0.62 * dp.scale });
    } else if (dp.kind === 'marbleSnail') {
      pushCollider({ kind: 'circle', x: dp.x, z: dp.z, radius: 1.12 * dp.scale });
    } else if (dp.kind === 'stageFacade') {
      pushCollider({ kind: 'obb', x: dp.x, z: dp.z, halfW: 1.65 * dp.scale, halfD: 0.48 * dp.scale, rotY: dp.rotationY });
    } else if (dp.kind === 'ironCargo') {
      pushCollider({ kind: 'obb', x: dp.x, z: dp.z, halfW: 0.95 * dp.scale, halfD: 0.72 * dp.scale, rotY: dp.rotationY });
    } else if (dp.kind === 'rainCistern') {
      pushCollider({ kind: 'circle', x: dp.x, z: dp.z, radius: 1.18 * dp.scale });
    }
  }
  for (const l of lanterns) {
    pushCollider({ kind: 'circle', x: l.x, z: l.z, radius: 0.24 });
  }
  for (const tr of trees) {
    if (Math.abs(tr.x) <= halfExtent + 2 && Math.abs(tr.z) <= halfExtent + 2) {
      pushCollider({ kind: 'circle', x: tr.x, z: tr.z, radius: 0.42 * tr.scale });
    }
  }
  for (const rk of rocks) {
    if (Math.abs(rk.x) <= halfExtent + 2 && Math.abs(rk.z) <= halfExtent + 2) {
      pushCollider({ kind: 'circle', x: rk.x, z: rk.z, radius: 0.62 * rk.scale });
    }
  }
  for (const an of anomalies) {
    pushCollider({ kind: 'circle', x: an.x, z: an.z, radius: 0.65 * an.scale });
  }
  for (const gr of graves) {
    pushCollider({ kind: 'obb', x: gr.x, z: gr.z, halfW: 0.48, halfD: 0.3, rotY: 0 });
  }
  // Only push a central centerpiece collider when there is no open Castle ceremonial forecourt
  if (!placedCastle) {
    if (centerpiece === 'fountain') {
      pushCollider({ kind: 'circle', x: plazaCenter.x, z: plazaCenter.z, radius: 1.72 });
    } else if (centerpiece === 'obelisk') {
      pushCollider({ kind: 'circle', x: plazaCenter.x, z: plazaCenter.z, radius: 0.92 });
    } else if (centerpiece === 'bellTower') {
      pushCollider({ kind: 'circle', x: plazaCenter.x, z: plazaCenter.z, radius: 1.38 });
    } else if (centerpiece === 'sakuraTree') {
      pushCollider({ kind: 'circle', x: plazaCenter.x, z: plazaCenter.z, radius: 0.65 });
    }
  }

  // 6. Sanitize all citizen, animal & quest-NPC positions/waypoints against every collider so nobody spawns in or targets a lamp post or stall!
  const pushPointClearOfColliders = (px: number, pz: number, clearance: number): { x: number; z: number } => {
    let rx = px;
    let rz = pz;
    for (let pass = 0; pass < 3; pass++) {
      for (let i = 0; i < colliders.length; i++) {
        const c = colliders[i];
        const effRad =
          c.kind === 'circle'
            ? c.radius + clearance
            : Math.hypot(c.halfW, c.halfD) + clearance;
        const dx = rx - c.x;
        const dz = rz - c.z;
        const dSq = dx * dx + dz * dz;
        if (dSq < effRad * effRad) {
          const d = Math.sqrt(dSq);
          const nx = d > 1e-4 ? dx / d : 1;
          const nz = d > 1e-4 ? dz / d : 0;
          const cxTry = c.x + nx * (effRad + 0.12);
          const czTry = c.z + nz * (effRad + 0.12);
          const tgx = Math.floor(cxTry / tileSize + gridSize * 0.5);
          const tgz = Math.floor(czTry / tileSize + gridSize * 0.5);
          if (isWalkableFloor(tgx, tgz)) {
            rx = cxTry;
            rz = czTry;
          }
        }
      }
    }
    return { x: rx, z: rz };
  };

  for (const n of npcs) {
    const clean = pushPointClearOfColliders(n.x, n.z, 0.55);
    n.x = clean.x;
    n.z = clean.z;
  }
  for (const c of citizens) {
    for (let wi = 0; wi < c.waypoints.length; wi++) {
      const clean = pushPointClearOfColliders(c.waypoints[wi].x, c.waypoints[wi].z, 0.58);
      c.waypoints[wi].x = clean.x;
      c.waypoints[wi].z = clean.z;
    }
    const cleanStart = pushPointClearOfColliders(c.x, c.z, 0.58);
    c.x = cleanStart.x;
    c.z = cleanStart.z;
  }
  for (const a of animals) {
    for (let wi = 0; wi < a.waypoints.length; wi++) {
      const clean = pushPointClearOfColliders(a.waypoints[wi].x, a.waypoints[wi].z, 0.48);
      a.waypoints[wi].x = clean.x;
      a.waypoints[wi].z = clean.z;
    }
    const cleanStart = pushPointClearOfColliders(a.x, a.z, 0.48);
    a.x = cleanStart.x;
    a.z = cleanStart.z;
  }

  return {
    settlement,
    archetype,
    archetypeLabel,
    centerpiece,
    paletteTint,
    isOpenTown,
    isEcumenicalCity,
    hasCastle: Boolean(placedCastle),
    lore,
    gridSize,
    tileSize,
    tiles,
    waterTiles,
    bridges,
    portBoats,
    graves,
    graveyardBounds,
    buildings,
    npcs,
    citizens,
    animals,
    trees,
    rocks,
    bushes,
    anomalies,
    decorProps,
    marketStalls,
    braziers,
    colliders,
    lanterns,
    plazaCenter,
    gatePos,
    gates,
    playerSpawn,
  };
}

/**
 * Resolves solid player-circle collisions against all town market stalls, braziers, carts,
 * wells, barrels, benches, lanterns, trees, rocks, graves, and plaza monuments.
 */
export function resolveTownPropCollisions(
  town: TownLayout,
  x: number,
  z: number,
  radius: number,
): { x: number; z: number } {
  const cols = town.colliders;
  if (!cols || cols.length === 0) return { x, z };
  let px = x;
  let pz = z;

  for (let pass = 0; pass < 2; pass++) {
    for (let i = 0; i < cols.length; i++) {
      const c = cols[i];
      if (c.kind === 'circle') {
        const dx = px - c.x;
        const dz = pz - c.z;
        const minDist = c.radius + radius;
        const distSq = dx * dx + dz * dz;
        if (distSq < minDist * minDist) {
          if (distSq > 1e-6) {
            const dist = Math.sqrt(distSq);
            const push = minDist - dist;
            px += (dx / dist) * push;
            pz += (dz / dist) * push;
          } else {
            pz += minDist;
          }
        }
      } else {
        // Circle vs Oriented Bounding Box (Three.js rotation.y = rotY)
        const dx = px - c.x;
        const dz = pz - c.z;
        const cos = Math.cos(c.rotY);
        const sin = Math.sin(c.rotY);
        // World -> OBB local frame R_y(-rotY)
        const lx = dx * cos - dz * sin;
        const lz = dx * sin + dz * cos;
        const clampedX = Math.max(-c.halfW, Math.min(c.halfW, lx));
        const clampedZ = Math.max(-c.halfD, Math.min(c.halfD, lz));
        const offX = lx - clampedX;
        const offZ = lz - clampedZ;
        const distSq = offX * offX + offZ * offZ;

        let pushLx = 0;
        let pushLz = 0;
        if (distSq > 1e-6) {
          if (distSq < radius * radius) {
            const dist = Math.sqrt(distSq);
            const push = radius - dist;
            pushLx = (offX / dist) * push;
            pushLz = (offZ / dist) * push;
          }
        } else {
          // Center is inside the OBB — push out along shallowest axis
          const penX = c.halfW - Math.abs(lx) + radius;
          const penZ = c.halfD - Math.abs(lz) + radius;
          if (penX < penZ) {
            pushLx = lx >= 0 ? penX : -penX;
          } else {
            pushLz = lz >= 0 ? penZ : -penZ;
          }
        }

        if (pushLx !== 0 || pushLz !== 0) {
          // Local -> World R_y(+rotY)
          px += pushLx * cos + pushLz * sin;
          pz += -pushLx * sin + pushLz * cos;
        }
      }
    }
  }
  return { x: px, z: pz };
}

/**
 * Generates a strange, surreal wandering City of Temples randomly encountered on the road
 * between cities — packed with dedicated temples to EVERY god in the pantheon plus extra chapels!
 */
export function generateEcumenicalTempleCity(
  worldSeed: number,
  roadSeed: number,
  nearSettlement: WorldSettlement,
  playerXl: number,
  existingActiveQuests: DaggerfallQuest[] = [],
  completedQuestIds: Set<string> = new Set(),
  questsCompleted = 0,
): { settlement: WorldSettlement; layout: TownLayout } {
  const rng = mulberry32((roadSeed ^ 0x7a31c9) >>> 0);
  const name = pick(rng, ECUMENICAL_CITY_NAMES);
  const skyboxTheme = pick(rng, ECUMENICAL_SKYBOXES);
  const settlement: WorldSettlement = {
    id: `ecumenical_${roadSeed}`,
    name,
    province: 'The Between-Roads',
    size: 'city',
    wx: nearSettlement.wx,
    wz: nearSettlement.wz,
    biome: rng() < 0.35 ? 'meat' : 'marble',
    skyboxTheme,
    seed: roadSeed,
    population: 777,
    tavernName: 'The Pilgrim’s Sigh',
    guildName: 'Hall of Vows',
    templeName: 'The Thousand Altars',
  };
  const layout = generateTownLayout(
    worldSeed,
    settlement,
    playerXl,
    existingActiveQuests,
    completedQuestIds,
    questsCompleted,
    { ecumenicalCity: true },
  );
  return { settlement, layout };
}
