import * as THREE from 'three';
import type { ItemDef } from './types';
import { createRoughSurfaceMaterial, type RoughSurfaceKind } from './roughTextures';

export interface DisposableGearGroup {
  group: THREE.Group;
  dispose: () => void;
}

export type ShieldStyleId =
  | 'buckler'
  | 'warlocksMirror'
  | 'shieldOfGong'
  | 'kiteSteel'
  | 'kiteReflection'
  | 'kiteResistance'
  | 'towerSteel'
  | 'towerPosEnergy'
  | 'ashenAegis'
  | 'stormDragonShield';

export type HeadgearStyleId =
  | 'boneVisor'
  | 'plagueMask'
  | 'ironCageHelm'
  | 'wingedGreathelm'
  | 'hornedHelm'
  | 'maskOfDragon'
  | 'salletHelm'
  | 'barbuteHelm'
  | 'kettleHelm'
  | 'ironHelm'
  | 'helmSeeInvisible'
  | 'wizardHat'
  | 'hatPondering'
  | 'hatOfAlchemist'
  | 'crownOfWill'
  | 'hellfireCrown'
  | 'crownOfMinraud'
  | 'hoodOfAssassin';

export type BodyArmorStyleId =
  | 'dragonScales'
  | 'crystalPlate'
  | 'faradayPlate'
  | 'abyssalPlate'
  | 'gothicAbbeyPlate'
  | 'astrolabeHarness'
  | 'trollHide'
  | 'leatherBrigandine'
  | 'chainScale'
  | 'mysticRobe'
  | 'plateHeavy'
  | 'tunic';

export type WeaponSculptId =
  | 'wavyKris'
  | 'kukri'
  | 'demonBlade'
  | 'doubleSword'
  | 'tripleSword'
  | 'katana'
  | 'flamberge'
  | 'bladeOfCutTime'
  | 'jawblade'
  | 'voidReaver'
  | 'singingSword'
  | 'arcBlade'
  | 'eudemonBlade'
  | 'scimitar'
  | 'zweihander'
  | 'rapier'
  | 'dagger'
  | 'swordStandard'
  | 'gearHalberd'
  | 'obsidianAxe'
  | 'frostbiteAxe'
  | 'executionerAxe'
  | 'greatAxe'
  | 'handAxe'
  | 'demonicScythe'
  | 'lajatang'
  | 'trident'
  | 'glaive'
  | 'spear'
  | 'coiledWhip'
  | 'spikedClub'
  | 'morningstar'
  | 'warPick'
  | 'warhammer'
  | 'flail'
  | 'mace'
  | 'skullStaff'
  | 'astrolabeStaff'
  | 'serpentStaff'
  | 'brazierStaff'
  | 'quarterstaff'
  | 'slingCord'
  | 'siegeArbalest'
  | 'handCannon'
  | 'greatbow'
  | 'bow';

interface BuildCtx {
  geos: THREE.BufferGeometry[];
  mats: THREE.Material[];
}

function trackGeo<T extends THREE.BufferGeometry>(ctx: BuildCtx, g: T): T {
  ctx.geos.push(g);
  return g;
}

function trackMat<T extends THREE.Material>(ctx: BuildCtx, m: T): T {
  ctx.mats.push(m);
  return m;
}

function addPart(
  parent: THREE.Object3D,
  ctx: BuildCtx,
  geo: THREE.BufferGeometry,
  mat: THREE.Material,
  pos: [number, number, number] = [0, 0, 0],
  rot: [number, number, number] = [0, 0, 0],
  scale: [number, number, number] = [1, 1, 1],
): THREE.Mesh {
  trackGeo(ctx, geo);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.set(pos[0], pos[1], pos[2]);
  mesh.rotation.set(rot[0], rot[1], rot[2]);
  mesh.scale.set(scale[0], scale[1], scale[2]);
  mesh.frustumCulled = false;
  parent.add(mesh);
  return mesh;
}

function extrudePoly(
  pts: Array<[number, number]>,
  depth: number,
  bevelThickness = 0.012,
  bevelSize = 0.01,
): THREE.ExtrudeGeometry {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth,
    bevelEnabled: bevelThickness > 0 && bevelSize > 0,
    bevelThickness,
    bevelSize,
    bevelSegments: 1,
    curveSegments: 4,
  });
  geo.translate(0, 0, -depth * 0.5);
  geo.computeVertexNormals();
  return geo;
}

function makeCurvedHornGeo(
  points: Array<[number, number, number]>,
  rStart: number,
  rEnd: number,
  tubularSegs = 10,
  radialSegs = 6,
): THREE.BufferGeometry {
  const curve = new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(p[0], p[1], p[2])));
  const geo = new THREE.TubeGeometry(curve, tubularSegs, rStart, radialSegs, false);
  const pos = geo.attributes.position;
  const v = new THREE.Vector3();
  const center = new THREE.Vector3();
  for (let i = 0; i <= tubularSegs; i++) {
    const t = i / tubularSegs;
    const targetR = rStart + (rEnd - rStart) * t;
    const scale = rStart > 0.0001 ? targetR / rStart : 0;
    curve.getPointAt(t, center);
    for (let j = 0; j <= radialSegs; j++) {
      const idx = i * (radialSegs + 1) + j;
      v.fromBufferAttribute(pos, idx);
      v.sub(center).multiplyScalar(scale).add(center);
      pos.setXYZ(idx, v.x, v.y, v.z);
    }
  }
  pos.needsUpdate = true;
  geo.computeVertexNormals();
  return geo;
}

function parseColorHex(raw: string | undefined, fallback: number): number {
  if (!raw) return fallback;
  try {
    return new THREE.Color(raw).getHex();
  } catch {
    return fallback;
  }
}

function makeGearRoughMat(
  ctx: BuildCtx,
  kind: RoughSurfaceKind,
  color: THREE.ColorRepresentation,
  opts?: {
    emissive?: THREE.ColorRepresentation;
    emissiveIntensity?: number;
    roughness?: number;
    metalness?: number;
    bumpScale?: number;
    doubleSide?: boolean;
  },
): THREE.MeshStandardMaterial {
  return trackMat(
    ctx,
    createRoughSurfaceMaterial(kind, {
      color,
      emissive: opts?.emissive,
      emissiveIntensity: opts?.emissiveIntensity,
      roughness: opts?.roughness,
      metalness: opts?.metalness,
      bumpScale: opts?.bumpScale ?? 0.04,
      doubleSide: opts?.doubleSide,
    }),
  );
}

// ===========================================================================
// 1. PURE STYLE RESOLVERS (Deterministic & Unit-Tested)
// ===========================================================================

export function resolveShieldStyle(item: ItemDef | null | undefined): ShieldStyleId {
  if (!item) return 'kiteSteel';
  const id = item.id;
  if (id === 'artWarlocksMirror') return 'warlocksMirror';
  if (id === 'artShieldOfGong') return 'shieldOfGong';
  if (id === 'buckler') return 'buckler';
  if (id === 'kiteShieldReflection') return 'kiteReflection';
  if (id === 'kiteShieldResistance') return 'kiteResistance';
  if (id === 'kiteShield') return 'kiteSteel';
  if (id === 'towerShieldPosEnergy') return 'towerPosEnergy';
  if (id === 'towerShield') return 'towerSteel';
  if (id === 'ashenAegis') return 'ashenAegis';
  if (id === 'stormDragonShield') return 'stormDragonShield';

  const n = item.name.toLowerCase();
  if (n.includes('mirror')) return 'warlocksMirror';
  if (n.includes('gong')) return 'shieldOfGong';
  if (n.includes('buckler')) return 'buckler';
  if (n.includes('dragon')) return 'stormDragonShield';
  if (n.includes('aegis') || n.includes('ashen')) return 'ashenAegis';
  if (n.includes('tower') || n.includes('pavise')) return 'towerSteel';
  if (n.includes('reflect')) return 'kiteReflection';
  if (n.includes('resist')) return 'kiteResistance';
  return 'kiteSteel';
}

export function resolveHeadgearStyle(item: ItemDef | null | undefined): HeadgearStyleId | null {
  if (!item) return null;
  const id = item.id;
  const exactMap: Record<string, HeadgearStyleId> = {
    boneVisor: 'boneVisor',
    plagueMask: 'plagueMask',
    ironCageHelm: 'ironCageHelm',
    wingedGreathelm: 'wingedGreathelm',
    hornedHelm: 'hornedHelm',
    artMaskOfDragon: 'maskOfDragon',
    salletHelm: 'salletHelm',
    barbuteHelm: 'barbuteHelm',
    kettleHelm: 'kettleHelm',
    ironHelm: 'ironHelm',
    helmSeeInvisible: 'helmSeeInvisible',
    wizardHat: 'wizardHat',
    hatPondering: 'hatPondering',
    artHatOfAlchemist: 'hatOfAlchemist',
    crownOfWill: 'crownOfWill',
    hellfireCrown: 'hellfireCrown',
    crownOfMinraud: 'crownOfMinraud',
    artHoodOfAssassin: 'hoodOfAssassin',
  };
  if (exactMap[id]) return exactMap[id];

  const n = item.name.toLowerCase();
  if (n.includes('skull') || n.includes('visor') || n.includes('ossuary')) return 'boneVisor';
  if (n.includes('beak') || n.includes('plague')) return 'plagueMask';
  if (n.includes('cage') || n.includes('penitent')) return 'ironCageHelm';
  if (n.includes('winged')) return 'wingedGreathelm';
  if (n.includes('horn')) return 'hornedHelm';
  if (n.includes('dragon')) return 'maskOfDragon';
  if (n.includes('sallet')) return 'salletHelm';
  if (n.includes('barbute')) return 'barbuteHelm';
  if (n.includes('kettle')) return 'kettleHelm';
  if (n.includes('alchemist')) return 'hatOfAlchemist';
  if (n.includes('ponder')) return 'hatPondering';
  if (n.includes('wizard') || n.includes('witch') || n.includes('hat')) return 'wizardHat';
  if (n.includes('hellfire')) return 'hellfireCrown';
  if (n.includes('diadem') || n.includes('glass')) return 'crownOfMinraud';
  if (n.includes('crown')) return 'crownOfWill';
  if (n.includes('hood')) return 'hoodOfAssassin';
  if (n.includes('see') || n.includes('seer')) return 'helmSeeInvisible';
  return 'ironHelm';
}

export function resolveBodyArmorStyle(item: ItemDef | null | undefined): BodyArmorStyleId {
  if (!item) return 'tunic';
  const id = item.id.toLowerCase();
  const n = item.name.toLowerCase();
  if (id.includes('dragon') || n.includes('dragon') || n.includes('wyrm')) return 'dragonScales';
  if (id.includes('crystal') || n.includes('crystal') || id.includes('glass')) return 'crystalPlate';
  if (id.includes('faraday') || n.includes('faraday') || n.includes('coil') || n.includes('storm')) return 'faradayPlate';
  if (id.includes('abyss') || id.includes('demon') || n.includes('abyss') || n.includes('hell') || n.includes('ashen')) return 'abyssalPlate';
  if (id.includes('abbey') || id.includes('cathedral') || id.includes('paladin') || id.includes('gothic') || n.includes('gothic')) return 'gothicAbbeyPlate';
  if (id.includes('astrolabe') || id.includes('clockwork') || n.includes('astrolabe') || n.includes('calendar')) return 'astrolabeHarness';
  if (id.includes('troll') || n.includes('troll') || n.includes('pelt') || n.includes('fur') || n.includes('hide')) return 'trollHide';
  if (id.includes('robe') || id.includes('vestment') || id.includes('mantle') || n.includes('robe') || n.includes('archmage')) return 'mysticRobe';
  if (id.includes('leather') || id.includes('brigandine') || n.includes('leather') || n.includes('brigandine')) return 'leatherBrigandine';
  if (id.includes('chain') || id.includes('ringmail') || id.includes('scale') || n.includes('chain') || n.includes('scale') || n.includes('mail')) return 'chainScale';
  if (id.includes('plate') || n.includes('plate') || n.includes('cuirass') || (item.acBonus ?? 0) >= 8) return 'plateHeavy';
  return 'tunic';
}

