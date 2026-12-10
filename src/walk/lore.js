/* Walk mode: what the checkpoint notes say about a place.

   Nothing here is fetched: it is a small field guide to the ranges the
   routes cross (Colorado, the Tetons in Wyoming, Glacier in Montana), and
   the notes are put together for each stop from its own data:
   - its height (life zone, oxygen, the boiling point of water), the route's
     tree line, what grows around it (flora.js), what peaks are in view;
   - the animals likely there: by life zone, habitat (rock, meadow, forest,
     water), season, day or night, and state (grizzlies only in Wyoming and
     Montana, Abert's squirrels only in Colorado's ponderosa…), with what
     they are doing this time of year;
   - local things: plants, care for the place, and safety that fits the
     stop, the season and the height. */

export const ZONES = {
  foothills: {
    name: 'Foothills',
    text: 'Where the plains meet the mountains: grassland, shrubs like mountain mahogany, and scattered ponderosa pine and juniper on the warm slopes.',
  },
  montane: {
    name: 'Montane',
    text: 'Ponderosa pine on warm, dry south slopes, Douglas-fir on cooler north ones, lodgepole pine and aspen where fire once cleared the ground, and open grassy "parks" in the valleys.',
  },
  subalpine: {
    name: 'Subalpine',
    text: 'The dark spruce-fir forest of Engelmann spruce and subalpine fir, just below tree line. Snow lies deep here for much of the year, and near tree line the trees shrink into wind-shaped krummholz.',
  },
  alpine: {
    name: 'Alpine tundra',
    text: 'Above the trees. Plants grow low and slow, hugging the ground out of the wind, and the growing season lasts only about six to ten weeks.',
  },
};

/** Life zone at h metres, for a route whose tree line is T metres. */
export function zoneOf(h, T) {
  if (h > T + 40) return 'alpine';
  if (h > T - 650) return 'subalpine';
  if (h > T - 1350) return 'montane';
  return 'foothills';
}

/* zones, habitats (rock, meadow, forest, water: any match counts), states (default all),
   present: seasons it is around (default all), night: true = mostly at night, 'any' = both */
