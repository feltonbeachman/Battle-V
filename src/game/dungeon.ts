import {
  ABSURD_RELIC_POOL,
  ABYSS_ENEMY_ARCHETYPES,
  ABYSS_SKYBOX_THEMES,
  ANOMALY_GIANT_ARCHETYPES,
  CULT_SANCTUM_PRESETS,
  DRAGON_HYDRA_ARCHETYPES,
  ENEMY_SPECS,
  FLOOR_LOOT_POOL,
  FLYING_ENEMY_ARCHETYPES,
  GOD_LIST,
  ITEMS,
  RARE_DRAGON_DEMONIC_POOL,
  SPELL_TOME_POOL,
  computeRankProfile,
  getItemBasePrice,
  getItemDef,
  isUltraLootItem,
  pickBalancedDungeonLoot,
  pickDepthTieredSpellbook,
} from './content';
import type {
  BrazierNode,
  CardinalDir,
  DownstairsNode,
  DungeonAltar,
  DungeonArchitectureStyle,
  DungeonBazaarVault,
  DungeonBiome,
  DungeonCultSanctum,
  DungeonDecorKind,
  DungeonDecorProp,
  DungeonDoor,
  DungeonLayout,
  DungeonRoom,
  DungeonTile,
  DungeonTree,
  DungeonVaultChest,
  EnemyArchetype,
  EnemySpawn,
  FloorStyle,
  LootSpawn,
  MysteryAnomalyKind,
  MysteryAnomalyProp,
  PillarCollider,
  PropNode,
  RoomKind,
  RoomTopography,
  ShopStockItem,
  SkyboxTheme,
  TreeKind,
} from './types';

export const DUNGEON_GRID_SIZE = 54;
export const DUNGEON_TILE_SIZE = 3.8;
const ELEV_STEP = 1.85; // Dramatic Daggerfall verticality (-1.85m up to +7.4m = 9.25m vertical span!)
const CORRIDOR_CEILING_OFFSET = 8.4;
const MAX_STEP_UP = 0.72;

