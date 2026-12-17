import type { TownAnimalSpecies, TownLore, WorldSettlement } from './types';

/**
 * Extensive medieval / Daggerfall / Heroes of Might & Magic name database:
 * 96 Female first names × 96 Male first names × 96 Surnames = 18,432 distinct full names!
 */
export const FEMALE_FIRST_NAMES: readonly string[] = [
  'Aveline', 'Beatrix', 'Calista', 'Dagmar', 'Elspeth', 'Fiora', 'Guinevere', 'Hildegard',
  'Imogen', 'Jessamine', 'Katrin', 'Lavinia', 'Melisande', 'Nerissa', 'Odette', 'Philippa',
  'Rhiannon', 'Sabina', 'Tamsin', 'Ursula', 'Verena', 'Winifred', 'Ysabel', 'Zephira',
  'Aldith', 'Brenna', 'Clarimond', 'Desdemona', 'Eadlyn', 'Freya', 'Griselda', 'Heloise',
  'Ingrid', 'Jocasta', 'Kestrel', 'Liora', 'Maren', 'Nadia', 'Orla', 'Petronilla',
  'Rosalind', 'Sigrid', 'Theodosia', 'Ulrika', 'Vivienne', 'Wendelin', 'Yvette', 'Zenobia',
  'Agnes', 'Blanche', 'Cordelia', 'Dorothea', 'Emmeline', 'Felicity', 'Genevieve', 'Harriet',
  'Isabeau', 'Joanna', 'Kendra', 'Lucinda', 'Matilda', 'Nesta', 'Ophelia', 'Prudence',
  'Rowena', 'Sybil', 'Thomasin', 'Una', 'Valeria', 'Wilma', 'Xanthe', 'Yolande',
  'Adelina', 'Brigid', 'Cecily', 'Drusilla', 'Edith', 'Flora', 'Gwendolyn', 'Helena',
  'Linnea', 'Margery', 'Mirabel', 'Seraphina', 'Valeska', 'Vespera', 'Catherine', 'Astrid',
  'Elowen', 'Adela', 'Constance', 'Millicent', 'Honora', 'Clarissa', 'Blythe', 'Isolde',
];

export const MALE_FIRST_NAMES: readonly string[] = [
  'Aldous', 'Baldwin', 'Cassian', 'Dunstan', 'Edmund', 'Fulke', 'Gawain', 'Halvard',
  'Ignatius', 'Jasper', 'Kendrick', 'Leander', 'Malachi', 'Nigel', 'Osric', 'Percival',
  'Quentin', 'Roderick', 'Severin', 'Thaddeus', 'Ulric', 'Valerian', 'Wystan', 'Yorick',
  'Zacharias', 'Anselm', 'Benedict', 'Corin', 'Dietrich', 'Evander', 'Fabian', 'Godfrey',
  'Hector', 'Ivor', 'Joachim', 'Konrad', 'Lothar', 'Magnus', 'Nikolas', 'Orson',
  'Phineas', 'Radulf', 'Sebastian', 'Tristan', 'Uther', 'Victor', 'Waldemar', 'Xander',
  'Ambrose', 'Bartholomew', 'Clement', 'Dominic', 'Erasmus', 'Frederick', 'Gerard', 'Hugh',
  'Ivo', 'Julian', 'Lambert', 'Martin', 'Nicholas', 'Oswald', 'Peter', 'Ralph',
  'Simon', 'Thomas', 'Vincent', 'Walter', 'Geoffrey', 'Roger', 'Stephen', 'Bernard',
  'Gilbert', 'Humphrey', 'Laurence', 'Maurice', 'Norman', 'Philip', 'Reginald', 'Alaric',
  'Bram', 'Cedric', 'Corvus', 'Dorian', 'Garrick', 'Kaelen', 'Morgath', 'Orrin',
  'Roland', 'Sandro', 'Solmyr', 'Torin', 'Willem', 'Alden', 'Bertram', 'Cuthbert',
];

