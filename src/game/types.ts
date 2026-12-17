export type GamePhase = 'title' | 'playing' | 'paused' | 'gameover';

export type GameOutcome = 'none' | 'defeat';

export type CharacterClassId =
  | 'fighter'
  | 'gladiator'
  | 'hunter'
  | 'conjurer'
  | 'enchanter'
  | 'berserker';

export type GodId =
  | 'none'
  | 'okawaru'
  | 'trog'
  | 'wuJian'
  | 'vehumet'
  | 'sifMuna'
  | 'makhleb'
  | 'kikubaaqudgha'
  | 'hepliaklqana'
  | 'dithmenos'
  | 'qazlal'
  | 'elyvilon'
  | 'gozag'
  // 10 Additional Iconic DCSS Gods (22 Total!)
  | 'shiningOne'
  | 'zin'
  | 'ru'
  | 'ashenzari'
  | 'xom'
  | 'jiyva'
  | 'cheibriados'
  | 'uskayaw'
  | 'fedhas'
  | 'lugonu';

export type GodCategory = 'MELEE' | 'CASTER' | 'SUMMONER' | 'HYBRID' | 'UNIQUE';

export type GodAbilityId =
  | 'okawaruHeroism'
  | 'okawaruAmmo'
  | 'okawaruFinesse'
  | 'okawaruBulwark'
  | 'trogBerserk'
  | 'trogHand'
  | 'trogBrothers'
  | 'trogCleave'
  | 'wuJianLunge'
  | 'wuJianWhirlwind'
  | 'wuJianLash'
  | 'wuJianStorm'
  | 'vehumetSurge'
  | 'vehumetRefill'
  | 'vehumetHexPierce'
  | 'vehumetNova'
  | 'sifChannel'
  | 'sifWard'
  | 'sifExegesis'
  | 'sifConvergence'
  | 'makhlebBlast'
  | 'makhlebBloodTithe'
  | 'makhlebDestruction'
  | 'makhlebCataclysm'
  | 'kikuCorpses'
  | 'kikuPain'
  | 'kikuWard'
  | 'kikuTorment'
  | 'hepRecall'
  | 'hepIdealise'
  | 'hepTransference'
  | 'hepSmite'
  | 'dithMimic'
  | 'dithVeil'
  | 'dithSlip'
  | 'dithEclipse'
  | 'qazUpheaval'
  | 'qazAegis'
  | 'qazGale'
  | 'qazDisaster'
  | 'elyvilonPurify'
  | 'elyvilonPacify'
  | 'elyvilonSanctuary'
  | 'elyvilonMercy'
  | 'gozagPotion'
  | 'gozagBribe'
  | 'gozagLedger'
  | 'gozagBuyout'
  // New 10 Gods Automatic Miracles
  | 'tsoHalo'
  | 'tsoShield'
  | 'tsoCleansingFlame'
  | 'tsoSummonAngel'
  | 'zinVitalise'
  | 'zinRecite'
  | 'zinImprison'
  | 'zinSanctuary'
  | 'ruAura'
  | 'ruDrawPower'
  | 'ruPowerLeap'
  | 'ruApocalypse'
  | 'ashClairvoyance'
  | 'ashCurseFocus'
  | 'ashAstralStrike'
  | 'ashShatterBonds'
  | 'xomWhim'
  | 'xomChaosAlly'
  | 'xomMutate'
  | 'xomBazaar'
  | 'jiyvaSlimeRegen'
  | 'jiyvaAcidSplash'
  | 'jiyvaSlimify'
  | 'jiyvaJellySpawn'
  | 'cheiBendTime'
  | 'cheiTemporalDist'
  | 'cheiSlouch'
  | 'cheiStepFromTime'
  | 'uskStomp'
  | 'uskLinePass'
  | 'uskSoloTime'
  | 'uskPainBond'
  | 'fedhasBriar'
  | 'fedhasBallisto'
  | 'fedhasOklob'
  | 'fedhasOvergrow'
  | 'lugonuBendSpace'
  | 'lugonuBanish'
  | 'lugonuCorrupt'
  | 'lugonuDistort';

export interface GodAbilitySpec {
  id: GodAbilityId;
  godId: Exclude<GodId, 'none'>;
  name: string;
  shortLabel: string;
  minStars: number;
  pietyCost: number;
  goldCost?: number;
  cooldown: number;
  color: string;
  description: string;
}

export interface GodSpec {
  id: Exclude<GodId, 'none'>;
  name: string;
  title: string;
  category: GodCategory;
  color: string;
  forbidsSpells?: boolean;
  passiveText: string;
  pietySourceText: string;
  abilities: GodAbilitySpec[];
}

export type ItemRarity = 'common' | 'uncommon' | 'rare' | 'epic' | 'legendary' | 'relic';

export type SwingKind = 'slashRight' | 'slashLeft' | 'chop' | 'thrust';

export type SwingStage = 'idle' | 'windup' | 'active' | 'recovery';

export type EnemyAIState =
  | 'patrol'
  | 'alert'
  | 'charge'
  | 'pursue'
  | 'kite'
  | 'cast'
  | 'windup'
  | 'strike'
  | 'recovery'
  | 'staggered'
  | 'confused'
  | 'petrified'
  | 'fleeing'
  | 'dead';

export type EnemyArchetype =
  | 'killerBee'
  | 'crimsonImp'
  | 'hobgoblin'
  | 'centaur'
  | 'yaktaur'
  | 'orcWizard'
  | 'deepElfPyro'
  | 'iceFiend'
  | 'floatingEye'
  | 'acidBlob'
  | 'orcPriest'
  | 'necromancer'
  | 'skeleton'
  | 'spriggan'
  | 'ogre'
  | 'gargoyle'
  | 'deathKnight'
  | 'magmaWarden'
  | 'swampHag'
  | 'redTransmigrant'
  | 'vaultTitan'
  | 'dreadCaptain'
  | 'obsidianLich'
  | 'ashSeraph'
  | 'plagueColossus'
  | 'abyssalExecutioner'
  | 'hollowSaint'
  | 'gigaDread'
  | 'paleStrider'
  | 'bellColossus'
  | 'velvetLeviathan'
  | 'saltGlassSeraph'
  | 'glassMoth'
  | 'ironVulture'
  | 'calendarLocust'
  | 'cultAcolyte'
  | 'cultHierophant'
  | 'cinderDragon'
  | 'frostWyrm'
  | 'mireHydra'
  | 'abyssalHydra'
  | 'neunoxEye'
  | 'wretchedStar'
  | 'abyssalAbomination'
  | 'voidSovereign'
  // 21 Additional Iconic DCSS Regular Monsters
  | 'goblin'
  | 'gnoll'
  | 'orcWarrior'
  | 'adder'
  | 'scorpion'
  | 'troll'
  | 'twoHeadedOgre'
  | 'vampire'
  | 'wraith'
  | 'deepTroll'
  | 'stoneGiant'
  | 'fireGiant'
  | 'frostGiant'
  | 'stormDragon'
  | 'shadowDragon'
  | 'goldenDragon'
  | 'orbOfFire'
  | 'brimstoneFiend'
  | 'ancientLich'
  | 'shiningEye'
  | 'cacodemon';

export type EnemyBehavior =
  | 'swarm'
  | 'kiter'
  | 'caster'
  | 'debuffer'
  | 'summoner'
  | 'assassin'
  | 'brute'
  | 'charger'
  | 'giga';

export type ProjectileKind =
  | 'arrow'
  | 'heavyBolt'
  | 'magicDart'
  | 'fireball'
  | 'frostShard'
  | 'ironShot'
  | 'acidGlob'
  | 'smiteOrb'
  | 'painBolt'
  | 'gazeBolt'
  | 'venomBolt'
  | 'lightningBolt'
  | 'spiritBlade'
  | 'iceblast'
  | 'mindburst'
  | 'thrownRock'
  | 'thrownJavelin'
  | 'thrownBomb';

export type WeaponClass =
  | 'dagger'    // Short Blades (Daggers, Short Swords, Rapiers, Quick Blades)
  | 'sword'     // Long Blades (Scimitars, Longswords, Double Swords, Greatswords)
  | 'axe'       // Axes (Hand Axes, War Axes, Battleaxes, Executioner's Axes)
  | 'club'      // Maces & Flails (Clubs, Flails, Morningstars, Warhammers, Eveningstars)
  | 'polearm'   // Polearms (Spears, Tridents, Halberds, Glaives, Bardiches)
  | 'staff'     // Staves (Quarterstaves & Elemental Enhancer Staves)
  | 'bow'       // Bows (Shortbows, Longbows, Greatbows)
  | 'crossbow'; // Crossbows & Arbalests

export type WeaponModel =
  | 'shortSword'
  | 'longsword'
  | 'zweihander'
  | 'katana'
  | 'flamberge'
  | 'dagger'
  | 'kris'
  | 'warAxe'
  | 'halberd'
  | 'scythe'
  | 'mace'
  | 'morningstar'
  | 'flail'
  | 'warhammer'
  | 'spear'
  | 'staff'
  | 'bow'
  | 'crossbow'
  | 'greatbow'
  | 'dragonboneCleaver'
  | 'hydraTrident'
  | 'sunforgeGlaive'
  | 'voidReaver'
  | 'astralScepter'
  | 'repeatingArbalest';