const ANIMALS = [
  {
    id: 'pika', name: 'American pika', zones: ['alpine', 'subalpine'], hab: ['rock'], call: 'pika',
    text: 'A small, round relative of rabbits that lives in talus. It does not hibernate: all summer it cuts grass and flowers and dries them in "haypiles" under the rocks to eat through the winter.',
    seasons: { winter: 'Under the snow now, living on its haypiles.', autumn: 'At its busiest now, hauling the last mouthfuls of hay.' },
    hint: 'Listen for a short, sharp "eeep" from the rocks.',
  },
  {
    id: 'marmot', name: 'Yellow-bellied marmot', zones: ['alpine', 'subalpine'], hab: ['rock', 'meadow'], states: ['CO', 'WY'], call: 'marmot', away: ['winter'],
    text: 'A big ground squirrel that suns itself on boulders and whistles an alarm when something comes near. It spends well over half the year hibernating.',
    seasons: { winter: 'Hibernating now, deep under the snow.', autumn: 'Fattening up, or already asleep for the winter.' },
  },
  {
    id: 'hoary-marmot', name: 'Hoary marmot', zones: ['alpine', 'subalpine'], hab: ['rock', 'meadow'], states: ['MT'], call: 'hoaryMarmot', away: ['winter'],
    text: 'Glacier\'s grey-and-white marmot, nicknamed "the whistler" for its long, piercing alarm call.',
    seasons: { winter: 'Hibernating now, under the snow.' },
  },
  {
    id: 'ptarmigan', name: 'White-tailed ptarmigan', zones: ['alpine'], hab: ['rock', 'meadow'], call: 'ptarmigan',
    text: 'A grouse that lives above tree line all year. It is mottled brown and grey in summer and all white in winter, and its feathered feet work like snowshoes.',
    seasons: { winter: 'All white now, and nearly invisible against the snow.' },
    hint: 'It trusts its camouflage and often sits tight until you are very close.',
  },
  {
    id: 'bighorn', name: 'Bighorn sheep', zones: ['alpine', 'subalpine', 'montane'], hab: ['rock'],
    text: 'Colorado\'s state animal. Rams clash horns during the late-autumn rut, and the crack can carry a long way across a valley.',
    seasons: { autumn: 'The rut is close: rams test each other head-on.' },
  },
  {
    id: 'goat', name: 'Mountain goat', zones: ['alpine'], hab: ['rock'], states: ['CO', 'MT'],
    text: 'At home on ledges that look impossible, in a thick white coat. Not a true goat: it is a wild goat-antelope of its own genus.',
    stateText: { MT: 'Native here in Glacier.', CO: 'Brought to Colorado in the 1940s, and now at home on many high peaks.' },
    hint: 'Keep your distance: goats are drawn to the salt in sweat and urine.',
  },
  {
    id: 'elk', name: 'Elk', zones: ['montane', 'subalpine', 'alpine'], hab: ['meadow', 'forest'], call: 'elkBugle', night: 'any', away: ['winter'],
    text: 'Herds graze high meadows and tundra in summer and move down to lower valleys for the winter.',
    seasons: { autumn: 'The rut: bulls bugle, a rising whistle into a scream, most of all at dawn and dusk. Keep well back.', spring: 'Calves are born in late May and June; give the cows a wide berth.', winter: 'Down in the lower valleys now, out of the deep snow.' },
  },
  {
    id: 'mule-deer', name: 'Mule deer', zones: ['foothills', 'montane', 'subalpine'], hab: ['forest', 'meadow'], night: 'any',
    text: 'Named for its big ears. When alarmed it bounds off on all four feet at once, a gait called stotting.',
  },
  {
    id: 'moose', name: 'Moose', zones: ['montane', 'subalpine'], hab: ['water'],
    text: 'The largest deer, browsing willows along creeks and ponds. It looks calm but can charge: stay well back, above all from a cow with a calf.',
    stateText: { CO: 'Brought back to Colorado in 1978, and now spreading through the high valleys.' },
  },
  {
    id: 'black-bear', name: 'Black bear', zones: ['foothills', 'montane', 'subalpine'], hab: ['forest'], states: ['CO'], away: ['winter'],
    text: 'Despite the name, often brown or cinnamon here. It has a superb nose: keep food stored and never leave it out.',
    seasons: { winter: 'Denned up for the winter.', autumn: 'Feeding almost around the clock to fatten up before winter.' },
  },
  {
    id: 'grizzly', name: 'Grizzly bear', zones: ['montane', 'subalpine', 'alpine'], hab: ['forest', 'meadow'], states: ['WY', 'MT'], away: ['winter'],
    text: 'Grizzlies live here. Carry bear spray where you can reach it, make noise in thick cover and on blind bends, and never approach one.',
    seasons: { winter: 'Denned up for the winter.', autumn: 'Feeding hard before winter, so be especially alert.' },
  },
  {
    id: 'abert', name: 'Abert\'s squirrel', zones: ['montane', 'foothills'], hab: ['forest'], states: ['CO'],
    text: 'A tassel-eared squirrel that lives almost entirely in ponderosa pine, eating its seeds, buds and inner bark.',
    seasons: { winter: 'Its ear tufts are longest now.' },
  },
  {
    id: 'red-squirrel', name: 'Red squirrel', zones: ['subalpine', 'montane'], hab: ['forest'], call: 'chickaree',
    text: 'Also called the chickaree. It scolds from the spruce with a long rattle and stores cones in big piles called middens.',
  },
  {
    id: 'ground-squirrel', name: 'Golden-mantled ground squirrel', zones: ['montane', 'subalpine', 'alpine'], hab: ['rock', 'meadow'], away: ['winter'],
    text: 'Often taken for a chipmunk, but it has no stripes on its face. Please don\'t feed it: people food makes wildlife sick.',
    seasons: { winter: 'Hibernating now.' },
  },
  {
    id: 'snowshoe', name: 'Snowshoe hare', zones: ['subalpine'], hab: ['forest'], night: 'any',
    text: 'Big hind feet carry it over deep snow. It turns white for winter and brown for summer, a change set by the length of the day.',
    seasons: { winter: 'White now, on top of the snow.', summer: 'Brown now.' },
  },
  {
    id: 'lynx', name: 'Canada lynx', zones: ['subalpine'], hab: ['forest'], states: ['CO'], night: 'any',
    text: 'Brought back to Colorado from 1999 and now breeding in the high spruce-fir forests, where it lives largely on snowshoe hares. You are very unlikely to see one.',
  },
  {
    id: 'marten', name: 'American marten', zones: ['subalpine'], hab: ['forest'], night: 'any',
    text: 'A slim, tree-climbing weasel of old spruce-fir forest that hunts red squirrels and voles.',
  },
  {
    id: 'nutcracker', name: 'Clark\'s nutcracker', zones: ['subalpine', 'alpine', 'montane'], hab: ['forest', 'rock'], call: 'nutcracker',
    text: 'A grey-and-black relative of crows that buries tens of thousands of pine seeds each autumn and remembers where a great many of them are, even under snow. The seeds it misses grow into new pines.',
  },
  {
    id: 'canada-jay', name: 'Canada jay', zones: ['subalpine'], hab: ['forest'],
    text: 'Also called the gray jay or "camp robber", for good reason. It stores food for winter in sticky little caches tucked behind bark.',
  },
  {
    id: 'stellers-jay', name: 'Steller\'s jay', zones: ['montane', 'subalpine', 'foothills'], hab: ['forest'], call: 'stellersJay',
    text: 'Crested, deep blue and loud. It can mimic other birds, hawks included.',
  },
  {
    id: 'chickadee', name: 'Mountain chickadee', zones: ['montane', 'subalpine'], hab: ['forest'], call: 'chickadee',
    text: 'The white stripe over its eye sets it apart from other chickadees. Its song is a clear "fee-bee-bee".',
  },
  {
    id: 'hummingbird', name: 'Broad-tailed hummingbird', zones: ['montane', 'subalpine', 'foothills'], hab: ['meadow', 'forest'], present: ['spring', 'summer'], call: 'hummingbird',
    text: 'The male\'s wings make a metallic trill as he flies, which is usually the first thing you notice.',
  },
  {
    id: 'bluebird', name: 'Mountain bluebird', zones: ['montane', 'subalpine', 'alpine'], hab: ['meadow'], present: ['spring', 'summer', 'autumn'],
    text: 'The male is sky-blue all over. It hovers over meadows to catch insects and nests in old woodpecker holes.',
  },
  {
    id: 'rosy-finch', name: 'Brown-capped rosy-finch', zones: ['alpine'], hab: ['rock'], states: ['CO'],
    text: 'One of the few birds that nests on the high peaks, among cliffs above tree line. Nearly all of them live in Colorado.',
  },
  {
    id: 'hermit-thrush', name: 'Hermit thrush', zones: ['subalpine', 'montane'], hab: ['forest'], present: ['spring', 'summer'], call: 'hermitThrush',
    text: 'Its song, a held note and then a fluty spiral, is one of the loveliest sounds in the high forest, often at dusk.',
  },
  {
    id: 'raven', name: 'Common raven', zones: ['foothills', 'montane', 'subalpine', 'alpine'], hab: ['rock', 'meadow', 'forest'], call: 'raven',
    text: 'Bigger than a crow, with a wedge-shaped tail and a deep croak. Ravens play in the wind over ridges, rolling and diving for no clear reason but fun.',
  },
  {
    id: 'dipper', name: 'American dipper', zones: ['montane', 'subalpine', 'foothills'], hab: ['water'], call: 'dipper',
    text: 'A grey songbird that walks underwater along fast streams to feed on insect larvae, bobbing on the rocks between dives. It stays all winter wherever the water stays open.',
  },
  {
    id: 'cutthroat', name: 'Greenback cutthroat trout', zones: ['montane', 'subalpine'], hab: ['water'], states: ['CO'],
    text: 'Colorado\'s state fish. For a while it was thought to be gone; it had survived in a single stream, and is being returned to others.',
  },
  {
    id: 'beaver', name: 'Beaver', zones: ['montane', 'subalpine'], hab: ['water'], call: 'beaver', night: 'any',
    text: 'Its dams make ponds and wet meadows that many other animals depend on. A loud slap of its tail on the water is the alarm.',
  },
  {
    id: 'chorus-frog', name: 'Boreal chorus frog', zones: ['montane', 'subalpine'], hab: ['water'], present: ['spring', 'summer'], call: 'chorusFrog', night: 'any',
    text: 'A frog smaller than a thumb whose call sounds like a thumb run along the teeth of a comb.',
  },
  {
    id: 'boreal-toad', name: 'Boreal toad', zones: ['subalpine'], hab: ['water'], states: ['CO'], present: ['spring', 'summer', 'autumn'],
    text: 'Colorado\'s only high-country toad, listed as endangered in the state after a fungal disease struck it hard.',
  },
  {
    id: 'sandhill', name: 'Sandhill crane', zones: ['montane', 'foothills'], hab: ['water', 'meadow'], states: ['WY'], present: ['spring', 'summer', 'autumn'], call: 'sandhillCrane',
    text: 'Tall grey cranes that nest in the wet meadows of Jackson Hole. Their rolling bugle carries a long way.',
  },
  {
    id: 'loon', name: 'Common loon', zones: ['montane', 'subalpine'], hab: ['water'], states: ['MT'], present: ['spring', 'summer', 'autumn'], call: 'loon', night: 'any',
    text: 'Loons nest on some of Glacier\'s quieter lakes; their wavering wail is a sound of summer nights. Give nesting shores a wide berth.',
  },
  {
    id: 'varied-thrush', name: 'Varied thrush', zones: ['montane', 'subalpine'], hab: ['forest'], states: ['MT'], present: ['spring', 'summer', 'autumn'], call: 'variedThrush',
    text: 'Its song is a long, buzzy whistle on one pitch, then another on a different pitch, from deep in wet forest.',
  },
  {
    id: 'great-horned', name: 'Great horned owl', zones: ['foothills', 'montane', 'subalpine'], hab: ['forest', 'meadow'], night: true, call: 'greatHornedOwl',
    text: 'A big owl with feathered "horns" that hunts at night. Its deep "hoo, h\'HOO, hoo, hoo" carries a long way.',
  },
  {
    id: 'saw-whet', name: 'Northern saw-whet owl', zones: ['montane', 'subalpine'], hab: ['forest'], night: true, call: 'sawWhetOwl',
    text: 'A tiny owl, about the size of a robin. Its call is a long, even series of whistled toots.',
  },
  {
    id: 'coyote', name: 'Coyote', zones: ['foothills', 'montane', 'subalpine', 'alpine'], hab: ['meadow', 'forest'], night: true, call: 'coyote',
    text: 'At home from the plains to above tree line. Families yip and howl together, most often at dusk and at night.',
  },
  {
    id: 'porcupine', name: 'Porcupine', zones: ['montane', 'subalpine'], hab: ['forest'], night: true,
    text: 'A slow climber that eats inner bark in winter. It cannot throw its quills, but keep dogs well away.',
  },
  {
    id: 'bats', name: 'Bats', zones: ['foothills', 'montane', 'subalpine'], hab: ['meadow', 'water', 'forest'], night: true, present: ['spring', 'summer', 'autumn'],
    text: 'Several kinds of bat hunt insects over meadows and lakes on warm nights; watch for them against the last light.',
  },
];