export const NPC_SURNAMES: readonly string[] = [
  'Alderbrook', 'Ashford', 'Blackthorne', 'Blackwood', 'Bramble', 'Cinderfell', 'Coldwell', 'Crowley',
  'Dawnbreaker', 'Drakemoor', 'Dusk', 'Emberwick', 'Fairweather', 'Fenwick', 'Gallowglass', 'Greymane',
  'Greystone', 'Harrow', 'Hawthorne', 'Heart', 'Highwater', 'Ironfist', 'Ironwood', 'Jarrow',
  'Kestrel', 'Kettlewell', 'Kingsford', 'Larkspur', 'Lockridge', 'Marlow', 'Mercer', 'Moorcroft',
  'Nightshade', 'Northwind', 'Oakhaven', 'Pendragon', 'Quickstep', 'Ravenscroft', 'Redgrave', 'Silverton',
  'Sterling', 'Stonebridge', 'Stonehelm', 'Thistlewood', 'Thorn', 'Underhill', 'Vance', 'Vane',
  'Wetherby', 'Whitmore', 'Wren', 'Yarrow', 'Beaumont', 'Cavendish', 'Devereaux', 'Fairfax',
  'Gresham', 'Hastings', 'Kemp', 'Lancaster', 'Montague', 'Nevill', 'Oglethorpe', 'Pembridge',
  'Radcliffe', 'Seymour', 'Talbot', 'Umfreville', 'Vernon', 'Willoughby', 'Aylward', 'Bannister',
  'Caldwell', 'Danforth', 'Evesham', 'Fletcher', 'Goddard', 'Holcroft', 'Ingleby', 'Jardine',
  'Kilpatrick', 'Langston', 'Mallory', 'Norcross', 'Osborne', 'Pickering', 'Quinton', 'Rutherford',
  'Stapleton', 'Trelawney', 'Upton', 'Vavasour', 'Wakefield', 'Yardley', 'Aldridge', 'Bramwell',
];

export const ALL_FIRST_NAMES: readonly string[] = [...MALE_FIRST_NAMES, ...FEMALE_FIRST_NAMES];

export const CAT_NAMES: readonly string[] = [
  'Cinder', 'Mittens', 'Vesper', 'Pebble', 'Thistle', 'Bramble', 'Soot', 'Pippin',
  'Biscuit', 'Nutmeg', 'Marrow', 'Velvet', 'Clover', 'Smudge', 'Banshee', 'Turnip',
];

export const DOG_NAMES: readonly string[] = [
  'Barnaby', 'Hector', 'Brutus', 'Rufus', 'Milo', 'Toby', 'Bram', 'Copper',
  'Rags', 'Buster', 'Otis', 'Waffles', 'Gideon', 'Puddle', 'Scamp', 'Barley',
];

export const CAT_COATS: readonly string[] = [
  'Ginger Tabby',
  'Midnight Alley Cat',
  'Tuxedo Mouser',
];

export const DOG_COATS: readonly string[] = [
  'Scruffy Brown Hound',
  'Shaggy Golden Sheepdog',
  'Spotted Cobble Terrier',
];

export const CAT_REACTIONS: readonly string[] = [
  'purrs like a tiny forge bellows and headbutts your greaves.',
  'blinks slowly, accepts two chin scratches, and judges your boots.',
  'curls its tail around your ankle before wandering back toward the inn kitchen.',
  'emits a tiny melancholic mew, then trots off looking enormously dignified.',
  'kneads the cobblestones thoughtfully as if drafting a local tax ordinance.',
];

export const DOG_REACTIONS: readonly string[] = [
  'thumps its tail against the cobblestones as if forgiving the whole kingdom.',
  'leans happily into your palm and lets out a contented sigh.',
  'spins a delighted circle, barks once at a cloud, and trots proudly onward.',
  'wags its whole hindquarters so hard it nearly loses traction on the flagstones.',
  'nudges your knee with a cold wet nose and offers a solemn, loyal gaze.',
];

