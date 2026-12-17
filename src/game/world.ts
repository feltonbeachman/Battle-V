import { DAY_SKYBOX_THEMES, FLOOR_LOOT_POOL, ITEMS, SPELL_TOME_POOL, isUltraLootItem } from './content';
import { ALL_BIOMES, ALL_SKYBOXES, pickSkyboxForBiome } from './dungeon';
import { TOWN_DELIVERY_ITEMS, TOWN_SOCIAL_ERRANDS } from './lore';
import { generateUniqueNpcName } from './names';
import type {
  DaggerfallQuest,
  DungeonBiome,
  NonCombatQuestTheme,
  QuestKind,
  QuestStepSpec,
  SettlementSize,
  SkyboxTheme,
  SpellId,
  TownNpcRole,
  TravelOption,
  WorldSettlement,
} from './types';

export const WORLD_SECTOR_SIZE = 100;
export const CONTINENT_NAME = 'MINRAUDIA';
export const CONTINENT_SUBTITLE = 'THE BLASTED CONTINENT';

export type ContinentTerrain =
  | 'deepOcean'
  | 'shallowSea'
  | 'plains'
  | 'forest'
  | 'highlands'
  | 'mountains'
  | 'meatBadlands'
  | 'snowPeaks'
  | 'redNightWastes'
  | 'saltSwamp'
  | 'volcanicCaldera'
  | 'glacialShelf';

function hashInts(a: number, b: number, c: number, d = 0): number {
  let h = (a * 374761393 + b * 668265263 + c * 2147483647 + d * 1274126177) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return (h ^ (h >>> 16)) >>> 0;
}

function makeRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function smoothstep(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise2D(seed: number, x: number, z: number): number {
  const xi = Math.floor(x);
  const zi = Math.floor(z);
  const xf = smoothstep(x - xi);
  const zf = smoothstep(z - zi);

  const v00 = (hashInts(seed, xi, zi, 101) & 0xffff) / 65535;
  const v10 = (hashInts(seed, xi + 1, zi, 101) & 0xffff) / 65535;
  const v01 = (hashInts(seed, xi, zi + 1, 101) & 0xffff) / 65535;
  const v11 = (hashInts(seed, xi + 1, zi + 1, 101) & 0xffff) / 65535;

  const nx0 = v00 + (v10 - v00) * xf;
  const nx1 = v01 + (v11 - v01) * xf;
  return nx0 + (nx1 - nx0) * zf;
}

function fbm2D(seed: number, x: number, z: number, octaves = 4): number {
  let sum = 0;
  let amp = 0.5;
  let freq = 1;
  let norm = 0;
  for (let i = 0; i < octaves; i++) {
    sum += valueNoise2D(seed + i * 97, x * freq, z * freq) * amp;
    norm += amp;
    amp *= 0.5;
    freq *= 2.02;
  }
  return sum / norm;
}

/**
 * Deterministic Heroes of Might & Magic / Daggerfall Continent elevation sampler.
 * Returns roughly [-0.65 .. +1.0], where <= 0 is ocean/sea and > 0 is continent landmass.
 */
export const WATER_ELEVATION_THRESHOLD = 0.02;
export const PORT_COAST_MAX_DIST = 12;

/**
 * Returns true iff (wx, wz) sits on dry continent land immediately bordering
 * ocean/shallow-sea water on the World Map (within `maxDist` world units).
 */
export function isLocationNearWater(
  worldSeed: number,
  wx: number,
  wz: number,
  maxDist = PORT_COAST_MAX_DIST,
): boolean {
  if (sampleContinentElevation(worldSeed, wx, wz) < WATER_ELEVATION_THRESHOLD) {
    return false;
  }
  const radialSteps = 16;
  for (let r = 3; r <= maxDist; r += 3) {
    for (let i = 0; i < radialSteps; i++) {
      const ang = (i / radialSteps) * Math.PI * 2;
      const nx = wx + Math.cos(ang) * r;
      const nz = wz + Math.sin(ang) * r;
      if (sampleContinentElevation(worldSeed, nx, nz) < WATER_ELEVATION_THRESHOLD) {
        return true;
      }
    }
  }
  return false;
}

/**
 * Returns true iff the 2x2 sector province contains any ocean/shallow-sea coastline.
 */
function isProvinceCoastal(worldSeed: number, px: number, pz: number): boolean {
  const baseWx = px * 2 * WORLD_SECTOR_SIZE;
  const baseWz = pz * 2 * WORLD_SECTOR_SIZE;
  for (let gz = 0; gz <= 4; gz++) {
    for (let gx = 0; gx <= 4; gx++) {
      const wx = baseWx + gx * (WORLD_SECTOR_SIZE * 0.5);
      const wz = baseWz + gz * (WORLD_SECTOR_SIZE * 0.5);
      if (sampleContinentElevation(worldSeed, wx, wz) < WATER_ELEVATION_THRESHOLD) {
        return true;
      }
    }
  }
  return false;
}

export function sampleContinentElevation(worldSeed: number, wx: number, wz: number): number {
  const dx = (wx - 50) / 145;
  const dz = (wz - 50) / 118;
  const radial = Math.hypot(dx + Math.sin(dz * 1.4) * 0.14, dz * 1.06);
  const homeContinent = Math.max(0, 1.0 - radial * 0.92);

  const macro = fbm2D(worldSeed ^ 0x2f1a, wx * 0.0055, wz * 0.0055, 3);
  const detail = fbm2D(worldSeed ^ 0x91e3, wx * 0.022, wz * 0.022, 3);
  const ridge = 1.0 - Math.abs(fbm2D(worldSeed ^ 0x5c7d, wx * 0.015, wz * 0.015, 2) * 2 - 1);

  const baseLand = Math.max(homeContinent * 0.88, (macro - 0.44) * 1.65);
  let elev = baseLand + (detail - 0.5) * 0.46 + Math.max(0, ridge - 0.62) * 0.52 - 0.24;

  const originDist = Math.hypot(wx - 50, wz - 50);
  if (originDist < 32) {
    const blend = 1 - originDist / 32;
    elev = Math.max(elev, 0.24 * blend + elev * (1 - blend));
  }
  return elev;
}

/**
 * Samples the 10 distinct Continent Land Biomes (+ 2 Sea Bands) at any world coordinate.
 */
export function sampleContinentBiome(worldSeed: number, wx: number, wz: number): ContinentTerrain {
  const elev = sampleContinentElevation(worldSeed, wx, wz);
  if (elev < -0.1) return 'deepOcean';
  if (elev < 0.02) return 'shallowSea';

  const originDist = Math.hypot(wx - 50, wz - 50);
  const moisture = fbm2D(worldSeed ^ 0x6a19, wx * 0.014 + 31.7, wz * 0.014 - 19.3, 3);
  const heat = fbm2D(worldSeed ^ 0x41c9, wx * 0.011 - 22.4, wz * 0.011 + 41.2, 3);
  const anomaly = fbm2D(worldSeed ^ 0xbe3f, wx * 0.017 - 7.1, wz * 0.017 + 11.4, 2);

  // High altitude bands: volcanic calderas vs snow peaks vs mountains
  if (elev > 0.64) {
    return heat > 0.59 && originDist > 30 ? 'volcanicCaldera' : 'snowPeaks';
  }
  if (elev > 0.47) {
    if (heat > 0.65 && anomaly > 0.56 && originDist > 26) return 'volcanicCaldera';
    return 'mountains';
  }

  // Far-north or frigid thermal pockets become Glacial Shelf
  if ((wz < -30 || heat < 0.31) && originDist > 32 && elev > 0.08) {
    return 'glacialShelf';
  }

  // Low-lying wet coastal / basin terrain becomes Salt Swamp
  if (elev < 0.21 && moisture > 0.57 && originDist > 22) {
    return 'saltSwamp';
  }

  // Cities of the Red Night anomalous steppe & meat badlands beyond the starting heartland
  if (originDist > 26) {
    if (anomaly > 0.69 && heat > 0.52) return 'redNightWastes';
    if (anomaly > 0.66 && heat <= 0.52 && elev > 0.14) return 'meatBadlands';
  }

  if (elev > 0.34) return 'highlands';
  if (moisture > 0.52) return 'forest';
  return 'plains';
}

const PROVINCE_PREFIXES = [
  'TAMAGHIS',
  'BA’DAN',
  'WAGHDAS',
  'NAUFANA',
  'GHADIS',
  'YASS-WADDAH',
  'ERATHIA',
  'DAGGER',
  'STEADWICK',
  'WAYREST',
  'IRONFIST',
  'BRACADA',
  'AVLEE',
  'VERMILION',
  'BLACKSHIRE',
  'TATALIA',
];

const PROVINCE_INLAND_SUFFIXES = [
  'REACH',
  'MARCH',
  'HIGHLANDS',
  'VALE',
  'MOORS',
  'PROVINCE',
  'STEPPES',
  'SHIRES',
  'BARONY',
  'CALDERA',
];

const PROVINCE_COASTAL_SUFFIXES = [
  ...PROVINCE_INLAND_SUFFIXES,
  'BAY',
  'COAST',
];

const TOWN_PREFIXES = [
  'Barrow',
  'Stead',
  'Raven',
  'Ashen',
  'Mist',
  'Silver',
  'Cinder',
  'Gloom',
  'Iron',
  'Stone',
  'Alder',
  'High',
  'Oak',
  'Thorn',
  'Cross',
  'Vesper',
  'Wraith',
  'Sable',
  'Frost',
  'Bramble',
  'Hollow',
  'Crown',
  'Lantern',
  'Red',
  'Gryphon',
];

const COASTAL_TOWN_PREFIXES = ['Tide', 'Salt', 'Brine', 'Gull', 'Cove', ...TOWN_PREFIXES];

const TOWN_SUFFIXES = [
  'fall',
  'wick',
  'keep',
  'ford',
  'watch',
  'spire',
  'moor',
  'hold',
  'crest',
  'bridge',
  'vale',
  'gate',
  'shire',
  'burgh',
  'stead',
  'wall',
  'helm',
  'brook',
];

const COASTAL_PORT_SUFFIXES = ['port', 'haven', 'bay', 'quay', 'harbor', 'cove'];

const TAVERN_ADJS = [
  'Weeping',
  'Broken',
  'Rusty',
  'Crimson',
  'Quiet',
  'Wandering',
  'Silver',
  'Sunken',
  'Crooked',
  'Gilded',
  'Drowsy',
  'Iron',
  'Marbled',
  'Roaring',
];

const TAVERN_NOUNS = [
  'Hound',
  'Crow',
  'Flagon',
  'Stag',
  'Griffin',
  'Chalice',
  'Boar',
  'Wyrm',
  'Hearth',
  'Halberd',
  'Pike',
  'Crown',
];

const TEMPLE_DEITIES = [
  'Varkhal',
  'Khorgath',
  'Shen-Kai',
  'Veth-Ra',
  'Orphela',
  'Humwawa',
  'Morvath',
  'Solvane',
  'Nyxalis',
  'Vorthex',
  'Saelis',
  'Kallix',
];

const GUILD_TITLES = [
  'Fighters Guild',
  'Mages Guild',
  'Griffin Order',
  'Iron Vanguard',
  'Free Commune Charterhouse',
  'Arcane Conclave',
];

const DUNGEON_PREFIXES = [
  'Privateer',
  'Scourg',
  'Shedungent',
  'Dire',
  'Ashen',
  'Weeping',
  'Sunken',
  'Butcher',
  'Bleak',
  'Rusted',
  'Misty',
  'Cursed',
  'Crimson',
  'Forsaken',
  'Hollow',
  'Tamaghis',
];

const DUNGEON_NOUNS = [
  'Hold',
  'Barrow',
  'Crypts',
  'Catacombs',
  'Ruins',
  'Caverns',
  'Stronghold',
  'Sanctum',
  'Vaults',
  'Ossuary',
  'Keep',
  'Abattoir',
  'Labyrinth',
  'Sepulchre',
];

const RELIC_ADJS = [
  'Weeping',
  'Ashen',
  'Shattered',
  'Gilded',
  'Sealed',
  'Whispering',
  'Sunken',
  'Cursed',
  'Eclipsed',
  'Ancient',
  'Magnetized',
  'Crimson',
];

const RELIC_ITEMS: Record<QuestKind, string[]> = {
  retrieveRelic: ['Idol', 'Chalice', 'Censer', 'Amulet', 'Bell', 'Lantern', 'Mirror', 'Reliquary'],
  recoverGrimoire: ['Grimoire', 'Codex', 'Tome', 'Scroll-Case', 'Lexicon', 'Folio'],
  reclaimCrown: ['Crown', 'Signet', 'Diadem', 'Scepter', 'Circlet', 'Seal'],
  slayWarlord: ['War-Banner', 'Skull-Crest', 'Blood-Sigil', 'Iron Mask', 'Oath-Blade'],
  deliverItem: ['Wax-Sealed Letter', 'Stoppered Glass Vial', 'Tarnished Brass Key', 'Lead Reliquary'],
  deliverMessage: ['Warning', 'Tidings', 'Summons', 'Word'],
  speakToContact: ['Parley', 'Inquiry', 'Counsel', 'Envoy'],
  collectOath: ['Confession', 'Oath', 'Testimony', 'Truce'],
  courier: ['Sealed Ledger', 'Waxed Satchel', 'Cipher Dispatch', 'Quarantine Pass', 'Iron Box'],
  fetchParcel: ['Apothecary Case', 'Transit Manifest', 'Red-Wax Letter', 'Surveyor Vial', 'Charter Tube'],
};

// Strictly NON-ultra gear for regular quest rewards — Dragon/Demonic ultra gear is ONLY in Bosses & Treasure Vaults!
const QUEST_REWARD_GEAR: string[] = [
  'flamingScimitar',
  'freezingBlade',
  'venomBattleaxe',
  'stormExecutioner',
  'shockMorningstar',
  'drainingEveningstar',
  'longbow',
  'arbalest',
  'kiteShield',
  'towerShield',
  'wizardHat',
  'ironHelm',
  'hornedHelm',
  'crownOfWill',
  'archmageRobe',
  'leatherArmour',
  'chainMail',
  'plateOfMight',
  'cloakEvasion',
  'cloakMr',
  'gauntletsStrength',
  'glovesArchery',
  'bootsRunning',
  'bootsJumping',
  'ironGreaves',
  'ringEvasion',
  'ringWizardry',
  'ringSlaying',
  'ringWillpower',
].filter((id) => !isUltraLootItem(id));

const QUEST_REWARD_SPELLS: SpellId[] = [
  'fireball',
  'boltOfCold',
  'ironShot',
  'venomBolt',
  'airstrike',
  'frostNova',
  'chainLightning',
  'fireStorm',
  'blink',
  'haste',
  'ozocubuArmour',
  'repelMissiles',
  'confuse',
  'slow',
  'petrify',
  'vulnerableHex',
  'silenceHex',
];

export function getProvinceName(worldSeed: number, sx: number, sz: number): string {
  const px = Math.floor(sx / 2);
  const pz = Math.floor(sz / 2);
  const h = hashInts(worldSeed, px, pz, 911);
  const pre = PROVINCE_PREFIXES[h % PROVINCE_PREFIXES.length];
  const suffixes = isProvinceCoastal(worldSeed, px, pz)
    ? PROVINCE_COASTAL_SUFFIXES
    : PROVINCE_INLAND_SUFFIXES;
  const suf = suffixes[(h >>> 8) % suffixes.length];
  return `${pre} ${suf}`;
}

export function terrainToDungeonBiome(terrain: ContinentTerrain, rng: () => number): DungeonBiome {
  switch (terrain) {
    case 'volcanicCaldera':
      return rng() < 0.42 ? 'volcano' : rng() < 0.72 ? 'basalt_columns' : rng() < 0.9 ? 'obsidian_citadel' : 'caves';
    case 'glacialShelf':
    case 'snowPeaks':
      return rng() < 0.5 ? 'ice' : rng() < 0.78 ? 'crystal_caverns' : 'salt_flats';
    case 'saltSwamp':
      return rng() < 0.36 ? 'swamp' : rng() < 0.64 ? 'sunken_ruins' : rng() < 0.84 ? 'salt_flats' : 'fungal_grotto';
    case 'redNightWastes':
      return rng() < 0.42 ? 'red_night' : rng() < 0.7 ? 'crimson_sanctuary' : rng() < 0.88 ? 'obsidian_citadel' : 'crypt';
    case 'meatBadlands':
      return rng() < 0.45 ? 'meat' : rng() < 0.72 ? 'amber_dunes' : rng() < 0.88 ? 'fungal_grotto' : 'red_night';
    case 'forest':
      return rng() < 0.44 ? 'forest' : rng() < 0.72 ? 'petrified_grove' : rng() < 0.88 ? 'fungal_grotto' : 'swamp';
    case 'mountains':
      return rng() < 0.34 ? 'caves' : rng() < 0.58 ? 'basalt_columns' : rng() < 0.8 ? 'crystal_caverns' : 'obsidian_citadel';
    case 'highlands':
      return rng() < 0.34 ? 'castle' : rng() < 0.58 ? 'amber_dunes' : rng() < 0.8 ? 'petrified_grove' : 'salt_flats';
    default:
      return rng() < 0.25 ? 'castle' : rng() < 0.45 ? 'sunken_ruins' : rng() < 0.62 ? 'crimson_sanctuary' : ALL_BIOMES[Math.floor(rng() * ALL_BIOMES.length)];
  }
}

/**
 * Deterministically generates 3-5 settlements on valid continent land inside ANY sector (sx, sz).
 */
export function getSettlementsInSector(
  worldSeed: number,
  sx: number,
  sz: number,
): WorldSettlement[] {
  const sectorSeed = hashInts(worldSeed, sx, sz, 4049);
  const rng = makeRng(sectorSeed);
  const count = 4 + Math.floor(rng() * 3);
  const province = getProvinceName(worldSeed, sx, sz);
  const settlements: WorldSettlement[] = [];

  for (let i = 0; i < count; i++) {
    const isOriginHero = sx === 0 && sz === 0 && i === 0;
    const localX = isOriginHero ? 50 : 12 + rng() * (WORLD_SECTOR_SIZE - 24);
    const localZ = isOriginHero ? 50 : 12 + rng() * (WORLD_SECTOR_SIZE - 24);
    let wx = Math.round(sx * WORLD_SECTOR_SIZE + localX);
    let wz = Math.round(sz * WORLD_SECTOR_SIZE + localZ);

    if (!isOriginHero) {
      let elev = sampleContinentElevation(worldSeed, wx, wz);
      if (elev <= 0.04) {
        let foundLand = false;
        // Search outward in tight increments so rescued coastal sites hug the shoreline cleanly
        for (const radius of [5, 9, 14]) {
          for (let step = 0; step < 8 && !foundLand; step++) {
            const ang = (step / 8) * Math.PI * 2;
            const nx = Math.round(wx + Math.cos(ang) * radius);
            const nz = Math.round(wz + Math.sin(ang) * radius);
            if (sampleContinentElevation(worldSeed, nx, nz) > 0.045) {
              wx = nx;
              wz = nz;
              elev = sampleContinentElevation(worldSeed, nx, nz);
              foundLand = true;
            }
          }
          if (foundLand) break;
        }
        if (!foundLand) continue;
      }
      if (elev > 0.72) continue;
    }

    if (settlements.some((s) => Math.hypot(s.wx - wx, s.wz - wz) < 16)) {
      continue;
    }

    const sSeed = hashInts(worldSeed, wx, wz, 7331);
    const sRng = makeRng(sSeed);

    const sizeRoll = sRng();
    const size: SettlementSize = isOriginHero
      ? 'city'
      : sizeRoll < 0.3
        ? 'hamlet'
        : sizeRoll < 0.66
          ? 'town'
          : sizeRoll < 0.9
            ? 'city'
            : 'capital';

    const nearWater = isLocationNearWater(worldSeed, wx, wz, PORT_COAST_MAX_DIST);
    const portRoll = Math.abs(((sSeed >>> 9) ^ Math.imul(sSeed | 0, 1597334677)) >>> 0) % 100;
    const isPort = !isOriginHero && nearWater && size !== 'hamlet' && portRoll < 78;

    const prefixPool = isPort ? COASTAL_TOWN_PREFIXES : TOWN_PREFIXES;
    const prefix = prefixPool[Math.floor(sRng() * prefixPool.length)];
    const usePortSuffix = isPort && sRng() < 0.55;
    const suffix = usePortSuffix
      ? COASTAL_PORT_SUFFIXES[Math.floor(sRng() * COASTAL_PORT_SUFFIXES.length)]
      : TOWN_SUFFIXES[Math.floor(sRng() * TOWN_SUFFIXES.length)];
    const name = `${prefix}${suffix}`;
    const terrain = sampleContinentBiome(worldSeed, wx, wz);
    const biome = isOriginHero ? 'forest' : terrainToDungeonBiome(terrain, sRng);

    // Settlements use dreary King's Field dusk/overcast skyboxes during daytime; scene.ts swaps dynamically to paired night skyboxes after dusk.
    const skyboxTheme: SkyboxTheme = isOriginHero
      ? (['bloodCloudHorizon', 'invertedCathedralSpires', 'weepingUnblinkingEye', 'colossalRibcageHorizon'] as SkyboxTheme[])[
          Math.abs(worldSeed) % 4
        ]
      : terrain === 'redNightWastes'
        ? 'bleedingSkyWound'
        : terrain === 'volcanicCaldera'
          ? 'brokenAstrolabeHaze'
          : terrain === 'glacialShelf'
            ? 'floatingFacelessMonoliths'
            : terrain === 'saltSwamp'
              ? 'skeletalReachMire'
              : DAY_SKYBOX_THEMES[Math.floor(sRng() * DAY_SKYBOX_THEMES.length)];

    const popBase =
      size === 'capital'
        ? 4200
        : size === 'city'
          ? 1450
          : size === 'town'
            ? 480
            : 120;
    const population = popBase + Math.floor(sRng() * popBase * 0.85);

    const tavernName = `The ${TAVERN_ADJS[Math.floor(sRng() * TAVERN_ADJS.length)]} ${TAVERN_NOUNS[Math.floor(sRng() * TAVERN_NOUNS.length)]} Inn`;
    const templeName = `Temple of ${TEMPLE_DEITIES[Math.floor(sRng() * TEMPLE_DEITIES.length)]}`;
    const guildName = GUILD_TITLES[Math.floor(sRng() * GUILD_TITLES.length)];

    settlements.push({
      id: `set_${sx}_${sz}_${i}_${sSeed.toString(36)}`,
      name,
      province,
      size,
      biome,
      skyboxTheme,
      wx,
      wz,
      seed: sSeed,
      population,
      tavernName,
      templeName,
      guildName,
      isPort,
    });
  }

  return settlements;
}

export function getStartingSettlement(worldSeed: number): WorldSettlement {
  const originSector = getSettlementsInSector(worldSeed, 0, 0);
  return originSector[0];
}

export function getSettlementsInBounds(
  worldSeed: number,
  minWx: number,
  maxWx: number,
  minWz: number,
  maxWz: number,
): WorldSettlement[] {
  const minSx = Math.floor(minWx / WORLD_SECTOR_SIZE);
  const maxSx = Math.floor(maxWx / WORLD_SECTOR_SIZE);
  const minSz = Math.floor(minWz / WORLD_SECTOR_SIZE);
  const maxSz = Math.floor(maxWz / WORLD_SECTOR_SIZE);

  const sxStart = Math.max(minSx, maxSx - 6);
  const szStart = Math.max(minSz, maxSz - 6);

  const list: WorldSettlement[] = [];
  for (let sz = szStart; sz <= maxSz; sz++) {
    for (let sx = sxStart; sx <= maxSx; sx++) {
      const items = getSettlementsInSector(worldSeed, sx, sz);
      for (const s of items) {
        if (s.wx >= minWx && s.wx <= maxWx && s.wz >= minWz && s.wz <= maxWz) {
          list.push(s);
        }
      }
    }
  }
  return list;
}

export function computeTravelDays(
  fromWx: number,
  fromWz: number,
  toWx: number,
  toWz: number,
): number {
  const dist = Math.hypot(toWx - fromWx, toWz - fromWz);
  return Math.max(1, Math.round(dist / 14));
}

function computeTravelRiskLabel(
  ambushChance: number,
  lethalAmbushChance: number,
): TravelOption['riskLabel'] {
  if (ambushChance >= 0.60 || lethalAmbushChance >= 0.55) return 'DEADLY';
  if (ambushChance >= 0.38 || lethalAmbushChance >= 0.34) return 'HIGH';
  if (ambushChance >= 0.20) return 'MODERATE';
  return 'LOW';
}

/**
 * Computes 4 distinct paid/free travel modes between any two settlements,
 * scaling Gold Cost, Travel Days, Ambush Risk, Lethal Ambush Risk, and Risk Tier
 * smoothly with journey distance: nearby trips are cheap & low-risk, while far
 * cross-continent journeys grow dramatically more expensive and perilous.
 * 'foot' is always 0G so a broke player is never stranded.
 */
export function computeTravelOptions(
  from: WorldSettlement,
  to: WorldSettlement,
  rank = 0,
): TravelOption[] {
  const dist = Math.max(10, Math.hypot(to.wx - from.wx, to.wz - from.wz));
  const baseDays = Math.max(1, Math.round(dist / 14));
  // Smooth continent-wide distance factor: 0.0 right next door (~15u), 1.0 across the continent (~300u+)
  const distT = Math.max(0, Math.min(1, (dist - 15) / 285));
  // Gentle super-linear surcharge beyond nearby hops so far travel costs more without becoming extreme
  const farSurcharge = Math.pow(Math.max(0, dist - 35) / 120, 1.35);
  const rankT = Math.max(0, Math.min(1, rank / 100));
  const fareMult = 1 + rankT * 0.35;
  const ambushBoost = rankT * 0.14;

  const roundFare = (raw: number, minGold: number): number =>
    Math.max(minGold, Math.round((raw * fareMult) / 5) * 5);

  const footAmbush = Math.min(0.95, 0.16 + distT * 0.64 + ambushBoost);
  const footLethal = Math.min(0.90, 0.08 + distT * 0.58 + rankT * 0.22);

  const caravanAmbush = Math.min(0.84, 0.10 + distT * 0.54 + ambushBoost * 0.75);
  const caravanLethal = Math.min(0.74, 0.05 + distT * 0.44 + rankT * 0.18);

  const coachAmbush = Math.min(0.64, 0.05 + distT * 0.42 + ambushBoost * 0.55);
  const coachLethal = Math.min(0.48, 0.03 + distT * 0.30 + rankT * 0.14);

  const bargeAmbush = Math.min(0.91, 0.14 + distT * 0.60 + ambushBoost * 0.85);
  const bargeLethal = Math.min(0.84, 0.08 + distT * 0.52 + rankT * 0.20);

  return [
    {
      mode: 'foot',
      label: 'On Foot',
      subtitle: 'Free and slow. Manageable nearby, deadly across distant wilds.',
      cost: 0,
      days: Math.max(1, Math.round(baseDays * 1.65)),
      ambushChance: footAmbush,
      lethalAmbushChance: footLethal,
      ecumenicalChance: Math.min(0.20, 0.06 + distT * 0.12),
      riskLabel: computeTravelRiskLabel(footAmbush, footLethal),
    },
    {
      mode: 'caravan',
      label: 'Caravan',
      subtitle: 'Hired drovers and torch-bearers. Affordable nearby, costly and risky far out.',
      cost: roundFare(5 + dist * 0.32 + farSurcharge * 26, 10),
      days: Math.max(1, Math.round(baseDays * 1.1)),
      ambushChance: caravanAmbush,
      lethalAmbushChance: caravanLethal,
      ecumenicalChance: Math.min(0.16, 0.05 + distT * 0.10),
      riskLabel: computeTravelRiskLabel(caravanAmbush, caravanLethal),
    },
    {
      mode: 'coach',
      label: 'Coach',
      subtitle: 'Escorted passage: cools excess RANK heat & trims ambush risk at a premium fare.',
      cost: roundFare(12 + dist * 0.78 + farSurcharge * 60, 25),
      days: Math.max(1, Math.round(baseDays * 0.72)),
      ambushChance: coachAmbush,
      lethalAmbushChance: coachLethal,
      ecumenicalChance: Math.min(0.10, 0.03 + distT * 0.06),
      riskLabel: computeTravelRiskLabel(coachAmbush, coachLethal),
    },
    {
      mode: 'barge',
      label: 'Barge',
      subtitle: 'Fast salt-canal passage: cools RANK heat, steeper fares and peril on long hauls.',
      cost: roundFare(8 + dist * 0.48 + farSurcharge * 38, 15),
      days: Math.max(1, Math.round(baseDays * 0.55)),
      ambushChance: bargeAmbush,
      lethalAmbushChance: bargeLethal,
      ecumenicalChance: Math.min(0.28, 0.10 + distT * 0.16),
      riskLabel: computeTravelRiskLabel(bargeAmbush, bargeLethal),
    },
  ];
}

export function generateNpcName(
  rng: () => number,
  gender?: 'male' | 'female',
  usedFirstNames?: Set<string>,
): string {
  return generateUniqueNpcName(rng, gender, usedFirstNames);
}

export const TOWN_NPC_ROLES: readonly TownNpcRole[] = [
  'guildmaster',
  'priest',
  'sage',
  'innkeeper',
  'merchant',
  'guard',
];

const NPC_ROLE_TITLE: Record<TownNpcRole, string> = {
  guildmaster: 'Bounty Captain',
  priest: 'Priest',
  sage: 'Sage',
  innkeeper: 'Innkeeper',
  merchant: 'Merchant',
  guard: 'Watch Captain',
};

export interface DeterministicTownNpcIdentity {
  id: string;
  slot: number;
  role: TownNpcRole;
  name: string;
  gender: 'male' | 'female';
}

/**
 * Deterministic 6-NPC roster for any settlement on the continent so quests in Town A
 * always bind to a real, exact NPC standing in Town B (matching id, name, role, and gender).
 */
export function getDeterministicTownNpcRoster(
  settlement: Pick<WorldSettlement, 'id' | 'seed'>,
): DeterministicTownNpcIdentity[] {
  const rng = makeRng(hashInts(settlement.seed, 7129, 31));
  const usedFirstNames = new Set<string>();
  const genderOffset = rng() < 0.5 ? 0 : 1;
  return TOWN_NPC_ROLES.map((role, slot) => {
    const gender: 'male' | 'female' = (slot + genderOffset) % 2 === 0 ? 'female' : 'male';
    const name = generateUniqueNpcName(rng, gender, usedFirstNames);
    return {
      id: `npc_${settlement.id}_${slot}`,
      slot,
      role,
      name,
      gender,
    };
  });
}

export function computeQuestDepthFromRank(rank: number, playerXl = 1): number {
  const effective = Math.max(0, rank) + Math.max(0, playerXl - 1) * 0.6;
  if (effective < 16) return 1;
  if (effective < 30) return 2;
  if (effective < 43) return 3;
  if (effective < 55) return 4;
  if (effective < 66) return 5;
  if (effective < 76) return 6;
  if (effective < 85) return 7;
  if (effective < 93) return 8;
  if (effective < 100) return 9;
  return 10;
}

/**
 * Generates deterministic Daggerfall-style quests — including BOTH dungeon delve contracts
 * AND varied zero-combat Town-to-Town Errands (named item deliveries, warnings, parleys, confessions)
 * bound directly to a real NPC standing in the destination town.
 */
export function generateQuestForNpc(
  worldSeed: number,
  settlement: WorldSettlement,
  slotIndex: number,
  giverName: string,
  giverRole: TownNpcRole,
  playerXl: number,
  questsCompleted = 0,
  nearbySettlements?: WorldSettlement[],
  worldRank?: number,
): DaggerfallQuest {
  const qSeed = hashInts(worldSeed, settlement.seed, slotIndex + 17, 8821);
  const rng = makeRng(qSeed);

  const otherTowns = (nearbySettlements ?? []).filter(
    (s) => s.id !== settlement.id && Math.hypot(s.wx - settlement.wx, s.wz - settlement.wz) >= 18,
  );

  // Merchants & Innkeepers always offer peaceful town-to-town errands when another town is reachable;
  // other NPCs have a ~36% chance on later slots so every town reliably supports pacifist RP.
  const makeTownErrand =
    otherTowns.length > 0 &&
    (giverRole === 'merchant' ||
      giverRole === 'innkeeper' ||
      (slotIndex >= 2 && rng() < 0.36));

  if (makeTownErrand) {
    const dest = otherTowns[Math.floor(rng() * otherTowns.length)];
    const destRoster = getDeterministicTownNpcRoster(dest);
    const recipient = destRoster[Math.floor(rng() * destRoster.length)];
    const recipientRoleTitle = NPC_ROLE_TITLE[recipient.role];

    const dist = Math.hypot(dest.wx - settlement.wx, dest.wz - settlement.wz);
    const difficultyTier = Math.max(1, Math.min(6, Math.round(dist / 35) + Math.floor(playerXl * 0.35)));

    const rewardGold = 75 + Math.round(dist * 1.45) + difficultyTier * 30;
    const rewardXp = 55 + Math.round(dist * 0.65) + difficultyTier * 22;
    const rewardItemId = QUEST_REWARD_GEAR[Math.floor(rng() * QUEST_REWARD_GEAR.length)];

    // Vary theme: ~46% named item delivery, ~54% talking/warning/confession/oath errands!
    const isItemDelivery = rng() < 0.46;

    if (isItemDelivery) {
      const item = TOWN_DELIVERY_ITEMS[Math.floor(rng() * TOWN_DELIVERY_ITEMS.length)];
      const title = `Deliver ${item.itemName} to ${recipient.name}`;
      const summary = `${item.flavor} Travel to ${dest.name} (${dest.province}) and hand this ${item.itemName} directly to ${recipient.name} (${recipientRoleTitle}).`;
      const nonCombatTheme: NonCombatQuestTheme = 'deliverItem';
      return {
        id: `quest_${settlement.id}_${slotIndex}_${qSeed.toString(36)}`,
        title,
        kind: 'deliverItem',
        summary,
        giverName,
        giverRole,
        giverSettlementId: settlement.id,
        giverSettlementName: settlement.name,
        giverWx: settlement.wx,
        giverWz: settlement.wz,
        targetDungeonName: dest.name,
        targetDungeonSeed: dest.seed,
        targetDungeonBiome: dest.biome,
        targetDungeonSkybox: dest.skyboxTheme,
        targetDepth: 1,
        difficultyTier,
        relicName: item.itemName,
        isNonCombat: true,
        nonCombatTheme,
        targetSettlementId: dest.id,
        targetSettlementName: dest.name,
        recipientNpcId: recipient.id,
        recipientName: recipient.name,
        recipientRole: recipient.role,
        deliveryItemName: item.itemName,
        turnInActionLabel: `DELIVER ${item.shortName.toUpperCase()}`,
        completionDialogue: item.recipientReply,
        status: 'available',
        rewardXp,
        rewardGold,
        rewardItemId,
        rewardSpellId: null,
        wx: dest.wx,
        wz: dest.wz,
      };
    }

    const social = TOWN_SOCIAL_ERRANDS[Math.floor(rng() * TOWN_SOCIAL_ERRANDS.length)];
    const title = `${social.titleVerb} ${recipient.name} in ${dest.name}`;
    const summary = `Seek out ${recipient.name} (${recipientRoleTitle}) in ${dest.name} (${dest.province}). ${social.summaryBody}`;

    return {
      id: `quest_${settlement.id}_${slotIndex}_${qSeed.toString(36)}`,
      title,
      kind: social.theme,
      summary,
      giverName,
      giverRole,
      giverSettlementId: settlement.id,
      giverSettlementName: settlement.name,
      giverWx: settlement.wx,
      giverWz: settlement.wz,
      targetDungeonName: dest.name,
      targetDungeonSeed: dest.seed,
      targetDungeonBiome: dest.biome,
      targetDungeonSkybox: dest.skyboxTheme,
      targetDepth: 1,
      difficultyTier,
      relicName: social.badgeLabel,
      isNonCombat: true,
      nonCombatTheme: social.theme,
      targetSettlementId: dest.id,
      targetSettlementName: dest.name,
      recipientNpcId: recipient.id,
      recipientName: recipient.name,
      recipientRole: recipient.role,
      turnInActionLabel: social.actionVerb,
      completionDialogue: social.recipientReply,
      status: 'available',
      rewardXp,
      rewardGold,
      rewardItemId,
      rewardSpellId: null,
      wx: dest.wx,
      wz: dest.wz,
    };
  }

  const kinds: QuestKind[] = ['retrieveRelic', 'recoverGrimoire', 'reclaimCrown', 'slayWarlord'];
  const kind =
    giverRole === 'sage'
      ? 'recoverGrimoire'
      : giverRole === 'priest'
        ? 'retrieveRelic'
        : giverRole === 'guildmaster'
          ? rng() < 0.55
            ? 'slayWarlord'
            : 'reclaimCrown'
          : kinds[Math.floor(rng() * kinds.length)];

  const relicAdj = RELIC_ADJS[Math.floor(rng() * RELIC_ADJS.length)];
  const relicList = RELIC_ITEMS[kind];
  const relicNoun = relicList[Math.floor(rng() * relicList.length)];
  const relicName = `The ${relicAdj} ${relicNoun}`;

  const dungeonName = `${DUNGEON_PREFIXES[Math.floor(rng() * DUNGEON_PREFIXES.length)]} ${DUNGEON_NOUNS[Math.floor(rng() * DUNGEON_NOUNS.length)]}`;
  const flagshipBiomes: DungeonBiome[] = [
    'caves',
    'forest',
    'castle',
    'crypt',
    'volcano',
    'ice',
    'swamp',
    'red_night',
    'salt_flats',
    'fungal_grotto',
    'obsidian_citadel',
    'sunken_ruins',
    'amber_dunes',
    'basalt_columns',
    'petrified_grove',
    'crimson_sanctuary',
    'crystal_caverns',
  ];
  const targetDungeonBiome =
    rng() < 0.82
      ? flagshipBiomes[Math.floor(rng() * flagshipBiomes.length)]
      : ALL_BIOMES[Math.floor(rng() * ALL_BIOMES.length)];
  const targetDungeonSkybox = pickSkyboxForBiome(targetDungeonBiome, rng);

  let wx = settlement.wx + 20;
  let wz = settlement.wz - 14;
  for (let tries = 0; tries < 8; tries++) {
    const angle = (slotIndex * 2.15 + rng() * 0.9 + tries * 0.78) % (Math.PI * 2);
    const dist = 16 + rng() * 26;
    const cx = Math.round(settlement.wx + Math.cos(angle) * dist);
    const cz = Math.round(settlement.wz + Math.sin(angle) * dist);
    wx = cx;
    wz = cz;
    if (sampleContinentElevation(worldSeed, cx, cz) > 0.03) break;
  }

  // Combat Rank + XL strictly determine dungeon depth so peaceful fetch quests never push into deep dungeons
  const effectiveRank = typeof worldRank === 'number' ? Math.max(0, worldRank) : 0;
  const progressiveDepth = computeQuestDepthFromRank(effectiveRank, playerXl);
  const rankTierBoost = Math.floor(effectiveRank / 16);
  const difficultyTier = Math.max(
    1,
    Math.min(
      12,
      Math.floor(playerXl * 0.4) + (slotIndex >= 2 ? 1 : 0) + (settlement.size === 'capital' ? 1 : 0) + rankTierBoost,
    ),
  );
  const targetDepth =
    slotIndex === 0 || progressiveDepth <= 1
      ? progressiveDepth
      : Math.min(10, progressiveDepth + (effectiveRank >= 24 && rng() < 0.35 ? 1 : 0));

  const rewardGold = 120 + difficultyTier * 85 + targetDepth * 35 + Math.floor(rng() * 75);
  const rewardXp = 90 + difficultyTier * 46 + targetDepth * 28;
  const earlySafeRewards = QUEST_REWARD_GEAR.filter((id) => {
    const def = ITEMS[id];
    const r = def?.rarity ?? 'common';
    return r === 'common' || r === 'uncommon';
  });
  const rewardPool =
    targetDepth <= 2 && earlySafeRewards.length > 0 ? earlySafeRewards : QUEST_REWARD_GEAR;
  const rewardItemId = rewardPool[Math.floor(rng() * rewardPool.length)];
  const rewardSpellId =
    rng() < 0.85 ? QUEST_REWARD_SPELLS[Math.floor(rng() * QUEST_REWARD_SPELLS.length)] : null;

  const isAbyssQuest = targetDepth >= 10;
  const finalRelicName = isAbyssQuest ? 'Heart of the Shifting Abyss' : relicName;
  const title = isAbyssQuest
    ? 'Breach The Shifting Abyss'
    : kind === 'recoverGrimoire'
      ? `Recover ${relicName}`
      : kind === 'reclaimCrown'
        ? `Reclaim ${relicName}`
        : kind === 'slayWarlord'
          ? `Claim ${relicName}`
          : `Retrieve ${relicName}`;

  const summary = isAbyssQuest
    ? `A dimensional wound has torn open on Floor 10 of ${dungeonName}. Descend to D:10, cross the Abyssal Rift Gate into The Shifting Abyss, slay the Void Sovereign, and seize the Heart of the Shifting Abyss.`
    : kind === 'recoverGrimoire'
      ? `A transmigrant surveyor dropped ${relicName} inside ${dungeonName} (Floor ${targetDepth}) before the northern red glow took him. Bring it back to ${settlement.name}.`
      : kind === 'slayWarlord'
        ? `The wardens of ${dungeonName} (Floor ${targetDepth}) locked ${relicName} behind bolted timber and wet iron. Reclaim it and return to ${settlement.name}.`
        : `The carbolic clerks swore ${relicName} never existed, yet my cousin heard it ticking inside ${dungeonName} (Floor ${targetDepth}). Fetch it back to ${settlement.name}.`;

  return {
    id: `quest_${settlement.id}_${slotIndex}_${qSeed.toString(36)}`,
    title,
    kind: isAbyssQuest ? 'slayWarlord' : kind,
    summary,
    giverName,
    giverRole,
    giverSettlementId: settlement.id,
    giverSettlementName: settlement.name,
    giverWx: settlement.wx,
    giverWz: settlement.wz,
    targetDungeonName: dungeonName,
    targetDungeonSeed: (qSeed % 899999) + 100000,
    targetDungeonBiome,
    targetDungeonSkybox,
    targetDepth,
    difficultyTier,
    relicName: finalRelicName,
    isNonCombat: false,
    isAbyssQuest,
    status: 'available',
    rewardXp: isAbyssQuest ? rewardXp + 350 : rewardXp,
    rewardGold: isAbyssQuest ? rewardGold + 600 : rewardGold,
    rewardItemId,
    rewardSpellId,
    wx,
    wz,
  };
}

export function canEnterQuestDungeon(
  activeQuests: DaggerfallQuest[],
  questId: string,
): DaggerfallQuest | null {
  const q = activeQuests.find((item) => item.id === questId);
  if (!q) return null;
  if (q.isNonCombat) return null;
  if (q.status !== 'active' && q.status !== 'readyToTurnIn') return null;
  return q;
}

export function pickRandomRewardTome(seed: number): string {
  return SPELL_TOME_POOL[Math.abs(seed) % SPELL_TOME_POOL.length];
}

export function pickRandomBonusLoot(seed: number): string {
  return FLOOR_LOOT_POOL[Math.abs(seed) % FLOOR_LOOT_POOL.length];
}

/**
 * Generates a high-tier Royal Charter quest offered by a City Castle's Sovereign Ruler.
 */
export function generateRoyalQuestForRuler(
  worldSeed: number,
  settlement: WorldSettlement,
  rulerName: string,
  playerXl: number,
  questsCompleted = 0,
  worldRank?: number,
): DaggerfallQuest {
  const qSeed = hashInts(worldSeed, settlement.seed, 991, 4423);
  const rng = makeRng(qSeed);
  const royalRelics = [
    'The Calendar Seal of Minraud',
    'The Lead Scepter of the Slotless Court',
    'The Blue-Silence Signet',
    'The Obsidian Ledger-Crown',
    'The Shattered Astrolabe of Vespera',
    'The Sovereign Bell of Ash',
  ];
  const relicName = royalRelics[Math.floor(rng() * royalRelics.length)];
  const dungeonName = `${DUNGEON_PREFIXES[Math.floor(rng() * DUNGEON_PREFIXES.length)]} ${DUNGEON_NOUNS[Math.floor(rng() * DUNGEON_NOUNS.length)]}`;
  const royalBiomes: DungeonBiome[] = [
    'castle',
    'crypt',
    'volcano',
    'ice',
    'red_night',
    'caves',
    'swamp',
    'forest',
    'salt_flats',
    'fungal_grotto',
    'obsidian_citadel',
    'sunken_ruins',
    'amber_dunes',
    'basalt_columns',
    'petrified_grove',
    'crimson_sanctuary',
    'crystal_caverns',
  ];
  const targetDungeonBiome = royalBiomes[Math.floor(rng() * royalBiomes.length)];
  const targetDungeonSkybox = pickSkyboxForBiome(targetDungeonBiome, rng);

  const effectiveRank = typeof worldRank === 'number' ? Math.max(0, worldRank) : 0;
  const baseDepth = computeQuestDepthFromRank(effectiveRank, playerXl);
  const difficultyTier = Math.max(
    2,
    Math.min(12, Math.floor(playerXl * 0.45) + 1 + Math.floor(effectiveRank / 14)),
  );
  const targetDepth = Math.min(10, effectiveRank < 12 ? 1 : Math.max(2, baseDepth + 1));
  const rewardGold = 280 + difficultyTier * 125 + targetDepth * 45 + Math.floor(rng() * 95);
  const rewardXp = 165 + difficultyTier * 60 + targetDepth * 40;
  const earlySafeRewards = QUEST_REWARD_GEAR.filter((id) => {
    const def = ITEMS[id];
    const r = def?.rarity ?? 'common';
    return r === 'common' || r === 'uncommon';
  });
  const rewardPool =
    targetDepth <= 2 && earlySafeRewards.length > 0 ? earlySafeRewards : QUEST_REWARD_GEAR;
  const rewardItemId = rewardPool[Math.floor(rng() * rewardPool.length)];
  const rewardSpellId = QUEST_REWARD_SPELLS[Math.floor(rng() * QUEST_REWARD_SPELLS.length)];
  const isAbyssQuest = targetDepth >= 10;
  const finalRelicName = isAbyssQuest ? 'Heart of the Shifting Abyss' : relicName;

  return {
    id: `royal_${settlement.id}_${qSeed.toString(36)}`,
    title: isAbyssQuest
      ? 'Royal Decree: Breach The Shifting Abyss'
      : `Royal Decree: Reclaim ${relicName}`,
    kind: 'reclaimCrown',
    summary: isAbyssQuest
      ? `By writ of ${rulerName}: descend to Floor 10 of ${dungeonName}, step through the Abyssal Rift Gate into The Shifting Abyss, slay the Void Sovereign, and return with the Heart of the Shifting Abyss.`
      : `By writ of ${rulerName}: the calendar clerks lost ${relicName} inside ${dungeonName} (Floor ${targetDepth}). Recover it and return to the Throne Room of ${settlement.name}.`,
    giverName: rulerName,
    giverRole: 'guildmaster',
    giverSettlementId: settlement.id,
    giverSettlementName: settlement.name,
    giverWx: settlement.wx,
    giverWz: settlement.wz,
    targetDungeonName: dungeonName,
    targetDungeonSeed: (qSeed % 899999) + 100000,
    targetDungeonBiome,
    targetDungeonSkybox,
    targetDepth,
    difficultyTier,
    relicName: finalRelicName,
    isNonCombat: false,
    isAbyssQuest,
    status: 'available',
    rewardXp,
    rewardGold,
    rewardItemId,
    rewardSpellId,
    wx: settlement.wx + 18,
    wz: settlement.wz - 18,
  };
}

/**
 * Deterministically picks the Sovereign Ruler's Castle Capital on the World Map
 * once the player clears The Abyss and obtains the Heart of the Shifting Abyss.
 */
export function findSovereignRulerCapital(
  worldSeed: number,
  currentSettlement: WorldSettlement,
): WorldSettlement {
  const searchRadius = WORLD_SECTOR_SIZE * 2.5;
  const all = getSettlementsInBounds(
    worldSeed,
    currentSettlement.wx - searchRadius,
    currentSettlement.wx + searchRadius,
    currentSettlement.wz - searchRadius,
    currentSettlement.wz + searchRadius,
  );
  const capitals = all.filter((s) => s.size === 'capital' || s.size === 'city');
  const pool = capitals.length > 0 ? capitals : all;
  // Prefer a Capital Castle that is NOT the player's exact current town (gives an epic world journey!),
  // falling back to the nearest capital if only one exists.
  const sorted = [...pool].sort((a, b) => {
    const da = Math.hypot(a.wx - currentSettlement.wx, a.wz - currentSettlement.wz);
    const db = Math.hypot(b.wx - currentSettlement.wx, b.wz - currentSettlement.wz);
    const aCap = a.size === 'capital' ? 0 : 1;
    const bCap = b.size === 'capital' ? 0 : 1;
    if (aCap !== bCap) return aCap - bCap;
    return da - db;
  });
  const remoteCapital = sorted.find((s) => s.id !== currentSettlement.id && s.size === 'capital');
  return remoteCapital ?? sorted[0] ?? currentSettlement;
}

/**
 * Generates the Endgame 15-Floor Sovereign Vault Quest (Orb-Run Ascent Win Condition!).
 * Descend Floors 1 -> 15, seize The Sarxolith Prime, survive the lethal Ascent back up
 * through Floors 15 -> 1 as rapid pursuers & faster foes hunt you, escape Floor 1, and
 * return to the Sovereign Ruler to clear the game!
 */
export function generateFinalAscentQuest(
  worldSeed: number,
  settlement: WorldSettlement,
  rulerName: string,
): DaggerfallQuest {
  const qSeed = hashInts(worldSeed, settlement.seed, 1515, 9001);
  return {
    id: `final_ascent_${settlement.id}_${qSeed.toString(36)}`,
    title: 'SOVEREIGN MANDATE: THE SARXOLITH PRIME',
    kind: 'reclaimCrown',
    summary: `By supreme decree of ${rulerName}: descend all 15 floors of THE FIFTEEN-FOLD SOVEREIGN VAULT, seize THE SARXOLITH PRIME on Floor 15, survive the lethal Ascent back up through Floors 15 → 1 as pursuers converge, and return it to ${settlement.name} to claim final victory!`,
    giverName: rulerName,
    giverRole: 'guildmaster',
    giverSettlementId: settlement.id,
    giverSettlementName: settlement.name,
    giverWx: settlement.wx,
    giverWz: settlement.wz,
    targetDungeonName: 'THE FIFTEEN-FOLD SOVEREIGN VAULT',
    targetDungeonSeed: (qSeed % 899999) + 100000,
    targetDungeonBiome: 'obsidian_citadel',
    targetDungeonSkybox: 'voidWhirlpoolSky',
    targetDepth: 15,
    difficultyTier: 12,
    relicName: 'The Sarxolith Prime',
    isNonCombat: false,
    isFinalAscentQuest: true,
    status: 'available',
    rewardXp: 3500,
    rewardGold: 5000,
    rewardItemId: 'crownOfMinraud',
    rewardSpellId: 'fireStorm',
    wx: settlement.wx + 24,
    wz: settlement.wz + 14,
  };
}