export const ALL_BIOMES: DungeonBiome[] = [
  'caves',
  'forest',
  'castle',
  'crypt',
  'volcano',
  'ice',
  'swamp',
  'red_night',
  'marble',
  'meat',
  'mire',
  'bone',
  'rust',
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

export const BIOME_LABELS: Record<DungeonBiome, string> = {
  caves: 'LIMESTONE CAVERNS',
  forest: 'WEEPING PINE EXPANSE',
  castle: 'LABYRINTHINE CITADEL',
  crypt: 'SEPULCHRAL CATACOMBS',
  volcano: 'OBSIDIAN CALDERA',
  ice: 'GLACIAL FISSURES',
  swamp: 'SALT-BOG CAUSEWAY',
  red_night: 'RUINS OF TAMAGHIS',
  marble: 'VEINED MARBLE HALLS',
  meat: 'MARBLED FLESH ABATTOIR',
  mire: 'SUNKEN PEAT BOG',
  bone: 'ANCIENT CASTLE KEEP',
  rust: 'IRON CATACOMB',
  salt_flats: 'ALKALI SALT FLATS',
  fungal_grotto: 'AMBER SPORE GROTTO',
  obsidian_citadel: 'OBSIDIAN CLOCKWORK CITADEL',
  sunken_ruins: 'SUNKEN CORAL RUINS',
  amber_dunes: 'AMBER SANDSTONE DUNES',
  basalt_columns: 'BASALT SEA-CLIFFS',
  petrified_grove: 'PETRIFIED ASHWOOD',
  crimson_sanctuary: 'VERMILION CLOISTER',
  crystal_caverns: 'PRISM GEODE CAVERNS',
  abyss: 'THE SHIFTING ABYSS',
};

export const SKYBOX_LABELS: Record<SkyboxTheme, string> = {
  bloodCloudHorizon: 'BLOOD CLOUD HORIZON',
  weepingUnblinkingEye: 'WEEPING WATCHER SKY',
  invertedCathedralSpires: 'INVERTED SPIRES',
  colossalRibcageHorizon: 'RIBCAGE HORIZON',
  danglingIronChains: 'CHAINS OF THE FIRMAMENT',
  bleedingSkyWound: 'TORN FIRMAMENT',
  hollowTwinMoons: 'HOLLOW TWIN MOONS',
  skeletalReachMire: 'SILT-HAND HORIZON',
  floatingFacelessMonoliths: 'DRIFTING MONOLITHS',
  silentHoodedWatchers: 'THE WATCHING CHOIR',
  crackedSkullMoon: 'OSSUARY MOON',
  gallowsTreeHorizon: 'GALLOWS RIDGE',
  petrifiedMothFirmament: 'MOTH-WING OVERCAST',
  meatVeinedCumulus: 'FLESH-VEINED OVERCAST',
  brokenAstrolabeHaze: 'RUINED ASTROLABE',
  bleedingCoronaEclipse: 'BLEEDING ECLIPSE',
  voidWhirlpoolSky: 'VOID MAELSTROM',
  slitPupilEclipse: 'SERPENT ECLIPSE',
  weepingMarbleBusts: 'WEEPING STONE FACES',
  invertedSeaCliffs: 'HANGING SEA-CLIFFS',
  driftingVoidOctahedrons: 'BLACK POLYHEDRA',
  peelingParchmentVoid: 'PEELING SKY',
  hollowBoneCrown: 'CROWN OF ASH',
  threeEclipsingRings: 'TRIPLE ECLIPSE',
  crookedIronSpires: 'LIGHTNING-SCARRED GLOOM',
  coiledCloudSerpent: 'COILED SKY-WORM',
  drownedBellTowers: 'DROWNED BELFRIES',
  abyssalMaelstrom: 'ABYSSAL MAELSTROM',
  sunkenNerveVoid: 'SUNKEN NERVE VOID',
  fracturedEternity: 'FRACTURED ETERNITY',
  redNightFurnace: 'RED NIGHT FURNACE',
  greenFlashHorizon: 'EMERALD GREEN FLASH',
  paperThinSky: 'PAPER-THIN BACKDROP',
  phosphorescentBlueTwilight: 'PHOSPHORESCENT TWILIGHT',
  paintedMirageSky: 'PAINTED MIRAGE DOME',
  saffronSmokeSky: 'SAFFRON SMOKE FIRMAMENT',
  violetCraterAurora: 'CRATER AURORA NIGHT',
  copperDustFirmament: 'COPPER DUST OVERCAST',
  alabasterHazeHorizon: 'ALABASTER HAZE HORIZON',
  stratosphericVaporStreaks: 'STRATOSPHERIC VAPOR STREAKS',
  kojimaParticleGlare: 'IONIZED HAZE GLARE',
  paleCyanVelocityMist: 'VELOCITY MIST SKY',
  overexposedSilverDrift: 'OVEREXPOSED SILVER DRIFT',
  twilightVioletHazeStream: 'TWILIGHT HAZE STREAM',
};

const BIOME_ENTRY_NAMES: Record<DungeonBiome, string> = {
  caves: 'CAVERN MOUTH',
  forest: 'OPEN WEEPING GROVE',
  castle: 'FORTRESS GATEHOUSE',
  crypt: 'CRYPT VESTIBULE',
  volcano: 'CALDERA RIM APPROACH',
  ice: 'FROZEN CREVASSE',
  swamp: 'BOG BOARDWALK LANDING',
  red_night: 'TAMAGHIS OUTER GATE',
  marble: 'CRIMSON MARBLE ATRIUM',
  meat: 'MARBLED MEAT VESTIBULE',
  mire: 'MUDDY BOG APPROACH',
  bone: 'CASTLE GATEHOUSE',
  rust: 'SUNKEN IRON DESCENT',
  salt_flats: 'ALKALI MIRAGE APPROACH',
  fungal_grotto: 'SPORE-VEINED ARCHWAY',
  obsidian_citadel: 'BRONZE-GEAR GATEHOUSE',
  sunken_ruins: 'FLOODED CORAL SLUICE',
  amber_dunes: 'SUN-SCORCHED WADI GATE',
  basalt_columns: 'COLUMNAR CLIFF CAUSEWAY',
  petrified_grove: 'FOSSILIZED TIMBER CLEARING',
  crimson_sanctuary: 'VERMILION OUTER TORII',
  crystal_caverns: 'QUARTZ FISSURE THRESHOLD',
  abyss: 'THRESHOLD OF THE SHIFTING ABYSS',
};

const BIOME_PREFIXES: Record<DungeonBiome, string[]> = {
  caves: ['KARST', 'DRIPSTONE', 'HOLLOW', 'ECHO', 'FISSURE', 'LIMESTONE'],
  forest: ['PINE', 'CEDAR', 'MOSS', 'HOLLOW', 'BRIAR', 'WEEPING'],
  castle: ['KEEP', 'BARBICAN', 'BASTION', 'WATCH', 'PARAPET', 'CITADEL'],
  crypt: ['OSSUARY', 'CRYPT', 'SEPULCHRE', 'TOMB', 'CHALICE', 'ASH'],
  volcano: ['OBSIDIAN', 'MAGMA', 'SULFUR', 'CALDERA', 'CINDER', 'FURNACE'],
  ice: ['GLACIAL', 'RIME', 'FROST', 'CRYO', 'PERMAFROST', 'ICE'],
  swamp: ['CYPRESS', 'BRACKISH', 'MIASMA', 'BOARDWALK', 'REED', 'BOG'],
  red_night: ['TAMAGHIS', 'WAGHDAS', 'NAUFANA', 'RED-NIGHT', 'CARBOLIC', 'ADOBE'],
  marble: ['VEINED', 'CRIMSON', 'MARBLE', 'PORPHYRY', 'CARRARA', 'GILDED'],
  meat: ['MARBLED', 'SINEW', 'TALLOW', 'BUTCHER', 'FLESH', 'BRISKET'],
  mire: ['PEAT', 'MUD', 'REED', 'FEN', 'SILT', 'STAGNANT'],
  bone: ['CASTLE', 'KEEP', 'BASTION', 'WATCH', 'STONE', 'GRANITE'],
  rust: ['IRON', 'CRYPT', 'SOOT', 'FORGE', 'CELLAR', 'RUST'],
  salt_flats: ['ALKALI', 'BRINE', 'HALITE', 'MIRAGE', 'CHALK', 'SALT-GLASS'],
  fungal_grotto: ['MYCELIAL', 'SPORE', 'AMBER-CAP', 'GILL', 'VELVET-ROT', 'LOAM'],
  obsidian_citadel: ['OBSIDIAN', 'GEAR-WHEEL', 'CALENDAR', 'BRONZE-GATE', 'MINRAUD', 'ECLIPSE'],
  sunken_ruins: ['CORAL', 'TIDAL', 'SUBMERGED', 'BARNACLE', 'LAGOON', 'DROWNED'],
  amber_dunes: ['OCHRE', 'SANDSTONE', 'WADI', 'ZIGGURAT', 'SUN-BAKED', 'DUNE'],
  basalt_columns: ['BASALT', 'HEX-CLIFF', 'FJORD', 'SEA-STACK', 'CAUSEWAY', 'TIDAL'],
  petrified_grove: ['PETRIFIED', 'ASHWOOD', 'FOSSIL', 'IVORY-BARK', 'SILICIFIED', 'DEADWOOD'],
  crimson_sanctuary: ['VERMILION', 'CINNABAR', 'LACQUER', 'CLOISTER', 'LANTERN', 'SHRINE'],
  crystal_caverns: ['AMETHYST', 'QUARTZ', 'PRISM', 'GEODE', 'FACETED', 'CRYSTAL'],
  abyss: ['SHIFTING', 'NEUNOX', 'WRETCHED', 'UNMAKING', 'NERVE-TORN', 'FRACTURED'],
};

const ROOM_NOUNS: Record<RoomKind, string[]> = {
  entry: ['CLEARING', 'APPROACH'],
  cathedral: ['GREAT HALL', 'KEEP NAVE', 'CAVERN', 'CITADEL'],
  courtyard: ['COURTYARD', 'OVERLOOK', 'TERRACE', 'BAILEY'],
  pit: ['CHASM BRIDGE', 'SUNKEN CAUSEWAY', 'GORGE CROSSING', 'ABYSSAL SPAN'],
  jumpVault: ['CHASM VAULT', 'PILLAR BRIDGE', 'HIGH LEDGE', 'SANCTUM SPAN'],
  ossuary: ['CATACOMB', 'CRYPT', 'CELLAR', 'VAULT'],
  chamber: ['CHAMBER', 'GROTTO', 'DEN', 'HALL', 'WARD'],
  stairs: ['DESCENT', 'STAIRWELL', 'DEEP SHAFT', 'LOWER GATE'],
  treasureVault: ['TREASURE VAULT', 'SEALED RELIQUARY', 'DRAGON HOARD'],
  bazaarVault: ['SUBTERRANEAN BAZAAR', 'HIDDEN MARKET VAULT', 'CONTRABAND EXCHANGE'],
  temple: ['CONSECRATED SANCTUARY', 'TEMPLE OF OFFERINGS', 'SACRED SHRINE'],
};

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let seedCounter = 0;

export function createRandomSeed(): number {
  seedCounter = (seedCounter + 1) | 0;
  const now = Date.now() ^ (seedCounter * 2654435761);
  const rand = Math.floor(Math.random() * 899999) + 100000;
  return (((now >>> 0) ^ (rand >>> 0)) % 899999) + 100000;
}

export function gridToWorldCenter(g: number, gridSize: number, tileSize: number): number {
  return (g - gridSize * 0.5 + 0.5) * tileSize;
}

export function worldToGrid(coord: number, gridSize: number, tileSize: number): number {
  return Math.floor(coord / tileSize + gridSize * 0.5);
}

export function getTile(
  dungeon: Pick<DungeonLayout, 'gridSize' | 'tiles'>,
  gx: number,
  gz: number,
): DungeonTile | null {
  if (gx < 0 || gz < 0 || gx >= dungeon.gridSize || gz >= dungeon.gridSize) return null;
  return dungeon.tiles[gz * dungeon.gridSize + gx];
}

function tileFloorYAt(tile: DungeonTile, localU: number, localV: number): number {
  const u = Math.max(0, Math.min(1, localU));
  const v = Math.max(0, Math.min(1, localV));
  if (tile.cornerHeights) {
    const { nw, ne, sw, se } = tile.cornerHeights;
    // Matches dungeonMesh pushQuad triangulation: (nw, sw, se) for u <= v, (nw, se, ne) for u > v
    if (u <= v) {
      return nw + (sw - nw) * v + (se - sw) * u;
    }
    return nw + (ne - nw) * u + (se - ne) * v;
  }
  if (!tile.rampDir) return tile.elevation;
  let t = 0.5;
  switch (tile.rampDir) {
    case 'N':
      t = 1 - v;
      break;
    case 'S':
      t = v;
      break;
    case 'E':
      t = u;
      break;
    case 'W':
      t = 1 - u;
      break;
  }
  return tile.rampLowY + (tile.rampHighY - tile.rampLowY) * t;
}

export function sampleFloorHeight(
  dungeon: Pick<DungeonLayout, 'gridSize' | 'tileSize' | 'tiles'>,
  x: number,
  z: number,
): number {
  const fGx = x / dungeon.tileSize + dungeon.gridSize * 0.5;
  const fGz = z / dungeon.tileSize + dungeon.gridSize * 0.5;
  const gx = Math.floor(fGx);
  const gz = Math.floor(fGz);
  const tile = getTile(dungeon, gx, gz);
  if (!tile || tile.solid) return 0;
  return tileFloorYAt(tile, fGx - gx, fGz - gz);
}

export function sampleCeilingHeight(
  dungeon: Pick<DungeonLayout, 'gridSize' | 'tileSize' | 'tiles'>,
  x: number,
  z: number,
): number {
  const gx = worldToGrid(x, dungeon.gridSize, dungeon.tileSize);
  const gz = worldToGrid(z, dungeon.gridSize, dungeon.tileSize);
  const tile = getTile(dungeon, gx, gz);
  if (!tile || tile.solid) return CORRIDOR_CEILING_OFFSET;
  if (tile.openSky) return tile.elevation + 32;
  return tile.ceilingY;
}

function biomeToFloorStyle(biome: DungeonBiome, rng: () => number, isCorridor: boolean): FloorStyle {
  if (isCorridor) {
    if (biome === 'forest') return 'forest';
    if (biome === 'swamp') return 'boardwalk';
    if (biome === 'caves') return 'caves';
    if (biome === 'volcano') return 'volcano';
    if (biome === 'ice') return 'ice';
    if (biome === 'red_night') return 'red_night';
    if (biome === 'castle') return 'flagstone';
    if (biome === 'crypt') return rng() < 0.6 ? 'bone' : 'flagstone';
    if (biome === 'meat' && rng() < 0.72) return 'meat';
    if (biome === 'marble' && rng() < 0.65) return 'marble';
    if (biome === 'mire' && rng() < 0.7) return 'mire';
    if (biome === 'rust' && rng() < 0.65) return 'rust';
    if (biome === 'bone' && rng() < 0.55) return 'bone';
    if (biome === 'salt_flats') return 'salt_flats';
    if (biome === 'fungal_grotto') return 'fungal_grotto';
    if (biome === 'obsidian_citadel') return 'obsidian_citadel';
    if (biome === 'sunken_ruins') return rng() < 0.35 ? 'boardwalk' : 'sunken_ruins';
    if (biome === 'amber_dunes') return 'amber_dunes';
    if (biome === 'basalt_columns') return 'basalt_columns';
    if (biome === 'petrified_grove') return 'petrified_grove';
    if (biome === 'crimson_sanctuary') return 'crimson_sanctuary';
    if (biome === 'crystal_caverns') return 'crystal_caverns';
    if (biome === 'abyss') return 'abyss';
    return 'flagstone';
  }
  return biome;
}

export const ALL_SKYBOXES: SkyboxTheme[] = [
  'bloodCloudHorizon',
  'weepingUnblinkingEye',
  'invertedCathedralSpires',
  'colossalRibcageHorizon',
  'danglingIronChains',
  'bleedingSkyWound',
  'hollowTwinMoons',
  'skeletalReachMire',
  'floatingFacelessMonoliths',
  'silentHoodedWatchers',
  'crackedSkullMoon',
  'gallowsTreeHorizon',
  'petrifiedMothFirmament',
  'meatVeinedCumulus',
  'brokenAstrolabeHaze',
  'bleedingCoronaEclipse',
  'voidWhirlpoolSky',
  'slitPupilEclipse',
  'weepingMarbleBusts',
  'invertedSeaCliffs',
  'driftingVoidOctahedrons',
  'peelingParchmentVoid',
  'hollowBoneCrown',
  'threeEclipsingRings',
  'crookedIronSpires',
  'coiledCloudSerpent',
  'drownedBellTowers',
  'redNightFurnace',
  'greenFlashHorizon',
  'paperThinSky',
  'phosphorescentBlueTwilight',
  'paintedMirageSky',
  'saffronSmokeSky',
  'violetCraterAurora',
  'copperDustFirmament',
  'alabasterHazeHorizon',
  'stratosphericVaporStreaks',
  'kojimaParticleGlare',
  'paleCyanVelocityMist',
  'overexposedSilverDrift',
  'twilightVioletHazeStream',
  'abyssalMaelstrom',
  'sunkenNerveVoid',
  'fracturedEternity',
];

export const BIOME_SKYBOX_POOLS: Record<DungeonBiome, SkyboxTheme[]> = {
  forest: ['alabasterHazeHorizon', 'kojimaParticleGlare', 'paleCyanVelocityMist', 'gallowsTreeHorizon', 'paintedMirageSky'],
  caves: ['overexposedSilverDrift', 'danglingIronChains', 'voidWhirlpoolSky', 'twilightVioletHazeStream', 'phosphorescentBlueTwilight'],
  castle: ['stratosphericVaporStreaks', 'alabasterHazeHorizon', 'overexposedSilverDrift', 'invertedCathedralSpires', 'paperThinSky'],
  crypt: ['twilightVioletHazeStream', 'overexposedSilverDrift', 'crackedSkullMoon', 'weepingMarbleBusts', 'saffronSmokeSky'],
  volcano: ['redNightFurnace', 'alabasterHazeHorizon', 'bleedingCoronaEclipse', 'bloodCloudHorizon', 'bleedingSkyWound'],
  ice: ['paleCyanVelocityMist', 'stratosphericVaporStreaks', 'overexposedSilverDrift', 'slitPupilEclipse', 'phosphorescentBlueTwilight'],
  swamp: ['kojimaParticleGlare', 'paleCyanVelocityMist', 'skeletalReachMire', 'greenFlashHorizon'],
  red_night: ['twilightVioletHazeStream', 'redNightFurnace', 'violetCraterAurora', 'copperDustFirmament', 'bloodCloudHorizon'],
  marble: ['alabasterHazeHorizon', 'overexposedSilverDrift', 'stratosphericVaporStreaks', 'floatingFacelessMonoliths', 'paperThinSky'],
  meat: ['meatVeinedCumulus', 'twilightVioletHazeStream', 'bleedingSkyWound', 'redNightFurnace'],
  mire: ['kojimaParticleGlare', 'paleCyanVelocityMist', 'skeletalReachMire', 'drownedBellTowers'],
  bone: ['overexposedSilverDrift', 'alabasterHazeHorizon', 'colossalRibcageHorizon', 'paperThinSky'],
  rust: ['overexposedSilverDrift', 'stratosphericVaporStreaks', 'danglingIronChains', 'copperDustFirmament'],
  salt_flats: ['alabasterHazeHorizon', 'paleCyanVelocityMist', 'overexposedSilverDrift', 'stratosphericVaporStreaks', 'paintedMirageSky'],
  fungal_grotto: ['kojimaParticleGlare', 'twilightVioletHazeStream', 'petrifiedMothFirmament', 'phosphorescentBlueTwilight'],
  obsidian_citadel: ['twilightVioletHazeStream', 'stratosphericVaporStreaks', 'driftingVoidOctahedrons', 'violetCraterAurora'],
  sunken_ruins: ['paleCyanVelocityMist', 'kojimaParticleGlare', 'drownedBellTowers', 'greenFlashHorizon', 'phosphorescentBlueTwilight'],
  amber_dunes: ['alabasterHazeHorizon', 'overexposedSilverDrift', 'paintedMirageSky', 'copperDustFirmament', 'brokenAstrolabeHaze'],
  basalt_columns: ['stratosphericVaporStreaks', 'paleCyanVelocityMist', 'invertedSeaCliffs', 'floatingFacelessMonoliths'],
  petrified_grove: ['overexposedSilverDrift', 'alabasterHazeHorizon', 'gallowsTreeHorizon', 'paperThinSky'],
  crimson_sanctuary: ['twilightVioletHazeStream', 'alabasterHazeHorizon', 'redNightFurnace', 'saffronSmokeSky'],
  crystal_caverns: ['paleCyanVelocityMist', 'twilightVioletHazeStream', 'driftingVoidOctahedrons', 'violetCraterAurora'],
  abyss: ['abyssalMaelstrom', 'sunkenNerveVoid', 'fracturedEternity'],
};

export const BIOME_ARCHITECTURE_POOLS: Record<DungeonBiome, DungeonArchitectureStyle[]> = {
  forest: ['openExpanse', 'steppedTerraces', 'canyonGorge'],
  petrified_grove: ['openExpanse', 'steppedTerraces', 'canyonGorge'],
  amber_dunes: ['openExpanse', 'steppedTerraces', 'canyonGorge'],
  salt_flats: ['openExpanse', 'steppedTerraces', 'canyonGorge'],
  swamp: ['sunkenCistern', 'openExpanse', 'canyonGorge'],
  mire: ['sunkenCistern', 'openExpanse', 'labyrinthWarrens'],
  sunken_ruins: ['sunkenCistern', 'amphitheaterSpire', 'cathedralNave'],
  basalt_columns: ['steppedTerraces', 'canyonGorge', 'amphitheaterSpire'],
  caves: ['canyonGorge', 'labyrinthWarrens', 'amphitheaterSpire'],
  crystal_caverns: ['amphitheaterSpire', 'canyonGorge', 'labyrinthWarrens'],
  fungal_grotto: ['labyrinthWarrens', 'sunkenCistern', 'amphitheaterSpire'],
  volcano: ['canyonGorge', 'amphitheaterSpire', 'steppedTerraces'],
  ice: ['canyonGorge', 'steppedTerraces', 'sunkenCistern'],
  castle: ['tieredCitadel', 'cathedralNave', 'amphitheaterSpire'],
  marble: ['cathedralNave', 'tieredCitadel', 'amphitheaterSpire'],
  crimson_sanctuary: ['tieredCitadel', 'cathedralNave', 'steppedTerraces'],
  obsidian_citadel: ['tieredCitadel', 'amphitheaterSpire', 'cathedralNave'],
  red_night: ['tieredCitadel', 'labyrinthWarrens', 'canyonGorge'],
  bone: ['cathedralNave', 'tieredCitadel', 'labyrinthWarrens'],
  crypt: ['labyrinthWarrens', 'cathedralNave', 'sunkenCistern'],
  rust: ['labyrinthWarrens', 'sunkenCistern', 'tieredCitadel'],
  meat: ['labyrinthWarrens', 'sunkenCistern', 'amphitheaterSpire'],
  abyss: ['abyssalArchipelago'],
};

export function pickSkyboxForBiome(biome: DungeonBiome, rng: () => number): SkyboxTheme {
  const pool = BIOME_SKYBOX_POOLS[biome];
  if (pool && pool.length > 0) {
    return pool[Math.floor(rng() * pool.length)];
  }
  return ALL_SKYBOXES[Math.floor(rng() * ALL_SKYBOXES.length)];
}

function preferredSkyboxForBiome(biome: DungeonBiome, fallback: SkyboxTheme): SkyboxTheme {
  const pool = BIOME_SKYBOX_POOLS[biome];
  if (pool && pool.length > 0) {
    return pool.includes(fallback) ? fallback : pool[0];
  }
  return fallback;
}

/**
 * 5-Floor Dungeon Theme & Skybox Consistency Band:
 * Within a single dungeon, floors D:1–D:5 share the same biome & skybox,
 * D:6–D:10 transition to a distinct biome & skybox, D:11–D:15 transition again, etc.
 * (The Shifting Abyss is exempt and always retains its own Abyssal theme.)
 */
export const DUNGEON_THEME_BAND_SIZE = 5;

export function resolveDungeonStratumTheme(
  dungeonSeed: number,
  depth: number,
  baseBiome?: DungeonBiome,
  baseSkybox?: SkyboxTheme,
): { band: number; biome: DungeonBiome; skybox: SkyboxTheme } {
  const band = Math.floor(Math.max(0, depth - 1) / DUNGEON_THEME_BAND_SIZE);
  const seedRng0 = mulberry32(Math.abs(dungeonSeed * 19 + 101));
  const band0Biome: DungeonBiome =
    baseBiome && baseBiome !== 'abyss'
      ? baseBiome
      : ALL_BIOMES[Math.floor(seedRng0() * ALL_BIOMES.length)];
  const band0Skybox: SkyboxTheme =
    baseSkybox && !ABYSS_SKYBOX_THEMES.includes(baseSkybox)
      ? baseSkybox
      : pickSkyboxForBiome(band0Biome, seedRng0);

  if (band === 0) {
    return { band: 0, biome: band0Biome, skybox: band0Skybox };
  }

  const usedBiomes = new Set<DungeonBiome>([band0Biome]);
  const usedSkyboxes = new Set<SkyboxTheme>([band0Skybox]);
  let curBiome = band0Biome;
  let curSkybox = band0Skybox;

  for (let b = 1; b <= band; b++) {
    const bandRng = mulberry32(Math.abs(dungeonSeed * 31 + b * 7919 + 4099));
    const biomeCandidates = ALL_BIOMES.filter((bio) => !usedBiomes.has(bio));
    const bioPool = biomeCandidates.length > 0 ? biomeCandidates : ALL_BIOMES.filter((bio) => bio !== curBiome);
    curBiome = bioPool[Math.floor(bandRng() * bioPool.length)];
    usedBiomes.add(curBiome);

    const curatedSkies = (BIOME_SKYBOX_POOLS[curBiome] ?? ALL_SKYBOXES).filter((sk) => !usedSkyboxes.has(sk));
    const skyPool =
      curatedSkies.length > 0
        ? curatedSkies
        : ALL_SKYBOXES.filter((sk) => !usedSkyboxes.has(sk) && sk !== curSkybox);
    curSkybox = skyPool[Math.floor(bandRng() * skyPool.length)] ?? preferredSkyboxForBiome(curBiome, curSkybox);
    usedSkyboxes.add(curSkybox);
  }

  return { band, biome: curBiome, skybox: curSkybox };
}

export function pickTreeKindForBiome(biome: DungeonBiome, rng: () => number): TreeKind {
  if (biome === 'ice') return 'snowPine';
  if (
    biome === 'volcano' ||
    biome === 'crypt' ||
    biome === 'red_night' ||
    biome === 'bone' ||
    biome === 'rust' ||
    biome === 'meat' ||
    biome === 'salt_flats' ||
    biome === 'obsidian_citadel' ||
    biome === 'amber_dunes' ||
    biome === 'basalt_columns' ||
    biome === 'petrified_grove' ||
    biome === 'crystal_caverns' ||
    biome === 'abyss'
  ) {
    return 'dead';
  }
  if (biome === 'swamp' || biome === 'mire' || biome === 'fungal_grotto' || biome === 'sunken_ruins') {
    return rng() < 0.55 ? 'willow' : 'dead';
  }
  if (biome === 'forest' || biome === 'crimson_sanctuary') {
    const r = rng();
    return r < 0.54 ? 'pine' : r < 0.82 ? 'willow' : 'dead';
  }
  return rng() < 0.55 ? 'dead' : 'pine';
}

export function generateDungeon(
  seed = 1996,
  depth = 1,
  forceOutdoorSky?: boolean,
  preferredBiome?: DungeonBiome,
  preferredSkybox?: SkyboxTheme,
  options?: {
    forceAnomaly?: boolean;
    forceCult?: boolean;
    forceDragon?: boolean;
    forceHydra?: boolean;
    rank?: number;
    isAbyss?: boolean;
    isFinalAscentFloor?: boolean;
    ascentReturning?: boolean;
  },
): DungeonLayout {
  const isAbyss = Boolean(options?.isAbyss);
  const isFinalAscentFloor = Boolean(options?.isFinalAscentFloor);
  const rankProf = computeRankProfile(options?.rank ?? 0);
  const rng = mulberry32(seed + depth * 7919 + (isAbyss ? 424242 : 0));
  const gridSize = isAbyss ? 60 : DUNGEON_GRID_SIZE;
  const tileSize = DUNGEON_TILE_SIZE;

  const nonAbyssSkies = ALL_SKYBOXES.filter((sk) => !ABYSS_SKYBOX_THEMES.includes(sk));
  const skyIdx = (Math.abs(seed * 7) + (depth - 1) * 11) % nonAbyssSkies.length;
  const defaultSky: SkyboxTheme = isAbyss
    ? ABYSS_SKYBOX_THEMES[Math.abs(seed) % ABYSS_SKYBOX_THEMES.length]
    : seed === 1996 && depth === 1
      ? 'bloodCloudHorizon'
      : nonAbyssSkies[skyIdx];

  const biomeOrder: DungeonBiome[] = [...ALL_BIOMES];
  const leadBiome: DungeonBiome | null = isAbyss
    ? 'abyss'
    : (preferredBiome ??
      (defaultSky === 'bleedingCoronaEclipse'
        ? 'volcano'
        : defaultSky === 'slitPupilEclipse'
          ? 'ice'
          : defaultSky === 'skeletalReachMire'
            ? 'swamp'
            : defaultSky === 'coiledCloudSerpent'
              ? 'red_night'
              : defaultSky === 'meatVeinedCumulus'
                ? 'meat'
                : defaultSky === 'floatingFacelessMonoliths'
                  ? 'marble'
                  : defaultSky === 'gallowsTreeHorizon'
                    ? 'forest'
                    : defaultSky === 'invertedCathedralSpires'
                      ? 'castle'
                      : defaultSky === 'drownedBellTowers'
                        ? 'sunken_ruins'
                        : defaultSky === 'hollowTwinMoons'
                          ? 'amber_dunes'
                          : defaultSky === 'invertedSeaCliffs'
                            ? 'basalt_columns'
                            : defaultSky === 'colossalRibcageHorizon'
                              ? 'bone'
                              : defaultSky === 'danglingIronChains'
                                ? 'rust'
                                : null));

  if (leadBiome) {
    const rest = biomeOrder.filter((b) => b !== leadBiome);
    for (let i = rest.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [rest[i], rest[j]] = [rest[j], rest[i]];
    }
    biomeOrder.splice(0, biomeOrder.length, leadBiome, ...rest);
  } else {
    for (let i = biomeOrder.length - 1; i > 0; i--) {
      const j = Math.floor(rng() * (i + 1));
      [biomeOrder[i], biomeOrder[j]] = [biomeOrder[j], biomeOrder[i]];
    }
  }
  const primaryBiome: DungeonBiome = isAbyss ? 'abyss' : biomeOrder[0];
  const skyboxTheme: SkyboxTheme = isAbyss
    ? (preferredSkybox ?? defaultSky)
    : (preferredSkybox ?? (preferredBiome ? preferredSkyboxForBiome(preferredBiome, defaultSky) : defaultSky));

  // Deep underground vaults stay roofed with soaring high vaults; monumental citadels, marble sanctuaries,
  // wilderness expanses, calderas, ruins, and deserts open straight to the sweeping ethereal sky!
  const SUBTERRANEAN_BIOMES = new Set<DungeonBiome>([
    'caves',
    'crypt',
    'rust',
    'crystal_caverns',
    'fungal_grotto',
    'meat',
    'bone',
  ]);
  const defaultOutdoor = isAbyss || !SUBTERRANEAN_BIOMES.has(primaryBiome);
  const outdoorSky = typeof forceOutdoorSky === 'boolean' ? forceOutdoorSky : defaultOutdoor;

  // Every tile, wing, room, and corridor in a dungeon strictly stays in primaryBiome (cohesive biome purity!)
  // Per-seed uniqueness comes from distinct architectural styles, elevation profiles, prop density, and subtle tonal shifts.
  const ARCHITECTURE_STYLES: DungeonArchitectureStyle[] = [
    'tieredCitadel',
    'canyonGorge',
    'amphitheaterSpire',
    'labyrinthWarrens',
    'cathedralNave',
    'sunkenCistern',
    'steppedTerraces',
    'openExpanse',
  ];
  const BIOME_TONAL_VARIANTS: Record<DungeonBiome, { name: string; tint: number }[]> = {
    forest: [
      { name: 'ASHEN BRIAR', tint: 0xb8c0bc },
      { name: 'DROWNED TIMBER', tint: 0xa4b5ae },
      { name: 'PALE DEADWOOD', tint: 0xc8c5ba },
      { name: 'HOLLOW PINE', tint: 0x9aa89c },
    ],
    caves: [
      { name: 'SALT LIMESTONE', tint: 0xc2c5c8 },
      { name: 'SLATE SEAM', tint: 0x9ba6b4 },
      { name: 'IRON-VEIN HOLLOW', tint: 0xbda89a },
      { name: 'DROWNED KARST', tint: 0x9cb3b5 },
    ],
    castle: [
      { name: 'RAIN-BLACKENED KEEP', tint: 0xa4aab0 },
      { name: 'BLEACHED BASTION', tint: 0xcac5b8 },
      { name: 'IRON-STAINED NAVE', tint: 0xb09f96 },
      { name: 'ASHEN CITADEL', tint: 0x969ea8 },
    ],
    crypt: [
      { name: 'SALT OSSUARY', tint: 0xbab8b0 },
      { name: 'WEEPING SEPULCHRE', tint: 0x99a4b2 },
      { name: 'CANDLE-SOOT CATACOMB', tint: 0xb49f8e },
      { name: 'ASHEN ABBEY CRYPT', tint: 0xa0a6a4 },
    ],
    volcano: [
      { name: 'CINDER CALDERA', tint: 0xc8a494 },
      { name: 'BASALT FURNACE', tint: 0xa69490 },
      { name: 'SULPHUR CRATER', tint: 0xc8ba92 },
    ],
    ice: [
      { name: 'GRAY GLACIER', tint: 0xb8cad8 },
      { name: 'FROZEN TIDE', tint: 0x9ab4c8 },
      { name: 'HOARFROST CREVASSE', tint: 0xc8d4dc },
    ],
    swamp: [
      { name: 'DEAD-REED MARSH', tint: 0x9ea898 },
      { name: 'SALT-FEN CAUSEWAY', tint: 0xa4b0ac },
      { name: 'PEAT MIRE', tint: 0x968c7c },
    ],
    red_night: [
      { name: 'RUINS OF TAMAGHIS', tint: 0xc89a94 },
      { name: 'QUARANTINE QUARTER', tint: 0xb4908a },
      { name: 'FEVER GATE', tint: 0xd0a89a },
    ],
    marble: [
      { name: 'CRACKED QUARRY', tint: 0xc8c8c4 },
      { name: 'VEINED COLONNADE', tint: 0xb4bcc2 },
      { name: 'WEATHERED LOGGIA', tint: 0xc2b8ac },
    ],
    meat: [
      { name: 'COLD ABATTOIR', tint: 0xc09896 },
      { name: 'SALTED SLAUGHTERHALL', tint: 0xaa8684 },
    ],
    mire: [
      { name: 'SINKING PEAT', tint: 0x9ca494 },
      { name: 'DROWNED SLUICE', tint: 0x909ca0 },
    ],
    bone: [
      { name: 'BLEACHED CHANCEL', tint: 0xc8c2b4 },
      { name: 'CHALK OSSUARY', tint: 0xb4b0a6 },
    ],
    rust: [
      { name: 'SLAG FOUNDRY', tint: 0xb69c8e },
      { name: 'OXIDE CISTERN', tint: 0x9ea2a6 },
    ],
    salt_flats: [
      { name: 'ALKALI MIRAGE', tint: 0xd0dfe6 },
      { name: 'BRINE CRYSTALLARY', tint: 0xbfd4dc },
      { name: 'CHALK PAN', tint: 0xd8dce0 },
    ],
    fungal_grotto: [
      { name: 'AMBER MYCELIUM', tint: 0xc2b2cc },
      { name: 'SPORE CANOPY', tint: 0xb4a4c4 },
      { name: 'LOAM SANCTUM', tint: 0xc8ba9e },
    ],
    obsidian_citadel: [
      { name: 'BRONZE-GEAR KEEP', tint: 0xb0a4ba },
      { name: 'ECLIPSE OBSERVATORY', tint: 0xa298b4 },
      { name: 'MINRAUD BASTION', tint: 0xbea892 },
    ],
    sunken_ruins: [
      { name: 'CORAL AQUEDUCT', tint: 0x8cc8c6 },
      { name: 'DROWNED NAVE', tint: 0x7cb0ba },
      { name: 'TIDE-POOL CLOISTER', tint: 0x98d0c4 },
    ],
    amber_dunes: [
      { name: 'OCHRE WADI', tint: 0xd8b482 },
      { name: 'SUN-SCORCHED ZIGGURAT', tint: 0xcca070 },
      { name: 'RED SANDSTONE PASS', tint: 0xd49e76 },
    ],
    basalt_columns: [
      { name: 'HEX-COLUMN CLIFFS', tint: 0x98a6b4 },
      { name: 'SEA-STACK CAUSEWAY', tint: 0x8898aa },
      { name: 'STORM-SPRAY LEDGE', tint: 0xa6b4be },
    ],
    petrified_grove: [
      { name: 'ASHWOOD TIMBERLAND', tint: 0xc8c4bc },
      { name: 'SILICIFIED HOLLOW', tint: 0xb8b4ac },
      { name: 'IVORY BARK GLADE', tint: 0xd2cec4 },
    ],
    crimson_sanctuary: [
      { name: 'VERMILION CLOISTER', tint: 0xd0968c },
      { name: 'CINNABAR TORII COURT', tint: 0xc48880 },
      { name: 'LANTERN SHRINE WALK', tint: 0xd8a894 },
    ],
    crystal_caverns: [
      { name: 'AMETHYST GEODE', tint: 0xb49cd8 },
      { name: 'QUARTZ FISSURE', tint: 0x98b4dc },
      { name: 'PRISM VAULT', tint: 0xc0a4dc },
    ],
    abyss: [
      { name: 'SHIFTING VOID ARCHIPELAGO', tint: 0xb484d8 },
      { name: 'NERVE-TORN EXPANSE', tint: 0x9c72c8 },
      { name: 'FRACTURED ETERNITY REACH', tint: 0xc278b8 },
    ],
  };

  // Pick a macro floorplan tailored specifically to the dungeon's theme/look (while cycling layouts across floors!)
  const biomeArchPool = BIOME_ARCHITECTURE_POOLS[primaryBiome] ?? ARCHITECTURE_STYLES;
  const styleIdx = Math.abs((seed * 7 + depth * 13) | 0) % biomeArchPool.length;
  const architectureStyle: DungeonArchitectureStyle = isAbyss
    ? 'abyssalArchipelago'
    : biomeArchPool[styleIdx];
  const variants = BIOME_TONAL_VARIANTS[primaryBiome] ?? [{ name: 'BLASTED HALLS', tint: 0xb8bec2 }];
  const pickedVariant = variants[Math.abs((seed * 11 + depth * 5) | 0) % variants.length];
  const biomeVariantName = pickedVariant.name;
  const paletteShiftHex = pickedVariant.tint;

  const pickRegionalBiome = (_gx: number, _gz: number): DungeonBiome => primaryBiome;

  const tiles: DungeonTile[] = new Array(gridSize * gridSize);
  for (let gz = 0; gz < gridSize; gz++) {
    for (let gx = 0; gx < gridSize; gx++) {
      const wb = pickRegionalBiome(gx, gz);
      tiles[gz * gridSize + gx] = {
        gx,
        gz,
        solid: true,
        roomId: -1,
        elevation: 0,
        ceilingY: CORRIDOR_CEILING_OFFSET,
        openSky: false,
        isPlatform: false,
        pitFloorY: 0,
        rampDir: null,
        rampLowY: 0,
        rampHighY: 0,
        floorStyle: 'flagstone',
        wallStyle: wb,
      };
    }
  }

  const rooms: DungeonRoom[] = [];
  const usedNames = new Set<string>();
  const makeRoomName = (kind: RoomKind, biome: DungeonBiome): string => {
    if (kind === 'entry') {
      return BIOME_ENTRY_NAMES[biome];
    }
    const prefixes = BIOME_PREFIXES[biome];
    const nouns = ROOM_NOUNS[kind];
    for (let attempt = 0; attempt < 24; attempt++) {
      const p = prefixes[Math.floor(rng() * prefixes.length)];
      const n = nouns[Math.floor(rng() * nouns.length)];
      const full = `${p} ${n}`;
      if (!usedNames.has(full)) {
        usedNames.add(full);
        return full;
      }
    }
    return `DEEP ${nouns[0]} ${rooms.length}`;
  };

  // Track elevated tactical overlook / island treasure spots so high-ground exploration pays off!
  const platformLootSpots: { x: number; y: number; z: number }[] = [];

  const carveRoom = (
    x: number,
    z: number,
    w: number,
    h: number,
    kind: RoomKind,
    biome: DungeonBiome,
    elevLevel: number,
    ceilingClearance: number,
    isOpenSky: boolean,
    preferredTopography?: RoomTopography,
  ): DungeonRoom => {
    const id = rooms.length;
    const elevation = elevLevel * ELEV_STEP;
    const ceilingY = elevation + ceilingClearance;
    const room: DungeonRoom = {
      id,
      kind,
      topography: preferredTopography,
      biome,
      name: makeRoomName(kind, biome),
      x,
      z,
      w,
      h,
      elevation,
      ceilingY,
      openSky: isOpenSky,
      centerX: gridToWorldCenter(x + (w - 1) * 0.5, gridSize, tileSize),
      centerZ: gridToWorldCenter(z + (h - 1) * 0.5, gridSize, tileSize),
      depth: 0,
    };
    rooms.push(room);

    const fStyle = biomeToFloorStyle(biome, rng, false);
    for (let gz = z; gz < z + h; gz++) {
      for (let gx = x; gx < x + w; gx++) {
        const t = tiles[gz * gridSize + gx];
        t.solid = false;
        t.roomId = id;
        t.elevation = elevation;
        t.ceilingY = ceilingY;
        t.openSky = isOpenSky;
        t.isPlatform = false;
        t.isChasm = false;
        t.pitFloorY = elevation;
        t.rampDir = null;
        t.rampLowY = elevation;
        t.rampHighY = elevation;
        t.topographyRole = 'floor';
        t.floorStyle = fStyle;
        t.wallStyle = biome;
      }
    }

    return room;
  };

  const clampRoomCoord = (v: number, size: number) => Math.max(2, Math.min(gridSize - size - 3, Math.round(v)));
  const mid = Math.floor(gridSize * 0.5);

  // 1. Entry Room — varied placement, elevation, and tactical architecture per macro floorplan (ZERO repetitive twin jump-blocks!)
  let entrySpec: { x: number; z: number; w: number; h: number; elev: number; topo: RoomTopography } = {
    x: mid - 3,
    z: gridSize - 11,
    w: 7,
    h: 7,
    elev: 0,
    topo: 'fortifiedGatehouse',
  };
  if (architectureStyle === 'tieredCitadel') {
    entrySpec = { x: mid - 3, z: gridSize - 11, w: 7, h: 6, elev: 0, topo: 'fortifiedGatehouse' };
  } else if (architectureStyle === 'canyonGorge') {
    entrySpec = { x: 5, z: gridSize - 12, w: 7, h: 7, elev: 1, topo: 'steppedTerrace' };
  } else if (architectureStyle === 'amphitheaterSpire') {
    entrySpec = { x: mid - 3, z: gridSize - 10, w: 7, h: 6, elev: 1, topo: 'pillaredColonnade' };
  } else if (architectureStyle === 'labyrinthWarrens') {
    const westSide = rng() < 0.5;
    entrySpec = { x: westSide ? 6 : gridSize - 13, z: mid + 4, w: 6, h: 6, elev: 0, topo: 'fortifiedGatehouse' };
  } else if (architectureStyle === 'cathedralNave') {
    entrySpec = { x: mid - 4, z: gridSize - 10, w: 8, h: 6, elev: 0, topo: 'pillaredColonnade' };
  } else if (architectureStyle === 'sunkenCistern') {
    entrySpec = { x: gridSize - 13, z: gridSize - 12, w: 7, h: 7, elev: 1, topo: 'steppedTerrace' };
  } else if (architectureStyle === 'steppedTerraces') {
    entrySpec = { x: 6, z: mid - 3, w: 7, h: 7, elev: -1, topo: 'steppedTerrace' };
  } else if (architectureStyle === 'openExpanse' || architectureStyle === 'abyssalArchipelago') {
    entrySpec = { x: mid - 4, z: mid + 5, w: 8, h: 7, elev: 0, topo: 'rollingTerrain' };
  }

  const entryRoom = carveRoom(
    clampRoomCoord(entrySpec.x, entrySpec.w),
    clampRoomCoord(entrySpec.z, entrySpec.h),
    entrySpec.w,
    entrySpec.h,
    'entry',
    primaryBiome,
    entrySpec.elev,
    12.8,
    outdoorSky,
    entrySpec.topo,
  );

  const overlapsAny = (x: number, z: number, w: number, h: number, pad = 2): boolean => {
    if (x < 2 || z < 2 || x + w >= gridSize - 2 || z + h >= gridSize - 2) return true;
    for (const r of rooms) {
      if (
        x - pad < r.x + r.w &&
        x + w + pad > r.x &&
        z - pad < r.z + r.h &&
        z + h + pad > r.z
      ) {
        return true;
      }
    }
    return false;
  };

  // 2. Macro Signature Landmarks — 8 truly distinct floorplans with unique spatial geometry & vertical profiles!
  interface LandmarkSpec {
    cx: number;
    cz: number;
    w: number;
    h: number;
    elev: number;
    kind: RoomKind;
    topo: RoomTopography;
    openBias?: boolean;
  }
  const landmarks: LandmarkSpec[] = [];
  const flipX = rng() < 0.5 ? 1 : -1;
  const rxFromCenter = (dx: number) => mid + dx * flipX;

  if (architectureStyle === 'tieredCitadel') {
    // Concentric raised inner keep ringed by 4 fortified barbicans & curtain flanks
    landmarks.push(
      { cx: mid, cz: mid - 2, w: 8, h: 8, elev: 2, kind: 'cathedral', topo: 'islandBastion', openBias: true },
      { cx: rxFromCenter(-15), cz: mid - 12, w: 7, h: 7, elev: 1, kind: 'courtyard', topo: 'tieredGallery', openBias: true },
      { cx: rxFromCenter(15), cz: mid - 12, w: 7, h: 7, elev: 3, kind: 'cathedral', topo: 'splitOverlook' },
      { cx: rxFromCenter(-15), cz: mid + 10, w: 7, h: 6, elev: 0, kind: 'chamber', topo: 'fortifiedGatehouse' },
      { cx: rxFromCenter(15), cz: mid + 10, w: 7, h: 6, elev: -1, kind: 'pit', topo: 'chokeBridge' },
      { cx: mid, cz: 7, w: 8, h: 6, elev: 4, kind: 'courtyard', topo: 'steppedTerrace', openBias: true },
    );
  } else if (architectureStyle === 'canyonGorge') {
    // Deep sunken gorge running diagonally/laterally across the map flanked by towering cliff overlooks & choke bridges!
    landmarks.push(
      { cx: rxFromCenter(-12), cz: mid, w: 8, h: 6, elev: -1, kind: 'pit', topo: 'chokeBridge', openBias: true },
      { cx: mid, cz: mid - 1, w: 8, h: 7, elev: -1, kind: 'pit', topo: 'islandBastion', openBias: true },
      { cx: rxFromCenter(13), cz: mid - 2, w: 8, h: 6, elev: -1, kind: 'pit', topo: 'chokeBridge', openBias: true },
      { cx: rxFromCenter(-10), cz: 9, w: 7, h: 7, elev: 3, kind: 'courtyard', topo: 'splitOverlook', openBias: true },
      { cx: rxFromCenter(11), cz: 10, w: 7, h: 7, elev: 2, kind: 'cathedral', topo: 'tieredGallery' },
      { cx: rxFromCenter(12), cz: gridSize - 11, w: 7, h: 6, elev: 2, kind: 'courtyard', topo: 'steppedTerrace', openBias: true },
    );
  } else if (architectureStyle === 'amphitheaterSpire') {
    // Giant central sunken gladiatorial arena ringed by elevated terraced galleries & flanking colonnades
    landmarks.push(
      { cx: mid, cz: mid - 2, w: 9, h: 9, elev: -1, kind: 'pit', topo: 'sunkenArena', openBias: true },
      { cx: rxFromCenter(-15), cz: mid - 2, w: 6, h: 8, elev: 1, kind: 'cathedral', topo: 'tieredGallery' },
      { cx: rxFromCenter(15), cz: mid - 2, w: 6, h: 8, elev: 2, kind: 'cathedral', topo: 'tieredGallery' },
      { cx: mid, cz: 7, w: 8, h: 6, elev: 3, kind: 'courtyard', topo: 'steppedTerrace', openBias: true },
      { cx: rxFromCenter(-13), cz: 10, w: 6, h: 6, elev: 2, kind: 'chamber', topo: 'monolithCrossroads' },
      { cx: rxFromCenter(13), cz: 10, w: 6, h: 6, elev: 0, kind: 'ossuary', topo: 'chokeBridge' },
    );
  } else if (architectureStyle === 'labyrinthWarrens') {
    // Asymmetric multi-level ambush warrens packed with monolith crossroads, choke bridges & tight tactical vaults
    landmarks.push(
      { cx: mid - 2, cz: mid - 6, w: 7, h: 7, elev: 1, kind: 'chamber', topo: 'monolithCrossroads' },
      { cx: rxFromCenter(-14), cz: 10, w: 6, h: 7, elev: -1, kind: 'ossuary', topo: 'sunkenArena' },
      { cx: rxFromCenter(14), cz: 9, w: 7, h: 6, elev: 2, kind: 'cathedral', topo: 'tieredGallery' },
      { cx: rxFromCenter(13), cz: mid + 2, w: 7, h: 6, elev: 0, kind: 'pit', topo: 'chokeBridge' },
      { cx: mid, cz: 7, w: 7, h: 6, elev: 3, kind: 'chamber', topo: 'fortifiedGatehouse' },
      { cx: rxFromCenter(-10), cz: gridSize - 10, w: 6, h: 6, elev: 1, kind: 'ossuary', topo: 'splitOverlook' },
    );
  } else if (architectureStyle === 'cathedralNave') {
    // Sweeping grand basilica spine rising from south narthex -> pillared nave -> transepts -> high chancel + sunken crypts
    landmarks.push(
      { cx: mid, cz: mid + 2, w: 8, h: 8, elev: 1, kind: 'cathedral', topo: 'pillaredColonnade' },
      { cx: mid, cz: mid - 9, w: 8, h: 7, elev: 2, kind: 'cathedral', topo: 'tieredGallery' },
      { cx: mid, cz: 7, w: 8, h: 6, elev: 3, kind: 'courtyard', topo: 'steppedTerrace', openBias: true },
      { cx: rxFromCenter(-14), cz: mid - 6, w: 7, h: 7, elev: 1, kind: 'pit', topo: 'chokeBridge' },
      { cx: rxFromCenter(14), cz: mid - 6, w: 7, h: 7, elev: 2, kind: 'cathedral', topo: 'splitOverlook' },
      { cx: rxFromCenter(-14), cz: mid + 8, w: 6, h: 6, elev: -1, kind: 'ossuary', topo: 'sunkenArena' },
    );
  } else if (architectureStyle === 'sunkenCistern') {
    // Flooded aqueduct vaults & island bastions linked by dry choke causeways and elevated sluice decks
    landmarks.push(
      { cx: mid - 3, cz: mid, w: 8, h: 8, elev: -1, kind: 'pit', topo: 'islandBastion', openBias: true },
      { cx: rxFromCenter(-15), cz: mid - 8, w: 7, h: 7, elev: -1, kind: 'pit', topo: 'chokeBridge' },
      { cx: rxFromCenter(14), cz: mid - 9, w: 7, h: 7, elev: 1, kind: 'cathedral', topo: 'tieredGallery' },
      { cx: mid, cz: 8, w: 8, h: 6, elev: 2, kind: 'courtyard', topo: 'splitOverlook', openBias: true },
      { cx: rxFromCenter(-13), cz: gridSize - 11, w: 7, h: 6, elev: 0, kind: 'pit', topo: 'chokeBridge' },
      { cx: rxFromCenter(14), cz: mid + 4, w: 6, h: 7, elev: 2, kind: 'chamber', topo: 'fortifiedGatehouse' },
    );
  } else if (architectureStyle === 'steppedTerraces') {
    // Dramatic west-to-east ascending mountain/karst terrace gradient (-1 -> 0 -> +1 -> +2 -> +3 -> +4)
    landmarks.push(
      { cx: 16, cz: 13, w: 7, h: 7, elev: 0, kind: 'courtyard', topo: 'steppedTerrace', openBias: true },
      { cx: 16, cz: gridSize - 13, w: 7, h: 7, elev: 0, kind: 'pit', topo: 'chokeBridge', openBias: true },
      { cx: mid + 2, cz: mid, w: 8, h: 8, elev: 1, kind: 'courtyard', topo: 'rollingTerrain', openBias: true },
      { cx: mid + 3, cz: 10, w: 7, h: 6, elev: 2, kind: 'cathedral', topo: 'splitOverlook' },
      { cx: gridSize - 11, cz: mid - 5, w: 7, h: 7, elev: 3, kind: 'cathedral', topo: 'tieredGallery', openBias: true },
      { cx: gridSize - 11, cz: gridSize - 12, w: 7, h: 7, elev: 4, kind: 'courtyard', topo: 'islandBastion', openBias: true },
    );
  } else {
    // openExpanse / abyssalArchipelago — wide organic clearings, rolling karst hills, island bastions & ridge overlooks
    landmarks.push(
      { cx: mid, cz: mid - 6, w: 9, h: 8, elev: 1, kind: 'courtyard', topo: 'rollingTerrain', openBias: true },
      { cx: rxFromCenter(-15), cz: 12, w: 8, h: 7, elev: 2, kind: 'courtyard', topo: 'splitOverlook', openBias: true },
      { cx: rxFromCenter(15), cz: 12, w: 8, h: 7, elev: -1, kind: 'pit', topo: 'islandBastion', openBias: true },
      { cx: rxFromCenter(-15), cz: gridSize - 12, w: 7, h: 7, elev: 0, kind: 'pit', topo: 'chokeBridge', openBias: true },
      { cx: rxFromCenter(15), cz: gridSize - 12, w: 8, h: 7, elev: 3, kind: 'courtyard', topo: 'steppedTerrace', openBias: true },
      { cx: mid, cz: 7, w: 8, h: 6, elev: 2, kind: 'cathedral', topo: 'pillaredColonnade', openBias: true },
    );
  }

  for (const lm of landmarks) {
    const bw = Math.min(10, lm.w + 1);
    const bh = Math.min(10, lm.h + 1);
    const rx = clampRoomCoord(lm.cx - Math.floor(bw / 2), bw);
    const rz = clampRoomCoord(lm.cz - Math.floor(bh / 2), bh);
    if (!overlapsAny(rx, rz, bw, bh, 1)) {
      const open = outdoorSky && (Boolean(lm.openBias) || lm.kind === 'courtyard' || architectureStyle === 'openExpanse' || rng() < 0.78);
      const ceilBase = architectureStyle === 'cathedralNave' ? 16.4 : 14.2;
      const ceil = lm.kind === 'cathedral' ? ceilBase : open ? 12.6 : 10.8;
      carveRoom(rx, rz, bw, bh, lm.kind, primaryBiome, lm.elev, ceil, open, lm.topo);
    }
  }

  // 3. Carve additional diverse tactical chambers across elevation tiers (-1..4), shaped by architectureStyle
  const targetRooms =
    architectureStyle === 'labyrinthWarrens'
      ? 25
      : architectureStyle === 'openExpanse' || architectureStyle === 'abyssalArchipelago'
        ? 20
        : 22;
  for (let attempt = 0; attempt < 760 && rooms.length < targetRooms; attempt++) {
    const roll = rng();
    const kind: RoomKind =
      architectureStyle === 'openExpanse' || architectureStyle === 'abyssalArchipelago'
        ? roll < 0.44
          ? 'courtyard'
          : roll < 0.68
            ? 'cathedral'
            : roll < 0.84
              ? 'pit'
              : 'chamber'
        : architectureStyle === 'labyrinthWarrens'
          ? roll < 0.36
            ? 'chamber'
            : roll < 0.6
              ? 'ossuary'
              : roll < 0.8
                ? 'cathedral'
                : 'pit'
          : roll < 0.24
            ? 'courtyard'
            : roll < 0.48
              ? 'cathedral'
              : roll < 0.7
                ? 'pit'
                : roll < 0.86
                  ? 'ossuary'
                  : 'chamber';

    const compactFallback = attempt > 280 && rooms.length < 15;
    const sizeBoost = compactFallback
      ? -1
      : architectureStyle === 'openExpanse' || architectureStyle === 'abyssalArchipelago'
        ? 2
        : architectureStyle === 'labyrinthWarrens'
          ? 0
          : 1;
    const minDim = compactFallback ? 4 : 5;
    const maxDim = compactFallback ? 6 : 10;
    const w = Math.max(
      minDim,
      Math.min(
        maxDim,
        (kind === 'cathedral' || kind === 'courtyard'
          ? 6 + Math.floor(rng() * 3)
          : kind === 'pit'
            ? 6 + Math.floor(rng() * 3)
            : 5 + Math.floor(rng() * 3)) + sizeBoost,
      ),
    );
    const h = Math.max(
      minDim,
      Math.min(
        maxDim,
        (kind === 'cathedral' || kind === 'courtyard'
          ? 6 + Math.floor(rng() * 3)
          : kind === 'pit'
            ? 6 + Math.floor(rng() * 3)
            : 5 + Math.floor(rng() * 3)) + sizeBoost,
      ),
    );

    const rx = 2 + Math.floor(rng() * (gridSize - w - 4));
    const rz = 2 + Math.floor(rng() * (gridSize - h - 4));
    const pad = attempt > 180 && rooms.length < 18 ? 1 : 2;
    if (overlapsAny(rx, rz, w, h, pad)) continue;

    // Shape room elevation logically according to the macro floorplan!
    const roomMidX = rx + w * 0.5;
    const roomMidZ = rz + h * 0.5;
    let elevLevel = 0;
    if (architectureStyle === 'steppedTerraces') {
      const fracX = roomMidX / gridSize;
      elevLevel = Math.max(-1, Math.min(4, Math.round(fracX * 4.5 - 1 + (rng() - 0.5) * 1.1)));
    } else if (architectureStyle === 'canyonGorge') {
      const distToGorge = Math.abs(roomMidZ - mid);
      elevLevel = distToGorge < 6 ? -1 : distToGorge < 14 ? (rng() < 0.5 ? 1 : 2) : rng() < 0.55 ? 3 : 2;
    } else if (architectureStyle === 'amphitheaterSpire') {
      const distCenter = Math.hypot(roomMidX - mid, roomMidZ - mid);
      elevLevel = distCenter < 10 ? -1 : distCenter < 18 ? (rng() < 0.55 ? 1 : 2) : rng() < 0.5 ? 3 : 2;
    } else if (architectureStyle === 'sunkenCistern') {
      elevLevel = rng() < 0.42 ? -1 : rng() < 0.72 ? 0 : rng() < 0.9 ? 1 : 2;
    } else if (architectureStyle === 'cathedralNave') {
      const northness = 1 - roomMidZ / gridSize;
      elevLevel = Math.max(-1, Math.min(4, Math.round(northness * 3.5 - 0.5 + (rng() - 0.5) * 1.3)));
    } else {
      const distFromCenter = Math.hypot(roomMidX - mid, roomMidZ - mid);
      if (distFromCenter > 17) {
        elevLevel = rng() < 0.35 ? 4 : rng() < 0.68 ? 3 : -1;
      } else if (distFromCenter > 10) {
        elevLevel = rng() < 0.42 ? 2 : rng() < 0.75 ? 1 : -1;
      } else {
        elevLevel = rng() < 0.5 ? 0 : 1;
      }
    }

    const open = outdoorSky && (kind === 'courtyard' || rng() < 0.8);
    const ceil =
      kind === 'cathedral'
        ? 14.2 + rng() * 2.4
        : open
          ? 11.4 + rng() * 2.2
          : 9.6 + rng() * 2.2;

    const biome = pickRegionalBiome(roomMidX, roomMidZ);
    carveRoom(rx, rz, w, h, kind, biome, elevLevel, ceil, open);
  }

  // Biome-specific natural clearing for open wilderness expanses (forest, petrified grove, amber dunes, salt flats, swamp!)
  const isNaturalExpanseBiome =
    primaryBiome === 'forest' ||
    primaryBiome === 'petrified_grove' ||
    primaryBiome === 'amber_dunes' ||
    primaryBiome === 'salt_flats' ||
    primaryBiome === 'swamp';
  if (isNaturalExpanseBiome && architectureStyle === 'openExpanse') {
    const expRadius =
      primaryBiome === 'forest' || primaryBiome === 'amber_dunes' || primaryBiome === 'salt_flats' ? 11 : 9;
    const cxG = Math.floor(entryRoom.x + entryRoom.w * 0.5);
    const czG = Math.floor(entryRoom.z + entryRoom.h * 0.5);
    for (let gz = czG - expRadius; gz <= czG + expRadius; gz++) {
      for (let gx = cxG - expRadius; gx <= cxG + expRadius; gx++) {
        if (gx < 3 || gx >= gridSize - 3 || gz < 3 || gz >= gridSize - 3) continue;
        const jitter = Math.sin(gx * 0.45 + seed) * 2.0 + Math.cos(gz * 0.42 - seed) * 2.0;
        if (Math.hypot(gx - cxG, gz - czG) > expRadius + jitter) continue;
        const t = tiles[gz * gridSize + gx];
        if (!t.solid) continue;
        t.solid = false;
        t.roomId = 0;
        t.elevation = entryRoom.elevation;
        t.pitFloorY = entryRoom.elevation;
        t.ceilingY = entryRoom.elevation + 18;
        t.openSky = true;
        const onBoardwalk = primaryBiome === 'swamp' && (Math.abs(gx - cxG) <= 1 || Math.abs(gz - czG) <= 1);
        t.floorStyle = onBoardwalk ? 'boardwalk' : primaryBiome;
        t.wallStyle = primaryBiome;
      }
    }
  }

  // 4. Connect all rooms via MST + extra Daggerfall labyrinth loops (castles & caves get even richer loops!)
  const connected = new Set<number>([0]);
  const edges: [number, number][] = [];
  let mstGuard = 0;
  while (connected.size < rooms.length && mstGuard++ < rooms.length + 4) {
    let bestA = 0;
    let bestB = -1;
    let bestDist = Infinity;
    for (const a of connected) {
      for (let b = 0; b < rooms.length; b++) {
        if (connected.has(b)) continue;
        const d = Math.hypot(
          rooms[a].centerX - rooms[b].centerX,
          rooms[a].centerZ - rooms[b].centerZ,
        );
        if (d < bestDist) {
          bestDist = d;
          bestA = a;
          bestB = b;
        }
      }
    }
    if (bestB < 0) break;
    connected.add(bestB);
    edges.push([bestA, bestB]);
  }

  const extraLoops =
    architectureStyle === 'labyrinthWarrens' || architectureStyle === 'tieredCitadel'
      ? 12
      : primaryBiome === 'castle' || primaryBiome === 'crypt' || primaryBiome === 'caves'
        ? 10
        : 8;
  const mstEdgeCount = edges.length;
  for (let loop = 0; loop < extraLoops; loop++) {
    const a = Math.floor(rng() * rooms.length);
    let bestB = -1;
    let bestD = Infinity;
    for (let b = 0; b < rooms.length; b++) {
      if (b === a) continue;
      if (edges.some(([u, v]) => (u === a && v === b) || (u === b && v === a))) continue;
      const d = Math.hypot(
        rooms[a].centerX - rooms[b].centerX,
        rooms[a].centerZ - rooms[b].centerZ,
      );
      if (d < bestD) {
        bestD = d;
        bestB = b;
      }
    }
    if (bestB >= 0) edges.push([a, bestB]);
  }

  const carveCorridorPath = (rA: DungeonRoom, rB: DungeonRoom, isFlankLoop: boolean) => {
    const ax = Math.floor(rA.x + rA.w * 0.5);
    const az = Math.floor(rA.z + rA.h * 0.5);
    const bx = Math.floor(rB.x + rB.w * 0.5);
    const bz = Math.floor(rB.z + rB.h * 0.5);

    const path: { gx: number; gz: number }[] = [];
    let cx = ax;
    let cz = az;
    const isOrganicCave =
      primaryBiome === 'caves' ||
      primaryBiome === 'ice' ||
      primaryBiome === 'volcano' ||
      primaryBiome === 'crystal_caverns' ||
      primaryBiome === 'fungal_grotto' ||
      primaryBiome === 'basalt_columns';
    if (isOrganicCave) {
      // Natural winding drunken-walk cavern tunnel curving smoothly toward destination
      let guard = 0;
      while ((cx !== bx || cz !== bz) && guard++ < 180) {
        path.push({ gx: cx, gz: cz });
        const dx = bx - cx;
        const dz = bz - cz;
        if (rng() < 0.72) {
          if (Math.abs(dx) >= Math.abs(dz)) cx += Math.sign(dx);
          else cz += Math.sign(dz);
        } else {
          // Organic bend sideways
          if (Math.abs(dx) >= Math.abs(dz)) {
            cz = Math.max(2, Math.min(gridSize - 3, cz + (rng() < 0.5 ? 1 : -1)));
          } else {
            cx = Math.max(2, Math.min(gridSize - 3, cx + (rng() < 0.5 ? 1 : -1)));
          }
        }
      }
    } else {
      const horizFirst = rng() < 0.5;
      let corrGuard = 0;
      const maxSteps = gridSize * 2 + 8;
      if (horizFirst) {
        while (cx !== bx && corrGuard++ < maxSteps) {
          path.push({ gx: cx, gz: cz });
          cx += Math.sign(bx - cx);
        }
        while (cz !== bz && corrGuard++ < maxSteps) {
          path.push({ gx: cx, gz: cz });
          cz += Math.sign(bz - cz);
        }
      } else {
        while (cz !== bz && corrGuard++ < maxSteps) {
          path.push({ gx: cx, gz: cz });
          cz += Math.sign(bz - cz);
        }
        while (cx !== bx && corrGuard++ < maxSteps) {
          path.push({ gx: cx, gz: cz });
          cx += Math.sign(bx - cx);
        }
      }
    }
    path.push({ gx: bx, gz: bz });

    const corridorTiles: { gx: number; gz: number; dirFromPrev: CardinalDir }[] = [];
    for (let i = 1; i < path.length; i++) {
      const p = path[i];
      const prev = path[i - 1];
      const t = tiles[p.gz * gridSize + p.gx];
      if (!t.solid && t.roomId >= 0) continue;

      let dir: CardinalDir = 'N';
      if (p.gx > prev.gx) dir = 'E';
      else if (p.gx < prev.gx) dir = 'W';
      else if (p.gz > prev.gz) dir = 'S';
      else dir = 'N';

      corridorTiles.push({ gx: p.gx, gz: p.gz, dirFromPrev: dir });
    }

    const totalC = corridorTiles.length;
    const elevA = rA.elevation;
    const elevB = rB.elevation;
    const corridorOpenSky = outdoorSky ? true : (rA.openSky || rB.openSky) && rng() < 0.55;

    const carveWalkTile = (
      gx: number,
      gz: number,
      y0: number,
      y1: number,
      dirFromPrev: CardinalDir,
    ) => {
      if (gx < 1 || gx >= gridSize - 1 || gz < 1 || gz >= gridSize - 1) return;
      const t = tiles[gz * gridSize + gx];
      if (!t || !t.solid) return;
      const midY = (y0 + y1) * 0.5;
      const regBiome = pickRegionalBiome(gx, gz);
      t.solid = false;
      t.roomId = -1;
      t.elevation = midY;
      t.pitFloorY = midY;
      t.isPlatform = false;
      t.ceilingY = Math.max(y0, y1) + CORRIDOR_CEILING_OFFSET;
      t.openSky = corridorOpenSky;
      t.floorStyle = biomeToFloorStyle(regBiome, rng, true);
      t.wallStyle = regBiome;
      if (Math.abs(y1 - y0) > 0.08) {
        const ascending = y1 > y0;
        t.rampLowY = Math.min(y0, y1);
        t.rampHighY = Math.max(y0, y1);
        if (ascending) {
          t.rampDir = dirFromPrev;
        } else {
          t.rampDir =
            dirFromPrev === 'N'
              ? 'S'
              : dirFromPrev === 'S'
                ? 'N'
                : dirFromPrev === 'E'
                  ? 'W'
                  : 'E';
        }
      } else {
        t.rampDir = null;
        t.rampLowY = midY;
        t.rampHighY = midY;
      }
    };

    // Broad, sweeping high-speed avenues (min 2 tiles wide, frequently 3 tiles wide — zero cramped 1-tile choke tunnels!)
    const corridorWidth =
      !isFlankLoop || architectureStyle === 'cathedralNave' || architectureStyle === 'openExpanse' || rng() < 0.58
        ? 3
        : 2;

    for (let i = 0; i < totalC; i++) {
      const ct = corridorTiles[i];
      const frac0 = i / Math.max(1, totalC);
      const frac1 = (i + 1) / Math.max(1, totalC);
      const y0 = elevA + (elevB - elevA) * frac0;
      const y1 = elevA + (elevB - elevA) * frac1;
      carveWalkTile(ct.gx, ct.gz, y0, y1, ct.dirFromPrev);
      if (corridorWidth >= 2) {
        if (ct.dirFromPrev === 'N' || ct.dirFromPrev === 'S') {
          carveWalkTile(ct.gx + 1, ct.gz, y0, y1, ct.dirFromPrev);
        } else {
          carveWalkTile(ct.gx, ct.gz + 1, y0, y1, ct.dirFromPrev);
        }
      }
      if (corridorWidth >= 3) {
        if (ct.dirFromPrev === 'N' || ct.dirFromPrev === 'S') {
          carveWalkTile(ct.gx - 1, ct.gz, y0, y1, ct.dirFromPrev);
        } else {
          carveWalkTile(ct.gx, ct.gz - 1, y0, y1, ct.dirFromPrev);
        }
      }
    }
  };

  for (let ei = 0; ei < edges.length; ei++) {
    const [a, b] = edges[ei];
    carveCorridorPath(rooms[a], rooms[b], ei >= mstEdgeCount);
  }

  // 5. Continuous Vertex-Shared Harmonic Ramp Solver:
  // Every corridor tile shares corner vertices with adjacent rooms & corridor tiles so multi-tile
  // ramps, L-bends, T-junctions, and 2-wide hallways flow seamlessly with zero jagged steps!
  {
    const V = gridSize + 1;
    const vCount = V * V;
    const vHeight = new Float32Array(vCount);
    const vPinned = new Uint8Array(vCount);
    const vActive = new Uint8Array(vCount);
    const pinSum = new Float32Array(vCount);
    const pinCnt = new Uint16Array(vCount);
    const initSum = new Float32Array(vCount);
    const initCnt = new Uint16Array(vCount);
    // Track which grid edges belong to walkable corridor tiles so harmonic smoothing only averages connected ramps
    const edgeH = new Uint8Array(V * V); // horizontal edge (vx, vz) <-> (vx + 1, vz)
    const edgeV = new Uint8Array(V * V); // vertical edge   (vx, vz) <-> (vx, vz + 1)

    const roomCornerHeights = (t: DungeonTile): [number, number, number, number] => {
      if (!t.rampDir) return [t.elevation, t.elevation, t.elevation, t.elevation];
      const lo = t.rampLowY;
      const hi = t.rampHighY;
      switch (t.rampDir) {
        case 'N':
          return [hi, hi, lo, lo];
        case 'S':
          return [lo, lo, hi, hi];
        case 'E':
          return [lo, hi, lo, hi];
        case 'W':
          return [hi, lo, hi, lo];
      }
    };

    const pinMin = new Float32Array(vCount).fill(Infinity);
    const pinMax = new Float32Array(vCount).fill(-Infinity);

    for (let gz = 0; gz < gridSize; gz++) {
      for (let gx = 0; gx < gridSize; gx++) {
        const idx = gz * gridSize + gx;
        const t = tiles[idx];
        const isInteriorRecoveryRamp = t.roomId >= 0 && t.rampDir !== null;
        if (t.solid || t.isPlatform || t.isChasm || isInteriorRecoveryRamp) continue;
        const iNW = gz * V + gx;
        const iNE = gz * V + (gx + 1);
        const iSW = (gz + 1) * V + gx;
        const iSE = (gz + 1) * V + (gx + 1);

        if (t.roomId >= 0) {
          const [nw, ne, sw, se] = roomCornerHeights(t);
          const pairs: Array<[number, number]> = [
            [iNW, nw],
            [iNE, ne],
            [iSW, sw],
            [iSE, se],
          ];
          for (const [vi, h] of pairs) {
            pinSum[vi] += h;
            pinCnt[vi]++;
            if (h < pinMin[vi]) pinMin[vi] = h;
            if (h > pinMax[vi]) pinMax[vi] = h;
            vPinned[vi] = 1;
            vActive[vi] = 1;
          }
          edgeH[iNW] = 1;
          edgeH[iSW] = 1;
          edgeV[iNW] = 1;
          edgeV[iNE] = 1;
        } else {
          const yInit = t.rampDir ? (t.rampLowY + t.rampHighY) * 0.5 : t.elevation;
          initSum[iNW] += yInit;
          initCnt[iNW]++;
          initSum[iNE] += yInit;
          initCnt[iNE]++;
          initSum[iSW] += yInit;
          initCnt[iSW]++;
          initSum[iSE] += yInit;
          initCnt[iSE]++;
          vActive[iNW] = 1;
          vActive[iNE] = 1;
          vActive[iSW] = 1;
          vActive[iSE] = 1;
          edgeH[iNW] = 1;
          edgeH[iSW] = 1;
          edgeV[iNW] = 1;
          edgeV[iNE] = 1;
        }
      }
    }

    for (let vi = 0; vi < vCount; vi++) {
      if (vPinned[vi] && pinCnt[vi] > 0) {
        vHeight[vi] = pinSum[vi] / pinCnt[vi];
        // If two rooms of different elevations touch at this vertex, let the harmonic
        // solver blend it smoothly instead of creating a vertical step seam.
        if (pinMax[vi] - pinMin[vi] > 0.04) {
          vPinned[vi] = 0;
        }
      } else if (vActive[vi] && initCnt[vi] > 0) {
        vHeight[vi] = initSum[vi] / initCnt[vi];
      }
    }

    // Solve discrete Laplace equation (Gauss-Seidel) on non-pinned vertices
    // so every ramp transition between rooms is smooth, monotonic, and continuous.
    for (let iter = 0; iter < 64; iter++) {
      for (let vz = 1; vz < V - 1; vz++) {
        for (let vx = 1; vx < V - 1; vx++) {
          const vi = vz * V + vx;
          if (!vActive[vi] || vPinned[vi]) continue;
          let sum = 0;
          let cnt = 0;
          if (edgeH[vi - 1]) {
            sum += vHeight[vi - 1];
            cnt++;
          }
          if (edgeH[vi]) {
            sum += vHeight[vi + 1];
            cnt++;
          }
          if (edgeV[vi - V]) {
            sum += vHeight[vi - V];
            cnt++;
          }
          if (edgeV[vi]) {
            sum += vHeight[vi + V];
            cnt++;
          }
          if (cnt > 0) {
            vHeight[vi] = sum / cnt;
          }
        }
      }
    }

    // Write continuous shared corner heights back onto EVERY walkable floor/corridor tile
    // so adjacent corridors and room thresholds share exact vertex heights (zero seams!)
    for (let gz = 1; gz < gridSize - 1; gz++) {
      for (let gx = 1; gx < gridSize - 1; gx++) {
        const idx = gz * gridSize + gx;
        const t = tiles[idx];
        const isInteriorRecoveryRamp = t.roomId >= 0 && t.rampDir !== null;
        if (t.solid || t.isPlatform || t.isChasm || isInteriorRecoveryRamp) continue;
        const nw = vHeight[gz * V + gx];
        const ne = vHeight[gz * V + (gx + 1)];
        const sw = vHeight[(gz + 1) * V + gx];
        const se = vHeight[(gz + 1) * V + (gx + 1)];
        const minH = Math.min(nw, ne, sw, se);
        const maxH = Math.max(nw, ne, sw, se);
        const span = maxH - minH;
        const differsFromFlat =
          span > 0.02 || Math.abs((nw + ne + sw + se) * 0.25 - t.elevation) > 0.02;
        if (t.roomId >= 0 && !differsFromFlat) continue;

        t.cornerHeights = { nw, ne, sw, se };
        t.rampLowY = minH;
        t.rampHighY = maxH;
        t.elevation = (nw + ne + sw + se) * 0.25;
        t.ceilingY = Math.max(t.ceilingY, maxH + CORRIDOR_CEILING_OFFSET);

        if (span > 0.04) {
          const nsDiff = (nw + ne) * 0.5 - (sw + se) * 0.5;
          const ewDiff = (ne + se) * 0.5 - (nw + sw) * 0.5;
          if (Math.abs(nsDiff) >= Math.abs(ewDiff)) {
            t.rampDir = nsDiff >= 0 ? 'N' : 'S';
          } else {
            t.rampDir = ewDiff >= 0 ? 'E' : 'W';
          }
        } else {
          t.rampDir = null;
        }
      }
    }
  }

  // 6. Compute BFS room depth from Entry Room
  const adj: number[][] = rooms.map(() => []);
  for (const [a, b] of edges) {
    adj[a].push(b);
    adj[b].push(a);
  }
  const visitedRoom = new Set<number>([0]);
  const queue: number[] = [0];
  while (queue.length > 0) {
    const cur = queue.shift()!;
    for (const nxt of adj[cur]) {
      if (!visitedRoom.has(nxt)) {
        visitedRoom.add(nxt);
        rooms[nxt].depth = rooms[cur].depth + 1;
        queue.push(nxt);
      }
    }
  }

  // 7. Place DOWNSTAIRS (`>`) in the deepest BFS room (non-jumpVault so stairs sit flat on clean masonry)
  const deepRooms = rooms
    .slice(1)
    .filter((r) => r.kind !== 'jumpVault')
    .sort((a, b) => {
      const scoreA = a.depth * 18 + Math.hypot(a.centerX - entryRoom.centerX, a.centerZ - entryRoom.centerZ);
      const scoreB = b.depth * 18 + Math.hypot(b.centerX - entryRoom.centerX, b.centerZ - entryRoom.centerZ);
      return scoreB - scoreA;
    });
  const stairsRoom = deepRooms[0] ?? rooms[rooms.length - 1];
  stairsRoom.kind = 'stairs';
  stairsRoom.name = makeRoomName('stairs', stairsRoom.biome);
  const stairsY = sampleFloorHeight({ gridSize, tileSize, tiles }, stairsRoom.centerX, stairsRoom.centerZ);
  const downstairs: DownstairsNode = {
    roomId: stairsRoom.id,
    roomName: isAbyss ? 'SANCTUM OF THE VOID SOVEREIGN' : stairsRoom.name,
    biome: stairsRoom.biome,
    x: stairsRoom.centerX,
    y: stairsY,
    z: stairsRoom.centerZ,
  };

  // 7a-ii. Upstairs Escape Archway (`<`) near entryRoom (used in 15-Floor Ascent & Abyss Return Rift!)
  const upX = entryRoom.centerX - tileSize * 0.85;
  const upZ = entryRoom.centerZ - tileSize * 0.85;
  const upTile = getTile({ gridSize, tiles }, worldToGrid(upX, gridSize, tileSize), worldToGrid(upZ, gridSize, tileSize));
  const finalUpX = upTile && !upTile.solid ? upX : entryRoom.centerX;
  const finalUpZ = upTile && !upTile.solid ? upZ : entryRoom.centerZ;
  const upstairs: DownstairsNode | null =
    isAbyss || isFinalAscentFloor || depth > 1
      ? {
          roomId: entryRoom.id,
          roomName: isAbyss ? 'RETURN RIFT TO BATTLE VARGADA' : depth === 1 ? 'VAULT SURFACE EXIT' : `ASCENT TO FLOOR ${depth - 1}`,
          biome: entryRoom.biome,
          x: finalUpX,
          y: sampleFloorHeight({ gridSize, tileSize, tiles }, finalUpX, finalUpZ),
          z: finalUpZ,
        }
      : null;

  // 7a-iii. D:10 Abyssal Rift Gate! Entering on Floor D:10 transports the hero to The Shifting Abyss.
  let abyssGate: DownstairsNode | null = null;
  if (depth === 10 && !isAbyss && !isFinalAscentFloor) {
    const gxOff = stairsRoom.centerX + tileSize * 0.9;
    const gzOff = stairsRoom.centerZ;
    const gTile = getTile({ gridSize, tiles }, worldToGrid(gxOff, gridSize, tileSize), worldToGrid(gzOff, gridSize, tileSize));
    const agX = gTile && !gTile.solid ? gxOff : stairsRoom.centerX;
    const agZ = gTile && !gTile.solid ? gzOff : stairsRoom.centerZ;
    abyssGate = {
      roomId: stairsRoom.id,
      roomName: 'RIFT TO THE SHIFTING ABYSS',
      biome: 'abyss',
      x: agX,
      y: sampleFloorHeight({ gridSize, tileSize, tiles }, agX, agZ),
      z: agZ,
    };
  }

  // 7b. Designate 1 deep Guarded Treasure Vault + 2-3 Hidden Secret Vaults + 1 Hidden Subterranean Bazaar Vault!
  const vaultChests: DungeonVaultChest[] = [];
  const vaultCandidates = rooms
    .slice(1)
    .filter((r) => r.id !== stairsRoom.id && r.kind !== 'jumpVault' && r.kind !== 'pit' && r.w >= 4 && r.h >= 4)
    .sort((a, b) => b.depth - a.depth);
  const vaultRoom = vaultCandidates.find((r) => r.w >= 5 && r.h >= 5) ?? vaultCandidates[0] ?? null;
  const earlyVaultPool = [
    'ironBroadsword', 'warAxe', 'ironFlail', 'ironSpear', 'shortbow', 'arbalest',
    'chainMail', 'scaleMailFire', 'kiteShield', 'salletHelm', 'cloakEvasion', 'glovesSlaying', 'bootsRunning',
    'ringProtection', 'ringEvasion', 'ringProtectionFire', 'ringProtectionCold', 'ringPoisonResist', 'scrollEnchantWeapon', 'scrollEnchantArmour',
  ];
  const midVaultPool = [
    'claymore', 'quickBlade', 'stormExecutioner', 'drainingEveningstar', 'glaiveOfReach', 'plateOfMight',
    'plateCuisses', 'greavesOfAsh', 'spellweaverWraps', 'bootsArcaneStride', 'bootsPurity', 'towerShield',
    'ringSlaying', 'ringWillpower', 'amuletRegeneration', 'scrollBrandWeapon', 'scrollEnchantWeapon', 'scrollEnchantArmour',
  ];
  const pickDepthGatedVaultItem = (allowRelicChance: number): string => {
    if (depth <= 2) {
      return earlyVaultPool[Math.floor(rng() * earlyVaultPool.length)];
    }
    if (depth <= 5) {
      if (depth >= 4 && rng() < 0.22) {
        return RARE_DRAGON_DEMONIC_POOL[Math.floor(rng() * RARE_DRAGON_DEMONIC_POOL.length)];
      }
      return midVaultPool[Math.floor(rng() * midVaultPool.length)];
    }
    if (depth <= 8) {
      if (depth >= 7 && rng() < allowRelicChance * 0.4) {
        return ABSURD_RELIC_POOL[Math.floor(rng() * ABSURD_RELIC_POOL.length)];
      }
      return RARE_DRAGON_DEMONIC_POOL[Math.floor(rng() * RARE_DRAGON_DEMONIC_POOL.length)];
    }
    if (rng() < allowRelicChance) {
      return ABSURD_RELIC_POOL[Math.floor(rng() * ABSURD_RELIC_POOL.length)];
    }
    return RARE_DRAGON_DEMONIC_POOL[Math.floor(rng() * RARE_DRAGON_DEMONIC_POOL.length)];
  };

  if (vaultRoom) {
    vaultRoom.kind = 'treasureVault';
    vaultRoom.name = 'GUARDED TREASURE VAULT';
    const ultraItemId = pickDepthGatedVaultItem(0.35);
    const vy = sampleFloorHeight({ gridSize, tileSize, tiles }, vaultRoom.centerX, vaultRoom.centerZ);
    vaultChests.push({
      id: `vault_${seed}_${depth}_0`,
      roomId: vaultRoom.id,
      x: vaultRoom.centerX,
      y: vy,
      z: vaultRoom.centerZ,
      itemId: ultraItemId,
      goldReward: 180 + depth * 65,
      opened: false,
      isHidden: false,
      vaultLabel: 'GUARDED TREASURE VAULT',
    });
  }

  // Hidden Subterranean Bazaar Vault (rare, curated, and steeply priced — never cheap!)
  let bazaarVault: DungeonBazaarVault | null = null;
  const bazaarCandidates = vaultCandidates.filter((r) => r.id !== vaultRoom?.id && r.w >= 4 && r.h >= 4);
  const bazaarRoom = rng() < 0.62 ? (bazaarCandidates[0] ?? null) : null;
  if (bazaarRoom) {
    bazaarRoom.kind = 'bazaarVault';
    bazaarRoom.name = 'HIDDEN BAZAAR VAULT';
    // Give the subterranean bazaar an unmistakable warm crimson-and-flagstone market floor & cloister walls!
    for (let gz = bazaarRoom.z; gz < bazaarRoom.z + bazaarRoom.h; gz++) {
      for (let gx = bazaarRoom.x; gx < bazaarRoom.x + bazaarRoom.w; gx++) {
        const bt = getTile({ gridSize, tiles }, gx, gz);
        if (bt && !bt.solid && !bt.isPlatform) {
          bt.floorStyle = (gx + gz) % 2 === 0 ? 'crimson_sanctuary' : 'flagstone';
          bt.wallStyle = 'crimson_sanctuary';
        }
      }
    }
    const by = sampleFloorHeight({ gridSize, tileSize, tiles }, bazaarRoom.centerX, bazaarRoom.centerZ);
    const bazaarKeepers = [
      'Broker Vesper-Nine',
      'Kallix’s Cut-Up Clerk',
      'Salt-Glass Auctioneer',
      'The Slotless Pawnmaster',
    ];
    const keeperName = bazaarKeepers[Math.floor(rng() * bazaarKeepers.length)];
    const stock: ShopStockItem[] = [];
    const usedIds = new Set<string>();
    const rareBazaarPool = [
      'plateOfMight',
      'plateCuisses',
      'greavesOfAsh',
      'spellweaverWraps',
      'bootsArcaneStride',
      'bootsPurity',
      'claymore',
      'quickBlade',
      'stormExecutioner',
      'drainingEveningstar',
      'glaiveOfReach',
      'arbalest',
      'towerShield',
      'ringSlaying',
      'ringWillpower',
      'tomeFireStorm',
      'tomeChainLightning',
      'scrollEnchantWeapon',
      'scrollEnchantArmour',
      'potionHealWounds',
    ];
    const addBazaarItem = (pool: readonly string[], markupMin: number, markupSpread: number) => {
      for (let tries = 0; tries < 14; tries++) {
        const pick = pool[Math.floor(rng() * pool.length)];
        if (!pick || usedIds.has(pick)) continue;
        usedIds.add(pick);
        const base = getItemBasePrice(pick);
        const mult = markupMin + rng() * markupSpread + depth * 0.05;
        const price = Math.max(180, Math.round((base * mult) / 50) * 50);
        stock.push({ itemId: pick, price, stock: 1 });
        return;
      }
    };
    // Depth-gated 4-item luxury auction: early floors offer Rare gear, mid floors Rare/Epic, deep floors Dragon/Relics
    addBazaarItem(depth <= 2 ? earlyVaultPool : rareBazaarPool, 1.35, 0.25);
    addBazaarItem(rareBazaarPool, 1.4, 0.3);
    addBazaarItem(depth >= 6 ? RARE_DRAGON_DEMONIC_POOL : midVaultPool, 1.55, 0.35);
    if (depth >= 9 && rng() < 0.45) {
      addBazaarItem(ABSURD_RELIC_POOL, 1.65, 0.35);
    } else if (depth >= 6) {
      addBazaarItem(RARE_DRAGON_DEMONIC_POOL, 1.5, 0.35);
    } else {
      addBazaarItem(midVaultPool, 1.45, 0.3);
    }

    bazaarVault = {
      roomId: bazaarRoom.id,
      keeperName,
      x: bazaarRoom.centerX,
      y: by,
      z: bazaarRoom.centerZ,
      stock,
      discovered: false,
    };
  }

  // 2-3 Hidden Secret Vaults tucked in remote rooms (awarding Dragon/Demonic/Absurd mythic loot!)
  const hiddenVaultLabels = [
    'SEALED CALENDAR CACHE',
    'SUNKEN MINRAUD RELIQUARY',
    'HIDDEN BOARD ROOM VAULT',
    'FORGOTTEN GLASS COFFER',
  ];
  const hiddenVaultRooms = bazaarCandidates.filter((r) => r.id !== bazaarRoom?.id).slice(0, 3);
  const hiddenCount = Math.min(hiddenVaultRooms.length, rng() < 0.55 ? 3 : 2);
  for (let hv = 0; hv < hiddenCount; hv++) {
    const hr = hiddenVaultRooms[hv];
    // Place hidden chests away from the 4 corner pillar tiles (x0+1,z0+1 etc.) on a clean interior wall-edge tile
    const candidateTiles: [number, number][] = [
      [hr.x + Math.floor(hr.w * 0.5), hr.z + 1],
      [hr.x + 1, hr.z + Math.floor(hr.h * 0.5)],
      [hr.x + hr.w - 2, hr.z + Math.floor(hr.h * 0.5)],
      [hr.x + Math.floor(hr.w * 0.5), hr.z + hr.h - 2],
      [hr.x + Math.floor(hr.w * 0.5), hr.z + Math.floor(hr.h * 0.5)],
    ];
    let pickGx = hr.x + Math.floor(hr.w * 0.5);
    let pickGz = hr.z + Math.floor(hr.h * 0.5);
    for (const [cgx, cgz] of candidateTiles) {
      const ct = getTile({ gridSize, tiles }, cgx, cgz);
      if (ct && !ct.solid && !ct.isPlatform && ct.floorStyle !== 'lava') {
        pickGx = cgx;
        pickGz = cgz;
        break;
      }
    }
    const hx = gridToWorldCenter(pickGx, gridSize, tileSize);
    const hz = gridToWorldCenter(pickGz, gridSize, tileSize);
    const hy = sampleFloorHeight({ gridSize, tileSize, tiles }, hx, hz);
    const isAbsurdRoll = hv === 0 && depth >= 9 && rng() < 0.42;
    const itemId = isAbsurdRoll
      ? ABSURD_RELIC_POOL[Math.floor(rng() * ABSURD_RELIC_POOL.length)]
      : pickDepthGatedVaultItem(hv === 0 ? 0.28 : 0.12);
    vaultChests.push({
      id: `hidden_vault_${seed}_${depth}_${hv}`,
      roomId: hr.id,
      x: hx,
      y: hy,
      z: hz,
      itemId,
      goldReward: 140 + depth * 55 + (isAbsurdRoll ? 90 : 0),
      opened: false,
      isHidden: true,
      vaultLabel: hiddenVaultLabels[(hv + Math.floor(rng() * hiddenVaultLabels.length)) % hiddenVaultLabels.length],
    });
  }

  // 7b-ii. Mysterious Hidden Cult Sanctum (occasional eerie ritual circle in caves, crypts, swamps & ruins!)
  let cultSanctum: DungeonCultSanctum | null = null;
  let cultRoom: DungeonRoom | null = null;
  const cultChance =
    primaryBiome === 'caves' ||
    primaryBiome === 'crypt' ||
    primaryBiome === 'swamp' ||
    primaryBiome === 'red_night' ||
    primaryBiome === 'bone'
      ? 0.56
      : 0.36;
  const cultCandidates = rooms
    .slice(1)
    .filter(
      (r) =>
        r.id !== stairsRoom.id &&
        r.id !== vaultRoom?.id &&
        r.id !== bazaarRoom?.id &&
        r.kind !== 'jumpVault' &&
        r.kind !== 'pit' &&
        r.w >= 4 &&
        r.h >= 4,
    )
    .sort((a, b) => (b.w * b.h - a.w * a.h) || (b.depth - a.depth));
  if ((options?.forceCult || rng() < cultChance) && cultCandidates.length > 0) {
    cultRoom = cultCandidates.find((r) => r.w >= 5 && r.h >= 5) ?? cultCandidates[0];
    const preset = CULT_SANCTUM_PRESETS[Math.floor(rng() * CULT_SANCTUM_PRESETS.length)];
    cultRoom.name = `CULT SANCTUM — ${preset.cultName.toUpperCase()}`;
    const cy = sampleFloorHeight({ gridSize, tileSize, tiles }, cultRoom.centerX, cultRoom.centerZ);
    cultSanctum = {
      roomId: cultRoom.id,
      cultName: preset.cultName,
      idolTitle: preset.idolTitle,
      omenText: preset.omenText,
      chantFragment: preset.chantFragment,
      x: cultRoom.centerX,
      y: cy,
      z: cultRoom.centerZ,
      radius: 2.8,
      discovered: false,
      inspected: false,
      offeringMade: false,
      desecrated: false,
    };
  }

  // 7c. Place Interactive Daggerfall Doors across 1-tile & 2-tile-wide room thresholds (abundant in Castles, Crypts & Vaults!)
  const doors: DungeonDoor[] = [];
  const doorCoordSet = new Set<string>();
  const doorDensity =
    primaryBiome === 'castle' || primaryBiome === 'bone' || primaryBiome === 'crypt' || primaryBiome === 'crimson_sanctuary'
      ? 0.78
      : primaryBiome === 'red_night' || primaryBiome === 'marble' || primaryBiome === 'rust' || primaryBiome === 'obsidian_citadel'
        ? 0.48
        : primaryBiome === 'forest' || primaryBiome === 'amber_dunes' || primaryBiome === 'petrified_grove' || primaryBiome === 'salt_flats'
          ? 0.1
          : 0.24;

  const hasNearbyDoor = (gx: number, gz: number): boolean => {
    for (let dz = -2; dz <= 2; dz++) {
      for (let dx = -2; dx <= 2; dx++) {
        if (doorCoordSet.has(`${gx + dx},${gz + dz}`)) return true;
      }
    }
    return false;
  };

  for (let gz = 2; gz < gridSize - 4 && doors.length < 30; gz++) {
    for (let gx = 2; gx < gridSize - 4 && doors.length < 30; gx++) {
      const t = tiles[gz * gridSize + gx];
      if (!t || t.solid || t.roomId >= 0 || t.rampDir || t.isPlatform) continue;
      if (hasNearbyDoor(gx, gz)) continue;

      const nT = tiles[(gz - 1) * gridSize + gx];
      const sT = tiles[(gz + 1) * gridSize + gx];
      const wT = tiles[gz * gridSize + (gx - 1)];
      const eT = tiles[gz * gridSize + (gx + 1)];
      const e2T = tiles[gz * gridSize + (gx + 2)];
      const e3T = tiles[gz * gridSize + (gx + 3)];
      const s2T = tiles[(gz + 2) * gridSize + gx];
      const s3T = tiles[(gz + 3) * gridSize + gx];

      const singleHoriz = Boolean(wT?.solid && eT?.solid && nT && !nT.solid && sT && !sT.solid);
      const singleVert = Boolean(nT?.solid && sT?.solid && wT && !wT.solid && eT && !eT.solid);
      const doubleHoriz = Boolean(
        wT?.solid &&
          eT &&
          !eT.solid &&
          eT.roomId < 0 &&
          !eT.rampDir &&
          !eT.isPlatform &&
          e2T?.solid &&
          nT &&
          !nT.solid &&
          sT &&
          !sT.solid,
      );
      const doubleVert = Boolean(
        nT?.solid &&
          sT &&
          !sT.solid &&
          sT.roomId < 0 &&
          !sT.rampDir &&
          !sT.isPlatform &&
          s2T?.solid &&
          wT &&
          !wT.solid &&
          eT &&
          !eT.solid,
      );
      const tripleHoriz = Boolean(
        wT?.solid &&
          eT &&
          !eT.solid &&
          eT.roomId < 0 &&
          !eT.rampDir &&
          !eT.isPlatform &&
          e2T &&
          !e2T.solid &&
          e2T.roomId < 0 &&
          !e2T.rampDir &&
          !e2T.isPlatform &&
          e3T?.solid &&
          nT &&
          !nT.solid &&
          sT &&
          !sT.solid,
      );
      const tripleVert = Boolean(
        nT?.solid &&
          sT &&
          !sT.solid &&
          sT.roomId < 0 &&
          !sT.rampDir &&
          !sT.isPlatform &&
          s2T &&
          !s2T.solid &&
          s2T.roomId < 0 &&
          !s2T.rampDir &&
          !s2T.isPlatform &&
          s3T?.solid &&
          wT &&
          !wT.solid &&
          eT &&
          !eT.solid,
      );

      if (!singleHoriz && !singleVert && !doubleHoriz && !doubleVert && !tripleHoriz && !tripleVert) continue;

      const touchesRoom =
        (nT && nT.roomId >= 0) ||
        (sT && sT.roomId >= 0) ||
        (wT && wT.roomId >= 0) ||
        (eT && eT.roomId >= 0) ||
        ((doubleHoriz || tripleHoriz) &&
          ((tiles[(gz - 1) * gridSize + (gx + 1)]?.roomId ?? -1) >= 0 ||
            (tiles[(gz + 1) * gridSize + (gx + 1)]?.roomId ?? -1) >= 0)) ||
        ((doubleVert || tripleVert) &&
          ((tiles[(gz + 1) * gridSize + (gx - 1)]?.roomId ?? -1) >= 0 ||
            (tiles[(gz + 1) * gridSize + (gx + 1)]?.roomId ?? -1) >= 0));
      if (!touchesRoom) continue;

      const touchesVault =
        vaultRoom != null &&
        ((nT && nT.roomId === vaultRoom.id) ||
          (sT && sT.roomId === vaultRoom.id) ||
          (wT && wT.roomId === vaultRoom.id) ||
          (eT && eT.roomId === vaultRoom.id) ||
          ((doubleHoriz || tripleHoriz) &&
            (tiles[(gz - 1) * gridSize + (gx + 1)]?.roomId === vaultRoom.id ||
              tiles[(gz + 1) * gridSize + (gx + 1)]?.roomId === vaultRoom.id)) ||
          ((doubleVert || tripleVert) &&
            (tiles[(gz + 1) * gridSize + (gx - 1)]?.roomId === vaultRoom.id ||
              tiles[(gz + 1) * gridSize + (gx + 1)]?.roomId === vaultRoom.id)));

      if (!touchesVault && rng() > doorDensity) continue;

      const axis: 'EW' | 'NS' = singleHoriz || doubleHoriz || tripleHoriz ? 'EW' : 'NS';
      const pushDoorLeaf = (dgx: number, dgz: number, elev: number) => {
        doorCoordSet.add(`${dgx},${dgz}`);
        doors.push({
          id: `door_${seed}_${depth}_${doors.length}`,
          gx: dgx,
          gz: dgz,
          x: gridToWorldCenter(dgx, gridSize, tileSize),
          y: elev,
          z: gridToWorldCenter(dgz, gridSize, tileSize),
          axis,
          open: false,
          isVaultDoor: touchesVault,
        });
      };

      pushDoorLeaf(gx, gz, t.elevation);
      if ((doubleHoriz || tripleHoriz) && eT) {
        pushDoorLeaf(gx + 1, gz, eT.elevation);
      }
      if (tripleHoriz && e2T) {
        pushDoorLeaf(gx + 2, gz, e2T.elevation);
      }
      if ((doubleVert || tripleVert) && sT) {
        pushDoorLeaf(gx, gz + 1, sT.elevation);
      }
      if (tripleVert && s2T) {
        pushDoorLeaf(gx, gz + 2, s2T.elevation);
      }
    }
  }

  // 8. Sculpt Diverse Tactical Room Topographies + Bespoke Cover Pillars/Parapets!
  // Room perimeter border rings stay 100% flush with corridor doorways (zero jagged corridor seams),
  // while room interiors feature 10 distinct walkable tactical landforms for high-ground, chokes, cover & kiting!
  const pillars: PillarCollider[] = [];
  const trenchFloorForBiome = (b: DungeonBiome): FloorStyle => {
    if (b === 'volcano' || b === 'red_night' || b === 'obsidian_citadel') return 'lava';
    if (b === 'swamp' || b === 'mire' || b === 'fungal_grotto') return 'mire';
    if (b === 'sunken_ruins') return 'sunken_ruins';
    if (b === 'ice') return 'ice';
    if (b === 'forest' || b === 'petrified_grove') return b;
    if (b === 'amber_dunes' || b === 'basalt_columns' || b === 'crystal_caverns') return b;
    return 'flagstone';
  };
  const bridgeFloorForBiome = (b: DungeonBiome): FloorStyle => {
    if (b === 'swamp' || b === 'mire' || b === 'forest' || b === 'sunken_ruins' || b === 'petrified_grove') return 'boardwalk';
    if (b === 'marble') return 'marble';
    if (b === 'bone') return 'bone';
    if (b === 'crimson_sanctuary') return 'crimson_sanctuary';
    if (b === 'amber_dunes') return 'amber_dunes';
    if (b === 'basalt_columns') return 'basalt_columns';
    return 'flagstone';
  };

  const setFlatTile = (
    gx: number,
    gz: number,
    y: number,
    role: DungeonTile['topographyRole'],
    floorStyle?: FloorStyle,
  ) => {
    const t = getTile({ gridSize, tiles }, gx, gz);
    if (!t || t.solid) return;
    t.elevation = y;
    t.pitFloorY = y;
    t.rampDir = null;
    t.rampLowY = y;
    t.rampHighY = y;
    t.cornerHeights = { nw: y, ne: y, sw: y, se: y };
    t.isPlatform = false;
    t.isChasm = false;
    t.topographyRole = role;
    t.ceilingY = Math.max(t.ceilingY, y + CORRIDOR_CEILING_OFFSET);
    if (floorStyle) t.floorStyle = floorStyle;
  };

  const setSlopeTile = (
    gx: number,
    gz: number,
    lowY: number,
    highY: number,
    dir: CardinalDir,
    floorStyle?: FloorStyle,
  ) => {
    const t = getTile({ gridSize, tiles }, gx, gz);
    if (!t || t.solid) return;
    const nw = dir === 'N' || dir === 'W' ? highY : lowY;
    const ne = dir === 'N' || dir === 'E' ? highY : lowY;
    const sw = dir === 'S' || dir === 'W' ? highY : lowY;
    const se = dir === 'S' || dir === 'E' ? highY : lowY;
    t.cornerHeights = { nw, ne, sw, se };
    t.rampDir = dir;
    t.rampLowY = Math.min(lowY, highY);
    t.rampHighY = Math.max(lowY, highY);
    t.elevation = (lowY + highY) * 0.5;
    t.pitFloorY = t.rampLowY;
    t.isPlatform = false;
    t.isChasm = false;
    t.topographyRole = 'ramp';
    t.ceilingY = Math.max(t.ceilingY, t.rampHighY + CORRIDOR_CEILING_OFFSET);
    if (floorStyle) t.floorStyle = floorStyle;
  };

  const addCoverPillar = (
    r: DungeonRoom,
    gx: number,
    gz: number,
    style: 'column' | 'parapet' | 'obelisk' = 'column',
  ) => {
    const t = getTile({ gridSize, tiles }, gx, gz);
    if (!t || t.solid || t.rampDir) return;
    const px = gridToWorldCenter(gx, gridSize, tileSize);
    const pz = gridToWorldCenter(gz, gridSize, tileSize);
    if (Math.hypot(px - downstairs.x, pz - downstairs.z) < 3.0) return;
    if (upstairs && Math.hypot(px - upstairs.x, pz - upstairs.z) < 2.6) return;
    if (abyssGate && Math.hypot(px - abyssGate.x, pz - abyssGate.z) < 2.6) return;
    if (bazaarVault && Math.hypot(px - bazaarVault.x, pz - bazaarVault.z) < 2.8) return;
    if (cultSanctum && Math.hypot(px - cultSanctum.x, pz - cultSanctum.z) < 3.2) return;
    if (vaultChests.some((vc) => Math.hypot(px - vc.x, pz - vc.z) < 4.2)) return;
    if (pillars.some((p) => Math.hypot(p.x - px, p.z - pz) < 2.2)) return;

    const fy = sampleFloorHeight({ gridSize, tileSize, tiles }, px, pz);
    const colCeil = r.openSky ? fy + 5.8 + rng() * 3.0 : Math.max(r.ceilingY, fy + 5.2);
    pillars.push({
      x: px,
      z: pz,
      radius: style === 'parapet' ? 0.88 : style === 'obelisk' ? 0.64 : 0.78,
      floorY: fy,
      ceilingY: colCeil,
      biome: r.biome,
      ruined: r.openSky,
      style,
    });
  };

  const TOPOGRAPHY_POOL: RoomTopography[] = [
    'tieredGallery',
    'sunkenArena',
    'chokeBridge',
    'islandBastion',
    'pillaredColonnade',
    'steppedTerrace',
    'splitOverlook',
    'monolithCrossroads',
    'rollingTerrain',
    'fortifiedGatehouse',
  ];
  const organicBiome =
    primaryBiome === 'caves' ||
    primaryBiome === 'forest' ||
    primaryBiome === 'swamp' ||
    primaryBiome === 'ice' ||
    primaryBiome === 'salt_flats' ||
    primaryBiome === 'fungal_grotto' ||
    primaryBiome === 'mire' ||
    primaryBiome === 'amber_dunes' ||
    primaryBiome === 'basalt_columns' ||
    primaryBiome === 'petrified_grove' ||
    primaryBiome === 'crystal_caverns';

  const recentTopos: RoomTopography[] = [];
  const pickTopographyForRoom = (r: DungeonRoom): RoomTopography => {
    const isSpecialCenter =
      r.id === stairsRoom.id ||
      r.id === vaultRoom?.id ||
      r.id === bazaarRoom?.id ||
      r.id === cultRoom?.id;
    if (r.w < 5 || r.h < 5) return 'flat';
    if (r.id === 0) {
      return r.topography ?? 'fortifiedGatehouse';
    }
    if (isSpecialCenter) {
      // Keep center cleanly accessible & dramatic for Stairs / Vault / Bazaar / Cult Sanctum!
      const safeSpecial: RoomTopography[] = ['pillaredColonnade', 'steppedTerrace', 'fortifiedGatehouse', 'rollingTerrain'];
      return safeSpecial[(r.id + Math.floor(rng() * safeSpecial.length)) % safeSpecial.length];
    }
    if (r.topography && r.topography !== 'flat') {
      if ((r.topography === 'tieredGallery' || r.topography === 'sunkenArena' || r.topography === 'islandBastion') && (r.w < 6 || r.h < 6)) {
        return 'steppedTerrace';
      }
      return r.topography;
    }

    const eligible = TOPOGRAPHY_POOL.filter((topo) => {
      if ((topo === 'tieredGallery' || topo === 'sunkenArena' || topo === 'islandBastion') && (r.w < 6 || r.h < 6)) {
        return false;
      }
      if (topo === 'splitOverlook' && r.w < 6 && r.h < 6) return false;
      return true;
    });
    // Prefer topographies not used in the last 3 rooms so every chamber feels fresh!
    const fresh = eligible.filter((t) => !recentTopos.slice(-3).includes(t));
    const pool = fresh.length > 0 ? fresh : eligible;
    if (organicBiome && rng() < 0.28 && pool.includes('rollingTerrain')) {
      return 'rollingTerrain';
    }
    return pool[Math.floor(rng() * pool.length)] ?? 'steppedTerrace';
  };

  for (const r of rooms) {
    const topo = pickTopographyForRoom(r);
    r.topography = topo;
    if (topo !== 'flat') recentTopos.push(topo);

    const E = r.elevation;
    const x0 = r.x;
    const x1 = r.x + r.w - 1;
    const z0 = r.z;
    const z1 = r.z + r.h - 1;
    const midX = r.x + Math.floor(r.w / 2);
    const midZ = r.z + Math.floor(r.h / 2);
    const trenchStyle = trenchFloorForBiome(r.biome);
    const bridgeStyle = bridgeFloorForBiome(r.biome);

    if (topo === 'tieredGallery' && r.w >= 6 && r.h >= 6) {
      // Twin opposing elevated flanking balconies (+1.18m) with smooth walkable end ramps & parapet cover!
      const balcY = E + 1.18;
      const horizBalc = r.w >= r.h;
      if (horizBalc) {
        // Balconies along inner West (x0+1) and East (x1-1) flanks; ramps at North (z0+1) and South (z1-2)
        for (let gz = z0 + 1; gz <= z1 - 1; gz++) {
          for (const bx of [x0 + 1, x1 - 1]) {
            if (gz === z0 + 1) {
              setSlopeTile(bx, gz, E, balcY, 'S', bridgeStyle);
            } else if (gz === z1 - 1) {
              setSlopeTile(bx, gz, E, balcY, 'N', bridgeStyle);
            } else {
              setFlatTile(bx, gz, balcY, 'balcony', bridgeStyle);
            }
          }
        }
        addCoverPillar(r, x0 + 1, midZ, 'parapet');
        addCoverPillar(r, x1 - 1, midZ, 'parapet');
        platformLootSpots.push({
          x: gridToWorldCenter(x1 - 1, gridSize, tileSize),
          y: balcY,
          z: gridToWorldCenter(z0 + 2, gridSize, tileSize),
        });
      } else {
        for (let gx = x0 + 1; gx <= x1 - 1; gx++) {
          for (const bz of [z0 + 1, z1 - 1]) {
            if (gx === x0 + 1) {
              setSlopeTile(gx, bz, E, balcY, 'E', bridgeStyle);
            } else if (gx === x1 - 1) {
              setSlopeTile(gx, bz, E, balcY, 'W', bridgeStyle);
            } else {
              setFlatTile(gx, bz, balcY, 'balcony', bridgeStyle);
            }
          }
        }
        addCoverPillar(r, midX, z0 + 1, 'parapet');
        addCoverPillar(r, midX, z1 - 1, 'parapet');
        platformLootSpots.push({
          x: gridToWorldCenter(x0 + 2, gridSize, tileSize),
          y: balcY,
          z: gridToWorldCenter(z0 + 1, gridSize, tileSize),
        });
      }
    } else if (topo === 'sunkenArena' && r.w >= 6 && r.h >= 6) {
      // Broad shallow sunken combat amphitheater (-0.58m — seamlessly step-climbable in all directions, ZERO stuck enemies!)
      const bowlY = E - 0.58;
      for (let gz = z0 + 2; gz <= z1 - 2; gz++) {
        for (let gx = x0 + 2; gx <= x1 - 2; gx++) {
          setFlatTile(gx, gz, bowlY, 'trench', r.biome === 'swamp' ? 'mire' : 'flagstone');
        }
      }
      // 4 broad cardinal ramps connecting rim (E) smoothly into the arena floor
      setSlopeTile(midX, z0 + 1, bowlY, E, 'N', bridgeStyle);
      setSlopeTile(midX, z1 - 1, bowlY, E, 'S', bridgeStyle);
      setSlopeTile(x0 + 1, midZ, bowlY, E, 'W', bridgeStyle);
      setSlopeTile(x1 - 1, midZ, bowlY, E, 'E', bridgeStyle);
      addCoverPillar(r, x0 + 1, z0 + 1, 'column');
      addCoverPillar(r, x1 - 1, z0 + 1, 'column');
      addCoverPillar(r, x0 + 1, z1 - 1, 'column');
      addCoverPillar(r, x1 - 1, z1 - 1, 'column');
    } else if (topo === 'chokeBridge' && r.w >= 5 && r.h >= 5) {
      // Broad sweeping causeway (2–3 tiles wide) over a shallow navigable basin (-0.56m <= MAX_STEP_UP so nothing ever gets trapped!)
      const basinY = E - 0.56;
      const splitNS = r.h >= r.w;
      if (splitNS) {
        const zStart = r.h >= 6 ? midZ - 1 : midZ;
        const zEnd = midZ;
        for (let gz = zStart; gz <= zEnd; gz++) {
          for (let gx = x0 + 1; gx <= x1 - 1; gx++) {
            const onBroadCauseway = Math.abs(gx - midX) <= 1;
            if (onBroadCauseway) {
              setFlatTile(gx, gz, E, 'bridge', bridgeStyle);
            } else if (gx === x0 + 1 || gx === x1 - 1) {
              setSlopeTile(gx, gz, basinY, E, gz === zStart ? 'N' : 'S', bridgeStyle);
            } else {
              setFlatTile(gx, gz, basinY, 'trench', trenchStyle);
            }
          }
        }
      } else {
        const xStart = r.w >= 6 ? midX - 1 : midX;
        const xEnd = midX;
        for (let gx = xStart; gx <= xEnd; gx++) {
          for (let gz = z0 + 1; gz <= z1 - 1; gz++) {
            const onBroadCauseway = Math.abs(gz - midZ) <= 1;
            if (onBroadCauseway) {
              setFlatTile(gx, gz, E, 'bridge', bridgeStyle);
            } else if (gz === z0 + 1 || gz === z1 - 1) {
              setSlopeTile(gx, gz, basinY, E, gx === xStart ? 'W' : 'E', bridgeStyle);
            } else {
              setFlatTile(gx, gz, basinY, 'trench', trenchStyle);
            }
          }
        }
      }
    } else if (topo === 'islandBastion' && r.w >= 6 && r.h >= 6) {
      // Broad raised citadel dais (+0.48m) encircled by a shallow wadeable channel (-0.54m) with wide cardinal bridges — zero pit-cheesing!
      const moatY = E - 0.54;
      const daisY = E + 0.48;
      for (let gz = z0 + 1; gz <= z1 - 1; gz++) {
        for (let gx = x0 + 1; gx <= x1 - 1; gx++) {
          const onMoatRing = gx === x0 + 1 || gx === x1 - 1 || gz === z0 + 1 || gz === z1 - 1;
          if (onMoatRing) {
            const isBridge = Math.abs(gx - midX) <= 1 || Math.abs(gz - midZ) <= 1;
            if (isBridge) {
              setFlatTile(gx, gz, E, 'bridge', bridgeStyle);
            } else {
              setFlatTile(gx, gz, moatY, 'trench', trenchStyle);
            }
          } else {
            setFlatTile(gx, gz, daisY, 'dais', bridgeStyle);
          }
        }
      }
      if (r.w >= 7 && r.h >= 7) {
        addCoverPillar(r, x0 + 2, z0 + 2, 'obelisk');
        addCoverPillar(r, x1 - 2, z1 - 2, 'obelisk');
      }
      platformLootSpots.push({
        x: gridToWorldCenter(midX, gridSize, tileSize),
        y: daisY,
        z: gridToWorldCenter(midZ, gridSize, tileSize),
      });
    } else if (topo === 'pillaredColonnade' && r.w >= 5 && r.h >= 5) {
      // Grand colonnaded hall with raised central nave (+0.50m walkable) & twin sight-breaking column rows!
      const naveY = E + 0.5;
      const runNS = r.h >= r.w;
      if (runNS) {
        for (let gz = z0 + 1; gz <= z1 - 1; gz++) {
          setFlatTile(midX, gz, naveY, 'dais', bridgeStyle);
          if (r.w >= 7) setFlatTile(midX - 1, gz, naveY, 'dais', bridgeStyle);
        }
        for (let gz = z0 + 1; gz <= z1 - 1; gz += 2) {
          addCoverPillar(r, x0 + 1, gz, 'column');
          addCoverPillar(r, x1 - 1, gz, 'column');
        }
      } else {
        for (let gx = x0 + 1; gx <= x1 - 1; gx++) {
          setFlatTile(gx, midZ, naveY, 'dais', bridgeStyle);
          if (r.h >= 7) setFlatTile(gx, midZ - 1, naveY, 'dais', bridgeStyle);
        }
        for (let gx = x0 + 1; gx <= x1 - 1; gx += 2) {
          addCoverPillar(r, gx, z0 + 1, 'column');
          addCoverPillar(r, gx, z1 - 1, 'column');
        }
      }
    } else if (topo === 'steppedTerrace' && r.w >= 5 && r.h >= 5) {
      // Multi-tier walkable terrace steps (each riser 0.52m <= MAX_STEP_UP = 0.72m) for downhill/uphill gunnery & melee!
      const stepDelta = 0.52;
      const axisNS = rng() < 0.5;
      const reverseDir = rng() < 0.5;
      if (axisNS) {
        const innerLen = r.h - 2;
        for (let gz = z0 + 1; gz <= z1 - 1; gz++) {
          const rawStep = reverseDir ? z1 - 1 - gz : gz - (z0 + 1);
          // Rise up to middle/far terrace then stay walkable back to the perimeter border!
          const tier = Math.min(2, Math.min(rawStep + 1, innerLen - rawStep));
          const ty = E + tier * stepDelta;
          for (let gx = x0 + 1; gx <= x1 - 1; gx++) {
            setFlatTile(gx, gz, ty, 'terrace', tier >= 2 ? bridgeStyle : undefined);
          }
        }
      } else {
        const innerLen = r.w - 2;
        for (let gx = x0 + 1; gx <= x1 - 1; gx++) {
          const rawStep = reverseDir ? x1 - 1 - gx : gx - (x0 + 1);
          const tier = Math.min(2, Math.min(rawStep + 1, innerLen - rawStep));
          const ty = E + tier * stepDelta;
          for (let gz = z0 + 1; gz <= z1 - 1; gz++) {
            setFlatTile(gx, gz, ty, 'terrace', tier >= 2 ? bridgeStyle : undefined);
          }
        }
      }
      addCoverPillar(r, x0 + 1, z0 + 1, 'parapet');
      addCoverPillar(r, x1 - 1, z1 - 1, 'parapet');
    } else if (topo === 'splitOverlook' && (r.w >= 6 || r.h >= 6)) {
      // Elevated sniper/caster overlook deck (+1.12m) covering half the room with a smooth walkable ramp!
      const highY = E + 1.12;
      if (r.w >= r.h) {
        const splitX = midX;
        for (let gz = z0 + 1; gz <= z1 - 1; gz++) {
          for (let gx = splitX; gx <= x1 - 1; gx++) {
            if (gx === splitX && (gz === z0 + 1 || gz === z1 - 1)) {
              setSlopeTile(gx, gz, E, highY, 'E', bridgeStyle);
            } else if (gx > splitX) {
              setFlatTile(gx, gz, highY, 'balcony', bridgeStyle);
            } else {
              setFlatTile(gx, gz, E + 0.54, 'terrace', bridgeStyle);
            }
          }
        }
        addCoverPillar(r, splitX, midZ, 'parapet');
        platformLootSpots.push({
          x: gridToWorldCenter(x1 - 1, gridSize, tileSize),
          y: highY,
          z: gridToWorldCenter(midZ, gridSize, tileSize),
        });
      } else {
        const splitZ = midZ;
        for (let gx = x0 + 1; gx <= x1 - 1; gx++) {
          for (let gz = splitZ; gz <= z1 - 1; gz++) {
            if (gz === splitZ && (gx === x0 + 1 || gx === x1 - 1)) {
              setSlopeTile(gx, gz, E, highY, 'S', bridgeStyle);
            } else if (gz > splitZ) {
              setFlatTile(gx, gz, highY, 'balcony', bridgeStyle);
            } else {
              setFlatTile(gx, gz, E + 0.54, 'terrace', bridgeStyle);
            }
          }
        }
        addCoverPillar(r, midX, splitZ, 'parapet');
        platformLootSpots.push({
          x: gridToWorldCenter(midX, gridSize, tileSize),
          y: highY,
          z: gridToWorldCenter(z1 - 1, gridSize, tileSize),
        });
      }
    } else if (topo === 'monolithCrossroads' && r.w >= 5 && r.h >= 5) {
      // Classic DCSS tactical pillar-dancing arena: solid sight-blocking central stone monolith + 4 flanking lanes!
      const blockW = r.w >= 7 ? 2 : 1;
      const blockH = r.h >= 7 ? 2 : 1;
      const bx0 = r.x + Math.floor((r.w - blockW) / 2);
      const bz0 = r.z + Math.floor((r.h - blockH) / 2);
      for (let gz = bz0; gz < bz0 + blockH; gz++) {
        for (let gx = bx0; gx < bx0 + blockW; gx++) {
          const mt = getTile({ gridSize, tiles }, gx, gz);
          if (mt) {
            mt.solid = true;
            mt.roomId = -1;
            mt.wallStyle = r.biome;
          }
        }
      }
      // Subtle raised flanking apron in the 4 outer corners (+0.45m walkable)
      for (const [cx, cz] of [
        [x0 + 1, z0 + 1],
        [x1 - 1, z0 + 1],
        [x0 + 1, z1 - 1],
        [x1 - 1, z1 - 1],
      ]) {
        setFlatTile(cx, cz, E + 0.45, 'terrace', bridgeStyle);
      }
    } else if (topo === 'rollingTerrain' && r.w >= 5 && r.h >= 5) {
      // Organic continuous rolling karst/hillside relief using shared vertex heights (zero abrupt seams at borders!)
      const phaseA = rng() * Math.PI * 2;
      const phaseB = rng() * Math.PI * 2;
      const amp = 0.82;
      const vertexHeight = (vx: number, vz: number): number => {
        // Envelope reaches 0 exactly on the inner boundary (x0+1, x1, z0+1, z1) so outer border tiles stay 100% seamless!
        const innerW = Math.max(1, r.w - 2);
        const innerH = Math.max(1, r.h - 2);
        const u = Math.max(0, Math.min(1, (vx - (x0 + 1)) / innerW));
        const v = Math.max(0, Math.min(1, (vz - (z0 + 1)) / innerH));
        const env = Math.sin(u * Math.PI) * Math.sin(v * Math.PI);
        const wave =
          Math.sin(u * Math.PI * 2.1 + phaseA) * 0.58 +
          Math.cos(v * Math.PI * 2.1 + phaseB) * 0.52 +
          Math.sin((u + v) * Math.PI * 1.8) * 0.32;
        return E + env * wave * amp;
      };
      for (let gz = z0; gz <= z1; gz++) {
        for (let gx = x0; gx <= x1; gx++) {
          const t = getTile({ gridSize, tiles }, gx, gz);
          if (!t || t.solid) continue;
          // Preserve exact harmonic corridor junction heights on the outermost perimeter tiles
          if (gx === x0 || gx === x1 || gz === z0 || gz === z1) continue;
          const nw = vertexHeight(gx, gz);
          const ne = vertexHeight(gx + 1, gz);
          const sw = vertexHeight(gx, gz + 1);
          const se = vertexHeight(gx + 1, gz + 1);
          const minH = Math.min(nw, ne, sw, se);
          const maxH = Math.max(nw, ne, sw, se);
          const avgH = (nw + ne + sw + se) * 0.25;
          t.cornerHeights = { nw, ne, sw, se };
          t.elevation = avgH;
          t.pitFloorY = minH;
          t.rampLowY = minH;
          t.rampHighY = maxH;
          t.rampDir = null;
          t.topographyRole = avgH > E + 0.25 ? 'ridge' : 'floor';
          t.ceilingY = Math.max(t.ceilingY, maxH + CORRIDOR_CEILING_OFFSET);
        }
      }
      addCoverPillar(r, x0 + 1, z0 + 1, 'obelisk');
      addCoverPillar(r, x1 - 1, z1 - 1, 'obelisk');
    } else if (topo === 'fortifiedGatehouse' && r.w >= 5 && r.h >= 5) {
      // Defensive kill-box with 4 walkable raised corner watch-bastions (+0.50m) & staggered cover pillars!
      const watchY = E + 0.5;
      for (const [cx, cz] of [
        [x0 + 1, z0 + 1],
        [x1 - 1, z0 + 1],
        [x0 + 1, z1 - 1],
        [x1 - 1, z1 - 1],
      ]) {
        setFlatTile(cx, cz, watchY, 'terrace', bridgeStyle);
      }
      if (r.id !== 0) {
        addCoverPillar(r, x0 + 1, z0 + 1, 'column');
        addCoverPillar(r, x1 - 1, z0 + 1, 'column');
        addCoverPillar(r, x0 + 1, z1 - 1, 'column');
        addCoverPillar(r, x1 - 1, z1 - 1, 'column');
      } else {
        // Keep southern spawn clear in Entry Gatehouse while framing a grand northern vista!
        addCoverPillar(r, x0 + 1, z0 + 1, 'column');
        addCoverPillar(r, x1 - 1, z0 + 1, 'column');
      }
    } else if (r.w >= 5 && r.h >= 5) {
      addCoverPillar(r, x0 + 1, z0 + 1, 'column');
      addCoverPillar(r, x1 - 1, z0 + 1, 'column');
      addCoverPillar(r, x0 + 1, z1 - 1, 'column');
      addCoverPillar(r, x1 - 1, z1 - 1, 'column');
    }
  }

  // Re-sample heights of special landmarks now that room topographies are sculpted!
  downstairs.y = sampleFloorHeight({ gridSize, tileSize, tiles }, downstairs.x, downstairs.z);
  if (upstairs) upstairs.y = sampleFloorHeight({ gridSize, tileSize, tiles }, upstairs.x, upstairs.z);
  if (abyssGate) abyssGate.y = sampleFloorHeight({ gridSize, tileSize, tiles }, abyssGate.x, abyssGate.z);
  // Guarantee NO chest ever spawns inside a solid monolith, lava tile, or within 4.2m of any pillar
  for (const vc of vaultChests) {
    const cgx = worldToGrid(vc.x, gridSize, tileSize);
    const cgz = worldToGrid(vc.z, gridSize, tileSize);
    const ct = getTile({ gridSize, tiles }, cgx, cgz);
    const needsRelocate =
      !ct ||
      ct.solid ||
      ct.floorStyle === 'lava' ||
      pillars.some((p) => Math.hypot(p.x - vc.x, p.z - vc.z) < 4.2);
    if (needsRelocate) {
      const hostRoom = rooms.find((r) => r.id === vc.roomId);
      if (hostRoom) {
        let bestX = vc.x;
        let bestZ = vc.z;
        let bestScore = -1;
        for (let gz = hostRoom.z; gz < hostRoom.z + hostRoom.h; gz++) {
          for (let gx = hostRoom.x; gx < hostRoom.x + hostRoom.w; gx++) {
            const tile = getTile({ gridSize, tiles }, gx, gz);
            if (!tile || tile.solid || tile.isPlatform || tile.floorStyle === 'lava') continue;
            const wx = gridToWorldCenter(gx, gridSize, tileSize);
            const wz = gridToWorldCenter(gz, gridSize, tileSize);
            let minPillarDist = 999;
            for (const p of pillars) {
              const d = Math.hypot(p.x - wx, p.z - wz);
              if (d < minPillarDist) minPillarDist = d;
            }
            if (minPillarDist > bestScore) {
              bestScore = minPillarDist;
              bestX = wx;
              bestZ = wz;
            }
          }
        }
        vc.x = bestX;
        vc.z = bestZ;
      }
    }
    vc.y = sampleFloorHeight({ gridSize, tileSize, tiles }, vc.x, vc.z);
  }
  // Final hard invariant: strip any pillar still within 4.2m of any chest
  for (let i = pillars.length - 1; i >= 0; i--) {
    const p = pillars[i];
    if (vaultChests.some((vc) => Math.hypot(p.x - vc.x, p.z - vc.z) < 4.2)) {
      pillars.splice(i, 1);
    }
  }
  if (bazaarVault) {
    bazaarVault.y = sampleFloorHeight({ gridSize, tileSize, tiles }, bazaarVault.x, bazaarVault.z);
  }
  if (cultSanctum) {
    cultSanctum.y = sampleFloorHeight({ gridSize, tileSize, tiles }, cultSanctum.x, cultSanctum.z);
  }

  // 9. Place Sparse Wall Braziers
  const braziers: BrazierNode[] = [];
  for (const r of rooms) {
    const wallCandidates: BrazierNode[] = [];
    const midX = Math.floor(r.x + r.w * 0.5);
    const midZ = Math.floor(r.z + r.h * 0.5);

    const tryBrazier = (gx: number, gz: number, nx: number, nz: number) => {
      const t = getTile({ gridSize, tiles }, gx, gz);
      const nb = getTile({ gridSize, tiles }, gx - nx, gz - nz);
      if (!t || t.solid || !nb || !nb.solid) return;
      const wx = gridToWorldCenter(gx, gridSize, tileSize) - nx * (tileSize * 0.44);
      const wz = gridToWorldCenter(gz, gridSize, tileSize) - nz * (tileSize * 0.44);
      wallCandidates.push({
        x: wx,
        y: t.elevation + 2.3,
        z: wz,
        normalX: nx,
        normalZ: nz,
        biome: r.biome,
      });
    };

    tryBrazier(midX, r.z, 0, 1);
    tryBrazier(midX, r.z + r.h - 1, 0, -1);
    tryBrazier(r.x, midZ, 1, 0);
    tryBrazier(r.x + r.w - 1, midZ, -1, 0);

    const maxPerRoom = r.id === 0 || r.kind === 'stairs' ? 3 : 2;
    for (let i = 0; i < Math.min(maxPerRoom, wallCandidates.length); i++) {
      braziers.push(wallCandidates[i]);
    }
  }

  // 10. Player Spawn (southern end of Entry Room facing north down an open clear vista)
  const spawnX = entryRoom.centerX;
  const spawnZ = gridToWorldCenter(entryRoom.z + entryRoom.h - 2, gridSize, tileSize);
  const spawnY = sampleFloorHeight({ gridSize, tileSize, tiles }, spawnX, spawnZ);
  const playerSpawn = { x: spawnX, y: spawnY, z: spawnZ, yaw: 0 };

  // 11. Place High-Value Loot on Jump Platforms + Rich Tide-Turning DCSS Floor Pickups
  const lootSpawns: LootSpawn[] = [];
  let nextLootId = 1;

  const itemSpawnQuantity = (itemId: string): number => {
    const def = getItemDef(itemId);
    if (def?.category === 'wand') return def.charges ?? 4;
    if (def?.category === 'throwable') return itemId === 'throwingStone' ? 5 : itemId === 'ironJavelin' ? 3 : 2;
    return 1;
  };

  // Reward jumping onto elevated platforms with solid tactical gear (NEVER ultra dragon/demonic items!)
  const rarePlatformPool = [
    'bootsJumping',
    'bootsRunning',
    'greavesOfAsh',
    'longbow',
    'arbalest',
    'blastedGreatbow',
    'ironSpear',
    'plagueKris',
    'ironFlail',
    'ashenKatana',
    'cathedralHalberd',
    'warhammerOfAsh',
    'cathedralZweihander',
    'salletHelm',
    'barbuteHelm',
    'kettleHelm',
    'plagueMask',
    'ironCageHelm',
    'boneVisor',
    'wingedGreathelm',
    'crownOfWill',
    'towerShield',
    'ashenAegis',
    'mantleOfSorrow',
    'gauntletsOfTheAbbey',
    'tomeBlink',
    'tomeFireball',
    'tomeChainLightning',
    'potionHealWounds',
    'potionHaste',
    'potionBrilliance',
    'scrollEnchantWeapon',
    'scrollEnchantArmour',
    'scrollBlink',
    'scrollAcquirement',
    'wandIceblast',
    'wandAcid',
    'ringWillpower',
    'ringOfTheDrowned',
    'ringSlaying',
    'ironJavelin',
    'alchemistBomb',
    'arrowBundle',
    'boltBundle',
  ].filter((id) => {
    if (isUltraLootItem(id)) return false;
    const def = ITEMS[id];
    const rar = def?.rarity ?? 'common';
    if (depth <= 2 && (rar === 'rare' || rar === 'epic' || rar === 'legendary' || rar === 'relic')) {
      return false;
    }
    return true;
  });
  const earlyPlatformFallback = ['bootsRunning', 'ironSpear', 'ironFlail', 'kettleHelm', 'salletHelm', 'potionHealWounds', 'potionHaste', 'scrollBlink', 'arrowBundle', 'boltBundle'];
  const activePlatformPool = rarePlatformPool.length > 0 ? rarePlatformPool : earlyPlatformFallback;
  for (const spot of platformLootSpots) {
    // Platforms reward tactical gear/consumables; rare gear is gated to deeper floors!
    let itemId =
      rng() < 0.14
        ? pickDepthTieredSpellbook(rng, depth, isAbyss)
        : activePlatformPool[Math.floor(rng() * activePlatformPool.length)];
    const rar = ITEMS[itemId]?.rarity ?? 'common';
    if ((!isAbyss && isUltraLootItem(itemId)) || (depth <= 4 && (rar === 'rare' || rar === 'epic' || rar === 'legendary') && rng() < 0.72)) {
      itemId = activePlatformPool[Math.floor(rng() * activePlatformPool.length)];
    }
    lootSpawns.push({
      id: nextLootId++,
      itemId,
      quantity: itemSpawnQuantity(itemId),
      x: spot.x,
      y: spot.y,
      z: spot.z,
    });
  }

  // Entry room tactical supply cache: Floor 1 has a 45% chance to drop an early Spellbook (otherwise a potion/scroll/ammo);
  // deeper floors drop a practical survival consumable or quiver so spellbooks feel rare & meaningful.
  const entryLootX = entryRoom.centerX + tileSize * 1.1;
  const entryLootZ = gridToWorldCenter(entryRoom.z + 2, gridSize, tileSize);
  const entrySupplyPool = [
    'potionHealWounds',
    'potionHealing',
    'potionHaste',
    'scrollBlink',
    'scrollTeleport',
    'arrowBundle',
    'boltBundle',
  ];
  const entryFirstId =
    depth === 1 && rng() < 0.45
      ? pickDepthTieredSpellbook(rng, 1, false)
      : entrySupplyPool[Math.floor(rng() * entrySupplyPool.length)];
  lootSpawns.push({
    id: nextLootId++,
    itemId: entryFirstId,
    quantity: itemSpawnQuantity(entryFirstId),
    x: entryLootX,
    y: sampleFloorHeight({ gridSize, tileSize, tiles }, entryLootX, entryLootZ),
    z: entryLootZ,
  });

  const entryScrollPool = [
    'scrollImmolation',
    'scrollFear',
    'scrollSummoning',
    'scrollEnchantWeapon',
    'wandIceblast',
    'wandAcid',
    'arrowBundle',
  ];
  const entryItemId = entryScrollPool[Math.floor(rng() * entryScrollPool.length)];
  const entryItemX = entryRoom.centerX - tileSize * 0.9;
  const entryItemZ = gridToWorldCenter(entryRoom.z + 3, gridSize, tileSize);
  lootSpawns.push({
    id: nextLootId++,
    itemId: entryItemId,
    quantity: itemSpawnQuantity(entryItemId),
    x: entryItemX,
    y: sampleFloorHeight({ gridSize, tileSize, tiles }, entryItemX, entryItemZ),
    z: entryItemZ,
  });

  let spellbooksOnFloor = ITEMS[entryFirstId]?.category === 'tome' ? 1 : 0;
  for (let i = 1; i < rooms.length && lootSpawns.length < 24; i++) {
    const r = rooms[i];
    if (r.kind === 'jumpVault' || r.kind === 'treasureVault') continue;
    if (rng() > 0.8 && r.kind !== 'stairs' && r.kind !== 'pit') continue;
    const gx = r.x + 1 + Math.floor(rng() * Math.max(1, r.w - 2));
    const gz = r.z + 1 + Math.floor(rng() * Math.max(1, r.h - 2));
    const lt = getTile({ gridSize, tiles }, gx, gz);
    if (!lt || lt.solid || lt.floorStyle === 'lava') continue;
    const lx = gridToWorldCenter(gx, gridSize, tileSize);
    const lz = gridToWorldCenter(gz, gridSize, tileSize);
    if (pillars.some((p) => Math.hypot(p.x - lx, p.z - lz) < 1.3)) continue;
    if (Math.hypot(lx - downstairs.x, lz - downstairs.z) < 2.2) continue;

    let itemId = pickBalancedDungeonLoot(rng, depth, isAbyss);
    if (!isAbyss && isUltraLootItem(itemId)) {
      itemId = ITEMS[itemId]?.category === 'tome' ? 'bookConjurations' : activePlatformPool[Math.floor(rng() * activePlatformPool.length)];
    }
    // Keep early floors (D:1–D:4) strictly sparse on Rare+ gear so rare drops feel earned
    const pickedRar = ITEMS[itemId]?.rarity ?? 'common';
    if (
      ITEMS[itemId]?.category !== 'tome' &&
      !isAbyss &&
      ((depth <= 2 && (pickedRar === 'rare' || pickedRar === 'epic' || pickedRar === 'legendary' || pickedRar === 'relic')) ||
        (depth <= 4 && (pickedRar === 'rare' || pickedRar === 'epic' || pickedRar === 'legendary' || pickedRar === 'relic') && rng() < 0.78))
    ) {
      itemId = rng() < 0.4 ? 'potionHealing' : rng() < 0.7 ? 'scrollBlink' : 'arrowBundle';
    }
    // Cap natural spellbook spawns to at most 2 per floor so books stay exciting & non-spammy
    if (ITEMS[itemId]?.category === 'tome') {
      if (spellbooksOnFloor >= 2) {
        itemId = rng() < 0.5 ? 'potionHealWounds' : 'scrollTeleport';
      } else {
        spellbooksOnFloor++;
      }
    }
    // High-Risk / High-Reward Loot Unlock: deep floors & high Rank unlock Epic/Legendary/Relic floor drops!
    if (
      ITEMS[itemId]?.category !== 'tome' &&
      (isAbyss || (depth >= 4 && rankProf.lootTierBonus >= 0.52)) &&
      rng() < (isAbyss ? 0.34 : rankProf.lootTierBonus * 0.18)
    ) {
      const highPool = rankProf.lootTierBonus >= 0.8 || isAbyss ? ABSURD_RELIC_POOL : RARE_DRAGON_DEMONIC_POOL;
      itemId = highPool[Math.floor(rng() * highPool.length)];
    }
    // Garegga Resource Starvation: at high Rank, healing potions become scarce on dungeon floors
    if (
      (itemId === 'potionHeal' || itemId === 'potionPanacea' || itemId === 'potionHaste') &&
      rng() > rankProf.healDropMult
    ) {
      continue;
    }

    lootSpawns.push({
      id: nextLootId++,
      itemId,
      quantity: itemSpawnQuantity(itemId),
      x: lx,
      y: sampleFloorHeight({ gridSize, tileSize, tiles }, lx, lz),
      z: lz,
    });
  }

  // 12. Spawn Dense Lethal DCSS Swarms & Mixed Packs (Downstairs is ALWAYS UNLOCKED!)
  const enemySpawns: EnemySpawn[] = [];
  let nextEnemyId = 0;
  const maxFloorEnemies =
    (isAbyss ? 62 : 46 + Math.min(12, (depth - 1) * 3)) + rankProf.enemyCountBonus + (options?.ascentReturning ? 22 : 0);

  const eligiblePool = (Object.keys(ENEMY_SPECS) as EnemyArchetype[]).filter(
    (arch) =>
      arch !== 'gigaDread' &&
      arch !== 'vaultTitan' &&
      arch !== 'dreadCaptain' &&
      arch !== 'skeleton' &&
      !ANOMALY_GIANT_ARCHETYPES.includes(arch) &&
      ENEMY_SPECS[arch].minDepth <= depth,
  );
  const swarmPool: EnemyArchetype[] =
    primaryBiome === 'volcano'
      ? ['crimsonImp', 'hobgoblin', 'killerBee', 'calendarLocust']
      : primaryBiome === 'swamp'
        ? ['killerBee', 'acidBlob', 'spriggan', 'glassMoth']
        : primaryBiome === 'crypt'
          ? ['skeleton', 'crimsonImp', 'hobgoblin', 'glassMoth']
          : ['killerBee', 'crimsonImp', 'hobgoblin', 'skeleton', 'calendarLocust'];
  const casterDebufferPool: EnemyArchetype[] =
    depth <= 1
      ? ['orcWizard', 'orcPriest', 'floatingEye', 'crimsonImp']
      : primaryBiome === 'volcano'
        ? depth >= 3
          ? ['deepElfPyro', 'magmaWarden', 'obsidianLich', 'ashSeraph', 'glassMoth']
          : ['deepElfPyro', 'orcWizard', 'floatingEye', 'glassMoth']
        : primaryBiome === 'swamp'
          ? depth >= 3
            ? ['swampHag', 'plagueColossus', 'obsidianLich', 'floatingEye', 'glassMoth']
            : ['swampHag', 'acidBlob', 'floatingEye', 'orcWizard', 'glassMoth']
          : primaryBiome === 'ice'
            ? depth >= 3
              ? ['iceFiend', 'hollowSaint', 'obsidianLich', 'floatingEye', 'glassMoth']
              : ['iceFiend', 'orcWizard', 'floatingEye', 'glassMoth']
            : primaryBiome === 'red_night'
              ? depth >= 3
                ? ['redTransmigrant', 'hollowSaint', 'ashSeraph', 'vampire', 'ancientLich', 'necromancer', 'calendarLocust']
                : ['wraith', 'necromancer', 'floatingEye', 'orcPriest', 'glassMoth']
              : depth >= 7
                ? [
                    'ancientLich',
                    'orbOfFire',
                    'brimstoneFiend',
                    'cacodemon',
                    'shiningEye',
                    'fireGiant',
                    'frostGiant',
                    'obsidianLich',
                    'ashSeraph',
                    'hollowSaint',
                    'deepElfPyro',
                  ]
                : depth >= 3
                  ? [
                      'obsidianLich',
                      'ashSeraph',
                      'hollowSaint',
                      'deepTroll',
                      'shiningEye',
                      'deepElfPyro',
                      'iceFiend',
                      'necromancer',
                      'redTransmigrant',
                      'glassMoth',
                    ]
                  : [
                      'orcWizard',
                      'deepElfPyro',
                      'iceFiend',
                      'floatingEye',
                      'acidBlob',
                      'orcPriest',
                      'necromancer',
                      'swampHag',
                      'redTransmigrant',
                      'glassMoth',
                    ];
  const rangedPool: EnemyArchetype[] =
    depth >= 5
      ? ['centaur', 'yaktaur', 'stoneGiant', 'deepTroll', 'ashSeraph', 'glassMoth']
      : depth >= 2
        ? ['centaur', 'yaktaur', 'gnoll', 'glassMoth']
        : ['goblin', 'gnoll', 'centaur', 'glassMoth'];
  const eliteMeleePool: EnemyArchetype[] =
    depth >= 7
      ? [
          'goldenDragon',
          'stormDragon',
          'shadowDragon',
          'fireGiant',
          'frostGiant',
          'stoneGiant',
          'abyssalExecutioner',
          'plagueColossus',
          'hollowSaint',
          'deathKnight',
        ]
      : depth >= 4
        ? [
            'troll',
            'deepTroll',
            'twoHeadedOgre',
            'vampire',
            'wraith',
            'stoneGiant',
            'abyssalExecutioner',
            'plagueColossus',
            'deathKnight',
            'magmaWarden',
            'ironVulture',
          ]
        : primaryBiome === 'volcano'
          ? ['magmaWarden', 'ogre', 'troll', 'deathKnight', 'ironVulture']
          : primaryBiome === 'ice'
            ? ['iceFiend', 'wraith', 'gargoyle', 'ogre', 'ironVulture']
            : depth >= 2
              ? ['orcWarrior', 'scorpion', 'troll', 'wraith', 'spriggan', 'ogre', 'gargoyle', 'deathKnight', 'ironVulture']
              : ['goblin', 'gnoll', 'adder', 'orcWarrior', 'scorpion', 'spriggan', 'hobgoblin', 'ogre'];

  const addSpawn = (
    arch: EnemyArchetype,
    r: DungeonRoom,
    rawX: number,
    rawZ: number,
    facingYaw: number,
    flags?: { isBoss?: boolean; isVaultGuard?: boolean; isAnomalyGiant?: boolean; bypassSpawnGuard?: boolean; isElite?: boolean },
  ) => {
    const spec = ENEMY_SPECS[arch];
    let x = rawX;
    let z = rawZ;

    // Tactical perch placement: archers & casters in tieredGallery/splitOverlook/steppedTerrace rooms claim high balconies!
    const isTacticalBackliner =
      !spec.isFlying &&
      !flags?.isBoss &&
      (arch === 'centaur' ||
        arch === 'yaktaur' ||
        arch === 'orcWizard' ||
        arch === 'deepElfPyro' ||
        arch === 'necromancer' ||
        arch === 'orcPriest' ||
        arch === 'swampHag' ||
        arch === 'ashSeraph');
    if (isTacticalBackliner && (r.topography === 'tieredGallery' || r.topography === 'splitOverlook') && rng() < 0.58) {
      const highTiles: DungeonTile[] = [];
      for (let gz = r.z + 1; gz < r.z + r.h - 1; gz++) {
        for (let gx = r.x + 1; gx < r.x + r.w - 1; gx++) {
          const ct = getTile({ gridSize, tiles }, gx, gz);
          if (ct && !ct.solid && ct.topographyRole === 'balcony') highTiles.push(ct);
        }
      }
      if (highTiles.length > 0) {
        const pick = highTiles[Math.floor(rng() * highTiles.length)];
        const hx = gridToWorldCenter(pick.gx, gridSize, tileSize);
        const hz = gridToWorldCenter(pick.gz, gridSize, tileSize);
        if (!pillars.some((p) => Math.hypot(p.x - hx, p.z - hz) < 1.35)) {
          x = hx;
          z = hz;
        }
      }
    }

    // Ensure spawn never lands inside a solid central monolith or a non-flying lava trench!
    const tileAt = getTile({ gridSize, tiles }, worldToGrid(x, gridSize, tileSize), worldToGrid(z, gridSize, tileSize));
    const badTile = !tileAt || tileAt.solid || (!spec.isFlying && tileAt.floorStyle === 'lava');
    if (badTile) {
      let foundSafe = false;
      for (let gz = r.z; gz < r.z + r.h && !foundSafe; gz++) {
        for (let gx = r.x; gx < r.x + r.w && !foundSafe; gx++) {
          const ct = getTile({ gridSize, tiles }, gx, gz);
          if (!ct || ct.solid || (!spec.isFlying && ct.floorStyle === 'lava')) continue;
          const cx = gridToWorldCenter(gx, gridSize, tileSize);
          const cz = gridToWorldCenter(gz, gridSize, tileSize);
          if (pillars.some((p) => Math.hypot(p.x - cx, p.z - cz) < 1.35)) continue;
          if (!flags?.bypassSpawnGuard && Math.hypot(cx - spawnX, cz - spawnZ) < 12.5) continue;
          x = cx;
          z = cz;
          foundSafe = true;
        }
      }
      if (!foundSafe) return;
    }

    // Never drop monsters right on top of the player's opening sanctuary!
    if (!flags?.bypassSpawnGuard && Math.hypot(x - spawnX, z - spawnZ) < 12.5) return;
    const floorY = sampleFloorHeight({ gridSize, tileSize, tiles }, x, z);
    const y = spec.isFlying ? floorY + (spec.flyAltitude ?? 1.6) : floorY;
    // Smooth early-floor HP curve: D:1 foes feel brisk and killable with starter gear (0.74x),
    // ramping quickly through D:2 (0.90x) to full lethal dungeon scaling from D:3 onward.
    const effDepth = Math.min(10, depth);
    const depthScale = isAbyss
      ? 1.15
      : depth <= 1
        ? 0.74
        : depth === 2
          ? 1.06
          : 1 + (effDepth - 1) * 0.24 + Math.max(0, effDepth - 2) * 0.1 + Math.max(0, depth - 10) * 0.08;
    const isBossFlag = flags?.isBoss ?? spec.isBoss;
    const rolledElite = !isBossFlag && (flags?.isElite || rng() < rankProf.eliteChance);
    const eliteHpMult = rolledElite ? 1.16 : 1.0;
    enemySpawns.push({
      id: nextEnemyId++,
      archetype: arch,
      name: rolledElite ? `VETERAN ${spec.name}` : spec.name,
      roomId: r.id,
      x,
      y,
      z,
      facingYaw,
      maxHp: Math.round(spec.maxHp * depthScale * eliteHpMult),
      forceCredit: spec.forceCredit,
      isBoss: isBossFlag,
      isElite: rolledElite,
      isVaultGuard: flags?.isVaultGuard,
      isAnomalyGiant: flags?.isAnomalyGiant ?? spec.isAnomalyGiant,
      isFlying: spec.isFlying,
      flyAltitude: spec.flyAltitude,
    });
  };

  let mysteryOmen: string | undefined;

  // THE ABYSS: Spawn the Sovereign of the Shifting Abyss in the deepest Sanctum + disturbing Abyssal horrors!
  if (isAbyss) {
    addSpawn('voidSovereign', stairsRoom, stairsRoom.centerX, stairsRoom.centerZ, Math.PI, {
      isBoss: true,
      bypassSpawnGuard: true,
    });
    mysteryOmen = 'THE SHIFTING ABYSS WATCHES YOU — HIGH MAGIC RESISTANCE REQUIRED. SLAY THE VOID SOVEREIGN!';
    // Populate Abyssal archipelago rooms with Neunox Eyes, Wretched Stars, Abominations & Abyssal Hydras!
    for (let i = 1; i < rooms.length && enemySpawns.length < maxFloorEnemies; i++) {
      const r = rooms[i];
      const count = r.id === stairsRoom.id ? 2 : 3 + Math.floor(rng() * 3);
      for (let k = 0; k < count && enemySpawns.length < maxFloorEnemies; k++) {
        const ang = (k / count) * Math.PI * 2 + rng() * 0.5;
        const rad = 1.8 + rng() * 2.4;
        const sx = r.centerX + Math.cos(ang) * rad;
        const sz = r.centerZ + Math.sin(ang) * rad;
        const t = getTile({ gridSize, tiles }, worldToGrid(sx, gridSize, tileSize), worldToGrid(sz, gridSize, tileSize));
        if (!t || t.solid || t.isPlatform) continue;
        const arch: EnemyArchetype =
          k === 0 && rng() < 0.14
            ? 'abyssalHydra'
            : ABYSS_ENEMY_ARCHETYPES[Math.floor(rng() * ABYSS_ENEMY_ARCHETYPES.length)];
        addSpawn(arch, r, sx, sz, rng() * Math.PI * 2, { isElite: rng() < 0.35 });
      }
    }
  }

  // Spawn the Guarded Treasure Vault Boss + 2 guardians (early-tier Ogre guard on D:1, Vault Titan from D:2+)
  if (vaultRoom) {
    if (depth <= 1) {
      addSpawn('ogre', vaultRoom, vaultRoom.centerX + 1.6, vaultRoom.centerZ, Math.PI, {
        isBoss: true,
        isVaultGuard: true,
      });
      addSpawn('orcWizard', vaultRoom, vaultRoom.centerX - 2.0, vaultRoom.centerZ + 1.4, 0, { isVaultGuard: true });
      addSpawn('hobgoblin', vaultRoom, vaultRoom.centerX - 1.8, vaultRoom.centerZ - 1.5, 0, { isVaultGuard: true });
    } else {
      addSpawn('vaultTitan', vaultRoom, vaultRoom.centerX + 1.6, vaultRoom.centerZ, Math.PI, {
        isBoss: true,
        isVaultGuard: true,
      });
      const guardArch1: EnemyArchetype = primaryBiome === 'volcano' ? 'magmaWarden' : 'deathKnight';
      const guardArch2: EnemyArchetype = primaryBiome === 'swamp' ? 'swampHag' : 'redTransmigrant';
      addSpawn(guardArch1, vaultRoom, vaultRoom.centerX - 2.1, vaultRoom.centerZ + 1.4, 0, { isVaultGuard: true });
      addSpawn(guardArch2, vaultRoom, vaultRoom.centerX - 1.8, vaultRoom.centerZ - 1.6, 0, { isVaultGuard: true });
    }
  }

  // RARE GIGANTIC FAST MYSTERY ANOMALY (natural spawns start at Depth 3+, or deterministic via options.forceAnomaly)
  const anomalyOmens: Record<string, string> = {
    paleStrider: 'A TOWERING PALE SILHOUETTE STRIDES FAST THROUGH THE HALLS...',
    bellColossus: 'A BRONZE BELL TOLLS UNDERGROUND — SOMETHING COLOSSAL APPROACHES FAST...',
    velvetLeviathan: 'THE AIR SMELLS OF OZONE & VELVET — A GREAT ANOMALY HUNTS THIS FLOOR...',
    saltGlassSeraph: 'SHARDS OF SALT-GLASS HUM IN THE DARK — A SERAPH GLIDES AT BLINDING SPEED...',
  };
  if (options?.forceAnomaly || (depth >= 3 && rng() < 0.18)) {
    const anomalyArch = ANOMALY_GIANT_ARCHETYPES[Math.floor(rng() * ANOMALY_GIANT_ARCHETYPES.length)];
    const anomalyRooms = rooms
      .slice(1)
      .filter((r) => r.id !== vaultRoom?.id && r.id !== bazaarRoom?.id && r.id !== stairsRoom.id)
      .sort((a, b) => (options?.forceAnomaly ? a.depth - b.depth : b.depth - a.depth));
    const targetRoom = anomalyRooms[0] ?? rooms[1];
    if (targetRoom) {
      addSpawn(anomalyArch, targetRoom, targetRoom.centerX, targetRoom.centerZ, Math.PI, {
        isBoss: true,
        isAnomalyGiant: true,
        bypassSpawnGuard: Boolean(options?.forceAnomaly),
      });
      mysteryOmen = anomalyOmens[anomalyArch];
    }
  }

  // MASSIVE ELDER DRAGONS & MULTI-HEADED HYDRAS (natural deep-dungeon apex bosses + preview flags)
  const apexBossRooms = rooms
    .slice(1)
    .filter((r) => r.id !== bazaarRoom?.id && r.id !== cultRoom?.id && r.id !== stairsRoom.id)
    .sort((a, b) => (options?.forceDragon || options?.forceHydra ? a.depth - b.depth : b.depth - a.depth));
  const apexRoom = apexBossRooms[0] ?? rooms[1];
  if (apexRoom) {
    if (options?.forceDragon) {
      const drakeArch: EnemyArchetype = primaryBiome === 'ice' ? 'frostWyrm' : 'cinderDragon';
      addSpawn(drakeArch, apexRoom, apexRoom.centerX, apexRoom.centerZ, Math.PI, {
        isBoss: true,
        bypassSpawnGuard: true,
      });
      mysteryOmen =
        drakeArch === 'frostWyrm'
          ? 'FREEZING GALES ROAR DOWN THE VAULTS — A GLACIAL ELDER WYRM NESTS HERE...'
          : 'SULFUR & ASH FILL THE CORRIDORS — AN ANCIENT CINDER WYRM ROOSTS AHEAD...';
    } else if (options?.forceHydra) {
      const hydraArch: EnemyArchetype = 'abyssalHydra';
      addSpawn(hydraArch, apexRoom, apexRoom.centerX, apexRoom.centerZ, Math.PI, {
        isBoss: true,
        bypassSpawnGuard: true,
      });
      mysteryOmen = 'SEVEN HISSING THROATS ECHO IN UNISON — A CALENDAR HYDRA HUNTS THIS CHAMBER...';
    } else if (depth >= 2 && rng() < (depth >= 4 ? 0.72 : depth >= 3 ? 0.52 : 0.28)) {
      let apexArch: EnemyArchetype;
      if (depth >= 4 && rng() < 0.42) {
        apexArch = 'abyssalHydra';
      } else if (primaryBiome === 'ice' || primaryBiome === 'salt_flats' || primaryBiome === 'basalt_columns') {
        apexArch = depth >= 3 ? 'frostWyrm' : 'mireHydra';
      } else if (primaryBiome === 'volcano' || primaryBiome === 'obsidian_citadel' || primaryBiome === 'red_night' || primaryBiome === 'amber_dunes') {
        apexArch = depth >= 3 ? 'cinderDragon' : 'mireHydra';
      } else if (primaryBiome === 'swamp' || primaryBiome === 'fungal_grotto' || primaryBiome === 'mire' || primaryBiome === 'sunken_ruins') {
        apexArch = depth >= 4 ? 'abyssalHydra' : 'mireHydra';
      } else {
        const pool = depth >= 3 ? DRAGON_HYDRA_ARCHETYPES : (['mireHydra'] as EnemyArchetype[]);
        apexArch = pool[Math.floor(rng() * pool.length)];
      }
      addSpawn(apexArch, apexRoom, apexRoom.centerX, apexRoom.centerZ, Math.PI, {
        isBoss: true,
      });
      if (!mysteryOmen) {
        mysteryOmen =
          apexArch === 'cinderDragon'
            ? 'SULFUR & ASH FILL THE CORRIDORS — AN ANCIENT CINDER WYRM ROOSTS AHEAD...'
            : apexArch === 'frostWyrm'
              ? 'FREEZING GALES ROAR DOWN THE VAULTS — A GLACIAL ELDER WYRM NESTS HERE...'
              : apexArch === 'abyssalHydra'
                ? 'SEVEN HISSING THROATS ECHO IN UNISON — A CALENDAR HYDRA HUNTS THIS CHAMBER...'
                : 'FIVE SERPENT HEADS HISS FROM THE DARK — A MIRE HYDRA GUARDS THESE HALLS...';
      }
    } else if (depth <= 2 && rng() < 0.18) {
      // Out-of-depth monster spawns organically with NO spoiler banner message
      const oodPool: EnemyArchetype[] =
        depth === 1 ? ['ogre', 'centaur', 'orcPriest'] : ['deathKnight', 'mireHydra', 'cinderDragon'];
      const oodArch = oodPool[Math.floor(rng() * oodPool.length)];
      addSpawn(oodArch, apexRoom, apexRoom.centerX, apexRoom.centerZ, Math.PI, {
        isBoss: depth >= 2,
      });
    }
  }

  // Spawn chanting hooded Cultists & Hierophant around the Mysterious Cult Sanctum!
  if (cultRoom && cultSanctum) {
    const acolyteCount = 2 + (rng() < 0.55 ? 1 : 0);
    for (let ci = 0; ci < acolyteCount; ci++) {
      const ang = (ci / acolyteCount) * Math.PI * 2 + 0.35;
      const sx = cultSanctum.x + Math.cos(ang) * 2.55;
      const sz = cultSanctum.z + Math.sin(ang) * 2.55;
      addSpawn('cultAcolyte', cultRoom, sx, sz, Math.atan2(cultSanctum.x - sx, cultSanctum.z - sz), {
        bypassSpawnGuard: Boolean(options?.forceCult),
      });
    }
    addSpawn('cultHierophant', cultRoom, cultSanctum.x, cultSanctum.z - 2.35, 0, {
      isBoss: true,
      bypassSpawnGuard: Boolean(options?.forceCult),
    });
  }

  // Guarantee at least 2 airborne flying enemies per dungeon floor (respecting depth minDepth!)
  const normalFlyers: EnemyArchetype[] = isAbyss
    ? ['neunoxEye', 'wretchedStar']
    : FLYING_ENEMY_ARCHETYPES.filter(
        (a) => a !== 'neunoxEye' && a !== 'wretchedStar' && ENEMY_SPECS[a].minDepth <= depth,
      );
  const flyerRoom = rooms.find((r, idx) => idx >= 2 && r.id !== bazaarRoom?.id && r.id !== vaultRoom?.id);
  if (!isAbyss && flyerRoom && normalFlyers.length > 0) {
    const f1 = normalFlyers[Math.floor(rng() * normalFlyers.length)];
    const f2 = normalFlyers[Math.floor(rng() * normalFlyers.length)];
    addSpawn(f1, flyerRoom, flyerRoom.centerX - 1.5, flyerRoom.centerZ, 0);
    addSpawn(f2, flyerRoom, flyerRoom.centerX + 1.5, flyerRoom.centerZ - 1.2, Math.PI);
  }

  // Place an early scout in the nearest adjacent room (keeping spawn itself completely safe)
  const firstRoom = rooms[1];
  if (!isAbyss && firstRoom) {
    const scoutChoices: EnemyArchetype[] =
      depth <= 1 ? ['goblin', 'hobgoblin', 'gnoll', 'orcWizard'] : ['hobgoblin', 'orcWizard', 'centaur'];
    const scoutArch = scoutChoices[Math.floor(rng() * scoutChoices.length)];
    addSpawn(scoutArch, firstRoom, firstRoom.centerX, firstRoom.centerZ, 0);
  }

  // Populate rooms with tactical packs & swarms (scaled smoothly from D:1 warm-up to dense D:3+ swarms)
  for (let i = 1; !isAbyss && i < rooms.length && enemySpawns.length < maxFloorEnemies; i++) {
    const r = rooms[i];
    if (r.id === bazaarRoom?.id || r.kind === 'bazaarVault' || r.kind === 'temple') continue;
    const roll = rng();

    if (roll < 0.44) {
      // Swarm Room: 3-4 on D:1, 4-5 on D:2, 5-7 on D:3+
      const arch = swarmPool[Math.floor(rng() * swarmPool.length)];
      const count =
        depth <= 1
          ? 3 + Math.floor(rng() * 2)
          : depth === 2
            ? 4 + Math.floor(rng() * 2)
            : 5 + Math.floor(rng() * 3);
      for (let k = 0; k < count && enemySpawns.length < maxFloorEnemies; k++) {
        const ang = (k / count) * Math.PI * 2 + rng() * 0.45;
        const rad = 1.4 + rng() * 2.2;
        const sx = r.centerX + Math.cos(ang) * rad;
        const sz = r.centerZ + Math.sin(ang) * rad;
        const t = getTile({ gridSize, tiles }, worldToGrid(sx, gridSize, tileSize), worldToGrid(sz, gridSize, tileSize));
        if (t && !t.solid && !t.isPlatform && !pillars.some((p) => Math.hypot(p.x - sx, p.z - sz) < 1.2)) {
          addSpawn(arch, r, sx, sz, rng() * Math.PI * 2);
        }
      }
      // Chance a caster/priest leads the swarm (gentler on D:1)
      if (rng() < (depth <= 1 ? 0.25 : 0.45) && enemySpawns.length < maxFloorEnemies) {
        const leader = casterDebufferPool[Math.floor(rng() * casterDebufferPool.length)];
        addSpawn(leader, r, r.centerX, r.centerZ, rng() * Math.PI * 2);
      }
    } else if (roll < 0.72) {
      // Caster + Guard Pack
      const arch = casterDebufferPool[Math.floor(rng() * casterDebufferPool.length)];
      addSpawn(arch, r, r.centerX, r.centerZ, rng() * Math.PI * 2);
      const guards = depth <= 1 ? 1 + (rng() < 0.5 ? 1 : 0) : 2 + (rng() < 0.5 ? 1 : 0);
      for (let g = 0; g < guards && enemySpawns.length < maxFloorEnemies; g++) {
        const escort = eligiblePool[Math.floor(rng() * eligiblePool.length)];
        const ang = (g / guards) * Math.PI * 2 + rng() * 0.6;
        const sx = r.centerX + Math.cos(ang) * 2.4;
        const sz = r.centerZ + Math.sin(ang) * 2.4;
        const t = getTile({ gridSize, tiles }, worldToGrid(sx, gridSize, tileSize), worldToGrid(sz, gridSize, tileSize));
        if (t && !t.solid && !t.isPlatform && !pillars.some((p) => Math.hypot(p.x - sx, p.z - sz) < 1.3)) {
          addSpawn(escort, r, sx, sz, rng() * Math.PI * 2);
        }
      }
    } else if (roll < 0.87) {
      // Ranged Volley Ambush
      const count = depth <= 1 ? 1 + (rng() < 0.55 ? 1 : 0) : 2 + (rng() < 0.4 ? 1 : 0);
      for (let k = 0; k < count && enemySpawns.length < maxFloorEnemies; k++) {
        const arch = rangedPool[Math.floor(rng() * rangedPool.length)];
        const ang = (k / count) * Math.PI * 2 + rng() * 0.5;
        const sx = r.centerX + Math.cos(ang) * 1.9;
        const sz = r.centerZ + Math.sin(ang) * 1.9;
        const t = getTile({ gridSize, tiles }, worldToGrid(sx, gridSize, tileSize), worldToGrid(sz, gridSize, tileSize));
        if (t && !t.solid && !t.isPlatform) {
          addSpawn(arch, r, sx, sz, rng() * Math.PI * 2);
        }
      }
    } else {
      // Heavy Elite + Minions
      const arch = eliteMeleePool[Math.floor(rng() * eliteMeleePool.length)];
      addSpawn(arch, r, r.centerX, r.centerZ, rng() * Math.PI * 2);
      const minions = depth <= 1 ? 1 + (rng() < 0.5 ? 1 : 0) : 2 + Math.floor(rng() * 2);
      for (let k = 0; k < minions && enemySpawns.length < maxFloorEnemies; k++) {
        const sub = swarmPool[Math.floor(rng() * swarmPool.length)];
        const sx = r.centerX + (rng() - 0.5) * 4.0;
        const sz = r.centerZ + (rng() - 0.5) * 4.0;
        const t = getTile({ gridSize, tiles }, worldToGrid(sx, gridSize, tileSize), worldToGrid(sz, gridSize, tileSize));
        if (t && !t.solid && !t.isPlatform) {
          addSpawn(sub, r, sx, sz, rng() * Math.PI * 2);
        }
      }
    }
  }

  // ORB-RUN ASCENT REPOPULATION: When fleeing BACK UP through Floors 14 -> 1 with The Sarxolith Prime,
  // spawn fresh elite interception squads along the ascent path!
  if (options?.ascentReturning && !isAbyss) {
    const interceptPool: EnemyArchetype[] = [
      'abyssalExecutioner',
      'obsidianLich',
      'neunoxEye',
      'wretchedStar',
      'abyssalAbomination',
      'ashSeraph',
      'hollowSaint',
    ];
    for (let i = 0; i < rooms.length && enemySpawns.length < maxFloorEnemies; i++) {
      const r = rooms[i];
      if (r.id === stairsRoom.id) continue; // Keep Downstairs arrival room breathable for 1 second!
      const arch = interceptPool[Math.floor(rng() * interceptPool.length)];
      addSpawn(arch, r, r.centerX, r.centerZ, rng() * Math.PI * 2, {
        isElite: true,
        bypassSpawnGuard: true,
      });
    }
  }

  // 13. Place Real 3D Rough-Textured Biome Trees (Snow Pines, Dead Trees, Weeping Willows, Green Pines)
  const trees: DungeonTree[] = [];
  for (let i = 0; i < rooms.length && trees.length < 64; i++) {
    const r = rooms[i];
    const allowTrees =
      r.biome === 'forest' ||
      r.biome === 'swamp' ||
      r.biome === 'ice' ||
      r.biome === 'volcano' ||
      r.biome === 'red_night' ||
      (r.openSky && (r.kind === 'courtyard' || r.kind === 'entry'));
    if (!allowTrees || r.kind === 'jumpVault' || r.kind === 'pit' || r.kind === 'treasureVault' || r.kind === 'bazaarVault' || r.id === cultRoom?.id) continue;
    const count =
      r.biome === 'forest' || r.biome === 'swamp'
        ? Math.min(10, Math.max(4, Math.floor((r.w * r.h) / 8)))
        : r.biome === 'ice'
          ? 5
          : 3;
    for (let k = 0; k < count && trees.length < 56; k++) {
      const edgeBias = rng() < 0.72;
      let gx = r.x + 1 + Math.floor(rng() * Math.max(1, r.w - 2));
      let gz = r.z + 1 + Math.floor(rng() * Math.max(1, r.h - 2));
      if (edgeBias && r.w >= 4 && r.h >= 4) {
        if (rng() < 0.5) gx = rng() < 0.5 ? r.x + 1 : r.x + r.w - 2;
        else gz = rng() < 0.5 ? r.z + 1 : r.z + r.h - 2;
      }
      const tile = getTile({ gridSize, tiles }, gx, gz);
      if (!tile || tile.solid || tile.isPlatform || tile.rampDir) continue;
      const tx = gridToWorldCenter(gx, gridSize, tileSize) + (rng() - 0.5) * 0.9;
      const tz = gridToWorldCenter(gz, gridSize, tileSize) + (rng() - 0.5) * 0.9;
      if (Math.hypot(tx - spawnX, tz - spawnZ) < 4.5) continue;
      if (Math.hypot(tx - downstairs.x, tz - downstairs.z) < 4.5) continue;
      if (pillars.some((p) => Math.hypot(p.x - tx, p.z - tz) < 2.6)) continue;
      if (trees.some((t) => Math.hypot(t.x - tx, t.z - tz) < 3.2)) continue;
      const tKind = pickTreeKindForBiome(r.biome, rng);
      trees.push({
        x: tx,
        y: sampleFloorHeight({ gridSize, tileSize, tiles }, tx, tz),
        z: tz,
        scale: 0.9 + rng() * 0.55,
        variant: Math.floor(rng() * 3),
        isWeeping: tKind === 'willow',
        treeKind: tKind,
      });
    }
  }

  // 13b. Rough-Textured Boulders/Rocks, Wild Bushes & Surreal Disturbing Mystery Props (Calendar Stelae, Signal Pylons, Blue Obelisks)
  const rocks: PropNode[] = [];
  const bushes: PropNode[] = [];
  const anomalies: MysteryAnomalyProp[] = [];
  const anomalyKinds: MysteryAnomalyKind[] = [
    'signalPylon',
    'calendarStela',
    'glassMonolith',
    'blueObelisk',
    'surveyTripod',
    'ironCargo',
  ];
  const allowBushes =
    primaryBiome === 'forest' ||
    primaryBiome === 'swamp' ||
    primaryBiome === 'mire' ||
    primaryBiome === 'ice' ||
    primaryBiome === 'crimson_sanctuary' ||
    primaryBiome === 'sunken_ruins';

  for (let i = 0; i < rooms.length; i++) {
    const r = rooms[i];
    if (r.kind === 'jumpVault' || r.kind === 'pit' || r.kind === 'bazaarVault' || r.id === cultRoom?.id) continue;
    const rockTarget =
      primaryBiome === 'caves' ||
      primaryBiome === 'volcano' ||
      primaryBiome === 'ice' ||
      primaryBiome === 'basalt_columns' ||
      primaryBiome === 'crystal_caverns' ||
      primaryBiome === 'amber_dunes'
        ? 4
        : 2;
    for (let k = 0; k < rockTarget && rocks.length < 48; k++) {
      const gx = r.x + (rng() < 0.5 ? 0 : r.w - 1);
      const gz = r.z + Math.floor(rng() * r.h);
      const tile = getTile({ gridSize, tiles }, gx, gz);
      if (!tile || tile.solid || tile.isPlatform || tile.rampDir) continue;
      const rx = gridToWorldCenter(gx, gridSize, tileSize) + (rng() - 0.5) * 1.4;
      const rz = gridToWorldCenter(gz, gridSize, tileSize) + (rng() - 0.5) * 1.4;
      if (Math.hypot(rx - spawnX, rz - spawnZ) < 3.8) continue;
      if (Math.hypot(rx - downstairs.x, rz - downstairs.z) < 3.6) continue;
      if (doors.some((d) => Math.hypot(d.x - rx, d.z - rz) < 2.6)) continue;
      if (pillars.some((p) => Math.hypot(p.x - rx, p.z - rz) < 1.9)) continue;
      rocks.push({
        x: rx,
        y: sampleFloorHeight({ gridSize, tileSize, tiles }, rx, rz),
        z: rz,
        scale: 0.65 + rng() * 0.85,
        variant: Math.floor(rng() * 3),
      });
    }

    if (allowBushes && bushes.length < 42) {
      for (let k = 0; k < 3 && bushes.length < 42; k++) {
        const gx = r.x + Math.floor(rng() * r.w);
        const gz = r.z + Math.floor(rng() * r.h);
        const tile = getTile({ gridSize, tiles }, gx, gz);
        if (!tile || tile.solid || tile.isPlatform || tile.rampDir) continue;
        const bx = gridToWorldCenter(gx, gridSize, tileSize) + (rng() - 0.5) * 1.5;
        const bz = gridToWorldCenter(gz, gridSize, tileSize) + (rng() - 0.5) * 1.5;
        if (Math.hypot(bx - spawnX, bz - spawnZ) < 3.4) continue;
        bushes.push({
          x: bx,
          y: sampleFloorHeight({ gridSize, tileSize, tiles }, bx, bz),
          z: bz,
          scale: 0.7 + rng() * 0.6,
          variant: Math.floor(rng() * 3),
        });
      }
    }

    // Strange surreal props cropping up in ~35% of chambers
    if (i > 0 && anomalies.length < 8 && rng() < 0.36 && r.kind !== 'stairs' && r.kind !== 'treasureVault') {
      const ax = r.centerX + (rng() < 0.5 ? -1.8 : 1.8);
      const az = r.centerZ + (rng() < 0.5 ? -1.4 : 1.4);
      const tile = getTile({ gridSize, tiles }, worldToGrid(ax, gridSize, tileSize), worldToGrid(az, gridSize, tileSize));
      if (
        tile &&
        !tile.solid &&
        !tile.isPlatform &&
        !tile.rampDir &&
        !doors.some((d) => Math.hypot(d.x - ax, d.z - az) < 2.6) &&
        !pillars.some((p) => Math.hypot(p.x - ax, p.z - az) < 2.0)
      ) {
        anomalies.push({
          x: ax,
          y: sampleFloorHeight({ gridSize, tileSize, tiles }, ax, az),
          z: az,
          scale: 0.9 + rng() * 0.45,
          kind: anomalyKinds[Math.floor(rng() * anomalyKinds.length)],
        });
      }
    }
  }

  // 13c. Rich Biome-Tailored Composite 3D Dungeon Props (17 distinct architectural & organic object types!)
  const decorProps: DungeonDecorProp[] = [];
  const biomeDecorPool: DungeonDecorKind[] =
    primaryBiome === 'fungal_grotto'
      ? ['giantMushroom', 'sporeLantern', 'sporeLantern', 'giantMushroom', 'alchemicalStill']
      : primaryBiome === 'swamp' || primaryBiome === 'mire'
        ? ['giantMushroom', 'sporeLantern', 'hangingCage', 'crateStack', 'alchemicalStill']
        : primaryBiome === 'sunken_ruins'
          ? ['coralArch', 'coralArch', 'sandstoneObelisk', 'crateStack', 'sporeLantern']
          : primaryBiome === 'ice'
            ? ['frozenReliquary', 'frozenReliquary', 'crystalSpire', 'chainWinch', 'ironBrazier']
            : primaryBiome === 'crystal_caverns' || primaryBiome === 'salt_flats'
              ? ['crystalSpire', 'crystalSpire', 'frozenReliquary', 'basaltCairn', 'ironBrazier']
              : primaryBiome === 'crypt' || primaryBiome === 'bone'
                ? ['ossuaryAlcove', 'ossuaryAlcove', 'tombstone', 'hangingCage', 'ironBrazier']
                : primaryBiome === 'castle'
                  ? ['hangingCage', 'chainWinch', 'alchemicalStill', 'ironBrazier', 'crateStack']
                  : primaryBiome === 'meat'
                    ? ['fleshPod', 'fleshPod', 'bloodFont', 'hangingCage', 'ossuaryAlcove']
                    : primaryBiome === 'crimson_sanctuary' || primaryBiome === 'red_night'
                      ? ['bloodFont', 'bloodFont', 'ossuaryAlcove', 'ironBrazier', 'hangingCage']
                      : primaryBiome === 'obsidian_citadel' || primaryBiome === 'rust'
                        ? ['steamConduit', 'steamConduit', 'chainWinch', 'ironBrazier', 'crateStack']
                        : primaryBiome === 'volcano' || primaryBiome === 'basalt_columns'
                          ? ['basaltCairn', 'basaltCairn', 'steamConduit', 'ironBrazier', 'crystalSpire']
                          : primaryBiome === 'amber_dunes'
                            ? ['sandstoneObelisk', 'sandstoneObelisk', 'basaltCairn', 'crateStack', 'ironBrazier']
                            : primaryBiome === 'petrified_grove' || primaryBiome === 'forest'
                              ? ['basaltCairn', 'sporeLantern', 'tombstone', 'giantMushroom', 'crateStack']
                              : primaryBiome === 'abyss'
                                ? ['fleshPod', 'bloodFont', 'crystalSpire', 'hangingCage', 'ossuaryAlcove']
                                : primaryBiome === 'caves'
                                  ? ['basaltCairn', 'crystalSpire', 'chainWinch', 'crateStack', 'ironBrazier']
                                  : ['alchemicalStill', 'bloodFont', 'ironBrazier', 'crateStack', 'ossuaryAlcove'];

  for (let i = 0; i < rooms.length && decorProps.length < 64; i++) {
    const r = rooms[i];
    if (r.kind === 'jumpVault' || r.kind === 'pit' || r.kind === 'bazaarVault' || r.id === cultRoom?.id) continue;
    const targetCount = i === 0 ? 4 : 3 + Math.floor(rng() * 2);
    for (let k = 0; k < targetCount && decorProps.length < 64; k++) {
      // Favor room corners & walls so walkways and doors stay completely clear
      const gx = r.x + (k % 2 === 0 ? 0 : Math.max(0, r.w - 1));
      const gz = r.z + (k < 2 ? 0 : Math.max(0, r.h - 1));
      const tile = getTile({ gridSize, tiles }, gx, gz);
      if (!tile || tile.solid || tile.isPlatform || tile.rampDir) continue;
      const dx = gridToWorldCenter(gx, gridSize, tileSize) + (rng() - 0.5) * 1.1;
      const dz = gridToWorldCenter(gz, gridSize, tileSize) + (rng() - 0.5) * 1.1;
      if (Math.hypot(dx - spawnX, dz - spawnZ) < 3.6) continue;
      if (Math.hypot(dx - downstairs.x, dz - downstairs.z) < 3.8) continue;
      if (pillars.some((p) => Math.hypot(p.x - dx, p.z - dz) < 1.8)) continue;
      if (doors.some((d) => Math.hypot(d.x - dx, d.z - dz) < 2.2)) continue;
      if (rocks.some((rk) => Math.hypot(rk.x - dx, rk.z - dz) < 1.9)) continue;
      if (anomalies.some((an) => Math.hypot(an.x - dx, an.z - dz) < 2.0)) continue;
      if (decorProps.some((dp) => Math.hypot(dp.x - dx, dp.z - dz) < 2.1)) continue;
      decorProps.push({
        x: dx,
        y: sampleFloorHeight({ gridSize, tileSize, tiles }, dx, dz),
        z: dz,
        scale: 0.85 + rng() * 0.45,
        kind: biomeDecorPool[Math.floor(rng() * biomeDecorPool.length)],
        rotationY: rng() * Math.PI * 2,
        variant: Math.floor(rng() * 3),
      });
    }
  }

  // 14. Place In-World God Shrines & Rare Ecumenical Dungeon Temple Sanctuaries!
  // Temple rooms get a unique consecrated marble appearance AND strictly ZERO enemy spawns!
  const altars: DungeonAltar[] = [];
  const templeRoomIds = new Set<number>();
  const consecrateTempleRoom = (tr: DungeonRoom) => {
    tr.kind = 'temple';
    templeRoomIds.add(tr.id);
    for (let gz = tr.z; gz < tr.z + tr.h; gz++) {
      for (let gx = tr.x; gx < tr.x + tr.w; gx++) {
        const t = getTile({ gridSize, tiles }, gx, gz);
        if (t && !t.solid && !t.isPlatform) {
          t.floorStyle = (gx + gz) % 2 === 0 ? 'marble' : 'flagstone';
          t.wallStyle = 'marble';
        }
      }
    }
    // Also marble-trim the surrounding solid walls bordering the sanctuary so the temple stands out!
    for (let gz = tr.z - 1; gz <= tr.z + tr.h; gz++) {
      for (let gx = tr.x - 1; gx <= tr.x + tr.w; gx++) {
        const wt = getTile({ gridSize, tiles }, gx, gz);
        if (wt && wt.solid) {
          wt.wallStyle = 'marble';
        }
      }
    }
  };

  const shrineCandidateRooms = rooms.filter(
    (r, idx) =>
      idx > 0 &&
      r.kind !== 'stairs' &&
      r.kind !== 'jumpVault' &&
      r.kind !== 'pit' &&
      r.kind !== 'bazaarVault' &&
      r.kind !== 'treasureVault' &&
      r.id !== cultRoom?.id &&
      r.w >= 4 &&
      r.h >= 4,
  );
  if (shrineCandidateRooms.length > 0) {
    const templeRoll = rng();
    if (templeRoll < 0.22) {
      // Rare Ecumenical Temple Sanctuary inside a dungeon — consecrated inlaid marble hall with multiple shrines
      const ecumRoom = shrineCandidateRooms.sort((a, b) => b.w * b.h - a.w * a.h)[0];
      ecumRoom.name = 'ECUMENICAL TEMPLE SANCTUARY';
      consecrateTempleRoom(ecumRoom);
      const radius = Math.min(ecumRoom.w, ecumRoom.h) * tileSize * 0.26;
      const shrineGodCount = Math.min(6, GOD_LIST.length);
      const startOffset = Math.floor(rng() * GOD_LIST.length);
      for (let gi = 0; gi < shrineGodCount; gi++) {
        const godDef = GOD_LIST[(startOffset + gi) % GOD_LIST.length];
        const ang = (gi / shrineGodCount) * Math.PI * 2 - Math.PI * 0.5;
        const ax = ecumRoom.centerX + Math.cos(ang) * Math.max(2.1, radius);
        const az = ecumRoom.centerZ + Math.sin(ang) * Math.max(2.1, radius);
        const at = getTile({ gridSize, tiles }, worldToGrid(ax, gridSize, tileSize), worldToGrid(az, gridSize, tileSize));
        if (at && !at.solid && !at.isPlatform) {
          altars.push({
            id: `altar_${seed}_${depth}_${gi}`,
            godId: godDef.id,
            x: ax,
            y: sampleFloorHeight({ gridSize, tileSize, tiles }, ax, az),
            z: az,
            roomId: ecumRoom.id,
          });
        }
      }
    } else if (templeRoll < 0.78) {
      // Dedicated single-god Dungeon Temple Shrine!
      const shrineRoom = shrineCandidateRooms[Math.floor(rng() * shrineCandidateRooms.length)];
      const chosenGod = GOD_LIST[Math.floor(rng() * GOD_LIST.length)];
      const ax = shrineRoom.centerX;
      const az = shrineRoom.centerZ;
      const at = getTile({ gridSize, tiles }, worldToGrid(ax, gridSize, tileSize), worldToGrid(az, gridSize, tileSize));
      if (at && !at.solid && !at.isPlatform && Math.hypot(ax - downstairs.x, az - downstairs.z) > 2.5) {
        shrineRoom.name = `TEMPLE OF ${chosenGod.name}`;
        consecrateTempleRoom(shrineRoom);
        altars.push({
          id: `altar_${seed}_${depth}_0`,
          godId: chosenGod.id,
          x: ax,
          y: sampleFloorHeight({ gridSize, tileSize, tiles }, ax, az),
          z: az,
          roomId: shrineRoom.id,
        });
      }
    }
  }

  // Strictly guarantee ZERO enemies spawn inside any consecrated Dungeon Temple or Bazaar room!
  if (templeRoomIds.size > 0 || bazaarRoom) {
    for (let i = enemySpawns.length - 1; i >= 0; i--) {
      const rid = enemySpawns[i].roomId;
      if (templeRoomIds.has(rid) || (bazaarRoom && rid === bazaarRoom.id)) {
        enemySpawns.splice(i, 1);
      }
    }
  }

  // Downstairs is ALWAYS OPEN (no Enemy Forces kill-quota!)
  const totalForcePool = 0;
  const requiredForceCredit = 0;

  let walkableTileCount = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (!tiles[i].solid) walkableTileCount++;
  }

  return {
    seed,
    depth,
    primaryBiome,
    architectureStyle,
    biomeVariantName,
    paletteShiftHex,
    outdoorSky,
    skyboxTheme,
    gridSize,
    tileSize,
    tiles,
    rooms,
    pillars,
    trees,
    rocks,
    bushes,
    anomalies,
    decorProps,
    braziers,
    altars,
    doors,
    vaultChests,
    bazaarVault,
    cultSanctum,
    mysteryOmen,
    isOpenField: false,
    isAbyss,
    isFinalAscentFloor,
    downstairs,
    upstairs,
    abyssGate,
    lootSpawns,
    enemySpawns,
    totalForcePool,
    requiredForceCredit,
    playerSpawn,
    walkableTileCount,
  };
}