export function resolveWeaponSculptId(item: ItemDef | null | undefined): WeaponSculptId {
  if (!item) return 'swordStandard';
  const id = item.id;
  const n = item.name.toLowerCase();
  const wm = (item.weaponModel ?? '').toLowerCase();
  const wc = item.weaponClass ?? 'sword';

  if (id === 'plagueKris' || wm === 'kris' || n.includes('kris') || n.includes('wavy')) return 'wavyKris';
  if (n.includes('quick blade') || n.includes('kukri') || n.includes('athame') || n.includes('sickle')) return 'kukri';
  if (n.includes('demon blade') || n.includes('hellblade') || n.includes('bloodblade') || n.includes('infernal')) return 'demonBlade';
  if (id === 'doubleSword') return 'doubleSword';
  if (id === 'tripleSwordHeavy') return 'tripleSword';
  if (id === 'ashenKatana' || id === 'artAutumnKatana' || n.includes('katana')) return 'katana';
  if (id === 'flambergeOfCinders' || id === 'artSwordOfCerebov' || n.includes('flamberge') || n.includes('cerebov')) return 'flamberge';
  if (id === 'bladeOfCutTime' || n.includes('cut time')) return 'bladeOfCutTime';
  if (id === 'cinderwyrmJawblade' || n.includes('jaw')) return 'jawblade';
  if (id === 'sarxolithVoidReaver' || n.includes('void reaver')) return 'voidReaver';
  if (id === 'artSingingSword' || n.includes('singing')) return 'singingSword';
  if (id === 'artArcBlade' || n.includes('arc blade')) return 'arcBlade';
  if (id === 'eudemonBlade' || n.includes('eudemon')) return 'eudemonBlade';
  if (id === 'calenderEngineHalberd' || n.includes('halberd') || n.includes('bardiche')) return 'gearHalberd';
  if (id === 'artObsidianAxe' || n.includes('obsidian')) return 'obsidianAxe';
  if (id === 'artFrostbite' || n.includes('frostbite')) return 'frostbiteAxe';
  if (n.includes('executioner') || n.includes('cleaver') || n.includes('broad axe')) return 'executionerAxe';
  if (id === 'demonicScythe' || id === 'ashReaperScythe' || n.includes('scythe')) return 'demonicScythe';
  if (n.includes('lajatang') || n.includes('twinblade') || n.includes('moonblade')) return 'lajatang';
  if (id === 'whipLeather' || id === 'demonWhipElec' || id === 'sacredScourge' || n.includes('whip') || n.includes('scourge')) return 'coiledWhip';
  if (id === 'spikedClub' || id === 'giantSpikedClub' || n.includes('club')) return 'spikedClub';
  if (n.includes('morningstar') || n.includes('eveningstar')) return 'morningstar';
  if (n.includes('pick') || n.includes('lucerne')) return 'warPick';
  if (id === 'warhammerOfAsh' || id === 'artDarkMaul' || id === 'artDevastator' || n.includes('hammer') || n.includes('maul')) return 'warhammer';
  if (id === 'staffOfDeath' || id === 'artStaffOfDispater') return 'skullStaff';
  if (id === 'astrolabeOfMinraud' || id === 'staffOfHeavyBlueSilence') return 'astrolabeStaff';
  if (id === 'artStaffOfOlgreb' || n.includes('serpent')) return 'serpentStaff';
  if (id === 'staffOfFire' || id === 'staffOfCold' || id === 'staffOfAir' || id === 'staffOfEarth') return 'brazierStaff';
  if (id === 'quarterstaff' || id === 'artMajinBo' || n.includes('quarterstaff')) return 'quarterstaff';
  if (id === 'huntingSling' || id === 'artPunk' || n.includes('sling')) return 'slingCord';
  if (id === 'clockworkSiegeArbalest' || id === 'tripleCrossbowSpeed' || id === 'artDamnation' || wc === 'crossbow') return 'siegeArbalest';
  if (id === 'handCannonAcid' || n.includes('cannon')) return 'handCannon';
  if (id === 'lernaeanTrident' || id === 'demonTridentPain' || id === 'trishulaHoly' || n.includes('trident') || n.includes('trishula')) return 'trident';
  if (id === 'solarisCalendarGlaive' || n.includes('glaive')) return 'glaive';
  if (id === 'woundedGalaxyGreatbow' || id === 'artZephyr' || n.includes('greatbow')) return 'greatbow';

  if (wc === 'bow' || item.ranged) return 'bow';
  if (wc === 'staff') return 'brazierStaff';
  if (wc === 'axe') return item.twoHanded ? 'greatAxe' : 'handAxe';
  if (wc === 'polearm') return 'spear';
  if (wc === 'club') return wm.includes('flail') || n.includes('flail') ? 'flail' : 'mace';
  if (n.includes('scimitar') || n.includes('sabre') || n.includes('falchion')) return 'scimitar';
  if (n.includes('rapier') || n.includes('estoc')) return 'rapier';
  if (n.includes('dagger') || n.includes('knife') || n.includes('dirk')) return 'dagger';
  if (item.twoHanded || n.includes('greatsword') || n.includes('zweihander') || n.includes('claymore')) return 'zweihander';
  return 'swordStandard';
}

// ===========================================================================
// 2. BESPOKE 3D SHIELDS (10 Distinct Silhouettes — ZERO Weird Center Circle!)
// ===========================================================================

export function buildUniqueShield3D(item: ItemDef | null | undefined): DisposableGearGroup {
  const style = resolveShieldStyle(item);
  const group = new THREE.Group();
  const ctx: BuildCtx = { geos: [], mats: [] };

  const baseHex = parseColorHex(item?.color, 0x8a95a6);
  const isGlowing = Boolean(item?.isArtifact || item?.rarity === 'legendary' || item?.rarity === 'epic' || style === 'warlocksMirror' || style === 'ashenAegis' || style === 'stormDragonShield' || style === 'towerPosEnergy');

  const primaryMat = makeGearRoughMat(ctx, style === 'stormDragonShield' ? 'chitin' : 'roughSteel', baseHex, {
    roughness: style === 'warlocksMirror' ? 0.34 : 0.62,
    metalness: style === 'stormDragonShield' ? 0.38 : 0.68,
  });
  const trimMat = makeGearRoughMat(ctx, 'agedBronze', style === 'ashenAegis' ? 0x524844 : 0xc9a85c, {
    roughness: 0.56,
    metalness: 0.66,
  });
  const darkIronMat = makeGearRoughMat(ctx, 'hammeredIron', 0x3c434d, {
    roughness: 0.68,
    metalness: 0.58,
  });
  const glowMat = makeGearRoughMat(
    ctx,
    'glowingEmber',
    style === 'ashenAegis'
      ? 0xff6a28
      : style === 'stormDragonShield'
        ? 0x7dd3fc
        : style === 'towerPosEnergy'
          ? 0xfde047
          : style === 'warlocksMirror'
            ? 0xa5f3fc
            : 0x93c5fd,
    {
      emissive:
        style === 'ashenAegis'
          ? 0xd94814
          : style === 'stormDragonShield'
            ? 0x38bdf8
            : style === 'towerPosEnergy'
              ? 0xeab308
              : 0x60a5fa,
      emissiveIntensity: isGlowing ? 0.55 : 0.15,
      roughness: 0.52,
    },
  );
  const boneMat = makeGearRoughMat(ctx, 'weatheredBone', 0xd8cdb8, { roughness: 0.88, metalness: 0.08 });

  if (style === 'buckler') {
    // Octagonal fluted forged buckler with beveled cross-ribs — ZERO round blob in center!
    const octPts: Array<[number, number]> = [];
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
      octPts.push([Math.cos(a) * 0.27, Math.sin(a) * 0.27]);
    }
    addPart(group, ctx, extrudePoly(octPts, 0.036, 0.012, 0.01), primaryMat);
    addPart(group, ctx, new THREE.BoxGeometry(0.46, 0.044, 0.056), trimMat, [0, 0, 0.012]);
    addPart(group, ctx, new THREE.BoxGeometry(0.044, 0.46, 0.056), trimMat, [0, 0, 0.012]);
    // 4 forged corner studs along rim
    for (const [sx, sy] of [[-0.16, 0.16], [0.16, 0.16], [-0.16, -0.16], [0.16, -0.16]]) {
      addPart(group, ctx, new THREE.BoxGeometry(0.042, 0.042, 0.052), darkIronMat, [sx, sy, 0.012], [0, 0, Math.PI / 4]);
    }
  } else if (style === 'warlocksMirror') {
    // Faceted Hexagonal Arcane Mirror Shield with carved silver rune frame & beveled diamond glass face
    const hexPts: Array<[number, number]> = [
      [0, 0.34],
      [0.27, 0.17],
      [0.27, -0.17],
      [0, -0.34],
      [-0.27, -0.17],
      [-0.27, 0.17],
    ];
    addPart(group, ctx, extrudePoly(hexPts, 0.042, 0.014, 0.014), darkIronMat);
    addPart(group, ctx, extrudePoly(hexPts, 0.022, 0.008, 0.006), glowMat, [0, 0, 0.02], [0, 0, 0], [0.78, 0.78, 1]);
    // 6 silver talon clamps gripping the mirror edges
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2 + Math.PI / 2;
      addPart(group, ctx, new THREE.ConeGeometry(0.042, 0.12, 4), trimMat, [Math.cos(a) * 0.25, Math.sin(a) * 0.25, 0.026], [0, 0, a - Math.PI / 2]);
    }
  } else if (style === 'shieldOfGong') {
    // Ornate Octagonal Temple Gong Shield with stepped fluted brass ledges & top hanger bar (zero center sphere!)
    const gongPts: Array<[number, number]> = [];
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 2 === 0 ? 0.36 : 0.325;
      gongPts.push([Math.cos(a) * r, Math.sin(a) * r]);
    }
    addPart(group, ctx, extrudePoly(gongPts, 0.038, 0.012, 0.012), trimMat);
    addPart(group, ctx, extrudePoly(gongPts, 0.026, 0.008, 0.008), primaryMat, [0, 0, 0.022], [0, 0, 0], [0.74, 0.74, 1]);
    // Crossed temple-bell relief bars
    addPart(group, ctx, new THREE.BoxGeometry(0.56, 0.036, 0.056), darkIronMat, [0, 0.35, 0.01]);
    addPart(group, ctx, new THREE.BoxGeometry(0.055, 0.38, 0.046), trimMat, [0, 0, 0.025], [0, 0, Math.PI / 4]);
    addPart(group, ctx, new THREE.BoxGeometry(0.055, 0.38, 0.046), trimMat, [0, 0, 0.025], [0, 0, -Math.PI / 4]);
  } else if (style === 'ashenAegis') {
    // Jagged Cathedral Obsidian Aegis with pointed gothic crown crest & glowing vertical cinder cleft
    const aegisPts: Array<[number, number]> = [
      [-0.28, 0.32],
      [-0.12, 0.44],
      [0, 0.36],
      [0.12, 0.44],
      [0.28, 0.32],
      [0.24, -0.12],
      [0, -0.46],
      [-0.24, -0.12],
    ];
    addPart(group, ctx, extrudePoly(aegisPts, 0.054, 0.015, 0.014), darkIronMat);
    // Split twin cathedral plates flanking glowing cinder vertical seam
    addPart(group, ctx, new THREE.BoxGeometry(0.16, 0.58, 0.04), primaryMat, [-0.11, 0.0, 0.026], [0, 0.14, 0.06]);
    addPart(group, ctx, new THREE.BoxGeometry(0.16, 0.58, 0.04), primaryMat, [0.11, 0.0, 0.026], [0, -0.14, -0.06]);
    addPart(group, ctx, new THREE.BoxGeometry(0.044, 0.64, 0.042), glowMat, [0, -0.02, 0.024]);
    // 3 forged iron crown spikes along top
    for (const sx of [-0.18, 0, 0.18]) {
      addPart(group, ctx, new THREE.ConeGeometry(0.036, 0.14, 4), trimMat, [sx, 0.44, 0.01]);
    }
  } else if (style === 'stormDragonShield') {
    // Layered Storm-Dragon Scale Buckler-Kite framed by twin curved bone dragon horns & jagged lightning ridge
    const drakePts: Array<[number, number]> = [
      [-0.27, 0.32],
      [0, 0.4],
      [0.27, 0.32],
      [0.28, -0.04],
      [0.14, -0.32],
      [0, -0.44],
      [-0.14, -0.32],
      [-0.28, -0.04],
    ];
    addPart(group, ctx, extrudePoly(drakePts, 0.05, 0.015, 0.014), primaryMat);
    // Overlapping layered dragon scales down face (V-chevron plates)
    for (let row = 0; row < 4; row++) {
      const wScale = 0.34 - row * 0.055;
      addPart(group, ctx, new THREE.ConeGeometry(wScale * 0.52, 0.16, 4), darkIronMat, [0, 0.2 - row * 0.16, 0.036], [0, Math.PI / 4, Math.PI]);
    }
    // Sweeping bone horns cradling upper flanks
    for (const side of [-1, 1] as const) {
      addPart(
        group,
        ctx,
        makeCurvedHornGeo(
          [[side * 0.22, 0.16, 0.02], [side * 0.34, 0.32, 0.06], [side * 0.26, 0.48, 0.1]],
          0.042,
          0.012,
        ),
        boneMat,
      );
    }
    // Jagged lightning inlay strip along central spine
    addPart(group, ctx, new THREE.BoxGeometry(0.036, 0.28, 0.038), glowMat, [0.02, 0.12, 0.042], [0, 0, -0.28]);
    addPart(group, ctx, new THREE.BoxGeometry(0.036, 0.28, 0.038), glowMat, [-0.02, -0.1, 0.042], [0, 0, 0.28]);
  } else if (style === 'towerSteel' || style === 'towerPosEnergy') {
    // Vaulted Gothic Pavise Tower Shield with tapered bottom, central ridge keel, and gothic cross ribs
    const towerPts: Array<[number, number]> = [
      [-0.24, 0.38],
      [-0.14, 0.44],
      [0.14, 0.44],
      [0.24, 0.38],
      [0.22, -0.36],
      [0, -0.44],
      [-0.22, -0.36],
    ];
    addPart(group, ctx, extrudePoly(towerPts, 0.052, 0.014, 0.012), primaryMat);
    // Raised central angular keel ridge (no center circle!)
    addPart(group, ctx, new THREE.CylinderGeometry(0.034, 0.034, 0.78, 4), trimMat, [0, 0, 0.032], [0, Math.PI / 4, 0]);
    // Reinforced iron banding straps
    addPart(group, ctx, new THREE.BoxGeometry(0.46, 0.05, 0.066), darkIronMat, [0, 0.26, 0.012]);
    addPart(group, ctx, new THREE.BoxGeometry(0.44, 0.05, 0.066), darkIronMat, [0, -0.22, 0.012]);
    if (style === 'towerPosEnergy') {
      // Sacred radiant cross bar & top sunburst prongs
      addPart(group, ctx, new THREE.BoxGeometry(0.32, 0.055, 0.056), glowMat, [0, 0.12, 0.028]);
      addPart(group, ctx, new THREE.BoxGeometry(0.055, 0.56, 0.056), glowMat, [0, 0.02, 0.028]);
    }
  } else {
    // Kite Shields (kiteSteel, kiteReflection, kiteResistance): Sculpted beveled heraldic heater/kite with angled ridge & chevron bars — ZERO center circle!
    const kitePts: Array<[number, number]> = [
      [-0.25, 0.3],
      [0, 0.36],
      [0.25, 0.3],
      [0.22, -0.05],
      [0, -0.4],
      [-0.22, -0.05],
    ];
    addPart(group, ctx, extrudePoly(kitePts, 0.044, 0.014, 0.012), primaryMat);
    // Crisp recessed inner heraldic field
    addPart(group, ctx, extrudePoly(kitePts, 0.024, 0.008, 0.006), darkIronMat, [0, 0, 0.02], [0, 0, 0], [0.78, 0.78, 1]);
    if (style === 'kiteReflection') {
      // Faceted prism diamond inlay & mirror chevrons
      addPart(group, ctx, new THREE.OctahedronGeometry(0.11, 0), glowMat, [0, 0.06, 0.036], [0, 0, 0], [0.85, 1.45, 0.35]);
      addPart(group, ctx, new THREE.BoxGeometry(0.34, 0.038, 0.052), trimMat, [0, 0.22, 0.016]);
    } else if (style === 'kiteResistance') {
      // Interlocking tri-bar warding chevron
      addPart(group, ctx, new THREE.BoxGeometry(0.24, 0.042, 0.052), trimMat, [-0.08, 0.06, 0.024], [0, 0, 0.65]);
      addPart(group, ctx, new THREE.BoxGeometry(0.24, 0.042, 0.052), trimMat, [0.08, 0.06, 0.024], [0, 0, -0.65]);
      addPart(group, ctx, new THREE.BoxGeometry(0.042, 0.44, 0.052), glowMat, [0, -0.04, 0.024]);
    } else {
      // Classic heraldic gothic ridge cross (flush vertical + horizontal bars, zero circle!)
      addPart(group, ctx, new THREE.BoxGeometry(0.044, 0.62, 0.056), trimMat, [0, -0.02, 0.02]);
      addPart(group, ctx, new THREE.BoxGeometry(0.38, 0.044, 0.056), trimMat, [0, 0.12, 0.02]);
    }
  }

  return {
    group,
    dispose: () => {
      for (const g of ctx.geos) g.dispose();
      for (const m of ctx.mats) m.dispose();
    },
  };
}