export type HelmetStyle =
  | 'ironCap'
  | 'sallet'
  | 'barbute'
  | 'kettle'
  | 'greathelm'
  | 'horned'
  | 'plagueMask'
  | 'ironCage'
  | 'wingedHelm'
  | 'boneMask'
  | 'wizardHat'
  | 'crown'
  | 'demonCrown';

export type WeaponElement = 'iron' | 'fire' | 'frost' | 'venom' | 'shock' | 'shadow' | 'arcane';

export type WeaponBrand =
  | 'flaming'
  | 'freezing'
  | 'electrocution'
  | 'venom'
  | 'protection'
  | 'draining'
  | 'speed'
  | 'heavy'
  | 'spectral'
  | 'vampirism'
  | 'pain'
  | 'antimagic'
  | 'distortion'
  | 'holyWrath'
  | 'chaos'
  | 'penetration'
  | 'acid';

export type ArmourEgo =
  | 'fireResist'
  | 'coldResist'
  | 'poisonResist'
  | 'positiveEnergy'
  | 'corrResist'
  | 'willpower'
  | 'stealth'
  | 'strength'
  | 'intelligence'
  | 'dexterity'
  | 'archery'
  | 'slaying'
  | 'rampage'
  | 'running'
  | 'flying'
  | 'ponderous'
  | 'reflection'
  | 'spiritShield'
  | 'harm'
  | 'shadows'
  | 'invisibility'
  | 'resistance'
  | 'command'
  | 'mayhem'
  | 'seeInvisible'
  | 'infusion';

export type TalismanFormId =
  | 'beast'
  | 'flux'
  | 'maw'
  | 'serpent'
  | 'blade'
  | 'granite'
  | 'dragon'
  | 'storm'
  | 'death';

export type ArmourSlot = 'head' | 'body' | 'legs' | 'cloak' | 'gloves' | 'boots' | 'shield';

export type ItemCategory =
  | 'weapon'
  | 'armour'
  | 'ring'
  | 'amulet'
  | 'talisman'
  | 'evocable'
  | 'potion'
  | 'scroll'
  | 'wand'
  | 'tome'
  | 'ammo'
  | 'throwable'
  | 'relic';

export type SpellId =
  // Conjurations & Earth (7)
  | 'magicDart'
  | 'forceLance'
  | 'battlesphere'
  | 'ironShot'
  | 'orbOfDestruction'
  | 'crystalSpear'
  | 'shatter'
  // Fire Magic (6)
  | 'foxfire'
  | 'scorch'
  | 'stickyFlame'
  | 'innerFlame'
  | 'fireball'
  | 'fireStorm'
  // Ice Magic (5)
  | 'freeze'
  | 'ozocubuArmour'
  | 'frostNova'
  | 'boltOfCold'
  | 'absoluteZero'
  // Air & Lightning (4)
  | 'airstrike'
  | 'lightningBolt'
  | 'maxwellCoupling'
  | 'chainLightning'
  // Alchemy & Poison (3)
  | 'mephiticCloud'
  | 'venomBolt'
  | 'toxicRadiance'
  // Necromancy (5)
  | 'pain'
  | 'vampiricDraining'
  | 'vileClutch'
  | 'agony'
  | 'deathChannel'
  // Hexes & Charms (7)
  | 'slow'
  | 'repelMissiles'
  | 'confuse'
  | 'vulnerableHex'
  | 'petrify'
  | 'silenceHex'
  | 'haste'
  // Translocations (4)
  | 'blink'
  | 'beckoning'
  | 'dispersal'
  | 'manifoldAssault'
  // Summoning (4)
  | 'callImp'
  | 'animateDead'
  | 'summonLightningSpire'
  | 'summonHydra';

export type SpellRole = 'attack' | 'buff' | 'hex' | 'utility';

export type SpellCircle = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type SpellSlotPool = Record<SpellCircle, number>;

export type SkillId =
  | 'fighting'
  | 'shortBlades'
  | 'longBlades'
  | 'axes'
  | 'macesFlails'
  | 'polearms'
  | 'staves'
  | 'ranged'
  | 'armour'
  | 'dodging'
  | 'shields'
  | 'stealth'
  | 'evocations'
  | 'shapeshifting'
  | 'spellcasting'
  | 'conjurations'
  | 'fireMagic'
  | 'iceMagic'
  | 'hexes'
  | 'necromancy'
  | 'translocations';

export type SkillTrainingMode = 'off' | 'train' | 'focus';

export interface SkillState {
  level: number; // Fractional DCSS-style skill level (0.0 .. 27.0)
  xp: number; // Cumulative XP invested in this skill
  mode: SkillTrainingMode;
}

export type PlayerSkills = Record<SkillId, SkillState>;

export interface SkillSpec {
  id: SkillId;
  name: string;
  shortLabel: string;
  category: 'combat' | 'defense' | 'magic';
  summary: string;
}

export type MutationId =
  | 'robust'
  | 'toughSkin'
  | 'agile'
  | 'clever'
  | 'strong'
  | 'fireResMut'
  | 'coldResMut'
  | 'poisonResMut'
  | 'elecResMut'
  | 'clarityMut'
  | 'regenerationMut'
  | 'claws'
  | 'horns'
  | 'hooves'
  | 'fastMetabolism'
  | 'wildMagic'
  | 'icemail'
  | 'spiny'
  | 'poweredByDeath'
  | 'deterioration'
  | 'frail'
  | 'berserkitis'
  | 'teleportitis';

export interface MutationEntry {
  id: MutationId;
  rank: number; // 1..3
}

export type StatusEffectId =
  | 'poison'
  | 'toxic'
  | 'bleed'
  | 'burn'
  | 'slow'
  | 'corrode'
  | 'confuse'
  | 'vulnerable'
  | 'silence'
  | 'petrify'
  | 'drain'
  | 'blind'
  | 'mesmerised'
  | 'constricted'
  | 'marked'
  | 'berserkExhaust'
  | 'haste'
  | 'might'
  | 'brilliance'
  | 'berserk'
  | 'icyArmour'
  | 'repelMissiles'
  | 'resistance'
  | 'antidoteWard'
  | 'wellFed'
  | 'steadyNerves'
  | 'invisibility'
  | 'lignification'
  | 'enlightenment'
  | 'ambrosia'
  | 'fogCloud'
  | 'mutated'
  | 'swiftness'
  | 'deathChannel'
  | 'battlesphere'
  | 'stealthVeil';

export interface ActiveStatus {
  id: StatusEffectId;
  label: string;
  timer: number;
  maxTimer: number;
  positive: boolean;
}