/**
 * Generates an open-field (NO WALLS!) or woodland wilderness road ambush between cities.
 * Supports lethal ambush tiers with Dread Captains, hexers, and ranged volleys.
 */
export function generateWildernessAmbush(
  seed: number,
  depth = 1,
  options?: {
    openField?: boolean;
    lethality?: 'standard' | 'brutal' | 'lethal';
    biome?: DungeonBiome;
    skybox?: SkyboxTheme;
  },
): DungeonLayout {
  const rng = mulberry32((seed ^ 0x51a7b3) + depth * 3571);
  // Road ambushes are ALWAYS open, sprawling outdoor roads with ZERO giant stone cage walls!
  const openField = true;
  const lethality = options?.lethality ?? (rng() < 0.28 ? 'lethal' : rng() < 0.62 ? 'brutal' : 'standard');

  // Rich wilderness terrain variety: Forests, Mountain Passes, Rolling Hills, Misty Moors, and Red Ridges!
  type AmbushTerrain = 'forestRoad' | 'mountainPass' | 'highlandHills' | 'mistyMoor' | 'bloodRidge';
  const terrainPickRoll = rng();
  const terrain: AmbushTerrain =
    options?.biome === 'swamp'
      ? 'mistyMoor'
      : options?.biome === 'red_night'
        ? 'bloodRidge'
        : options?.biome === 'basalt_columns'
          ? 'mountainPass'
          : options?.biome === 'amber_dunes'
            ? 'highlandHills'
            : options?.biome === 'forest'
              ? 'forestRoad'
              : terrainPickRoll < 0.28
                ? 'forestRoad'
                : terrainPickRoll < 0.52
                  ? 'mountainPass'
                  : terrainPickRoll < 0.74
                    ? 'highlandHills'
                    : terrainPickRoll < 0.88
                      ? 'mistyMoor'
                      : 'bloodRidge';

  const biome: DungeonBiome =
    terrain === 'mountainPass'
      ? 'basalt_columns'
      : terrain === 'highlandHills'
        ? 'amber_dunes'
        : terrain === 'mistyMoor'
          ? 'swamp'
          : terrain === 'bloodRidge'
            ? 'red_night'
            : 'forest';

  const gridSize = 48;
  const tileSize = DUNGEON_TILE_SIZE;
  const tiles: DungeonTile[] = new Array(gridSize * gridSize);
  const midG = Math.floor(gridSize / 2);

  // Gently meandering country road centerline across the open landscape
  const roadPhase = rng() * Math.PI * 2;
  const roadCenterAt = (gz: number) =>
    midG + Math.round(Math.sin(gz * 0.14 + roadPhase) * (terrain === 'mountainPass' ? 2.4 : 2.0));

  for (let gz = 0; gz < gridSize; gz++) {
    const roadX = roadCenterAt(gz);
    for (let gx = 0; gx < gridSize; gx++) {
      // Only invisible outer 1-tile boundary clamps movement (dungeonMesh draws ZERO stone walls!)
      const border = gx === 0 || gx === gridSize - 1 || gz === 0 || gz === gridSize - 1;
      const distFromRoad = Math.abs(gx - roadX);
      const isRoad = distFromRoad <= 1 && !border;

      // Rolling hills & rocky mountain slopes off-road while keeping the main highway smooth & traversable!
      let elev = 0;
      if (!border && distFromRoad >= 3) {
        const edgeFade = Math.min(1, (distFromRoad - 2) / 5);
        if (terrain === 'mountainPass') {
          const ridge = Math.abs(Math.sin(gx * 0.28 + gz * 0.19) + Math.cos(gz * 0.24 - gx * 0.15));
          elev = Math.round(edgeFade * ridge * 1.45 * 4) / 4;
        } else if (terrain === 'highlandHills') {
          const wave = (Math.sin(gx * 0.22 + roadPhase) + Math.cos(gz * 0.2)) * 0.5 + 0.5;
          elev = Math.round(edgeFade * wave * 1.1 * 4) / 4;
        }
      }

      const baseFloor: FloorStyle =
        terrain === 'mountainPass'
          ? 'basalt_columns'
          : terrain === 'highlandHills'
            ? 'amber_dunes'
            : terrain === 'mistyMoor'
              ? 'swamp'
              : terrain === 'bloodRidge'
                ? 'red_night'
                : 'forest';
      const roadFloor: FloorStyle =
        terrain === 'mistyMoor' ? 'boardwalk' : terrain === 'mountainPass' ? 'caves' : 'flagstone';
      tiles[gz * gridSize + gx] = {
        gx,
        gz,
        solid: border,
        roomId: border ? -1 : 0,
        elevation: elev,
        ceilingY: 36,
        openSky: !border,
        isPlatform: false,
        pitFloorY: 0,
        rampDir: null,
        rampLowY: elev,
        rampHighY: elev,
        floorStyle: isRoad ? roadFloor : baseFloor,
        wallStyle: biome,
      };
    }
  }

  const spawnRoadG = roadCenterAt(gridSize - 4);
  const exitRoadG = roadCenterAt(3);
  const spawnX = gridToWorldCenter(spawnRoadG, gridSize, tileSize);
  const spawnZ = gridToWorldCenter(gridSize - 4, gridSize, tileSize);
  const exitX = gridToWorldCenter(exitRoadG, gridSize, tileSize);
  const exitZ = gridToWorldCenter(3, gridSize, tileSize);

  const terrainTitle =
    terrain === 'mountainPass'
      ? 'MOUNTAIN PASS ROAD'
      : terrain === 'highlandHills'
        ? 'HIGHLAND HILLS ROAD'
        : terrain === 'mistyMoor'
          ? 'MISTY MOOR CAUSEWAY'
          : terrain === 'bloodRidge'
            ? 'RED STEPPE HIGHWAY'
            : 'WOODLAND FOREST ROAD';

  const roomName =
    lethality === 'lethal'
      ? `LETHAL ${terrainTitle} AMBUSH`
      : `${terrainTitle} AMBUSH`;

  const room: DungeonRoom = {
    id: 0,
    kind: 'courtyard',
    biome,
    name: roomName,
    x: 1,
    z: 1,
    w: gridSize - 2,
    h: gridSize - 2,
    elevation: 0,
    ceilingY: 36,
    openSky: true,
    centerX: spawnX,
    centerZ: gridToWorldCenter(midG, gridSize, tileSize),
    depth,
  };

  // Natural open wilderness trees & rocky crag outcrops framing the sprawling countryside
  const trees: DungeonTree[] = [];
  const rocks: PropNode[] = [];
  const treeChance =
    terrain === 'forestRoad'
      ? 0.24
      : terrain === 'mistyMoor'
        ? 0.16
        : terrain === 'highlandHills'
          ? 0.09
          : terrain === 'mountainPass'
            ? 0.08
            : 0.06;
  const rockChance =
    terrain === 'mountainPass'
      ? 0.18
      : terrain === 'highlandHills'
        ? 0.09
        : terrain === 'bloodRidge'
          ? 0.08
          : 0.04;

  for (let gz = 2; gz < gridSize - 2; gz++) {
    const roadX = roadCenterAt(gz);
    for (let gx = 2; gx < gridSize - 2; gx++) {
      const distFromRoad = Math.abs(gx - roadX);
      if (distFromRoad <= 2) continue;
      const tile = tiles[gz * gridSize + gx];
      const wx = gridToWorldCenter(gx, gridSize, tileSize) + (rng() - 0.5) * 1.4;
      const wz = gridToWorldCenter(gz, gridSize, tileSize) + (rng() - 0.5) * 1.4;
      if (Math.hypot(wx - spawnX, wz - spawnZ) < 7.5) continue;
      if (Math.hypot(wx - exitX, wz - exitZ) < 6.5) continue;

      if (rng() < treeChance && !trees.some((t) => Math.hypot(t.x - wx, t.z - wz) < 4.2)) {
        const tKind = pickTreeKindForBiome(biome, rng);
        trees.push({
          x: wx,
          y: tile.elevation,
          z: wz,
          scale: 0.95 + rng() * 0.7,
          variant: Math.floor(rng() * 3),
          isWeeping: tKind === 'willow',
          treeKind: tKind,
        });
      } else if (rng() < rockChance && !rocks.some((r) => Math.hypot(r.x - wx, r.z - wz) < 3.8)) {
        rocks.push({
          x: wx,
          y: tile.elevation,
          z: wz,
          scale: terrain === 'mountainPass' ? 1.15 + rng() * 0.95 : 0.78 + rng() * 0.65,
          variant: Math.floor(rng() * 3),
          rotationY: rng() * Math.PI * 2,
        });
      }
    }
  }

  const ambushPool: EnemyArchetype[] =
    lethality === 'lethal'
      ? ['yaktaur', 'centaur', 'redTransmigrant', 'swampHag', 'deathKnight', 'ogre', 'deepElfPyro']
      : lethality === 'brutal'
        ? ['centaur', 'yaktaur', 'orcWizard', 'swampHag', 'spriggan', 'ogre', 'floatingEye']
        : ['hobgoblin', 'killerBee', 'centaur', 'orcWizard', 'spriggan'];

  const enemySpawns: EnemySpawn[] = [];
  const count =
    lethality === 'lethal'
      ? 14 + Math.min(6, depth * 2)
      : lethality === 'brutal'
        ? 11 + Math.min(5, depth)
        : 8 + Math.min(4, depth);
  const depthScale = 1 + (depth - 1) * 0.25 + (lethality === 'lethal' ? 0.22 : lethality === 'brutal' ? 0.1 : 0.02);

  let nextId = 0;
  if (lethality === 'lethal' || lethality === 'brutal') {
    const capSpec = ENEMY_SPECS.dreadCaptain;
    const midRoadX = gridToWorldCenter(roadCenterAt(midG), gridSize, tileSize);
    const midRoadZ = (spawnZ + exitZ) * 0.5;
    enemySpawns.push({
      id: nextId++,
      archetype: 'dreadCaptain',
      name: capSpec.name,
      roomId: 0,
      x: midRoadX,
      y: sampleFloorHeight({ gridSize, tileSize, tiles }, midRoadX, midRoadZ),
      z: midRoadZ,
      facingYaw: 0,
      maxHp: Math.round(capSpec.maxHp * depthScale * (lethality === 'lethal' ? 1.0 : 0.78)),
      forceCredit: capSpec.forceCredit,
      isBoss: lethality === 'lethal',
    });
  }

  // Distribute raiders across 3 open-road ambush waves
  const roadSpan = Math.max(16, spawnZ - exitZ - 16);
  for (let i = 0; i < count; i++) {
    const arch = ambushPool[Math.floor(rng() * ambushPool.length)];
    const spec = ENEMY_SPECS[arch];
    const wave = i % 3;
    const waveT = (wave + 0.15 + rng() * 0.7) / 3;
    const side = i % 2 === 0 ? -1 : 1;
    const ez = exitZ + 6 + waveT * roadSpan;
    const gzEst = Math.max(2, Math.min(gridSize - 3, worldToGrid(ez, gridSize, tileSize)));
    const roadXAtZ = gridToWorldCenter(roadCenterAt(gzEst), gridSize, tileSize);
    const ex = roadXAtZ + side * (4.5 + rng() * 20);
    const ey = sampleFloorHeight({ gridSize, tileSize, tiles }, ex, ez);
    enemySpawns.push({
      id: nextId++,
      archetype: arch,
      name: spec.name,
      roomId: 0,
      x: ex,
      y: ey,
      z: ez,
      facingYaw: Math.atan2(spawnX - ex, spawnZ - ez),
      maxHp: Math.round(spec.maxHp * depthScale),
      forceCredit: spec.forceCredit,
    });
  }

  const lootSpawns: LootSpawn[] = [
    {
      id: 1,
      itemId: rng() < 0.45 ? 'potionHealing' : rng() < 0.75 ? 'potionHealWounds' : 'scrollBlink',
      quantity: 1,
      x: spawnX + 3.2,
      y: sampleFloorHeight({ gridSize, tileSize, tiles }, spawnX + 3.2, spawnZ - 8.5),
      z: spawnZ - 8.5,
    },
    {
      id: 2,
      itemId: rng() < 0.5 ? 'arrowBundle' : 'scrollTeleport',
      quantity: 1,
      x: spawnX - 3.6,
      y: sampleFloorHeight({ gridSize, tileSize, tiles }, spawnX - 3.6, (spawnZ + exitZ) * 0.5 + 4),
      z: (spawnZ + exitZ) * 0.5 + 4,
    },
  ];

  const downstairs: DownstairsNode = {
    roomId: 0,
    roomName: 'ROAD SIGNPOST',
    biome,
    x: exitX,
    y: 0,
    z: exitZ,
  };

  let walkableTileCount = 0;
  for (let i = 0; i < tiles.length; i++) {
    if (!tiles[i].solid) walkableTileCount++;
  }

  const fallbackSky: SkyboxTheme =
    terrain === 'bloodRidge'
      ? 'bloodCloudHorizon'
      : terrain === 'mistyMoor'
        ? 'skeletalReachMire'
        : terrain === 'mountainPass'
          ? 'invertedSeaCliffs'
          : terrain === 'highlandHills'
            ? 'hollowTwinMoons'
            : ALL_SKYBOXES[Math.abs(seed + depth * 3) % (ALL_SKYBOXES.length - ABYSS_SKYBOX_THEMES.length)];

  return {
    seed,
    depth,
    primaryBiome: biome,
    outdoorSky: true,
    skyboxTheme: options?.skybox ?? fallbackSky,
    gridSize,
    tileSize,
    tiles,
    rooms: [room],
    pillars: [],
    trees,
    rocks,
    braziers: [],
    altars: [],
    doors: [],
    vaultChests: [],
    isOpenField: openField,
    ambushLethality: lethality,
    downstairs,
    lootSpawns,
    enemySpawns,
    totalForcePool: 0,
    requiredForceCredit: 0,
    playerSpawn: { x: spawnX, y: 0, z: spawnZ, yaw: 0 },
    walkableTileCount,
  };
}