// ===========================================================================
// 3. BESPOKE 3D HEADGEAR / HELMETS (All 18 Items — Real Skull Visor, Beak Mask, Iron Cage, etc.!)
// ===========================================================================

export function buildUniqueHeadgear3D(
  item: ItemDef | null | undefined,
): DisposableGearGroup | null {
  const style = resolveHeadgearStyle(item);
  if (!style) return null;

  const group = new THREE.Group();
  const ctx: BuildCtx = { geos: [], mats: [] };
  const baseHex = parseColorHex(item?.color, 0x9aa6b4);

  const primaryMat = makeGearRoughMat(
    ctx,
    style === 'boneVisor'
      ? 'weatheredBone'
      : style === 'wizardHat' || style === 'hatPondering' || style === 'hatOfAlchemist' || style === 'hoodOfAssassin'
        ? 'roughCloth'
        : style === 'plagueMask'
          ? 'roughLeather'
          : 'roughSteel',
    baseHex,
  );
  const trimMat = makeGearRoughMat(ctx, 'agedBronze', 0xc9a85c);
  const darkIronMat = makeGearRoughMat(ctx, 'hammeredIron', 0x262a30, { roughness: 0.78 });
  const boneMat = makeGearRoughMat(ctx, 'weatheredBone', 0xe2d7c0, { roughness: 0.9, metalness: 0.05 });
  const voidMat = makeGearRoughMat(ctx, 'charredSoot', 0x0b0d10, { roughness: 0.96, metalness: 0.0 });
  const glowMat = makeGearRoughMat(
    ctx,
    'glowingEmber',
    style === 'hellfireCrown'
      ? 0xff5a20
      : style === 'crownOfMinraud'
        ? 0xbce8ff
        : style === 'helmSeeInvisible'
          ? 0x4ade80
          : 0x7dd3fc,
    {
      emissive:
        style === 'hellfireCrown'
          ? 0xd9380c
          : style === 'helmSeeInvisible'
            ? 0x22c55e
            : 0x38bdf8,
      emissiveIntensity: 0.65,
    },
  );

  if (style === 'boneVisor') {
    // OSSUARY SKULL VISOR: Grimdark medieval dark-iron bascinet with hinged carved-bone death-mask face-plate
    // Forged dark-iron cranial dome & flaring rear nape guard
    addPart(group, ctx, new THREE.SphereGeometry(0.162, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.62), darkIronMat, [0, 0.038, -0.015], [0, 0, 0], [0.96, 1.06, 1.05]);
    addPart(group, ctx, new THREE.CylinderGeometry(0.156, 0.178, 0.145, 12, 1, false, Math.PI * 0.28, Math.PI * 1.44), darkIronMat, [0, -0.038, -0.028]);
    // Central iron medial crest ridge running front-to-back over the crown
    addPart(group, ctx, new THREE.BoxGeometry(0.024, 0.048, 0.25), darkIronMat, [0, 0.188, -0.012], [-0.08, 0, 0]);
    // Riveted iron brow band fastening the bone reliquary faceplate
    addPart(group, ctx, new THREE.TorusGeometry(0.158, 0.015, 6, 16), darkIronMat, [0, 0.072, -0.008], [Math.PI / 2 + 0.06, 0, 0]);

    // Hinged pale carved-bone death-mask faceplate (faceted angular planes, no cartoonish oval sunglasses!)
    addPart(group, ctx, new THREE.CylinderGeometry(0.132, 0.104, 0.215, 8, 1, false, -Math.PI * 0.42, Math.PI * 0.84), boneMat, [0, -0.018, 0.042]);
    // Sharp overhanging bone brow & medial nasal keel
    addPart(group, ctx, new THREE.BoxGeometry(0.205, 0.036, 0.056), boneMat, [0, 0.056, 0.128], [0.16, 0, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.028, 0.11, 4), boneMat, [0, -0.004, 0.158], [0.14, Math.PI / 4, 0]);

    // Narrow recessed medieval visor eye-slits shadowed deep beneath the bone brow ridge
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.BoxGeometry(0.056, 0.016, 0.022), voidMat, [side * 0.052, 0.028, 0.148], [0, side * 0.24, side * -0.14]);
      // Sculpted angular bone zygomatic cheek flanges framing the slits
      addPart(group, ctx, new THREE.BoxGeometry(0.068, 0.052, 0.058), boneMat, [side * 0.084, -0.012, 0.118], [0.1, side * 0.34, side * -0.12]);
      // Forged iron hinge rivets on the temples
      addPart(group, ctx, new THREE.CylinderGeometry(0.018, 0.018, 0.032, 6), trimMat, [side * 0.142, 0.032, 0.052], [0, 0, Math.PI / 2]);
    }

    // Tapered bone chin/bevor plate with grim carved breathing slits instead of cartoon teeth
    addPart(group, ctx, new THREE.CylinderGeometry(0.094, 0.066, 0.092, 6, 1, false, -Math.PI * 0.4, Math.PI * 0.8), boneMat, [0, -0.112, 0.068]);
    for (const sx of [-0.038, -0.014, 0.014, 0.038]) {
      addPart(group, ctx, new THREE.BoxGeometry(0.009, 0.038, 0.018), voidMat, [sx, -0.092, 0.152 - Math.abs(sx) * 0.25]);
    }
    // Lower iron gorget rim
    addPart(group, ctx, new THREE.TorusGeometry(0.124, 0.014, 5, 14), darkIronMat, [0, -0.142, 0.008], [Math.PI / 2, 0, 0]);
  } else if (style === 'plagueMask') {
    // CARBOLIC BEAK MASK: Wide-brimmed doctor hat + dark leather cowl + iconic long curved plague beak + brass goggles!
    addPart(group, ctx, new THREE.IcosahedronGeometry(0.152, 1), primaryMat, [0, 0.01, -0.01]);
    // Wide-brimmed dark plague doctor hat perched on crown
    addPart(group, ctx, new THREE.CylinderGeometry(0.25, 0.26, 0.024, 12), darkIronMat, [0, 0.13, -0.01], [-0.08, 0, 0]);
    addPart(group, ctx, new THREE.CylinderGeometry(0.125, 0.145, 0.12, 10), primaryMat, [0, 0.19, -0.02], [-0.08, 0, 0]);
    addPart(group, ctx, new THREE.TorusGeometry(0.142, 0.016, 5, 10), trimMat, [0, 0.145, -0.01], [Math.PI / 2 - 0.08, 0, 0]);
    // Long hooked tapering leather bird beak protruding forward (+Z)
    addPart(group, ctx, new THREE.ConeGeometry(0.072, 0.25, 6), primaryMat, [0, -0.032, 0.21], [Math.PI * 0.58, 0, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.042, 0.14, 5), darkIronMat, [0, -0.088, 0.31], [Math.PI * 0.78, 0, 0]);
    // Brass-rimmed glowing green/amber glass spectacle lenses
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.TorusGeometry(0.04, 0.01, 5, 10), trimMat, [side * 0.066, 0.028, 0.138], [0, side * 0.28, 0]);
      addPart(group, ctx, new THREE.CylinderGeometry(0.036, 0.036, 0.014, 8), glowMat, [side * 0.066, 0.028, 0.135], [Math.PI / 2, 0, -side * 0.28]);
    }
  } else if (style === 'ironCageHelm') {
    // PENITENT IRON CAGE: Tall cylindrical wrought-iron barred cage enclosing head with spiked crown!
    addPart(group, ctx, new THREE.TorusGeometry(0.168, 0.018, 5, 12), darkIronMat, [0, -0.11, 0], [Math.PI / 2, 0, 0]);
    addPart(group, ctx, new THREE.TorusGeometry(0.172, 0.02, 5, 12), darkIronMat, [0, 0.03, 0], [Math.PI / 2, 0, 0]);
    addPart(group, ctx, new THREE.TorusGeometry(0.162, 0.018, 5, 12), darkIronMat, [0, 0.18, 0], [Math.PI / 2, 0, 0]);
    // 8 vertical prison bars + top converging dome bars
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      addPart(group, ctx, new THREE.CylinderGeometry(0.012, 0.012, 0.32, 5), primaryMat, [Math.cos(a) * 0.166, 0.035, Math.sin(a) * 0.166]);
      addPart(group, ctx, new THREE.ConeGeometry(0.018, 0.11, 4), trimMat, [Math.cos(a) * 0.14, 0.23, Math.sin(a) * 0.14], [Math.sin(a) * 0.2, 0, -Math.cos(a) * 0.2]);
    }
    // Top apex cage spire
    addPart(group, ctx, new THREE.ConeGeometry(0.045, 0.16, 4), darkIronMat, [0, 0.27, 0]);
  } else if (style === 'wingedGreathelm') {
    // WINGED ABBEY GREATHELM: Flat-topped cylindrical crusader helm with gilded T-visor & swept feathered side wings!
    addPart(group, ctx, new THREE.CylinderGeometry(0.152, 0.162, 0.29, 8), primaryMat, [0, 0.02, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.18, 0.026, 0.04), voidMat, [0, 0.04, 0.148]);
    addPart(group, ctx, new THREE.BoxGeometry(0.03, 0.15, 0.04), voidMat, [0, -0.02, 0.148]);
    addPart(group, ctx, new THREE.BoxGeometry(0.22, 0.032, 0.03), trimMat, [0, 0.08, 0.152]);
    // Sweeping angled feathered steel/bronze helmet wings
    const wingPts: Array<[number, number]> = [[0, 0], [0.16, 0.14], [0.24, 0.28], [0.18, 0.18], [0.22, 0.08], [0.14, 0.04], [0.16, -0.04], [0.02, -0.06]];
    for (const side of [-1, 1] as const) {
      const mapped = wingPts.map(([x, y]) => [x * side, y] as [number, number]);
      if (side < 0) mapped.reverse();
      addPart(group, ctx, extrudePoly(mapped, 0.02, 0.006, 0.005), trimMat, [side * 0.15, 0.05, 0], [0, -side * 0.35, 0]);
    }
  } else if (style === 'hornedHelm') {
    // HORNED GLADIATOR HELM: Domed iron helm with noseguard & massive sweeping curved bull horns!
    addPart(group, ctx, new THREE.SphereGeometry(0.162, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.65), primaryMat, [0, 0.02, 0]);
    addPart(group, ctx, new THREE.TorusGeometry(0.162, 0.022, 5, 10), trimMat, [0, 0.02, 0], [Math.PI / 2, 0, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.034, 0.13, 0.038), darkIronMat, [0, -0.03, 0.155]);
    for (const side of [-1, 1] as const) {
      addPart(
        group,
        ctx,
        makeCurvedHornGeo(
          [[side * 0.14, 0.07, 0.01], [side * 0.28, 0.14, 0.06], [side * 0.24, 0.28, 0.12]],
          0.044,
          0.01,
        ),
        boneMat,
      );
    }
  } else if (style === 'maskOfDragon') {
    // MASK OF THE DRAGON: Sculpted draconic snout, swept rear crest horns, flared cheek scales & glowing ember eyes!
    addPart(group, ctx, new THREE.IcosahedronGeometry(0.158, 1), primaryMat, [0, 0.03, -0.01]);
    // Tapered draconic snout
    addPart(group, ctx, new THREE.ConeGeometry(0.095, 0.22, 5), primaryMat, [0, -0.02, 0.16], [Math.PI * 0.5, 0, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.044, 0.04, 0.22), trimMat, [0, 0.06, 0.11], [0.22, 0, 0]);
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.OctahedronGeometry(0.028, 0), glowMat, [side * 0.068, 0.04, 0.138]);
      // Swept dragon horns
      addPart(
        group,
        ctx,
        makeCurvedHornGeo(
          [[side * 0.1, 0.11, -0.02], [side * 0.18, 0.22, -0.14], [side * 0.22, 0.3, -0.26]],
          0.038,
          0.008,
        ),
        trimMat,
      );
      // Cheek frill fin
      addPart(group, ctx, new THREE.ConeGeometry(0.042, 0.14, 4), trimMat, [side * 0.16, -0.02, 0.02], [0, 0, -side * 1.25]);
    }
  } else if (style === 'salletHelm') {
    // GOTHIC SALLET: Sleek swept-back tail guard, hinged pointed visor beak & horizontal eye slit!
    addPart(group, ctx, new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.6), primaryMat, [0, 0.03, 0]);
    // Elongated swept rear lobster-tail neck guard
    addPart(group, ctx, new THREE.BoxGeometry(0.24, 0.055, 0.2), primaryMat, [0, -0.05, -0.14], [0.42, 0, 0]);
    // Pointed hinged sallet visor brow
    addPart(group, ctx, new THREE.ConeGeometry(0.145, 0.18, 4), primaryMat, [0, 0.02, 0.11], [Math.PI * 0.45, Math.PI * 0.25, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.19, 0.02, 0.03), voidMat, [0, 0.025, 0.17]);
  } else if (style === 'barbuteHelm') {
    // ITALIAN BARBUTE: Tall rounded dome with deep sculpted cheek-plates forming an iconic Y/T face opening!
    addPart(group, ctx, new THREE.SphereGeometry(0.162, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), primaryMat, [0, 0.04, 0]);
    addPart(group, ctx, new THREE.CylinderGeometry(0.155, 0.165, 0.19, 8, 1, true, Math.PI * 0.28, Math.PI * 1.44), primaryMat, [0, -0.06, 0]);
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.BoxGeometry(0.085, 0.16, 0.07), primaryMat, [side * 0.095, -0.06, 0.115], [0, -side * 0.35, 0]);
    }
    addPart(group, ctx, new THREE.BoxGeometry(0.032, 0.075, 0.18), trimMat, [0, 0.18, 0]);
  } else if (style === 'kettleHelm') {
    // BRIMMED KETTLE HAT: Wide angled conical steel brim + domed kettle bowl + reinforcing band + chinstrap + crest rivet!
    addPart(group, ctx, new THREE.SphereGeometry(0.15, 10, 7, 0, Math.PI * 2, 0, Math.PI * 0.56), primaryMat, [0, 0.05, 0]);
    addPart(group, ctx, new THREE.CylinderGeometry(0.155, 0.275, 0.095, 10, 1, true), primaryMat, [0, 0.02, 0]);
    addPart(group, ctx, new THREE.TorusGeometry(0.154, 0.016, 5, 10), trimMat, [0, 0.07, 0], [Math.PI / 2, 0, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.032, 0.048, 6), trimMat, [0, 0.2, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.03, 0.02, 0.28), darkIronMat, [0, 0.14, 0]);
  } else if (style === 'helmSeeInvisible') {
    // SEER'S THIRD-EYE HELM: Sleek steel helm crowned with brow band, cheek wings & glowing emerald/cyan mystic eye-gem!
    addPart(group, ctx, new THREE.SphereGeometry(0.16, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.66), primaryMat, [0, 0.03, 0]);
    addPart(group, ctx, new THREE.TorusGeometry(0.158, 0.015, 5, 12), trimMat, [0, 0.04, 0], [Math.PI / 2, 0, 0]);
    addPart(group, ctx, new THREE.TorusGeometry(0.056, 0.014, 5, 8), trimMat, [0, 0.09, 0.155]);
    addPart(group, ctx, new THREE.OctahedronGeometry(0.044, 0), glowMat, [0, 0.09, 0.162], [0, 0, 0], [1.2, 0.85, 0.7]);
  } else if (style === 'wizardHat' || style === 'hatPondering' || style === 'hatOfAlchemist') {
    // POINTED WIZARD HAT / HAT OF PONDERING / ALCHEMIST HAT: Wide brim, lower crown, crooked bent tip, brass buckle band!
    addPart(group, ctx, new THREE.CylinderGeometry(0.28, 0.295, 0.026, 12), primaryMat, [0, 0.09, 0], [-0.08, 0, 0]);
    addPart(group, ctx, new THREE.CylinderGeometry(0.082, 0.155, 0.21, 9), primaryMat, [0, 0.19, -0.01], [-0.1, 0, 0.04]);
    addPart(group, ctx, new THREE.ConeGeometry(0.084, 0.22, 8), primaryMat, [0.022, 0.36, -0.055], [-0.34, 0, 0.16]);
    addPart(group, ctx, new THREE.TorusGeometry(0.155, 0.02, 5, 12), trimMat, [0, 0.11, 0], [Math.PI / 2 - 0.08, 0, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.062, 0.052, 0.024), trimMat, [0, 0.115, 0.162]);
    if (style === 'hatPondering') {
      // Orbiting brass celestial astrolabe rings around the spire!
      addPart(group, ctx, new THREE.TorusGeometry(0.21, 0.012, 5, 14), trimMat, [0, 0.28, -0.02], [0.5, 0.2, 0.3]);
      addPart(group, ctx, new THREE.TorusGeometry(0.17, 0.01, 5, 12), glowMat, [0, 0.32, -0.02], [-0.6, 0.4, 0.2]);
    } else if (style === 'hatOfAlchemist') {
      // Brass magnifying goggles strapped onto the hat crown + hanging potion vial!
      for (const side of [-1, 1] as const) {
        addPart(group, ctx, new THREE.TorusGeometry(0.044, 0.012, 5, 8), trimMat, [side * 0.065, 0.14, 0.145]);
        addPart(group, ctx, new THREE.CylinderGeometry(0.036, 0.036, 0.02, 8), glowMat, [side * 0.065, 0.14, 0.142], [Math.PI / 2, 0, 0]);
      }
      addPart(group, ctx, new THREE.CylinderGeometry(0.022, 0.022, 0.09, 6), glowMat, [0.22, 0.05, 0.08], [0, 0, 0.25]);
    }
  } else if (style === 'crownOfWill' || style === 'hellfireCrown' || style === 'crownOfMinraud') {
    const crownMat = style === 'hellfireCrown' ? darkIronMat : style === 'crownOfMinraud' ? glowMat : trimMat;
    addPart(group, ctx, new THREE.TorusGeometry(0.152, 0.024, 5, 12), crownMat, [0, 0.1, 0], [Math.PI / 2, 0, 0]);
    const spikeCount = style === 'hellfireCrown' ? 7 : 5;
    for (let i = 0; i < spikeCount; i++) {
      const a = (i / spikeCount) * Math.PI * 2;
      const h = i === 0 ? 0.16 : 0.11;
      addPart(group, ctx, new THREE.ConeGeometry(0.028, h, 4), crownMat, [Math.cos(a) * 0.148, 0.11 + h * 0.5, Math.sin(a) * 0.148]);
      if (style === 'hellfireCrown') {
        addPart(group, ctx, new THREE.OctahedronGeometry(0.022, 0), glowMat, [Math.cos(a) * 0.148, 0.12 + h, Math.sin(a) * 0.148]);
      }
    }
  } else if (style === 'hoodOfAssassin') {
    // ASSASSIN'S HOOD: Deep shadowed pointed cowl + brow overhang + lower face scarf mask + collar mantle!
    addPart(group, ctx, new THREE.SphereGeometry(0.175, 10, 8), primaryMat, [0, 0.02, -0.02], [0, 0, 0], [1.0, 1.06, 1.15]);
    addPart(group, ctx, new THREE.ConeGeometry(0.15, 0.24, 7), primaryMat, [0, 0.12, -0.14], [-0.85, 0, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.19, 0.095, 0.11), darkIronMat, [0, -0.07, 0.11]);
    addPart(group, ctx, new THREE.TorusGeometry(0.155, 0.032, 5, 10), primaryMat, [0, -0.12, 0], [Math.PI / 2, 0, 0]);
  } else {
    // IRON HELM: Classic nasal helmet with forged brow band & cheek guards
    addPart(group, ctx, new THREE.SphereGeometry(0.158, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.62), primaryMat, [0, 0.03, 0]);
    addPart(group, ctx, new THREE.TorusGeometry(0.158, 0.02, 5, 10), trimMat, [0, 0.03, 0], [Math.PI / 2, 0, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.03, 0.11, 0.032), trimMat, [0, -0.02, 0.156]);
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.BoxGeometry(0.04, 0.12, 0.09), primaryMat, [side * 0.145, -0.04, 0.04]);
    }
  }

  return {
    group,
    dispose: () => {
      for (const g of ctx.geos) g.dispose();
      for (const m of ctx.mats) m.dispose();
    },
  };
}

