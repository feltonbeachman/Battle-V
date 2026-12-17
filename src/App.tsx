import React, { useCallback, useEffect, useRef, useState } from 'react';
import { CultSanctumModal } from './components/CultSanctumModal';
import { DungeonAltarModal } from './components/DungeonAltarModal';
import { DungeonBazaarModal } from './components/DungeonBazaarModal';
import { GameHud } from './components/GameHud';
import { GameOverlays } from './components/GameOverlays';
import { InteriorPatronModal } from './components/InteriorPatronModal';
import { InventoryDrawer, type MenuTab } from './components/InventoryDrawer';
import { NpcQuestModal } from './components/NpcQuestModal';
import { OpeningLetterModal } from './components/OpeningLetterModal';
import { OptionsManualModal } from './components/OptionsManualModal';
import { TownBuildingModal } from './components/TownBuildingModal';
import { TownNoticeModal } from './components/TownNoticeModal';
import { createInitialSkills } from './game/content';
import { ALL_BIOMES, ALL_SKYBOXES } from './game/dungeon';
import { generateOpeningLetter } from './game/lore';
import { MarbleHallEngine, type AutomapSnapshot } from './game/scene';
import { createInitialRpState } from './game/simulation';
import { getStartingSettlement } from './game/world';
import type {
  DaggerfallQuest,
  DungeonBiome,
  EnchantableArmourSlot,
  GamePhase,
  GodId,
  HudSnapshot,
  RpActionKind,
  SkillId,
  SkyboxTheme,
  SpellId,
  TravelMode,
  WorldSettlement,
} from './game/types';

const VALID_SKYBOXES = new Set<SkyboxTheme>(ALL_SKYBOXES);
const VALID_BIOMES = new Set<DungeonBiome>(ALL_BIOMES);

function parseInitialParams(): {
  phase: GamePhase;
  seed?: number;
  outdoor?: boolean;
  autoEnterDungeon: boolean;
  autoEnterTavern: boolean;
  autoEnterShop: boolean | string;
  autoEnterCastle: boolean;
  forceCastleTown: boolean;
  forceAnomaly: boolean;
  teleportToBazaar: boolean;
  forceCult: boolean;
  teleportToCult: boolean;
  forceDragon: boolean;
  forceHydra: boolean;
  previewWeaponId?: string;
  previewShieldId?: string;
  forceShowAnimal: boolean;
  autoEcumenicalCity: boolean;
  preferredSky?: SkyboxTheme;
  preferredBiome?: DungeonBiome;
  autoOpenFieldAmbush: boolean;
  showOpeningLetter: boolean;
  initialHour?: number;
  teleportToHome: boolean;
} {
  if (typeof window === 'undefined') {
    return {
      phase: 'title',
      autoEnterDungeon: false,
      autoEnterTavern: false,
      autoEnterShop: false,
      autoEnterCastle: false,
      forceCastleTown: false,
      forceAnomaly: false,
      teleportToBazaar: false,
      forceCult: false,
      teleportToCult: false,
      forceDragon: false,
      forceHydra: false,
      forceShowAnimal: false,
      autoEcumenicalCity: false,
      autoOpenFieldAmbush: false,
      showOpeningLetter: false,
      teleportToHome: false,
    };
  }
  const params = new URLSearchParams(window.location.search);
  const phase: GamePhase = params.get('autostart') === '1' ? 'playing' : 'title';
  const seedRaw = params.get('seed');
  const parsedSeed = seedRaw !== null ? Number.parseInt(seedRaw, 10) : NaN;
  const seed = Number.isFinite(parsedSeed) ? parsedSeed : undefined;
  const outdoorRaw = params.get('outdoor');
  const outdoor = outdoorRaw === '1' ? true : outdoorRaw === '0' ? false : undefined;
  const biomeRaw = params.get('biome') as DungeonBiome | null;
  const preferredBiome = biomeRaw && VALID_BIOMES.has(biomeRaw) ? biomeRaw : undefined;
  const forceDragon = params.get('dragon') === '1';
  const forceHydra = params.get('hydra') === '1';
  const previewWeaponId = params.get('weapon') ?? undefined;
  const previewShieldId = params.get('shield') ?? undefined;
  const autoEnterDungeon =
    params.get('dungeon') === '1' || Boolean(preferredBiome) || forceDragon || forceHydra;
  const autoEnterTavern = params.get('tavern') === '1';
  const shopParam = params.get('shop');
  const autoEnterShop: boolean | string =
    shopParam === '1' ? true : shopParam ? shopParam : false;
  const autoEnterCastle = params.get('castle') === '1';
  const forceCastleTown = params.get('castletown') === '1' || autoEnterCastle;
  const forceAnomaly = params.get('anomaly') === '1';
  const teleportToBazaar = params.get('bazaar') === '1';
  const forceCult = params.get('cult') === '1';
  const teleportToCult = params.get('cult') === '1';
  const forceShowAnimal = params.get('animal') === '1';
  const autoEcumenicalCity = params.get('templecity') === '1';
  const autoOpenFieldAmbush = params.get('ambush') === 'field';
  const showOpeningLetter = params.get('letter') === '1';
  const skyRaw = params.get('sky') as SkyboxTheme | null;
  const preferredSky = skyRaw && VALID_SKYBOXES.has(skyRaw) ? skyRaw : undefined;
  const hourRaw = params.get('hour');
  const timeRaw = params.get('time');
  const parsedHour = hourRaw !== null ? Number.parseFloat(hourRaw) : NaN;
  const initialHour = Number.isFinite(parsedHour)
    ? parsedHour
    : timeRaw === 'night'
      ? 23
      : timeRaw === 'dusk'
        ? 18.5
        : timeRaw === 'dawn'
          ? 6
          : timeRaw === 'day'
            ? 10.5
            : undefined;
  const teleportToHome = params.get('home') === '1';
  return {
    phase,
    seed,
    outdoor,
    autoEnterDungeon,
    autoEnterTavern,
    autoEnterShop,
    autoEnterCastle,
    forceCastleTown,
    forceAnomaly,
    teleportToBazaar,
    forceCult,
    teleportToCult,
    forceDragon,
    forceHydra,
    previewWeaponId,
    previewShieldId,
    forceShowAnimal,
    autoEcumenicalCity,
    preferredSky,
    preferredBiome,
    autoOpenFieldAmbush,
    showOpeningLetter,
    initialHour,
    teleportToHome,
  };
}