export function getDungeonDecorColliderRadius(kind: DungeonDecorKind, scale: number): number {
  switch (kind) {
    case 'crateStack':
      return 0.74 * scale;
    case 'tombstone':
      return 0.48 * scale;
    case 'giantMushroom':
      return 0.42 * scale;
    case 'crystalSpire':
      return 0.56 * scale;
    case 'ossuaryAlcove':
      return 0.68 * scale;
    case 'hangingCage':
      return 0.48 * scale;
    case 'steamConduit':
      return 0.54 * scale;
    case 'coralArch':
      return 0.64 * scale;
    case 'frozenReliquary':
      return 0.56 * scale;
    case 'fleshPod':
      return 0.58 * scale;
    case 'basaltCairn':
      return 0.62 * scale;
    case 'sporeLantern':
      return 0.42 * scale;
    case 'bloodFont':
      return 0.64 * scale;
    case 'sandstoneObelisk':
      return 0.54 * scale;
    case 'chainWinch':
      return 0.60 * scale;
    case 'alchemicalStill':
      return 0.56 * scale;
    case 'ironBrazier':
    default:
      return 0.50 * scale;
  }
}

export function getAnomalyColliderRadius(kind: MysteryAnomalyKind, scale: number): number {
  switch (kind) {
    case 'signalPylon':
      return 0.36 * scale;
    case 'calendarStela':
      return 0.54 * scale;
    case 'glassMonolith':
      return 0.60 * scale;
    case 'skyStairs':
      return 0.92 * scale;
    case 'surveyTripod':
      return 0.44 * scale;
    case 'ironCargo':
      return 0.72 * scale;
    case 'blueObelisk':
    default:
      return 0.52 * scale;
  }
}

