import type { OpeningLetter, TownShopKind } from './types';

function hashStr(str: string): number {
  let h = 2166136261 >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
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

/**
 * Eight randomized ominous opening letters inspired by the dark surreal atmosphere,
 * quarantine dossiers, ancient doomed cities, and bureaucratic paranoia of Cities of the Red Night.
 */
export function generateOpeningLetter(
  worldSeed: number,
  heroName: string,
  startSettlementName: string,
): OpeningLetter {
  const seed = (worldSeed ^ hashStr(heroName) ^ 0x9e3779b9) >>> 0;
  const rng = mulberry32(seed);

  const templates: Omit<OpeningLetter, 'id' | 'salutation'>[] = [
    {
      sender: 'OFFICE OF THE NORTHERN QUARANTINE',
      dateLine: '',
      paragraphs: [
        `By the time this seal cracks in ${startSettlementName}, the northern horizon will already have turned the color of dry copper. Do not mistake it for dawn. Six cities burned under that same light before anyone learned to write their names down.`,
        `The Council of the Selected insists the Fever stays behind the salt marshes. They are lying. Three couriers arrived this week speaking languages no longer spoken on earth, carrying magnetized iron trunks filled with sand.`,
        `Keep your coin dry, trust no road taken after dark, and remember: the sky is thin as paper here. If you hear bells ringing from a city not printed on your map, do not answer them until you have decided which god you intend to owe.`,
      ],
      signoff: '— H. SNIDE',
      postscript: '',
    },
    {
      sender: 'FROM YOUR ELDER SIBLING',
      dateLine: '',
      paragraphs: [
        `I left the spare key under the cistern stone in ${startSettlementName}. Do not go looking for me in the old barracks. They are issuing carbolic and sandbags again, and the clerk who signs the travel passes has two shadows when the lantern swings.`,
        `Everyone in the square pretends nothing is wrong, even while the clouds weep into the soup kettles. Last Tuesday a traveler stepped out of a dry cellar carrying salt water from a sea that dried up ten thousand years ago.`,
        `You do not have to swing a blade to survive this country—carry dispatches, buy safe passage, eat warm broth, and keep your Will ironclad against the hex-men. Only enter the deep vaults when you are prepared to meet what guards them.`,
      ],
      signoff: '— YOURS BEFORE THE RED NIGHT FALLS',
      postscript: '',
    },
    {
      sender: 'THE ARTICLES OF THE FREE COMMUNES',
      dateLine: '',
      paragraphs: [
        `To whoever finds this folded inside a coat pocket in ${startSettlementName}: the old charters are dead, the governors are selling the roads to highwaymen, and the mountain passes are full of things wearing stolen faces.`,
        `They say a god dreamed these six cities, and the dream did not please the god. When the red glow rises from the north, whole parishes forget their own names and begin digging stairs that lead nowhere but the open sky.`,
        `Walk by foot if your purse is empty, pay for an armed stagecoach if you value your ribs, and never mock the weeping folk in the inns. Sometimes paths last longer than roads.`,
      ],
      signoff: '— UNSIGNED',
      postscript: '',
    },
    {
      sender: 'BUREAU OF HEALTH & STRANGE MALADIES',
      dateLine: '',
      paragraphs: [
        `Your name was found written on the inside lid of a salvaged trunk hauled from the Salt Marshes south of ${startSettlementName}. The trunk was empty save for a cracked compass and six iron rivets.`,
        `Unlicensed hex-casters and Transmigrants have been sighted along the border roads. Travelers with low Willpower are urged to purchase carbolic tonics, enchanted cloaks, or divine blessings before crossing open fields.`,
        `The easiest victories are the most costly in the end. Should you accept guild contracts or municipal dispatches, verify that the recipient still occupies their own voice upon arrival.`,
      ],
      signoff: '— INSPECTOR CLEMENS',
      postscript: '',
    },
    {
      sender: 'AN UNNAMED FACTOR OF BA’DAN',
      dateLine: '',
      paragraphs: [
        `The canal barges stopped running at dusk because the water began reflecting a different constellation than the one overhead. I am writing from the cellar behind the apothecary while the watchmen argue with a wall.`,
        `Your passage into ${startSettlementName} has already been entered in Varkhal’s Iron Ledger, though neither of us remembers signing the receipt. Somewhere beneath the provinces sit the sealed Vaults—only giants and fools keep the dragon-forged steel inside them.`,
        `If you prefer quiet work, the merchants always need couriers between towns. A sharp tongue and a full purse open more gates than a broken sword.`,
      ],
      signoff: '— A FRIEND',
      postscript: '',
    },
    {
      sender: 'THE WATCHER AT TAMAGHIS GATE',
      dateLine: '',
      paragraphs: [
        `Listen carefully. Someone has been falsifying the parish archives in ${startSettlementName} so that every map shows five cities instead of six. The sixth city only appears between roads when the mist tastes of copper and vinegar.`,
        `Inside that unmapped city, all five gods keep rival doors across the same square. If you stumble upon it while traveling by night barge or mule train, choose your oath carefully—piety buys power, and the deeper shrines remember betrayal.`,
        `Out in the fields there are no walls to put your back against. Keep your shield raised, your quiver counted, and your mind braced against the Fever.`,
      ],
      signoff: '— NO. 14 OF THE WATCH',
      postscript: '',
    },
    {
      sender: 'ESTATE OF THE LATE MAGISTRATE',
      dateLine: '',
      paragraphs: [
        `You have been named sole bearer of an empty inheritance in ${startSettlementName}: one short blade, a handful of coin, and the quiet obligation to outlive a century that has already rotted through its floorboards.`,
        `Do not expect heroes’ banners here. The blacksmith drinks lukewarm rainwater, the priest sells forgiveness by weight, and the dungeons beneath the hills are tangled as fever-dreams—caves, castles, ice rifts, volcanic pits, and sunken ruins.`,
        `Whether you crawl the labyrinths for mythic steel or earn your bread carrying sealed packets from town to town, tread softly. The red light in the north is patient.`,
      ],
      signoff: '— EXECUTOR OF THE COURT',
      postscript: '',
    },
    {
      sender: 'AN UNSIGNED NOTE',
      dateLine: '',
      paragraphs: [
        `You arrived in ${startSettlementName} under a sky thin as wet paper. Men in gray coats were counting tears at the south gate when the bell struck.`,
        `Do not trust cheap guides across the open fields—highwaymen carry hex-wands now. An armed coach is dear, yet it keeps skin attached to bone.`,
        `The six cities are not dead, merely sleeping under ash and salt. Choose your own road.`,
      ],
      signoff: '— A STRANGER',
      postscript: '',
    },
  ];

  const idx = Math.floor(rng() * templates.length);
  const chosen = templates[idx];
  return {
    id: `letter_${seed.toString(36)}_${idx}`,
    salutation: `TO ${heroName.toUpperCase()},`,
    ...chosen,
  };
}

export const DARK_UNDERCURRENT_RUMORS: readonly string[] = [
  'The sky is thin as paper over the north marsh; yesterday a watchman poked his pike through a cloud and drew black salt.',
  'They say six cities stood under the Red Night—Tamaghis, Ba’dan, Waghdas, Yass-Waddah, Naufana, and one whose name makes ink rot.',
  'A Health Officer rode through issuing carbolic soap and sandbags, then wept into his saddlebag and left his horse behind.',
  'The Council of the Selected locked the parish archives. Half the roads on our maps lead to towns that burned forty years ago.',
  'Someone hauled a magnetized iron trunk out of the dry canal. When they pried it open, everyone inside the room forgot Tuesday.',
  'A god dreamed this province into being, and halfway through the dream the god grew bored and left the doors unlocked.',
  'Out in the open fields there are no walls to hide behind. Cheap foot-travelers vanish faster than warm coin.',
  'The easiest victories are the most costly in the end. That is why I only sell nails and never ask what they fasten.',
  'Sometimes paths last longer than roads. My uncle followed a goat track and walked straight into a city of five rival temples.',
  'Do not let a Transmigrant stare you down if your Will is weak—their hexes turn bone soft as tallow.',
  'The Fever smells like crushed copper and wet cedar. Drink boiled broth and keep your cloak buttoned against the northern glow.',
  'Three men in gray coats asked the innkeeper whether the moon had blinked twice. He charged them triple and locked the cellar.',
  'The old Free Commune Articles are still nailed under the inn floorboards, right beside a jar of pickled figs and a skull.',
  'If you hear iron bells ringing in a fog bank with no steeple in sight, keep walking—unless you are shopping for a god.',
  'A courier from Waghdas delivered an envelope filled with teeth and insisted it was a tax receipt. The mayor signed it anyway.',
  'Dragon-forged steel never sits on a shop shelf. You pry it out of a guarded vault or off the ribs of a titan, or you do without.',
  'The Calendar Priests of Minraud splice Tuesday straight out of the week whenever the taxes run short.',
  'Walk far enough under a ruin and the stone turns to Slotless Iron—narrow catwalks over nothing, humming with a Heavy Blue Silence.',
  'Hunters swear a Pale Strider crossed three dungeon chambers in two heartbeats, carrying a relic no mortal forge could hammer.',
  'Some vaults are not built for treasure chests—they conceal a Hidden Subterranean Bazaar where masked factors trade mythic arms.',
  'When the Glass Blizzard blows off the wounded galaxies, even the iron weathervanes shiver and point downward.',
  'Check the Castle Keep if you want royal coin; the Sovereign’s court is full of nervous ministers and a jester who knows too much.',
  'The Board Room ledger lists every tower before it is built and every road after it washes out.',
  'Three silent signal pylons appeared outside the east orchard overnight. Nobody saw who drove them into the mud.',
  'Watch the ceiling in deep caverns—Glass Moths and Calendar Locusts drop straight out of the dark without touching the flagstones.',
  'An old clockmaker swears the ramps beneath the barrows were cut by a machine that measures centuries in salt grains.',
  'The notched limestone wheels under the parish cellar decide who wakes hungry and who wakes kneeling—every tax-roll is wired to a brass tooth.',
  'Gray-coated transfer clerks carry no swords; they stamp a damp transfer slip onto your wrist and swap your surname for a drowned bookkeeper’s.',
  'An unlicensed splicer slipped past the south gate at dawn carrying cut-up psalms that made the watch-dogs bark backward for three hours.',
  'A barber-surgeon behind the tannery cures the red fever with vinegar and bone-needles, yet every patient leaves missing Tuesday.',
  'Someone branded scorch-marks shaped like broken calendar glyphs across the salt flats—even the ravens refuse to cross the chalk line.',
  'Down in the subterranean souk, veiled factors trade spliced prophecies, wyrm jawbones, and stoppered jars of blue static.',
  'Press your ear to the iron cistern under the square: the Flesh-Loom breathes down there, stitching old commands into the marrow of anyone who sleeps without a ward.',
  'Someone sheared the magistrate’s edict into four strips and pasted them crosswise—half the quarter packed up for a sea that dried out before our grandfathers were born.',
  'The priests do not rule with whips; they rule with pre-recorded tongues. Repeat a prayer they minted twice and your jaw forgets how to say no.',
  'Our bodies are only damp wax cylinders turning on an iron spindle—keep your Will sharp before the deep vaults scratch a new voice into your ribs.',
  'At sunset over Port Roger the green flash lingered so long you could read a dead letter by it—then half the warehouses turned out to be painted bamboo.',
  'Do not climb past the sixth step of the sky-stairs outside the market; the air up there smells of harbor brine and no one owns the roof it leads to.',
  'A customs officer asked me "Are you in salt?" before stamping my coat. I said yes, though neither of us knew what it meant.',
  'Some evenings the market slips into the Walkies—stalls you never saw at noon selling brass tripods, cold gardenias, and passes dated two hundred years ago.',
  'The giant marble snail by the lane was not carved by any guild mason; it simply showed up after the northern furnace sky cleared.',
  'We still do not have the nouns for what drifts past the crater rim when the violet aurora splits the clouds.',
];

export const DARK_CITIZEN_CHATTER: readonly string[] = [
  'The red glow north of the ridge kept my chickens awake all night.',
  'Nothing is true, friend, and the bread still costs four copper.',
  'Did the sky just crack like wet paper, or was that my knee?',
  'My neighbor bought a magnetized iron box and now his spoons point north.',
  'Weeping again—not from grief, just the copper dust in the wind.',
  'Never walk the open fields broke; the raiders out there carry hex-staves.',
  'I dreamed of Ba’dan’s canals and woke up with river-silt in my boots.',
  'The Health Officer confiscated my uncle’s turnip for looking feverish.',
  'A god dreamed this street and forgot to finish the roof.',
  'Keep your Will sharp—the eye-beasts and warlocks love a soft head.',
  'Warm stew at the inn keeps the Red Night chills out of your marrow.',
  'Sometimes paths last longer than roads, especially when the watch is bribed.',
  'I traded a silver clasp for a carbolic tonic and slept without dreaming.',
  'There is a sixth city between the passes, if your coachman loses his nerve.',
  'My left boot is weeping salt water again. Bad sign before a storm.',
  'A courier paid in Waghdas coin—the metal was warm to the touch.',
  'Did you hear the choir bells from the abbey? Nobody pulled the rope.',
  'That iron pylon by the fence hums louder whenever the moon hides.',
  'The Castle Jester told the taxman his shadow was three days late.',
  'I saw a giant wing cross the clouds—shaped like cracked cathedral glass.',
  'Yesterday lasted forty hours, then Wednesday vanished before supper.',
  'Keep offensive spells sheathed in town; the civic wards bite back.',
  'If you find a secret vault with purple lanterns, bring plenty of gold.',
  'The Sovereign’s guards look paler every winter, yet none of them resign.',
  'Salt-glass blew in from the north ridge and frosted every cabbage.',
  'My grandfather says the world runs on brass gears buried under the lake.',
  'Two gray transfer clerks measured my doorstep with tin calipers and chalked "SURPLUS" across the lintel.',
  'Never buy second-hand boots from the cellar souk—they keep marching north toward the volcanic waste on their own.',
  'My cousin learned the cut-up liturgy and now he recites tomorrow’s rainfall while eating yesterday’s bread.',
  'They say a seven-headed calendar beast sleeps in the drowned salt vaults below, knitting its necks back unless seared with flame.',
  'The alley surgeon prescribed six drops of vinegar and a tin cap. Strangely, the ticking behind my eyes stopped.',
  'The Flesh-Loom does not hate us—it merely misfiles our bones when the notched wheels slip a cog.',
  'Words are parasites in this province, friend. Swallow a clerk’s decree whole and you wake up wearing his face.',
  'Tear the calendar page in half and burn the crease—only way to keep the priests from collecting rent on your dreams.',
  'Walk behind that painted street facade by the alley—nothing back there but timber struts, dry dust, and an open view of the hills.',
  'Are you in salt, traveler? Customs has been asking everyone since the iron crates arrived from Ba’dan.',
  'The wind-wheel keeps turning even when the smoke rises straight up. Nobody dares grease the axle.',
  'Caught the green flash at the horizon last night; for three seconds every house in the square had a different number painted on its lintel.',
  'I stopped trying to explain the stairs leading into empty sky—we still do not have the nouns for half this province.',
];

export const CHILD_CHATTER: readonly string[] = [
  'One for the salt-well, two for the crow, three for the Tuesday that forgot where to go!',
  'I dropped a copper down the cistern grate and something wet counted back to seven!',
  'Mama says not to stare at the red clouds or my shadow will learn a different name.',
  'Are you a real adventurer? My brother saw a giant dragon wing blot out the millpond!',
  'Skip the cracked stone, skip the brass seam—don’t let the gray clerks chalk your dream!',
  'I found a shiny beetle with numbers carved on its back, then it flew straight toward the castle.',
  'Bet I can run from the well to the bakery faster than you in all that heavy iron!',
  'The bells rang five times at noon, then rang backward twice. Do grown-ups know why?',
  'If you go down the dark stairs, watch out for the seven-headed snake—burn its heads or it cheats!',
  'Want to see my frog? He swallowed a paper slip from the market and now he croaks in Latin.',
];

export const CASTLE_RULER_GREETINGS: readonly string[] = [
  'Approach the dais, traveler. The notched calendar wheels overhead are slipping cogs, and my captains refuse to march beneath the wounded sky.',
  'You stand in the Royal Court. Our border wards grow thin against the Heavy Blue Silence—will you take a commission for the crown?',
  'Look upon these stone walls: rough-hewn, salt-eaten, yet still standing. Prove your worth in the labyrinths and the treasury shall reward you.',
  'My ministers argue over ledgers from cities that burned before we were born. I have no use for ink—I need someone who can return alive.',
  'Even here on the throne I hear the subterranean spindles turning. Accept my royal writ and bring back what the vaults are hiding.',
  'Gray-coated auditors delivered a blank calendar this morning and demanded we stamp it with the royal seal. I had it burned—now the chimneys weep blue ash.',
  'Scouts from the Obsidian Citadel report elder wyrms circling the spires and multi-headed hydras nesting in the flood-vaults. Take my writ if you have steel.',
];

export const CASTLE_JESTER_JESTS: readonly string[] = [
  'Hark! The calendar priests stole Thursday and sold it to a subterranean souk for three glass moths and a thimble of static!',
  'Why did the Sovereign build a castle out of rough stone? Because the sky is thin as wet paper and somebody has to hold up the clouds!',
  'Hehehe! Count your steps, brave knight—the ramps go down, the wings come down, and the Pale Strider walks faster than a royal tax!',
  'I bowed to the brass wheel in the lagoon and it bowed back with four eyes! Tell the ministers my bells are tuned to Heavy Blue Silence!',
  'A king sits on crimson velvet, a pauper sits in the mire, yet both are wound onto the same damp spindle when red dusk arrives!',
  'Watch the ceiling, traveler! Iron Vultures and Calendar Locusts care nothing for heraldry—only for shiny helms and slow boots!',
  'Knock, knock! Who is there? Nobody—just Tuesday arriving six months late with salt-glass in its pockets!',
  'Shear the edict in four, shuffle the wax seals, and lo! The gray auditor weds a five-headed hydra while the alley surgeon holds the bouquet!',
  'Someone told me a joke about the Flesh-Loom, then cut out the punchline with shears so the throne room keeps laughing until frost!',
];

export const CASTLE_COURTIER_LINES: readonly string[] = [
  'Speak plainly before the Sovereign; the court has grown weary of flattering omens while the outer provinces darken.',
  'We intercepted three dispatches from Minraud written in mirror-script. Even the Royal Archivist refuses to read them aloud.',
  'Pay no mind to the Jester’s riddles—except when they turn out to be accurate by Friday.',
  'The castle steps were cut from old quarry slate so no viral chant could slip through the mortar. Still, I hear singing beneath the dais.',
  'Word reached court of a hidden souk operating inside the deep vaults. Unlicensed, utterly illegal, and stocked with impossible relics.',
  'Our scouts report snow-crusted pines where green meadows stood last month, and blackened deadwood along every volcanic pass.',
  'The notched calendar predicts an eclipse of copper gears by harvest; the treasury has quietly doubled its order of polearms and dragon-iron.',
  'Every time the gray auditors inspect a border parish, half the milestones move two miles east before sunrise.',
];

export function pickSynthesizedLoreLine(
  speakerName: string,
  settlementName: string,
  clickCount = 0,
): string {
  const pool = [...DARK_UNDERCURRENT_RUMORS, ...DARK_CITIZEN_CHATTER];
  const baseIdx = hashStr(`${speakerName}:${settlementName}`) % pool.length;
  return pool[(baseIdx + clickCount * 3) % pool.length];
}

export const COUNTER_CHAT_LINES: Record<TownShopKind, readonly string[]> = {
  pawn: [
    'Lay it on the baize, traveler. I pay honest coin for anything unbuckled—no questions about whose crypt it came from.',
    'Keep your worn harness on your back; I will not strip a fighter down to their linen. Unstrap spare blades or spoils and we deal.',
    'Everything in Minraudia passes through a pawnbroker twice—once from a conqueror, once from a scavenger.',
    'No tarnished scrap, no fake seals. Bring me dungeon steel, rings, or rare tomes and I will count out gold on the spot.',
  ],
  armoury: [
    'Cold iron and dry bowstrings. Count your arrows before you leave—bows are fancy clubs once the quiver runs dry.',
    'Do not ask me for dragon scales or abyssal steel. That stuff stays buried in guarded vaults behind wyrms and titans who hate customers.',
    'A broadsword never runs out of ammunition, friend. Take a shield too if the open fields look restless.',
    'I forged twenty pikes for the Council last winter and none of the watchmen came back to complain about the balance.',
    'If you ever haul a dragonbone cleaver or hydra trident out of the deep vaults, bring it by—I want to see steel hammered outside the Calendar.',
  ],
  alchemist: [
    'Carbolic drafts, curing phials, and anti-hex wards. The Fever in the northern marshes does not care how loud your sword is.',
    'If a warlock or Transmigrant catches you with low Willpower, drink Resistance before your joints turn to mud.',
    'We boil willow bark with rainwater collected when the sky is weeping. Tastes dreadful; keeps your pulse steady.',
    'A clerk from Tamaghis bought every scroll of Silence I had, whispered "the archives are humming," and vanished.',
    'Dr. Benway tried to trade me six crates of cut-up tonic labels for my clean carbolic. I chased him out with a pestle.',
  ],
  arcane: [
    'Paper-thin spells bound in dry vellum. Hexes work both ways—stack Willpower, and bring Slow or Paper-Skin for armored brutes.',
    'Every charge you spend leaves an odor of ozone and old ledger ink. Restock here before descending into volcanic or glacial rifts.',
    'Someone left a treatise on the Six Cities on my counter. The margins were damp with red dew.',
    'Do not cast Mute-Bell inside the shop. Last apprentice tried it and the teapot forgot how to boil for a week.',
    'Fire spells are worth double against cave hydras—burn their necks or the beasts knit themselves back together before you blink.',
  ],
  tavern: [
    'Pull up a stool, dry your collar, and eat something hot. Half the travelers who die on the road simply starved their nerves.',
    'You hear everything behind a bar: which roads are crawling with raiders, which towns need couriers, and when the northern sky turns red.',
    'A captain once read the Articles of the Free Communes right on that hearthstone. We swept up his ashes and kept serving stew.',
    'Pay ten coin for a bed or buy a hot bowl of salt-fish stew—either way you walk out steadier than you walked in.',
    'Uranian Willy drank three mugs of bitter ale in that corner booth, folded his map into a paper moth, and walked through the wall.',
  ],
  temple: [
    'The stone altar remembers every coin and every drop of blood. Swear your oath only if you mean to keep it.',
    'Piety is not charity—it is leverage. Reach higher devotion and the patron answers with deeper rites.',
    'Some travelers wander between cities until they stumble into the unmapped Ecumenical City where all five altars crowd one square.',
    'The sky is thin as paper above this nave. Speak softly; whatever dreamed these stones still listens.',
    'Our choir sings in cut-up Latin so the Trak auditors cannot file the prayers into their brass calendar.',
  ],
  guild: [
    'Contracts on the board: dungeon clearances for those with steel, and sealed town-to-town dispatches for those with quick boots.',
    'You can make an honest living here without ever drawing a blade—carry dossiers between cities, ride armed coaches, keep your head down.',
    'Fair warning: every ruin you clear seems to stir something deeper across the provinces. The dark learns fast.',
    'If a courier packet ticks or feels magnetized, do not open the wax seal. Deliver it and take your gold.',
    'Deep vaults below level three are reporting elder wyrms and multi-headed hydras. Only sign those bounties with a full quiver and fire wards.',
  ],
  general: [
    'Arrows, travel rations, boots, and damp twine. Everything a wanderer needs before the stagecoach leaves.',
    'Paid passage beats walking barefoot across wall-less plains, unless you enjoy arguing with ambushers at dusk.',
    'I bought three crates of lanterns off a river barge from Ba’dan. Half of them burn pale green when it rains.',
    'Need work without bloodshed? Ask around the square—folks always pay coin to carry letters, warnings, or oaths to neighboring towns.',
    'No Trak requisitions honored here—hard silver, warm copper, or clean barter only.',
  ],
};

export interface TownDeliveryItemDef {
  itemName: string;
  shortName: string;
  flavor: string;
  recipientReply: string;
}

export const TOWN_DELIVERY_ITEMS: readonly TownDeliveryItemDef[] = [
  {
    itemName: 'Wax-Sealed Letter',
    shortName: 'Letter',
    flavor: 'Smells of bitter salt and wet soot. Do not crack the black wax.',
    recipientReply:
      'You carried this letter across the flats without breaking the seal? Good. Even the wind reads our mail lately.',
  },
  {
    itemName: 'Stoppered Glass Vial',
    shortName: 'Glass Vial',
    flavor: 'Holds pale canal water that ticks softly against the glass at dusk.',
    recipientReply:
      'Still stoppered, still cold. Set it on the stone before my hands begin to shake again. Here is your coin.',
  },
  {
    itemName: 'Tarnished Brass Key',
    shortName: 'Brass Key',
    flavor: 'Heavy as a knucklebone and warm to the palm. Fits a cellar no map lists.',
    recipientReply:
      'At last—the brass key. If anyone asks what lock it opens, tell them it opens a cupboard full of spoons.',
  },
  {
    itemName: 'Water-Stained Ledger',
    shortName: 'Ledger',
    flavor: 'Lists six towns where the governor swears only five ever stood.',
    recipientReply:
      'The missing pages are all here. Half the names in this ledger are already dead, and the other half owe me salt.',
  },
  {
    itemName: 'Folded Mourning Shroud',
    shortName: 'Shroud',
    flavor: 'Damp linen stitched with gray thread that never fully dries.',
    recipientReply:
      'Take your coin and wash your palms in ash. We sew shrouds faster than the bell-ringer can count the weeks.',
  },
  {
    itemName: 'Lead Reliquary',
    shortName: 'Reliquary',
    flavor: 'Hums faintly whenever pointed north. Keep it wrapped in wool.',
    recipientReply:
      'It stopped humming the moment you crossed the gate. That is either mercy or a very bad sign. Here is your pay.',
  },
  {
    itemName: 'Tin of Black-Poppy Ink',
    shortName: 'Poppy Ink',
    flavor: 'Worth double past the tollgate; smells of copper rain.',
    recipientReply:
      'Black-poppy ink—the only ink that refuses to fade when the sky turns red. You earned every coin on the road.',
  },
  {
    itemName: 'Salt-Bleached Sea Chart',
    shortName: 'Sea Chart',
    flavor: 'Drawn by a surveyor who insisted the coast moved three miles inland.',
    recipientReply:
      'Look at the soundings here—three fathoms deeper than last autumn. Thank you for bringing this intact.',
  },
  {
    itemName: 'Signed Debt Charter',
    shortName: 'Charter',
    flavor: 'Signed by three clerks who refused to use their surnames.',
    recipientReply:
      'Stamped, witnessed, and barely legible—just how the magistrate likes it. Take your stipend before the ink runs.',
  },
  {
    itemName: 'Tallow Vigil Candle',
    shortName: 'Vigil Candle',
    flavor: 'Burns a bruised green flame when someone lies nearby.',
    recipientReply:
      'Good. Our last vigil candle guttered out at noon and the dog has been weeping at the cellar door since.',
  },
  {
    itemName: 'Magnetized Iron Case ("MACHINE PARTS")',
    shortName: 'Iron Case',
    flavor: 'Riveted iron box that tugs needles north and hums faintly when set on stone.',
    recipientReply:
      'Still sealed, still pulling the nails right out of my counter. Set it by the cistern and take your silver before customs notices.',
  },
  {
    itemName: 'Brass Survey Prism',
    shortName: 'Survey Prism',
    flavor: 'Shows painted stage braces behind solid stone walls when tilted toward a red sky.',
    recipientReply:
      'Aha—the prism from Port Roger. Half this province looks different once you sight along the seam. Here is your coin.',
  },
  {
    itemName: 'Two-Century Forged Transit Pass',
    shortName: 'Forged Pass',
    flavor: 'Parchment aged in saffron smoke and stamped for a city that fell before anyone alive was born.',
    recipientReply:
      'Dated two hundred years early and signed in dry ink—the gate clerks love paperwork they cannot question. Well carried.',
  },
  {
    itemName: 'Vial of Green-Flash Brine',
    shortName: 'Green Brine',
    flavor: 'Phosphorescent sea-salt water collected during the three-second emerald sunset flash.',
    recipientReply:
      'Still glowing pale emerald at the stopper. A drop on the threshold keeps the Walkies from rearranging my shelves at night.',
  },
];

export interface TownSocialErrandDef {
  theme: 'deliverMessage' | 'speakToContact' | 'collectOath';
  titleVerb: string;
  actionVerb: string;
  badgeLabel: string;
  summaryBody: string;
  recipientReply: string;
  chronicleNote: string;
}

export const TOWN_SOCIAL_ERRANDS: readonly TownSocialErrandDef[] = [
  {
    theme: 'deliverMessage',
    titleVerb: 'Deliver Warning to',
    actionVerb: 'WARN',
    badgeLabel: 'WARNING',
    summaryBody:
      'Tell them the tax collectors are burning the marsh bridges at dawn and not to trust the ferryman.',
    recipientReply:
      'Burning the marsh bridges? Then we have until nightfall to hide the grain. You may have just saved half this street.',
    chronicleNote: 'carried an urgent warning to',
  },
  {
    theme: 'deliverMessage',
    titleVerb: 'Bring Word of the Dead to',
    actionVerb: 'BRING WORD TO',
    badgeLabel: 'TIDINGS',
    summaryBody:
      'Inform them their brother’s barge never made the north quay. Better they hear it from a traveler than a rumor.',
    recipientReply:
      'I knew it when the river bells rang twice instead of thrice. Sit a moment if you like—and take this for the road.',
    chronicleNote: 'brought bitter tidings to',
  },
  {
    theme: 'speakToContact',
    titleVerb: 'Speak with',
    actionVerb: 'SPEAK WITH',
    badgeLabel: 'PARLEY',
    summaryBody:
      'Ask what they saw near the drowned causeway last week and confirm whether the iron watchtower is still manned.',
    recipientReply:
      'Tell them the watchtower lamp still burns, though nobody answers the horn. Whatever is up there prefers silence. Here is your fee.',
    chronicleNote: 'spoke privately with',
  },
  {
    theme: 'speakToContact',
    titleVerb: 'Question',
    actionVerb: 'QUESTION',
    badgeLabel: 'INQUIRY',
    summaryBody:
      'Find out why the last salt caravan turned back before the tollgate and who paid the drivers to stay quiet.',
    recipientReply:
      'Nobody bribed them—the horses simply lay down in the mud and wept. Tell whoever sent you that the road is sour.',
    chronicleNote: 'questioned',
  },
  {
    theme: 'speakToContact',
    titleVerb: 'Seek Counsel from',
    actionVerb: 'CONSULT',
    badgeLabel: 'ENVOY',
    summaryBody:
      'Convey our town’s offer of dry timber in exchange for winter grain before the frost locks the canals.',
    recipientReply:
      'Timber for grain? Fair terms in an unfair year. Tell your town we will send the sledges on the first hard freeze.',
    chronicleNote: 'negotiated winter trade with',
  },
  {
    theme: 'collectOath',
    titleVerb: 'Hear Confession from',
    actionVerb: 'HEAR CONFESSION OF',
    badgeLabel: 'CONFESSION',
    summaryBody:
      'They asked for an outsider to hear what happened to the parish silver before winter takes them. Listen without drawing steel.',
    recipientReply:
      'I melted the silver into fishing weights and threw them in the blasted lake so the inquisitors would find nothing. Thank you for listening.',
    chronicleNote: 'heard the confession of',
  },
  {
    theme: 'collectOath',
    titleVerb: 'Witness Oath of',
    actionVerb: 'WITNESS OATH OF',
    badgeLabel: 'OATH',
    summaryBody:
      'An old blood-debt between our two towns needs a living witness to declare the feud finished. Hear their sworn word.',
    recipientReply:
      'By ash and salt, I renounce the debt and lay down the grudge. Let both towns sleep one night without barring their doors.',
    chronicleNote: 'witnessed a sworn truce with',
  },
  {
    theme: 'collectOath',
    titleVerb: 'Take Testimony from',
    actionVerb: 'TAKE TESTIMONY OF',
    badgeLabel: 'TESTIMONY',
    summaryBody:
      'Record their spoken account of the red fog that rolled over the quay—no paper, just witness it and carry the truth.',
    recipientReply:
      'The fog smelled of rusted bells and left damp footprints on the second-floor shutters. Remember every word I just told you.',
    chronicleNote: 'took spoken testimony from',
  },
];

export function pickCounterChat(shopKind: TownShopKind, seed: number): string {
  const pool = COUNTER_CHAT_LINES[shopKind] ?? COUNTER_CHAT_LINES.general;
  return pool[Math.abs(seed) % pool.length];
}