export interface ItemDef {
  id: string;
  name: string;
  shortLabel: string;
  category: ItemCategory;
  rarity?: ItemRarity;
  isArtifact?: boolean; // DCSS Fixed Artifact (Unrand)
  ultraLootOnly?: boolean; // Strictly gated behind Giant/Boss kills & Guarded Treasure Vaults!
  armourSlot?: ArmourSlot;
  color: string;
  description: string;
  // Weapon & visual doll model fields
  weaponClass?: WeaponClass;
  weaponModel?: WeaponModel;
  helmetStyle?: HelmetStyle;
  element?: WeaponElement;
  weaponBrand?: WeaponBrand; // Authentic DCSS melee/ranged weapon brand
  armourEgo?: ArmourEgo; // Authentic DCSS armor ego
  talismanForm?: TalismanFormId; // DCSS Shapeshifting Talisman form
  ranged?: boolean;
  ammoCost?: number; // Mandatory arrows/bolts per ranged shot
  ammoGrant?: number; // Arrows/bolts added when picking up or buying an ammo bundle
  twoHanded?: boolean;
  projectileKind?: ProjectileKind;
  projectileSpeed?: number;
  damage?: number;
  reach?: number;
  arcRad?: number;
  speedMult?: number;
  baseDelaySec?: number; // Untrained weapon swing/shot cycle delay (seconds)
  minDelaySec?: number; // Fastest weapon swing/shot delay at target skill (seconds)
  minDelaySkill?: number; // Weapon skill level required to reach minimum delay
  cleave?: boolean;
  stabMult?: number; // Short Blades DCSS backstab / distracted multiplier (e.g. 2.6..3.6)
  armourPierce?: number; // Fraction of target AC ignored (Maces/Flails 0.35, Crossbows 0.40)
  enhancesSchool?: SkillId; // Elemental Staff spell power enhancer
  stunChance?: number;
  stunDuration?: number;
  knockback?: number;
  // Stat / gear bonuses (DCSS manual: AC, EV, SH, MR, GDR, encumbrance, speed, jump, resistances)
  acBonus?: number;
  gdr?: number; // Guaranteed Damage Reduction % against melee (heavy body armour)
  evBonus?: number;
  shBonus?: number; // Shield block value
  mrBonus?: number; // Magic Resistance (resists hexes/enchantments)
  encumbrance?: number; // Heavy armour / large shield penalty mitigated by STR
  strBonus?: number;
  intBonus?: number;
  dexBonus?: number;
  rangedBonus?: number;
  slayBonus?: number; // DCSS Slaying bonus (+damage & accuracy for melee/ranged)
  hpBonus?: number;
  speedBonus?: number; // Additive m/s for Boots of Running / Seven-League Boots
  jumpBonus?: number; // Additive m/s for Boots of Jumping / Flight
  // DCSS Elemental Resistances & Special Properties
  fireRes?: number; // rF pips (-1 to 3)
  coldRes?: number; // rC pips (-1 to 3)
  negRes?: number; // rN pips (0 to 3)
  elecRes?: boolean; // rElec
  corrRes?: boolean; // rCorr
  poisonResist?: boolean; // rPois
  reflectChance?: number; // Reflection chance (0..1) to bounce enemy projectiles
  spiritShield?: boolean; // Guardian Spirit damage absorption
  regenBonus?: number; // Passive HP regeneration per second
  faithBonus?: boolean; // +35% Piety gain
  acrobatBonus?: boolean; // +12 EV while moving
  clarity?: boolean; // Immunity to Confuse & Silence
  spellFailReduction?: number; // Wizardry flat % reduction to spell failure
  bonusSpellSlots?: number; // Magical Power bonus charges per unlocked circle
  harm?: boolean; // Scarf of Harm: +25% damage dealt & +15% taken
  // Consumable / Wand / Tome / Evocable / Throwable effect key
  charges?: number; // Default charges when picked up as a wand or evocable
  evocableMaxCharges?: number; // Rechargeable DCSS misc evocable max charges
  tomeCharges?: number; // Number of consumable spell casts granted when picking up a tome
  effectId?:
    | 'heal'
    | 'healWounds'
    | 'antidote'
    | 'panacea'
    | 'purifyTincture'
    | 'haste'
    | 'might'
    | 'brilliance'
    | 'berserk'
    | 'resistance'
    | 'magicPotion'
    | 'invisibility'
    | 'lignification'
    | 'cancellation'
    | 'attraction'
    | 'enlightenment'
    | 'ambrosia'
    | 'mutation'
    | 'experience'
    | 'teleport'
    | 'blink'
    | 'immolation'
    | 'fear'
    | 'torment'
    | 'silence'
    | 'summoning'
    | 'enchantWeapon'
    | 'enchantArmour'
    | 'mapping'
    | 'identify'
    | 'noise'
    | 'fog'
    | 'vulnerability'
    | 'brandWeapon'
    | 'acquirement'
    | 'butterflies'
    | 'poisonScroll'
    | 'amnesia'
    | 'wandAcid'
    | 'wandIceblast'
    | 'wandMindburst'
    | 'wandFlame'
    | 'wandPolymorph'
    | 'wandCharming'
    | 'wandParalysis'
    | 'wandLight'
    | 'wandQuicksilver'
    | 'wandDigging'
    | 'wandRoots'
    | 'wandWarping'
    | 'evokePhial'
    | 'evokeLightningRod'
    | 'evokeTremorstones'
    | 'evokeBoxOfBeasts'
    | 'evokeCondenserVane'
    | 'evokePhantomMirror'
    | 'evokeHornOfGeryon'
    | 'evokeSackOfSpiders'
    | 'evokeCrystalBall'
    | 'evokeGravitas'
    | 'throwRock'
    | 'throwJavelin'
    | 'throwSilverJavelin'
    | 'throwBoomerang'
    | 'throwLargeRock'
    | 'throwNet'
    | 'throwBomb';
  teachesSpellId?: SpellId;
  teachesSpellIds?: SpellId[]; // Full DCSS multi-spell Spellbooks!
  cooldown?: number;
  stabBonus?: number;
  spellPowerBonus?: number;
  baseValue?: number; // Explicit gold value override for balanced economy pricing
}

export interface InventoryEntry {
  itemId: string;
  quantity: number;
}

export interface SpellDef {
  id: SpellId;
  name: string;
  shortLabel: string;
  role: SpellRole;
  school: string;
  schools: SkillId[]; // Magic schools governing unlocking, fail rate & spell power
  minSchoolSkill: number; // Combined school/spellcasting level to reliably unlock & cast
  circle: SpellCircle; // Spell Circle (I..VII)
  level: number;
  defaultCharges: number;
  basePower: number; // Scales sharply with INT & matching Magic Schools
  cooldown: number;
  color: string;
  deliveryTag: string; // Concise tactical shape/mechanic badge shown in tooltips & spellbooks
  description: string;
  projectileKind?: ProjectileKind;
}

export interface ClassDef {
  id: CharacterClassId;
  code: string;
  name: string;
  tagline: string;
  description: string;
  color: string;
  baseStr: number;
  baseInt: number;
  baseDex: number;
  baseRanged: number;
  baseMr: number;
  baseHp: number;
  forbidsSpells?: boolean;
  starterEquipment: PlayerEquipment;
  starterInventory: InventoryEntry[];
  starterSpells: SpellId[];
  starterSpellCharges: Partial<Record<SpellId, number>>;
}

// --- DAGGERFALL INFINITE WORLD, TOWNS, TAVERNS, NPCS & QUESTS ---
export type LocationMode = 'town' | 'dungeon' | 'tavern';

export type SettlementSize = 'hamlet' | 'town' | 'city' | 'capital';

export type TownNpcRole = 'guildmaster' | 'innkeeper' | 'priest' | 'sage' | 'guard' | 'merchant';

export type TownBuildingKind =
  | 'tavern'
  | 'temple'
  | 'guild'
  | 'tower'
  | 'market'
  | 'house'
  | 'armoury'
  | 'alchemist'
  | 'arcane'
  | 'pawn'
  | 'castle';

export type TownArchetype =
  | 'crossroads'
  | 'grandBoulevard'
  | 'canalQuarter'
  | 'citadelRing'
  | 'marketSquare'
  | 'windingHamlet'
  | 'canalVenice'
  | 'terraceHill'
  | 'labyrinthCasbah'
  | 'seasidePort';

export type TownCenterpiece =
  | 'fountain'
  | 'obelisk'
  | 'sakuraTree'
  | 'bellTower'
  | 'marketPavilion'
  | 'lanternGarden';

export type TownShopKind =
  | 'armoury'
  | 'alchemist'
  | 'arcane'
  | 'tavern'
  | 'temple'
  | 'guild'
  | 'pawn'
  | 'general';

export type MagicShopSpecialty =
  | 'pyromancy'
  | 'cryomancy'
  | 'hexNecro'
  | 'conjuration';

export type TownRoofStyle = 'gable' | 'pagoda' | 'dome' | 'spire' | 'awning';

export interface ShopStockItem {
  itemId: string;
  price: number;
  stock: number;
}

export type TravelMode = 'foot' | 'caravan' | 'coach' | 'barge';

export interface TravelOption {
  mode: TravelMode;
  label: string;
  subtitle: string;
  cost: number;
  days: number;
  ambushChance: number; // 0..1
  lethalAmbushChance: number; // fraction of ambushes that are brutal/lethal
  ecumenicalChance: number; // 0..1 chance to discover the wandering City of Temples
  riskLabel: 'LOW' | 'MODERATE' | 'HIGH' | 'DEADLY';
}

export interface TavernFoodItem {
  id: string;
  name: string;
  price: number;
  healHp: number;
  cleanseDebuffs: boolean;
  buffId?: 'wellFed' | 'steadyNerves' | 'might' | 'resistance';
  buffDuration?: number;
  description: string;
}

export interface OpeningLetter {
  id: string;
  sender: string;
  dateLine: string;
  salutation: string;
  paragraphs: string[];
  signoff: string;
  postscript: string;
}

export type NonCombatQuestTheme =
  | 'deliverItem'
  | 'deliverMessage'
  | 'speakToContact'
  | 'collectOath';

export type QuestKind =
  | 'retrieveRelic'
  | 'recoverGrimoire'
  | 'reclaimCrown'
  | 'slayWarlord'
  | 'deliverItem'
  | 'deliverMessage'
  | 'speakToContact'
  | 'collectOath'
  | 'courier'
  | 'fetchParcel';

export type QuestStatus = 'available' | 'active' | 'readyToTurnIn' | 'completed';

export interface WorldSettlement {
  id: string;
  name: string;
  province: string;
  size: SettlementSize;
  biome: DungeonBiome;
  skyboxTheme: SkyboxTheme;
  wx: number;
  wz: number;
  seed: number;
  population: number;
  tavernName: string;
  templeName: string;
  guildName: string;
  isPort?: boolean;
}

export interface QuestStepSpec {
  kind: 'visitNpc' | 'talkNpc' | 'delveDungeon';
  settlementId?: string;
  settlementName?: string;
  targetSettlementId?: string;
  targetSettlementName?: string;
  wx: number;
  wz: number;
  npcId?: string;
  npcName?: string;
  npcRole?: TownNpcRole;
  recipientNpcId?: string;
  recipientName?: string;
  recipientRole?: TownNpcRole;
  actionLabel?: string;
  completionDialogue?: string;
  summary?: string;
  description?: string;
  dialogue?: string;
  completed?: boolean;
}