// ===========================================================================
// 4. BESPOKE 3D BODY ARMOR OVERLAY (Attaches onto Player Doll Torso & Shoulders!)
// ===========================================================================

export function buildUniqueBodyArmor3D(
  item: ItemDef | null | undefined,
): DisposableGearGroup {
  const style = resolveBodyArmorStyle(item);
  const group = new THREE.Group();
  const ctx: BuildCtx = { geos: [], mats: [] };
  const baseHex = parseColorHex(item?.color, 0x607080);

  const surfKind: RoughSurfaceKind =
    style === 'dragonScales'
      ? 'chitin'
      : style === 'trollHide' || style === 'leatherBrigandine'
        ? 'roughLeather'
        : style === 'mysticRobe' || style === 'tunic'
          ? 'roughCloth'
          : 'roughSteel';

  const mainMat = makeGearRoughMat(ctx, surfKind, baseHex);
  const trimMat = makeGearRoughMat(ctx, 'agedBronze', 0xc9a85c);
  const darkMat = makeGearRoughMat(ctx, 'hammeredIron', 0x2c323c);
  const boneMat = makeGearRoughMat(ctx, 'weatheredBone', 0xd8ccb4);
  const glowMat = makeGearRoughMat(
    ctx,
    'glowingEmber',
    style === 'abyssalPlate'
      ? 0xff5a28
      : style === 'crystalPlate'
        ? 0x93e2ff
        : style === 'faradayPlate'
          ? 0xf59e0b
          : 0x7dd3fc,
    {
      emissive:
        style === 'abyssalPlate'
          ? 0xd93814
          : style === 'crystalPlate'
            ? 0x38bdf8
            : 0x60a5fa,
      emissiveIntensity: 0.55,
    },
  );

  if (style === 'dragonScales') {
    // Overlapping sculpted dragon-scale breast plates + dorsal spine spikes + horned dragon pauldrons!
    for (let r = 0; r < 3; r++) {
      addPart(group, ctx, new THREE.ConeGeometry(0.18 - r * 0.02, 0.16, 4), mainMat, [0, 0.12 - r * 0.14, 0.125], [0, Math.PI / 4, Math.PI]);
      addPart(group, ctx, new THREE.ConeGeometry(0.055, 0.18, 4), boneMat, [0, 0.16 - r * 0.15, -0.17], [-0.9, 0, 0]);
    }
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.DodecahedronGeometry(0.125, 0), mainMat, [side * 0.28, 0.18, 0], [0, 0, -side * 0.25], [1.2, 0.85, 1.0]);
      addPart(group, ctx, new THREE.ConeGeometry(0.04, 0.18, 4), boneMat, [side * 0.34, 0.28, 0.02], [0, 0, -side * 0.72]);
    }
  } else if (style === 'crystalPlate') {
    // Faceted crystalline cuirass prisms + twin jagged crystal shoulder spires!
    addPart(group, ctx, new THREE.OctahedronGeometry(0.21, 0), mainMat, [0, 0.04, 0.05], [0, 0, 0], [1.05, 1.35, 0.75]);
    addPart(group, ctx, new THREE.OctahedronGeometry(0.08, 0), glowMat, [0, 0.06, 0.16], [0, 0, 0], [0.85, 1.4, 0.5]);
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.ConeGeometry(0.08, 0.28, 5), mainMat, [side * 0.29, 0.25, 0], [0.12, 0, -side * 0.42]);
      addPart(group, ctx, new THREE.ConeGeometry(0.045, 0.2, 5), glowMat, [side * 0.35, 0.18, 0.04], [0.22, 0, -side * 0.88]);
    }
  } else if (style === 'faradayPlate') {
    // Sleek tailored iron breastplate with twin copper coils perched on shoulders
    addPart(group, ctx, new THREE.BoxGeometry(0.36, 0.42, 0.20), mainMat, [0, 0.02, 0]);
    addPart(group, ctx, new THREE.TorusGeometry(0.08, 0.018, 5, 10), trimMat, [0, 0.06, 0.105]);
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.CylinderGeometry(0.045, 0.065, 0.22, 8), darkMat, [side * 0.24, 0.22, 0], [0, 0, -side * 0.2]);
      for (let c = 0; c < 3; c++) {
        addPart(group, ctx, new THREE.TorusGeometry(0.064, 0.013, 5, 10), trimMat, [side * (0.24 + c * 0.012), 0.16 + c * 0.06, 0], [Math.PI / 2, 0, -side * 0.2]);
      }
      addPart(group, ctx, new THREE.OctahedronGeometry(0.036, 0), glowMat, [side * 0.28, 0.35, 0]);
    }
  } else if (style === 'abyssalPlate') {
    // Sleek dark-iron hellplate with curved shoulder tusks & glowing molten chest fissure
    addPart(group, ctx, new THREE.BoxGeometry(0.37, 0.44, 0.20), darkMat, [0, 0.02, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.040, 0.32, 0.04), glowMat, [0, 0.04, 0.102]);
    addPart(group, ctx, new THREE.BoxGeometry(0.20, 0.032, 0.04), glowMat, [0, 0.1, 0.102]);
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.BoxGeometry(0.17, 0.10, 0.17), darkMat, [side * 0.24, 0.18, 0], [0, 0, -side * 0.24]);
      addPart(group, ctx, new THREE.ConeGeometry(0.038, 0.24, 4), mainMat, [side * 0.30, 0.30, 0], [0, 0, -side * 0.5]);
      addPart(group, ctx, new THREE.ConeGeometry(0.028, 0.16, 4), trimMat, [side * 0.34, 0.18, 0.04], [0.2, 0, -side * 1.1]);
    }
  } else if (style === 'gothicAbbeyPlate' || style === 'plateHeavy') {
    // Tailored fluted gothic cuirass, slim gorget, laminated pauldrons & hip tassets (flattened Z!)
    addPart(group, ctx, new THREE.CylinderGeometry(0.19, 0.145, 0.42, 10), mainMat, [0, 0.02, 0], [0, 0, 0], [0.98, 1, 0.56]);
    addPart(group, ctx, new THREE.TorusGeometry(0.125, 0.022, 5, 12), trimMat, [0, 0.23, 0], [Math.PI / 2, 0, 0], [1, 0.72, 1]);
    // Central V-ridge breast keel
    addPart(group, ctx, new THREE.BoxGeometry(0.038, 0.36, 0.045), trimMat, [0, 0.04, 0.105]);
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.SphereGeometry(0.11, 8, 6, 0, Math.PI * 2, 0, Math.PI * 0.6), mainMat, [side * 0.23, 0.17, 0], [0, 0, -side * 0.32]);
      addPart(group, ctx, new THREE.BoxGeometry(0.12, 0.15, 0.04), trimMat, [side * 0.12, -0.23, 0.092], [0.14, 0, -side * 0.12]);
    }
  } else if (style === 'astrolabeHarness') {
    // Brass clockwork harness with crossed leather baldrics & dorsal spinning brass armillary ring
    addPart(group, ctx, new THREE.BoxGeometry(0.048, 0.52, 0.19), darkMat, [0, 0.02, 0], [0, 0, 0.55]);
    addPart(group, ctx, new THREE.BoxGeometry(0.048, 0.52, 0.19), darkMat, [0, 0.02, 0], [0, 0, -0.55]);
    addPart(group, ctx, new THREE.TorusGeometry(0.11, 0.018, 5, 12), trimMat, [0, 0.04, 0.105]);
    addPart(group, ctx, new THREE.TorusGeometry(0.25, 0.018, 5, 14), trimMat, [0, 0.18, -0.14], [0.2, 0, 0]);
    addPart(group, ctx, new THREE.OctahedronGeometry(0.042, 0), glowMat, [0, 0.04, 0.115]);
  } else if (style === 'trollHide') {
    // Fitted hide mantle with layered jagged fur ruff shoulders & bone claw clasp
    addPart(group, ctx, new THREE.CylinderGeometry(0.22, 0.185, 0.18, 10), mainMat, [0, 0.18, 0], [0, 0, 0], [1.06, 1, 0.62]);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      addPart(group, ctx, new THREE.ConeGeometry(0.055, 0.14, 4), mainMat, [Math.cos(a) * 0.20, 0.08, Math.sin(a) * 0.13], [0, 0, Math.PI]);
    }
    addPart(group, ctx, new THREE.ConeGeometry(0.028, 0.12, 4), boneMat, [0, 0.16, 0.12], [0, 0, 1.4]);
  } else if (style === 'leatherBrigandine') {
    // Sleek studded brigandine vest with buckled shoulder leather & diagonal bandolier
    addPart(group, ctx, new THREE.BoxGeometry(0.32, 0.42, 0.18), mainMat, [0, 0.02, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.052, 0.52, 0.20), darkMat, [0, 0.02, 0], [0, 0, 0.48]);
    for (let r = -1; r <= 1; r++) {
      for (const sx of [-0.095, 0.095]) {
        addPart(group, ctx, new THREE.BoxGeometry(0.024, 0.024, 0.018), trimMat, [sx, r * 0.11, 0.095]);
      }
    }
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.BoxGeometry(0.14, 0.07, 0.14), darkMat, [side * 0.22, 0.18, 0], [0, 0, -side * 0.22]);
    }
  } else if (style === 'chainScale') {
    // Layered slim mail coif shoulders + scale-plate chest rows
    for (let r = 0; r < 3; r++) {
      addPart(group, ctx, new THREE.BoxGeometry(0.31 - r * 0.02, 0.085, 0.19), mainMat, [0, 0.14 - r * 0.13, 0]);
    }
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.CylinderGeometry(0.082, 0.096, 0.10, 8), trimMat, [side * 0.22, 0.17, 0], [0, 0, -side * 0.35]);
    }
  } else if (style === 'mysticRobe') {
    // Tailored arcane vestments + high flared collar + slender gilded front stole + luminous chest sigil
    addPart(group, ctx, new THREE.CylinderGeometry(0.155, 0.195, 0.46, 12), mainMat, [0, 0.0, 0], [0, 0, 0], [0.98, 1, 0.56]);
    addPart(group, ctx, new THREE.CylinderGeometry(0.20, 0.125, 0.20, 10, 1, true, Math.PI * 0.35, Math.PI * 1.3), mainMat, [0, 0.28, -0.015], [0, 0, 0], [1, 1, 0.72]);
    addPart(group, ctx, new THREE.BoxGeometry(0.085, 0.46, 0.022), trimMat, [0, 0.0, 0.098]);
    addPart(group, ctx, new THREE.TorusGeometry(0.148, 0.026, 5, 12), mainMat, [0, 0.19, 0], [Math.PI / 2, 0, 0], [1, 0.68, 1]);
    addPart(group, ctx, new THREE.OctahedronGeometry(0.042, 0), glowMat, [0, 0.1, 0.112]);
  } else {
    // Subtle slim traveler tunic / shroud hugging the flattened torso with fine yoke trim
    addPart(group, ctx, new THREE.CylinderGeometry(0.16, 0.172, 0.42, 12), mainMat, [0, 0.01, 0], [0, 0, 0], [0.96, 1, 0.56]);
    addPart(group, ctx, new THREE.BoxGeometry(0.32, 0.058, 0.195), darkMat, [0, -0.1, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.058, 0.062, 0.03), trimMat, [0, -0.1, 0.104]);
    addPart(group, ctx, new THREE.TorusGeometry(0.138, 0.022, 5, 12), trimMat, [0, 0.2, 0], [Math.PI / 2, 0, 0], [1, 0.68, 1]);
  }

  return {
    group,
    dispose: () => {
      for (const g of ctx.geos) g.dispose();
      for (const m of ctx.mats) m.dispose();
    },
  };
}

