import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { RetroAudioEngine } from './audio';
import { CLASSES, ITEMS, computeRankProfile, getItemDef, getPairedNightSkybox } from './content';
import { createRandomSeed, sampleFloorHeight } from './dungeon';
import { buildMergedDungeonGroup, type BuiltDungeonGroup } from './dungeonMesh';
import { buildDungeonStairs3D, type BuiltDungeonStairs3D } from './dungeonStairs3d';
import { FirstPerson3DRig } from './firstPerson3d';
import {
  clearActiveRun,
  computeRunScore,
  loadActiveRun,
  recordGraveyardEntry,
  saveActiveRun,
} from './persistence';
import {
  buildPsxAnimalRig,
  buildPsxHumanoidRig,
  buildPsxMonsterRig,
  resolveAnimalPreset,
  resolveCitizenPreset,
  resolveSummonArchetype,
  resolveTownNpcPreset,
  type PsxActorRig,
} from './psxModels';
import {
  GIGA_SPAWN_TIME,
  PLAYER_EYE_HEIGHT,
  acceptCastleRulerQuest,
  acceptNpcQuest,
  allocateStatPoint,
  buyFromDungeonBazaar,
  buyFromTownBuilding,
  buyTavernFood,
  castSpell,
  chooseSwingFromMouseDelta,
  completeCourierQuestsInCurrentTown,
  completeNonCombatQuestsForNpc,
  continueEndlessMode,
  dismissSovereignUnlockModal,
  continueFromEcumenicalCity,
  createWorld,
  cycleSkillTrainingMode,
  descendToNextFloor,
  enchantArmourSlot,
  enterEcumenicalTempleCity,
  enterQuestDungeon,
  enterTavern,
  equipAttackSpell,
  equipItem,
  equipQuickItem,
  exitTavern,
  findQuestGiverSettlement,
  forgetSpell,
  getPietyStars,
  interactCultSanctum,
  joinGod,
  memorizeSpellFromLibrary,
  openVaultChest,
  performRpAction,
  petTownAnimal,
  prayAtTemple,
  restAtTavern,
  sellToDungeonBazaar,
  getBuildingDoorDistance,
  isWithinBuildingDoorHitbox,
  sellToTownBuilding,
  setSkillTrainingMode,
  startWildernessAmbush,
  stepSimulation,
  toggleStealthMode,
  travelToSettlement,
  turnInCastleRulerQuest,
  turnInNpcQuest,
  useConsumableItem,
  useScrollOfAmnesiaOnSpell,
} from './simulation';
import { getSettlementsInBounds } from './world';
import {
  createCitizenTextures,
  createCourtNpcTextures,
  createDownstairsTextures,
  createEnemyAtlases,
  createFemaleNpcTextures,
  createLootTextures,
  createNpcTextures,
  createProjectileTextures,
  createQuestBadgeTextures,
  createQuestRelicTexture,
  createTorchFlameTextures,
  createTownAnimalTextures,
  getSummonedAllyTexture,
  pickSentinelPose,
  renderFirstPersonSword,
  type EnemyArchetypeAtlas,
} from './sprites';
import {
  buildPsxLoot3DModel,
  buildPsxProjectile3DModel,
  buildPsxQuestBadge3D,
  getLootGlowSpriteTexture,
  type PsxLoot3DModel,
  type PsxProjectile3DModel,
  type PsxQuestBadge3D,
} from './psxLootModels';
import { buildTavernMesh, type BuiltTavern } from './tavernMesh';
import { getTempleWorldPalette, type ActiveGodId } from './templeWorlds';
import { createRoomTextures, type RoomTextureSet } from './textures';
import { buildTitleBlastedLake, type TitleLakeBundle } from './titleLakeMesh';
import {
  computeTownDaylightFactors,
  getBuildingClosedReason,
  getTimeOfDayPhase,
  isCitizenOutAtHour,
  isNightHour,
  isNpcOutAtHour,
  normalizeWorldHour,
} from './town';
import { buildTownMesh, type BuiltTown } from './townMesh';
import type {
  CharacterClassId,
  DaggerfallQuest,
  DungeonBiome,
  EnchantableArmourSlot,
  EnemyState,
  GamePhase,
  GodId,
  HudSnapshot,
  ItemCategory,
  LocationMode,
  NearbyInteractableOption,
  ProjectileKind,
  RpActionKind,
  SimEvent,
  SimInput,
  SimWorld,
  SkillId,
  SkillTrainingMode,
  SkyboxTheme,
  SpellId,
  SwingKind,
  TownAnimal,
  TownBuilding,
  TownNpcRole,
  TownShopKind,
  TravelMode,
  WorldSettlement,
} from './types';

function detectSoftwareWebGL(): boolean {
  try {
    const c = document.createElement('canvas');
    const gl =
      (c.getContext('webgl2') as WebGL2RenderingContext | null) ||
      (c.getContext('webgl') as WebGLRenderingContext | null);
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    if (ext) {
      const r = String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL) || '');
      if (/SwiftShader|llvmpipe|Software|Mesa/i.test(r)) return true;
    }
  } catch {
    return true;
  }
  return false;
}

/**
 * PS2 / Armored Core: For Answer ethereal dream-haze post-processing pass:
 * - Soft optical PS2 diffusion blur (subtle in center, dreamier toward periphery & at high velocity)
 * - Bleached silver-ash / olive-mist desaturation & lifted foggy shadows
 * - Slow drifting atmospheric vapor wash & soft nightmare edge vignette
 */