export interface DaggerfallQuest {
  id: string;
  title: string;
  kind: QuestKind;
  summary: string;
  giverName: string;
  giverRole: TownNpcRole;
  giverSettlementId: string;
  giverSettlementName: string;
  giverWx: number;
  giverWz: number;
  targetDungeonName: string;
  targetDungeonSeed: number;
  targetDungeonBiome: DungeonBiome;
  targetDungeonSkybox: SkyboxTheme;
  targetDepth: number;
  difficultyTier: number;
  relicName: string;
  // Town-to-town non-combat errand fields (deliveries, envoys, warnings, confessions)
  isNonCombat?: boolean;
  nonCombatTheme?: NonCombatQuestTheme;
  targetSettlementId?: string;
  targetSettlementName?: string;
  recipientNpcId?: string;
  recipientName?: string;
  recipientRole?: TownNpcRole;
  deliveryItemName?: string;
  turnInActionLabel?: string;
  completionDialogue?: string;
  // Multi-step cross-town journey support (visit Town B -> Town C -> Delve / Return)
  steps?: QuestStepSpec[];
  currentStepIndex?: number;
  isAbyssQuest?: boolean;
  isFinalAscentQuest?: boolean;
  status: QuestStatus;
  rewardXp: number;
  rewardGold: number;
  rewardItemId: string;
  rewardSpellId: SpellId | null;
  wx: number;
  wz: number;
}

export interface TownNpc {
  id: string;
  name: string;
  gender?: 'male' | 'female';
  role: TownNpcRole;
  x: number;
  y: number;
  z: number;
  facingYaw: number;
  primaryColor: string;
  accentColor: string;
  greeting: string;
  rumor: string;
  quest: DaggerfallQuest | null;
}

export interface TownCitizen {
  id: string;
  name: string;
  gender?: 'male' | 'female';
  isChild?: boolean;
  variant: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  waypoints: { x: number; z: number }[];
  waypointIdx: number;
  waitTimer: number;
  walkSpeed: number;
  animPhase: number;
  facingYaw?: number;
  chatter: string;
}

export type RulerSeatStyle = 'castle' | 'manor' | 'estate';

export interface TownBuilding {
  id: string;
  gx: number;
  gz: number;
  gw: number;
  gd: number;
  x: number;
  z: number;
  w: number;
  d: number;
  h: number;
  kind: TownBuildingKind;
  shopKind: TownShopKind | null;
  magicSpecialty?: MagicShopSpecialty | null;
  templeGodId?: Exclude<GodId, 'none'> | null;
  rulerSeatStyle?: RulerSeatStyle;
  hasMoat?: boolean;
  roofStyle: TownRoofStyle;
  label: string;
  signText: string;
  keeperName: string;
  keeperGender?: 'male' | 'female';
  description: string;
  rumor: string;
  stock: ShopStockItem[];
  roofColor: string;
  wallColor: string;
  trimColor: string;
  awningColor: string;
  doorDir: CardinalDir;
  doorX: number;
  doorZ: number;
}

export interface TownPaletteTint {
  name: string;
  ground: number;
  paver: number;
  wall: number;
  trim: number;
  foliage: number;
}

export interface TownGate {
  dir: CardinalDir;
  gx: number;
  gz: number;
  x: number;
  y: number;
  z: number;
  label: string;
  openRoad: boolean;
}

export type TownAnimalSpecies = 'cat' | 'dog';

export interface TownAnimal {
  id: string;
  species: TownAnimalSpecies;
  name: string;
  coatLabel: string;
  variant: number; // 0..2 per species
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  facingYaw: number;
  waypoints: { x: number; z: number }[];
  waypointIdx: number;
  waitTimer: number;
  walkSpeed: number;
  animPhase: number;
  petted: boolean;
  reaction: string;
}

export interface TownLore {
  motto: string;
  history: string;
  signatureDish: string;
  omen: string;
  notices: string[];
}

export type RpActionKind =
  | 'swearOath'
  | 'weepTogether'
  | 'buyRound'
  | 'offerAlms'
  | 'gallowsHumor'
  | 'wellWish';

export interface HeroRpState {
  heroName: string;
  heroGender: 'female' | 'male';
  renown: number;
  epithet: string;
  oathsSworn: number;
  roundsBought: number;
  tearsShared: number;
  petsBefriended: number;
  almsGiven: number;
  chronicle: string[];
}

export interface TownGrave {
  id: string;
  x: number;
  z: number;
  name: string;
  years: string;
  epitaph: string;
  style: 'headstone' | 'cross' | 'obelisk';
}

export interface PortBoat {
  x: number;
  z: number;
  yaw: number;
  sailColor: number;
  scale: number;
}

export interface TownMarketStall {
  x: number;
  z: number;
  rotY: number;
  variant: number;
}

export interface TownBrazier {
  x: number;
  z: number;
}

export type TownPropCollider =
  | { kind: 'obb'; x: number; z: number; halfW: number; halfD: number; rotY: number }
  | { kind: 'circle'; x: number; z: number; radius: number };

export interface TownLayout {
  settlement: WorldSettlement;
  archetype: TownArchetype;
  archetypeLabel: string;
  centerpiece: TownCenterpiece;
  paletteTint: TownPaletteTint;
  isOpenTown: boolean;
  isEcumenicalCity?: boolean;
  hasCastle?: boolean;
  lore: TownLore;
  gridSize: number;
  tileSize: number;
  tiles: DungeonTile[];
  waterTiles: { gx: number; gz: number }[];
  bridges: { gx: number; gz: number; horizontal: boolean }[];
  portBoats?: PortBoat[];
  graves?: TownGrave[];
  graveyardBounds?: { minX: number; maxX: number; minZ: number; maxZ: number } | null;
  buildings: TownBuilding[];
  npcs: TownNpc[];
  citizens: TownCitizen[];
  animals: TownAnimal[];
  trees: { x: number; z: number; scale: number; variant: number; treeKind?: TreeKind }[];
  rocks?: PropNode[];
  bushes?: PropNode[];
  anomalies?: MysteryAnomalyProp[];
  decorProps?: TownDecorProp[];
  marketStalls?: TownMarketStall[];
  braziers?: TownBrazier[];
  colliders?: TownPropCollider[];
  lanterns: { x: number; y: number; z: number }[];
  plazaCenter: { x: number; z: number };
  gatePos: { x: number; y: number; z: number };
  gates: TownGate[];
  playerSpawn: { x: number; y: number; z: number; yaw: number };
}

export type BuildingInteriorKind =
  | 'tavern'
  | 'armoury'
  | 'apothecary'
  | 'arcane'
  | 'general'
  | 'pawn'
  | 'temple'
  | 'guildhall'
  | 'house'
  | 'castle';

export interface TavernPatron {
  id: string;
  name: string;
  gender?: 'male' | 'female';
  role:
    | 'innkeeper'
    | 'patron'
    | 'shopkeeper'
    | 'priest'
    | 'guildmaster'
    | 'resident'
    | 'ruler'
    | 'jester'
    | 'courtier';
  roleLabel: string;
  isInnkeeper: boolean; // true for primary keeper/merchant/priest/host behind counter
  spriteRole?: TownNpcRole | 'ruler' | 'jester';
  variant: number;
  x: number;
  y: number;
  z: number;
  facingYaw: number;
  chatter: string;
  line: string;
  animPhase: number;
  weeping: boolean;
  quest?: DaggerfallQuest | null;
}

export interface TavernObstacle {
  id: string;
  x: number;
  z: number;
  halfW: number;
  halfD: number;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
  height: number;
  kind:
    | 'bar'
    | 'table'
    | 'hearth'
    | 'barrel'
    | 'pillar'
    | 'forge'
    | 'anvil'
    | 'rack'
    | 'shelf'
    | 'altar'
    | 'pew'
    | 'bed'
    | 'crate'
    | 'crystal'
    | 'cauldron'
    | 'wartable'
    | 'throne'
    | 'dais'
    | 'chest';
  facing?: 'N' | 'S' | 'E' | 'W';
}

export interface TavernLayout {
  buildingId: string;
  interiorKind: BuildingInteriorKind;
  shopKind: TownShopKind | null;
  templeGodId?: Exclude<GodId, 'none'> | null;
  tavernName: string;
  name: string;
  settlementName: string;
  keeperName: string;
  rumor: string;
  description: string;
  seed: number;
  interiorVariant?: number;
  interiorStyleName?: string;
  wallTheme?: 'wood' | 'stone' | 'marble' | 'plaster' | 'obsidian';
  rugColorHex?: number;
  halfW: number;
  halfD: number;
  ceilingH: number;
  ceilingY: number;
  exitDoor: { x: number; y: number; z: number };
  hearthPos: { x: number; y: number; z: number };
  barPos: { x: number; z: number };
  playerSpawn: { x: number; y: number; z: number; yaw: number };
  obstacles: TavernObstacle[];
  patrons: TavernPatron[];
  tables: { x: number; z: number; w: number; d: number }[];
  chandeliers: { x: number; y: number; z: number }[];
}

export interface QuestRelicState {
  x: number;
  y: number;
  z: number;
  name: string;
  collected: boolean;
}

export type CardinalDir = 'N' | 'S' | 'E' | 'W';

export type RoomKind =
  | 'entry'
  | 'cathedral'
  | 'courtyard'
  | 'pit'
  | 'jumpVault'
  | 'treasureVault'
  | 'bazaarVault'
  | 'temple'
  | 'ossuary'
  | 'chamber'
  | 'stairs';