export function resolveDungeonCollisions(
  dungeon: DungeonLayout,
  x: number,
  z: number,
  entityY: number,
  radius: number,
  maxStepUp = MAX_STEP_UP,
): { x: number; z: number } {
  let rx = x;
  let rz = z;
  const ts = dungeon.tileSize;
  const half = ts * 0.5;

  const pushCircle = (cx: number, cz: number, objRadius: number) => {
    const px = rx - cx;
    const pz = rz - cz;
    const minDist = radius + objRadius;
    const dSq = px * px + pz * pz;
    if (dSq < minDist * minDist) {
      const d = Math.sqrt(dSq);
      if (d > 0.0001) {
        const push = minDist - d;
        rx += (px / d) * push;
        rz += (pz / d) * push;
      } else {
        rz += minDist;
      }
    }
  };

  const pushAabb = (cx: number, cz: number, halfW: number, halfD: number) => {
    const minX = cx - halfW;
    const maxX = cx + halfW;
    const minZ = cz - halfD;
    const maxZ = cz + halfD;
    const closestX = Math.max(minX, Math.min(maxX, rx));
    const closestZ = Math.max(minZ, Math.min(maxZ, rz));
    const ox = rx - closestX;
    const oz = rz - closestZ;
    const dSq = ox * ox + oz * oz;
    if (dSq < radius * radius) {
      const d = Math.sqrt(dSq);
      if (d > 0.0001) {
        const push = radius - d;
        rx += (ox / d) * push;
        rz += (oz / d) * push;
      } else {
        const dl = Math.abs(rx - minX);
        const dr = Math.abs(maxX - rx);
        const dt = Math.abs(rz - minZ);
        const db = Math.abs(maxZ - rz);
        const m = Math.min(dl, dr, dt, db);
        if (m === dl) rx = minX - radius;
        else if (m === dr) rx = maxX + radius;
        else if (m === dt) rz = minZ - radius;
        else rz = maxZ + radius;
      }
    }
  };

  for (let pass = 0; pass < 2; pass++) {
    const gxCenter = worldToGrid(rx, dungeon.gridSize, ts);
    const gzCenter = worldToGrid(rz, dungeon.gridSize, ts);

    for (let dz = -1; dz <= 1; dz++) {
      for (let dx = -1; dx <= 1; dx++) {
        const gx = gxCenter + dx;
        const gz = gzCenter + dz;
        const tile = getTile(dungeon, gx, gz);

        let blocks = false;
        if (!tile || tile.solid) {
          blocks = true;
        } else {
          const nbFloor = tile.rampDir ? tile.rampLowY : tile.elevation;
          if (nbFloor > entityY + maxStepUp) {
            blocks = true;
          }
        }
        if (!blocks) continue;

        const cx = gridToWorldCenter(gx, dungeon.gridSize, ts);
        const cz = gridToWorldCenter(gz, dungeon.gridSize, ts);
        pushAabb(cx, cz, half, half);
      }
    }

    for (let i = 0; i < dungeon.pillars.length; i++) {
      const p = dungeon.pillars[i];
      pushCircle(p.x, p.z, p.radius);
    }

    for (let i = 0; i < dungeon.trees.length; i++) {
      const tr = dungeon.trees[i];
      pushCircle(tr.x, tr.z, 0.42 * tr.scale);
    }

    // Solid 3D Dungeon Props (Crates/Barrels, Tombstones, Giant Mushrooms, Crystal Spires, Iron Braziers)
    if (dungeon.decorProps) {
      for (let i = 0; i < dungeon.decorProps.length; i++) {
        const dp = dungeon.decorProps[i];
        if (entityY > dp.y + 2.1 * dp.scale) continue;
        pushCircle(dp.x, dp.z, getDungeonDecorColliderRadius(dp.kind, dp.scale));
      }
    }

    // Solid 3D Stone God Altars
    if (dungeon.altars) {
      for (let i = 0; i < dungeon.altars.length; i++) {
        const altar = dungeon.altars[i];
        if (entityY > altar.y + 2.2) continue;
        pushCircle(altar.x, altar.z, 0.86);
      }
    }

    // Solid Tall Surreal Monoliths / Pylons / Stelae / Obelisks
    if (dungeon.anomalies) {
      for (let i = 0; i < dungeon.anomalies.length; i++) {
        const an = dungeon.anomalies[i];
        if (entityY > an.y + 3.8 * an.scale) continue;
        pushCircle(an.x, an.z, getAnomalyColliderRadius(an.kind, an.scale));
      }
    }

    // Solid Rough 3D Boulders
    if (dungeon.rocks) {
      for (let i = 0; i < dungeon.rocks.length; i++) {
        const rk = dungeon.rocks[i];
        if (entityY > rk.y + 0.9 * rk.scale) continue;
        pushCircle(rk.x, rk.z, 0.56 * rk.scale);
      }
    }

    // Solid Treasure Vault Chests
    if (dungeon.vaultChests) {
      for (let i = 0; i < dungeon.vaultChests.length; i++) {
        const vc = dungeon.vaultChests[i];
        if (entityY > vc.y + 1.05) continue;
        pushAabb(vc.x, vc.z, 0.8, 0.52);
      }
    }

    // Solid Subterranean Bazaar Stall Counter
    if (dungeon.bazaarVault && entityY < dungeon.bazaarVault.y + 2.8) {
      pushAabb(dungeon.bazaarVault.x, dungeon.bazaarVault.z, 1.42, 0.6);
    }

    // Solid Occult Cult Sanctum Central Plinth & Veiled Idol
    if (dungeon.cultSanctum && entityY < dungeon.cultSanctum.y + 3.4) {
      pushCircle(dungeon.cultSanctum.x, dungeon.cultSanctum.z, 0.85);
    }

    // Solid Closed Dungeon Doors (open doors let players, enemies, and projectiles pass freely)
    if (dungeon.doors) {
      for (let i = 0; i < dungeon.doors.length; i++) {
        const door = dungeon.doors[i];
        if (door.open) continue;
        if (entityY > door.y + 3.2) continue;
        const halfSpan = ts * 0.48;
        const halfThick = 0.24;
        if (door.axis === 'NS') {
          pushAabb(door.x, door.z, halfThick, halfSpan);
        } else {
          pushAabb(door.x, door.z, halfSpan, halfThick);
        }
      }
    }

    // Solid Twin Archway Posts on Upstairs Escape Gate (center doorway stays wide open!)
    if (dungeon.upstairs && entityY < dungeon.upstairs.y + 3.2) {
      pushCircle(dungeon.upstairs.x - 1.05, dungeon.upstairs.z, 0.24);
      pushCircle(dungeon.upstairs.x + 1.05, dungeon.upstairs.z, 0.24);
    }

    // Solid Twin Void Pillars flanking D:10 Abyssal Rift Gate (center rift stays open!)
    if (dungeon.abyssGate && entityY < dungeon.abyssGate.y + 4.2) {
      pushCircle(dungeon.abyssGate.x - 1.65, dungeon.abyssGate.z, 0.4);
      pushCircle(dungeon.abyssGate.x + 1.65, dungeon.abyssGate.z, 0.4);
    }
  }

  return { x: rx, z: rz };
}