export function generateUniqueNpcName(
  rng: () => number,
  gender?: 'male' | 'female',
  usedFirstNames?: Set<string>,
): string {
  const pool =
    gender === 'female'
      ? FEMALE_FIRST_NAMES
      : gender === 'male'
        ? MALE_FIRST_NAMES
        : ALL_FIRST_NAMES;

  let first = pool[Math.floor(rng() * pool.length)];
  if (usedFirstNames && usedFirstNames.size < pool.length) {
    for (let tries = 0; tries < 24; tries++) {
      const candidate = pool[Math.floor(rng() * pool.length)];
      if (!usedFirstNames.has(candidate)) {
        first = candidate;
        break;
      }
    }
    usedFirstNames.add(first);
  }

  const last = NPC_SURNAMES[Math.floor(rng() * NPC_SURNAMES.length)];
  return `${first} ${last}`;
}

export function pickAnimalIdentity(
  rng: () => number,
  species: TownAnimalSpecies,
): { name: string; variant: number; coatLabel: string; reaction: string } {
  const variant = Math.floor(rng() * 3);
  if (species === 'cat') {
    return {
      name: CAT_NAMES[Math.floor(rng() * CAT_NAMES.length)],
      variant,
      coatLabel: CAT_COATS[variant],
      reaction: CAT_REACTIONS[Math.floor(rng() * CAT_REACTIONS.length)],
    };
  }
  return {
    name: DOG_NAMES[Math.floor(rng() * DOG_NAMES.length)],
    variant,
    coatLabel: DOG_COATS[variant],
    reaction: DOG_REACTIONS[Math.floor(rng() * DOG_REACTIONS.length)],
  };
}

const TOWN_MOTTOS = [
  'Are You In Salt? Keep Your Papers Dry',
  'By Lantern, Ledger, and Broken Meridian We Stand',
  'Watch the North Sky; Ignore the Painted Doors',
  'Six Cities Burned—We Kept the Receipts',
  'Nothing Is True; The Toll Is Still Four Copper',
  'Stairs Rise Where the Map Runs Out',
  'Count Every Crow and Every Missing Tuesday',
  'From Copper Dust and Canal Silt, Kinship',
  'Speak Softly; The Sky Is Thin as Wet Paper',
  'We Still Do Not Have the Nouns',
  'Keep the Customs Lamp Lit Against the Red Night',
  'Stone Remembers What the Archives Burned',
  'Every Facade Has Braces Behind It',
  'Keep the Cistern Locked and the Broth Salted',
  'Between Salt-Crater and Mirage, We Hold',
  'Sometimes Paths Last Longer Than Roads',
];

const FOUNDING_ORIGINS = [
  'charted by three fevered surveyors whose brass tripods insisted the horizon stood two miles indoors',
  'raised atop an older Tamaghis rainwater cistern whose submerged vaults still tick at low tide',
  'built around a painted stage-street mirage that travelers refused to leave until someone nailed real roofs behind the bamboo',
  'founded by retired free-commune mariners who nailed the Articles to a salt-eaten gallows post and declared the tax-boats drowned',
  'established as an inland customs post for magnetized iron trunks labeled "MACHINE PARTS" along the dried Ba’dan canal',
  'settled by pilgrims who walked out of a green-flash fog bank insisting the sixth city had moved overnight',
  'carved around an unmapped stone staircase rising twelve steps into empty air that no mason admits to cutting',
  'chartered after a night of red furnace clouds turned every weathervane downward and melted the parish sundial into copper droplets',
  'built from salvaged Port Roger timber and quarry slate after the local lagoon began reflecting constellations from a different hemisphere',
];

const SIGNATURE_DISHES = [
  'Smoked Canal-Eel & Saffron Broth with Bitter Green-Flash Gin',
  'Charred Shallot Tart and Warm Carbolic-Spiced Mead',
  'Salt-Crater Mutton Stew with Black Rye & Pickled Gardenia Buds',
  'Copper-Pepper Sausage Skillet with Boiled Rainwater Stout',
  'Ba’dan Lentil Pottage, Smoked Garlic, and Aged Goat Curd',
  'Hearth-Baked Ash-Crust Loaf with Gingered Perry & Cloves',
  'Salted Trout in Vinegar-Mustard Broth with Dark Port Roger Rum',
  'Roasted Chestnut & Marrow Pie with Mulberry Bitters',
  'Weeping-Herb Barley Mash, Pickled Leeks, and Warm Cider',
  'Red-Salt Beef Brisket with Flatbread and Spiced Plum Ale',
];