/** The state a route is in, from its region ("… · CO"). */
export function stateOf(route) {
  const m = /·\s*([A-Z]{2})\s*$/.exec(route.region || '');
  return m ? m[1] : 'CO';
}

/**
 * Animals for a stop, best first.
 * @param {{zone: string, hab: Set<string>, season: string, night: boolean, state: string, seed: number}} c
 */
export function animalsFor(c, n = 4) {
  const scored = [];
  for (const a of ANIMALS) {
    if (a.states && !a.states.includes(c.state)) continue;
    if (!a.zones.includes(c.zone)) continue;
    const habit = a.hab.some((h) => c.hab.has(h));
    if (!habit) continue;
    if (c.night ? a.night === undefined && !['elk', 'coyote'].includes(a.id) : a.night === true) continue;
    const absent = a.present && !a.present.includes(c.season);
    if (absent) continue;
    // a steady shuffle per stop, so neighbouring stops show different animals
    const jitter = Math.abs(Math.sin((c.seed + a.id.length * 7.3 + a.name.charCodeAt(0)) * 12.9898)) % 1;
    // asleep or gone for the season: still worth a line, but after the ones about now
    const away = a.away?.includes(c.season) ? 2.2 : 0;
    const score = a.hab.filter((h) => c.hab.has(h)).length + (a.seasons?.[c.season] ? 0.6 : 0) + (a.call ? 0.3 : 0) + jitter * 1.2 - away;
    scored.push([score, a]);
  }
  scored.sort((x, y) => y[0] - x[0]);
  return scored.slice(0, n).map(([, a]) => ({
    id: a.id,
    name: a.name,
    text: [a.stateText?.[c.state], a.text].filter(Boolean).join(' '),
    now: a.seasons?.[c.season] || '',
    hint: a.hint || '',
    call: a.call || null,
  }));
}