function segmentIntersectsAabb2D(
  ax: number,
  az: number,
  bx: number,
  bz: number,
  minX: number,
  maxX: number,
  minZ: number,
  maxZ: number,
): boolean {
  let tMin = 0;
  let tMax = 1;
  const dx = bx - ax;
  const dz = bz - az;

  if (Math.abs(dx) < 1e-6) {
    if (ax < minX || ax > maxX) return false;
  } else {
    let t1 = (minX - ax) / dx;
    let t2 = (maxX - ax) / dx;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  if (Math.abs(dz) < 1e-6) {
    if (az < minZ || az > maxZ) return false;
  } else {
    let t1 = (minZ - az) / dz;
    let t2 = (maxZ - az) / dz;
    if (t1 > t2) {
      const tmp = t1;
      t1 = t2;
      t2 = tmp;
    }
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return false;
  }

  return tMax >= 0 && tMin <= 1;
}

export function hasDungeonLineOfSight(
  dungeon: DungeonLayout,
  ax: number,
  az: number,
  bx: number,
  bz: number,
): boolean {
  const dx = bx - ax;
  const dz = bz - az;
  const distSq = dx * dx + dz * dz;
  const dist = Math.sqrt(distSq);
  if (dist < 0.2) return true;

  // 1. Solid wall tile raymarch
  const steps = Math.ceil(dist / 0.72);
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const sx = ax + dx * t;
    const sz = az + dz * t;
    const gx = worldToGrid(sx, dungeon.gridSize, dungeon.tileSize);
    const gz = worldToGrid(sz, dungeon.gridSize, dungeon.tileSize);
    const tile = getTile(dungeon, gx, gz);
    if (!tile || tile.solid) return false;
  }

  // 2. Solid stone pillars block line of sight (enables authentic pillar dancing!)
  if (dungeon.pillars && dungeon.pillars.length > 0) {
    for (let i = 0; i < dungeon.pillars.length; i++) {
      const p = dungeon.pillars[i];
      const effR = p.radius * 0.92;
      const t = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az) * dz) / distSq));
      if (t <= 0.02 || t >= 0.98) continue;
      const closestX = ax + dx * t;
      const closestZ = az + dz * t;
      const px = p.x - closestX;
      const pz = p.z - closestZ;
      if (px * px + pz * pz <= effR * effR) {
        return false;
      }
    }
  }

  // 3. Closed dungeon doors block line of sight until swung open
  if (dungeon.doors && dungeon.doors.length > 0) {
    const halfSpan = dungeon.tileSize * 0.48;
    const halfThick = 0.22;
    for (let i = 0; i < dungeon.doors.length; i++) {
      const door = dungeon.doors[i];
      if (door.open) continue;
      const hw = door.axis === 'NS' ? halfThick : halfSpan;
      const hd = door.axis === 'NS' ? halfSpan : halfThick;
      if (
        segmentIntersectsAabb2D(
          ax,
          az,
          bx,
          bz,
          door.x - hw,
          door.x + hw,
          door.z - hd,
          door.z + hd,
        )
      ) {
        return false;
      }
    }
  }

  return true;
}