export type DungeonBiome =
  | 'forest'
  | 'caves'
  | 'castle'
  | 'crypt'
  | 'volcano'
  | 'ice'
  | 'swamp'
  | 'red_night'
  | 'marble'
  | 'meat'
  | 'mire'
  | 'bone'
  | 'rust'
  | 'salt_flats'
  | 'fungal_grotto'
  | 'obsidian_citadel'
  | 'sunken_ruins'
  | 'amber_dunes'
  | 'basalt_columns'
  | 'petrified_grove'
  | 'crimson_sanctuary'
  | 'crystal_caverns'
  | 'abyss';

export type FloorStyle =
  | 'forest'
  | 'caves'
  | 'castle'
  | 'crypt'
  | 'volcano'
  | 'ice'
  | 'swamp'
  | 'red_night'
  | 'marble'
  | 'meat'
  | 'flagstone'
  | 'mire'
  | 'bone'
  | 'rust'
  | 'lava'
  | 'boardwalk'
  | 'salt_flats'
  | 'fungal_grotto'
  | 'obsidian_citadel'
  | 'sunken_ruins'
  | 'amber_dunes'
  | 'basalt_columns'
  | 'petrified_grove'
  | 'crimson_sanctuary'
  | 'crystal_caverns'
  | 'abyss';

export type SkyboxTheme =
  | 'bloodCloudHorizon'
  | 'weepingUnblinkingEye'
  | 'invertedCathedralSpires'
  | 'colossalRibcageHorizon'
  | 'danglingIronChains'
  | 'bleedingSkyWound'
  | 'hollowTwinMoons'
  | 'skeletalReachMire'
  | 'floatingFacelessMonoliths'
  | 'silentHoodedWatchers'
  | 'crackedSkullMoon'
  | 'gallowsTreeHorizon'
  | 'petrifiedMothFirmament'
  | 'meatVeinedCumulus'
  | 'brokenAstrolabeHaze'
  | 'redNightFurnace'
  | 'greenFlashHorizon'
  | 'paperThinSky'
  | 'phosphorescentBlueTwilight'
  | 'paintedMirageSky'
  | 'bleedingCoronaEclipse'
  | 'voidWhirlpoolSky'
  | 'slitPupilEclipse'
  | 'weepingMarbleBusts'
  | 'invertedSeaCliffs'
  | 'driftingVoidOctahedrons'
  | 'peelingParchmentVoid'
  | 'hollowBoneCrown'
  | 'threeEclipsingRings'
  | 'crookedIronSpires'
  | 'coiledCloudSerpent'
  | 'drownedBellTowers'
  | 'saffronSmokeSky'
  | 'violetCraterAurora'
  | 'copperDustFirmament'
  | 'alabasterHazeHorizon'
  | 'stratosphericVaporStreaks'
  | 'kojimaParticleGlare'
  | 'paleCyanVelocityMist'
  | 'overexposedSilverDrift'
  | 'twilightVioletHazeStream'
  | 'abyssalMaelstrom'
  | 'sunkenNerveVoid'
  | 'fracturedEternity';

export type TreeKind = 'pine' | 'snowPine' | 'dead' | 'willow';

export interface PropNode {
  x: number;
  y: number;
  z: number;
  scale: number;
  variant: number;
  rotationY?: number;
}

export type TownDecorKind =
  | 'cart'
  | 'barrelStack'
  | 'bench'
  | 'well'
  | 'signpost'
  | 'articlesBoard'
  | 'customsBooth'
  | 'skyStairs'
  | 'windWheel'
  | 'marbleSnail'
  | 'stageFacade'
  | 'ironCargo'
  | 'rainCistern';

export interface TownDecorProp {
  x: number;
  y: number;
  z: number;
  scale: number;
  kind: TownDecorKind;
  rotationY: number;
  variant: number;
}

export type DungeonDecorKind =
  | 'crateStack'
  | 'tombstone'
  | 'giantMushroom'
  | 'crystalSpire'
  | 'ironBrazier'
  | 'ossuaryAlcove'
  | 'hangingCage'
  | 'steamConduit'
  | 'coralArch'
  | 'frozenReliquary'
  | 'fleshPod'
  | 'basaltCairn'
  | 'sporeLantern'
  | 'bloodFont'
  | 'sandstoneObelisk'
  | 'chainWinch'
  | 'alchemicalStill';

export interface DungeonDecorProp {
  x: number;
  y: number;
  z: number;
  scale: number;
  kind: DungeonDecorKind;
  rotationY: number;
  variant: number;
}

export type MysteryAnomalyKind =
  | 'signalPylon'
  | 'calendarStela'
  | 'glassMonolith'
  | 'blueObelisk'
  | 'skyStairs'
  | 'surveyTripod'
  | 'ironCargo';

export interface MysteryAnomalyProp {
  x: number;
  y: number;
  z: number;
  scale: number;
  kind: MysteryAnomalyKind;
  rotationY?: number;
}

export interface DungeonDoor {
  id: string;
  gx: number;
  gz: number;
  x: number;
  y: number;
  z: number;
  axis: 'NS' | 'EW';
  open: boolean;
  isVaultDoor?: boolean;
}

export interface DungeonVaultChest {
  id: string;
  roomId: number;
  x: number;
  y: number;
  z: number;
  itemId: string;
  goldReward: number;
  opened: boolean;
  isHidden?: boolean;
  vaultLabel?: string;
}

export interface DungeonBazaarVault {
  roomId: number;
  keeperName: string;
  x: number;
  y: number;
  z: number;
  stock: ShopStockItem[];
  discovered: boolean;
}

export interface DungeonCultSanctum {
  roomId: number;
  cultName: string;
  idolTitle: string;
  chantFragment: string;
  omenText: string;
  x: number;
  y: number;
  z: number;
  radius: number;
  discovered: boolean;
  inspected: boolean;
  offeringMade: boolean;
  desecrated: boolean;
}

export interface Vec2 {
  x: number;
  z: number;
}

export type RoomTopography =
  | 'tieredGallery'
  | 'sunkenArena'
  | 'chokeBridge'
  | 'islandBastion'
  | 'pillaredColonnade'
  | 'steppedTerrace'
  | 'splitOverlook'
  | 'monolithCrossroads'
  | 'rollingTerrain'
  | 'fortifiedGatehouse'
  | 'flat';

export type TileTopographyRole =
  | 'floor'
  | 'balcony'
  | 'trench'
  | 'bridge'
  | 'terrace'
  | 'ramp'
  | 'dais'
  | 'ridge';

export interface PillarCollider {
  x: number;
  z: number;
  radius: number;
  floorY: number;
  ceilingY: number;
  biome: DungeonBiome;
  ruined: boolean;
  style?: 'column' | 'parapet' | 'obelisk';
}

export interface DungeonTile {
  gx: number;
  gz: number;
  solid: boolean;
  roomId: number;
  elevation: number;
  ceilingY: number;
  openSky: boolean;
  isPlatform: boolean;
  isChasm?: boolean; // Deep sunken chasm floor (non-walkable or recessed below causeway bridge)
  pitFloorY: number;
  rampDir: CardinalDir | null;
  rampLowY: number;
  rampHighY: number;
  cornerHeights?: { nw: number; ne: number; sw: number; se: number };
  topographyRole?: TileTopographyRole;
  floorStyle: FloorStyle;
  wallStyle: DungeonBiome;
}

export interface DungeonRoom {
  id: number;
  kind: RoomKind;
  topography?: RoomTopography;
  biome: DungeonBiome;
  name: string;
  x: number;
  z: number;
  w: number;
  h: number;
  elevation: number;
  ceilingY: number;
  openSky: boolean;
  centerX: number;
  centerZ: number;
  depth: number;
}

export interface BrazierNode {
  x: number;
  y: number;
  z: number;
  normalX: number;
  normalZ: number;
  biome: DungeonBiome;
}

export interface DownstairsNode {
  roomId: number;
  roomName: string;
  biome: DungeonBiome;
  x: number;
  y: number;
  z: number;
}

export interface LootSpawn {
  id: number;
  itemId: string;
  quantity: number;
  x: number;
  y: number;
  z: number;
}

export interface EnemySpawn {
  id: number;
  archetype: EnemyArchetype;
  name: string;
  roomId: number;
  x: number;
  y: number;
  z: number;
  facingYaw: number;
  maxHp: number;
  forceCredit: number;
  isBoss?: boolean;
  isElite?: boolean;
  isVaultGuard?: boolean;
  isAnomalyGiant?: boolean;
  isFlying?: boolean;
  flyAltitude?: number;
}

export interface DungeonTree {
  x: number;
  y: number;
  z: number;
  scale: number;
  variant: number;
  isWeeping?: boolean;
  treeKind?: TreeKind;
}

export interface DungeonAltar {
  id: string;
  godId: Exclude<GodId, 'none'>;
  x: number;
  y: number;
  z: number;
  roomId: number;
}

export type DungeonArchitectureStyle =
  | 'tieredCitadel'
  | 'canyonGorge'
  | 'amphitheaterSpire'
  | 'labyrinthWarrens'
  | 'cathedralNave'
  | 'sunkenCistern'
  | 'steppedTerraces'
  | 'openExpanse'
  | 'abyssalArchipelago';