const DEFAULT_SETTLEMENT = getStartingSettlement(1996);
const DEFAULT_RP = createInitialRpState(1996);
const DEFAULT_LETTER = generateOpeningLetter(1996, DEFAULT_RP.heroName, DEFAULT_SETTLEMENT.name);

const INITIAL_HUD: HudSnapshot = {
  phase: 'title',
  outcome: 'none',
  openingLetter: DEFAULT_LETTER,
  openingLetterOpen: false,
  classId: 'fighter',
  className: 'WANDERER',
  seed: 1996,
  worldSeed: 1996,
  locationMode: 'town',
  worldDay: 1,
  worldHour: 8.5,
  timeOfDayPhase: 'day',
  isNight: false,
  gold: 65,
  currentSettlement: DEFAULT_SETTLEMENT,
  activeQuests: [],
  activeDungeonQuest: null,
  questRelicCollected: false,
  questRelicName: null,
  nearbyNpc: null,
  nearbyBuilding: null,
  nearbyBuildingLockReason: null,
  nearbyAnimal: null,
  nearbyGrave: null,
  activeGrave: null,
  nearbyDungeonAltar: null,
  nearbyVaultChest: null,
  nearbyDoor: null,
  nearbyBazaarVault: null,
  bazaarModalOpen: false,
  nearbyCultSanctum: null,
  cultModalOpen: false,
  nearTownCenterpiece: false,
  townCenterpiece: 'fountain',
  townLore: {
    motto: 'By salt and iron, we endure.',
    history: 'Built on old flagstones where travelers barter news before the rains.',
    signatureDish: 'Spiced Mutton & Barley Broth',
    omen: 'The bells ring flat before a deep delve.',
    notices: ['Keep your lanterns lit past dusk.'],
  },
  nearTownGate: false,
  nearTavernExit: false,
  nearbyTavernPatron: null,
  nearbyInteractables: [],
  selectedInteractIndex: 0,
  tavernName: null,
  interiorKind: null,
  townArchetypeLabel: 'CROSSROADS QUARTER',
  isEcumenicalCity: false,
  pendingRoadDestinationName: null,
  rp: DEFAULT_RP,
  depth: 1,
  outdoorSky: true,
  skyboxTheme: DEFAULT_SETTLEMENT.skyboxTheme,
  primaryBiome: DEFAULT_SETTLEMENT.biome,
  currentBiome: DEFAULT_SETTLEMENT.biome,
  playerHp: 96,
  playerMaxHp: 96,
  playerAmmo: 12,
  playerYaw: 0,
  stats: {
    xl: 1,
    xp: 0,
    nextXp: 260,
    baseStr: 10,
    baseInt: 10,
    baseDex: 10,
    baseRanged: 2,
    baseMr: 24,
    str: 10,
    int: 10,
    dex: 10,
    rangedSkill: 2,
    ac: 0,
    gdr: 0,
    ev: 10,
    sh: 0,
    mr: 24,
    mrPips: 0,
    mrResistPct: 21,
    spellPower: 140,
    speedBonus: 0,
    jumpBonus: 0,
    weaponEnchant: 0,
    armourEnchant: 0,
    destroyerRank: 1,
    pendingStatPoints: 0,
    fireRes: 0,
    coldRes: 0,
    negRes: 0,
    elecRes: false,
    corrRes: false,
    poisonRes: false,
    slayBonus: 0,
    reflectChance: 0,
    stealthRating: 0,
    regenPerSec: 0,
    clarity: false,
    seeInvisible: false,
    activeForm: null,
    weaponBrandOverride: null,
  },
  equipment: {
    weaponId: 'shortSword',
    shieldId: null,
    headId: null,
    bodyId: null,
    legsId: null,
    cloakId: null,
    glovesId: null,
    bootsId: null,
    ringId: null,
    ring2Id: null,
    amuletId: null,
    talismanId: null,
    equippedSpellId: 'magicDart',
    equippedQuickItemId: null,
  },
  armourSlotEnchants: {},
  inventory: [],
  knownSpells: ['magicDart'],
  ownedSpellbooks: [],
  spellLibrary: ['magicDart'],
  spellCharges: { magicDart: 4 },
  spellSlots: { 1: 4, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
  maxSpellSlots: { 1: 4, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0 },
  skills: createInitialSkills(),
  cooldowns: {},
  cooldownTotals: {},
  actionLockTimer: 0,
  statuses: [],
  mutations: [],
  stealthMode: false,
  evocableCharges: {},
  activeEnemyName: '',
  enemyHp: 0,
  enemyMaxHp: 100,
  enemyMr: 20,
  enemyHexLabels: [],
  enemyHydraHeads: 0,
  enemyState: 'patrol',
  enemyIsGiga: false,
  enemyVisible: false,
  gigaActive: false,
  gigaCountdownSec: 120,
  pendingStatPoints: 0,
  godId: 'none',
  piety: 0,
  pietyStars: 0,
  penanceGodId: 'none',
  penanceRemaining: 0,
  rank: 0,
  rankTierLabel: 'DORMANT',
  rankTierColor: '#93c5fd',
  rankXpMult: 1,
  rankPriceMult: 1,
  maxDungeonDepthUnlocked: 1,
  inAbyss: false,
  abyssCleared: false,
  hasAbyssalHeart: false,
  sovereignUnlockModalOpen: false,
  sovereignRulerSettlementId: null,
  sovereignRulerSettlementName: null,
  sovereignRulerWx: 0,
  sovereignRulerWz: 0,
  hasSarxolithCrown: false,
  ascentActive: false,
  nearUpstairs: false,
  nearAbyssGate: false,
  victoryAchieved: false,
  victoryModalOpen: false,
  endlessMode: false,
  score: 0,
  causeOfDeath: '',
  alliesCount: 0,
  isAmbush: false,
  isOpenFieldAmbush: false,
  ambushLethality: 'standard',
  ambushDestinationName: null,
  isOpeningDungeon: false,
  openingNarration: null,
  nearDownstairs: false,
  stairsUnlocked: true,
  forcesCurrent: 0,
  forcesTarget: 0,
  stairsBearingRad: 0,
  stairsDistance: 0,
  objectiveLabel: 'QUEST NPC',
  enemiesSlain: 0,
  livingEnemies: 0,
  shirenThreatTier: 0,
  whisperText: '',
  whisperTimer: 0,
  feedText: '',
  feedTimer: 0,
  currentRoomName: DEFAULT_SETTLEMENT.name,
  exploredPct: 100,
  mapOpen: false,
  worldMapOpen: false,
  optionsOpen: false,
  inventoryOpen: false,
  spellDrawerOpen: false,
  consumablesDrawerOpen: false,
  enchantArmourPickerOpen: false,
  amnesiaPickerOpen: false,
  npcDialogNpcId: null,
  openBuildingId: null,
  activeInteriorPatronId: null,
  activeDungeonAltarGodId: null,
  townNoticeOpen: false,
  weaponClass: 'sword',
  weaponElement: 'iron',
  weaponName: 'Short Sword',
  weaponRanged: false,
  swingLabel: 'Ready',
  swingStage: 'idle',
  pointerLocked: false,
  hitMarkerTimer: 0,
  shieldBlockFlashTimer: 0,
  hurtFlashTimer: 0,
  muted: false,
  masterVolume: 0.9,
  musicVolume: 0.85,
  sfxVolume: 0.75,
  musicTrackName: 'ASHEN SIGNAL',
  musicTrackMood: 'breakbeat',
  runStats: {
    elapsedTime: 0,
    floorTime: 0,
    depth: 1,
    hitsLanded: 0,
    aerialCrits: 0,
    shieldBlocks: 0,
    damageTaken: 0,
    jumps: 0,
    enemiesSlain: 0,
    enemiesSpawned: 0,
    itemsLooted: 0,
    roomsDiscovered: 1,
    questsCompleted: 0,
    citiesVisited: 1,
  },
};

export function App() {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const swordCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const engineRef = useRef<MarbleHallEngine | null>(null);
  const lastMinimapRefreshRef = useRef<number>(0);

  const initialParams = useRef(parseInitialParams());
  const [hud, setHud] = useState<HudSnapshot>({
    ...INITIAL_HUD,
    phase: initialParams.current.phase,
  });
  const [automap, setAutomap] = useState<AutomapSnapshot | null>(null);
  // Hero paper-doll appearance is permanent for the run (derived deterministically from worldSeed)
  const permanentAppearanceSeed = hud.worldSeed || 1996;

  useEffect(() => {
    const container = containerRef.current;
    const swordCanvas = swordCanvasRef.current;
    if (!container || !swordCanvas) return;

    const {
      phase,
      seed,
      outdoor,
      autoEnterDungeon,
      autoEnterTavern,
      autoEnterShop,
      autoEnterCastle,
      forceCastleTown,
      forceAnomaly,
      teleportToBazaar,
      forceCult,
      teleportToCult,
      forceDragon,
      forceHydra,
      previewWeaponId,
      previewShieldId,
      forceShowAnimal,
      autoEcumenicalCity,
      preferredSky,
      preferredBiome,
      autoOpenFieldAmbush,
      showOpeningLetter,
      initialHour,
      teleportToHome,
    } = initialParams.current;
    const engine = new MarbleHallEngine(
      container,
      swordCanvas,
      (snapshot) => {
        setHud(snapshot);
        const activeEngine = engineRef.current;
        if (activeEngine && snapshot.phase === 'playing') {
          const now = performance.now();
          if (snapshot.mapOpen || snapshot.inventoryOpen || now - lastMinimapRefreshRef.current >= 120) {
            lastMinimapRefreshRef.current = now;
            setAutomap(activeEngine.getAutomapSnapshot());
          }
        }
      },
      phase,
      seed,
      outdoor,
      'fighter',
      autoEnterDungeon,
      autoEnterTavern,
      preferredSky,
      autoEnterShop,
      forceShowAnimal,
      autoEcumenicalCity,
      preferredBiome,
      autoOpenFieldAmbush,
      showOpeningLetter,
      autoEnterCastle,
      forceAnomaly,
      teleportToBazaar,
      forceCult,
      teleportToCult,
      forceCastleTown,
      initialHour,
      teleportToHome,
      forceDragon,
      forceHydra,
      previewWeaponId,
      previewShieldId,
    );
    engineRef.current = engine;
    if (phase === 'playing') {
      setAutomap(engine.getAutomapSnapshot());
    }

    return () => {
      engine.dispose();
      engineRef.current = null;
    };
  }, []);

  const handleStart = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.startGame('fighter');
    setAutomap(engine.getAutomapSnapshot());
  }, []);

  const handleContinueRun = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    if (engine.continueSavedRun()) {
      setAutomap(engine.getAutomapSnapshot());
    }
  }, []);

  const handleContinueEndless = useCallback(() => {
    engineRef.current?.continueEndlessModeNow();
  }, []);

  const handleRetireVictory = useCallback(() => {
    engineRef.current?.retireVictoryToTitle();
  }, []);

  const handleDismissOpeningLetter = useCallback(() => {
    engineRef.current?.dismissOpeningLetter();
  }, []);

  const handleResume = useCallback(() => {
    engineRef.current?.resumeGame();
  }, []);

  const handleRestart = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.regenerateDungeon();
    setAutomap(engine.getAutomapSnapshot());
  }, []);

  const handleReturnTitle = useCallback(() => {
    engineRef.current?.returnToTitle();
  }, []);

  const handleOpenOptions = useCallback(() => {
    engineRef.current?.openOptions();
  }, []);

  const handleCloseOptions = useCallback(() => {
    engineRef.current?.closeOptions();
  }, []);

  const handleToggleMute = useCallback(() => {
    engineRef.current?.toggleMute();
  }, []);

  const handleSetMasterVolume = useCallback((v: number) => {
    engineRef.current?.setMasterVolume(v);
  }, []);

  const handleSetMusicVolume = useCallback((v: number) => {
    engineRef.current?.setMusicVolume(v);
  }, []);

  const handleSetSfxVolume = useCallback((v: number) => {
    engineRef.current?.setSfxVolume(v);
  }, []);

  const handleToggleMap = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.toggleMap();
    setAutomap(engine.getAutomapSnapshot());
  }, []);

  const handleToggleWorldMap = useCallback(() => {
    engineRef.current?.toggleWorldMap();
  }, []);

  const handleSwitchToWorldMap = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.closeAllDrawers();
    engine.toggleWorldMap();
  }, []);

  const handleSwitchToLocalMap = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.closeAllDrawers();
    engine.toggleMap();
    setAutomap(engine.getAutomapSnapshot());
  }, []);

  const handleToggleInventory = useCallback(() => {
    engineRef.current?.toggleInventory();
  }, []);

  const handleToggleSpellDrawer = useCallback(() => {
    engineRef.current?.toggleSpellDrawer();
  }, []);

  const handleEquipItem = useCallback((itemId: string) => {
    engineRef.current?.equipItemById(itemId);
  }, []);

  const handleUseItem = useCallback((itemId: string) => {
    engineRef.current?.useItemById(itemId);
  }, []);

  const handleCastSpell = useCallback((spellId: SpellId) => {
    engineRef.current?.castSpellById(spellId);
  }, []);

  const handleEquipSpell = useCallback((spellId: SpellId) => {
    engineRef.current?.equipSpellById(spellId);
  }, []);

  const handleMemorizeSpell = useCallback((spellId: SpellId) => {
    engineRef.current?.memorizeSpellById(spellId);
  }, []);

  const handleForgetSpell = useCallback((spellId: SpellId) => {
    engineRef.current?.forgetSpellById(spellId);
  }, []);

  const handleBindQuickItem = useCallback((itemId: string | null) => {
    engineRef.current?.equipQuickItemById(itemId);
  }, []);

  const handleCycleSkillMode = useCallback((skillId: SkillId) => {
    engineRef.current?.cycleSkillMode(skillId);
  }, []);

  const handleAllocateStat = useCallback((stat: 'str' | 'dex' | 'int') => {
    engineRef.current?.allocateStat(stat);
  }, []);

  const handleJoinGod = useCallback((godId: Exclude<GodId, 'none'>) => {
    engineRef.current?.joinGodById(godId);
  }, []);

  const handleDescend = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.descendNow();
    setAutomap(engine.getAutomapSnapshot());
  }, []);

  const handleTalkNpc = useCallback((npcId: string) => {
    engineRef.current?.openNpcDialog(npcId);
  }, []);

  const handleEnterBuilding = useCallback((buildingId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.openBuildingModal(buildingId);
    setAutomap(engine.getAutomapSnapshot());
  }, []);

  const handleEnterTavern = useCallback((buildingId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.enterTavernById(buildingId);
    setAutomap(engine.getAutomapSnapshot());
  }, []);

  const handleExitTavern = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.exitTavernNow();
    setAutomap(engine.getAutomapSnapshot());
  }, []);

  const handleTalkTavernPatron = useCallback((patronId: string) => {
    engineRef.current?.talkToTavernPatron(patronId);
  }, []);

  const handlePetAnimal = useCallback((animalId: string) => {
    engineRef.current?.petNearbyAnimal(animalId);
  }, []);

  const handleReadGrave = useCallback((graveId: string) => {
    engineRef.current?.openGraveModal(graveId);
  }, []);

  const handleOpenTownNotice = useCallback(() => {
    engineRef.current?.openTownNotice();
  }, []);

  const handleRpAction = useCallback((action: RpActionKind, targetName: string): string => {
    return engineRef.current?.performRpChoice(action, targetName) ?? '';
  }, []);

  const handleBuyItem = useCallback((buildingId: string, itemId: string) => {
    engineRef.current?.buyItemFromBuilding(buildingId, itemId);
  }, []);

  const handleSellItem = useCallback((buildingId: string, itemId: string) => {
    engineRef.current?.sellItemToBuilding(buildingId, itemId);
  }, []);

  const handleRestAtTavern = useCallback((buildingId: string, feast: boolean) => {
    engineRef.current?.restAtBuilding(buildingId, feast);
  }, []);

  const handleBuyTavernFood = useCallback((buildingId: string, foodId: string) => {
    engineRef.current?.buyFoodAtBuilding(buildingId, foodId);
  }, []);

  const handleCompleteCourierQuests = useCallback(() => {
    engineRef.current?.completeCourierQuestsNow(true);
  }, []);

  const handleCompleteNonCombatQuest = useCallback((npcId: string) => {
    engineRef.current?.completeNonCombatQuestWithNpc(npcId);
  }, []);

  const handleOpenVaultChest = useCallback((chestId: string) => {
    engineRef.current?.openVaultChestById(chestId);
  }, []);

  const handlePrayAtTemple = useCallback((buildingId: string) => {
    engineRef.current?.prayAtBuilding(buildingId);
  }, []);

  const handleAcceptQuest = useCallback((npcId: string): DaggerfallQuest | null => {
    return engineRef.current?.acceptQuestFromNpc(npcId) ?? null;
  }, []);

  const handleAcceptAndEnterDungeon = useCallback((npcId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    const quest = engine.acceptQuestFromNpc(npcId);
    if (quest && !quest.isNonCombat) {
      engine.enterQuestDungeonById(quest.id);
      setAutomap(engine.getAutomapSnapshot());
    }
  }, []);

  const handleTurnInQuest = useCallback((npcId: string) => {
    engineRef.current?.turnInQuestToNpc(npcId);
  }, []);

  const handleTravelToSettlement = useCallback(
    (settlement: WorldSettlement, mode: TravelMode) => {
      const engine = engineRef.current;
      if (!engine) return;
      engine.travelToSettlementByData(settlement, mode);
      setAutomap(engine.getAutomapSnapshot());
    },
    [],
  );

  const handleEnterQuestDungeon = useCallback((questId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.enterQuestDungeonById(questId);
    setAutomap(engine.getAutomapSnapshot());
  }, []);

  const handleTravelToQuestGiver = useCallback((quest: DaggerfallQuest) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.travelToQuestGiverTown(quest);
    setAutomap(engine.getAutomapSnapshot());
  }, []);

  const handleReturnToCurrentTown = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.returnToCurrentTown();
    setAutomap(engine.getAutomapSnapshot());
  }, []);

  const handleDismissSovereignUnlock = useCallback(() => {
    engineRef.current?.dismissSovereignUnlockNotice();
  }, []);

  const handleOpenWorldMapFromUnlock = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.dismissSovereignUnlockNotice();
    engine.toggleWorldMap();
  }, []);

  const handleOpenDungeonAltar = useCallback((godId: Exclude<GodId, 'none'>) => {
    engineRef.current?.openDungeonAltarModal(godId);
  }, []);

  const handleOpenBazaar = useCallback(() => {
    engineRef.current?.openBazaarModal();
  }, []);

  const handleOpenCultSanctum = useCallback(() => {
    engineRef.current?.openCultModal();
  }, []);

  const handleCultAction = useCallback((action: 'read' | 'offering' | 'desecrate') => {
    engineRef.current?.performCultAction(action);
  }, []);

  const handleBuyBazaarItem = useCallback((itemId: string) => {
    engineRef.current?.buyItemFromBazaar(itemId);
  }, []);

  const handleAcceptRulerQuest = useCallback((patronId: string): DaggerfallQuest | null => {
    return engineRef.current?.acceptRulerQuest(patronId) ?? null;
  }, []);

  const handleAcceptRulerQuestAndEnter = useCallback((patronId: string) => {
    const engine = engineRef.current;
    if (!engine) return;
    const quest = engine.acceptRulerQuest(patronId);
    if (quest && !quest.isNonCombat) {
      engine.enterQuestDungeonById(quest.id);
      setAutomap(engine.getAutomapSnapshot());
    }
  }, []);

  const handleTurnInRulerQuest = useCallback((patronId: string) => {
    engineRef.current?.turnInRulerQuest(patronId);
  }, []);

  const handleContinueEcumenicalRoad = useCallback(() => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.continueFromEcumenicalCityNow();
    setAutomap(engine.getAutomapSnapshot());
  }, []);

  const handleCloseDrawers = useCallback(() => {
    engineRef.current?.closeAllDrawers();
  }, []);

  const handleCycleInteractable = useCallback(() => {
    engineRef.current?.cycleInteractable();
  }, []);

  const handleTriggerInteractable = useCallback((idx: number) => {
    const engine = engineRef.current;
    if (!engine) return;
    engine.triggerInteractable(idx);
    setAutomap(engine.getAutomapSnapshot());
  }, []);

  const handleConfirmEnchantArmour = useCallback((slot: EnchantableArmourSlot) => {
    engineRef.current?.confirmEnchantArmour(slot);
  }, []);

  const handleCloseEnchantArmourPicker = useCallback(() => {
    engineRef.current?.closeEnchantArmourPicker();
  }, []);

  const handleConfirmAmnesiaSpell = useCallback((spellId: SpellId) => {
    engineRef.current?.confirmAmnesiaSpell(spellId);
  }, []);

  const handleCloseAmnesiaPicker = useCallback(() => {
    engineRef.current?.closeAmnesiaPicker();
  }, []);

  const activeDialogNpc =
    hud.npcDialogNpcId && engineRef.current
      ? engineRef.current
          .getCurrentTownNpcs()
          .find((n) => n.id === hud.npcDialogNpcId) ?? null
      : null;

  const activeBuilding =
    hud.openBuildingId && engineRef.current
      ? engineRef.current
          .getCurrentTownBuildings()
          .find((b) => b.id === hud.openBuildingId) ?? null
      : null;

  const activeInteriorPatron =
    hud.activeInteriorPatronId && engineRef.current
      ? engineRef.current
          .getCurrentInteriorPatrons()
          .find((pat) => pat.id === hud.activeInteriorPatronId) ?? null
      : null;

  return (
    <div className="relative w-screen h-screen overflow-hidden bg-black">
      {/* Three.js 3D First-Person Town & Dungeon Viewport */}
      <div ref={containerRef} className="absolute inset-0 w-full h-full" />

      {/* First-Person Weapon & Off-Hand Shield Overlay Canvas */}
      <canvas
        ref={swordCanvasRef}
        width={640}
        height={360}
        className={`pointer-events-none fixed inset-0 w-full h-full z-10 transition-opacity duration-200 ${
          hud.phase === 'playing' ? 'opacity-100' : 'opacity-0'
        }`}
        style={{ imageRendering: 'pixelated' }}
      />

      {/* King's Field III Minimalist HUD (HP/Active Spell Box + PSX Minimap) — hidden on title screen */}
      {hud.phase === 'playing' && (
        <GameHud
          hud={hud}
          automap={automap}
          onToggleMap={handleToggleMap}
          onToggleInventory={handleToggleInventory}
        />
      )}

      {/* Ominous Randomized Opening Dispatch Letter */}
      <OpeningLetterModal
        open={hud.phase === 'playing' && hud.openingLetterOpen}
        letter={hud.openingLetter}
        heroName={hud.rp.heroName}
        settlementName={hud.currentSettlement.name}
        onDismiss={handleDismissOpeningLetter}
      />

      {/* Townsfolk NPC Dialogue, Dungeon & Courier Quests, RP Choices */}
      {activeDialogNpc && (
        <NpcQuestModal
          hud={hud}
          npc={activeDialogNpc}
          onClose={handleCloseDrawers}
          onAcceptQuest={handleAcceptQuest}
          onAcceptAndEnterDungeon={handleAcceptAndEnterDungeon}
          onTurnInQuest={handleTurnInQuest}
          onCompleteNonCombatQuest={handleCompleteNonCombatQuest}
          onEnterQuestDungeon={handleEnterQuestDungeon}
          onOpenWorldMap={handleSwitchToWorldMap}
          onRpAction={handleRpAction}
        />
      )}

      {/* Interior Patron / Sovereign Ruler / Court Jester Conversation Modal */}
      {activeInteriorPatron && (
        <InteriorPatronModal
          hud={hud}
          patron={activeInteriorPatron}
          onRpAction={handleRpAction}
          onAcceptRulerQuest={handleAcceptRulerQuest}
          onAcceptRulerQuestAndEnter={handleAcceptRulerQuestAndEnter}
          onTurnInRulerQuest={handleTurnInRulerQuest}
          onEnterQuestDungeon={handleEnterQuestDungeon}
          onOpenWorldMap={handleSwitchToWorldMap}
          onCompleteCourierQuests={handleCompleteCourierQuests}
          onClose={handleCloseDrawers}
        />
      )}

      {/* Town Plaza Monument, Lore & Notice Board Modal */}
      <TownNoticeModal
        hud={hud}
        onRpAction={handleRpAction}
        onClose={handleCloseDrawers}
      />

      {/* Town Graveyard Epitaph (King's Field III darkened-screen pixel-line overlay) */}
      {hud.activeGrave && (
        <div
          className="fixed inset-0 z-40 flex flex-col items-center justify-center px-6 select-none"
          style={{ backgroundColor: 'rgba(6, 7, 10, 0.48)' }}
          onClick={handleCloseDrawers}
        >
          <div className="w-full max-w-[620px] text-center" onClick={(e) => e.stopPropagation()}>
            <div className="kf-tall text-[26px] tracking-[0.16em] uppercase text-[#c4d0e6] kf-text-shadow">
              {hud.activeGrave.name}  ({hud.activeGrave.years})
            </div>
            <p className="kf-dialogue-text mt-4 text-[22px]">
              “{hud.activeGrave.epitaph}”
            </p>
            <div className="mt-8">
              <button
                type="button"
                onClick={handleCloseDrawers}
                className="kf-btn kf-tall px-6 py-1.5 text-[22px] tracking-[0.14em] uppercase cursor-pointer"
              >
                RETURN
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Shop, Tavern & Temple Counter Services + Chat Modal */}
      {activeBuilding && (
        <TownBuildingModal
          hud={hud}
          building={activeBuilding}
          onClose={handleCloseDrawers}
          onBuyItem={handleBuyItem}
          onSellItem={handleSellItem}
          onRestAtTavern={handleRestAtTavern}
          onBuyTavernFood={handleBuyTavernFood}
          onPrayAtTemple={handlePrayAtTemple}
          onJoinGod={handleJoinGod}
          onCompleteCourierQuests={handleCompleteCourierQuests}
          onRpAction={handleRpAction}
        />
      )}

      {/* In-World 3D Dungeon God Altar Modal */}
      {hud.activeDungeonAltarGodId && (
        <DungeonAltarModal
          hud={hud}
          godId={hud.activeDungeonAltarGodId}
          onJoinGod={handleJoinGod}
          onClose={handleCloseDrawers}
        />
      )}

      {/* Hidden Subterranean Dungeon Bazaar Vault Modal */}
      {hud.bazaarModalOpen && hud.nearbyBazaarVault && (
        <DungeonBazaarModal
          hud={hud}
          bazaar={hud.nearbyBazaarVault}
          onBuyItem={handleBuyBazaarItem}
          onClose={handleCloseDrawers}
        />
      )}

      {/* Hidden Dungeon Cult Sanctum Ritual Modal */}
      {hud.cultModalOpen && hud.nearbyCultSanctum && (
        <CultSanctumModal
          hud={hud}
          sanctum={hud.nearbyCultSanctum}
          onAction={handleCultAction}
          onClose={handleCloseDrawers}
        />
      )}

      {/* [C] Unified Command, Map & System Menu (gameplay only) */}
      {(() => {
        const menuOpen =
          hud.phase === 'playing' &&
          (hud.inventoryOpen || hud.mapOpen || hud.worldMapOpen || hud.optionsOpen);
        const externalTab: MenuTab = hud.mapOpen || hud.worldMapOpen
          ? 'map'
          : hud.optionsOpen
            ? 'system'
            : 'character';
        const externalMapMode: 'local' | 'world' = hud.worldMapOpen ? 'world' : 'local';
        return (
          <InventoryDrawer
            open={menuOpen}
            externalTab={externalTab}
            externalMapMode={externalMapMode}
            hud={hud}
            automap={automap}
            appearanceSeed={permanentAppearanceSeed}
            onEquipItem={handleEquipItem}
            onUseItem={handleUseItem}
            onBindQuickItem={handleBindQuickItem}
            onCycleSkillMode={handleCycleSkillMode}
            onEquipSpell={handleEquipSpell}
            onCastSpell={handleCastSpell}
            onMemorizeSpell={handleMemorizeSpell}
            onForgetSpell={handleForgetSpell}
            onAllocateStat={handleAllocateStat}
            onTravelToSettlement={handleTravelToSettlement}
            onEnterQuestDungeon={handleEnterQuestDungeon}
            onTravelToQuestGiver={handleTravelToQuestGiver}
            onReturnToCurrentTown={handleReturnToCurrentTown}
            onToggleMute={handleToggleMute}
            onSetMasterVolume={handleSetMasterVolume}
            onSetMusicVolume={handleSetMusicVolume}
            onSetSfxVolume={handleSetSfxVolume}
            onSaveAndQuit={handleReturnTitle}
            onClose={handleCloseDrawers}
          />
        );
      })()}

      {/* Title / Pause Standalone Settings & Manual Modal (no character doll or C menu tabs) */}
      {hud.phase !== 'playing' && hud.optionsOpen && (
        <OptionsManualModal
          hud={hud}
          onToggleMute={handleToggleMute}
          onSetMasterVolume={handleSetMasterVolume}
          onSetMusicVolume={handleSetMusicVolume}
          onSetSfxVolume={handleSetSfxVolume}
          onClose={handleCloseOptions}
        />
      )}

      {/* SARXOLITH Title, Pause, Victory & Gameover Overlays */}
      <GameOverlays
        hud={hud}
        onStart={handleStart}
        onContinueRun={handleContinueRun}
        onContinueEndless={handleContinueEndless}
        onRetireVictory={handleRetireVictory}
        onDismissSovereignUnlock={handleDismissSovereignUnlock}
        onOpenWorldMapFromUnlock={handleOpenWorldMapFromUnlock}
        onResume={handleResume}
        onRestart={handleRestart}
        onReturnTitle={handleReturnTitle}
        onOpenOptions={handleOpenOptions}
        onConfirmEnchantArmour={handleConfirmEnchantArmour}
        onCloseEnchantArmourPicker={handleCloseEnchantArmourPicker}
        onConfirmAmnesiaSpell={handleConfirmAmnesiaSpell}
        onCloseAmnesiaPicker={handleCloseAmnesiaPicker}
      />
    </div>
  );
}

export default App;