// ===========================================================================
// 5. BESPOKE 3D WEAPONS (Iconic Sculpted Silhouettes — All Rough-Textured!)
// Grip centered near (0, 0, 0), blade/head extends along +Y
// ===========================================================================

export function buildUniqueWeapon3D(item: ItemDef | null | undefined): DisposableGearGroup {
  const sculpt = resolveWeaponSculptId(item);
  const group = new THREE.Group();
  const ctx: BuildCtx = { geos: [], mats: [] };

  const primaryHex = parseColorHex(item?.color, 0xb8c4d4);
  const isArtifact = Boolean(item?.isArtifact || item?.rarity === 'legendary' || item?.rarity === 'epic');

  const bladeMat = makeGearRoughMat(
    ctx,
    sculpt === 'jawblade' ? 'weatheredBone' : sculpt === 'spikedClub' || sculpt === 'quarterstaff' ? 'roughWood' : 'roughSteel',
    primaryHex,
    {
      roughness: sculpt === 'obsidianAxe' ? 0.42 : 0.56,
      metalness: sculpt === 'jawblade' || sculpt === 'spikedClub' ? 0.1 : 0.72,
    },
  );
  const darkMetalMat = makeGearRoughMat(ctx, 'hammeredIron', 0x3b424d, { roughness: 0.68, metalness: 0.6 });
  const accentMat = makeGearRoughMat(ctx, 'agedBronze', isArtifact ? 0xd8b45c : 0xa6894e, { roughness: 0.54, metalness: 0.68 });
  const haftMat = makeGearRoughMat(ctx, 'roughWood', 0x66452b, { roughness: 0.9, metalness: 0.05 });
  const leatherMat = makeGearRoughMat(ctx, 'roughLeather', 0x4a3426, { roughness: 0.92, metalness: 0.04 });
  const boneMat = makeGearRoughMat(ctx, 'weatheredBone', 0xe2d6be, { roughness: 0.88, metalness: 0.06 });
  const glowMat = makeGearRoughMat(
    ctx,
    'glowingEmber',
    sculpt === 'frostbiteAxe' || sculpt === 'arcBlade'
      ? 0x7dd3fc
      : sculpt === 'voidReaver'
        ? 0xc084fc
        : sculpt === 'serpentStaff'
          ? 0x4ade80
          : 0xff8a38,
    {
      emissive:
        sculpt === 'frostbiteAxe' || sculpt === 'arcBlade'
          ? 0x38bdf8
          : sculpt === 'voidReaver'
            ? 0x9333ea
            : sculpt === 'serpentStaff'
              ? 0x22c55e
              : 0xd94814,
      emissiveIntensity: 0.65,
    },
  );

  // Common pommel + leather grip helper
  const addGrip = (len = 0.24, yOffset = -0.02) => {
    addPart(group, ctx, new THREE.CylinderGeometry(0.025, 0.03, len, 7), leatherMat, [0, yOffset, 0]);
    addPart(group, ctx, new THREE.OctahedronGeometry(0.042, 0), accentMat, [0, yOffset - len * 0.54, 0]);
  };

  if (sculpt === 'wavyKris') {
    // GENUINE SERPENTINE WAVY KRIS: Angled carved pistol-grip hilt, asymmetric flared ganja bolster,
    // and true sinusoidal S-curved multi-wave flame blade snaking all the way to a needle tip!
    addPart(group, ctx, new THREE.CylinderGeometry(0.025, 0.032, 0.16, 7), haftMat, [-0.015, -0.05, 0], [0, 0, -0.26]);
    addPart(group, ctx, new THREE.DodecahedronGeometry(0.044, 0), boneMat, [-0.04, -0.14, 0], [0, 0, -0.45], [1.15, 0.9, 0.85]);
    // Ornate ringed mendak collar + asymmetric flared ganja base guard
    addPart(group, ctx, new THREE.TorusGeometry(0.042, 0.014, 5, 10), accentMat, [0, 0.045, 0], [Math.PI / 2, 0, 0]);
    const ganjaPts: Array<[number, number]> = [
      [-0.095, 0.0],
      [0.075, 0.01],
      [0.115, 0.065],
      [0.042, 0.095],
      [-0.048, 0.09],
      [-0.085, 0.05],
    ];
    addPart(group, ctx, extrudePoly(ganjaPts, 0.024, 0.006, 0.006), accentMat, [0, 0.055, 0]);

    // True serpentine 5-luk sinusoidal wavy blade profile (both edges oscillate smoothly!)
    const krisRight: Array<[number, number]> = [];
    const krisLeft: Array<[number, number]> = [];
    const steps = 18;
    const bladeLen = 0.64;
    for (let i = 0; i <= steps; i++) {
      const t = i / steps;
      const y = t * bladeLen;
      const halfW = 0.046 * (1 - t * 0.82);
      const centerX = Math.sin(t * Math.PI * 5.0) * (0.044 * (1 - t * 0.28));
      krisRight.push([centerX + halfW, y]);
      krisLeft.push([centerX - halfW, y]);
    }
    const krisPts: Array<[number, number]> = [
      ...krisRight,
      [0, bladeLen + 0.055],
      ...krisLeft.reverse(),
    ];
    addPart(group, ctx, extrudePoly(krisPts, 0.014, 0.004, 0.004), bladeMat, [0, 0.135, 0]);

    // Serpentine venom / ritual fuller spine following the exact wave centerline
    const venomMat = makeGearRoughMat(ctx, 'glowingEmber', 0x4ade80, {
      emissive: 0x22c55e,
      emissiveIntensity: 0.72,
    });
    const spinePts: Array<[number, number, number]> = [];
    for (let i = 0; i <= 10; i++) {
      const t = i / 10;
      spinePts.push([
        Math.sin(t * Math.PI * 5.0) * (0.042 * (1 - t * 0.28)),
        0.15 + t * (bladeLen - 0.06),
        0,
      ]);
    }
    addPart(group, ctx, makeCurvedHornGeo(spinePts, 0.011, 0.005, 16, 5), venomMat);
  } else if (sculpt === 'kukri') {
    // FORWARD-CURVED KUKRI / QUICK BLADE: Deep recurved forward-angled belly & notched choil!
    addGrip(0.2, -0.02);
    addPart(group, ctx, new THREE.CylinderGeometry(0.044, 0.036, 0.04, 8), accentMat, [0, 0.09, 0]);
    const kukriPts: Array<[number, number]> = [
      [-0.022, 0.0],
      [0.028, 0.0],
      [0.034, 0.14],
      [0.095, 0.34],
      [0.125, 0.52],
      [0.055, 0.62],
      [0.005, 0.42],
      [-0.025, 0.18],
    ];
    addPart(group, ctx, extrudePoly(kukriPts, 0.014, 0.004, 0.004), bladeMat, [-0.02, 0.11, 0]);
    addPart(group, ctx, new THREE.OctahedronGeometry(0.028, 0), glowMat, [0.02, 0.14, 0]);
  } else if (sculpt === 'demonBlade') {
    // INFERNAL DEMON BLADE: Swept hooked hell-horn guard, jagged serrated spine & glowing molten core!
    addGrip(0.26, -0.03);
    for (const side of [-1, 1] as const) {
      addPart(
        group,
        ctx,
        makeCurvedHornGeo([[0, 0.1, 0], [side * 0.12, 0.15, 0], [side * 0.19, 0.28, 0.02]], 0.026, 0.01),
        darkMetalMat,
      );
    }
    const demonPts: Array<[number, number]> = [
      [-0.042, 0.0],
      [0.045, 0.0],
      [0.055, 0.22],
      [0.082, 0.32],
      [0.052, 0.46],
      [0.09, 0.64],
      [0.048, 0.8],
      [0.0, 0.98],
      [-0.052, 0.72],
      [-0.038, 0.36],
    ];
    addPart(group, ctx, extrudePoly(demonPts, 0.018, 0.005, 0.005), bladeMat, [0, 0.12, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.024, 0.66, 0.026), glowMat, [0, 0.52, 0]);
  } else if (sculpt === 'doubleSword' || sculpt === 'tripleSword') {
    addGrip(0.28, -0.04);
    addPart(group, ctx, new THREE.BoxGeometry(0.32, 0.048, 0.075), accentMat, [0, 0.11, 0]);
    const offsets = sculpt === 'tripleSword' ? [-0.085, 0, 0.085] : [-0.055, 0.055];
    const bladeLen = sculpt === 'tripleSword' ? 0.96 : 0.88;
    for (const bx of offsets) {
      const h = bx === 0 ? bladeLen * 1.1 : bladeLen;
      addPart(group, ctx, new THREE.BoxGeometry(0.044, h, 0.022), bladeMat, [bx, 0.14 + h * 0.5, 0]);
      addPart(group, ctx, new THREE.ConeGeometry(0.032, 0.14, 4), bladeMat, [bx, 0.14 + h + 0.07, 0], [0, Math.PI / 4, 0]);
    }
  } else if (sculpt === 'katana') {
    // Curved Katana with braided tsuka, circular bronze tsuba guard, and curved single-edged blade!
    addGrip(0.3, -0.05);
    addPart(group, ctx, new THREE.CylinderGeometry(0.088, 0.088, 0.018, 12), accentMat, [0, 0.11, 0]);
    const katanaPts: Array<[number, number]> = [
      [-0.022, 0],
      [0.024, 0],
      [0.032, 0.45],
      [0.058, 0.88],
      [0.088, 1.08],
      [0.048, 1.0],
      [0.008, 0.5],
    ];
    addPart(group, ctx, extrudePoly(katanaPts, 0.014, 0.004, 0.004), bladeMat, [-0.02, 0.12, 0]);
  } else if (sculpt === 'flamberge') {
    // BOLD UNDULATING FLAME-BLADED FLAMBERGE with horned parrying lugs & deep flame waves!
    addGrip(0.32, -0.05);
    addPart(group, ctx, new THREE.BoxGeometry(0.38, 0.046, 0.064), accentMat, [0, 0.12, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.24, 0.036, 0.042), darkMetalMat, [0, 0.34, 0]);
    const fRight: Array<[number, number]> = [];
    const fLeft: Array<[number, number]> = [];
    const fSteps = 20;
    const fLen = 1.06;
    for (let i = 0; i <= fSteps; i++) {
      const t = i / fSteps;
      const y = t * fLen;
      const halfW = 0.052 * (1 - t * 0.55);
      const wave = Math.sin(t * Math.PI * 7.0) * 0.034;
      fRight.push([wave + halfW, y]);
      fLeft.push([wave - halfW, y]);
    }
    const wavePts: Array<[number, number]> = [...fRight, [0, fLen + 0.11], ...fLeft.reverse()];
    addPart(group, ctx, extrudePoly(wavePts, 0.018, 0.005, 0.005), bladeMat, [0, 0.13, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.022, 0.82, 0.026), glowMat, [0, 0.58, 0]);
  } else if (sculpt === 'bladeOfCutTime') {
    // BLADE OF CUT TIME: Clockwork gear-toothed spine & hourglass hilt!
    addGrip(0.26, -0.03);
    addPart(group, ctx, new THREE.TorusGeometry(0.095, 0.02, 5, 10), accentMat, [0, 0.14, 0]);
    addPart(group, ctx, new THREE.OctahedronGeometry(0.048, 0), glowMat, [0, 0.14, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.072, 0.88, 0.024), bladeMat, [0.01, 0.62, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.05, 0.18, 4), bladeMat, [0.01, 1.14, 0], [0, Math.PI / 4, 0]);
    // Clockwork gear teeth notched along back spine
    for (let i = 0; i < 6; i++) {
      addPart(group, ctx, new THREE.BoxGeometry(0.055, 0.055, 0.028), accentMat, [-0.045, 0.28 + i * 0.12, 0]);
    }
  } else if (sculpt === 'jawblade') {
    // CINDERWYRM JAWBLADE: Curved serrated dragon jawbone studded with jagged ivory fangs!
    addGrip(0.26, -0.04);
    addPart(group, ctx, new THREE.DodecahedronGeometry(0.08, 0), darkMetalMat, [0, 0.12, 0]);
    const jawPts: Array<[number, number]> = [
      [-0.04, 0], [0.06, 0], [0.09, 0.36], [0.07, 0.72], [0.02, 0.96], [-0.07, 0.82], [-0.08, 0.42],
    ];
    addPart(group, ctx, extrudePoly(jawPts, 0.042, 0.012, 0.01), boneMat, [0, 0.14, 0]);
    // Serrated fangs protruding along the biting edge
    for (let f = 0; f < 5; f++) {
      addPart(group, ctx, new THREE.ConeGeometry(0.028, 0.12 - f * 0.01, 4), glowMat, [0.095 - f * 0.01, 0.28 + f * 0.14, 0], [0, 0, -Math.PI * 0.46]);
    }
  } else if (sculpt === 'voidReaver') {
    // SARXOLITH VOID REAVER: Split twin-pronged obsidian void cleaver cradling a levitating crystal!
    addGrip(0.32, -0.05);
    addPart(group, ctx, new THREE.BoxGeometry(0.3, 0.05, 0.07), darkMetalMat, [0, 0.12, 0]);
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.BoxGeometry(0.05, 0.96, 0.024), darkMetalMat, [side * 0.075, 0.62, 0], [0, 0, -side * 0.04]);
      addPart(group, ctx, new THREE.ConeGeometry(0.044, 0.2, 4), bladeMat, [side * 0.052, 1.18, 0], [0, Math.PI / 4, -side * 0.12]);
    }
    addPart(group, ctx, new THREE.OctahedronGeometry(0.068, 0), glowMat, [0, 0.52, 0], [0, 0, 0], [0.7, 1.8, 0.7]);
  } else if (sculpt === 'singingSword') {
    // SINGING SWORD: Golden lyre-curved crossguard & resonant tuning-fork fuller blade!
    addGrip(0.24, -0.02);
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, makeCurvedHornGeo([[0, 0.1, 0], [side * 0.14, 0.14, 0], [side * 0.16, 0.28, 0]], 0.024, 0.014), accentMat);
    }
    addPart(group, ctx, new THREE.BoxGeometry(0.072, 0.88, 0.02), bladeMat, [0, 0.56, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.05, 0.18, 4), bladeMat, [0, 1.09, 0], [0, Math.PI / 4, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.02, 0.62, 0.026), glowMat, [0, 0.54, 0]);
  } else if (sculpt === 'arcBlade') {
    // ARC BLADE: Forked lightning-prong saber with crackling copper capacitor guard!
    addGrip(0.24, -0.02);
    addPart(group, ctx, new THREE.CylinderGeometry(0.052, 0.052, 0.12, 8), accentMat, [0, 0.12, 0], [0, 0, Math.PI / 2]);
    addPart(group, ctx, new THREE.BoxGeometry(0.064, 0.72, 0.02), bladeMat, [0, 0.5, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.036, 0.34, 4), glowMat, [-0.048, 0.96, 0], [0, 0, 0.2]);
    addPart(group, ctx, new THREE.ConeGeometry(0.036, 0.34, 4), glowMat, [0.048, 0.96, 0], [0, 0, -0.2]);
  } else if (sculpt === 'eudemonBlade') {
    // EUDEMON BLADE: Swept golden angel-wing crossguard & broad sacred radiant blade!
    addGrip(0.26, -0.02);
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, new THREE.ConeGeometry(0.052, 0.24, 4), accentMat, [side * 0.14, 0.16, 0], [0, 0, -side * 1.15]);
    }
    addPart(group, ctx, new THREE.BoxGeometry(0.095, 0.86, 0.026), bladeMat, [0, 0.56, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.068, 0.2, 4), bladeMat, [0, 1.08, 0], [0, Math.PI / 4, 0]);
    addPart(group, ctx, new THREE.OctahedronGeometry(0.052, 0), glowMat, [0, 0.14, 0.03]);
  } else if (sculpt === 'gearHalberd') {
    // CALENDAR ENGINE HALBERD: Tall shaft crowned by a half-cogwheel bronze axe blade + spear spike + back beak!
    addPart(group, ctx, new THREE.CylinderGeometry(0.028, 0.032, 1.48, 7), haftMat, [0, 0.42, 0]);
    addPart(group, ctx, new THREE.TorusGeometry(0.16, 0.032, 5, 10, Math.PI), accentMat, [0.04, 0.96, 0], [0, 0, -Math.PI / 2]);
    for (let t = 0; t < 4; t++) {
      const a = -Math.PI * 0.4 + t * 0.84;
      addPart(group, ctx, new THREE.BoxGeometry(0.055, 0.055, 0.035), bladeMat, [0.04 + Math.cos(a) * 0.19, 0.96 + Math.sin(a) * 0.19, 0], [0, 0, a]);
    }
    addPart(group, ctx, new THREE.ConeGeometry(0.052, 0.34, 4), bladeMat, [0, 1.32, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.04, 0.22, 4), darkMetalMat, [-0.14, 0.98, 0], [0, 0, Math.PI * 0.58]);
  } else if (sculpt === 'obsidianAxe' || sculpt === 'frostbiteAxe' || sculpt === 'greatAxe' || sculpt === 'handAxe') {
    const isTwoH = sculpt !== 'handAxe';
    const shaftLen = isTwoH ? 1.18 : 0.72;
    addPart(group, ctx, new THREE.CylinderGeometry(0.028, 0.032, shaftLen, 7), haftMat, [0, shaftLen * 0.34, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.095, 0.16, 0.095), accentMat, [0, shaftLen * 0.68, 0]);
    const headPts: Array<[number, number]> =
      sculpt === 'obsidianAxe'
        ? [[0, 0.06], [0.22, 0.26], [0.32, 0.1], [0.24, 0], [0.32, -0.14], [0.18, -0.26], [0, -0.06]]
        : [[0, 0.07], [0.24, 0.22], [0.28, 0], [0.24, -0.22], [0, -0.07]];
    const bMat = sculpt === 'frostbiteAxe' ? glowMat : bladeMat;
    addPart(group, ctx, extrudePoly(headPts, 0.026, 0.008, 0.008), bMat, [0.03, shaftLen * 0.68, 0]);
    if (isTwoH) {
      const mirrorPts = headPts.map(([x, y]) => [-x, y] as [number, number]).reverse();
      addPart(group, ctx, extrudePoly(mirrorPts, 0.026, 0.008, 0.008), bMat, [-0.03, shaftLen * 0.68, 0]);
    } else {
      addPart(group, ctx, new THREE.ConeGeometry(0.04, 0.14, 4), darkMetalMat, [-0.09, shaftLen * 0.68, 0], [0, 0, Math.PI / 2]);
    }
    addPart(group, ctx, new THREE.ConeGeometry(0.044, 0.2, 4), accentMat, [0, shaftLen * 0.86, 0]);
  } else if (sculpt === 'demonicScythe') {
    // DEMONIC / ASH REAPER SCYTHE: Curved gnarled shaft + socket collar + sweeping crescent reaper blade!
    addPart(group, ctx, new THREE.CylinderGeometry(0.028, 0.032, 1.44, 7), darkMetalMat, [0, 0.42, 0]);
    addPart(group, ctx, new THREE.CylinderGeometry(0.038, 0.038, 0.24, 7), leatherMat, [0, 0.14, 0]);
    addPart(group, ctx, new THREE.CylinderGeometry(0.044, 0.036, 0.14, 7), accentMat, [0, 1.06, 0]);
    const scythePts: Array<[number, number]> = [
      [0, 0.06], [0.26, 0.08], [0.54, -0.04], [0.68, -0.28], [0.46, -0.12], [0.2, -0.04], [0, -0.05],
    ];
    addPart(group, ctx, extrudePoly(scythePts, 0.02, 0.006, 0.006), bladeMat, [0, 1.08, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.032, 0.16, 4), darkMetalMat, [-0.09, 1.12, 0], [0, 0, Math.PI * 0.45]);
    addPart(group, ctx, new THREE.OctahedronGeometry(0.06, 0), glowMat, [0, 1.12, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.03, 0.14, 6), darkMetalMat, [0, -0.34, 0], [Math.PI, 0, 0]);
  } else if (sculpt === 'coiledWhip') {
    // REAL COILED WHIP / DEMON WHIP / SACRED SCOURGE (Multi-tailed braided whip cords, NOT a rigid flail!)
    addGrip(0.26, 0);
    addPart(group, ctx, new THREE.CylinderGeometry(0.036, 0.032, 0.06, 7), accentMat, [0, 0.15, 0]);
    const tails = item?.id === 'sacredScourge' ? 3 : 1;
    for (let t = 0; t < tails; t++) {
      const spread = (t - (tails - 1) * 0.5) * 0.12;
      addPart(
        group,
        ctx,
        makeCurvedHornGeo(
          [
            [0, 0.17, 0],
            [spread * 0.8 + 0.08, 0.42, 0.08],
            [spread - 0.06, 0.72, -0.04],
            [spread * 1.4 + 0.14, 0.98, 0.1],
            [spread * 1.6 + 0.24, 0.86, 0.16],
          ],
          0.022,
          0.006,
          14,
          6,
        ),
        item?.id === 'demonWhipElec' ? glowMat : leatherMat,
      );
    }
  } else if (sculpt === 'spikedClub') {
    // SPIKED WOODEN CLUB: Heavy gnarled tapered timber cudgel studded with forged iron spikes!
    addPart(group, ctx, new THREE.CylinderGeometry(0.085, 0.032, 0.94, 8), haftMat, [0, 0.34, 0]);
    addPart(group, ctx, new THREE.TorusGeometry(0.075, 0.016, 5, 8), darkMetalMat, [0, 0.62, 0], [Math.PI / 2, 0, 0]);
    for (let row = 0; row < 3; row++) {
      const sy = 0.48 + row * 0.14;
      const rad = 0.068 + row * 0.008;
      for (let k = 0; k < 5; k++) {
        const a = (k / 5) * Math.PI * 2 + row * 0.6;
        addPart(group, ctx, new THREE.ConeGeometry(0.022, 0.095, 4), darkMetalMat, [Math.cos(a) * rad, sy, Math.sin(a) * rad], [Math.sin(a) * 1.45, 0, -Math.cos(a) * 1.45]);
      }
    }
  } else if (sculpt === 'executionerAxe') {
    // EXECUTIONER'S CLEAVER AXE: Massive elongated crescent beard-blade with double forged collar & top spike!
    addPart(group, ctx, new THREE.CylinderGeometry(0.028, 0.034, 1.24, 7), haftMat, [0, 0.38, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.11, 0.24, 0.11), darkMetalMat, [0, 0.78, 0]);
    const execPts: Array<[number, number]> = [
      [0.0, 0.14],
      [0.18, 0.32],
      [0.32, 0.18],
      [0.36, -0.06],
      [0.28, -0.34],
      [0.12, -0.44],
      [0.04, -0.18],
      [0.0, -0.1],
    ];
    addPart(group, ctx, extrudePoly(execPts, 0.024, 0.007, 0.007), bladeMat, [0.03, 0.78, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.042, 0.24, 4), accentMat, [0, 1.06, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.038, 0.16, 4), darkMetalMat, [-0.11, 0.78, 0], [0, 0, Math.PI / 2]);
  } else if (sculpt === 'lajatang') {
    // LAJATANG / TWIN CRESCENT POLEBLADE: Twin opposing crescent steel moon-blades at BOTH ends!
    addPart(group, ctx, new THREE.CylinderGeometry(0.026, 0.026, 1.18, 8), darkMetalMat, [0, 0.36, 0]);
    addPart(group, ctx, new THREE.CylinderGeometry(0.032, 0.032, 0.34, 8), leatherMat, [0, 0.36, 0]);
    const crescentPts: Array<[number, number]> = [
      [-0.14, 0.02],
      [0.0, 0.08],
      [0.14, 0.02],
      [0.2, 0.2],
      [0.08, 0.14],
      [0.0, 0.24],
      [-0.08, 0.14],
      [-0.2, 0.2],
    ];
    addPart(group, ctx, extrudePoly(crescentPts, 0.018, 0.005, 0.005), bladeMat, [0, 0.92, 0]);
    addPart(group, ctx, extrudePoly(crescentPts, 0.018, 0.005, 0.005), bladeMat, [0, -0.2, 0], [0, 0, Math.PI]);
  } else if (sculpt === 'morningstar') {
    // SPIKED MORNINGSTAR / EVENINGSTAR: Heavy spiked iron orb bristling with 14 radial armor-piercing spikes!
    addPart(group, ctx, new THREE.CylinderGeometry(0.026, 0.032, 0.76, 7), haftMat, [0, 0.24, 0]);
    addPart(group, ctx, new THREE.CylinderGeometry(0.044, 0.036, 0.14, 8), accentMat, [0, 0.6, 0]);
    addPart(group, ctx, new THREE.DodecahedronGeometry(0.13, 1), bladeMat, [0, 0.74, 0]);
    const dirs: Array<[number, number, number]> = [
      [0, 1, 0],
      [1, 0, 0], [-1, 0, 0], [0, 0, 1], [0, 0, -1],
      [0.7, 0.7, 0], [-0.7, 0.7, 0], [0, 0.7, 0.7], [0, 0.7, -0.7],
      [0.7, -0.5, 0.5], [-0.7, -0.5, 0.5], [0.7, -0.5, -0.5], [-0.7, -0.5, -0.5],
    ];
    for (const [dx, dy, dz] of dirs) {
      const v = new THREE.Vector3(dx, dy, dz).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v);
      const e = new THREE.Euler().setFromQuaternion(q);
      addPart(group, ctx, new THREE.ConeGeometry(0.024, 0.11, 4), accentMat, [v.x * 0.145, 0.74 + v.y * 0.145, v.z * 0.145], [e.x, e.y, e.z]);
    }
  } else if (sculpt === 'warPick') {
    // ARMOR-PIERCING WAR-PICK / LUCERNE HAMMER: Curved needle beak + 4-prong striking hammer + spear finial!
    addPart(group, ctx, new THREE.CylinderGeometry(0.026, 0.032, 1.04, 7), haftMat, [0, 0.36, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.11, 0.14, 0.11), darkMetalMat, [0, 0.84, 0]);
    addPart(group, ctx, makeCurvedHornGeo([[0.04, 0.86, 0], [0.22, 0.84, 0], [0.36, 0.72, 0]], 0.038, 0.008), bladeMat);
    addPart(group, ctx, new THREE.BoxGeometry(0.16, 0.12, 0.12), accentMat, [-0.12, 0.84, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.036, 0.24, 4), bladeMat, [0, 1.02, 0]);
  } else if (sculpt === 'warhammer') {
    // HEAVY WARHAMMER / MAUL: Massive chamfered iron hammer head + forged rear armor-piercing beak!
    addPart(group, ctx, new THREE.CylinderGeometry(0.03, 0.034, 1.06, 7), haftMat, [0, 0.36, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.32, 0.18, 0.18), bladeMat, [0.02, 0.84, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.06, 0.22, 0.22), accentMat, [0.18, 0.84, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.06, 0.2, 4), darkMetalMat, [-0.22, 0.84, 0], [0, 0, Math.PI / 2]);
    addPart(group, ctx, new THREE.ConeGeometry(0.044, 0.16, 4), accentMat, [0, 1.0, 0]);
  } else if (sculpt === 'skullStaff' || sculpt === 'astrolabeStaff' || sculpt === 'serpentStaff' || sculpt === 'brazierStaff' || sculpt === 'quarterstaff') {
    addPart(group, ctx, new THREE.CylinderGeometry(0.026, 0.032, 1.42, 7), haftMat, [0, 0.42, 0]);
    addPart(group, ctx, new THREE.TorusGeometry(0.044, 0.014, 5, 8), accentMat, [0, 1.04, 0], [Math.PI / 2, 0, 0]);
    if (sculpt === 'skullStaff') {
      // Sculpted skull finial perched atop necrotic staff
      addPart(group, ctx, new THREE.IcosahedronGeometry(0.105, 1), boneMat, [0, 1.2, 0]);
      addPart(group, ctx, new THREE.BoxGeometry(0.11, 0.06, 0.09), boneMat, [0, 1.11, 0.04]);
      addPart(group, ctx, new THREE.OctahedronGeometry(0.024, 0), glowMat, [-0.04, 1.21, 0.09]);
      addPart(group, ctx, new THREE.OctahedronGeometry(0.024, 0), glowMat, [0.04, 1.21, 0.09]);
    } else if (sculpt === 'astrolabeStaff') {
      // Multi-ring bronze armillary sphere finial
      addPart(group, ctx, new THREE.TorusGeometry(0.15, 0.016, 5, 12), accentMat, [0, 1.22, 0], [0.3, 0, 0]);
      addPart(group, ctx, new THREE.TorusGeometry(0.12, 0.014, 5, 10), darkMetalMat, [0, 1.22, 0], [-0.5, 0.8, 0]);
      addPart(group, ctx, new THREE.OctahedronGeometry(0.056, 0), glowMat, [0, 1.22, 0]);
    } else if (sculpt === 'serpentStaff') {
      // Twin coiled bronze serpents rising up the staff head!
      for (const side of [-1, 1] as const) {
        addPart(
          group,
          ctx,
          makeCurvedHornGeo(
            [[0, 0.72, 0], [side * 0.09, 0.92, 0.04], [-side * 0.08, 1.12, -0.04], [side * 0.1, 1.28, 0.05]],
            0.026,
            0.016,
          ),
          glowMat,
        );
      }
      addPart(group, ctx, new THREE.OctahedronGeometry(0.055, 0), accentMat, [0, 1.22, 0]);
    } else if (sculpt === 'brazierStaff') {
      // 4-prong iron brazier basket cradling a glowing elemental crystal!
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        addPart(group, ctx, new THREE.BoxGeometry(0.022, 0.24, 0.022), darkMetalMat, [Math.cos(a) * 0.08, 1.18, Math.sin(a) * 0.08], [Math.sin(a) * 0.28, 0, -Math.cos(a) * 0.28]);
      }
      addPart(group, ctx, new THREE.OctahedronGeometry(0.082, 0), glowMat, [0, 1.22, 0]);
    } else {
      // Iron-shod quarterstaff caps
      addPart(group, ctx, new THREE.CylinderGeometry(0.036, 0.036, 0.16, 7), darkMetalMat, [0, 1.12, 0]);
      addPart(group, ctx, new THREE.CylinderGeometry(0.036, 0.036, 0.16, 7), darkMetalMat, [0, -0.26, 0]);
    }
  } else if (sculpt === 'slingCord') {
    // REAL LEATHER CORD SLING with woven pouch & loaded stone (NOT a bow!)
    addPart(group, ctx, new THREE.BoxGeometry(0.11, 0.042, 0.13), leatherMat, [0, 0.26, 0.12]);
    addPart(group, ctx, new THREE.DodecahedronGeometry(0.052, 0), darkMetalMat, [0, 0.29, 0.12]);
    for (const side of [-1, 1] as const) {
      addPart(group, ctx, makeCurvedHornGeo([[0, 0, 0], [side * 0.09, 0.14, 0.04], [side * 0.05, 0.26, 0.12]], 0.012, 0.01), haftMat);
    }
  } else if (sculpt === 'siegeArbalest' || sculpt === 'handCannon') {
    addPart(group, ctx, new THREE.BoxGeometry(0.09, 0.1, 0.66), haftMat, [0, 0.05, 0.18]);
    if (sculpt === 'handCannon') {
      // Heavy banded bronze & iron hand cannon barrel!
      addPart(group, ctx, new THREE.CylinderGeometry(0.072, 0.058, 0.68, 8), darkMetalMat, [0, 0.11, 0.3], [Math.PI / 2, 0, 0]);
      addPart(group, ctx, new THREE.TorusGeometry(0.076, 0.018, 5, 10), accentMat, [0, 0.11, 0.62]);
      addPart(group, ctx, new THREE.TorusGeometry(0.068, 0.015, 5, 10), accentMat, [0, 0.11, 0.3]);
      addPart(group, ctx, new THREE.OctahedronGeometry(0.045, 0), glowMat, [0, 0.11, 0.64]);
    } else {
      // Heavy steel siege prod bow + windlass crank + full nocked bolt with fletching!
      addPart(group, ctx, new THREE.BoxGeometry(0.76, 0.048, 0.066), bladeMat, [0, 0.09, 0.44]);
      addPart(group, ctx, new THREE.CylinderGeometry(0.008, 0.008, 0.7, 4), accentMat, [0, 0.1, 0.28], [0, 0, Math.PI / 2]);
      addPart(group, ctx, new THREE.CylinderGeometry(0.011, 0.011, 0.46, 5), haftMat, [0, 0.125, 0.3], [Math.PI / 2, 0, 0]);
      addPart(group, ctx, new THREE.ConeGeometry(0.03, 0.14, 4), bladeMat, [0, 0.125, 0.56], [Math.PI / 2, 0, 0]);
      addPart(group, ctx, new THREE.BoxGeometry(0.075, 0.008, 0.09), accentMat, [0, 0.125, 0.11]);
      addPart(group, ctx, new THREE.BoxGeometry(0.008, 0.065, 0.09), accentMat, [0, 0.125, 0.11]);
      addPart(group, ctx, new THREE.TorusGeometry(0.06, 0.012, 4, 8), darkMetalMat, [0, 0.08, -0.14]);
    }
  } else if (sculpt === 'trident' || sculpt === 'glaive' || sculpt === 'spear') {
    addPart(group, ctx, new THREE.CylinderGeometry(0.025, 0.028, 1.44, 7), haftMat, [0, 0.4, 0]);
    if (sculpt === 'trident') {
      // Barbed Trident / Trishula with swept curved outer prongs & ornate bronze collar!
      addPart(group, ctx, new THREE.CylinderGeometry(0.045, 0.034, 0.1, 8), accentMat, [0, 1.05, 0]);
      addPart(group, ctx, new THREE.ConeGeometry(0.042, 0.38, 4), bladeMat, [0, 1.28, 0]);
      for (const side of [-1, 1] as const) {
        addPart(
          group,
          ctx,
          makeCurvedHornGeo(
            [[0, 1.05, 0], [side * 0.13, 1.11, 0], [side * 0.15, 1.24, 0], [side * 0.12, 1.38, 0]],
            0.028,
            0.008,
          ),
          bladeMat,
        );
      }
      addPart(group, ctx, new THREE.OctahedronGeometry(0.042, 0), glowMat, [0, 1.09, 0.02]);
    } else if (sculpt === 'glaive') {
      // Swept single-edge glaive with socket collar, rear hook-spike & iron butt-cap
      const glaivePts: Array<[number, number]> = [[-0.02, 0], [0.055, 0.04], [0.095, 0.28], [0.04, 0.54], [-0.03, 0.44]];
      addPart(group, ctx, extrudePoly(glaivePts, 0.018, 0.006, 0.005), bladeMat, [0, 1.06, 0]);
      addPart(group, ctx, new THREE.CylinderGeometry(0.036, 0.032, 0.14, 7), darkMetalMat, [0, 1.02, 0]);
      addPart(group, ctx, new THREE.TorusGeometry(0.055, 0.014, 5, 8), accentMat, [0, 1.04, 0], [Math.PI / 2, 0, 0]);
      addPart(group, ctx, new THREE.ConeGeometry(0.024, 0.11, 4), darkMetalMat, [-0.055, 1.24, 0], [0, 0, Math.PI * 0.42]);
      addPart(group, ctx, new THREE.ConeGeometry(0.028, 0.12, 6), darkMetalMat, [0, -0.36, 0], [Math.PI, 0, 0]);
    } else {
      // Winged boar-spear with bronze socket, cross-lugs & spiked butt-cap
      addPart(group, ctx, new THREE.CylinderGeometry(0.036, 0.03, 0.14, 7), darkMetalMat, [0, 1.02, 0]);
      addPart(group, ctx, new THREE.ConeGeometry(0.058, 0.38, 4), bladeMat, [0, 1.26, 0]);
      addPart(group, ctx, new THREE.BoxGeometry(0.18, 0.032, 0.036), accentMat, [0, 1.06, 0]);
      addPart(group, ctx, new THREE.ConeGeometry(0.028, 0.12, 6), darkMetalMat, [0, -0.36, 0], [Math.PI, 0, 0]);
    }
  } else if (sculpt === 'greatbow' || sculpt === 'bow') {
    const sc = sculpt === 'greatbow' ? 1.28 : 1.0;
    addPart(group, ctx, new THREE.CylinderGeometry(0.028, 0.028, 0.22, 7), leatherMat, [0, 0, 0]);
    for (const side of [-1, 1] as const) {
      addPart(
        group,
        ctx,
        makeCurvedHornGeo(
          [[0, side * 0.08, 0], [0, side * 0.36 * sc, -0.09], [0, side * 0.6 * sc, -0.22]],
          0.032,
          0.015,
        ),
        haftMat,
      );
    }
    addPart(group, ctx, new THREE.CylinderGeometry(0.006, 0.006, 1.14 * sc, 4), accentMat, [0, 0, -0.21]);
    // Nocked arrow: wooden shaft, iron broadhead, and feathered fletching vanes
    addPart(group, ctx, new THREE.CylinderGeometry(0.012, 0.012, 0.68, 5), haftMat, [0.03, 0.02, 0.08], [Math.PI / 2, 0, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.03, 0.12, 4), bladeMat, [0.03, 0.02, 0.44], [Math.PI / 2, 0, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(0.08, 0.008, 0.11), accentMat, [0.03, 0.02, -0.19]);
    addPart(group, ctx, new THREE.BoxGeometry(0.008, 0.08, 0.11), accentMat, [0.03, 0.02, -0.19]);
  } else if (sculpt === 'flail' || sculpt === 'mace') {
    addPart(group, ctx, new THREE.CylinderGeometry(0.026, 0.03, 0.72, 7), haftMat, [0, 0.22, 0]);
    if (sculpt === 'flail') {
      addPart(group, ctx, new THREE.TorusGeometry(0.04, 0.012, 4, 8), darkMetalMat, [0, 0.6, 0]);
      addPart(group, ctx, new THREE.CylinderGeometry(0.012, 0.012, 0.22, 5), darkMetalMat, [0.08, 0.56, 0.05], [0.35, 0, -0.65]);
      addPart(group, ctx, new THREE.DodecahedronGeometry(0.105, 0), bladeMat, [0.16, 0.46, 0.09]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(group, ctx, new THREE.ConeGeometry(0.024, 0.085, 4), accentMat, [0.16 + Math.cos(a) * 0.1, 0.46 + Math.sin(a) * 0.1, 0.09], [0, 0, a - Math.PI / 2]);
      }
    } else {
      // Flanged gothic steel mace!
      addPart(group, ctx, new THREE.CylinderGeometry(0.055, 0.042, 0.24, 6), darkMetalMat, [0, 0.68, 0]);
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        addPart(group, ctx, new THREE.BoxGeometry(0.022, 0.22, 0.11), bladeMat, [Math.cos(a) * 0.065, 0.68, Math.sin(a) * 0.065], [0, -a, 0]);
      }
      addPart(group, ctx, new THREE.ConeGeometry(0.042, 0.12, 4), accentMat, [0, 0.85, 0]);
    }
  } else if (sculpt === 'scimitar') {
    addGrip(0.24, -0.02);
    addPart(group, ctx, new THREE.BoxGeometry(0.22, 0.036, 0.054), accentMat, [0, 0.11, 0], [0, 0, 0.2]);
    const scimPts: Array<[number, number]> = [[-0.03, 0], [0.04, 0], [0.08, 0.36], [0.14, 0.72], [0.06, 0.94], [-0.01, 0.76], [0.01, 0.36]];
    addPart(group, ctx, extrudePoly(scimPts, 0.016, 0.005, 0.005), bladeMat, [-0.02, 0.12, 0]);
  } else if (sculpt === 'rapier') {
    // Swept basket-hilt dueling rapier!
    addGrip(0.22, -0.02);
    addPart(group, ctx, new THREE.TorusGeometry(0.085, 0.014, 5, 10, Math.PI), accentMat, [0.04, 0.04, 0], [0, 0, -Math.PI / 2]);
    addPart(group, ctx, new THREE.CylinderGeometry(0.068, 0.04, 0.07, 8), accentMat, [0, 0.11, 0]);
    addPart(group, ctx, new THREE.CylinderGeometry(0.008, 0.024, 0.96, 4), bladeMat, [0, 0.6, 0]);
  } else if (sculpt === 'dagger') {
    addGrip(0.18, 0);
    addPart(group, ctx, new THREE.BoxGeometry(0.16, 0.032, 0.046), accentMat, [0, 0.09, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(0.042, 0.42, 4), bladeMat, [0, 0.31, 0], [0, Math.PI / 4, 0]);
  } else {
    // Zweihander or Classic Medieval Broadsword / Longsword
    const isTwoH = sculpt === 'zweihander';
    const bLen = isTwoH ? 1.08 : 0.78;
    const bW = isTwoH ? 0.092 : 0.072;
    addGrip(isTwoH ? 0.32 : 0.24, isTwoH ? -0.05 : -0.02);
    addPart(group, ctx, new THREE.BoxGeometry(isTwoH ? 0.36 : 0.26, 0.042, 0.06), accentMat, [0, 0.11, 0]);
    if (isTwoH) {
      addPart(group, ctx, new THREE.BoxGeometry(0.18, 0.032, 0.04), darkMetalMat, [0, 0.32, 0]);
    }
    addPart(group, ctx, new THREE.BoxGeometry(bW, bLen, 0.022), bladeMat, [0, 0.13 + bLen * 0.5, 0]);
    addPart(group, ctx, new THREE.BoxGeometry(bW * 0.35, bLen * 0.86, 0.028), darkMetalMat, [0, 0.13 + bLen * 0.46, 0]);
    addPart(group, ctx, new THREE.ConeGeometry(bW * 0.72, 0.18, 4), bladeMat, [0, 0.13 + bLen + 0.09, 0], [0, Math.PI / 4, 0]);
  }

  return {
    group,
    dispose: () => {
      for (const g of ctx.geos) g.dispose();
      for (const m of ctx.mats) m.dispose();
    },
  };
}