export interface DungeonLayout {
  seed: number;
  depth: number;
  primaryBiome: DungeonBiome;
  architectureStyle?: DungeonArchitectureStyle;
  biomeVariantName?: string;
  paletteShiftHex?: number;
  outdoorSky: boolean;
  skyboxTheme: SkyboxTheme;
  isOpenField?: boolean; // Open-field ambush with ZERO perimeter walls!
  ambushLethality?: 'standard' | 'brutal' | 'lethal';
  isAbyss?: boolean; // Vast single-floor Abyssal dimension unlocked from D:10!
  isFinalAscentFloor?: boolean; // Part of the 15-floor Sovereign Crown Vault!
  gridSize: number;
  tileSize: number;
  tiles: DungeonTile[];
  rooms: DungeonRoom[];
  pillars: PillarCollider[];
  trees: DungeonTree[];
  rocks?: PropNode[];
  bushes?: PropNode[];
  anomalies?: MysteryAnomalyProp[];
  decorProps?: DungeonDecorProp[];
  braziers: BrazierNode[];
  altars: DungeonAltar[];
  doors: DungeonDoor[];
  vaultChests: DungeonVaultChest[];
  bazaarVault?: DungeonBazaarVault | null;
  cultSanctum?: DungeonCultSanctum | null;
  mysteryOmen?: string;
  downstairs: DownstairsNode;
  upstairs?: DownstairsNode | null;
  abyssGate?: DownstairsNode | null;
  lootSpawns: LootSpawn[];
  enemySpawns: EnemySpawn[];
  totalForcePool: number;
  requiredForceCredit: number;
  playerSpawn: {
    x: number;
    y: number;
    z: number;
    yaw: number;
  };
  walkableTileCount: number;
}

export interface SwingSpec {
  kind: SwingKind;
  label: string;
  windup: number;
  active: number;
  recovery: number;
  damageMult: number;
  reachBonus: number;
  arcBonus: number;
  knockbackMult: number;
  staggerPower: number;
}

export interface SwordState {
  stage: SwingStage;
  kind: SwingKind;
  timer: number;
  stageDuration: number;
  hasDealtDamage: boolean;
  comboToggle: boolean;
  bufferedKind: SwingKind | null;
  bufferTimer: number;
  lastActionLabel: string;
}

export interface DcssStats {
  xl: number;
  xp: number;
  nextXp: number;
  baseStr: number;
  baseInt: number;
  baseDex: number;
  baseRanged: number;
  baseMr: number;
  str: number;
  int: number;
  dex: number;
  rangedSkill: number;
  ac: number;
  gdr: number;
  ev: number;
  sh: number;
  mr: number;
  mrPips: number; // 0..5 DCSS-style MR+ pips
  mrResistPct: number; // Clear percentage chance to resist standard hexes (0..95)
  spellPower: number;
  speedBonus: number;
  jumpBonus: number;
  weaponEnchant: number;
  armourEnchant: number;
  destroyerRank: number;
  pendingStatPoints: number;
  totalXpEarned?: number;
  // DCSS Resistances & Active Attributes
  fireRes?: number;
  coldRes?: number;
  negRes?: number;
  elecRes?: boolean;
  corrRes?: boolean;
  poisonRes?: boolean;
  slayBonus?: number;
  reflectChance?: number;
  stealthRating?: number;
  regenPerSec?: number;
  clarity?: boolean;
  seeInvisible?: boolean;
  activeForm?: TalismanFormId | null;
  weaponBrandOverride?: WeaponBrand | null;
}

export type EnchantableArmourSlot =
  | 'bodyId'
  | 'shieldId'
  | 'headId'
  | 'cloakId'
  | 'glovesId'
  | 'bootsId'
  | 'legsId';

export interface NearbyInteractableOption {
  id: string;
  kind:
    | 'building'
    | 'npc'
    | 'animal'
    | 'grave'
    | 'notice'
    | 'gate'
    | 'tavernExit'
    | 'patron';
  label: string;
  sublabel?: string;
  targetId?: string;
  locked?: boolean;
  accent?: 'gold' | 'green' | 'sky' | 'red' | 'stone';
}

export type EquipSlotKey =
  | 'headId'
  | 'amuletId'
  | 'cloakId'
  | 'bodyId'
  | 'weaponId'
  | 'shieldId'
  | 'glovesId'
  | 'legsId'
  | 'ringId'
  | 'ring2Id'
  | 'talismanId'
  | 'bootsId';

export interface PlayerEquipment {
  weaponId: string;
  shieldId: string | null;
  headId: string | null;
  bodyId: string | null;
  legsId: string | null;
  cloakId: string | null;
  glovesId: string | null;
  bootsId: string | null;
  ringId: string | null;
  ring2Id?: string | null;
  amuletId?: string | null;
  talismanId?: string | null;
  equippedSpellId: SpellId | null;
  equippedQuickItemId?: string | null;
}

export interface PlayerState {
  classId: CharacterClassId;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  yaw: number;
  pitch: number;
  grounded: boolean;
  coyoteTimer: number;
  jumpBufferTimer: number;
  bobPhase: number;
  bobAmount: number;
  landingDip: number;
  hp: number;
  maxHp: number;
  ammo: number; // Arrows & Bolts quiver count (mandatory for ranged weapons!)
  hurtFlash: number;
  dodgeFrameTimer: number;
  stepAccumulator: number;
  shieldBlockBurst: number; // diminishing returns per rapid attack burst (DCSS manual p.23)
  shieldBurstResetTimer: number;
  actionLockTimer: number; // Strict 1-action-per-turn cooldown for items & spells (prevents multi-use spam in one turn)
  totalXpEarned: number; // Cumulative XP across run for diminishing-returns score calculation
  stats: DcssStats;
  equipment: PlayerEquipment;
  inventory: InventoryEntry[];
  knownSpells: SpellId[];
  ownedSpellbooks: string[]; // Collected DCSS Spellbooks (item IDs)
  spellLibrary: SpellId[]; // All spells available to memorize from collected Spellbooks
  spellCharges: Partial<Record<SpellId, number>>;
  spellSlots: SpellSlotPool; // Wizardry per-circle current charges (I..VII)
  maxSpellSlots: SpellSlotPool; // Wizardry per-circle max charges (I..VII)
  skills: PlayerSkills; // DCSS-style skill specialization (OFF / + / * FOCUS)
  godId: GodId;
  piety: number;
  godGiftThreshold: number;
  penanceGodId: GodId; // Abandoned god currently enacting wrath upon the player
  penanceRemaining: number; // Wrath strikes/penance left before abandoned god relents
  godWrathTimer: number; // Countdown to next divine wrath strike
  godProcTimers: Record<string, number>; // Automatic divine ability proc cooldowns
  cooldowns: Record<string, number>;
  cooldownTotals: Record<string, number>;
  statuses: ActiveStatus[];
  mutations?: MutationEntry[];
  stealthMode?: boolean;
  evocableCharges?: Record<string, number>;
  armourSlotEnchants?: Partial<Record<EnchantableArmourSlot, number>>;
  drainLevel?: number;
  sword: SwordState;
}

export interface EnemyState {
  id: number;
  archetype: EnemyArchetype;
  behavior: EnemyBehavior;
  name: string;
  isNamedUnique?: boolean;
  uniqueId?: string;
  uniqueTitle?: string;
  guaranteedDropId?: string;
  scale: number;
  radius: number;
  height: number;
  xpValue: number;
  forceCredit: number;
  homeX: number;
  homeZ: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  facingYaw: number;
  hp: number;
  maxHp: number;
  ac: number;
  mr: number;
  aiState: EnemyAIState;
  stateTimer: number;
  chargeTimer: number;
  chargeCooldown: number;
  castCooldown: number;
  summonCooldown: number;
  hasDealtStrikeDamage: boolean;
  canSeePlayer: boolean;
  lastKnownPlayerX: number;
  lastKnownPlayerZ: number;
  patrolDir: number;
  strafeDir: number;
  animTime: number;
  hurtFlash: number;
  burnTimer: number;
  poisonTimer: number;
  slowTimer: number;
  confuseTimer: number;
  petrifyTimer: number;
  fearTimer: number;
  silenceTimer: number;
  vulnerableTimer: number;
  volatileTimer: number;
  deathProgress: number;
  stepAccumulator: number;
  isGiga: boolean;
  isBoss?: boolean;
  isElite?: boolean;
  isPursuer?: boolean;
  usedDraught?: boolean;
  isVaultGuard?: boolean;
  isAnomalyGiant?: boolean;
  isFlying?: boolean;
  flyAltitude?: number;
  seenByPlayer?: boolean; // Fog-of-war: hidden from minimap/automap until actually seen
  isInvisible?: boolean; // Cloaked/invisible stalker revealed by See Invisible (sInv)
  hydraHeads?: number; // DCSS Hydra live head count (severs & regrows 2 unless cauterized by fire or blunt)
  hydraMaxHeads?: number;
}

export type SummonAllyKind =
  | 'spectralKnight'
  | 'ironGolem'
  | 'ashHound'
  | 'lesserDemon'
  | 'berserkBear'
  | 'skeletalReaver'
  | 'ashWraith'
  | 'ancestorKnight'
  | 'gildedMerc';