export function revealExploredTiles(
  dungeon: DungeonLayout,
  explored: Uint8Array,
  discoveredRooms: Set<number>,
  worldX: number,
  worldZ: number,
  tileRadius = 4,
): { roomName: string; biome: DungeonBiome } {
  const pgx = worldToGrid(worldX, dungeon.gridSize, dungeon.tileSize);
  const pgz = worldToGrid(worldZ, dungeon.gridSize, dungeon.tileSize);
  const centerTile = getTile(dungeon, pgx, pgz);
  let roomName = 'CONNECTING PASSAGE';
  let biome: DungeonBiome = centerTile ? centerTile.wallStyle : dungeon.primaryBiome;

  if (centerTile && centerTile.roomId >= 0) {
    const r = dungeon.rooms[centerTile.roomId];
    if (r) {
      roomName = r.name;
      biome = r.biome;
      discoveredRooms.add(r.id);
      for (let gz = r.z; gz < r.z + r.h; gz++) {
        for (let gx = r.x; gx < r.x + r.w; gx++) {
          explored[gz * dungeon.gridSize + gx] = 1;
        }
      }
    }
  }

  for (let dz = -tileRadius; dz <= tileRadius; dz++) {
    for (let dx = -tileRadius; dx <= tileRadius; dx++) {
      if (dx * dx + dz * dz > tileRadius * tileRadius + 1) continue;
      const gx = pgx + dx;
      const gz = pgz + dz;
      const t = getTile(dungeon, gx, gz);
      if (t && !t.solid) {
        explored[gz * dungeon.gridSize + gx] = 1;
      }
    }
  }

  return { roomName, biome };
}