/* ---------- local things ---------- */

const PLANTS = {
  alpine: {
    summer: 'Look down: alpine forget-me-nots, sky pilot, and moss campion in tight pink cushions that hug the ground out of the wind. It grows very slowly.',
    spring: 'As the snow pulls back, the first flowers open right at its edge: snow buttercups and marsh marigolds.',
    autumn: 'The tundra turns red and gold as the alpine avens and sedges go dormant.',
    winter: 'Under the snow the cushion plants wait out the winter, insulated by it; wind-scoured ridges stay bare.',
  },
  subalpine: {
    summer: 'Wildflowers in the openings: Colorado blue columbine, the state flower, and paintbrush in reds and pinks. Columbine is protected by state law; please don\'t pick it.',
    spring: 'Glacier lilies push up through the last of the snow.',
    autumn: 'Huckleberry and other undergrowth turn red under the spruce; the first snow often comes in September.',
    winter: 'Snow weighs the spruce and fir boughs down; their narrow spire shape helps them shed it.',
  },
  montane: {
    summer: 'Aspen groves are often a single living thing: the trees sprout from one shared root system, so a whole grove can be one clone.',
    spring: 'Pasqueflowers, among the first to bloom, open on the warm slopes.',
    autumn: 'The aspens turn gold, a grove at a time: each clone changes on its own schedule.',
    winter: 'On a sunny day, put your nose to a ponderosa\'s orange bark: it often smells of vanilla or butterscotch.',
  },
  foothills: {
    summer: 'Ponderosa bark smells of vanilla or butterscotch on warm days.',
    spring: 'Pasqueflowers and sand lilies bloom early on the warm slopes.',
    autumn: 'Scrub oak and sumac turn red on the dry slopes.',
    winter: 'Warm chinook winds can melt the snow here in a day.',
  },
};