const TOWN_OMENS = [
  'The customs clerk swears the green flash lasted four full heartbeats at dusk—and left wet salt on the dry flagstones.',
  'Three gray-coated surveyors set up a brass tripod in the square, measured an empty doorway for an hour, and vanished.',
  'Watchmen caught two painted-wood doors leaning against the east alley that definitely were not there before breakfast.',
  'The wind-wheel by the north walk began turning backward against a dead calm; the elders chalked it up to northern pressure.',
  'Cistern water tasted faintly of crushed copper and gardenia smoke yesterday; the apothecary advised boiling it twice.',
  'A courier from Waghdas left a magnetized iron crate by the south gate—every horseshoe within ten paces now points at it.',
  'Someone climbed halfway up the sky-stairs behind the market, claimed they smelled salt harbor air, and came straight back down.',
  'The sky tore a hand-wide seam above the belfry at noon, showing brass gears before the mist stitched it shut.',
  'An old hound slept across the customs threshold all afternoon, refusing to let the quarantine auditor stamp a single pass.',
];

const NOTICE_TEMPLATES = [
  (s: WorldSettlement, _founder: string) =>
    `QUARANTINE NOTICE (${s.name.toUpperCase()}): Travelers bearing magnetized iron trunks or unsealed relics must declare them at the south customs booth before entering ${s.tavernName}.`,
  (s: WorldSettlement, _founder: string) =>
    `ARTICLES OF THE SQUARE: ${s.guildName} posts open contracts and town-to-town dispatches. No Trak requisitions honored—hard coin and sworn witnesses only.`,
  (s: WorldSettlement, founder: string) =>
    `SURVEY BULLETIN: Do not lean ladders against the painted facade east of the market; it is braced bamboo scenery. Report loose struts to ${founder}’s desk.`,
  (s: WorldSettlement, _founder: string) =>
    `MUNICIPAL LEDGER: Walk-in trade is open along the market avenue. If a shopkeeper’s shadow turns the wrong way, step outside and count to five.`,
  (s: WorldSettlement, _founder: string) =>
    `CISTERN & WATCH ORDINANCE: Stray cats, hounds, and the marble snail by the walk are protected citizens of ${s.name}. Do not drop forged coins down the rain grate.`,
  (s: WorldSettlement, founder: string) =>
    `HISTORICAL PLAQUE: In memory of ${founder}, who nailed the first Articles to the plaza post of ${s.name} and still did not have the nouns for the northern light.`,
  (s: WorldSettlement, _founder: string) =>
    `SKY-STAIRS ADVISORY: The stone flight rising into empty air near the outer lane is not a municipal thoroughfare. ${s.name} assumes no liability past the seventh step.`,
];

export function generateTownLore(rng: () => number, settlement: WorldSettlement): TownLore {
  const founderGender: 'male' | 'female' = rng() < 0.5 ? 'female' : 'male';
  const founder = generateUniqueNpcName(rng, founderGender);
  const year = 312 + Math.floor(rng() * 580);
  const origin = FOUNDING_ORIGINS[Math.floor(rng() * FOUNDING_ORIGINS.length)];
  const motto = TOWN_MOTTOS[Math.floor(rng() * TOWN_MOTTOS.length)];
  const signatureDish = SIGNATURE_DISHES[Math.floor(rng() * SIGNATURE_DISHES.length)];
  const omen = TOWN_OMENS[Math.floor(rng() * TOWN_OMENS.length)];

  const history = `Founded in the Year ${year} by ${founder}, ${settlement.name} was ${origin}. Today ${settlement.population.toLocaleString()} souls gather between ${settlement.tavernName} and ${settlement.templeName}.`;

  const noticeStart = Math.floor(rng() * NOTICE_TEMPLATES.length);
  const notices: string[] = [];
  for (let i = 0; i < 3; i++) {
    const fn = NOTICE_TEMPLATES[(noticeStart + i * 2) % NOTICE_TEMPLATES.length];
    notices.push(fn(settlement, founder));
  }

  return {
    motto,
    history,
    signatureDish,
    omen,
    notices,
  };
}