export interface SummonAllyState {
  id: number;
  kind: SummonAllyKind;
  name: string;
  x: number;
  y: number;
  z: number;
  vx: number;
  vz: number;
  facingYaw: number;
  hp: number;
  maxHp: number;
  damage: number;
  moveSpeed: number;
  attackCooldown: number;
  life: number;
  lifeTimer: number;
  maxLife: number;
  hurtFlash: number;
  animTime: number;
  color: number;
  colorHex?: number;
  spriteArchetype?: EnemyArchetype;
}

export interface ProjectileState {
  id: number;
  fromPlayer: boolean;
  kind: ProjectileKind;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  radius: number;
  damage: number;
  splashRadius: number;
  piercing?: boolean;
  ignoreEv?: boolean;
  ignoreAcRatio?: number;
  homing?: boolean;
  corrodeAc?: boolean;
  stunDuration?: number;
  knockbackMult?: number;
  confuseOnHit?: boolean;
  volatileOnHit?: boolean;
  statusOnHit?: StatusEffectId;
  statusDuration?: number;
  hexPower?: number;
  life: number;
  maxLife: number;
  color: number;
}

export interface LootState {
  id: number;
  itemId: string;
  quantity: number;
  x: number;
  y: number;
  z: number;
  collected: boolean;
}

export interface SimInput {
  forward: number;
  strafe: number;
  turnYawDelta: number;
  turnPitchDelta: number;
  jumpPressed: boolean;
  jumpHeld: boolean;
  attackPressed: boolean;
  attackHeld: boolean;
  attackKind: SwingKind | null;
  castEquippedPressed: boolean;
  interactPressed: boolean;
}

export type SimEvent =
  | { type: 'footstep'; source: 'player' | 'enemy'; x: number; z: number }
  | { type: 'jump' }
  | { type: 'land'; impact: number }
  | { type: 'swing'; kind: SwingKind; weaponClass: WeaponClass }
  | {
      type: 'enemyHit';
      enemyId: number;
      damage: number;
      aerialCrit: boolean;
      counterHit: boolean;
      stunned: boolean;
      element: WeaponElement;
      x: number;
      y: number;
      z: number;
    }
  | { type: 'enemyAlert'; enemyId: number; x: number; z: number }
  | { type: 'enemyChargeStart'; enemyId: number; x: number; z: number }
  | { type: 'enemyWindup'; enemyId: number }
  | { type: 'enemyStrike'; enemyId: number }
  | { type: 'enemySpawned'; enemy: EnemyState }
  | { type: 'gigaSpawned'; enemy: EnemyState }
  | { type: 'shirenWhisper'; text: string; tier: number }
  | { type: 'projectileFired'; projectile: ProjectileState }
  | { type: 'projectileImpact'; kind: ProjectileKind; x: number; y: number; z: number; color: number; splash: boolean }
  | { type: 'spellCast'; spellId: SpellId; x: number; y: number; z: number }
  | { type: 'itemUsed'; itemId: string }
  | { type: 'lootPickedUp'; itemId: string; name: string; quantity: number }
  | { type: 'lootDropped'; loot: LootState; itemName: string }
  | { type: 'playerHurt'; damage: number; blocked: boolean; evaded: boolean; resisted?: boolean }
  | { type: 'shieldBlock'; x: number; y: number; z: number }
  | { type: 'hexResisted'; target: 'player' | 'enemy'; status: string }
  | { type: 'enemyKilled'; enemyId: number; x: number; y: number; z: number; xp: number; forceCredit: number }
  | { type: 'stairsUnlocked' }
  | { type: 'levelUp'; xl: number }
  | { type: 'skillLevelUp'; skillId: SkillId; level: number }
  | { type: 'cultAction'; kind: 'read' | 'offering' | 'desecrate'; summary: string }
  | { type: 'floorDescended'; depth: number; alreadyTransitioned?: boolean }
  | { type: 'questAccepted'; questTitle: string; dungeonName: string }
  | { type: 'questRelicFound'; relicName: string }
  | { type: 'questCompleted'; questTitle: string; rewardGold: number; rewardItemName: string }
  | { type: 'traveled'; destinationName: string; days: number }
  | { type: 'shopPurchase'; buildingName?: string; itemName: string; price: number }
  | { type: 'shopSale'; buildingName?: string; itemName: string; price: number }
  | { type: 'tavernRest'; buildingName?: string; cost: number; healedFull?: boolean }
  | { type: 'tavernFood'; itemName: string; price: number }
  | { type: 'templeBlessing'; buildingName?: string; cost: number }
  | { type: 'statAllocated'; stat: 'str' | 'int' | 'dex'; newValue: number }
  | { type: 'godJoined'; godId: GodId; godName: string }
  | { type: 'godInvoked'; godId: GodId; abilityName: string }
  | { type: 'godWrath'; godId: GodId; summary: string }
  | { type: 'godGift'; godName: string; itemName: string }
  | { type: 'allySpawned'; ally: SummonAllyState }
  | { type: 'sealClaimed'; sealName: string; totalCollected: number; collected?: number; total?: number; victory?: boolean }
  | { type: 'ambushStarted'; destinationName: string; lethal?: boolean; openField?: boolean }
  | { type: 'ambushCleared'; destinationName: string }
  | { type: 'vaultOpened'; chestId: string; itemName: string; gold: number }
  | { type: 'doorToggled'; doorId: string; open: boolean }
  | { type: 'outOfAmmo' }
  | { type: 'animalPetted'; species: TownAnimalSpecies; name: string }
  | { type: 'rpAction'; action: RpActionKind; summary: string }
  | { type: 'abyssEntered' }
  | { type: 'abyssCleared'; rulerSettlementName: string }
  | { type: 'ascentStarted'; floor: number }
  | { type: 'pursuerSpawned'; enemyName: string }
  | { type: 'enemyDraught'; enemyName: string }
  | { type: 'playerKilled' };

export interface RankProfile {
  rank: number; // 0..120 dynamic Garegga-style rank
  tierLabel: 'DORMANT' | 'STIRRING' | 'HOSTILE' | 'BLOOD' | 'FEVER' | 'SOVEREIGN';
  tierColor: string;
  aiSpeedMult: number;      // Enemy movement & flank speed multiplier
  aiWindupMult: number;     // Lower = quicker reactions/windups
  aiCadenceMult: number;    // Lower = faster attack & cast chaining
  aiDamageMult: number;     // Lethality scaling (not HP sponge!)
  aiHexPowerBonus: number;  // Extra hex power testing player MR
  enemyCountBonus: number;  // Extra patrol packs on dungeon floors
  eliteChance: number;      // Chance patrols become veteran squads / apex predators
  draughtChance: number;    // Chance wounded enemies drink Combat Draughts
  crossZoneTrack: boolean;  // Elites/bosses actively hunt player across zones
  healDropMult: number;     // Resource starvation: fewer healing drops at high rank
  priceMult: number;        // Resource starvation: steeper merchant prices at high rank
  xpMult: number;           // High-risk, high-reward XP multiplier
  lootTierBonus: number;    // Unlocks Epic / Legendary / Relic drop tables
  scoreMult: number;        // Garegga score bonus
}

export interface RunStats {
  elapsedTime: number;
  floorTime: number;
  depth: number;
  maxDepthReached?: number;
  bossesSlain?: number;
  hitsLanded: number;
  aerialCrits: number;
  shieldBlocks: number;
  damageTaken: number;
  jumps: number;
  enemiesSlain: number;
  enemiesSpawned: number;
  itemsLooted: number;
  roomsDiscovered: number;
  questsCompleted: number;
  citiesVisited: number;
}

export interface GraveyardEntry {
  id: string;
  heroName: string;
  epithet: string;
  classId: CharacterClassId;
  className: string;
  score: number;
  xl: number;
  totalXp: number;
  sealsCollected: number;
  maxDepth: number;
  maxRank?: number;
  enemiesSlain: number;
  bossesSlain: number;
  questsCompleted: number;
  gold: number;
  worldDay: number;
  daysSurvived?: number;
  victory: boolean;
  causeOfDeath: string;
  locationName: string;
  timestamp: number;
}

export type TimeOfDayPhase = 'dawn' | 'day' | 'dusk' | 'night';