// one line about a route's country, where it is safe to say
const ROUTE_NOTES = {
  'trail-ridge-road': 'Rocky Mountain National Park was established in 1915.',
  'sky-pond': 'Rocky Mountain National Park was established in 1915.',
  'pikes-peak': 'Katharine Lee Bates wrote the poem that became "America the Beautiful" after a trip to this summit in 1893.',
  'mount-elbert': 'Mount Elbert, 14,440 ft, is the highest peak in Colorado and in all of the Rocky Mountains.',
  'san-juan-skyway': 'The San Juans are largely volcanic: the remains of huge eruptions around thirty million years ago.',
  'cascade-canyon': 'The Tetons rise straight from the valley floor with no foothills: the range was lifted along a fault while the valley dropped.',
  'going-to-the-sun': 'Around 150 glaciers lay in this park in 1850; by 2015, 26 were still big enough to count as active glaciers.',
};

/** Share of sea-level air pressure (so of oxygen per breath) at h metres (standard atmosphere). */
export const airAt = (h) => Math.pow(1 - 2.25577e-5 * h, 5.25588);
/** Boiling point of water at h metres, °F (about 1 °F lower per 500 ft). */
export const boilF = (h) => 212 - h / 0.3048 / 500;

/**
 * Local notes for a stop.
 * @param {{kind: string, zone: string, season: string, night: boolean, h: number, T: number, route: any, cold: boolean}} c
 */
export function localFor(c) {
  const out = [];
  const plants = PLANTS[c.zone]?.[c.season];
  if (plants) out.push(plants);
  if (c.zone === 'alpine' || Math.abs(c.h - c.T) < 120) {
    out.push('Near tree line the trees grow as krummholz, German for "crooked wood": low mats cropped by wind-blown ice, often with branches only on the downwind side.');
  }
  if (c.zone === 'alpine' && c.season !== 'winter') out.push('Stay on the trail: tundra plants trampled off it can take decades to grow back.');
  switch (c.kind) {
    case 'summit':
    case 'pass':
      if (c.season === 'summer') out.push('Summer thunderstorms build over the peaks most afternoons. Aim to be off high ground by about noon, and head down at the first thunder.');
      else if (c.season === 'winter') out.push('Wind chill up here can be far colder than the thermometer says, and the light fails early.');
      else out.push('Weather turns fast at this height; carry a warm layer even on a blue-sky day.');
      break;
    case 'lake':
    case 'falls':
      out.push('Treat or filter water before you drink it: Giardia lives in mountain streams.');
      if (c.kind === 'falls') out.push('Rocks by falling water stay wet and slick even in dry weather; most accidents here are slips.');
      if (c.season === 'winter') out.push('Ice over moving water and near inlets can be thin even in deep winter.');
      break;
    case 'camp':
      out.push('Camp at least 200 ft from lakes and streams, on durable ground, and pack out everything you bring in.');
      break;
    case 'trailhead':
    case 'visitor':
    case 'town':
      if (c.route.access) out.push(c.route.access);
      break;
    default:
      break;
  }
  if (c.season === 'winter' && c.zone !== 'foothills') out.push('Avalanches release most often on slopes of about 30 to 45 degrees; check the avalanche forecast before going near them.');
  if (c.night) out.push('Let your eyes adjust: after twenty minutes or so away from bright light, you see far more stars.');
  const rn = ROUTE_NOTES[c.route.id];
  if (rn) out.push(rn);
  return out;
}