const PS2_NIGHTMARE_HAZE_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uBlurStrength: { value: 0.0016 },
    uDesaturate: { value: 0.22 },
    uMistLift: { value: 0.052 },
    uMistTint: { value: new THREE.Color(0xc4ced0) },
    uAreaTint: { value: new THREE.Color(0xc2ccd0) },
    uAreaTintStrength: { value: 0.24 },
    uVignette: { value: 0.30 },
    uSpeedRatio: { value: 0 },
    uWarpAmount: { value: 0 },
    uWarpPhase: { value: 0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uTime;
    uniform float uBlurStrength;
    uniform float uDesaturate;
    uniform float uMistLift;
    uniform vec3 uMistTint;
    uniform vec3 uAreaTint;
    uniform float uAreaTintStrength;
    uniform float uVignette;
    uniform float uSpeedRatio;
    uniform float uWarpAmount;
    uniform float uWarpPhase;
    varying vec2 vUv;

    float hash12(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }

    vec2 applyLsdWarp(vec2 uv, float amt, float phase) {
      vec2 d = uv - 0.5;
      float dist = length(d);
      // Vortex twist + breathing fisheye bend (LSD: Dream Emulator melting dream space)
      float twist = amt * (1.35 * exp(-dist * 1.45) * sin(phase * 1.85 + 0.6) + 0.55 * amt * (0.65 - dist));
      float cs = cos(twist);
      float sn = sin(twist);
      vec2 rot = vec2(d.x * cs - d.y * sn, d.x * sn + d.y * cs);
      float breathe = 1.0 - amt * 0.24 * sin(phase * 2.7 + dist * 6.5);
      vec2 warped = rot * breathe + 0.5;
      // Liquid sinusoidal bending ripples across both axes
      warped.x += sin(uv.y * 13.0 + phase * 4.8) * 0.048 * amt + cos(uv.y * 23.0 - phase * 3.1) * 0.018 * amt;
      warped.y += cos(uv.x * 11.0 - phase * 4.2) * 0.042 * amt + sin(uv.x * 19.0 + phase * 2.9) * 0.016 * amt;
      return clamp(warped, vec2(0.002), vec2(0.998));
    }

    void main() {
      vec2 sampleUv = vUv;
      if (uWarpAmount > 0.001) {
        sampleUv = applyLsdWarp(vUv, uWarpAmount, uWarpPhase);
      }

      vec2 centered = sampleUv - 0.5;
      float radial = length(centered);
      // Refined PS2 optical dream-haze: crisp center, soft misty halo toward edges (no motion-zoom blur)
      float r = uBlurStrength * (0.52 + radial * 1.38 + uWarpAmount * 1.9);
      vec2 off1 = vec2(r, 0.0);
      vec2 off2 = vec2(0.0, r * 1.15);
      vec2 off3 = vec2(r * 0.72, r * 0.82);
      vec2 off4 = vec2(r * 0.72, -r * 0.82);

      vec3 cCenter = texture2D(tDiffuse, sampleUv).rgb;
      vec3 cSoft =
        cCenter * 0.26 +
        texture2D(tDiffuse, clamp(sampleUv + off1, 0.002, 0.998)).rgb * 0.095 +
        texture2D(tDiffuse, clamp(sampleUv - off1, 0.002, 0.998)).rgb * 0.095 +
        texture2D(tDiffuse, clamp(sampleUv + off2, 0.002, 0.998)).rgb * 0.095 +
        texture2D(tDiffuse, clamp(sampleUv - off2, 0.002, 0.998)).rgb * 0.095 +
        texture2D(tDiffuse, clamp(sampleUv + off3, 0.002, 0.998)).rgb * 0.09 +
        texture2D(tDiffuse, clamp(sampleUv - off3, 0.002, 0.998)).rgb * 0.09 +
        texture2D(tDiffuse, clamp(sampleUv + off4, 0.002, 0.998)).rgb * 0.09 +
        texture2D(tDiffuse, clamp(sampleUv - off4, 0.002, 0.998)).rgb * 0.09;

      // Ethereal soft-focus diffusion (noticeable PS2 haze while preserving readability)
      float hazeMix = clamp(0.32 + radial * 0.40 + uWarpAmount * 0.28, 0.0, 0.86);
      vec3 col = mix(cCenter, cSoft, hazeMix);

      // LSD: Dream Emulator hallucination chromatic smear, ghost echo & fever-dream color bend
      if (uWarpAmount > 0.001) {
        vec2 split = vec2(cos(uWarpPhase * 2.4), sin(uWarpPhase * 2.1)) * (0.022 * uWarpAmount);
        vec2 echoUv = applyLsdWarp(vUv, uWarpAmount * 1.28, uWarpPhase + 0.55);
        float cR = texture2D(tDiffuse, clamp(sampleUv + split, 0.002, 0.998)).r;
        float cG = texture2D(tDiffuse, sampleUv).g;
        float cB = texture2D(tDiffuse, clamp(sampleUv - split * 1.15, 0.002, 0.998)).b;
        vec3 prism = vec3(cR, cG, cB);
        vec3 ghost = texture2D(tDiffuse, echoUv).rgb;
        col = mix(col, prism * 0.65 + ghost * 0.45, clamp(uWarpAmount * 0.82, 0.0, 0.85));

        // Surreal shifting dream palette wash (pale violet / cyan / bleached ochre)
        vec3 dreamHue = vec3(
          0.62 + 0.34 * sin(uWarpPhase * 2.2 + vUv.y * 5.0),
          0.58 + 0.30 * sin(uWarpPhase * 1.7 + vUv.x * 4.0 + 2.1),
          0.74 + 0.24 * cos(uWarpPhase * 2.6 - vUv.y * 4.5)
        );
        col = mix(col, col * dreamHue * 1.25 + dreamHue * 0.16, uWarpAmount * 0.52);
        // Brief luminous white-mist peak right at world swap
        float crest = pow(clamp(uWarpAmount, 0.0, 1.0), 3.2);
        col = mix(col, vec3(0.92, 0.94, 0.96), crest * 0.58);
      }

      // Slow drifting ethereal atmospheric vapor across the viewport
      float drift1 = sin(sampleUv.x * 3.6 + uTime * 0.14 + sin(sampleUv.y * 2.2 - uTime * 0.08)) * 0.5 + 0.5;
      float drift2 = cos(sampleUv.y * 4.2 - uTime * 0.11 + sampleUv.x * 2.0) * 0.5 + 0.5;
      float vapor = (drift1 * 0.55 + drift2 * 0.45) * (0.44 + 0.56 * (1.0 - abs(sampleUv.y - 0.50) * 1.2));

      // Silver-mist desaturation + atmospheric veil
      float luma = dot(col, vec3(0.299, 0.587, 0.114));
      col = mix(col, vec3(luma) * (uMistTint * 0.28 + vec3(0.75)), uDesaturate);
      col = mix(col, uMistTint, uMistLift * (0.55 + vapor * 0.62));

      // Area-dependent atmospheric screen tint (never darkens corridors)
      vec3 graded = col * (vec3(0.88) + uAreaTint * 0.24);
      col = mix(col, graded, uAreaTintStrength);
      col = mix(col, uAreaTint, uAreaTintStrength * (0.12 + vapor * 0.10));

      // Soft nightmare periphery shadow & faint PS2 film grain (disabled when haze is off)
      float vig = smoothstep(0.36, 0.98, radial);
      col *= 1.0 - vig * uVignette;
      float grainMask = step(0.0001, uBlurStrength + uWarpAmount);
      float grain = (hash12(vUv * 512.0 + fract(uTime * 0.7)) - 0.5) * (0.014 + uWarpAmount * 0.032) * grainMask;
      col += vec3(grain);

      gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
    }
  `,
};

const BIOME_FOG_COLORS: Record<DungeonBiome, number> = {
  caves: 0x3b3530,
  forest: 0x8cc2eb,
  castle: 0x454954,
  crypt: 0x2f343c,
  volcano: 0x5c2419,
  ice: 0x7ab4d6,
  swamp: 0x2f4d43,
  red_night: 0x6b221e,
  marble: 0x5c4743,
  meat: 0x6b2c27,
  mire: 0x355852,
  bone: 0x564c3d,
  rust: 0x453b36,
  salt_flats: 0xb6ccd6,
  fungal_grotto: 0x3b2c4d,
  obsidian_citadel: 0x261f33,
  sunken_ruins: 0x2b5759,
  amber_dunes: 0xc29860,
  basalt_columns: 0x303945,
  petrified_grove: 0x6b655e,
  crimson_sanctuary: 0x541d1a,
  crystal_caverns: 0x2d325c,
  abyss: 0x210d2e,
};

const BIOME_AURA_COLORS: Record<DungeonBiome, number> = {
  caves: 0xdcc8a6,
  forest: 0xdbeeff,
  castle: 0xd8e0ee,
  crypt: 0xb8d4e8,
  volcano: 0xffa878,
  ice: 0xd2f0ff,
  swamp: 0xa8e0be,
  red_night: 0xff9884,
  marble: 0xf0d9c8,
  meat: 0xf2b5a8,
  mire: 0xb8e6cf,
  bone: 0xf2d9a8,
  rust: 0xd6b896,
  salt_flats: 0xe6f6fa,
  fungal_grotto: 0xf5cc7a,
  obsidian_citadel: 0xe0b66c,
  sunken_ruins: 0x9ce8e0,
  amber_dunes: 0xffe2ad,
  basalt_columns: 0xc8d8eb,
  petrified_grove: 0xe3dcc8,
  crimson_sanctuary: 0xffb396,
  crystal_caverns: 0xd1bfff,
  abyss: 0xe86eff,
};

const SKYBOX_ATMOSPHERE: Record<
  SkyboxTheme,
  {
    fog: number;
    density: number;
    hemiSky: number;
    hemiGround: number;
    hemiInt: number;
    keyColor: number;
    keyInt: number;
    exposure: number;
    mistScale: number;
  }
> = {
  bloodCloudHorizon: { fog: 0x3b1514, density: 0.015, hemiSky: 0x9c5548, hemiGround: 0x1a0c0c, hemiInt: 1.04, keyColor: 0xd99e86, keyInt: 0.96, exposure: 1.0, mistScale: 0.32 },
  weepingUnblinkingEye: { fog: 0x2f2d32, density: 0.015, hemiSky: 0x8e8b92, hemiGround: 0x18171c, hemiInt: 1.02, keyColor: 0xc8c4cc, keyInt: 0.92, exposure: 0.98, mistScale: 0.34 },
  invertedCathedralSpires: { fog: 0x262b33, density: 0.015, hemiSky: 0x7e8a9c, hemiGround: 0x14171d, hemiInt: 1.02, keyColor: 0xbecad8, keyInt: 0.94, exposure: 0.98, mistScale: 0.32 },
  colossalRibcageHorizon: { fog: 0x38322b, density: 0.015, hemiSky: 0x9e927f, hemiGround: 0x1b1714, hemiInt: 1.04, keyColor: 0xd4c6ae, keyInt: 0.96, exposure: 1.0, mistScale: 0.3 },
  danglingIronChains: { fog: 0x2d2b2e, density: 0.016, hemiSky: 0x8a848c, hemiGround: 0x161418, hemiInt: 1.0, keyColor: 0xc4bcc6, keyInt: 0.92, exposure: 0.97, mistScale: 0.36 },
  bleedingSkyWound: { fog: 0x3e1719, density: 0.016, hemiSky: 0xa65858, hemiGround: 0x1d0b0d, hemiInt: 1.02, keyColor: 0xdca098, keyInt: 0.95, exposure: 1.0, mistScale: 0.35 },
  hollowTwinMoons: { fog: 0x282d36, density: 0.015, hemiSky: 0x8694a8, hemiGround: 0x14171e, hemiInt: 1.04, keyColor: 0xc6d0dc, keyInt: 0.96, exposure: 1.0, mistScale: 0.3 },
  skeletalReachMire: { fog: 0x2a332b, density: 0.016, hemiSky: 0x84947e, hemiGround: 0x141a15, hemiInt: 1.02, keyColor: 0xc2ccb8, keyInt: 0.92, exposure: 0.98, mistScale: 0.36 },
  floatingFacelessMonoliths: { fog: 0x303338, density: 0.015, hemiSky: 0x8f969e, hemiGround: 0x18191d, hemiInt: 1.03, keyColor: 0xc8cfd6, keyInt: 0.94, exposure: 0.99, mistScale: 0.32 },
  silentHoodedWatchers: { fog: 0x25242c, density: 0.016, hemiSky: 0x7e7a8f, hemiGround: 0x131218, hemiInt: 1.0, keyColor: 0xbcb8cc, keyInt: 0.9, exposure: 0.96, mistScale: 0.36 },
  crackedSkullMoon: { fog: 0x322e2b, density: 0.015, hemiSky: 0x988e84, hemiGround: 0x191715, hemiInt: 1.03, keyColor: 0xd2c8bc, keyInt: 0.95, exposure: 0.99, mistScale: 0.32 },
  gallowsTreeHorizon: { fog: 0x343129, density: 0.015, hemiSky: 0x999079, hemiGround: 0x1a1813, hemiInt: 1.04, keyColor: 0xd0c4a8, keyInt: 0.96, exposure: 1.0, mistScale: 0.32 },
  petrifiedMothFirmament: { fog: 0x36322d, density: 0.015, hemiSky: 0x9c9282, hemiGround: 0x1b1815, hemiInt: 1.03, keyColor: 0xd4c8b4, keyInt: 0.95, exposure: 0.99, mistScale: 0.32 },
  meatVeinedCumulus: { fog: 0x45201e, density: 0.016, hemiSky: 0xb06c64, hemiGround: 0x210f0e, hemiInt: 1.04, keyColor: 0xdeb0a6, keyInt: 0.96, exposure: 1.0, mistScale: 0.36 },
  brokenAstrolabeHaze: { fog: 0x332f28, density: 0.015, hemiSky: 0x9c9178, hemiGround: 0x1a1712, hemiInt: 1.04, keyColor: 0xd6c8a6, keyInt: 0.96, exposure: 1.0, mistScale: 0.3 },
  bleedingCoronaEclipse: { fog: 0x381512, density: 0.016, hemiSky: 0x9e5042, hemiGround: 0x1a0908, hemiInt: 1.02, keyColor: 0xd89682, keyInt: 0.94, exposure: 0.99, mistScale: 0.36 },
  voidWhirlpoolSky: { fog: 0x1e1d28, density: 0.016, hemiSky: 0x767494, hemiGround: 0x0f0e16, hemiInt: 1.0, keyColor: 0xb6b4d0, keyInt: 0.9, exposure: 0.97, mistScale: 0.36 },
  slitPupilEclipse: { fog: 0x36221c, density: 0.016, hemiSky: 0xa2745e, hemiGround: 0x1a100d, hemiInt: 1.02, keyColor: 0xd8b098, keyInt: 0.94, exposure: 0.99, mistScale: 0.35 },
  weepingMarbleBusts: { fog: 0x313438, density: 0.015, hemiSky: 0x949ba4, hemiGround: 0x181a1d, hemiInt: 1.04, keyColor: 0xd0d6de, keyInt: 0.96, exposure: 1.0, mistScale: 0.3 },
  invertedSeaCliffs: { fog: 0x263236, density: 0.015, hemiSky: 0x7c969c, hemiGround: 0x12191c, hemiInt: 1.03, keyColor: 0xbcd4da, keyInt: 0.94, exposure: 0.99, mistScale: 0.34 },
  driftingVoidOctahedrons: { fog: 0x272a33, density: 0.015, hemiSky: 0x828ba0, hemiGround: 0x13151b, hemiInt: 1.02, keyColor: 0xc0c8da, keyInt: 0.94, exposure: 0.98, mistScale: 0.32 },
  peelingParchmentVoid: { fog: 0x3a342a, density: 0.015, hemiSky: 0xa4967e, hemiGround: 0x1c1914, hemiInt: 1.04, keyColor: 0xd8ccb4, keyInt: 0.96, exposure: 1.0, mistScale: 0.3 },
  hollowBoneCrown: { fog: 0x35322e, density: 0.015, hemiSky: 0x9b9488, hemiGround: 0x1a1816, hemiInt: 1.03, keyColor: 0xd2cbc0, keyInt: 0.95, exposure: 0.99, mistScale: 0.32 },
  threeEclipsingRings: { fog: 0x2d2932, density: 0.015, hemiSky: 0x8d8499, hemiGround: 0x16141a, hemiInt: 1.02, keyColor: 0xc8c0d4, keyInt: 0.94, exposure: 0.98, mistScale: 0.32 },
  crookedIronSpires: { fog: 0x2d2c30, density: 0.015, hemiSky: 0x8b8992, hemiGround: 0x161518, hemiInt: 1.02, keyColor: 0xc6c4cc, keyInt: 0.94, exposure: 0.98, mistScale: 0.34 },
  coiledCloudSerpent: { fog: 0x2c322e, density: 0.015, hemiSky: 0x849488, hemiGround: 0x151a17, hemiInt: 1.02, keyColor: 0xc2d0c4, keyInt: 0.94, exposure: 0.98, mistScale: 0.34 },
  drownedBellTowers: { fog: 0x243038, density: 0.016, hemiSky: 0x7892a4, hemiGround: 0x11181e, hemiInt: 1.02, keyColor: 0xb8cede, keyInt: 0.94, exposure: 0.98, mistScale: 0.36 },
  abyssalMaelstrom: { fog: 0x24132c, density: 0.017, hemiSky: 0x9c72b8, hemiGround: 0x140a1a, hemiInt: 1.04, keyColor: 0xd0b4de, keyInt: 0.96, exposure: 1.0, mistScale: 0.36 },
  sunkenNerveVoid: { fog: 0x19282c, density: 0.017, hemiSky: 0x72a6a0, hemiGround: 0x0d1719, hemiInt: 1.04, keyColor: 0xb4dad4, keyInt: 0.96, exposure: 1.0, mistScale: 0.34 },
  fracturedEternity: { fog: 0x2e151f, density: 0.017, hemiSky: 0xb0728a, hemiGround: 0x190b10, hemiInt: 1.04, keyColor: 0xdcb4c2, keyInt: 0.96, exposure: 1.0, mistScale: 0.34 },
  redNightFurnace: { fog: 0x441c24, density: 0.014, hemiSky: 0xd4766c, hemiGround: 0x220d16, hemiInt: 1.08, keyColor: 0xf0aa92, keyInt: 1.0, exposure: 1.02, mistScale: 0.3 },
  greenFlashHorizon: { fog: 0x1d3a36, density: 0.014, hemiSky: 0x7ac8a8, hemiGround: 0x0f1f1e, hemiInt: 1.06, keyColor: 0xb6e8cc, keyInt: 0.98, exposure: 1.01, mistScale: 0.3 },
  paperThinSky: { fog: 0x47423e, density: 0.014, hemiSky: 0xbeb4a4, hemiGround: 0x221f1c, hemiInt: 1.06, keyColor: 0xe2d8c4, keyInt: 0.96, exposure: 1.0, mistScale: 0.28 },
  phosphorescentBlueTwilight: { fog: 0x1a3048, density: 0.014, hemiSky: 0x78b2d4, hemiGround: 0x0d1828, hemiInt: 1.06, keyColor: 0xb2d8f0, keyInt: 0.98, exposure: 1.0, mistScale: 0.32 },
  paintedMirageSky: { fog: 0x42483c, density: 0.013, hemiSky: 0xb8ba98, hemiGround: 0x21241c, hemiInt: 1.06, keyColor: 0xe0d8b2, keyInt: 0.98, exposure: 1.01, mistScale: 0.28 },
  saffronSmokeSky: { fog: 0x2a2034, density: 0.015, hemiSky: 0xc29668, hemiGround: 0x14101c, hemiInt: 1.03, keyColor: 0xe6c294, keyInt: 0.95, exposure: 0.99, mistScale: 0.32 },
  violetCraterAurora: { fog: 0x281534, density: 0.015, hemiSky: 0xa46eb8, hemiGround: 0x140a1e, hemiInt: 1.03, keyColor: 0xd8a8dc, keyInt: 0.95, exposure: 0.99, mistScale: 0.32 },
  copperDustFirmament: { fog: 0x36221a, density: 0.015, hemiSky: 0xb47e5c, hemiGround: 0x1a100c, hemiInt: 1.03, keyColor: 0xdcb492, keyInt: 0.95, exposure: 0.99, mistScale: 0.33 },
  alabasterHazeHorizon: { fog: 0xc8ccc8, density: 0.0085, hemiSky: 0xf4f4ee, hemiGround: 0x9aa09e, hemiInt: 1.12, keyColor: 0xfffdf6, keyInt: 1.02, exposure: 1.05, mistScale: 0.42 },
  stratosphericVaporStreaks: { fog: 0xaec4d8, density: 0.0082, hemiSky: 0xe4f0fc, hemiGround: 0x7e94a8, hemiInt: 1.1, keyColor: 0xf4f9ff, keyInt: 1.0, exposure: 1.04, mistScale: 0.4 },
  kojimaParticleGlare: { fog: 0xa6d2c8, density: 0.009, hemiSky: 0xdefaf2, hemiGround: 0x6e9c94, hemiInt: 1.1, keyColor: 0xeefff9, keyInt: 1.0, exposure: 1.04, mistScale: 0.44 },
  paleCyanVelocityMist: { fog: 0xb4d2de, density: 0.0082, hemiSky: 0xe8f6fc, hemiGround: 0x7e9eae, hemiInt: 1.1, keyColor: 0xf6fcff, keyInt: 1.0, exposure: 1.04, mistScale: 0.4 },
  overexposedSilverDrift: { fog: 0xcccbc6, density: 0.0088, hemiSky: 0xf6f4ee, hemiGround: 0x989692, hemiInt: 1.12, keyColor: 0xfffcf4, keyInt: 1.02, exposure: 1.05, mistScale: 0.42 },
  twilightVioletHazeStream: { fog: 0x7a6692, density: 0.0092, hemiSky: 0xdcc4ea, hemiGround: 0x524268, hemiInt: 1.06, keyColor: 0xffe4de, keyInt: 0.98, exposure: 1.01, mistScale: 0.4 },
};

interface ParticleSlot {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  life: number;
  maxLife: number;
  scale: number;
  color: THREE.Color;
}

interface EnemyVisualRig {
  enemyId: number;
  rig: PsxActorRig;
  shadow: THREE.Mesh;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  baseEmissiveHex: number;
  baseEmissiveIntensity: number;
}

interface AllyVisualRig {
  id: number;
  group: THREE.Group;
  rig: PsxActorRig;
  shadow: THREE.Mesh;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
}

interface LootVisualRig {
  lootId: number;
  model: PsxLoot3DModel;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  baseY: number;
}

interface ProjectileVisualRig {
  id: number;
  model: PsxProjectile3DModel;
}

interface DownstairsVisualRig {
  stairs: BuiltDungeonStairs3D;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  haloSprite?: THREE.Sprite;
  haloMat?: THREE.SpriteMaterial;
  glowLight?: THREE.PointLight;
  baseY: number;
}

interface NpcVisualRig {
  npcId: string;
  rig: PsxActorRig;
  shadow: THREE.Mesh;
  badge: PsxQuestBadge3D;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  baseY: number;
  defaultYaw: number;
}

interface CitizenVisualRig {
  citizenId: string;
  rig: PsxActorRig;
  shadow: THREE.Mesh;
  baseY: number;
  currentYaw: number;
}

interface AnimalVisualRig {
  animalId: string;
  rig: PsxActorRig;
  shadow: THREE.Mesh;
  baseY: number;
  currentYaw: number;
}

interface QuestRelicVisualRig {
  model: PsxLoot3DModel;
  ring: THREE.Mesh;
  ringMat: THREE.MeshBasicMaterial;
  baseY: number;
}

export interface AutomapSnapshot {
  locationMode: LocationMode;
  townName: string;
  provinceName: string;
  archetypeLabel: string;
  gridSize: number;
  tileSize: number;
  tiles: SimWorld['dungeon']['tiles'];
  explored: Uint8Array;
  playerX: number;
  playerZ: number;
  playerYaw: number;
  downstairs: { x: number; z: number; roomName: string; discovered: boolean };
  upstairs?: { x: number; z: number; roomName: string; discovered: boolean } | null;
  abyssGate?: { x: number; z: number; roomName: string; discovered: boolean } | null;
  questRelic: { x: number; z: number; collected: boolean } | null;
  npcs: {
    x: number;
    z: number;
    name: string;
    hasQuest: boolean;
    turnInReady: boolean;
    handoverKind?: 'errand' | 'dungeon' | null;
  }[];
  shops: { x: number; z: number; signText: string; color: string; shopKind?: TownShopKind | null; isCastle?: boolean }[];
  citizens: { x: number; z: number }[];
  waterTiles: { gx: number; gz: number }[];
  gatePos: { x: number; z: number } | null;
  gates: { dir: string; x: number; z: number; openRoad: boolean }[];
  tavern: {
    halfW: number;
    halfD: number;
    tavernName: string;
    exitDoor: { x: number; z: number };
    hearthPos: { x: number; z: number };
    tables: { x: number; z: number; w: number; d: number }[];
    patrons: { x: number; z: number; role: 'innkeeper' | 'patron'; name: string }[];
  } | null;
  loots: { x: number; z: number; color: string; discovered: boolean }[];
  doors?: { x: number; z: number; open: boolean }[];
  vaultChests?: { x: number; z: number; opened: boolean; isHidden?: boolean }[];
  bazaarVault?: { x: number; z: number; discovered: boolean } | null;
  cultSanctum?: { x: number; z: number; discovered: boolean; desecrated: boolean } | null;
  livingEnemies: {
    x: number;
    z: number;
    isGiga: boolean;
    isAnomalyGiant?: boolean;
    isFlying?: boolean;
  }[];
  stairsUnlocked: boolean;
  forcesCurrent: number;
  forcesTarget: number;
  currentRoomName: string;
  currentBiome: DungeonBiome;
  primaryBiome: DungeonBiome;
  skyboxTheme: SkyboxTheme;
  depth: number;
  outdoorSky: boolean;
  seed: number;
}

const PARTICLE_POOL_SIZE = 84;
const DYNAMIC_LIGHT_POOL_SIZE = 4;
const _dummy = new THREE.Object3D();
const _targetFogColor = new THREE.Color();
const _targetAuraColor = new THREE.Color();
const _skyFogScratch = new THREE.Color();
const _nightFogColor = new THREE.Color(0x060a14);
const _duskFogColor = new THREE.Color(0x4b2f35);
const _daySkyTint = new THREE.Color(0xffffff);
const _duskSkyTint = new THREE.Color(0xffb48a);
const _nightSkyTint = new THREE.Color(0xa6bce6);
const _skyTintScratch = new THREE.Color();
const _hemiSkyScratch = new THREE.Color();
const _hemiGroundScratch = new THREE.Color();
const _keyColorScratch = new THREE.Color();
const _nightHemiSky = new THREE.Color(0x364d7a);
const _nightHemiGround = new THREE.Color(0x0d121f);
const _nightKeyColor = new THREE.Color(0x6e90d4);
const _duskKeyColor = new THREE.Color(0xff9c5e);

export class MarbleHallEngine {
  private container: HTMLElement;
  private swordCanvas: HTMLCanvasElement;
  private swordCtx: CanvasRenderingContext2D;
  private onHudUpdate: (snapshot: HudSnapshot) => void;

  private renderer: THREE.WebGLRenderer;
  private scene: THREE.Scene;
  private camera: THREE.PerspectiveCamera;
  private isSoftwareGl: boolean;
  private forceOutdoorSky?: boolean;
  private selectedClass: CharacterClassId = 'fighter';

  private textures: RoomTextureSet;
  private enemyAtlases: EnemyArchetypeAtlas;
  private flameTextures: THREE.CanvasTexture[];
  private projectileTextures: Record<ProjectileKind, THREE.CanvasTexture>;
  private lootTextures: Record<ItemCategory, THREE.CanvasTexture>;
  private downstairsTextures: THREE.CanvasTexture[];
  private npcTextures: Record<TownNpcRole, THREE.CanvasTexture>;
  private femaleNpcTextures: Record<TownNpcRole, THREE.CanvasTexture>;
  private courtTextures: {
    rulerMale: THREE.CanvasTexture;
    rulerFemale: THREE.CanvasTexture;
    jester: THREE.CanvasTexture;
  };
  private citizenTextures: THREE.CanvasTexture[];
  private animalTextures: {
    cats: THREE.CanvasTexture[];
    dogs: THREE.CanvasTexture[];
  };
  private questBadgeTextures: {
    available: THREE.CanvasTexture;
    turnIn: THREE.CanvasTexture;
    active: THREE.CanvasTexture;
  };
  private questRelicTexture: THREE.CanvasTexture;
  private audio = new RetroAudioEngine();

  private skyDome: THREE.Mesh;
  private fp3d: FirstPerson3DRig;
  private ambientLight!: THREE.AmbientLight;
  private hemiLight!: THREE.HemisphereLight;
  private keyLight!: THREE.DirectionalLight;
  private hasAnyOpenSky = false;
  private dungeonGroup: BuiltDungeonGroup | null = null;
  private townGroup: BuiltTown | null = null;
  private tavernGroup: BuiltTavern | null = null;
  private titleLake: TitleLakeBundle | null = null;
  private entityGroup = new THREE.Group();
  private enemyRigs: EnemyVisualRig[] = [];
  private allyRigs = new Map<number, AllyVisualRig>();
  private lootRigs: LootVisualRig[] = [];
  private projectileRigs = new Map<number, ProjectileVisualRig>();
  private downstairsRig: DownstairsVisualRig | null = null;
  private npcRigs: NpcVisualRig[] = [];
  private citizenRigs: CitizenVisualRig[] = [];
  private animalRigs: AnimalVisualRig[] = [];
  private questRelicRig: QuestRelicVisualRig | null = null;
  private dynamicLights: THREE.PointLight[] = [];
  private mistPlanes: {
    mesh: THREE.Mesh;
    baseOpacity: number;
    offsetX: number;
    offsetZ: number;
    baseY: number;
    speed: number;
  }[] = [];
  private hazeBandTexture: THREE.CanvasTexture | null = null;
  private skyDriftAccum = 0;
  private currentSpeedRatio = 0;
  private currentBankRoll = 0;
  private currentFogColor = new THREE.Color(BIOME_FOG_COLORS.forest);
  private currentAuraColor = new THREE.Color(BIOME_AURA_COLORS.forest);
  private currentAreaTint = new THREE.Color(0xc2ccd0);
  private targetAreaTint = new THREE.Color(0xc2ccd0);

  private particleMesh: THREE.InstancedMesh;
  private particles: ParticleSlot[] = [];
  private particleCursor = 0;

  private world: SimWorld;
  private hasExplicitSeed = false;
  private phase: GamePhase = 'title';
  private mapOpen = false;
  private worldMapOpen = false;
  private npcDialogNpcId: string | null = null;
  private openBuildingId: string | null = null;
  private activeInteriorPatronId: string | null = null;
  private activeDungeonAltarGodId: Exclude<GodId, 'none'> | null = null;
  private bazaarModalOpen = false;
  private cultModalOpen = false;
  private townNoticeOpen = false;
  private activeGraveId: string | null = null;
  private inventoryOpen = false;
  private spellDrawerOpen = false;
  private consumablesDrawerOpen = false;
  private optionsOpen = false;
  private enchantArmourPickerOpen = false;
  private amnesiaPickerOpen = false;
  private selectedInteractIndex = 0;
  private pointerLocked = false;
  private titleTourTime = 0;
  private hitMarkerTimer = 0;
  private shieldBlockFlashTimer = 0;
  private hudSyncAccumulator = 0;
  private autosaveAccumulator = 0;
  private pendingAutosaveHandle: number | null = null;
  private pendingAutosaveKind: 'idle' | 'timeout' | null = null;
  private lastRenderedLocationMode: LocationMode = 'town';
  private stairsWarpTransition: {
    active: boolean;
    elapsed: number;
    duration: number;
    swapAt: number;
    swapped: boolean;
    holdTitle: boolean;
    onSwap: (() => void) | null;
  } = {
    active: false,
    elapsed: 0,
    duration: 2.75,
    swapAt: 1.18,
    swapped: false,
    holdTitle: false,
    onSwap: null,
  };
  private deathRecorded = false;
  private victoryRecorded = false;
  private lastFrameTime = 0;
  private frameId = 0;
  private disposed = false;

  // Exact input state (WASD + Space + Left-Click + Q/E/C/V + G Confirm / H Cancel-Pause)
  private keys = new Set<string>();
  private jumpQueued = false;
  private attackQueued = false;
  private queuedSwingKind: SwingKind | null = null;
  private castEquippedQueued = false;
  private interactQueued = false;
  private mouseDownLeft = false;
  private pendingYawDelta = 0;
  private pendingPitchDelta = 0;
  private recentMouseDx = 0;
  private recentMouseDy = 0;
  private draggingLook = false;
  private lastPointerX = 0;
  private lastPointerY = 0;

  private composer: EffectComposer | null = null;
  private hazePass: ShaderPass | null = null;

  private resizeObserver: ResizeObserver;

  constructor(
    container: HTMLElement,
    swordCanvas: HTMLCanvasElement,
    onHudUpdate: (snapshot: HudSnapshot) => void,
    initialPhase: GamePhase = 'title',
    initialSeed?: number,
    forceOutdoorSky?: boolean,
    initialClass: CharacterClassId = 'fighter',
    autoEnterDungeon = false,
    autoEnterTavern = false,
    preferredSky?: SkyboxTheme,
    autoEnterShop: boolean | string = false,
    forceShowAnimal = false,
    autoEcumenicalCity = false,
    preferredBiome?: DungeonBiome,
    autoOpenFieldAmbush = false,
    showOpeningLetter = false,
    autoEnterCastle = false,
    forceAnomaly = false,
    teleportToBazaar = false,
    forceCult = false,
    teleportToCult = false,
    forceCastleTown = false,
    initialHour?: number,
    teleportToHome = false,
    forceDragon = false,
    forceHydra = false,
    previewWeaponId?: string,
    previewShieldId?: string,
  ) {
    this.container = container;
    this.swordCanvas = swordCanvas;
    this.swordCtx = swordCanvas.getContext('2d')!;
    this.onHudUpdate = onHudUpdate;
    this.phase = initialPhase;
    this.forceOutdoorSky = forceOutdoorSky;
    this.selectedClass = initialClass;
    this.hasExplicitSeed = typeof initialSeed === 'number';
    this.isSoftwareGl = detectSoftwareWebGL();
    this.world = createWorld(
      typeof initialSeed === 'number' ? initialSeed : createRandomSeed(),
      initialClass,
      forceCastleTown ? { forceCastle: true } : undefined,
    );
    if (typeof initialHour === 'number' && Number.isFinite(initialHour)) {
      this.world.worldHour = normalizeWorldHour(initialHour);
    }
    if (initialPhase === 'playing' && !showOpeningLetter) {
      this.world.openingLetterDismissed = true;
    }
    if (preferredSky) {
      this.world.currentSettlement.skyboxTheme = preferredSky;
      this.world.town.settlement.skyboxTheme = preferredSky;
    }
    if (teleportToHome && initialPhase === 'playing') {
      const home = this.world.town.buildings.find(
        (b) => b.shopKind === null && b.kind !== 'castle',
      );
      if (home) {
        this.world.player.x = home.doorX;
        this.world.player.z = home.doorZ;
        this.world.player.y = sampleFloorHeight(
          this.world.dungeon,
          home.doorX,
          home.doorZ,
        );
        this.world.player.yaw = Math.atan2(-(home.x - home.doorX), -(home.z - home.doorZ));
        this.world.nearbyBuildingId = home.id;
      }
    }
    if (autoOpenFieldAmbush && initialPhase === 'playing') {
      const nearby = getSettlementsInBounds(
        this.world.worldSeed,
        this.world.currentSettlement.wx - 35,
        this.world.currentSettlement.wx + 35,
        this.world.currentSettlement.wz - 35,
        this.world.currentSettlement.wz + 35,
      );
      const dest =
        nearby.find((s) => s.id !== this.world.currentSettlement.id) ?? this.world.currentSettlement;
      startWildernessAmbush(this.world, dest, [], { openField: true, lethality: 'lethal' });
    } else if (autoEcumenicalCity && initialPhase === 'playing') {
      const nearby = getSettlementsInBounds(
        this.world.worldSeed,
        this.world.currentSettlement.wx - 35,
        this.world.currentSettlement.wx + 35,
        this.world.currentSettlement.wz - 35,
        this.world.currentSettlement.wz + 35,
      );
      const dest =
        nearby.find((s) => s.id !== this.world.currentSettlement.id) ?? this.world.currentSettlement;
      enterEcumenicalTempleCity(this.world, dest, []);
    } else if (forceShowAnimal && initialPhase === 'playing') {
      const sp = this.world.town.playerSpawn;
      const demoCat: TownAnimal = {
        id: 'demo-rare-cat',
        species: 'cat',
        name: 'Bramble',
        coatLabel: 'Ginger Tabby',
        reaction: 'purrs against your greaves like a tiny forge bellows.',
        variant: 0,
        x: sp.x - 0.55,
        y: sp.y,
        z: sp.z - 2.6,
        vx: 0,
        vz: 0,
        facingYaw: 0,
        walkSpeed: 1.5,
        waypoints: [
          { x: sp.x - 0.55, z: sp.z - 2.6 },
          { x: sp.x + 1.4, z: sp.z - 4.4 },
          { x: sp.x - 1.2, z: sp.z - 5.2 },
        ],
        waypointIdx: 1,
        waitTimer: 2.2,
        animPhase: 0,
        petted: false,
      };
      this.world.town.animals = [demoCat, ...this.world.town.animals.slice(0, 1)];
      this.world.nearbyAnimalId = demoCat.id;
    }
    const autoSkyParam =
      typeof window !== 'undefined'
        ? (new URLSearchParams(window.location.search).get('sky') as SkyboxTheme | null)
        : null;
    if (autoSkyParam && autoSkyParam in SKYBOX_ATMOSPHERE) {
      this.world.currentSettlement.skyboxTheme = autoSkyParam;
      this.world.town.settlement.skyboxTheme = autoSkyParam;
    }
    const autoTempleGod =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('temple')
        : null;
    if (autoTempleGod && initialPhase === 'playing') {
      const templeBld =
        this.world.town.buildings.find((b) => b.kind === 'temple') ??
        this.world.town.buildings.find((b) => b.shopKind !== null);
      if (templeBld) {
        templeBld.kind = 'temple';
        templeBld.shopKind = 'temple';
        if (autoTempleGod !== '1' && autoTempleGod !== 'true') {
          templeBld.templeGodId = autoTempleGod as ActiveGodId;
        } else if (!templeBld.templeGodId) {
          templeBld.templeGodId = 'vehumet';
        }
        enterTavern(this.world, templeBld.id, { bypassCurfew: true });
      }
    } else if (!autoOpenFieldAmbush && !autoEcumenicalCity && autoEnterCastle && initialPhase === 'playing') {
      const castleBld = this.world.town.buildings.find((b) => b.kind === 'castle');
      if (castleBld) {
        enterTavern(this.world, castleBld.id, { bypassCurfew: true });
      }
    } else if (!autoOpenFieldAmbush && !autoEcumenicalCity && autoEnterShop && initialPhase === 'playing') {
      const requested = typeof autoEnterShop === 'string' ? autoEnterShop.toLowerCase() : '';
      const shopBld =
        (requested
          ? this.world.town.buildings.find(
              (b) =>
                b.magicSpecialty?.toLowerCase() === requested ||
                b.shopKind?.toLowerCase() === requested,
            )
          : undefined) ??
        (requested === 'cryomancy'
          ? this.world.town.buildings.find((b) => b.shopKind === 'arcane')
          : undefined) ??
        this.world.town.buildings.find((b) => b.shopKind === 'armoury') ??
        this.world.town.buildings.find((b) => b.shopKind && b.shopKind !== 'tavern');
      if (shopBld) {
        enterTavern(this.world, shopBld.id, { bypassCurfew: true });
      }
    } else if (!autoOpenFieldAmbush && !autoEcumenicalCity && autoEnterTavern && initialPhase === 'playing') {
      enterTavern(this.world);
    } else if (
      !autoOpenFieldAmbush &&
      !autoEcumenicalCity &&
      (autoEnterDungeon || preferredBiome) &&
      initialPhase === 'playing'
    ) {
      const questNpc = this.world.town.npcs.find((n) => n.quest !== null && !n.quest.isNonCombat);
      if (questNpc) {
        const q = acceptNpcQuest(this.world, questNpc.id, []);
        if (q) {
          q.targetDungeonSkybox = preferredSky ?? 'bloodCloudHorizon';
          q.targetDungeonBiome =
            preferredBiome ??
            (q.targetDungeonSkybox === 'meatVeinedCumulus' || q.targetDungeonSkybox === 'bleedingSkyWound'
              ? 'meat'
              : q.targetDungeonSkybox === 'bleedingCoronaEclipse'
                ? 'red_night'
                : 'castle');
          enterQuestDungeon(this.world, q.id, [], 1, {
            forceAnomaly,
            forceCult,
            forceDragon,
            forceHydra,
          });
          if (previewWeaponId && ITEMS[previewWeaponId]?.category === 'weapon') {
            if (!this.world.player.inventory.some((slot) => slot.itemId === previewWeaponId)) {
              this.world.player.inventory.push({ itemId: previewWeaponId, quantity: 1 });
            }
            equipItem(this.world, previewWeaponId);
          }
          if (previewShieldId && ITEMS[previewShieldId]?.armourSlot === 'shield') {
            if (!this.world.player.inventory.some((slot) => slot.itemId === previewShieldId)) {
              this.world.player.inventory.push({ itemId: previewShieldId, quantity: 1 });
            }
            equipItem(this.world, previewShieldId);
          }
          if (forceDragon || forceHydra) {
            const targetBoss = this.world.enemies.find((e) =>
              forceDragon
                ? e.archetype === 'cinderDragon' || e.archetype === 'frostWyrm'
                : e.archetype === 'mireHydra' || e.archetype === 'abyssalHydra',
            );
            if (targetBoss) {
              const px = targetBoss.x;
              const pz = targetBoss.z + 6.4;
              this.world.player.x = px;
              this.world.player.z = pz;
              this.world.player.y = sampleFloorHeight(this.world.dungeon, px, pz);
              this.world.player.yaw = 0;
              this.world.player.pitch = forceDragon ? 0.14 : 0.06;
              targetBoss.aiState = 'patrol';
            }
          } else if (teleportToBazaar && this.world.dungeon.bazaarVault) {
            const bv = this.world.dungeon.bazaarVault;
            bv.discovered = true;
            this.world.player.x = bv.x;
            this.world.player.z = bv.z + 2.4;
            this.world.player.y = sampleFloorHeight(
              this.world.dungeon,
              this.world.player.x,
              this.world.player.z,
            );
            this.world.player.yaw = 0;
            this.world.nearbyBazaarVault = true;
          } else if (teleportToCult && this.world.dungeon.cultSanctum) {
            const cs = this.world.dungeon.cultSanctum;
            cs.discovered = true;
            this.world.player.x = cs.x;
            this.world.player.z = cs.z + 3.6;
            this.world.player.y = sampleFloorHeight(
              this.world.dungeon,
              this.world.player.x,
              this.world.player.z,
            );
            this.world.player.yaw = 0;
            this.world.nearbyCultSanctum = true;
          }
        }
      }
    }

    // 1. Renderer setup (dark rough mood + software-WebGL guard)
    this.renderer = new THREE.WebGLRenderer({
      antialias: !this.isSoftwareGl,
      powerPreference: 'high-performance',
    });
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.setPixelRatio(
      this.isSoftwareGl ? 0.75 : Math.min(window.devicePixelRatio, 2),
    );
    this.renderer.shadowMap.enabled = false;
    this.renderer.domElement.style.width = '100%';
    this.renderer.domElement.style.height = '100%';
    this.renderer.domElement.style.display = 'block';
    this.container.appendChild(this.renderer.domElement);

    // 2. Scene & Camera (Classic PSX style: NO exponential distance fog graying out distant geometry!)
    this.currentFogColor.setHex(BIOME_FOG_COLORS[this.world.currentBiome]);
    this.currentAuraColor.setHex(BIOME_AURA_COLORS[this.world.currentBiome]);
    this.scene = new THREE.Scene();
    this.scene.background = this.currentFogColor.clone();
    this.scene.fog = null;

    const rect = this.container.getBoundingClientRect();
    const initW = Math.max(1, rect.width || window.innerWidth);
    const initH = Math.max(1, rect.height || window.innerHeight);
    this.camera = new THREE.PerspectiveCamera(74, initW / initH, 0.1, 220);
    this.fp3d = new FirstPerson3DRig(initW / initH);
    this.renderer.setSize(initW, initH, false);

    // PS2-era hazy ethereal mist & area-tint post-processing composer (no bloom)
    if (!this.isSoftwareGl) {
      try {
        const composer = new EffectComposer(this.renderer);
        composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
        composer.setSize(initW, initH);
        composer.addPass(new RenderPass(this.scene, this.camera));

        const hazePass = new ShaderPass(PS2_NIGHTMARE_HAZE_SHADER);
        composer.addPass(hazePass);

        this.composer = composer;
        this.hazePass = hazePass;
      } catch {
        this.composer = null;
        this.hazePass = null;
      }
    }

    // Old-school matte dungeon/town lighting: NO specular IBL environment map
    this.scene.environment = null;

    // 3. Rough Multi-Biome Textures, Sky Clouds, Town NPCs & Avant-Garde DCSS Sprites
    const maxAniso = Math.min(8, this.renderer.capabilities.getMaxAnisotropy());
    this.textures = createRoomTextures(maxAniso);
    this.enemyAtlases = createEnemyAtlases();
    this.flameTextures = createTorchFlameTextures();
    this.projectileTextures = createProjectileTextures();
    this.lootTextures = createLootTextures();
    this.downstairsTextures = createDownstairsTextures();
    this.npcTextures = createNpcTextures();
    this.femaleNpcTextures = createFemaleNpcTextures();
    this.courtTextures = createCourtNpcTextures();
    this.citizenTextures = createCitizenTextures();
    this.animalTextures = createTownAnimalTextures();
    this.questBadgeTextures = createQuestBadgeTextures();
    this.questRelicTexture = createQuestRelicTexture();

    // 4. Multi-Theme Panoramic Sky Dome (true daytime vs paired night skybox switching)
    const initialSkyTheme =
      this.world.locationMode === 'town'
        ? isNightHour(this.world.worldHour)
          ? getPairedNightSkybox(this.world.town.settlement.skyboxTheme)
          : this.world.town.settlement.skyboxTheme
        : this.world.dungeon.skyboxTheme;
    const skyGeo = new THREE.SphereGeometry(155, 48, 28);
    const skyMat = new THREE.MeshBasicMaterial({
      map: this.textures.skyboxes[initialSkyTheme],
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    });
    this.skyDome = new THREE.Mesh(skyGeo, skyMat);
    this.skyDome.renderOrder = -10;
    this.scene.add(this.skyDome);

    // 5. Lighting, Pooled Dynamic Dungeon Lights & Rolling Ethereal Mist
    this.buildLighting();
    this.buildRollingMist();
    this.scene.add(this.entityGroup);

    // 6. Build Initial Procedural 3D Town or Quest Dungeon Geometry + Entities + Blasted Lake Title Scene
    this.titleLake = buildTitleBlastedLake(this.textures, this.isSoftwareGl);
    this.scene.add(this.titleLake.group);
    this.rebuildLocationScene();
    this.applyTitleLakeVisibility();

    // 7. Zero-GC Pooled Particle Ring Buffer
    const pGeo = new THREE.BoxGeometry(0.105, 0.105, 0.105);
    const pMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
    this.particleMesh = new THREE.InstancedMesh(pGeo, pMat, PARTICLE_POOL_SIZE);
    this.particleMesh.frustumCulled = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -20,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        life: 0,
        maxLife: 1,
        scale: 0,
        color: new THREE.Color(0xd2e0f5),
      });
      _dummy.position.set(0, -20, 0);
      _dummy.scale.setScalar(0.0001);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, this.particles[i].color);
    }
    this.particleMesh.instanceMatrix.needsUpdate = true;
    if (this.particleMesh.instanceColor) {
      this.particleMesh.instanceColor.needsUpdate = true;
    }
    this.scene.add(this.particleMesh);

    if (!this.isSoftwareGl) {
      this.renderer.compile(this.scene, this.camera);
    }

    // 8. Listeners & ResizeObserver
    this.bindEvents();
    this.resizeObserver = new ResizeObserver(() => this.handleResize());
    this.resizeObserver.observe(this.container);

    document.body.dataset.state = this.phase;
    this.syncEntities(0);
    this.updateCameraForCurrentPhase(0);
    this.emitHudSnapshot();

    this.lastFrameTime = performance.now();
    this.scheduleNextFrame();
  }

  private buildLighting(): void {
    // Classic PSX lighting setup: strong even ambient + soft hemisphere + clean directional key (zero dark point-light falloff)
    this.ambientLight = new THREE.AmbientLight(0xf6f8fc, 0.95);
    this.scene.add(this.ambientLight);

    this.hemiLight = new THREE.HemisphereLight(0xf4f7ff, 0xa0aab8, 0.55);
    this.scene.add(this.hemiLight);

    this.keyLight = new THREE.DirectionalLight(0xfff6e8, 0.52);
    this.keyLight.position.set(14, 26, 16);
    this.scene.add(this.keyLight);

    // Pooled dynamic point lights illuminating the floor beneath the 4 nearest dungeon pickups
    this.dynamicLights = [];
    for (let i = 0; i < 4; i++) {
      const pl = new THREE.PointLight(0xcce8ff, 0, 6.8, 1.7);
      pl.visible = false;
      this.scene.add(pl);
      this.dynamicLights.push(pl);
    }
  }

  private buildRollingMist(): void {
    // Sweeping high-altitude ethereal haze-veil bands drifting continuously around the horizon
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d')!;
    ctx.clearRect(0, 0, 256, 64);
    for (let i = 0; i < 22; i++) {
      const x = ((i * 53) % 256);
      const y = 12 + ((i * 19) % 40);
      const len = 46 + ((i * 29) % 80);
      const g = ctx.createLinearGradient(x, y, x + len, y);
      g.addColorStop(0, 'rgba(255,255,255,0)');
      g.addColorStop(0.45, 'rgba(255,255,255,0.42)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.fillRect(x, y - 3, len, 6 + (i % 5));
      if (x + len > 256) {
        const gWrap = ctx.createLinearGradient(x - 256, y, x - 256 + len, y);
        gWrap.addColorStop(0, 'rgba(255,255,255,0)');
        gWrap.addColorStop(0.45, 'rgba(255,255,255,0.42)');
        gWrap.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = gWrap;
        ctx.fillRect(x - 256, y - 3, len, 6 + (i % 5));
      }
    }
    // Vertical soft feather mask so top and bottom edges dissolve invisibly
    const mask = ctx.createLinearGradient(0, 0, 0, 64);
    mask.addColorStop(0, 'rgba(0,0,0,0)');
    mask.addColorStop(0.28, 'rgba(0,0,0,1)');
    mask.addColorStop(0.72, 'rgba(0,0,0,1)');
    mask.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.globalCompositeOperation = 'destination-in';
    ctx.fillStyle = mask;
    ctx.fillRect(0, 0, 256, 64);

    const tex = new THREE.CanvasTexture(canvas);
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    tex.repeat.set(3, 1);
    tex.needsUpdate = true;
    this.hazeBandTexture = tex;

    const specs = [
      { radius: 118, height: 40, baseY: 16, opacity: 0.24, speed: 0.045, additive: true },
      { radius: 82, height: 28, baseY: 8, opacity: 0.19, speed: -0.034, additive: true },
      { radius: 44, height: 14, baseY: 2.2, opacity: 0.19, speed: 0.026, additive: false },
      { radius: 22, height: 8.5, baseY: -0.6, opacity: 0.15, speed: -0.020, additive: false },
    ];
    for (const sp of specs) {
      const geo = new THREE.CylinderGeometry(sp.radius, sp.radius * 1.06, sp.height, 36, 1, true);
      const mat = new THREE.MeshBasicMaterial({
        map: tex,
        color: 0xd8e0de,
        transparent: true,
        opacity: sp.opacity,
        side: THREE.BackSide,
        fog: !sp.additive,
        depthWrite: false,
        blending: sp.additive ? THREE.AdditiveBlending : THREE.NormalBlending,
      });
      const mesh = new THREE.Mesh(geo, mat);
      mesh.renderOrder = sp.additive ? -6 : 4;
      this.scene.add(mesh);
      this.mistPlanes.push({
        mesh,
        baseOpacity: sp.opacity,
        offsetX: 0,
        offsetZ: 0,
        baseY: sp.baseY,
        speed: sp.speed,
      });
    }
  }

  private attachEnemyRig(enemy: EnemyState): void {
    const targetH = Math.min(3.45, Math.max(1.15, enemy.height * 0.88));
    const rig = buildPsxMonsterRig(enemy.archetype, targetH);
    rig.group.position.set(enemy.x, enemy.y, enemy.z);
    rig.group.rotation.y = enemy.facingYaw;

    const baseEmissiveHex =
      enemy.archetype === 'voidSovereign'
        ? 0x3a0f4d
        : enemy.isPursuer
          ? 0x451218
          : enemy.isAnomalyGiant
            ? 0x1f4b5e
            : enemy.isGiga
              ? 0x3a070d
              : enemy.isElite
                ? 0x2c1b06
                : 0x000000;
    const baseEmissiveIntensity = baseEmissiveHex !== 0 ? 0.45 : 0;
    if (baseEmissiveIntensity > 0) {
      rig.setEmissiveBoost(baseEmissiveHex, baseEmissiveIntensity);
    }
    this.entityGroup.add(rig.group);

    const shadowRad = Math.max(0.55, enemy.radius * 1.45);
    const shadowGeo = new THREE.CircleGeometry(shadowRad, 16);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: enemy.isGiga || enemy.isAnomalyGiant ? 0.85 : enemy.isFlying ? 0.48 : 0.65,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.set(enemy.x, enemy.y + 0.02, enemy.z);
    this.entityGroup.add(shadow);

    const ringIn = Math.max(0.65, enemy.radius * 1.32);
    const ringOut = Math.max(0.85, enemy.radius * 1.62);
    const ringGeo = new THREE.RingGeometry(ringIn, ringOut, 22);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: enemy.isAnomalyGiant ? 0x7ae8ff : enemy.isGiga ? 0xff2840 : 0xd13848,
      transparent: true,
      opacity: enemy.isGiga || enemy.isAnomalyGiant ? 0.68 : 0,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(enemy.x, enemy.y + 0.03, enemy.z);
    this.entityGroup.add(ring);

    this.enemyRigs.push({
      enemyId: enemy.id,
      rig,
      shadow,
      ring,
      ringMat,
      baseEmissiveHex,
      baseEmissiveIntensity,
    });
  }

  private attachLootRig(loot: SimWorld['loots'][number]): void {
    const model = buildPsxLoot3DModel(loot.itemId);
    model.group.position.set(loot.x, loot.y, loot.z);
    this.entityGroup.add(model.group);

    const ringGeo = new THREE.RingGeometry(0.26, 0.52, 18);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: model.accentHex,
      transparent: true,
      opacity: 0.68,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(loot.x, loot.y + 0.04, loot.z);
    this.entityGroup.add(ring);

    this.lootRigs.push({
      lootId: loot.id,
      model,
      ring,
      ringMat,
      baseY: loot.y,
    });
  }

  private attachNpcRig(npc: SimWorld['town']['npcs'][number]): void {
    const preset = resolveTownNpcPreset(npc.role, npc.gender);
    const rig = buildPsxHumanoidRig(preset);
    rig.group.position.set(npc.x, npc.y, npc.z);
    rig.group.rotation.y = npc.facingYaw;
    this.entityGroup.add(rig.group);

    const shadowGeo = new THREE.CircleGeometry(0.75, 16);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.54,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.set(npc.x, npc.y + 0.02, npc.z);
    this.entityGroup.add(shadow);

    const ringGeo = new THREE.RingGeometry(0.76, 0.96, 20);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xffd166,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.set(npc.x, npc.y + 0.03, npc.z);
    this.entityGroup.add(ring);

    const badge = buildPsxQuestBadge3D();
    badge.group.position.set(npc.x, npc.y + 2.52, npc.z);
    this.entityGroup.add(badge.group);

    this.npcRigs.push({
      npcId: npc.id,
      rig,
      shadow,
      badge,
      ring,
      ringMat,
      baseY: npc.y,
      defaultYaw: npc.facingYaw,
    });
  }

  private attachCitizenRig(citizen: SimWorld['town']['citizens'][number]): void {
    const isChild = Boolean(citizen.isChild);
    const preset = resolveCitizenPreset(citizen.variant, isChild);
    const rig = buildPsxHumanoidRig(preset);
    rig.group.position.set(citizen.x, citizen.y, citizen.z);
    const initYaw = citizen.facingYaw ?? 0;
    rig.group.rotation.y = initYaw;
    this.entityGroup.add(rig.group);

    const shadowGeo = new THREE.CircleGeometry(isChild ? 0.42 : 0.62, 12);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.44,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.set(citizen.x, citizen.y + 0.02, citizen.z);
    this.entityGroup.add(shadow);

    this.citizenRigs.push({
      citizenId: citizen.id,
      rig,
      shadow,
      baseY: citizen.y,
      currentYaw: initYaw,
    });
  }

  private attachAnimalRig(animal: TownAnimal): void {
    const preset = resolveAnimalPreset(animal.species, animal.variant);
    const rig = buildPsxAnimalRig(preset);
    rig.group.position.set(animal.x, animal.y, animal.z);
    rig.group.rotation.y = animal.facingYaw;
    this.entityGroup.add(rig.group);

    const shadowGeo = new THREE.CircleGeometry(animal.species === 'cat' ? 0.34 : 0.46, 12);
    shadowGeo.rotateX(-Math.PI / 2);
    const shadowMat = new THREE.MeshBasicMaterial({
      map: this.textures.contactShadow,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    const shadow = new THREE.Mesh(shadowGeo, shadowMat);
    shadow.position.set(animal.x, animal.y + 0.02, animal.z);
    this.entityGroup.add(shadow);

    this.animalRigs.push({
      animalId: animal.id,
      rig,
      shadow,
      baseY: animal.y,
      currentYaw: animal.facingYaw,
    });
  }

  private clearEntityGroup(): void {
    for (const rig of this.enemyRigs) {
      rig.rig.dispose();
      rig.ringMat.dispose();
      rig.shadow.geometry.dispose();
      (rig.shadow.material as THREE.Material).dispose();
      rig.ring.geometry.dispose();
    }
    this.enemyRigs = [];

    for (const lRig of this.lootRigs) {
      lRig.model.dispose();
      lRig.ring.geometry.dispose();
      lRig.ringMat.dispose();
    }
    this.lootRigs = [];

    for (const nRig of this.npcRigs) {
      nRig.rig.dispose();
      (nRig.shadow.material as THREE.Material).dispose();
      nRig.shadow.geometry.dispose();
      nRig.badge.dispose();
      nRig.ringMat.dispose();
      nRig.ring.geometry.dispose();
    }
    this.npcRigs = [];

    for (const cRig of this.citizenRigs) {
      cRig.rig.dispose();
      (cRig.shadow.material as THREE.Material).dispose();
      cRig.shadow.geometry.dispose();
    }
    this.citizenRigs = [];

    for (const aRig of this.animalRigs) {
      aRig.rig.dispose();
      (aRig.shadow.material as THREE.Material).dispose();
      aRig.shadow.geometry.dispose();
    }
    this.animalRigs = [];

    for (const pRig of this.projectileRigs.values()) {
      pRig.model.dispose();
    }
    this.projectileRigs.clear();

    for (const allyRig of this.allyRigs.values()) {
      allyRig.rig.dispose();
      allyRig.shadow.geometry.dispose();
      (allyRig.shadow.material as THREE.Material).dispose();
      allyRig.ring.geometry.dispose();
      allyRig.ringMat.dispose();
    }
    this.allyRigs.clear();

    if (this.downstairsRig) {
      this.downstairsRig.stairs.dispose();
      this.downstairsRig.ringMat.dispose();
      this.downstairsRig.ring.geometry.dispose();
      this.downstairsRig.haloMat?.dispose();
      this.downstairsRig = null;
    }

    if (this.questRelicRig) {
      this.questRelicRig.model.dispose();
      this.questRelicRig.ringMat.dispose();
      this.questRelicRig.ring.geometry.dispose();
      this.questRelicRig = null;
    }

    while (this.entityGroup.children.length > 0) {
      this.entityGroup.remove(this.entityGroup.children[0]);
    }
  }

  private snapAtmosphereToBiome(biome: DungeonBiome): void {
    this.scene.fog = null;

    if (this.world.locationMode === 'tavern') {
      const tav = this.world.tavern;
      if (tav?.interiorKind === 'temple' && tav.templeGodId) {
        const pal = getTempleWorldPalette(tav.templeGodId as ActiveGodId);
        this.currentFogColor.setHex(pal.bgHex);
        if (this.scene.background instanceof THREE.Color) {
          this.scene.background.setHex(pal.bgHex);
        }
        this.ambientLight.color.setHex(pal.hemiSkyHex).lerp(_daySkyTint, 0.45);
        this.ambientLight.intensity = 0.96;
        this.hemiLight.color.setHex(pal.hemiSkyHex);
        this.hemiLight.groundColor.setHex(pal.hemiGroundHex).lerp(_daySkyTint, 0.35);
        this.hemiLight.intensity = 0.58;
        this.keyLight.color.setHex(pal.keyLightHex);
        this.keyLight.intensity = 0.5;
      } else {
        this.currentFogColor.setHex(0x281c14);
        if (this.scene.background instanceof THREE.Color) {
          this.scene.background.setHex(0x281c14);
        }
        this.ambientLight.color.setHex(0xfff1dc);
        this.ambientLight.intensity = 0.96;
        this.hemiLight.color.setHex(0xffe8c4);
        this.hemiLight.groundColor.setHex(0x9e846c);
        this.hemiLight.intensity = 0.56;
        this.keyLight.color.setHex(0xffd6a0);
        this.keyLight.intensity = 0.48;
      }
      return;
    }

    const isTown = this.world.locationMode === 'town';
    const isOutdoor = isTown ? true : this.world.dungeon.outdoorSky;
    const skyTheme = isTown
      ? this.world.town.settlement.skyboxTheme
      : this.world.dungeon.skyboxTheme;
    const skyAtmo = SKYBOX_ATMOSPHERE[skyTheme] ?? SKYBOX_ATMOSPHERE.bloodCloudHorizon;
    const tod = isTown
      ? computeTownDaylightFactors(this.world.worldHour)
      : { daylight: 1, duskWarmth: 0, nightFactor: 0 };

    this.currentFogColor.setHex(BIOME_FOG_COLORS[biome]);
    if (isOutdoor) {
      _skyFogScratch.setHex(skyAtmo.fog);
      this.currentFogColor.lerp(_skyFogScratch, isTown ? 0.85 : 0.78);
    }
    if (this.scene.background instanceof THREE.Color) {
      this.scene.background.copy(this.currentFogColor);
    }
    // Authentic PS1 rendering: no gray distance fog or floating mist cylinders washing out distant geometry
    this.scene.fog = null;
    for (let i = 0; i < this.mistPlanes.length; i++) {
      this.mistPlanes[i].mesh.visible = false;
    }

    // Crisp PSX even lighting: bright & readable in every dungeon corner and town street
    _hemiSkyScratch.setHex(isTown ? 0xf4f7ff : 0xf8fbff);
    _hemiGroundScratch.setHex(isTown ? 0xa8b2c0 : 0xc6d0de);
    _keyColorScratch.setHex(0xfff6ea);
    if (isTown && tod.nightFactor > 0.01) {
      _hemiSkyScratch.lerp(new THREE.Color(0xc2d4f4), tod.nightFactor * 0.45);
      _hemiGroundScratch.lerp(new THREE.Color(0x7c8ca8), tod.nightFactor * 0.45);
      _keyColorScratch.lerp(new THREE.Color(0xc8dcff), tod.nightFactor * 0.45);
    } else if (isTown && tod.duskWarmth > 0.01) {
      _keyColorScratch.lerp(_duskKeyColor, tod.duskWarmth * 0.3);
    }
    this.ambientLight.color.copy(_hemiSkyScratch);
    this.ambientLight.intensity = isTown ? 1.04 - tod.nightFactor * 0.14 : 1.48;
    this.hemiLight.color.copy(_hemiSkyScratch);
    this.hemiLight.groundColor.copy(_hemiGroundScratch);
    this.hemiLight.intensity = isTown ? 0.62 - tod.nightFactor * 0.08 : 0.88;
    this.keyLight.color.copy(_keyColorScratch);
    this.keyLight.intensity = isTown ? 0.58 - tod.nightFactor * 0.1 : 0.76;

    const skyMat = this.skyDome.material as THREE.MeshBasicMaterial;
    if (isTown) {
      const effectiveSkyTheme =
        tod.nightFactor >= 0.45
          ? getPairedNightSkybox(this.world.town.settlement.skyboxTheme)
          : this.world.town.settlement.skyboxTheme;
      const desiredTex = this.textures.skyboxes[effectiveSkyTheme];
      if (skyMat.map !== desiredTex) {
        skyMat.map = desiredTex;
        skyMat.needsUpdate = true;
      }
    }
    _skyTintScratch.copy(_daySkyTint);
    if (isTown) {
      if (tod.nightFactor >= 0.45) {
        _skyTintScratch.copy(_nightSkyTint);
      } else {
        if (tod.duskWarmth > 0.01) {
          _skyTintScratch.lerp(_duskSkyTint, tod.duskWarmth * 0.48);
        }
        if (tod.nightFactor > 0.01) {
          _skyTintScratch.lerp(_nightSkyTint, tod.nightFactor * 0.55);
        }
      }
    }
    skyMat.color.copy(_skyTintScratch);
  }

  private rebuildLocationScene(): void {
    if (this.dungeonGroup) {
      this.scene.remove(this.dungeonGroup.group);
      this.dungeonGroup.dispose();
      this.dungeonGroup = null;
    }
    if (this.townGroup) {
      this.scene.remove(this.townGroup.group);
      this.townGroup.dispose();
      this.townGroup = null;
    }
    if (this.tavernGroup) {
      this.scene.remove(this.tavernGroup.group);
      this.tavernGroup.dispose();
      this.tavernGroup = null;
    }
    this.clearEntityGroup();
    this.lastRenderedLocationMode = this.world.locationMode;

    const skyMat = this.skyDome.material as THREE.MeshBasicMaterial;

    if (this.world.locationMode === 'tavern' && this.world.tavern) {
      this.hasAnyOpenSky = false;
      this.skyDome.visible = false;
      if (this.phase !== 'title') {
        this.audio.setMusicForLocation(
          'tavern',
          this.world.tavern.seed,
          this.world.currentSettlement.skyboxTheme,
          this.world.currentSettlement.biome,
          0,
        );
      }
      this.tavernGroup = buildTavernMesh(
        this.world.tavern,
        this.textures,
        this.flameTextures[0],
        this.npcTextures,
        this.femaleNpcTextures,
        this.citizenTextures,
        this.isSoftwareGl,
        this.courtTextures,
      );
      this.scene.add(this.tavernGroup.group);
      this.snapAtmosphereToBiome(this.world.currentSettlement.biome);
      this.applyTitleLakeVisibility();
      return;
    }

    if (this.world.locationMode === 'town') {
      const settlement = this.world.town.settlement;
      const effectiveTownSky = isNightHour(this.world.worldHour)
        ? getPairedNightSkybox(settlement.skyboxTheme)
        : settlement.skyboxTheme;
      const desiredSkyTex = this.textures.skyboxes[effectiveTownSky];
      if (skyMat.map !== desiredSkyTex) {
        skyMat.map = desiredSkyTex;
        skyMat.needsUpdate = true;
      }
      this.hasAnyOpenSky = true;
      this.skyDome.visible = true;

      if (this.phase !== 'title') {
        this.audio.setMusicForLocation(
          'town',
          settlement.seed,
          settlement.skyboxTheme,
          settlement.biome,
          0,
        );
      }

      this.townGroup = buildTownMesh(this.world.town, this.textures);
      this.scene.add(this.townGroup.group);

      for (const npc of this.world.town.npcs) {
        this.attachNpcRig(npc);
      }
      for (const citizen of this.world.town.citizens) {
        this.attachCitizenRig(citizen);
      }
      for (const animal of this.world.town.animals) {
        this.attachAnimalRig(animal);
      }

      this.snapAtmosphereToBiome(settlement.biome);
      this.applyTitleLakeVisibility();
      return;
    }

    // Quest Dungeon Scene
    const desiredSkyTex = this.textures.skyboxes[this.world.dungeon.skyboxTheme];
    if (skyMat.map !== desiredSkyTex) {
      skyMat.map = desiredSkyTex;
      skyMat.needsUpdate = true;
    }

    this.hasAnyOpenSky =
      this.world.dungeon.outdoorSky || this.world.dungeon.tiles.some((t) => !t.solid && t.openSky);
    this.skyDome.visible = this.hasAnyOpenSky;

    if (this.phase !== 'title') {
      this.audio.setMusicForLocation(
        'dungeon',
        this.world.dungeon.seed,
        this.world.dungeon.skyboxTheme,
        this.world.dungeon.primaryBiome,
        this.world.dungeon.depth,
      );
    }

    this.dungeonGroup = buildMergedDungeonGroup(
      this.world.dungeon,
      this.textures,
      this.flameTextures[0],
      this.isSoftwareGl,
    );
    this.scene.add(this.dungeonGroup.group);
    this.applyTitleLakeVisibility();

    for (const enemy of this.world.enemies) {
      this.attachEnemyRig(enemy);
    }

    for (const loot of this.world.loots) {
      this.attachLootRig(loot);
    }

    // Downstairs 3D Carved Stone Stairwell ('>') — replaces legacy 2D stair sprite!
    const ds = this.world.dungeon.downstairs;
    const dsStairs = buildDungeonStairs3D('down');
    dsStairs.group.position.set(ds.x, ds.y, ds.z);
    // Orient stairs cleanly so the open approach (+Z) faces the nearest walkable corridor/room interior
    const dsGridN = this.world.dungeon.gridSize;
    const dsTs = this.world.dungeon.tileSize;
    const dsGx = Math.floor(ds.x / dsTs + dsGridN * 0.5);
    const dsGz = Math.floor(ds.z / dsTs + dsGridN * 0.5);
    const checkOpen = (gx: number, gz: number) =>
      gx >= 0 &&
      gz >= 0 &&
      gx < dsGridN &&
      gz < dsGridN &&
      !this.world.dungeon.tiles[gz * dsGridN + gx].solid;
    let stairYaw = 0;
    if (checkOpen(dsGx, dsGz + 1) && !checkOpen(dsGx, dsGz - 1)) stairYaw = 0;
    else if (checkOpen(dsGx, dsGz - 1) && !checkOpen(dsGx, dsGz + 1)) stairYaw = Math.PI;
    else if (checkOpen(dsGx + 1, dsGz) && !checkOpen(dsGx - 1, dsGz)) stairYaw = Math.PI * 0.5;
    else if (checkOpen(dsGx - 1, dsGz) && !checkOpen(dsGx + 1, dsGz)) stairYaw = -Math.PI * 0.5;
    else {
      // Open room interior: face toward the player's entry direction
      stairYaw = Math.atan2(this.world.player.x - ds.x, this.world.player.z - ds.z);
      // Snap cleanly to nearest 90° cardinal alignment so the masonry aligns with dungeon grid walls
      stairYaw = Math.round(stairYaw / (Math.PI * 0.5)) * (Math.PI * 0.5);
    }
    dsStairs.group.rotation.y = stairYaw;
    this.entityGroup.add(dsStairs.group);

    const dsRingGeo = new THREE.RingGeometry(1.42, 1.78, 28);
    dsRingGeo.rotateX(-Math.PI / 2);
    const dsRingMat = new THREE.MeshBasicMaterial({
      color: 0x8be0ff,
      transparent: true,
      opacity: 0.78,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    const dsRing = new THREE.Mesh(dsRingGeo, dsRingMat);
    dsRing.position.set(ds.x, ds.y + 0.05, ds.z);
    this.entityGroup.add(dsRing);

    const dsGlowTex = getLootGlowSpriteTexture();
    let dsHaloSprite: THREE.Sprite | undefined;
    let dsHaloMat: THREE.SpriteMaterial | undefined;
    if (dsGlowTex) {
      dsHaloMat = new THREE.SpriteMaterial({
        map: dsGlowTex,
        color: 0x8be0ff,
        transparent: true,
        opacity: 0.74,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      });
      dsHaloSprite = new THREE.Sprite(dsHaloMat);
      dsHaloSprite.position.set(ds.x, ds.y + 1.4, ds.z);
      dsHaloSprite.scale.setScalar(2.9);
      dsHaloSprite.frustumCulled = false;
      this.entityGroup.add(dsHaloSprite);
    }
    const dsGlowLight = new THREE.PointLight(0x8be0ff, 2.3, 10.5, 1.55);
    dsGlowLight.position.set(ds.x, ds.y + 1.85, ds.z);
    this.entityGroup.add(dsGlowLight);

    this.downstairsRig = {
      stairs: dsStairs,
      ring: dsRing,
      ringMat: dsRingMat,
      haloSprite: dsHaloSprite,
      haloMat: dsHaloMat,
      glowLight: dsGlowLight,
      baseY: ds.y,
    };

    // Radiant 3D Quest Relic (glowing low-poly PS1 3D relic model on target depth)
    if (this.world.questRelic && !this.world.questRelic.collected) {
      const qr = this.world.questRelic;
      const qrModel = buildPsxLoot3DModel('sunlit_crown');
      qrModel.group.scale.setScalar(1.45);
      qrModel.group.position.set(qr.x, qr.y + 0.15, qr.z);
      this.entityGroup.add(qrModel.group);

      const qrRingGeo = new THREE.RingGeometry(0.85, 1.25, 20);
      qrRingGeo.rotateX(-Math.PI / 2);
      const qrRingMat = new THREE.MeshBasicMaterial({
        color: 0xffd166,
        transparent: true,
        opacity: 0.72,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const qrRing = new THREE.Mesh(qrRingGeo, qrRingMat);
      qrRing.position.set(qr.x, qr.y + 0.05, qr.z);
      this.entityGroup.add(qrRing);

      this.questRelicRig = {
        model: qrModel,
        ring: qrRing,
        ringMat: qrRingMat,
        baseY: qr.y + 0.15,
      };
    }

    this.snapAtmosphereToBiome(this.world.currentBiome);
  }

  private spawnParticles(
    count: number,
    x: number,
    y: number,
    z: number,
    colorHex: number,
    speed: number,
    scale: number,
  ): void {
    for (let i = 0; i < count; i++) {
      const slot = this.particles[this.particleCursor];
      this.particleCursor = (this.particleCursor + 1) % PARTICLE_POOL_SIZE;

      const theta = Math.random() * Math.PI * 2;
      const up = 0.25 + Math.random() * 0.9;
      const spd = speed * (0.45 + Math.random() * 0.75);

      slot.active = true;
      slot.x = x + (Math.random() - 0.5) * 0.3;
      slot.y = y + (Math.random() - 0.5) * 0.3;
      slot.z = z + (Math.random() - 0.5) * 0.3;
      slot.vx = Math.cos(theta) * spd;
      slot.vy = up * spd;
      slot.vz = Math.sin(theta) * spd;
      slot.life = 0;
      slot.maxLife = 0.28 + Math.random() * 0.34;
      slot.scale = scale * (0.65 + Math.random() * 0.65);
      slot.color.setHex(colorHex);
    }
  }

  private updateParticles(dt: number): void {
    let dirty = false;
    for (let i = 0; i < PARTICLE_POOL_SIZE; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        _dummy.position.set(0, -20, 0);
        _dummy.scale.setScalar(0.0001);
        _dummy.updateMatrix();
        this.particleMesh.setMatrixAt(i, _dummy.matrix);
        continue;
      }

      p.vy -= 13.5 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const t = 1 - p.life / p.maxLife;
      _dummy.position.set(p.x, p.y, p.z);
      _dummy.rotation.set(p.life * 8, p.life * 6, 0);
      _dummy.scale.setScalar(p.scale * t);
      _dummy.updateMatrix();
      this.particleMesh.setMatrixAt(i, _dummy.matrix);
      this.particleMesh.setColorAt(i, p.color);
    }

    if (dirty) {
      this.particleMesh.instanceMatrix.needsUpdate = true;
      if (this.particleMesh.instanceColor) {
        this.particleMesh.instanceColor.needsUpdate = true;
      }
    }
  }

  private handleSimEvents(events: SimEvent[]): void {
    let shouldDescend = false;
    let shouldRebuildOnly = false;
    for (const ev of events) {
      this.audio.handleEvent(ev);

      if (ev.type === 'enemySpawned' || ev.type === 'gigaSpawned') {
        this.attachEnemyRig(ev.enemy);
        if (ev.type === 'gigaSpawned') {
          this.spawnParticles(28, ev.enemy.x, ev.enemy.y + 2.2, ev.enemy.z, 0xff2840, 8.5, 1.8);
        }
      } else if (ev.type === 'enemyHit') {
        this.hitMarkerTimer = 0.22;
        const elemHex =
          ev.element === 'fire'
            ? 0xff7b36
            : ev.element === 'frost'
              ? 0x7fd8ff
              : ev.element === 'venom'
                ? 0x7ce65a
                : ev.element === 'shock'
                  ? 0xf7e46c
                  : ev.element === 'shadow'
                    ? 0xb97dff
                    : ev.aerialCrit
                      ? 0xd9e9ff
                      : 0xb33b4a;
        this.spawnParticles(
          ev.aerialCrit || ev.stunned ? 18 : 11,
          ev.x,
          ev.y,
          ev.z,
          elemHex,
          ev.aerialCrit ? 6.4 : 4.8,
          ev.aerialCrit || ev.stunned ? 1.35 : 1.0,
        );
      } else if (ev.type === 'shieldBlock') {
        this.shieldBlockFlashTimer = 0.28;
        this.hitMarkerTimer = 0.22;
        this.spawnParticles(18, ev.x, ev.y, ev.z, 0xd8ecff, 6.2, 1.2);
      } else if (ev.type === 'hexResisted') {
        this.spawnParticles(
          14,
          this.world.player.x,
          this.world.player.y + 1.1,
          this.world.player.z,
          0x9fd8ff,
          4.4,
          0.95,
        );
      } else if (ev.type === 'stairsUnlocked') {
        this.shieldBlockFlashTimer = 0.42;
        const ds = this.world.dungeon.downstairs;
        this.spawnParticles(32, ds.x, ds.y + 1.5, ds.z, 0x7ef3ff, 7.6, 1.55);
      } else if (ev.type === 'enemyChargeStart') {
        this.spawnParticles(14, ev.x, this.world.player.y + 0.55, ev.z, 0x99b3d6, 5.2, 1.25);
      } else if (ev.type === 'enemyKilled') {
        this.spawnParticles(26, ev.x, ev.y, ev.z, 0x97a4b8, 6.0, 1.45);
      } else if (ev.type === 'projectileImpact') {
        this.spawnParticles(
          ev.splash ? 24 : 10,
          ev.x,
          ev.y,
          ev.z,
          ev.color,
          ev.splash ? 7.2 : 4.6,
          ev.splash ? 1.55 : 0.95,
        );
      } else if (ev.type === 'spellCast') {
        const fwdX = -Math.sin(this.world.player.yaw);
        const fwdZ = -Math.cos(this.world.player.yaw);
        this.spawnParticles(
          10,
          ev.x + fwdX * 1.15,
          ev.y - 0.35,
          ev.z + fwdZ * 1.15,
          0x8cc8ff,
          3.4,
          0.55,
        );
      } else if (ev.type === 'lootPickedUp') {
        this.spawnParticles(
          10,
          this.world.player.x,
          this.world.player.y + 1.0,
          this.world.player.z,
          0xf2c977,
          3.8,
          0.9,
        );
      } else if (ev.type === 'lootDropped') {
        this.attachLootRig(ev.loot);
        this.spawnParticles(
          16,
          ev.loot.x,
          ev.loot.y + 0.65,
          ev.loot.z,
          0xffdf5c,
          5.0,
          1.1,
        );
      } else if (ev.type === 'levelUp') {
        this.shieldBlockFlashTimer = 0.38;
        this.spawnParticles(
          26,
          this.world.player.x,
          this.world.player.y + 1.2,
          this.world.player.z,
          0xffdf80,
          6.2,
          1.35,
        );
      } else if (ev.type === 'questRelicFound') {
        this.shieldBlockFlashTimer = 0.48;
        this.spawnParticles(
          36,
          this.world.player.x,
          this.world.player.y + 1.3,
          this.world.player.z,
          0xffd166,
          7.6,
          1.55,
        );
      } else if (ev.type === 'questCompleted') {
        this.shieldBlockFlashTimer = 0.44;
        this.spawnParticles(
          30,
          this.world.player.x,
          this.world.player.y + 1.4,
          this.world.player.z,
          0x4ade80,
          6.4,
          1.4,
        );
      } else if (ev.type === 'shopPurchase' || ev.type === 'shopSale') {
        this.spawnParticles(
          16,
          this.world.player.x,
          this.world.player.y + 1.15,
          this.world.player.z,
          ev.type === 'shopPurchase' ? 0xffe45e : 0x5cf2ff,
          4.4,
          1.0,
        );
      } else if (ev.type === 'tavernRest' || ev.type === 'templeBlessing' || ev.type === 'tavernFood') {
        this.shieldBlockFlashTimer = 0.34;
        this.spawnParticles(
          20,
          this.world.player.x,
          this.world.player.y + 1.25,
          this.world.player.z,
          ev.type === 'templeBlessing' ? 0x7ef3ff : 0xffb36b,
          4.8,
          1.15,
        );
      } else if (ev.type === 'vaultOpened') {
        this.shieldBlockFlashTimer = 0.52;
        this.spawnParticles(
          36,
          this.world.player.x,
          this.world.player.y + 1.2,
          this.world.player.z,
          0xffd166,
          7.2,
          1.5,
        );
      } else if (ev.type === 'abyssEntered') {
        this.world.cameraTrauma = Math.min(1, this.world.cameraTrauma + 0.65);
        this.spawnParticles(42, this.world.player.x, this.world.player.y + 1.2, this.world.player.z, 0xd946ef, 8.2, 1.8);
      } else if (ev.type === 'abyssCleared') {
        this.shieldBlockFlashTimer = 0.65;
        this.spawnParticles(52, this.world.player.x, this.world.player.y + 1.4, this.world.player.z, 0xfbbf24, 9.0, 2.0);
        if (document.pointerLockElement === this.renderer.domElement) {
          document.exitPointerLock?.();
        }
        this.triggerAutosave();
      } else if (ev.type === 'ascentStarted') {
        this.world.cameraTrauma = Math.min(1, this.world.cameraTrauma + 0.85);
        this.spawnParticles(56, this.world.player.x, this.world.player.y + 1.4, this.world.player.z, 0xff4d6d, 9.5, 2.0);
      } else if (ev.type === 'pursuerSpawned') {
        this.world.cameraTrauma = Math.min(1, this.world.cameraTrauma + 0.28);
      } else if (ev.type === 'enemyDraught') {
        this.spawnParticles(14, this.world.player.x, this.world.player.y + 1.0, this.world.player.z, 0x4ade80, 4.0, 0.9);
      } else if (ev.type === 'floorDescended') {
        if (ev.alreadyTransitioned) {
          shouldRebuildOnly = true;
        } else {
          shouldDescend = true;
        }
      } else if (ev.type === 'land' && ev.impact > 0.35) {
        this.spawnParticles(
          7,
          this.world.player.x,
          this.world.player.y + 0.08,
          this.world.player.z,
          0x7c8696,
          2.6,
          0.9,
        );
      }
    }

    if (shouldRebuildOnly) {
      this.beginLsdAreaWarp();
    } else if (shouldDescend) {
      this.beginLsdAreaWarp({
        onSwap: () => {
          this.world = descendToNextFloor(this.world);
        },
      });
    }
  }

  private beginLsdAreaWarp(opts?: {
    holdTitle?: boolean;
    onSwap?: () => void;
    duration?: number;
    swapAt?: number;
  }): void {
    const duration = opts?.duration ?? 2.75;
    const swapAt = opts?.swapAt ?? 1.18;
    this.stairsWarpTransition = {
      active: true,
      elapsed: 0,
      duration,
      swapAt,
      swapped: false,
      holdTitle: Boolean(opts?.holdTitle),
      onSwap: opts?.onSwap ?? null,
    };
    this.clearInputs();
    this.audio.playLsdStairsWarpSound(duration);
  }

  private isWarpHoldingScene(): boolean {
    return this.stairsWarpTransition.active && !this.stairsWarpTransition.swapped;
  }

  private isWarpHoldingTitle(): boolean {
    return (
      this.stairsWarpTransition.active &&
      !this.stairsWarpTransition.swapped &&
      this.stairsWarpTransition.holdTitle
    );
  }

  private cancelLsdStairsWarp(): void {
    this.stairsWarpTransition.active = false;
    this.stairsWarpTransition.elapsed = 0;
    this.stairsWarpTransition.swapped = false;
    this.stairsWarpTransition.holdTitle = false;
    this.stairsWarpTransition.onSwap = null;
  }

  private getCurrentLsdWarpAmount(): number {
    if (!this.stairsWarpTransition.active) return 0;
    const { elapsed, duration, swapAt } = this.stairsWarpTransition;
    if (elapsed <= swapAt) {
      const t = Math.max(0, Math.min(1, elapsed / Math.max(0.01, swapAt)));
      return t * t * (3 - 2 * t);
    }
    const t = Math.max(0, Math.min(1, (elapsed - swapAt) / Math.max(0.01, duration - swapAt)));
    const inv = 1 - t;
    return inv * inv * (3 - 2 * inv);
  }

  private syncEntities(nowSec: number): void {
    const camX = this.camera.position.x;
    const camZ = this.camera.position.z;

    // 1. Enemies (variable sizes + DCSS sprites + windup/giga rings)
    for (let i = 0; i < this.enemyRigs.length; i++) {
      const rig = this.enemyRigs[i];
      const e =
        this.world.enemies[i]?.id === rig.enemyId
          ? this.world.enemies[i]
          : this.world.enemies.find((cand) => cand.id === rig.enemyId);
      if (!e) continue;

      const dist = Math.hypot(e.x - camX, e.z - camZ);
      const visible = dist < (e.isAnomalyGiant ? 64 : e.isGiga ? 54 : 42);
      rig.rig.group.visible = visible;
      rig.shadow.visible = visible && e.aiState !== 'dead';
      rig.ring.visible =
        visible &&
        (e.aiState === 'windup' ||
          e.aiState === 'cast' ||
          (Boolean(e.isGiga || e.isAnomalyGiant) && e.aiState !== 'dead'));
      if (!visible) continue;

      const groundY = e.isFlying
        ? sampleFloorHeight(this.world.dungeon, e.x, e.z)
        : e.y;
      const hoverOffset =
        e.isFlying && e.aiState !== 'dead'
          ? (e.flyAltitude ?? 1.5) + Math.sin(nowSec * 4.2 + e.id * 1.3) * 0.28
          : 0;
      rig.rig.group.position.set(e.x, groundY + hoverOffset, e.z);
      // 3D facing: face player when engaged/alerted, or movement vector when patrolling
      if (e.aiState !== 'dead') {
        const speed = Math.hypot(e.vx, e.vz);
        const faceTargetYaw =
          e.canSeePlayer || e.aiState === 'windup' || e.aiState === 'cast' || e.aiState === 'strike'
            ? Math.atan2(camX - e.x, camZ - e.z)
            : speed > 0.15
              ? Math.atan2(e.vx, e.vz)
              : e.facingYaw;
        rig.rig.group.rotation.y = faceTargetYaw;
      }

      const pose = pickSentinelPose(e);
      const animMode =
        e.aiState === 'dead'
          ? 'dead'
          : e.aiState === 'cast'
            ? 'cast'
            : pose;
      rig.rig.animate(nowSec, {
        mode: animMode,
        phase: e.id * 1.37,
        deathProgress: e.deathProgress,
        flying: Boolean(e.isFlying),
      });

      // Status-effect color feedback + invisibility cloak
      let tintHex = 0xffffff;
      if (e.petrifyTimer > 0) {
        tintHex = 0xa8b5c8;
      } else if (e.volatileTimer > 0) {
        tintHex = Math.sin(nowSec * 24) > 0 ? 0xff9a66 : 0xff66aa;
      } else if (e.fearTimer > 0) {
        tintHex = 0xffe670;
      } else if (e.silenceTimer > 0) {
        tintHex = 0xa892ff;
      } else if (e.confuseTimer > 0) {
        tintHex = 0xf7a8ff;
      } else if (e.hurtFlash > 0) {
        tintHex = 0xff9eb8;
      }
      const cloaked =
        Boolean(e.isInvisible) && e.aiState !== 'dead' && !this.world.player.stats.seeInvisible;
      if (cloaked) {
        rig.rig.setTint(tintHex, 0.16 + 0.08 * Math.sin(nowSec * 6.0 + e.id * 1.7));
        rig.shadow.visible = false;
      } else {
        rig.rig.setTint(tintHex, 1.0);
      }

      if (e.aiState === 'windup' || e.aiState === 'cast') {
        rig.rig.setEmissiveBoost(e.aiState === 'cast' ? 0x5c36b8 : 0x8f1e28, 0.45);
      } else {
        rig.rig.setEmissiveBoost(rig.baseEmissiveHex, rig.baseEmissiveIntensity);
      }

      rig.shadow.position.set(e.x, groundY + 0.02, e.z);
      if (e.isFlying) {
        const altScale = Math.max(0.42, 0.92 - hoverOffset * 0.16);
        rig.shadow.scale.set(altScale, altScale, 1);
      } else {
        rig.shadow.scale.set(1, 1, 1);
      }
      rig.ring.position.set(e.x, groundY + 0.03, e.z);

      if (e.aiState === 'windup' || e.aiState === 'cast') {
        const pulse = 0.58 + Math.sin(nowSec * 36) * 0.25;
        rig.ringMat.opacity = pulse;
        rig.ringMat.color.setHex(e.aiState === 'cast' ? 0x9b6eff : 0xe03b4b);
        const s = 1.0 + Math.sin(nowSec * 30) * 0.09;
        rig.ring.scale.set(s, s, 1);
      } else if (e.isAnomalyGiant && e.aiState !== 'dead') {
        rig.ringMat.opacity = 0.62 + Math.sin(nowSec * 8) * 0.24;
        rig.ringMat.color.setHex(Math.sin(nowSec * 4) > 0 ? 0x7ae8ff : 0xff385c);
        const s = 1.08 + Math.sin(nowSec * 6) * 0.1;
        rig.ring.scale.set(s, s, 1);
      } else if (e.isGiga && e.aiState !== 'dead') {
        rig.ringMat.opacity = 0.52 + Math.sin(nowSec * 9) * 0.22;
        rig.ringMat.color.setHex(0xff2840);
        const s = 1.04 + Math.sin(nowSec * 7) * 0.08;
        rig.ring.scale.set(s, s, 1);
      } else {
        rig.ringMat.opacity = 0;
      }
    }

    // 2. Visible Dodgeable 3D Projectiles (both player spells/ranged and enemy projectiles!)
    const activeProjIds = new Set<number>();
    for (const proj of this.world.projectiles) {
      activeProjIds.add(proj.id);
      let rig = this.projectileRigs.get(proj.id);
      if (!rig) {
        const model = buildPsxProjectile3DModel(proj.kind, proj.splashRadius > 0);
        this.entityGroup.add(model.group);
        rig = { id: proj.id, model };
        this.projectileRigs.set(proj.id, rig);
      }
      rig.model.group.position.set(proj.x, proj.y, proj.z);
      if (rig.model.orientToVelocity) {
        const vLen = Math.hypot(proj.vx, proj.vy, proj.vz);
        if (vLen > 0.01) {
          rig.model.group.lookAt(proj.x + proj.vx, proj.y + proj.vy, proj.z + proj.vz);
        }
        rig.model.coreGroup.rotation.z = nowSec * rig.model.spinSpeed + proj.id;
      } else if (rig.model.tumble) {
        rig.model.coreGroup.rotation.x = nowSec * rig.model.spinSpeed + proj.id;
        rig.model.coreGroup.rotation.y = nowSec * (rig.model.spinSpeed * 0.78) + proj.id * 0.6;
      } else {
        rig.model.coreGroup.rotation.y = nowSec * rig.model.spinSpeed + proj.id;
      }
      const pulse = 0.92 + Math.sin(nowSec * 18 + proj.id) * 0.14;
      rig.model.glowMesh.scale.setScalar(pulse);
      rig.model.glowMesh.rotation.y = -nowSec * 2.4;
    }

    for (const [id, rig] of this.projectileRigs) {
      if (!activeProjIds.has(id)) {
        this.entityGroup.remove(rig.model.group);
        rig.model.dispose();
        this.projectileRigs.delete(id);
      }
    }

    // 2b. Summoned Allied Monsters (PSX low-poly 3D models + friendly aura ring)
    const activeAllyIds = new Set<number>();
    for (const ally of this.world.allies) {
      if (ally.hp <= 0 || ally.life <= 0) continue;
      activeAllyIds.add(ally.id);
      let rig = this.allyRigs.get(ally.id);
      const archetype = resolveSummonArchetype(ally.kind, ally.spriteArchetype);
      if (!rig) {
        const group = new THREE.Group();
        const isLargeSummon =
          ally.kind === 'berserkBear' ||
          ally.kind === 'ironGolem' ||
          archetype === 'cinderDragon' ||
          archetype === 'frostWyrm' ||
          archetype === 'stormDragon' ||
          archetype === 'mireHydra' ||
          archetype === 'vaultTitan' ||
          archetype === 'stoneGiant' ||
          archetype === 'fireGiant' ||
          archetype === 'frostGiant';
        const actorRig = buildPsxMonsterRig(archetype, isLargeSummon ? 2.25 : 1.85);
        actorRig.setEmissiveBoost(0x1f6294, 0.32);
        group.add(actorRig.group);

        const shadowGeo = new THREE.CircleGeometry(isLargeSummon ? 0.85 : 0.65, 16);
        shadowGeo.rotateX(-Math.PI / 2);
        const shadowMat = new THREE.MeshBasicMaterial({
          map: this.textures.contactShadow,
          transparent: true,
          opacity: 0.62,
          depthWrite: false,
        });
        const shadow = new THREE.Mesh(shadowGeo, shadowMat);
        shadow.position.y = 0.02;
        group.add(shadow);

        const ringGeo = new THREE.RingGeometry(
          isLargeSummon ? 0.72 : 0.54,
          isLargeSummon ? 0.94 : 0.74,
          20,
        );
        ringGeo.rotateX(-Math.PI / 2);
        const ringMat = new THREE.MeshBasicMaterial({
          color: 0x38bdf8,
          transparent: true,
          opacity: 0.78,
          depthWrite: false,
          side: THREE.DoubleSide,
        });
        const ring = new THREE.Mesh(ringGeo, ringMat);
        ring.position.y = 0.04;
        group.add(ring);

        this.entityGroup.add(group);
        rig = { id: ally.id, group, rig: actorRig, shadow, ring, ringMat };
        this.allyRigs.set(ally.id, rig);
      }

      const speed = Math.hypot(ally.vx, ally.vz);
      rig.group.position.set(ally.x, ally.y, ally.z);
      if (speed > 0.15) {
        rig.rig.group.rotation.y = Math.atan2(ally.vx, ally.vz);
      } else {
        rig.rig.group.rotation.y = ally.facingYaw;
      }

      const pose =
        ally.hurtFlash > 0
          ? 'hurt'
          : ally.attackCooldown > 0.72
            ? 'windup'
            : speed > 0.35
              ? 'move'
              : 'idle';
      rig.rig.animate(nowSec, { mode: pose, phase: ally.id * 1.7 });
      rig.rig.setTint(ally.hurtFlash > 0 ? 0xffb8d0 : 0xdff6ff, 1);
      rig.ringMat.opacity = 0.58 + Math.sin(nowSec * 6.4 + ally.id) * 0.22;
    }

    for (const [id, rig] of this.allyRigs) {
      if (!activeAllyIds.has(id)) {
        this.entityGroup.remove(rig.group);
        rig.rig.dispose();
        rig.shadow.geometry.dispose();
        (rig.shadow.material as THREE.Material).dispose();
        rig.ring.geometry.dispose();
        rig.ringMat.dispose();
        this.allyRigs.delete(id);
      }
    }

    // 3. Glowing 3D Floor Loot Pickups (smooth bob, spin, blooming halo & pooled floor glow lights!)
    const nearestLoots: Array<{ distSq: number; x: number; y: number; z: number; hex: number; pulse: number }> = [];
    for (let i = 0; i < this.lootRigs.length; i++) {
      const lRig = this.lootRigs[i];
      const loot =
        this.world.loots[i]?.id === lRig.lootId
          ? this.world.loots[i]
          : this.world.loots.find((cand) => cand.id === lRig.lootId);
      if (!loot || loot.collected) {
        lRig.model.group.visible = false;
        lRig.ring.visible = false;
        continue;
      }
      const dx = loot.x - camX;
      const dz = loot.z - camZ;
      const distSq = dx * dx + dz * dz;
      const visible = distSq < 44 * 44;
      lRig.model.group.visible = visible;
      lRig.ring.visible = visible;
      if (!visible) continue;

      const phase = lRig.lootId * 0.9;
      const bobY = lRig.baseY + Math.sin(nowSec * 2.8 + phase) * 0.12;
      lRig.model.group.position.set(loot.x, bobY, loot.z);
      lRig.model.group.rotation.y = nowSec * 1.45 + phase;
      const pulse = 0.92 + Math.sin(nowSec * 3.8 + phase) * 0.16;
      lRig.model.glowMesh.scale.setScalar(pulse);
      lRig.model.glowMesh.rotation.y = -nowSec * 0.9;
      if (lRig.model.haloSprite) {
        const baseScale = lRig.model.haloSprite.userData.baseScale ?? lRig.model.haloSprite.scale.x;
        lRig.model.haloSprite.userData.baseScale = baseScale;
        const hScale = baseScale * (0.94 + Math.sin(nowSec * 3.8 + phase) * 0.12);
        lRig.model.haloSprite.scale.set(hScale, hScale, 1);
      }
      lRig.ringMat.opacity = 0.56 + Math.sin(nowSec * 3.8 + phase) * 0.2;
      if (distSq < 18 * 18) {
        nearestLoots.push({
          distSq,
          x: loot.x,
          y: bobY + 0.65,
          z: loot.z,
          hex: lRig.model.accentHex,
          pulse,
        });
      }
    }

    if (this.dynamicLights.length > 0) {
      if (this.world.locationMode === 'dungeon' && nearestLoots.length > 0) {
        nearestLoots.sort((a, b) => a.distSq - b.distSq);
        for (let i = 0; i < this.dynamicLights.length; i++) {
          const pl = this.dynamicLights[i];
          const item = nearestLoots[i];
          if (item) {
            pl.visible = true;
            pl.position.set(item.x, item.y, item.z);
            pl.color.setHex(item.hex);
            pl.intensity = 1.9 * item.pulse;
          } else {
            pl.visible = false;
            pl.intensity = 0;
          }
        }
      } else {
        for (let i = 0; i < this.dynamicLights.length; i++) {
          this.dynamicLights[i].visible = false;
          this.dynamicLights[i].intensity = 0;
        }
      }
    }

    // 00. Walkable 3D Tavern/Shop/Temple/Castle Interior: animate faceless PSX 3D patrons & hearth flames
    if (this.world.locationMode === 'tavern' && this.tavernGroup) {
      const flameTex = this.flameTextures[Math.floor(nowSec * 8.0) % this.flameTextures.length];
      for (const flame of this.tavernGroup.hearthFlames) {
        const mat = flame.material as THREE.SpriteMaterial;
        if (mat.map !== flameTex) mat.map = flameTex;
      }
      const tavPatrons = this.world.tavern?.patrons ?? [];
      for (let i = 0; i < this.tavernGroup.patronRigs.length; i++) {
        const pr = this.tavernGroup.patronRigs[i];
        const patronMeta = tavPatrons[i];
        const isTalkingToPatron =
          this.activeInteriorPatronId === pr.id ||
          (this.openBuildingId !== null && Boolean(patronMeta?.isInnkeeper));
        pr.rig.animate(nowSec, { mode: 'idle', phase: pr.phase });
        pr.rig.group.rotation.y = isTalkingToPatron
          ? Math.atan2(camX - pr.x, camZ - pr.z)
          : pr.defaultYaw;
      }
      this.tavernGroup.update?.(nowSec);
      return;
    }

    // 0. Town NPCs (King's Field III PSX low-poly faceless 3D models) & lively town world animation
    if (this.world.locationMode === 'town') {
      this.townGroup?.update?.(nowSec);
      for (const nRig of this.npcRigs) {
        const npc = this.world.town.npcs.find((n) => n.id === nRig.npcId);
        if (!npc) continue;
        const npcVisible = isNpcOutAtHour(
          npc,
          this.world.worldHour,
          this.world.activeQuests,
          this.world.currentSettlement.id,
        );
        nRig.rig.group.visible = npcVisible;
        nRig.shadow.visible = npcVisible;
        nRig.ring.visible = npcVisible;
        if (!npcVisible) {
          nRig.badge.group.visible = false;
          continue;
        }
        nRig.rig.group.position.set(npc.x, nRig.baseY, npc.z);
        nRig.rig.group.rotation.y =
          this.npcDialogNpcId === npc.id
            ? Math.atan2(camX - npc.x, camZ - npc.z)
            : nRig.defaultYaw;
        nRig.rig.animate(nowSec, { mode: 'idle', phase: npc.x * 0.4 });
        nRig.shadow.position.set(npc.x, nRig.baseY + 0.02, npc.z);
        nRig.ring.position.set(npc.x, nRig.baseY + 0.03, npc.z);

        const activeMatch = npc.quest
          ? this.world.activeQuests.find((q) => q.id === npc.quest!.id)
          : null;
        const hasIncomingErrand = this.world.activeQuests.some(
          (q) =>
            q.isNonCombat &&
            q.status === 'active' &&
            q.targetSettlementId === this.world.currentSettlement.id &&
            (!q.recipientNpcId || q.recipientNpcId === npc.id),
        );
        const turnInReady = activeMatch?.status === 'readyToTurnIn' || hasIncomingErrand;
        const isAvailable = Boolean(npc.quest && npc.quest.status === 'available');
        const isActive = Boolean(activeMatch && activeMatch.status === 'active');

        if (turnInReady || isAvailable || isActive) {
          nRig.badge.group.visible = true;
          nRig.badge.group.position.set(
            npc.x,
            nRig.baseY + 2.52 + Math.sin(nowSec * 3.8 + npc.z) * 0.11,
            npc.z,
          );
          nRig.badge.setMode(turnInReady ? 'turnIn' : isAvailable ? 'available' : 'active');
          nRig.badge.animate(nowSec, npc.x * 0.35 + npc.z * 0.2);
          nRig.ringMat.color.setHex(
            hasIncomingErrand
              ? 0x38bdf8
              : turnInReady
                ? 0x4ade80
                : isAvailable
                  ? 0xffd166
                  : 0x60a5fa,
          );
          nRig.ringMat.opacity = 0.5 + Math.sin(nowSec * 4.2) * 0.16;
        } else {
          nRig.badge.group.visible = false;
          nRig.ringMat.color.setHex(0xcbd5e1);
          nRig.ringMat.opacity = 0.18;
        }
      }

      // 0b. Everyday Ambient Walking Townsfolk (3D faceless PSX humanoids facing their walk direction)
      for (let i = 0; i < this.citizenRigs.length; i++) {
        const cRig = this.citizenRigs[i];
        const citIdx = this.world.town.citizens.findIndex((cit) => cit.id === cRig.citizenId);
        if (citIdx < 0) continue;
        const c = this.world.town.citizens[citIdx];
        const isNightHour = this.world.worldHour >= 20 || this.world.worldHour < 6;
        const citVisible = (c.isChild ? !isNightHour : true) && isCitizenOutAtHour(citIdx, this.world.worldHour);
        cRig.rig.group.visible = citVisible;
        cRig.shadow.visible = citVisible;
        if (!citVisible) continue;
        const speed = Math.hypot(c.vx, c.vz);
        const moving = speed > 0.12;
        cRig.rig.group.position.set(c.x, cRig.baseY, c.z);
        if (moving) {
          cRig.currentYaw = Math.atan2(c.vx, c.vz);
        }
        cRig.rig.group.rotation.y = cRig.currentYaw;
        cRig.rig.animate(nowSec, { mode: moving ? 'move' : 'idle', phase: c.animPhase });
        cRig.shadow.position.set(c.x, cRig.baseY + 0.02, c.z);
      }

      // 0c. Roaming Town Cats & Dogs (3D low-poly PSX quadrupeds facing trot direction)
      for (const aRig of this.animalRigs) {
        const a = this.world.town.animals.find((an) => an.id === aRig.animalId);
        if (!a) continue;
        const speed = Math.hypot(a.vx, a.vz);
        const trotting = a.waitTimer <= 0 && speed > 0.08;
        aRig.rig.group.position.set(a.x, aRig.baseY, a.z);
        aRig.currentYaw = trotting ? Math.atan2(a.vx, a.vz) : a.facingYaw;
        aRig.rig.group.rotation.y = aRig.currentYaw;
        aRig.rig.animate(nowSec, { mode: trotting ? 'move' : 'idle', phase: a.animPhase });
        aRig.shadow.position.set(a.x, aRig.baseY + 0.02, a.z);
      }
      return;
    }

    // 4. Downstairs 3D Stone Stairwell ('>')
    if (this.downstairsRig) {
      const ds = this.world.dungeon.downstairs;
      const dist = Math.hypot(ds.x - camX, ds.z - camZ);
      const vis = dist < 56;
      this.downstairsRig.stairs.group.visible = vis;
      this.downstairsRig.ring.visible = vis;
      if (this.downstairsRig.haloSprite) this.downstairsRig.haloSprite.visible = vis;
      if (this.downstairsRig.glowLight) this.downstairsRig.glowLight.visible = vis;
      if (vis) {
        this.downstairsRig.stairs.group.position.set(ds.x, this.downstairsRig.baseY, ds.z);
        const activeQ = this.world.activeDungeonQuestId
          ? this.world.activeQuests.find((q) => q.id === this.world.activeDungeonQuestId) ?? null
          : null;
        const isSealedReturnPortal = Boolean(
          activeQ &&
            this.world.dungeon.depth >= activeQ.targetDepth &&
            activeQ.status !== 'readyToTurnIn',
        );
        const isOpenReturnPortal = Boolean(
          activeQ &&
            this.world.dungeon.depth >= activeQ.targetDepth &&
            activeQ.status === 'readyToTurnIn',
        );
        const pulse = 1 + Math.sin(nowSec * 3.0) * 0.12;
        if (isSealedReturnPortal) {
          this.downstairsRig.stairs.setVisualState('sealed', nowSec);
          this.downstairsRig.ringMat.color.setHex(0xc28840);
          this.downstairsRig.ringMat.opacity = 0.45 + Math.sin(nowSec * 2.2) * 0.1;
          if (this.downstairsRig.haloMat) {
            this.downstairsRig.haloMat.color.setHex(0xc28840);
            this.downstairsRig.haloMat.opacity = 0.42;
          }
          if (this.downstairsRig.glowLight) {
            this.downstairsRig.glowLight.color.setHex(0xc28840);
            this.downstairsRig.glowLight.intensity = 1.4;
          }
        } else if (isOpenReturnPortal) {
          const hex = Math.sin(nowSec * 4.2) > 0 ? 0xfacc15 : 0x4ade80;
          this.downstairsRig.stairs.setVisualState('return', nowSec);
          this.downstairsRig.ringMat.color.setHex(hex);
          this.downstairsRig.ringMat.opacity = 0.78 + Math.sin(nowSec * 6.0) * 0.16;
          if (this.downstairsRig.haloMat) {
            this.downstairsRig.haloMat.color.setHex(hex);
            this.downstairsRig.haloMat.opacity = 0.78;
          }
          if (this.downstairsRig.glowLight) {
            this.downstairsRig.glowLight.color.setHex(hex);
            this.downstairsRig.glowLight.intensity = 2.6;
          }
        } else {
          const hex = Math.sin(nowSec * 3.5) > 0 ? 0xf2c14e : 0x6ec6ff;
          this.downstairsRig.stairs.setVisualState('open', nowSec);
          this.downstairsRig.ringMat.color.setHex(hex);
          this.downstairsRig.ringMat.opacity = 0.72 + Math.sin(nowSec * 5.6) * 0.16;
          if (this.downstairsRig.haloMat) {
            this.downstairsRig.haloMat.color.setHex(hex);
            this.downstairsRig.haloMat.opacity = 0.72;
          }
          if (this.downstairsRig.glowLight) {
            this.downstairsRig.glowLight.color.setHex(hex);
            this.downstairsRig.glowLight.intensity = 2.3;
          }
        }
        if (this.downstairsRig.haloSprite) {
          this.downstairsRig.haloSprite.scale.setScalar(2.9 * pulse);
        }
      }
    }

    // 5. Glowing 3D Quest Relic Model
    if (this.questRelicRig) {
      const qr = this.world.questRelic;
      const show = Boolean(qr && !qr.collected);
      this.questRelicRig.model.group.visible = show;
      this.questRelicRig.ring.visible = show;
      if (show && qr) {
        this.questRelicRig.model.group.position.set(
          qr.x,
          this.questRelicRig.baseY + Math.sin(nowSec * 3.0) * 0.2,
          qr.z,
        );
        this.questRelicRig.model.group.rotation.y = nowSec * 1.15;
        const s = 1.0 + Math.sin(nowSec * 4.2) * 0.1;
        this.questRelicRig.model.glowMesh.scale.setScalar(s);
        this.questRelicRig.ring.scale.set(s, s, 1);
      }
    }

    // 6. Animate Interactive Daggerfall Doors & Guarded Vault Chests
    if (this.dungeonGroup) {
      for (const door of this.world.dungeon.doors) {
        const pivot = this.dungeonGroup.doorPivots.get(door.id);
        if (!pivot) continue;
        const targetRot = door.open ? -Math.PI * 0.48 : 0;
        pivot.rotation.y += (targetRot - pivot.rotation.y) * 0.16;
      }
      for (const chest of this.world.dungeon.vaultChests) {
        const ref = this.dungeonGroup.vaultChestRefs.get(chest.id);
        if (!ref) continue;
        const targetLid = chest.opened ? -Math.PI * 0.46 : 0;
        ref.lid.rotation.x += (targetLid - ref.lid.rotation.x) * 0.14;
        if (ref.glowGroup) ref.glowGroup.visible = !chest.opened;
      }
    }
  }

  private applyTitleLakeVisibility(): void {
    const showTitleLake = this.phase === 'title' || this.isWarpHoldingTitle();
    if (this.titleLake) {
      this.titleLake.group.visible = showTitleLake;
    }
    if (this.townGroup) {
      this.townGroup.group.visible = !showTitleLake;
    }
    if (this.dungeonGroup) {
      this.dungeonGroup.group.visible = !showTitleLake;
    }
    if (this.tavernGroup) {
      this.tavernGroup.group.visible = !showTitleLake;
    }
    this.entityGroup.visible = !showTitleLake;
    if (this.particleMesh) {
      this.particleMesh.visible = !showTitleLake;
    }
    for (const mp of this.mistPlanes) {
      mp.mesh.visible = !showTitleLake;
    }

    if (showTitleLake) {
      this.skyDome.visible = false;
      this.scene.background = new THREE.Color(0x000000);
      this.scene.fog = null;
      this.ambientLight.color.setHex(0xb8c4d8);
      this.ambientLight.intensity = 0.55;
      this.hemiLight.color.setHex(0xa8b8d0);
      this.hemiLight.groundColor.setHex(0x282c38);
      this.hemiLight.intensity = 0.45;
      this.keyLight.color.setHex(0xdce6f4);
      this.keyLight.intensity = 0.5;
      this.audio.setTitleMusic();
    } else {
      this.skyDome.visible = this.hasAnyOpenSky;
      this.snapAtmosphereToBiome(this.world.currentBiome);
      this.syncMusicToCurrentLocation();
    }
  }

  private syncMusicToCurrentLocation(): void {
    if (this.phase === 'title') return;
    if (this.world.locationMode === 'tavern' && this.world.tavern) {
      this.audio.setMusicForLocation(
        'tavern',
        this.world.tavern.seed,
        this.world.currentSettlement.skyboxTheme,
        this.world.currentSettlement.biome,
        0,
      );
    } else if (this.world.locationMode === 'town') {
      const settlement = this.world.town.settlement;
      this.audio.setMusicForLocation(
        'town',
        settlement.seed,
        settlement.skyboxTheme,
        settlement.biome,
        0,
      );
    } else {
      this.audio.setMusicForLocation(
        'dungeon',
        this.world.dungeon.seed,
        this.world.dungeon.skyboxTheme,
        this.world.dungeon.primaryBiome,
        this.world.dungeon.depth,
      );
    }
  }

  private updatePooledLightsAndHaze(nowSec: number, dt: number): void {
    if (this.phase === 'title') return;

    const px = this.camera.position.x;
    const py = this.camera.position.y;
    const pz = this.camera.position.z;

    if (this.world.locationMode === 'tavern' && this.world.tavern) {
      this.scene.fog = null;
      for (const mp of this.mistPlanes) mp.mesh.visible = false;
      this.syncPostProcessUniforms(nowSec);
      return;
    }

    // 1. Keep Panoramic Sky Dome locked to camera (no gray distance fog or mist veil rings)
    this.skyDriftAccum += dt * (0.022 + this.currentSpeedRatio * 0.052);
    if (this.skyDome.visible) {
      this.skyDome.position.set(px, py - 4, pz);
      this.skyDome.rotation.y = this.skyDriftAccum;
    }
    for (let i = 0; i < this.mistPlanes.length; i++) {
      this.mistPlanes[i].mesh.visible = false;
    }
    this.syncPostProcessUniforms(nowSec);

    // 2. Smoothly keep skybox & PSX day/night tint updated in towns without darkening/graying distant objects
    const blend = Math.min(1, dt * 2.2);
    const isTown = this.world.locationMode === 'town';
    if (isTown) {
      const tod = computeTownDaylightFactors(this.world.worldHour);
      const skyMat = this.skyDome.material as THREE.MeshBasicMaterial;
      const effectiveSkyTheme =
        tod.nightFactor >= 0.45
          ? getPairedNightSkybox(this.world.town.settlement.skyboxTheme)
          : this.world.town.settlement.skyboxTheme;
      const desiredSkyTex = this.textures.skyboxes[effectiveSkyTheme];
      if (skyMat.map !== desiredSkyTex) {
        skyMat.map = desiredSkyTex;
        skyMat.needsUpdate = true;
      }
      _skyTintScratch.copy(_daySkyTint);
      if (tod.nightFactor >= 0.45) {
        _skyTintScratch.copy(_nightSkyTint);
      } else {
        if (tod.duskWarmth > 0.01) {
          _skyTintScratch.lerp(_duskSkyTint, tod.duskWarmth * 0.48);
        }
        if (tod.nightFactor > 0.01) {
          _skyTintScratch.lerp(_nightSkyTint, tod.nightFactor * 0.55);
        }
      }
      skyMat.color.lerp(_skyTintScratch, blend);
    }

    // 3. Billboard nearby wall brazier flames
    if (this.dungeonGroup) {
      const flameTex = this.flameTextures[Math.floor(nowSec * 7.5) % this.flameTextures.length];
      for (const flame of this.dungeonGroup.brazierFlames) {
        const dSq = (flame.position.x - px) ** 2 + (flame.position.z - pz) ** 2;
        const vis = dSq < 48 * 48;
        flame.visible = vis;
        if (vis) {
          flame.rotation.y = Math.atan2(px - flame.position.x, pz - flame.position.z);
          const mat = flame.material as THREE.MeshBasicMaterial;
          if (mat.map !== flameTex) mat.map = flameTex;
        }
      }
      this.dungeonGroup.update?.(nowSec);
    }
  }

  private updateCameraForCurrentPhase(dt: number): void {
    const p = this.world.player;
    if (this.phase === 'title') {
      this.titleTourTime += dt;
      if (this.titleLake) {
        this.titleLake.update(this.titleTourTime, dt, this.camera);
        return;
      }
      const swayX = Math.sin(this.titleTourTime * 0.28) * 2.2;
      const swayZ = Math.cos(this.titleTourTime * 0.22) * 1.2;
      const spawn = this.world.town.playerSpawn;
      const plaza = this.world.town.plazaCenter;
      this.camera.position.set(
        spawn.x + swayX,
        spawn.y + 3.1 + Math.sin(this.titleTourTime * 0.45) * 0.14,
        spawn.z + 1.8 + swayZ,
      );
      this.camera.lookAt(plaza.x, spawn.y + 2.7, plaza.z - 4.0);
      return;
    }

    const bobY = Math.sin(p.bobPhase) * 0.055 * p.bobAmount;
    const bobX = Math.cos(p.bobPhase * 0.5) * 0.032 * p.bobAmount;
    const traumaSq = this.world.cameraTrauma * this.world.cameraTrauma;
    const shakeX = (Math.random() * 2 - 1) * 0.13 * traumaSq;
    const shakeY = (Math.random() * 2 - 1) * 0.13 * traumaSq;
    const shakeRoll = (Math.random() * 2 - 1) * 0.045 * traumaSq;

    const rightX = Math.cos(p.yaw);
    const rightZ = -Math.sin(p.yaw);

    // Keep camera FOV rock-steady (no nauseating speed zoom-in/zoom-out)
    const hSpeed = Math.hypot(p.vx, p.vz);
    const targetSpeedRatio = Math.min(1.25, hSpeed / 12.6);
    this.currentSpeedRatio = THREE.MathUtils.damp(this.currentSpeedRatio, targetSpeedRatio, 7.5, Math.max(0.001, dt));
    if (Math.abs(this.camera.fov - 74) > 0.01) {
      this.camera.fov = 74;
      this.camera.updateProjectionMatrix();
    }
    const strafeVel = p.vx * rightX + p.vz * rightZ;
    const targetBank = THREE.MathUtils.clamp(-strafeVel / 14.0, -1, 1) * 0.014;
    this.currentBankRoll = THREE.MathUtils.damp(this.currentBankRoll, targetBank, 9.0, Math.max(0.001, dt));

    this.camera.position.set(
      p.x + rightX * bobX + shakeX,
      p.y + PLAYER_EYE_HEIGHT + bobY - p.landingDip + shakeY,
      p.z + rightZ * bobX,
    );
    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.set(p.pitch, p.yaw, shakeRoll + this.currentBankRoll);
  }

  private buildHudSnapshot(): HudSnapshot {
    const p = this.world.player;
    const weaponDef = ITEMS[p.equipment.weaponId] ?? ITEMS.ironDagger;
    const cls = CLASSES[p.classId] ?? CLASSES.fighter;
    const isTown = this.world.locationMode === 'town';
    const isTavern = this.world.locationMode === 'tavern';
    const activeEnemy =
      !isTown && !isTavern && this.world.activeEnemyId !== null
        ? this.world.enemies.find((e) => e.id === this.world.activeEnemyId && e.aiState !== 'dead')
        : null;

    let exploredCount = 0;
    for (let i = 0; i < this.world.explored.length; i++) {
      if (this.world.explored[i]) exploredCount++;
    }
    const totalWalkable = isTown || isTavern
      ? Math.max(1, this.world.town.tiles.filter((t) => !t.solid).length)
      : Math.max(1, this.world.dungeon.walkableTileCount);
    const exploredPct = isTavern ? 100 : Math.min(100, Math.round((exploredCount / totalWalkable) * 100));

    let livingEnemies = 0;
    let gigaActive = false;
    for (let i = 0; i < this.world.enemies.length; i++) {
      const e = this.world.enemies[i];
      if (e.aiState !== 'dead') {
        livingEnemies++;
        if (e.isGiga) gigaActive = true;
      }
    }

    const activeDungeonQuest = this.world.activeDungeonQuestId
      ? this.world.activeQuests.find((q) => q.id === this.world.activeDungeonQuestId) ?? null
      : null;
    const nearbyNpc =
      isTown && this.world.nearbyNpcId
        ? this.world.town.npcs.find((n) => n.id === this.world.nearbyNpcId) ?? null
        : null;
    const nearbyBuilding =
      isTown && this.world.nearbyBuildingId
        ? this.world.town.buildings.find((b) => b.id === this.world.nearbyBuildingId) ?? null
        : null;
    const nearbyAnimal =
      isTown && this.world.nearbyAnimalId
        ? this.world.town.animals.find((a) => a.id === this.world.nearbyAnimalId) ?? null
        : null;
    const nearbyGrave =
      isTown && this.world.nearbyGraveId
        ? (this.world.town.graves ?? []).find((g) => g.id === this.world.nearbyGraveId) ?? null
        : null;
    const activeGrave =
      isTown && this.activeGraveId
        ? (this.world.town.graves ?? []).find((g) => g.id === this.activeGraveId) ?? null
        : null;
    const nearbyTavernPatron =
      isTavern && this.world.tavern && this.world.nearbyTavernPatronId
        ? this.world.tavern.patrons.find((pat) => pat.id === this.world.nearbyTavernPatronId) ?? null
        : null;

    const nearbyDungeonAltar =
      !isTown && !isTavern && this.world.nearbyDungeonAltarId
        ? this.world.dungeon.altars.find((a) => a.id === this.world.nearbyDungeonAltarId) ?? null
        : null;
    const nearbyVaultChest =
      !isTown && !isTavern && this.world.nearbyVaultChestId
        ? this.world.dungeon.vaultChests.find((c) => c.id === this.world.nearbyVaultChestId) ?? null
        : null;
    const nearbyDoor =
      !isTown && !isTavern && this.world.nearbyDoorId
        ? this.world.dungeon.doors.find((d) => d.id === this.world.nearbyDoorId) ?? null
        : null;

    // Dynamic Objective Compass
    let targetX = this.world.dungeon.downstairs.x;
    let targetZ = this.world.dungeon.downstairs.z;
    let objectiveLabel = 'EXIT >';

    if (isTavern && this.world.tavern) {
      const keeper = this.world.tavern.patrons.find((pat) => pat.isInnkeeper);
      if (keeper && !this.world.nearTavernExit) {
        targetX = keeper.x;
        targetZ = keeper.z;
        objectiveLabel = keeper.roleLabel.toUpperCase();
      } else {
        targetX = this.world.tavern.exitDoor.x;
        targetZ = this.world.tavern.exitDoor.z;
        objectiveLabel = 'FRONT DOOR';
      }
    } else if (isTown) {
      const dungeonTurnInNpc = this.world.town.npcs.find(
        (n) =>
          n.quest &&
          this.world.activeQuests.some((q) => q.id === n.quest!.id && q.status === 'readyToTurnIn'),
      );
      const activeTownErrand = this.world.activeQuests.find(
        (q) =>
          q.isNonCombat &&
          q.status === 'active' &&
          q.targetSettlementId === this.world.currentSettlement.id,
      );
      const errandRecipientNpc = activeTownErrand
        ? this.world.town.npcs.find((n) => n.id === activeTownErrand.recipientNpcId) ??
          this.world.town.npcs[0] ??
          null
        : null;
      const turnInNpc = dungeonTurnInNpc ?? errandRecipientNpc;
      if (turnInNpc) {
        targetX = turnInNpc.x;
        targetZ = turnInNpc.z;
        objectiveLabel = `TURN IN: ${turnInNpc.name.toUpperCase()}`;
      } else {
        const availNpcs = this.world.town.npcs.filter(
          (n) => n.quest && n.quest.status === 'available',
        );
        if (availNpcs.length > 0 && this.world.activeQuests.length === 0) {
          let best = availNpcs[0];
          let bestDist = Infinity;
          for (const n of availNpcs) {
            const d = Math.hypot(n.x - p.x, n.z - p.z);
            if (d < bestDist) {
              bestDist = d;
              best = n;
            }
          }
          targetX = best.x;
          targetZ = best.z;
          objectiveLabel = `QUEST: ${best.name.split(' ')[0].toUpperCase()}`;
        } else {
          // Guide to the closest cardinal gate (N/S/E/W)
          let closestGate = this.world.town.gates[0] ?? {
            dir: 'N',
            x: this.world.town.gatePos.x,
            z: this.world.town.gatePos.z,
          };
          let bestGDist = Infinity;
          for (const g of this.world.town.gates) {
            const gd = Math.hypot(g.x - p.x, g.z - p.z);
            if (gd < bestGDist) {
              bestGDist = gd;
              closestGate = g;
            }
          }
          targetX = closestGate.x;
          targetZ = closestGate.z;
          objectiveLabel =
            this.world.activeQuests.length > 0
              ? `${closestGate.dir} GATE · WORLD MAP`
              : `${closestGate.dir} TOWN EXIT`;
        }
      }
    } else if (this.world.ascentActive && this.world.dungeon.upstairs) {
      targetX = this.world.dungeon.upstairs.x;
      targetZ = this.world.dungeon.upstairs.z;
      objectiveLabel =
        this.world.dungeon.depth <= 1
          ? 'ESCAPE VAULT < ★'
          : `ASCEND D:${this.world.dungeon.depth - 1} <`;
    } else if (this.world.inAbyss) {
      const sovereign = this.world.enemies.find(
        (e) => e.archetype === 'voidSovereign' && e.aiState !== 'dead',
      );
      if (sovereign && !this.world.abyssCleared) {
        targetX = sovereign.x;
        targetZ = sovereign.z;
        objectiveLabel = 'VOID SOVEREIGN ★';
      } else if (this.world.dungeon.upstairs) {
        targetX = this.world.dungeon.upstairs.x;
        targetZ = this.world.dungeon.upstairs.z;
        objectiveLabel = 'RETURN RIFT < ★';
      }
    } else if (this.world.questRelic && !this.world.questRelic.collected) {
      targetX = this.world.questRelic.x;
      targetZ = this.world.questRelic.z;
      objectiveLabel = 'RELIC ★';
    } else if (this.world.dungeon.abyssGate && !this.world.abyssCleared) {
      targetX = this.world.dungeon.abyssGate.x;
      targetZ = this.world.dungeon.abyssGate.z;
      objectiveLabel = 'ABYSSAL RIFT Ω';
    } else if (activeDungeonQuest && activeDungeonQuest.status === 'readyToTurnIn') {
      targetX = this.world.dungeon.downstairs.x;
      targetZ = this.world.dungeon.downstairs.z;
      objectiveLabel = 'PORTAL TO TOWN ★';
    } else {
      targetX = this.world.dungeon.downstairs.x;
      targetZ = this.world.dungeon.downstairs.z;
      objectiveLabel = this.world.isOpeningDungeon
        ? 'EXIT TO SURFACE'
        : this.world.isAmbush
          ? `ROAD -> ${(this.world.pendingDestination?.name ?? 'TOWN').toUpperCase()}`
          : activeDungeonQuest && this.world.dungeon.depth < activeDungeonQuest.targetDepth
            ? `DESCEND D:${this.world.dungeon.depth + 1}/${activeDungeonQuest.targetDepth}`
            : activeDungeonQuest
              ? 'EXIT PORTAL'
              : 'EXIT >';
    }

    const dx = targetX - p.x;
    const dz = targetZ - p.z;
    const stairsDistance = Math.hypot(dx, dz);
    const fwdX = -Math.sin(p.yaw);
    const fwdZ = -Math.cos(p.yaw);
    const rightX = Math.cos(p.yaw);
    const rightZ = -Math.sin(p.yaw);
    const stairsBearingRad = Math.atan2(dx * rightX + dz * rightZ, dx * fwdX + dz * fwdZ);

    const wClass = weaponDef.weaponClass ?? 'sword';
    const gigaCountdownSec =
      isTown || isTavern || this.world.isAmbush
        ? 0
        : gigaActive
          ? 0
          : Math.max(0, GIGA_SPAWN_TIME - this.world.stats.floorTime);

    const enemyHexLabels: string[] = [];
    if (activeEnemy) {
      if (activeEnemy.vulnerableTimer > 0) enemyHexLabels.push('VULN +40%');
      if (activeEnemy.silenceTimer > 0) enemyHexLabels.push('SILENCED');
      if (activeEnemy.slowTimer > 0) enemyHexLabels.push('SLOW');
      if (activeEnemy.confuseTimer > 0) enemyHexLabels.push('CONFUSED');
      if (activeEnemy.petrifyTimer > 0) enemyHexLabels.push('STONE');
      if (activeEnemy.fearTimer > 0) enemyHexLabels.push('FEAR');
      if (activeEnemy.volatileTimer > 0) enemyHexLabels.push('VOLATILE');
    }

    return {
      phase: this.phase,
      outcome: this.world.outcome,
      openingLetter: this.world.openingLetter,
      openingLetterOpen: this.phase === 'playing' && !this.world.openingLetterDismissed,
      isOpeningDungeon: Boolean(this.world.isOpeningDungeon),
      openingNarration: null,
      locationMode: this.world.locationMode,
      worldSeed: this.world.worldSeed,
      worldDay: this.world.worldDay,
      worldHour: this.world.worldHour,
      timeOfDayPhase: getTimeOfDayPhase(this.world.worldHour),
      isNight: isNightHour(this.world.worldHour),
      gold: this.world.gold,
      currentSettlement: this.world.currentSettlement,
      activeQuests: this.world.activeQuests.map((q) => ({ ...q })),
      activeDungeonQuest: activeDungeonQuest ? { ...activeDungeonQuest } : null,
      questRelicCollected: Boolean(this.world.questRelic?.collected),
      questRelicName: this.world.questRelic?.name ?? null,
      nearbyNpc,
      nearbyBuilding,
      nearbyBuildingLockReason: nearbyBuilding
        ? getBuildingClosedReason(nearbyBuilding, this.world.worldHour)
        : null,
      nearbyAnimal,
      nearbyGrave,
      activeGrave,
      nearbyDungeonAltar,
      nearbyVaultChest,
      nearbyDoor,
      nearbyBazaarVault:
        !isTown && !isTavern && this.world.nearbyBazaarVault
          ? this.world.dungeon.bazaarVault ?? null
          : null,
      bazaarModalOpen: this.bazaarModalOpen,
      nearbyCultSanctum:
        !isTown && !isTavern && (this.world.nearbyCultSanctum || this.cultModalOpen)
          ? this.world.dungeon.cultSanctum ?? null
          : null,
      cultModalOpen: this.cultModalOpen,
      nearTownCenterpiece: isTown && this.world.nearTownCenterpiece,
      townCenterpiece: this.world.town.centerpiece,
      townLore: this.world.town.lore,
      nearbyTavernPatron,
      nearTavernExit: this.world.nearTavernExit,
      ...(() => {
        const nearbyInteractables = this.getNearbyInteractables();
        if (nearbyInteractables.length === 0) {
          this.selectedInteractIndex = 0;
        } else if (this.selectedInteractIndex >= nearbyInteractables.length) {
          this.selectedInteractIndex = 0;
        }
        return {
          nearbyInteractables,
          selectedInteractIndex: this.selectedInteractIndex,
        };
      })(),
      tavernName: this.world.tavern?.tavernName ?? null,
      interiorKind: this.world.tavern?.interiorKind ?? null,
      nearTownGate: this.world.nearTownGate,
      townArchetypeLabel: this.world.town.archetypeLabel,
      isEcumenicalCity: Boolean(this.world.town.isEcumenicalCity),
      pendingRoadDestinationName: this.world.pendingDestination?.name ?? null,
      rp: { ...this.world.rp, chronicle: [...this.world.rp.chronicle] },
      classId: p.classId,
      className: cls.name,
      seed: isTown || isTavern ? this.world.town.settlement.seed : this.world.dungeon.seed,
      depth: isTown || isTavern ? 0 : this.world.dungeon.depth,
      outdoorSky: isTavern ? false : isTown ? true : this.world.dungeon.outdoorSky,
      skyboxTheme: isTown || isTavern
        ? this.world.town.settlement.skyboxTheme
        : this.world.dungeon.skyboxTheme,
      primaryBiome: isTown || isTavern ? this.world.town.settlement.biome : this.world.dungeon.primaryBiome,
      currentBiome: this.world.currentBiome,
      playerHp: Math.ceil(p.hp),
      playerMaxHp: p.maxHp,
      playerAmmo: p.ammo,
      playerYaw: p.yaw,
      stats: { ...p.stats },
      pendingStatPoints: p.stats.pendingStatPoints,
      godId: p.godId,
      piety: p.piety,
      pietyStars: getPietyStars(p.piety),
      penanceGodId: p.penanceGodId ?? 'none',
      penanceRemaining: p.penanceRemaining ?? 0,
      actionLockTimer: p.actionLockTimer ?? 0,
      enemyHydraHeads: activeEnemy?.hydraHeads ?? 0,
      ...(() => {
        const rp = computeRankProfile(this.world.rank ?? 0);
        return {
          rank: Math.round(rp.rank),
          rankTierLabel: rp.tierLabel,
          rankTierColor: rp.tierColor,
          rankXpMult: rp.xpMult,
          rankPriceMult: rp.priceMult,
        };
      })(),
      maxDungeonDepthUnlocked: this.world.maxDungeonDepthUnlocked ?? 1,
      inAbyss: Boolean(this.world.inAbyss),
      abyssCleared: Boolean(this.world.abyssCleared),
      hasAbyssalHeart: Boolean(this.world.hasAbyssalHeart),
      sovereignUnlockModalOpen: Boolean(this.world.sovereignUnlockModalOpen),
      sovereignRulerSettlementId: this.world.sovereignRulerSettlementId ?? null,
      sovereignRulerSettlementName: this.world.sovereignRulerSettlementName ?? null,
      sovereignRulerWx: this.world.sovereignRulerWx ?? 0,
      sovereignRulerWz: this.world.sovereignRulerWz ?? 0,
      hasSarxolithCrown: Boolean(this.world.hasSarxolithCrown),
      ascentActive: Boolean(this.world.ascentActive),
      nearUpstairs: Boolean(this.world.nearUpstairs),
      nearAbyssGate: Boolean(this.world.nearAbyssGate),
      victoryAchieved: Boolean(this.world.victoryAchieved),
      victoryModalOpen: Boolean(this.world.victoryModalOpen),
      endlessMode: Boolean(this.world.endlessMode),
      score: computeRunScore(this.world),
      causeOfDeath: this.world.causeOfDeath ?? '',
      alliesCount: this.world.allies.filter((a) => a.hp > 0 && a.life > 0).length,
      equipment: { ...p.equipment },
      armourSlotEnchants: { ...(p.armourSlotEnchants ?? {}) },
      inventory: p.inventory.map((e) => ({ ...e })),
      knownSpells: [...p.knownSpells],
      ownedSpellbooks: [...(p.ownedSpellbooks ?? [])],
      spellLibrary: [...(p.spellLibrary ?? p.knownSpells)],
      spellCharges: { ...p.spellCharges },
      spellSlots: { ...p.spellSlots },
      maxSpellSlots: { ...p.maxSpellSlots },
      skills: Object.fromEntries(
        Object.entries(p.skills).map(([k, v]) => [k, { ...v }]),
      ) as HudSnapshot['skills'],
      cooldowns: { ...p.cooldowns },
      cooldownTotals: { ...p.cooldownTotals },
      statuses: p.statuses.map((s) => ({ ...s })),
      mutations: (p.mutations ?? []).map((m) => ({ ...m })),
      stealthMode: Boolean(p.stealthMode),
      evocableCharges: { ...(p.evocableCharges ?? {}) },
      activeEnemyName: activeEnemy ? activeEnemy.name : '',
      enemyHp: activeEnemy ? Math.ceil(activeEnemy.hp) : 0,
      enemyMaxHp: activeEnemy ? activeEnemy.maxHp : 100,
      enemyMr: activeEnemy ? activeEnemy.mr : 0,
      enemyHexLabels,
      enemyState: activeEnemy ? activeEnemy.aiState : 'patrol',
      enemyIsGiga: activeEnemy ? activeEnemy.isGiga : false,
      enemyVisible: activeEnemy ? activeEnemy.canSeePlayer : false,
      gigaActive,
      gigaCountdownSec,
      isAmbush: this.world.isAmbush,
      isOpenFieldAmbush: Boolean(this.world.isAmbush && this.world.dungeon.isOpenField),
      ambushLethality: this.world.ambushLethality,
      ambushDestinationName: this.world.pendingDestination?.name ?? null,
      nearDownstairs: this.world.nearDownstairs,
      stairsUnlocked: this.world.stairsUnlocked,
      forcesCurrent: this.world.forcesCurrent,
      forcesTarget: this.world.forcesTarget,
      stairsBearingRad,
      stairsDistance,
      objectiveLabel,
      enemiesSlain: this.world.stats.enemiesSlain,
      livingEnemies,
      shirenThreatTier: this.world.shirenThreatTier,
      whisperText: this.world.whisperText,
      whisperTimer: this.world.whisperTimer,
      feedText: this.world.feedText,
      feedTimer: this.world.feedTimer,
      currentRoomName: this.world.currentRoomName,
      exploredPct,
      mapOpen: this.mapOpen,
      worldMapOpen: this.worldMapOpen,
      npcDialogNpcId: this.npcDialogNpcId,
      openBuildingId: this.openBuildingId,
      activeInteriorPatronId: this.activeInteriorPatronId,
      activeDungeonAltarGodId: this.activeDungeonAltarGodId,
      townNoticeOpen: this.townNoticeOpen,
      inventoryOpen: this.inventoryOpen,
      spellDrawerOpen: this.spellDrawerOpen,
      consumablesDrawerOpen: this.consumablesDrawerOpen,
      optionsOpen: this.optionsOpen,
      enchantArmourPickerOpen: this.enchantArmourPickerOpen,
      amnesiaPickerOpen: this.amnesiaPickerOpen,
      weaponClass: wClass,
      weaponElement: weaponDef.element ?? 'iron',
      weaponName: weaponDef.name,
      weaponRanged: Boolean(weaponDef.ranged) || wClass === 'bow' || wClass === 'crossbow',
      swingLabel: p.sword.lastActionLabel,
      swingStage: p.sword.stage,
      pointerLocked: this.pointerLocked,
      hitMarkerTimer: this.hitMarkerTimer,
      shieldBlockFlashTimer: this.shieldBlockFlashTimer,
      hurtFlashTimer: p.hurtFlash,
      speedRatio: this.currentSpeedRatio,
      muted: this.audio.isMuted(),
      masterVolume: this.audio.getVolumes().master,
      musicVolume: this.audio.getVolumes().music,
      sfxVolume: this.audio.getVolumes().sfx,
      musicTrackName: this.audio.getTrackName(),
      musicTrackMood: this.audio.getTrackMood(),
      runStats: { ...this.world.stats },
    };
  }

  public getAutomapSnapshot(): AutomapSnapshot {
    if (this.world.locationMode === 'tavern' && this.world.tavern) {
      const tav = this.world.tavern;
      const kindLabelMap: Record<string, string> = {
        tavern: 'INN',
        armoury: 'FORGE',
        arcane: 'ARCANE',
        apothecary: 'APOTHECARY',
        general: 'SHOP',
        pawn: 'PAWN SHOP',
        temple: 'TEMPLE',
        guildhall: 'GUILDHALL',
        house: 'COTTAGE',
        castle: 'CASTLE COURT',
      };
      return {
        locationMode: 'tavern',
        townName: tav.tavernName,
        provinceName: this.world.currentSettlement.province,
        archetypeLabel: kindLabelMap[tav.interiorKind] ?? 'INTERIOR',
        gridSize: 1,
        tileSize: 1,
        tiles: [],
        explored: new Uint8Array(1),
        playerX: this.world.player.x,
        playerZ: this.world.player.z,
        playerYaw: this.world.player.yaw,
        downstairs: {
          x: tav.exitDoor.x,
          z: tav.exitDoor.z,
          roomName: 'Front Door',
          discovered: true,
        },
        questRelic: null,
        npcs: [],
        shops: [],
        citizens: [],
        waterTiles: [],
        gatePos: null,
        gates: [],
        tavern: {
          halfW: tav.halfW,
          halfD: tav.halfD,
          tavernName: tav.tavernName,
          exitDoor: { x: tav.exitDoor.x, z: tav.exitDoor.z },
          hearthPos: { x: tav.hearthPos.x, z: tav.hearthPos.z },
          tables: tav.tables.map((tb) => ({ ...tb })),
          patrons: tav.patrons.map((pat) => ({
            x: pat.x,
            z: pat.z,
            role: pat.isInnkeeper ? ('innkeeper' as const) : ('patron' as const),
            name: pat.name,
          })),
        },
        loots: [],
        livingEnemies: [],
        stairsUnlocked: true,
        forcesCurrent: 0,
        forcesTarget: 0,
        currentRoomName: tav.tavernName,
        currentBiome: this.world.currentSettlement.biome,
        primaryBiome: this.world.currentSettlement.biome,
        skyboxTheme: this.world.currentSettlement.skyboxTheme,
        depth: 0,
        outdoorSky: false,
        seed: tav.seed,
      };
    }

    const isTown = this.world.locationMode === 'town';
    if (isTown) {
      const t = this.world.town;
      return {
        locationMode: 'town',
        townName: t.settlement.name,
        provinceName: t.settlement.province,
        archetypeLabel: t.archetypeLabel,
        gridSize: t.gridSize,
        tileSize: t.tileSize,
        tiles: t.tiles,
        explored: this.world.explored,
        playerX: this.world.player.x,
        playerZ: this.world.player.z,
        playerYaw: this.world.player.yaw,
        downstairs: {
          x: t.gatePos.x,
          z: t.gatePos.z,
          roomName: 'Town Gate',
          discovered: true,
        },
        questRelic: null,
        npcs: t.npcs
          .filter((n) =>
            isNpcOutAtHour(n, this.world.worldHour, this.world.activeQuests, t.settlement.id),
          )
          .map((n) => {
            const activeMatch = n.quest
              ? this.world.activeQuests.find((q) => q.id === n.quest!.id)
              : null;
            const hasIncomingErrand = this.world.activeQuests.some(
              (q) =>
                q.isNonCombat &&
                q.status === 'active' &&
                q.targetSettlementId === t.settlement.id &&
                (!q.recipientNpcId || q.recipientNpcId === n.id),
            );
            const handoverKind: 'errand' | 'dungeon' | null = hasIncomingErrand
              ? 'errand'
              : activeMatch?.status === 'readyToTurnIn'
                ? 'dungeon'
                : null;
            return {
              x: n.x,
              z: n.z,
              name: n.name,
              hasQuest: Boolean(n.quest && n.quest.status === 'available'),
              turnInReady: handoverKind !== null,
              handoverKind,
            };
          }),
        shops: (() => {
          const fallbackArcaneSigns = ['PYROMANCY', 'CRYOMANCY', 'HEX & NECRO', 'CONJURATION'];
          const usedArcaneSigns = new Set<string>();
          return t.buildings
            .filter((b) => b.shopKind !== null || b.kind === 'castle')
            .map((b) => {
              let sign = b.kind === 'castle' ? 'KEEP' : b.signText;
              if (b.shopKind === 'arcane') {
                const upper = sign.toUpperCase();
                if (usedArcaneSigns.has(upper)) {
                  sign = fallbackArcaneSigns.find((s) => !usedArcaneSigns.has(s)) ?? 'ARCANE';
                }
                usedArcaneSigns.add(sign.toUpperCase());
              }
              return {
                x: b.doorX,
                z: b.doorZ,
                signText: sign,
                color: b.awningColor,
                shopKind: b.shopKind,
                isCastle: b.kind === 'castle',
              };
            });
        })(),
        citizens: t.citizens
          .filter((_c, idx) => isCitizenOutAtHour(idx, this.world.worldHour))
          .map((c) => ({ x: c.x, z: c.z })),
        waterTiles: t.waterTiles.map((w) => ({ gx: w.gx, gz: w.gz })),
        gatePos: { x: t.gatePos.x, z: t.gatePos.z },
        gates: t.gates.map((g) => ({ dir: g.dir, x: g.x, z: g.z, openRoad: g.openRoad })),
        tavern: null,
        loots: [],
        livingEnemies: [],
        stairsUnlocked: true,
        forcesCurrent: 0,
        forcesTarget: 0,
        currentRoomName: this.world.currentRoomName,
        currentBiome: t.settlement.biome,
        primaryBiome: t.settlement.biome,
        skyboxTheme: t.settlement.skyboxTheme,
        depth: 0,
        outdoorSky: true,
        seed: t.settlement.seed,
      };
    }

    const d = this.world.dungeon;
    return {
      locationMode: 'dungeon',
      townName: this.world.currentSettlement.name,
      provinceName: this.world.currentSettlement.province,
      archetypeLabel: '',
      gridSize: d.gridSize,
      tileSize: d.tileSize,
      tiles: d.tiles,
      explored: this.world.explored,
      playerX: this.world.player.x,
      playerZ: this.world.player.z,
      playerYaw: this.world.player.yaw,
      downstairs: {
        x: d.downstairs.x,
        z: d.downstairs.z,
        roomName: d.downstairs.roomName,
        discovered: this.world.discoveredRooms.has(d.downstairs.roomId),
      },
      upstairs: d.upstairs
        ? {
            x: d.upstairs.x,
            z: d.upstairs.z,
            roomName: d.upstairs.roomName,
            discovered: true,
          }
        : null,
      abyssGate: d.abyssGate
        ? {
            x: d.abyssGate.x,
            z: d.abyssGate.z,
            roomName: d.abyssGate.roomName,
            discovered: this.world.discoveredRooms.has(d.abyssGate.roomId) || this.world.dungeon.depth === 10,
          }
        : null,
      questRelic: this.world.questRelic
        ? {
            x: this.world.questRelic.x,
            z: this.world.questRelic.z,
            collected: this.world.questRelic.collected,
          }
        : null,
      npcs: [],
      shops: [],
      citizens: [],
      waterTiles: [],
      gatePos: null,
      gates: [],
      tavern: null,
      loots: this.world.loots
        .filter((l) => {
          if (l.collected) return false;
          const gx = Math.floor(l.x / d.tileSize + d.gridSize / 2);
          const gz = Math.floor(l.z / d.tileSize + d.gridSize / 2);
          if (gx < 0 || gz < 0 || gx >= d.gridSize || gz >= d.gridSize) return false;
          return this.world.explored[gz * d.gridSize + gx] > 0;
        })
        .map((l) => {
          const def = getItemDef(l.itemId);
          return {
            x: l.x,
            z: l.z,
            color: def?.color ?? '#e2c078',
            discovered: true,
          };
        }),
      doors: d.doors.map((dr) => ({ x: dr.x, z: dr.z, open: dr.open })),
      vaultChests: d.vaultChests.map((vc) => ({
        x: vc.x,
        z: vc.z,
        opened: vc.opened,
        isHidden: Boolean(vc.isHidden),
      })),
      bazaarVault: d.bazaarVault
        ? { x: d.bazaarVault.x, z: d.bazaarVault.z, discovered: d.bazaarVault.discovered }
        : null,
      cultSanctum: d.cultSanctum
        ? {
            x: d.cultSanctum.x,
            z: d.cultSanctum.z,
            discovered: d.cultSanctum.discovered,
            desecrated: d.cultSanctum.desecrated,
          }
        : null,
      // Strict Fog-of-War: NEVER reveal enemies unless already seen by player AND on an explored tile
      livingEnemies: this.world.enemies
        .filter((e) => {
          if (e.aiState === 'dead' || !e.seenByPlayer) return false;
          const gx = Math.floor(e.x / d.tileSize + d.gridSize / 2);
          const gz = Math.floor(e.z / d.tileSize + d.gridSize / 2);
          if (gx < 0 || gz < 0 || gx >= d.gridSize || gz >= d.gridSize) return false;
          return this.world.explored[gz * d.gridSize + gx] > 0;
        })
        .map((e) => ({
          x: e.x,
          z: e.z,
          isGiga: e.isGiga,
          isAnomalyGiant: Boolean(e.isAnomalyGiant),
          isFlying: Boolean(e.isFlying),
        })),
      stairsUnlocked: this.world.stairsUnlocked,
      forcesCurrent: this.world.forcesCurrent,
      forcesTarget: this.world.forcesTarget,
      currentRoomName: this.world.currentRoomName,
      currentBiome: this.world.currentBiome,
      primaryBiome: d.primaryBiome,
      skyboxTheme: d.skyboxTheme,
      depth: d.depth,
      outdoorSky: d.outdoorSky,
      seed: d.seed,
    };
  }

  public getCurrentTownNpcs(): SimWorld['town']['npcs'] {
    return this.world.town.npcs;
  }

  public getCurrentTownBuildings(): TownBuilding[] {
    return this.world.town.buildings;
  }

  public getCurrentInteriorPatrons(): NonNullable<SimWorld['tavern']>['patrons'] {
    return this.world.tavern?.patrons ?? [];
  }

  private emitHudSnapshot(): void {
    this.onHudUpdate(this.buildHudSnapshot());
  }

  private closeDrawersInternal(): void {
    this.mapOpen = false;
    this.worldMapOpen = false;
    this.npcDialogNpcId = null;
    this.openBuildingId = null;
    this.activeInteriorPatronId = null;
    this.activeDungeonAltarGodId = null;
    this.bazaarModalOpen = false;
    this.cultModalOpen = false;
    this.townNoticeOpen = false;
    this.activeGraveId = null;
    this.inventoryOpen = false;
    this.spellDrawerOpen = false;
    this.consumablesDrawerOpen = false;
    this.optionsOpen = false;
    this.enchantArmourPickerOpen = false;
    this.amnesiaPickerOpen = false;
  }

  private isAnyDrawerOpen(): boolean {
    return (
      (this.phase === 'playing' && !this.world.openingLetterDismissed) ||
      Boolean(this.world.sovereignUnlockModalOpen) ||
      Boolean(this.world.victoryModalOpen) ||
      this.mapOpen ||
      this.worldMapOpen ||
      this.npcDialogNpcId !== null ||
      this.openBuildingId !== null ||
      this.activeInteriorPatronId !== null ||
      this.activeDungeonAltarGodId !== null ||
      this.bazaarModalOpen ||
      this.cultModalOpen ||
      this.townNoticeOpen ||
      this.activeGraveId !== null ||
      this.inventoryOpen ||
      this.spellDrawerOpen ||
      this.consumablesDrawerOpen ||
      this.optionsOpen ||
      this.enchantArmourPickerOpen ||
      this.amnesiaPickerOpen
    );
  }

  public dismissOpeningLetter(): void {
    if (this.world.openingLetterDismissed) return;
    this.world.openingLetterDismissed = true;
    this.audio.unlock();
    this.clearInputs();
    this.emitHudSnapshot();
  }

  private setPhase(next: GamePhase): void {
    this.phase = next;
    if (next !== 'playing') {
      this.closeDrawersInternal();
    }
    this.applyTitleLakeVisibility();
    document.body.dataset.state = next;
    if (next !== 'playing' && document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHudSnapshot();
  }

  public selectClass(classId: CharacterClassId): void {
    this.selectedClass = classId;
    if (this.phase === 'title') {
      this.world = createWorld(this.world.worldSeed, classId);
      this.emitHudSnapshot();
    }
  }

  private cancelPendingAutosave(): void {
    if (this.pendingAutosaveHandle === null) return;
    if (this.pendingAutosaveKind === 'idle' && typeof window !== 'undefined' && 'cancelIdleCallback' in window) {
      (window as unknown as { cancelIdleCallback: (id: number) => void }).cancelIdleCallback(
        this.pendingAutosaveHandle,
      );
    } else if (typeof window !== 'undefined') {
      window.clearTimeout(this.pendingAutosaveHandle);
    }
    this.pendingAutosaveHandle = null;
    this.pendingAutosaveKind = null;
  }

  private executeAutosaveNow(): void {
    if (this.disposed || this.phase === 'title') return;
    if (
      this.phase === 'gameover' ||
      this.world.outcome === 'defeat' ||
      this.world.player.hp <= 0 ||
      (this.world.outcomeDelayTimer ?? 0) > 0
    ) {
      clearActiveRun();
      return;
    }
    saveActiveRun(this.world);
  }

  public triggerAutosave(immediate = false): void {
    if (this.phase === 'title') return;
    if (
      this.phase === 'gameover' ||
      this.world.outcome === 'defeat' ||
      this.world.player.hp <= 0 ||
      (this.world.outcomeDelayTimer ?? 0) > 0
    ) {
      this.cancelPendingAutosave();
      clearActiveRun();
      return;
    }
    if (immediate || typeof window === 'undefined') {
      this.cancelPendingAutosave();
      this.executeAutosaveNow();
      return;
    }
    // Defer JSON serialization off the active animation frame to prevent periodic hitching/freezes
    if (this.pendingAutosaveHandle !== null) return;
    const win = window as unknown as {
      requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
    };
    if (typeof win.requestIdleCallback === 'function') {
      this.pendingAutosaveKind = 'idle';
      this.pendingAutosaveHandle = win.requestIdleCallback(
        () => {
          this.pendingAutosaveHandle = null;
          this.pendingAutosaveKind = null;
          this.executeAutosaveNow();
        },
        { timeout: 1500 },
      );
    } else {
      this.pendingAutosaveKind = 'timeout';
      this.pendingAutosaveHandle = window.setTimeout(() => {
        this.pendingAutosaveHandle = null;
        this.pendingAutosaveKind = null;
        this.executeAutosaveNow();
      }, 32);
    }
  }

  public continueSavedRun(): boolean {
    if (this.isWarpHoldingScene()) return false;
    const saved = loadActiveRun();
    if (!saved) return false;
    const fromTitle = this.phase === 'title';
    this.cancelLsdStairsWarp();
    this.audio.unlock();
    this.world = saved;
    this.selectedClass = saved.player.classId;
    this.deathRecorded = false;
    this.victoryRecorded = Boolean(saved.victoryAchieved);
    this.hitMarkerTimer = 0;
    this.shieldBlockFlashTimer = 0;
    this.closeDrawersInternal();
    this.clearInputs();
    this.beginLsdAreaWarp({ holdTitle: fromTitle });
    this.setPhase('playing');
    this.applyTitleLakeVisibility();
    this.requestPointerLockSafe();
    return true;
  }

  public dismissSovereignUnlockNotice(): void {
    dismissSovereignUnlockModal(this.world);
    this.emitHudSnapshot();
  }

  public continueEndlessModeNow(): void {
    continueEndlessMode(this.world);
    this.triggerAutosave();
    this.clearInputs();
    this.emitHudSnapshot();
    this.requestPointerLockSafe();
  }

  public retireVictoryToTitle(): void {
    if (this.world.victoryAchieved && !this.victoryRecorded) {
      const cls = CLASSES[this.world.player.classId] ?? CLASSES.fighter;
      recordGraveyardEntry(this.world, true, cls.name);
      this.victoryRecorded = true;
    }
    clearActiveRun();
    this.returnToTitle();
  }

  private resolveAreaTintProfile(): {
    hex: number;
    strength: number;
    blur: number;
    desat: number;
    mistLift: number;
    vignette: number;
  } {
    if (this.phase === 'title') {
      return { hex: 0xb8c4cc, strength: 0.18, blur: 0.0015, desat: 0.20, mistLift: 0.056, vignette: 0.26 };
    }
    if (this.world.locationMode === 'tavern') {
      const tav = this.world.tavern;
      if (tav?.interiorKind === 'temple' && tav.templeGodId) {
        const pal = getTempleWorldPalette(tav.templeGodId as ActiveGodId);
        return {
          hex: pal.hemiSkyHex,
          strength: 0.24,
          blur: 0.0017,
          desat: 0.16,
          mistLift: 0.064,
          vignette: 0.24,
        };
      }
      return { hex: 0xd6ab7a, strength: 0.25, blur: 0.0017, desat: 0.15, mistLift: 0.060, vignette: 0.23 };
    }
    if (this.world.locationMode === 'town') {
      const tod = computeTownDaylightFactors(this.world.worldHour);
      if (tod.nightFactor >= 0.45) {
        return { hex: 0x768cb8, strength: 0.30, blur: 0.0022, desat: 0.26, mistLift: 0.088, vignette: 0.32 };
      }
      if (tod.duskWarmth > 0.22) {
        return { hex: 0xd2a290, strength: 0.26, blur: 0.0020, desat: 0.20, mistLift: 0.082, vignette: 0.26 };
      }
      return { hex: 0xc8c8b6, strength: 0.22, blur: 0.0019, desat: 0.20, mistLift: 0.076, vignette: 0.24 };
    }
    if (this.world.isOpeningDungeon) {
      return { hex: 0xb8c8cc, strength: 0.30, blur: 0.0025, desat: 0.30, mistLift: 0.108, vignette: 0.36 };
    }
    if (this.world.inAbyss || this.world.currentBiome === 'abyss') {
      return { hex: 0x9e78ba, strength: 0.35, blur: 0.0025, desat: 0.26, mistLift: 0.104, vignette: 0.38 };
    }
    const biome = this.world.currentBiome;
    let hex = 0xa2aebc;
    let strength = 0.28;
    switch (biome) {
      case 'meat':
      case 'crimson_sanctuary':
      case 'red_night':
        hex = 0xc47e7e;
        strength = 0.32;
        break;
      case 'volcano':
        hex = 0xcf8e68;
        strength = 0.30;
        break;
      case 'ice':
      case 'salt_flats':
        hex = 0x9ec4d8;
        strength = 0.28;
        break;
      case 'crystal_caverns':
        hex = 0x96a0d4;
        strength = 0.28;
        break;
      case 'swamp':
      case 'mire':
      case 'sunken_ruins':
        hex = 0x8cb8a8;
        strength = 0.30;
        break;
      case 'fungal_grotto':
        hex = 0xa68cbc;
        strength = 0.30;
        break;
      case 'forest':
      case 'petrified_grove':
        hex = 0xa8bca4;
        strength = 0.26;
        break;
      case 'amber_dunes':
        hex = 0xd2b886;
        strength = 0.28;
        break;
      case 'bone':
      case 'marble':
        hex = 0xc8c0ae;
        strength = 0.25;
        break;
      case 'rust':
      case 'caves':
        hex = 0xb8a290;
        strength = 0.26;
        break;
      default:
        hex = 0x9eaab8;
        strength = 0.28;
        break;
    }
    return { hex, strength, blur: 0.0024, desat: 0.26, mistLift: 0.096, vignette: 0.35 };
  }

  private syncPostProcessUniforms(nowSec: number): void {
    if (!this.hazePass) return;
    const warpAmount = this.getCurrentLsdWarpAmount();
    const activeMode = this.isWarpHoldingScene() ? this.lastRenderedLocationMode : this.world.locationMode;
    const isTownClearView = this.phase !== 'title' && !this.isWarpHoldingTitle() && activeMode === 'town';

    const profile = this.resolveAreaTintProfile();
    this.targetAreaTint.setHex(profile.hex);
    this.currentAreaTint.lerp(this.targetAreaTint, 0.08);
    const u = this.hazePass.uniforms;
    u.uTime.value = nowSec;
    u.uSpeedRatio.value = 0;
    u.uDesaturate.value = 0;
    u.uMistLift.value = 0;
    if (isTownClearView) {
      // Crystal-clear haze-free first-person view while walking around town
      u.uBlurStrength.value = 0;
      u.uVignette.value = 0;
      u.uAreaTintStrength.value = 0;
    } else {
      u.uBlurStrength.value = profile.blur * 0.42;
      u.uVignette.value = profile.vignette * 0.22;
      u.uAreaTintStrength.value = profile.strength * 0.35;
    }
    u.uWarpAmount.value = warpAmount;
    u.uWarpPhase.value = this.stairsWarpTransition.active
      ? this.stairsWarpTransition.elapsed * 2.15
      : 0;
    (u.uAreaTint.value as THREE.Color).copy(this.currentAreaTint);
    (u.uMistTint.value as THREE.Color).copy(this.currentFogColor).lerp(this.currentAreaTint, 0.38);
  }

  private renderMainWorld(): void {
    this.renderer.autoClear = true;
    if (this.composer && !this.isSoftwareGl) {
      this.composer.render();
    } else {
      this.renderer.render(this.scene, this.camera);
    }
  }

  private renderBackdropFrameNow(): void {
    const nowSec = performance.now() * 0.001;
    this.updateCameraForCurrentPhase(0);
    this.syncEntities(nowSec);
    this.updatePooledLightsAndHaze(nowSec, 0);
    this.syncPostProcessUniforms(nowSec);
    this.renderMainWorld();
    if (this.world.locationMode === 'town' || this.world.locationMode === 'tavern') {
      this.swordCtx.clearRect(0, 0, this.swordCanvas.width, this.swordCanvas.height);
    }
  }

  public startGame(classOverride?: CharacterClassId): void {
    if (this.isWarpHoldingTitle()) return;
    if (classOverride) this.selectedClass = classOverride;
    this.cancelLsdStairsWarp();
    this.audio.unlock();
    const seedToUse = this.hasExplicitSeed ? this.world.worldSeed : createRandomSeed();
    this.world = createWorld(seedToUse, this.selectedClass, { startInOpeningDungeon: true });
    this.deathRecorded = false;
    this.victoryRecorded = false;
    this.hitMarkerTimer = 0;
    this.shieldBlockFlashTimer = 0;
    this.closeDrawersInternal();
    this.clearInputs();
    this.beginLsdAreaWarp({ holdTitle: true });
    this.setPhase('playing');
    this.applyTitleLakeVisibility();
    this.requestPointerLockSafe();
  }

  public resumeGame(): void {
    if (this.phase !== 'paused') return;
    this.audio.unlock();
    this.clearInputs();
    this.setPhase('playing');
    this.requestPointerLockSafe();
  }

  public pauseGame(): void {
    if (this.phase !== 'playing') return;
    this.triggerAutosave();
    this.clearInputs();
    this.setPhase('paused');
  }

  public restartDuel(): void {
    this.regenerateDungeon();
  }

  public regenerateDungeon(): void {
    if (this.isWarpHoldingScene()) return;
    this.audio.unlock();
    const nextSeed = createRandomSeed();
    this.world = createWorld(nextSeed, this.selectedClass, { startInOpeningDungeon: true });
    this.deathRecorded = false;
    this.victoryRecorded = false;
    this.hitMarkerTimer = 0;
    this.shieldBlockFlashTimer = 0;
    this.closeDrawersInternal();
    this.clearInputs();
    this.beginLsdAreaWarp();
    this.setPhase('playing');
    this.triggerAutosave();
    this.requestPointerLockSafe();
  }

  public returnToTitle(): void {
    if (this.phase === 'title') return;
    this.cancelLsdStairsWarp();
    // Autosave live run cleanly before returning to title; permadeath wipes immediately on defeat
    const isDead =
      this.phase === 'gameover' ||
      this.world.outcome !== 'none' ||
      this.world.player.hp <= 0 ||
      (this.world.outcomeDelayTimer ?? 0) > 0;
    if (isDead) {
      clearActiveRun();
    } else if (this.phase === 'playing') {
      saveActiveRun(this.world);
    }
    this.clearInputs();
    this.world = createWorld(createRandomSeed(), this.selectedClass);
    this.rebuildLocationScene();
    this.hitMarkerTimer = 0;
    this.shieldBlockFlashTimer = 0;
    this.closeDrawersInternal();
    this.setPhase('title');
  }

  public toggleMute(): void {
    this.audio.toggleMute();
    this.emitHudSnapshot();
  }

  public setMasterVolume(v: number): void {
    this.audio.unlock();
    this.audio.setMasterVolume(v);
    this.emitHudSnapshot();
  }

  public setMusicVolume(v: number): void {
    this.audio.unlock();
    this.audio.setMusicVolume(v);
    this.emitHudSnapshot();
  }

  public setSfxVolume(v: number): void {
    this.audio.unlock();
    this.audio.setSfxVolume(v);
    this.emitHudSnapshot();
  }

  public nextMusicTrack(): void {
    this.audio.unlock();
    const name = this.audio.nextTrack();
    this.world.feedText = `♪ TRACK: ${name} (${this.audio.getTrackMood().toUpperCase()})`;
    this.world.feedTimer = 2.4;
    this.emitHudSnapshot();
  }

  public closeAllDrawers(): void {
    if (!this.isAnyDrawerOpen()) return;
    this.closeDrawersInternal();
    this.emitHudSnapshot();
  }

  private openSingleDrawer(
    target: 'map' | 'worldMap' | 'inventory' | 'spells' | 'consumables',
  ): void {
    if (this.phase !== 'playing') return;
    const wasOpen =
      (target === 'map' && this.mapOpen) ||
      (target === 'worldMap' && this.worldMapOpen) ||
      (target === 'inventory' && this.inventoryOpen) ||
      (target === 'spells' && this.spellDrawerOpen) ||
      (target === 'consumables' && this.consumablesDrawerOpen);

    this.closeDrawersInternal();

    if (!wasOpen) {
      if (target === 'map') this.mapOpen = true;
      else if (target === 'worldMap') this.worldMapOpen = true;
      else if (target === 'inventory') this.inventoryOpen = true;
      else if (target === 'spells') this.spellDrawerOpen = true;
      else if (target === 'consumables') this.consumablesDrawerOpen = true;

      this.clearInputs();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
    }
    this.emitHudSnapshot();
  }

  public toggleMap(): void {
    this.openSingleDrawer('map');
  }

  public toggleWorldMap(): void {
    this.openSingleDrawer('worldMap');
  }

  public openNpcDialog(npcId: string): void {
    if (this.phase !== 'playing' || this.world.locationMode !== 'town') return;
    this.closeDrawersInternal();
    this.npcDialogNpcId = npcId;
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.renderBackdropFrameNow();
    this.emitHudSnapshot();
  }

  public closeNpcDialog(): void {
    if (this.npcDialogNpcId === null) return;
    this.npcDialogNpcId = null;
    this.emitHudSnapshot();
  }

  public openBuildingModal(buildingId: string): void {
    if (this.phase !== 'playing') return;
    if (this.world.locationMode === 'town') {
      // Every town building has a walkable 3D interior — step inside first!
      this.enterTavernById(buildingId);
      return;
    }
    if (this.world.locationMode !== 'tavern') return;
    const building = this.world.town.buildings.find((b) => b.id === buildingId);
    if (!building || !building.shopKind) return;
    this.closeDrawersInternal();
    this.openBuildingId = buildingId;
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.renderBackdropFrameNow();
    this.emitHudSnapshot();
  }

  public enterTavernById(buildingId?: string): boolean {
    if (this.phase !== 'playing' || this.world.locationMode !== 'town' || this.isWarpHoldingScene()) return false;
    this.audio.unlock();
    const ok = enterTavern(this.world, buildingId);
    if (ok) {
      this.closeDrawersInternal();
      this.beginLsdAreaWarp();
      this.emitHudSnapshot();
    } else {
      // Emit curfew / locked-door feed message immediately
      this.emitHudSnapshot();
    }
    return ok;
  }

  public exitTavernNow(): boolean {
    if (this.phase !== 'playing' || this.world.locationMode !== 'tavern' || this.isWarpHoldingScene()) return false;
    this.audio.unlock();
    const ok = exitTavern(this.world);
    if (ok) {
      this.closeDrawersInternal();
      this.beginLsdAreaWarp();
      this.emitHudSnapshot();
    }
    return ok;
  }

  public talkToTavernPatron(patronId?: string): void {
    if (this.phase !== 'playing' || this.world.locationMode !== 'tavern' || !this.world.tavern) return;
    const pid = patronId ?? this.world.nearbyTavernPatronId;
    if (!pid) return;
    const patron = this.world.tavern.patrons.find((pat) => pat.id === pid);
    if (!patron) return;
    const activeBuilding = this.world.activeTavernBuildingId
      ? this.world.town.buildings.find((b) => b.id === this.world.activeTavernBuildingId)
      : null;

    if (patron.isInnkeeper && activeBuilding?.shopKind) {
      this.closeDrawersInternal();
      this.openBuildingId = activeBuilding.id;
      this.clearInputs();
      if (document.pointerLockElement === this.renderer.domElement) {
        document.exitPointerLock?.();
      }
      this.renderBackdropFrameNow();
      this.emitHudSnapshot();
      return;
    }

    // Open rich RPG dialogue modal with patrons, customers, supplicants, knights & cottage residents
    this.closeDrawersInternal();
    this.activeInteriorPatronId = patron.id;
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.renderBackdropFrameNow();
    this.emitHudSnapshot();
  }

  public closeInteriorPatronDialog(): void {
    if (this.activeInteriorPatronId === null) return;
    this.activeInteriorPatronId = null;
    this.emitHudSnapshot();
  }

  public openTownNotice(): void {
    if (this.phase !== 'playing' || this.world.locationMode !== 'town') return;
    this.closeDrawersInternal();
    this.townNoticeOpen = true;
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHudSnapshot();
  }

  public closeTownNotice(): void {
    if (!this.townNoticeOpen) return;
    this.townNoticeOpen = false;
    this.emitHudSnapshot();
  }

  public openGraveModal(graveId?: string): void {
    if (this.phase !== 'playing' || this.world.locationMode !== 'town') return;
    const gid = graveId ?? this.world.nearbyGraveId;
    if (!gid) return;
    const grave = (this.world.town.graves ?? []).find((g) => g.id === gid);
    if (!grave) return;
    this.closeDrawersInternal();
    this.activeGraveId = grave.id;
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHudSnapshot();
  }

  public petNearbyAnimal(animalId?: string): string | null {
    if (this.phase !== 'playing' || this.world.locationMode !== 'town') return null;
    const aid = animalId ?? this.world.nearbyAnimalId;
    if (!aid) return null;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const reply = petTownAnimal(this.world, aid, events);
    if (reply) {
      const animal = this.world.town.animals.find((a) => a.id === aid);
      if (animal) {
        this.spawnParticles(10, animal.x, animal.y + 0.55, animal.z, 0xf2c977, 2.4, 0.48);
      }
      this.handleSimEvents(events);
      this.emitHudSnapshot();
    }
    return reply;
  }

  public performRpChoice(action: RpActionKind, targetName: string): string {
    if (this.phase !== 'playing') return '';
    this.audio.unlock();
    const events: SimEvent[] = [];
    const reply = performRpAction(this.world, action, targetName, events);
    this.handleSimEvents(events);
    this.emitHudSnapshot();
    return reply;
  }

  public closeBuildingModal(): void {
    if (this.openBuildingId === null) return;
    this.openBuildingId = null;
    this.emitHudSnapshot();
  }

  public buyItemFromBuilding(buildingId: string, itemId: string): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = buyFromTownBuilding(this.world, buildingId, itemId, events);
    if (ok) {
      this.handleSimEvents(events);
    }
    this.emitHudSnapshot();
    return ok;
  }

  public sellItemToBuilding(buildingId: string, itemId: string): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = sellToTownBuilding(this.world, buildingId, itemId, events);
    if (ok) {
      this.handleSimEvents(events);
    }
    this.emitHudSnapshot();
    return ok;
  }

  public restAtBuilding(buildingId: string, feast = false): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = restAtTavern(this.world, buildingId, feast, events);
    if (ok) {
      this.handleSimEvents(events);
    }
    this.emitHudSnapshot();
    return ok;
  }

  public buyFoodAtBuilding(buildingId: string, foodId: string): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = buyTavernFood(this.world, buildingId, foodId, events);
    if (ok) {
      this.handleSimEvents(events);
    }
    this.emitHudSnapshot();
    return ok;
  }

  public completeCourierQuestsNow(itemsOnly = false): number {
    if (this.phase !== 'playing') return 0;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const count = completeCourierQuestsInCurrentTown(this.world, events, itemsOnly);
    if (count > 0) {
      this.handleSimEvents(events);
    }
    this.emitHudSnapshot();
    return count;
  }

  public completeNonCombatQuestWithNpc(npcId: string): number {
    if (this.phase !== 'playing') return 0;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const done = completeNonCombatQuestsForNpc(this.world, npcId, events);
    if (done.length > 0) {
      this.handleSimEvents(events);
    }
    this.emitHudSnapshot();
    return done.length;
  }

  public openVaultChestById(chestId: string): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = openVaultChest(this.world, chestId, events);
    if (ok) {
      this.handleSimEvents(events);
    }
    this.emitHudSnapshot();
    return ok;
  }

  public prayAtBuilding(buildingId: string): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = prayAtTemple(this.world, buildingId, events);
    if (ok) {
      this.handleSimEvents(events);
    }
    this.emitHudSnapshot();
    return ok;
  }

  public acceptQuestFromNpc(npcId: string): DaggerfallQuest | null {
    if (this.phase !== 'playing') return null;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const quest = acceptNpcQuest(this.world, npcId, events);
    if (quest) {
      this.handleSimEvents(events);
      this.emitHudSnapshot();
    }
    return quest;
  }

  public turnInQuestToNpc(npcId: string): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = turnInNpcQuest(this.world, npcId, events);
    if (ok) {
      this.handleSimEvents(events);
      this.emitHudSnapshot();
    }
    return ok;
  }

  public acceptRulerQuest(patronId: string): DaggerfallQuest | null {
    if (this.phase !== 'playing') return null;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const quest = acceptCastleRulerQuest(this.world, patronId, events);
    if (quest) {
      this.handleSimEvents(events);
      this.emitHudSnapshot();
    }
    return quest;
  }

  public turnInRulerQuest(patronId: string): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = turnInCastleRulerQuest(this.world, patronId, events);
    if (ok) {
      this.handleSimEvents(events);
      this.emitHudSnapshot();
    }
    return ok;
  }

  public openBazaarModal(): void {
    if (
      this.phase !== 'playing' ||
      this.world.locationMode !== 'dungeon' ||
      !this.world.dungeon.bazaarVault
    ) {
      return;
    }
    this.closeDrawersInternal();
    this.bazaarModalOpen = true;
    this.world.dungeon.bazaarVault.discovered = true;
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHudSnapshot();
  }

  public closeBazaarModal(): void {
    if (!this.bazaarModalOpen) return;
    this.bazaarModalOpen = false;
    this.emitHudSnapshot();
  }

  public buyItemFromBazaar(itemId: string): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = buyFromDungeonBazaar(this.world, itemId, events);
    if (ok) {
      this.handleSimEvents(events);
    }
    this.emitHudSnapshot();
    return ok;
  }

  public sellItemToBazaar(itemId: string): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = sellToDungeonBazaar(this.world, itemId, events);
    if (ok) {
      this.handleSimEvents(events);
    }
    this.emitHudSnapshot();
    return ok;
  }

  public openCultModal(): void {
    if (
      this.phase !== 'playing' ||
      this.world.locationMode !== 'dungeon' ||
      !this.world.dungeon.cultSanctum
    ) {
      return;
    }
    this.closeDrawersInternal();
    this.cultModalOpen = true;
    this.world.dungeon.cultSanctum.discovered = true;
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHudSnapshot();
  }

  public closeCultModal(): void {
    if (!this.cultModalOpen) return;
    this.cultModalOpen = false;
    this.emitHudSnapshot();
  }

  public performCultAction(action: 'read' | 'offering' | 'desecrate'): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = interactCultSanctum(this.world, action, events);
    if (ok) {
      this.handleSimEvents(events);
    }
    this.emitHudSnapshot();
    return ok;
  }

  public cycleSkillMode(skillId: SkillId): void {
    if (this.phase !== 'playing') return;
    cycleSkillTrainingMode(this.world, skillId);
    this.emitHudSnapshot();
  }

  public setSkillMode(skillId: SkillId, mode: SkillTrainingMode): void {
    if (this.phase !== 'playing') return;
    setSkillTrainingMode(this.world, skillId, mode);
    this.emitHudSnapshot();
  }

  public travelToSettlementByData(settlement: WorldSettlement, mode: TravelMode = 'foot'): void {
    if (this.phase !== 'playing' || this.isWarpHoldingScene()) return;
    this.audio.unlock();
    const events: SimEvent[] = [];
    if (travelToSettlement(this.world, settlement, events, { mode })) {
      this.handleSimEvents(events);
      this.closeDrawersInternal();
      if (!this.isWarpHoldingScene()) {
        this.beginLsdAreaWarp();
      }
      this.emitHudSnapshot();
    } else {
      this.emitHudSnapshot();
    }
  }

  public travelToQuestGiverTown(quest: DaggerfallQuest): void {
    const settlement = findQuestGiverSettlement(this.world, quest);
    this.travelToSettlementByData(settlement, 'foot');
  }

  public enterQuestDungeonById(questId: string): boolean {
    if (this.phase !== 'playing' || this.isWarpHoldingScene()) return false;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = enterQuestDungeon(this.world, questId, events, 1);
    if (ok) {
      this.handleSimEvents(events);
      this.closeDrawersInternal();
      if (!this.isWarpHoldingScene()) {
        this.beginLsdAreaWarp();
      }
      this.emitHudSnapshot();
      this.requestPointerLockSafe();
    } else {
      this.emitHudSnapshot();
    }
    return ok;
  }

  public returnToCurrentTown(): void {
    this.travelToSettlementByData(this.world.currentSettlement, 'foot');
  }

  public continueFromEcumenicalCityNow(): void {
    if (this.phase !== 'playing' || this.isWarpHoldingScene()) return;
    this.audio.unlock();
    const events: SimEvent[] = [];
    if (continueFromEcumenicalCity(this.world, events)) {
      this.handleSimEvents(events);
      this.closeDrawersInternal();
      if (!this.isWarpHoldingScene()) {
        this.beginLsdAreaWarp();
      }
      this.emitHudSnapshot();
    }
  }

  public openDungeonAltarModal(godId: Exclude<GodId, 'none'>): void {
    if (this.phase !== 'playing' || this.world.locationMode !== 'dungeon') return;
    this.closeDrawersInternal();
    this.activeDungeonAltarGodId = godId;
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHudSnapshot();
  }

  public closeDungeonAltarModal(): void {
    if (this.activeDungeonAltarGodId === null) return;
    this.activeDungeonAltarGodId = null;
    this.emitHudSnapshot();
  }

  public toggleInventory(): void {
    this.openSingleDrawer('inventory');
  }

  public toggleSpellDrawer(): void {
    this.openSingleDrawer('spells');
  }

  public toggleConsumablesDrawer(): void {
    this.openSingleDrawer('spells');
  }

  public openOptions(): void {
    this.closeDrawersInternal();
    this.optionsOpen = true;
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHudSnapshot();
  }

  public closeOptions(): void {
    if (!this.optionsOpen) return;
    this.optionsOpen = false;
    this.emitHudSnapshot();
  }

  public toggleOptions(): void {
    if (this.optionsOpen) this.closeOptions();
    else this.openOptions();
  }

  public allocateStat(stat: 'str' | 'dex' | 'int'): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = allocateStatPoint(this.world, stat, events);
    if (ok) {
      this.handleSimEvents(events);
      this.emitHudSnapshot();
    }
    return ok;
  }

  public joinGodById(godId: GodId): boolean {
    if (this.phase !== 'playing') return false;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = joinGod(this.world, godId, events);
    if (ok) {
      this.handleSimEvents(events);
      this.triggerAutosave();
      this.emitHudSnapshot();
    }
    return ok;
  }

  public equipItemById(itemId: string): void {
    if (this.phase !== 'playing') return;
    if (equipItem(this.world, itemId)) {
      this.audio.unlock();
      this.emitHudSnapshot();
    }
  }

  public useItemById(itemId: string): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (itemId === 'scrollEnchantArmour') {
      const hasScroll = this.world.player.inventory.some(
        (e) => e.itemId === 'scrollEnchantArmour' && e.quantity > 0,
      );
      if (hasScroll) {
        this.openEnchantArmourPicker();
      }
      return;
    }
    if (itemId === 'scrollAmnesia') {
      const hasScroll = this.world.player.inventory.some(
        (e) => e.itemId === 'scrollAmnesia' && e.quantity > 0,
      );
      if (hasScroll) {
        this.openAmnesiaPicker();
      }
      return;
    }
    const events: SimEvent[] = [];
    if (useConsumableItem(this.world, itemId, events)) {
      this.handleSimEvents(events);
      this.emitHudSnapshot();
    }
  }

  public openEnchantArmourPicker(): void {
    if (this.phase !== 'playing') return;
    this.closeDrawersInternal();
    this.enchantArmourPickerOpen = true;
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHudSnapshot();
  }

  public confirmEnchantArmour(slot: EnchantableArmourSlot): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = enchantArmourSlot(this.world, slot, events);
    this.enchantArmourPickerOpen = false;
    if (ok) {
      this.handleSimEvents(events);
      this.triggerAutosave();
    }
    this.emitHudSnapshot();
  }

  public closeEnchantArmourPicker(): void {
    if (!this.enchantArmourPickerOpen) return;
    this.enchantArmourPickerOpen = false;
    this.emitHudSnapshot();
  }

  public openAmnesiaPicker(): void {
    if (this.phase !== 'playing') return;
    this.closeDrawersInternal();
    this.amnesiaPickerOpen = true;
    this.clearInputs();
    if (document.pointerLockElement === this.renderer.domElement) {
      document.exitPointerLock?.();
    }
    this.emitHudSnapshot();
  }

  public confirmAmnesiaSpell(spellId: SpellId): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    const events: SimEvent[] = [];
    const ok = useScrollOfAmnesiaOnSpell(this.world, spellId, events);
    this.amnesiaPickerOpen = false;
    if (ok) {
      this.handleSimEvents(events);
      this.triggerAutosave();
    }
    this.emitHudSnapshot();
  }

  public closeAmnesiaPicker(): void {
    if (!this.amnesiaPickerOpen) return;
    this.amnesiaPickerOpen = false;
    this.emitHudSnapshot();
  }

  public castSpellById(spellId: SpellId): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    const events: SimEvent[] = [];
    if (castSpell(this.world, spellId, events)) {
      this.handleSimEvents(events);
      this.emitHudSnapshot();
    }
  }

  public equipSpellById(spellId: SpellId): void {
    if (this.phase !== 'playing') return;
    if (equipAttackSpell(this.world, spellId)) {
      this.world.player.equipment.equippedQuickItemId = null;
      this.audio.unlock();
      this.emitHudSnapshot();
    }
  }

  public memorizeSpellById(spellId: SpellId): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    memorizeSpellFromLibrary(this.world, spellId);
    this.triggerAutosave();
    this.emitHudSnapshot();
  }

  public forgetSpellById(spellId: SpellId): void {
    if (this.phase !== 'playing') return;
    this.audio.unlock();
    if (forgetSpell(this.world, spellId)) {
      this.triggerAutosave();
      this.emitHudSnapshot();
    }
  }

  public equipQuickItemById(itemId: string | null): void {
    if (this.phase !== 'playing') return;
    if (equipQuickItem(this.world, itemId)) {
      this.audio.unlock();
      this.emitHudSnapshot();
    }
  }

  public descendNow(): void {
    if (
      this.phase !== 'playing' ||
      (!this.world.nearDownstairs && !this.world.nearUpstairs && !this.world.nearAbyssGate)
    ) {
      return;
    }
    this.interactQueued = true;
  }

  private clearInputs(): void {
    this.keys.clear();
    this.jumpQueued = false;
    this.attackQueued = false;
    this.queuedSwingKind = null;
    this.castEquippedQueued = false;
    this.interactQueued = false;
    this.mouseDownLeft = false;
    this.draggingLook = false;
    this.pendingYawDelta = 0;
    this.pendingPitchDelta = 0;
  }

  private requestPointerLockSafe(): void {
    try {
      const el = this.renderer.domElement;
      if (el.requestPointerLock) {
        const res = el.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') {
          res.catch(() => {});
        }
      }
    } catch {
      // Fallback drag-look & keyboard turning remain active
    }
  }

  private gatherSimInput(dt: number): SimInput {
    let forward = 0;
    let strafe = 0;
    if (this.keys.has('KeyW') || this.keys.has('ArrowUp')) forward += 1;
    if (this.keys.has('KeyS') || this.keys.has('ArrowDown')) forward -= 1;
    if (this.keys.has('KeyD')) strafe += 1;
    if (this.keys.has('KeyA')) strafe -= 1;

    let keyTurn = 0;
    if (this.keys.has('ArrowLeft')) keyTurn += 2.35 * dt;
    if (this.keys.has('ArrowRight')) keyTurn -= 2.35 * dt;

    const attackHeld = this.mouseDownLeft || this.keys.has('KeyJ');

    const input: SimInput = {
      forward,
      strafe,
      turnYawDelta: this.pendingYawDelta + keyTurn,
      turnPitchDelta: this.pendingPitchDelta,
      jumpPressed: this.jumpQueued,
      jumpHeld: this.keys.has('Space'),
      attackPressed: this.attackQueued,
      attackHeld,
      attackKind: this.queuedSwingKind,
      castEquippedPressed: this.castEquippedQueued,
      interactPressed: this.interactQueued,
    };

    this.pendingYawDelta = 0;
    this.pendingPitchDelta = 0;
    this.jumpQueued = false;
    this.attackQueued = false;
    this.queuedSwingKind = null;
    this.castEquippedQueued = false;
    this.interactQueued = false;

    return input;
  }

  private scheduleNextFrame(): void {
    if (this.disposed) return;
    this.frameId = requestAnimationFrame(this.loop);
  }

  private afterDraw(): void {
    if (this.disposed) return;
    if (this.isSoftwareGl) {
      window.setTimeout(() => this.scheduleNextFrame(), 90);
    } else {
      this.scheduleNextFrame();
    }
  }

  private loop = (now: number): void => {
    if (this.disposed) return;
    try {
      const rawDt = Math.min(0.05, Math.max(0.001, (now - this.lastFrameTime) / 1000));
      this.lastFrameTime = now;
      const nowSec = now * 0.001;

      this.hitMarkerTimer = Math.max(0, this.hitMarkerTimer - rawDt);
      this.shieldBlockFlashTimer = Math.max(0, this.shieldBlockFlashTimer - rawDt);
      this.recentMouseDx *= Math.exp(-12 * rawDt);
      this.recentMouseDy *= Math.exp(-12 * rawDt);

      // Advance LSD: Dream Emulator hallucination warp transition across EVERY area transition
      let warpHoldingDungeon = false;
      if (this.stairsWarpTransition.active) {
        this.stairsWarpTransition.elapsed += rawDt;
        if (!this.stairsWarpTransition.swapped) {
          if (this.stairsWarpTransition.elapsed >= this.stairsWarpTransition.swapAt) {
            this.stairsWarpTransition.swapped = true;
            const onSwap = this.stairsWarpTransition.onSwap;
            this.stairsWarpTransition.onSwap = null;
            if (onSwap) onSwap();
            this.rebuildLocationScene();
            this.triggerAutosave();
            this.emitHudSnapshot();
            if (this.phase === 'playing' && this.world.locationMode === 'dungeon') {
              this.requestPointerLockSafe();
            }
          } else {
            warpHoldingDungeon = true;
          }
        }
        if (this.stairsWarpTransition.elapsed >= this.stairsWarpTransition.duration) {
          this.cancelLsdStairsWarp();
        }
      }

      const drawerOpen = this.isAnyDrawerOpen();
      const overlayBlocking = drawerOpen || this.phase === 'paused';

      if (this.phase === 'playing' && !drawerOpen && !warpHoldingDungeon) {
        const input = this.gatherSimInput(rawDt);
        const events = stepSimulation(this.world, input, rawDt);
        if (events.length > 0) {
          this.handleSimEvents(events);
        }

        // Record Victory in Graveyard and unlock pointer when The Sarxolith Prime is delivered
        if (this.world.victoryModalOpen && !this.victoryRecorded) {
          const cls = CLASSES[this.world.player.classId] ?? CLASSES.fighter;
          recordGraveyardEntry(this.world, true, cls.name);
          this.victoryRecorded = true;
          this.triggerAutosave();
          if (document.pointerLockElement === this.renderer.domElement) {
            document.exitPointerLock?.();
          }
          this.emitHudSnapshot();
        }

        // Low-frequency non-blocking periodic autosave (every 45s via idle callback)
        this.autosaveAccumulator += rawDt;
        if (this.autosaveAccumulator >= 45.0) {
          this.autosaveAccumulator = 0;
          this.triggerAutosave();
        }

        if (this.world.player.hp <= 0 || (this.world.outcomeDelayTimer ?? 0) > 0) {
          clearActiveRun();
        }

        if (this.world.outcome !== 'none') {
          clearActiveRun();
          if (!this.deathRecorded) {
            const cls = CLASSES[this.world.player.classId] ?? CLASSES.fighter;
            recordGraveyardEntry(this.world, false, cls.name);
            this.deathRecorded = true;
          }
          this.setPhase('gameover');
        }
      }

      const renderBackdropWhileOpeningLetter =
        this.phase === 'playing' && !this.world.openingLetterDismissed;
      const renderBackdropWhileDialog =
        this.phase === 'playing' &&
        (this.npcDialogNpcId !== null ||
          this.activeInteriorPatronId !== null ||
          this.openBuildingId !== null);

      if (!overlayBlocking || renderBackdropWhileOpeningLetter || renderBackdropWhileDialog) {
        if (!warpHoldingDungeon) {
          this.updateParticles(rawDt);
          this.updateCameraForCurrentPhase(rawDt);
          this.syncEntities(nowSec);
          this.updatePooledLightsAndHaze(nowSec, rawDt);
        } else {
          if (this.isWarpHoldingTitle() && this.titleLake) {
            this.titleTourTime += rawDt;
            this.titleLake.update(this.titleTourTime, rawDt, this.camera);
          }
          // Gently drift camera roll & FOV sway while scene melts into the dream warp
          const warpAmt = this.getCurrentLsdWarpAmount();
          this.camera.rotation.z = Math.sin(this.stairsWarpTransition.elapsed * 3.1) * 0.14 * warpAmt;
        }

        this.syncPostProcessUniforms(nowSec);
        this.renderMainWorld();

        // Clear legacy 2D weapon canvas; render true floating 3D weapons & shields in dungeons!
        this.swordCtx.clearRect(0, 0, this.swordCanvas.width, this.swordCanvas.height);
        if (this.phase === 'playing' && this.lastRenderedLocationMode === 'dungeon' && !warpHoldingDungeon) {
          this.fp3d.update(
            this.world.player,
            nowSec,
            rawDt,
            this.shieldBlockFlashTimer,
            this.hitMarkerTimer,
          );
          this.renderer.autoClear = false;
          this.renderer.clearDepth();
          this.renderer.render(this.fp3d.scene, this.fp3d.camera);
          this.renderer.autoClear = true;
        }
      }

      this.hudSyncAccumulator += rawDt;
      const hudInterval = this.isSoftwareGl ? 0.18 : 0.05;
      if (this.hudSyncAccumulator >= hudInterval) {
        this.hudSyncAccumulator = 0;
        this.emitHudSnapshot();
      }
    } catch (err) {
      console.error('[GameScene loop]', err);
    } finally {
      this.afterDraw();
    }
  };

  private handleResize(): void {
    if (this.disposed) return;
    const rect = this.container.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.fp3d.setAspect(w / h);
    this.renderer.setSize(w, h, false);
    if (this.composer) {
      this.composer.setSize(w, h);
    }
  }

  private onKeyDown = (e: KeyboardEvent): void => {
    if (
      e.code === 'Space' ||
      e.code === 'ArrowUp' ||
      e.code === 'ArrowDown' ||
      e.code === 'ArrowLeft' ||
      e.code === 'ArrowRight'
    ) {
      e.preventDefault();
    }

    const isCancelKey = e.code === 'KeyG' || e.code === 'Escape';
    const isConfirmKey = e.code === 'KeyF';

    if (this.phase === 'title') {
      this.audio.unlock();
      if (isCancelKey && this.optionsOpen) {
        this.closeOptions();
        return;
      }
      if (!this.optionsOpen && (isConfirmKey || e.code === 'Enter' || e.code === 'Space')) {
        this.startGame();
      }
      return;
    }

    if (this.phase === 'gameover') {
      if (isConfirmKey || isCancelKey || e.code === 'Enter' || e.code === 'Space') {
        this.returnToTitle();
      }
      return;
    }

    if (this.phase === 'playing' && !this.world.openingLetterDismissed) {
      if (isConfirmKey || isCancelKey || e.code === 'Enter' || e.code === 'Space') {
        this.dismissOpeningLetter();
      }
      return;
    }

    // [G] Exit / Cancel closes any open modal/drawer cleanly
    if (isCancelKey && this.isAnyDrawerOpen()) {
      this.closeAllDrawers();
      return;
    }

    // [G] toggles Pause cleanly even while pointer-locked; [F] confirms/resumes when paused
    if (e.code === 'KeyG') {
      if (this.phase === 'playing') {
        this.pauseGame();
      } else if (this.phase === 'paused') {
        this.resumeGame();
      }
      return;
    }

    if (this.phase === 'paused' && (isConfirmKey || e.code === 'Enter')) {
      this.resumeGame();
      return;
    }

    if (this.phase === 'playing') {
      if (e.code === 'KeyX') {
        this.toggleWorldMap();
        return;
      }
      if (e.code === 'KeyC') {
        this.toggleInventory();
        return;
      }
      if (e.code === 'KeyV' || e.code === 'KeyM') {
        this.toggleMap();
        return;
      }
    }

    // Inside NPC dialogue, [F] immediately confirms any ready quest turn-in for that NPC
    if (this.phase === 'playing' && isConfirmKey && this.npcDialogNpcId) {
      const npc = this.world.town.npcs.find((n) => n.id === this.npcDialogNpcId);
      if (npc) {
        const completedErrands = this.completeNonCombatQuestWithNpc(npc.id);
        if (completedErrands > 0) return;
        if (
          npc.quest &&
          this.world.activeQuests.some((q) => q.id === npc.quest!.id && q.status === 'readyToTurnIn')
        ) {
          this.turnInQuestToNpc(npc.id);
          return;
        }
      }
    }

    if (this.phase !== 'playing' || this.isAnyDrawerOpen()) return;

    if (!this.keys.has(e.code)) {
      if (e.code === 'Tab') {
        if (this.world.locationMode === 'town' || this.world.locationMode === 'tavern') {
          e.preventDefault();
          this.cycleInteractable();
          return;
        }
      } else if (e.code === 'KeyE') {
        const boundItemId = this.world.player.equipment.equippedQuickItemId;
        if (boundItemId === 'scrollEnchantArmour' || boundItemId === 'scrollAmnesia') {
          this.useItemById(boundItemId);
        } else if (this.world.locationMode === 'dungeon') {
          this.castEquippedQueued = true;
        } else {
          // Allow drinking bound potions / using bound items even in town or tavern
          if (boundItemId) {
            this.useItemById(boundItemId);
          } else if (this.world.player.equipment.equippedSpellId) {
            this.castSpellById(this.world.player.equipment.equippedSpellId);
          }
        }
      } else if (e.code === 'KeyZ') {
        toggleStealthMode(this.world);
        this.emitHudSnapshot();
      } else if (e.code === 'Space') {
        this.jumpQueued = true;
      } else if (e.code === 'KeyJ') {
        if (this.world.locationMode === 'dungeon') {
          this.attackQueued = true;
          this.queuedSwingKind = null;
        }
      } else if (e.code === 'KeyF') {
        if (this.world.locationMode === 'dungeon') {
          if (this.world.nearbyCultSanctum && this.world.dungeon.cultSanctum) {
            this.openCultModal();
            return;
          }
          if (this.world.nearbyBazaarVault && this.world.dungeon.bazaarVault) {
            this.openBazaarModal();
            return;
          }
          if (this.world.nearbyDungeonAltarId) {
            const altar = this.world.dungeon.altars.find(
              (a) => a.id === this.world.nearbyDungeonAltarId,
            );
            if (altar) {
              this.openDungeonAltarModal(altar.godId);
              return;
            }
          }
          this.interactQueued = true;
        } else {
          this.triggerTownOrInteriorInteract();
        }
      }
    }

    this.keys.add(e.code);
  };

  private getNearbyInteractables(): NearbyInteractableOption[] {
    const px = this.world.player.x;
    const pz = this.world.player.z;

    if (this.world.locationMode === 'tavern' && this.world.tavern) {
      const scored: { opt: NearbyInteractableOption; priority: number; dist: number }[] = [];
      for (const pat of this.world.tavern.patrons) {
        const d = Math.hypot(pat.x - px, pat.z - pz);
        if (d <= 4.3 || pat.id === this.world.nearbyTavernPatronId) {
          const isKeeperOrRuler = Boolean(pat.isInnkeeper || pat.role === 'ruler');
          scored.push({
            opt: {
              kind: 'patron',
              id: pat.id,
              label: isKeeperOrRuler
                ? `${pat.name.toUpperCase()} (${pat.roleLabel.toUpperCase()})`
                : `SPEAK TO ${pat.name.toUpperCase()}`,
              sublabel: pat.roleLabel.toUpperCase(),
              accent: isKeeperOrRuler ? 'gold' : 'sky',
            },
            priority: isKeeperOrRuler ? 0 : 1,
            dist: d,
          });
        }
      }
      if (this.world.nearTavernExit) {
        scored.push({
          opt: {
            kind: 'tavernExit',
            id: 'exit',
            label: `EXIT TO ${this.world.currentSettlement.name.toUpperCase()}`,
            accent: 'gold',
          },
          priority: 2,
          dist: 0,
        });
      }
      scored.sort((a, b) => a.priority - b.priority || a.dist - b.dist);
      return scored.map((s) => s.opt);
    }

    if (this.world.locationMode === 'town') {
      const scored: { opt: NearbyInteractableOption; dist: number }[] = [];
      const seen = new Set<string>();

      // Nearby buildings (precise doorway threshold hitbox — must walk right up to the door!)
      for (const b of this.world.town.buildings) {
        if (isWithinBuildingDoorHitbox(b, px, pz)) {
          const d = getBuildingDoorDistance(b, px, pz);
          const lockReason = getBuildingClosedReason(b, this.world.worldHour);
          const key = `building:${b.id}`;
          if (!seen.has(key)) {
            seen.add(key);
            scored.push({
              opt: {
                kind: 'building',
                id: b.id,
                label: lockReason
                  ? `[LOCKED] ${b.label.toUpperCase()}`
                  : `ENTER ${b.label.toUpperCase()}`,
                sublabel: lockReason ?? undefined,
                accent: lockReason ? 'red' : 'gold',
              },
              dist: d,
            });
          }
        }
      }

      // Nearby NPCs (within 3.8m or active nearbyNpcId)
      for (const n of this.world.town.npcs) {
        if (!isNpcOutAtHour(n, this.world.worldHour, this.world.activeQuests, this.world.currentSettlement.id)) continue;
        const d = Math.hypot(n.x - px, n.z - pz);
        if (d <= 3.8 || n.id === this.world.nearbyNpcId) {
          const key = `npc:${n.id}`;
          if (!seen.has(key)) {
            seen.add(key);
            const incomingErrand = this.world.activeQuests.find(
              (q) =>
                q.isNonCombat &&
                q.status === 'active' &&
                q.targetSettlementId === this.world.currentSettlement.id &&
                q.recipientNpcId === n.id,
            );
            scored.push({
              opt: {
                kind: 'npc',
                id: n.id,
                label: incomingErrand
                  ? `${incomingErrand.turnInActionLabel ?? 'DELIVER'} TO ${n.name.toUpperCase()}`
                  : `TALK TO ${n.name.toUpperCase()}`,
                accent: incomingErrand ? 'green' : 'gold',
              },
              dist: d,
            });
          }
        }
      }

      // Nearby animals
      for (const a of this.world.town.animals) {
        const d = Math.hypot(a.x - px, a.z - pz);
        if (d <= 3.2 || a.id === this.world.nearbyAnimalId) {
          scored.push({
            opt: {
              kind: 'animal',
              id: a.id,
              label: `PET ${a.name.toUpperCase()}`,
              accent: 'green',
            },
            dist: d + 0.15,
          });
        }
      }

      // Nearby graves
      for (const g of this.world.town.graves ?? []) {
        const d = Math.hypot(g.x - px, g.z - pz);
        if (d <= 3.2 || g.id === this.world.nearbyGraveId) {
          scored.push({
            opt: {
              kind: 'grave',
              id: g.id,
              label: `READ GRAVE — ${g.name.toUpperCase()}`,
              accent: 'stone',
            },
            dist: d + 0.2,
          });
        }
      }

      // Town plaza notice board
      if (this.world.nearTownCenterpiece) {
        const pc = this.world.town.plazaCenter;
        scored.push({
          opt: {
            kind: 'notice',
            id: 'plaza',
            label: 'READ NOTICES',
            accent: 'sky',
          },
          dist: Math.hypot(pc.x - px, pc.z - pz) + 0.45,
        });
      }

      // Town gates (only when near gate)
      if (this.world.nearTownGate) {
        if (this.world.town.isEcumenicalCity && this.world.pendingDestination) {
          scored.push({
            opt: {
              kind: 'gate',
              id: 'ecumenical-continue',
              label: `CONTINUE TO ${this.world.pendingDestination.name.toUpperCase()}`,
              accent: 'green',
            },
            dist: 4.5,
          });
        }
        scored.push({
          opt: {
            kind: 'gate',
            id: 'leave-town',
            label: 'LEAVE TOWN (WORLD MAP)',
            accent: 'gold',
          },
          dist: 4.8,
        });
      }

      scored.sort((a, b) => a.dist - b.dist);
      return scored.slice(0, 6).map((s) => s.opt);
    }

    return [];
  }

  public cycleInteractable(): void {
    const options = this.getNearbyInteractables();
    if (options.length <= 1) return;
    this.selectedInteractIndex = (this.selectedInteractIndex + 1) % options.length;
    this.emitHudSnapshot();
  }

  public selectInteractable(idx: number): void {
    const options = this.getNearbyInteractables();
    if (options.length === 0) return;
    this.selectedInteractIndex = Math.max(0, Math.min(options.length - 1, idx));
    this.emitHudSnapshot();
  }

  public triggerInteractable(idx: number): void {
    const options = this.getNearbyInteractables();
    if (options.length === 0) return;
    const clamped = Math.max(0, Math.min(options.length - 1, idx));
    this.selectedInteractIndex = clamped;
    this.executeInteractableOption(options[clamped]);
  }

  private executeInteractableOption(opt: NearbyInteractableOption): void {
    switch (opt.kind) {
      case 'building':
        this.enterTavernById(opt.id);
        break;
      case 'npc':
        this.openNpcDialog(opt.id);
        break;
      case 'animal':
        this.petNearbyAnimal(opt.id);
        break;
      case 'grave':
        this.openGraveModal(opt.id);
        break;
      case 'notice':
        this.openTownNotice();
        break;
      case 'patron':
        this.talkToTavernPatron(opt.id);
        break;
      case 'tavernExit':
        this.exitTavernNow();
        break;
      case 'gate':
        if (opt.id === 'ecumenical-continue') {
          this.continueFromEcumenicalCityNow();
        } else {
          this.toggleWorldMap();
        }
        break;
    }
  }

  private triggerTownOrInteriorInteract(): void {
    const options = this.getNearbyInteractables();
    if (options.length > 0) {
      const idx = Math.max(0, Math.min(options.length - 1, this.selectedInteractIndex));
      this.executeInteractableOption(options[idx]);
      return;
    }

    if (this.world.locationMode === 'tavern' && this.world.tavern) {
      if (this.world.activeTavernBuildingId) {
        const bld = this.world.town.buildings.find((b) => b.id === this.world.activeTavernBuildingId);
        if (bld?.shopKind) {
          this.openBuildingModal(bld.id);
        }
      }
      return;
    }

    if (this.world.locationMode === 'town') {
      const px = this.world.player.x;
      const pz = this.world.player.z;

      // Precise close-range interaction check (never trigger doors or NPCs from across the street!)
      let bestType: 'npc' | 'building' | null = null;
      let bestId = '';
      let bestDist = Infinity;
      for (const n of this.world.town.npcs) {
        if (!isNpcOutAtHour(n, this.world.worldHour, this.world.activeQuests, this.world.currentSettlement.id)) continue;
        const d = Math.hypot(n.x - px, n.z - pz);
        if (d <= 2.6 && d < bestDist) {
          bestDist = d;
          bestType = 'npc';
          bestId = n.id;
        }
      }
      for (const b of this.world.town.buildings) {
        if (!isWithinBuildingDoorHitbox(b, px, pz)) continue;
        const d = getBuildingDoorDistance(b, px, pz);
        if (d < bestDist) {
          bestDist = d;
          bestType = 'building';
          bestId = b.id;
        }
      }
      if (bestType === 'building') {
        this.enterTavernById(bestId);
      } else if (bestType === 'npc') {
        this.openNpcDialog(bestId);
      }
    }
  }

  private onKeyUp = (e: KeyboardEvent): void => {
    this.keys.delete(e.code);
  };

  private onMouseDown = (e: MouseEvent): void => {
    if (this.phase === 'title') {
      this.audio.unlock();
      return;
    }
    if (this.phase !== 'playing' || this.isAnyDrawerOpen()) return;
    if ((e.target as HTMLElement)?.closest('button')) return;

    // Right-click is completely disabled by design!
    if (e.button === 2) return;

    this.audio.unlock();
    if (!this.pointerLocked) {
      this.requestPointerLockSafe();
    }

    if (e.button === 0) {
      this.mouseDownLeft = true;
      this.draggingLook = true;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
      if (this.world.locationMode === 'dungeon') {
        this.attackQueued = true;
        this.queuedSwingKind = chooseSwingFromMouseDelta(
          this.recentMouseDx,
          this.recentMouseDy,
          this.world.player.sword.comboToggle,
        );
      }
    }
  };

  private onMouseUp = (e: MouseEvent): void => {
    if (e.button === 0) {
      this.mouseDownLeft = false;
      this.draggingLook = false;
    }
  };

  private onMouseMove = (e: MouseEvent): void => {
    if (this.phase !== 'playing' || this.isAnyDrawerOpen()) return;

    let dx = 0;
    let dy = 0;
    if (this.pointerLocked) {
      dx = e.movementX;
      dy = e.movementY;
    } else if (this.draggingLook) {
      dx = e.clientX - this.lastPointerX;
      dy = e.clientY - this.lastPointerY;
      this.lastPointerX = e.clientX;
      this.lastPointerY = e.clientY;
    } else {
      return;
    }

    const sens = 0.0024;
    this.pendingYawDelta -= dx * sens;
    this.pendingPitchDelta -= dy * sens;
    this.recentMouseDx = dx;
    this.recentMouseDy = dy;
  };

  private onContextMenu = (e: MouseEvent): void => {
    e.preventDefault();
  };

  private onPointerLockChange = (): void => {
    this.pointerLocked = document.pointerLockElement === this.renderer.domElement;
    this.emitHudSnapshot();
  };

  private onWindowBlur = (): void => {
    this.clearInputs();
  };

  private onBeforeUnload = (): void => {
    this.triggerAutosave(true);
  };

  private bindEvents(): void {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('mousedown', this.onMouseDown);
    window.addEventListener('mouseup', this.onMouseUp);
    window.addEventListener('mousemove', this.onMouseMove);
    window.addEventListener('contextmenu', this.onContextMenu);
    window.addEventListener('blur', this.onWindowBlur);
    window.addEventListener('beforeunload', this.onBeforeUnload);
    document.addEventListener('pointerlockchange', this.onPointerLockChange);
  }

  public dispose(): void {
    this.disposed = true;
    this.cancelPendingAutosave();
    this.cancelLsdStairsWarp();
    cancelAnimationFrame(this.frameId);
    this.resizeObserver.disconnect();
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('mousedown', this.onMouseDown);
    window.removeEventListener('mouseup', this.onMouseUp);
    window.removeEventListener('mousemove', this.onMouseMove);
    window.removeEventListener('contextmenu', this.onContextMenu);
    window.removeEventListener('blur', this.onWindowBlur);
    window.removeEventListener('beforeunload', this.onBeforeUnload);
    document.removeEventListener('pointerlockchange', this.onPointerLockChange);

    this.audio.dispose();

    if (this.dungeonGroup) {
      this.dungeonGroup.dispose();
    }
    if (this.townGroup) {
      this.townGroup.dispose();
    }
    if (this.tavernGroup) {
      this.tavernGroup.dispose();
    }
    if (this.titleLake) {
      this.titleLake.dispose();
    }
    this.clearEntityGroup();
    this.fp3d.dispose();
    this.skyDome.geometry.dispose();
    (this.skyDome.material as THREE.Material).dispose();
    for (const mp of this.mistPlanes) {
      mp.mesh.geometry.dispose();
      (mp.mesh.material as THREE.Material).dispose();
    }
    this.hazeBandTexture?.dispose();
    this.textures.dispose();
    this.enemyAtlases.dispose();
    for (const t of this.flameTextures) t.dispose();
    for (const t of Object.values(this.projectileTextures)) t.dispose();
    for (const t of Object.values(this.lootTextures)) t.dispose();
    for (const t of this.downstairsTextures) t.dispose();
    for (const t of Object.values(this.npcTextures)) t.dispose();
    for (const t of Object.values(this.femaleNpcTextures)) t.dispose();
    this.courtTextures.rulerMale.dispose();
    this.courtTextures.rulerFemale.dispose();
    this.courtTextures.jester.dispose();
    for (const t of this.citizenTextures) t.dispose();
    for (const t of this.animalTextures.cats) t.dispose();
    for (const t of this.animalTextures.dogs) t.dispose();
    this.questBadgeTextures.available.dispose();
    this.questBadgeTextures.turnIn.dispose();
    this.questBadgeTextures.active.dispose();
    this.questRelicTexture.dispose();
    this.particleMesh.geometry.dispose();
    (this.particleMesh.material as THREE.Material).dispose();
    this.composer?.dispose();
    this.renderer.dispose();
    if (this.renderer.domElement.parentNode === this.container) {
      this.container.removeChild(this.renderer.domElement);
    }
  }
}