export function pickShirenSpawnTile(
  dungeon: DungeonLayout,
  playerX: number,
  playerZ: number,
  rngSeed: number,
  minDist = 15,
  maxDist = 36,
): { x: number; y: number; z: number; biome: DungeonBiome } | null {
  const rng = mulberry32(rngSeed);
  const candidates: DungeonTile[] = [];

  for (let pass = 0; pass < 2 && candidates.length === 0; pass++) {
    const curMax = pass === 0 ? maxDist : maxDist * 2.1;
    for (let i = 0; i < dungeon.tiles.length; i++) {
      const t = dungeon.tiles[i];
      if (t.solid || t.rampDir !== null || t.isPlatform) continue;
      const wx = gridToWorldCenter(t.gx, dungeon.gridSize, dungeon.tileSize);
      const wz = gridToWorldCenter(t.gz, dungeon.gridSize, dungeon.tileSize);
      const d = Math.hypot(wx - playerX, wz - playerZ);
      if (d < minDist || d > curMax) continue;
      if (dungeon.pillars.some((p) => Math.hypot(p.x - wx, p.z - wz) < 1.8)) continue;
      if (hasDungeonLineOfSight(dungeon, playerX, playerZ, wx, wz)) continue;
      candidates.push(t);
    }
  }

  if (candidates.length === 0) return null;
  const pick = candidates[Math.floor(rng() * candidates.length)];
  const wx = gridToWorldCenter(pick.gx, dungeon.gridSize, dungeon.tileSize);
  const wz = gridToWorldCenter(pick.gz, dungeon.gridSize, dungeon.tileSize);
  return { x: wx, y: pick.elevation, z: wz, biome: pick.wallStyle };
}