export interface SimWorld {
  worldSeed: number;
  openingLetter: OpeningLetter;
  openingLetterDismissed?: boolean;
  isOpeningDungeon?: boolean;
  openingNarrationPlayed?: boolean;
  locationMode: LocationMode;
  worldDay: number;
  worldHour: number;
  gold: number;
  currentSettlement: WorldSettlement;
  visitedSettlementIds: Set<string>;
  town: TownLayout;
  tavern: TavernLayout | null;
  activeTavernBuildingId: string | null;
  townReturnPos: { x: number; y: number; z: number; yaw: number } | null;
  dungeon: DungeonLayout;
  dungeonRootSeed?: number;
  dungeonBaseBiome?: DungeonBiome;
  dungeonBaseSkybox?: SkyboxTheme;
  activeQuests: DaggerfallQuest[];
  completedQuestIds: Set<string>;
  activeDungeonQuestId: string | null;
  questRelic: QuestRelicState | null;
  isAmbush: boolean;
  ambushLethality: 'standard' | 'brutal' | 'lethal';
  pendingDestination: WorldSettlement | null;
  nearbyNpcId: string | null;
  nearbyBuildingId: string | null;
  nearbyAnimalId: string | null;
  nearbyGraveId?: string | null;
  nearTownCenterpiece: boolean;
  nearbyTavernPatronId: string | null;
  nearTavernExit: boolean;
  nearTownGate: boolean;
  nearbyDungeonAltarId: string | null;
  nearbyVaultChestId: string | null;
  nearbyDoorId: string | null;
  nearbyBazaarVault: boolean;
  nearbyCultSanctum: boolean;
  isEcumenicalEncounter: boolean;
  rp: HeroRpState;
  player: PlayerState;
  enemies: EnemyState[];
  allies: SummonAllyState[];
  projectiles: ProjectileState[];
  loots: LootState[];
  explored: Uint8Array;
  discoveredRooms: Set<number>;
  currentRoomName: string;
  currentBiome: DungeonBiome;
  activeEnemyId: number | null;
  nearDownstairs: boolean;
  forcesCurrent: number;
  forcesTarget: number;
  stairsUnlocked: boolean;
  shirenSpawnTimer: number;
  shirenWaveCount: number;
  shirenThreatTier: number;
  gigaSpawned: boolean;
  nextEnemyId: number;
  nextAllyId: number;
  nextProjectileId: number;
  nextLootId: number;
  whisperText: string;
  whisperTimer: number;
  feedText: string;
  feedTimer: number;
  hitstopTimer: number;
  cameraTrauma: number;
  spawnGraceTimer: number;
  // Battle Garegga / Ibara Dynamic RANK Progression
  rank: number; // 0..100+ climbs automatically over time & combat; lowered slightly by low-profile travel
  maxRankReached: number;
  maxDungeonDepthUnlocked: number; // Progressively ramps D:1 -> D:10 with successive dungeon quests
  // Abyss & 15-Floor Sovereign Vault Ascent Win Condition
  inAbyss: boolean;
  abyssCleared: boolean;
  hasAbyssalHeart: boolean;
  sovereignRulerSettlementId: string | null;
  sovereignRulerSettlementName: string | null;
  sovereignRulerWx: number;
  sovereignRulerWz: number;
  finalAscentQuestId: string | null;
  hasSarxolithCrown: boolean;
  ascentActive: boolean; // True once Floor 15 Sarxolith Prime is grabbed -> rapid pursuers & climb back 15->1!
  ascentSpawnTimer: number;
  ascentFloorMeta: Record<number, { seed: number; biome: DungeonBiome; skybox: SkyboxTheme }>;
  nearUpstairs: boolean;
  nearAbyssGate: boolean;
  sovereignUnlockModalOpen: boolean;
  victoryAchieved: boolean;
  victoryModalOpen: boolean;
  endlessMode: boolean;
  causeOfDeath: string;
  outcome: GameOutcome;
  outcomeDelayTimer: number;
  stats: RunStats;
}

export interface OpeningNarrationSubtitle {
  jp: string;
  en: string;
  opacity: number;
}

export interface HudSnapshot {
  phase: GamePhase;
  outcome: GameOutcome;
  openingLetter: OpeningLetter;
  openingLetterOpen: boolean;
  isOpeningDungeon?: boolean;
  openingNarration?: OpeningNarrationSubtitle | null;
  locationMode: LocationMode;
  worldSeed: number;
  worldDay: number;
  worldHour: number;
  timeOfDayPhase: TimeOfDayPhase;
  isNight: boolean;
  gold: number;
  currentSettlement: WorldSettlement;
  activeQuests: DaggerfallQuest[];
  activeDungeonQuest: DaggerfallQuest | null;
  questRelicCollected: boolean;
  questRelicName: string | null;
  nearbyNpc: TownNpc | null;
  nearbyBuilding: TownBuilding | null;
  nearbyBuildingLockReason: string | null;
  nearbyAnimal: TownAnimal | null;
  nearbyGrave: TownGrave | null;
  activeGrave: TownGrave | null;
  nearTownCenterpiece: boolean;
  townCenterpiece: TownCenterpiece;
  townLore: TownLore;
  nearbyTavernPatron: TavernPatron | null;
  nearTavernExit: boolean;
  tavernName: string | null;
  interiorKind: BuildingInteriorKind | null;
  nearTownGate: boolean;
  townArchetypeLabel: string;
  rp: HeroRpState;
  classId: CharacterClassId;
  className: string;
  seed: number;
  depth: number;
  outdoorSky: boolean;
  skyboxTheme: SkyboxTheme;
  primaryBiome: DungeonBiome;
  currentBiome: DungeonBiome;
  playerHp: number;
  playerMaxHp: number;
  playerAmmo: number;
  playerYaw: number;
  stats: DcssStats;
  equipment: PlayerEquipment;
  inventory: InventoryEntry[];
  knownSpells: SpellId[];
  ownedSpellbooks: string[];
  spellLibrary: SpellId[];
  spellCharges: Partial<Record<SpellId, number>>;
  spellSlots: SpellSlotPool;
  maxSpellSlots: SpellSlotPool;
  skills: PlayerSkills;
  cooldowns: Record<string, number>;
  cooldownTotals: Record<string, number>;
  statuses: ActiveStatus[];
  mutations?: MutationEntry[];
  stealthMode?: boolean;
  evocableCharges?: Record<string, number>;
  activeEnemyName: string;
  enemyHp: number;
  enemyMaxHp: number;
  enemyMr: number;
  enemyHexLabels: string[];
  enemyState: EnemyAIState;
  enemyIsGiga: boolean;
  enemyVisible: boolean;
  gigaActive: boolean;
  gigaCountdownSec: number;
  pendingStatPoints: number;
  godId: GodId;
  piety: number;
  pietyStars: number;
  penanceGodId: GodId;
  penanceRemaining: number;
  actionLockTimer: number;
  enemyHydraHeads: number;
  // Garegga Dynamic Rank & Endgame Abyss / 15-Floor Ascent HUD state
  rank: number;
  rankTierLabel: RankProfile['tierLabel'];
  rankTierColor: string;
  rankXpMult: number;
  rankPriceMult: number;
  maxDungeonDepthUnlocked: number;
  inAbyss: boolean;
  abyssCleared: boolean;
  hasAbyssalHeart: boolean;
  sovereignUnlockModalOpen: boolean;
  sovereignRulerSettlementId: string | null;
  sovereignRulerSettlementName: string | null;
  sovereignRulerWx: number;
  sovereignRulerWz: number;
  hasSarxolithCrown: boolean;
  ascentActive: boolean;
  nearUpstairs: boolean;
  nearAbyssGate: boolean;
  victoryAchieved: boolean;
  victoryModalOpen: boolean;
  endlessMode: boolean;
  score: number;
  causeOfDeath: string;
  alliesCount: number;
  isAmbush: boolean;
  isOpenFieldAmbush: boolean;
  ambushLethality: 'standard' | 'brutal' | 'lethal';
  ambushDestinationName: string | null;
  isEcumenicalCity: boolean;
  pendingRoadDestinationName: string | null;
  nearbyDungeonAltar: DungeonAltar | null;
  activeDungeonAltarGodId: Exclude<GodId, 'none'> | null;
  nearbyVaultChest: DungeonVaultChest | null;
  nearbyDoor: DungeonDoor | null;
  nearbyBazaarVault: DungeonBazaarVault | null;
  bazaarModalOpen: boolean;
  nearbyCultSanctum: DungeonCultSanctum | null;
  cultModalOpen: boolean;
  nearDownstairs: boolean;
  stairsUnlocked: boolean;
  forcesCurrent: number;
  forcesTarget: number;
  stairsBearingRad: number; // relative angle from player's forward look to Objective (NPC/Gate in Town, Relic/Stairs in Dungeon)
  stairsDistance: number;
  objectiveLabel: string;
  enemiesSlain: number;
  livingEnemies: number;
  shirenThreatTier: number;
  whisperText: string;
  whisperTimer: number;
  feedText: string;
  feedTimer: number;
  currentRoomName: string;
  exploredPct: number;
  mapOpen: boolean;
  worldMapOpen: boolean;
  optionsOpen: boolean;
  npcDialogNpcId: string | null;
  openBuildingId: string | null;
  activeInteriorPatronId: string | null;
  townNoticeOpen: boolean;
  nearbyInteractables: NearbyInteractableOption[];
  selectedInteractIndex: number;
  armourSlotEnchants: Partial<Record<EnchantableArmourSlot, number>>;
  enchantArmourPickerOpen: boolean;
  amnesiaPickerOpen: boolean;
  inventoryOpen: boolean;
  spellDrawerOpen: boolean;
  consumablesDrawerOpen: boolean;
  weaponClass: WeaponClass;
  weaponElement: WeaponElement;
  weaponName: string;
  weaponRanged: boolean;
  swingLabel: string;
  swingStage: SwingStage;
  pointerLocked: boolean;
  hitMarkerTimer: number;
  shieldBlockFlashTimer: number;
  hurtFlashTimer: number;
  speedRatio?: number;
  muted: boolean;
  masterVolume: number;
  musicVolume: number;
  sfxVolume: number;
  musicTrackName: string;
  musicTrackMood: string;
  runStats: RunStats;
}
