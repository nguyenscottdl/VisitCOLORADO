/* Pikes Peak racing sub-site — the facts, in one place.

   Sources (read December 2026):
   - PPIHC history page and all-time "Kings of the Mountain" list (1916–2025),
     ppihc.org; 2026 winner from the same history page.
   - PPIHC Hall of Fame page, 2024 and 2027 inductee announcements.
   - PPIHC "Course Reference Point Name Origins" (corner names, paraphrased).
   - Visit Colorado Springs: Pikes Peak and Pikes Peak Highway pages.
   - Drive notes for the in-between mile markers: pikespeak.us.com.
   - Climbkhana: Motor1, 25 Sep 2017 (video id, car, directors).
   - Colorado tracks: RMPBS, NASCAR.com, CBS Colorado, Denver Gazette.
   Times are as the race lists them. Where a source left a gap, the gap stays. */

export const RACE = {
  next: { running: 105, date: '2027-06-27T07:30:00-06:00', label: 'Sunday, June 27, 2027', week: 'June 21–27' },
  miles: 12.42,
  turns: 156,
  startFt: 9390,
  finishFt: 14115,
  first: 1916,
  runnings: 104, // through 2026
  record: { time: '7:57.148', who: 'Romain Dumas', car: 'Volkswagen I.D. R Pikes Peak', year: 2018 },
  moto: { time: '9:44.963', who: 'Rennie Scaysbrook', car: 'Aprilia Tuono V4 1100', year: 2019 },
};

export const ROAD = {
  miles: 19,
  gateFt: 7400,
  built: 1915,
};

/* Stops up the Pikes Peak Highway, by mile marker. `mi` places them on the
   OSM line (scaled to the road's 19 miles). The flags on the map are these. */
export const STOPS = [
  { mi: 0, name: 'Gateway', kind: 'junction', ft: 7400, note: 'The toll gate in Cascade, just west of Colorado Springs. The road starts at about 7,400 ft.' },
  { mi: 2, name: 'Crowe Gulch', kind: 'camp', note: 'A picnic ground just past Mile 2, soon after your first look at the summit.' },
  { mi: 3, name: 'Bigfoot crossing', kind: 'view', note: 'The famous Bigfoot crossing sign, just after Mile 3.' },
  { mi: 6, name: 'Crystal Reservoir', kind: 'visitor', note: 'Visitor center, food, gifts and fishing just after Mile 6. The water and the peak make the classic photo.' },
  { mi: 7, name: 'Start line', kind: 'junction', ft: 9390, race: true, note: 'The Hill Climb starts here: 12.42 miles and 156 turns to the top. In summer, a timed-entry permit is needed past Mile 7.' },
  { mi: 9.5, name: 'Halfway Picnic Ground', kind: 'camp', race: true, note: 'Between Miles 9 and 10: halfway from the start line to Glen Cove.' },
  { mi: 11.5, name: 'Old ski area', kind: 'view', race: true, note: 'The Pikes Peak Ski Area ran here from 1939 to 1984. You can still see where the runs were.' },
  { mi: 13, name: 'Glen Cove', kind: 'visitor', race: true, note: 'Glen Cove Inn: food, restrooms, and a brake check on the way down. Frank Tweed settled a cabin here in 1886.' },
  { mi: 14.5, name: "The W's", kind: 'view', race: true, note: 'The switchbacks above the tree line. Racers count their four legs.' },
  { mi: 16, name: "Devil's Playground", kind: 'view', ft: 13071, race: true, note: 'Named for the lightning storms that play over these rocks. A good place to park and walk around.' },
  { mi: 16.9, name: 'Bottomless Pit', kind: 'view', race: true, note: 'Just before Mile 17: look over the rock wall into a long, long drop.' },
  { mi: 19, name: 'Summit', kind: 'summit', ft: 14115, race: true, note: 'The Summit Visitor Center (opened 2021) and the donuts made above 14,000 ft. About 30 °F colder than town.' },
];

/* The race course's named corners and places, in order, with where the names
   came from (paraphrased from the PPIHC's own notes). */
export const CORNERS = [
  ['Start Line', 'At 9,390 ft, just past Mile 7.'],
  ["Engineer's Corner", 'So many drivers missed it that people said you had to be an engineer to get round.'],
  ['Halfway Picnic Grounds', 'Riders coming up on horseback were told they were halfway here.'],
  ["Gayler's Straits", 'A highway man, Tom Gayler, fell asleep driving gas to the top and rolled three times. He was not badly hurt.'],
  ['Brown Bush Corner', 'A brown bush once grew on the right. The bush went; the name stayed.'],
  ['Big Spring', 'A spring runs here all year and drains under the road.'],
  ['Blue Sky', 'Coming into this left-hander, all you could see was blue sky.'],
  ['11 Mile Water Station', 'Standpipes with faucets and hoses, where drivers cooled their radiators.'],
  ["Heitman's Hill", 'Chuck Heitman of Colorado Springs went over the edge here and bailed out. Only his pride was hurt.'],
  ['Grouse Hill', 'Flocks of grouse used to be seen here in the mornings.'],
  ["Gilly's Corner", 'Gilly, a highway patrolman, rolled his car on this corner.'],
  ['Ski Area', 'The Pikes Peak Ski Area ran here from 1939 to 1984.'],
  ['Tin Barn', 'A barn built by the Civilian Conservation Corps, who helped build the highway. Its foundation is still there.'],
  ['Glen Cove', 'Frank Tweed settled a cabin here in 1886; an inn followed for tourists on horseback.'],
  ["George's Corner", 'On race eve road crews guarded the corners from corner-cutters. George Pusnick claimed this one.'],
  ['Elk Park', 'Named for the elk herds once often seen here.'],
  ['Ragged Edge', 'The ragged rock edge on the left of the road.'],
  ['Double Cut', 'The road once split around a hill, so racers could pick a side. The hill was later removed.'],
  ["The W's", 'The switchbacks, numbered by their four legs so racers can count the corners to come.'],
  ["Devil's Playground", 'Lightning storms here are frequent and fierce: a frightening place to wait one out.'],
  ['Bottomless Pit', 'From the rock wall you can barely see the bottom.'],
  ['Cog Cut', "The highway's closest point to the Cog Railway: you might see a train."],
  ['Olympic', 'The edge of a drop of about 2,000 ft. The Olympic flag once flew from the Summit House, in view from here.'],
  ['Finish Line', 'The summit, 14,115 ft.'],
];

/* Timestamps: the winning runs that set course records, and the moments
   around them (from the all-time Kings of the Mountain list). */
export const TIMELINE = [
  { y: 1916, t: '20:55.600', who: 'Rea Lentz', car: 'Romano Special', tag: 'First race', note: 'Spencer Penrose races cars up his new highway to bring visitors. A homemade car wins.' },
  { y: 1917, tag: 'No race', note: 'No race in 1917–1919 (World War I) or 1942–1945 (World War II).' },
  { y: 1923, t: '18:47.000', who: 'Glen Shultz', car: 'Hudson Essex', tag: 'Record' },
  { y: 1925, t: '17:48.400', who: 'Charles M. Myers', car: 'Chandler Special', tag: 'Record' },
  { y: 1932, t: '16:47.200', who: 'Glen Shultz', car: 'Shultz/Stutz Special', tag: 'Record', note: 'His sixth of seven wins.' },
  { y: 1934, t: '16:01.800', who: 'Louis Unser', car: 'Stutz Special', tag: 'Record', note: 'The first of nine wins for “Uncle Louie” Unser.' },
  { y: 1946, t: '15:28.700', who: 'Louis Unser', car: 'Maserati', tag: 'Record', note: 'The first race after the war.' },
  { y: 1954, t: '14:39.700', who: 'Keith Andrews', car: 'Joe Hunt', tag: 'Record' },
  { y: 1956, t: '14:27.000', who: 'Bobby Unser', car: 'Unser Special', tag: 'Record', note: 'The first of Bobby Unser’s ten wins, the most of anyone.' },
  { y: 1962, t: '12:05.800', who: 'Bobby Unser', car: 'Unser Special', tag: 'Record' },
  { y: 1968, t: '11:54.900', who: 'Bobby Unser', car: 'Rislone Special', tag: 'Record' },
  { y: 1983, t: '11:38.300', who: 'Al Unser Jr.', car: 'Wieslawski Wells Coyote Chevy', tag: 'Record' },
  { y: 1985, t: '11:25.390', who: 'Michèle Mouton', car: 'Audi Sport Quattro', tag: 'Record', note: 'The first woman to win overall, in a rally car on the gravel.' },
  { y: 1987, t: '10:47.850', who: 'Walter Röhrl', car: 'Audi Sport Quattro', tag: 'Record', ph: 'audi-s1-1987' },
  { y: 1988, t: '10:47.220', who: 'Ari Vatanen', car: 'Peugeot 405 Turbo 16', tag: 'Record', note: 'The run in the short film “Climb Dance”.', ph: 'peugeot-405-t16' },
  { y: 1994, t: '10:04.060', who: 'Rod Millen', car: 'Toyota Celica', tag: 'Record' },
  { y: 2007, t: '10:01.408', who: 'Nobuhiro Tajima', car: 'Suzuki XL7', tag: 'Record' },
  { y: 2011, t: '9:51.278', who: 'Nobuhiro Tajima', car: 'Suzuki SX4', tag: 'Record', note: 'The first winning run under ten minutes.', ph: 'tajima-2011' },
  { y: 2012, t: '9:46.164', who: 'Rhys Millen', car: 'Hyundai Genesis Coupe', tag: 'Paved', note: 'The record on the road paved all the way to the top.' },
  { y: 2013, t: '8:13.878', who: 'Sébastien Loeb', car: 'Peugeot 208 T16 Pikes Peak', tag: 'Record', note: '1:32 off the record in one run.' },
  { y: 2015, t: '9:07.222', who: 'Rhys Millen', car: 'eO PP03', tag: 'Electric', note: 'An electric car wins overall.' },
  { y: 2018, t: '7:57.148', who: 'Romain Dumas', car: 'Volkswagen I.D. R Pikes Peak', tag: 'Record', note: 'Electric, and the first run under eight minutes. Still the record.', ph: 'vw-idr' },
  { y: 2021, t: '5:55.246', who: 'Robin Shute', car: 'Wolf GB08 TSC-LT', tag: 'Shortened', note: 'Weather moved the finish down to Mile 16.' },
  { y: 2023, t: '8:40.080', who: 'Robin Shute', car: 'Wolf TSC-FS', tag: 'Win', note: 'His fourth win in five years.' },
  { y: 2024, t: '8:53.553', who: 'Romain Dumas', car: 'Ford F-150 Lightning SuperTruck', tag: 'Electric' },
  { y: 2025, t: '3:37.196', who: 'Simone Faggioli', car: 'Nova Proto NP01', tag: 'Shortened', note: 'Weather cut the course at Glen Cove.' },
  { y: 2026, t: '8:18.202', who: 'Romain Dumas', car: 'Ford Super Mustang Mach-E', tag: 'Win', note: 'His sixth King of the Mountain title.' },
  { y: 2027, tag: 'Next', note: '105th running: Sunday, June 27, 2027, from 7:30 a.m.' },
];

/* King of the Mountain titles (overall wins), counted from the official
   all-time list, 1916–2025, plus 2026. */
export const KINGS = [
  ['Bobby Unser', 10, '1956–1986'],
  ['Louis Unser', 9, '1934–1953'],
  ['Glen Shultz', 7, '1923–1933'],
  ['Nobuhiro Tajima', 7, '1995–2011'],
  ['Romain Dumas', 6, '2014–2026'],
  ['Al Rogers', 5, '1940–1951'],
  ['Rod Millen', 5, '1994–1999'],
  ['Robby Unser', 4, '1989–2004'],
  ['Robin Shute', 4, '2019–2023'],
];
export const UNSER_TITLES = 26; // Louis 9, Bobby 10, Al 2, Al Jr. 1, Robby 4

/* The Hill Climb Hall of Fame, by class. `note` only where a source gives one. */
export const HALL = [
  { y: 2027, people: [
    { n: 'Butch Hardman', note: '28 runs up the mountain. In 1987 he drove an Open Wheel car to the top, then took a helicopter down to race a Stock Car.' },
    { n: 'Dan “Bud” & David Hoffpauir', note: 'Brothers behind Loophole Racing. David crewed for David Donner, Bobby Unser Jr. and Paul Dallenbach. Inducted posthumously.' },
    { n: 'Errol Kobilan', note: 'King of the Mountain in 1974 and 1978.' },
    { n: 'Tom Osborne', note: 'Chairman of the Hill Climb board from 2012 to 2021.' },
    { n: 'Ari Vatanen', note: '1988 King of the Mountain in a Peugeot 405 Turbo 16, the run in “Climb Dance”.' },
  ] },
  { y: 2025, people: [{ n: 'Michèle Mouton', l: '1951–', note: '1985 King of the Mountain.' }] },
  { y: 2024, people: [
    { n: 'Mickey “Beck” Bechtelheimer', l: '1933–2025', note: 'Called the action at Colorado tracks for 49 years, and on race-day radio.' },
    { n: 'Ted Foltz', l: '1933–2014', note: 'King of the Mountain in 1970 and 1980; helped build the first race car museum in Manitou Springs.' },
    { n: 'Clint Vahsholtz', l: '1971–', note: '2020 King of the Mountain, with 24 division wins: the most in the race’s history.' },
  ] },
  { y: 2022, people: [
    { n: 'David Bachoroski', l: '1944–' }, { n: 'The Dallenbach Family' }, { n: 'Robert J. “Bob” Gillis', l: '1943–' },
    { n: 'Grier P. Manning', l: '1929–2017' }, { n: 'Joyce Thompson Ford', l: '1933–2021' }, { n: 'Gary Trachy & Greg Tracy' },
    { n: 'Wes Vandervoort', l: '1926–1993' }, { n: 'John Wells', l: '1942–2023' },
  ] },
  { y: 2020, people: [
    { n: 'Stanley DeGeer', l: '1916–2009' }, { n: 'Carlin Dunne', l: '1983–2019' }, { n: 'William J. Hybl', l: '1942–' },
    { n: 'Al Unser', l: '1939–2021' }, { n: 'Art Walsh', l: '1930–2011' },
  ] },
  { y: 2018, people: [
    { n: 'Davey Durelle', l: '1963–' }, { n: 'Randy Schranz', l: '1948–' }, { n: 'Glen Shultz', l: '1892–1936' },
    { n: 'Leonard & Barb Vahsholtz' }, { n: 'Jeff Zwart', l: '1955–' },
  ] },
  { y: 2016, people: [
    { n: 'Joshua J. “JC” Agajanian', l: '1913–1984' }, { n: 'Sonny Anderson & Bill Brokaw' }, { n: 'The Donner Family' },
    { n: 'Rod Millen', l: '1951–' }, { n: 'Nobuhiro “Monster” Tajima', l: '1950–' }, { n: 'Charles L. “Charley” Tutt IV', l: '1939–2018' },
  ] },
  { y: 2014, people: [{ n: 'Frank & Kaye Peterson' }] },
  { y: 2000, people: [{ n: 'Nicholas J. “Nick” Sanborn Jr.', l: '1935–1999' }] },
  { y: 1997, people: [
    { n: 'Spencer “Speck” Penrose', l: '1865–1939', note: 'Built the highway in 1915 and started the race in 1916.' },
    { n: 'James J. “Jim” Reilly', l: '1925–2010' }, { n: 'Alfred C. “Al” Rogers', l: '1909–1954' },
    { n: 'William Thayer Tutt', l: '1912–1989' }, { n: 'Louis “Uncle Louie” Unser Jr.', l: '1896–1979' },
    { n: 'Robert W. “Bobby” Unser', l: '1934–2021' },
  ] },
];

/* Racing in Colorado, beyond the mountain.
   `map`: the track as drawn in OpenStreetMap (highway=raceway ways, read
   December 2026; © OpenStreetMap contributors, ODbL), simplified to a few
   metres and given in metres east/north of the track's middle.
   `photo`: a freely licensed photo in photos.js, where Commons has one. */
export const TRACKS = [
  { name: 'Pikes Peak International Raceway', where: 'Fountain', kind: '1-mile oval', note: 'Opened in 1997; IndyCar raced here until 2005. It is set to close after the 2026 season.', photo: 'ppir-aerial',
    map: [[[-195,136],[-208,92],[-210,69],[-206,24],[-190,-42],[-166,-107],[-139,-161],[-67,-264],[-36,-298],[17,-341],[58,-360],[102,-368],[124,-367],[169,-356],[208,-334],[240,-301],[261,-263],[271,-219],[269,-174],[246,-111],[86,165],[54,197],[15,220],[-29,230],[-74,229],[-117,215],[-155,190],[-195,136]],[[-208,92],[-162,136],[-138,142],[-120,137],[-105,115],[-108,64],[-101,41],[-75,25],[-47,28],[-30,23],[-19,12],[-10,-19],[-1,-33],[71,-83],[88,-86],[109,-80],[120,-69],[127,-43],[124,-28],[-13,105],[-35,141],[-36,167],[-18,186],[6,184],[140,75]],[[30,-348],[-209,75]],[[38,-352],[108,-349],[170,-318],[200,-288],[221,-251],[233,-211],[237,-169],[234,-90]],[[-23,118],[-50,124],[-105,101]],[[-46,123],[-48,103],[-32,79],[-37,65],[-42,62],[-55,66],[-77,83],[-106,85]],[[-13,105],[37,111],[82,79],[114,20],[113,11],[101,-4]],[[55,40],[29,44],[7,36],[-11,15],[-14,-4]],[[0,186],[-36,194],[-95,186],[-134,167],[-162,136]]] },
  { name: 'High Plains Raceway', where: 'Deer Trail', kind: 'Road course · 2.5 mi · 15 turns', note: 'Built in 2009 by Colorado’s amateur racing clubs, who own it.',
    map: [[[-95,-51],[-110,-10],[-118,34],[-108,96],[-110,125],[-122,163],[-157,234],[-157,256],[-141,285],[-42,399],[-23,409],[-5,412],[15,406]],[[-95,-51],[-64,-4],[-36,7],[0,5],[47,-7],[58,-15],[79,-56],[92,-69],[110,-78],[159,-87]],[[-3,-235],[-160,-230],[-177,-222],[-192,-207],[-259,-119]],[[-3,-235],[-33,-209],[-46,-185],[-81,-87]],[[581,-249],[-3,-235]],[[15,406],[29,396],[37,381],[41,357],[36,338],[-15,261],[-28,207],[-13,46],[-7,15],[0,5]],[[-414,-22],[-381,12],[-349,28],[-293,28],[-246,2],[-128,-111],[-108,-123],[-87,-118],[-80,-106],[-81,-87],[-95,-51]],[[522,-162],[547,-163],[562,-155],[643,-21],[681,-11],[703,-20],[715,-33],[720,-56],[716,-172],[712,-185],[628,-237],[581,-249]],[[-475,-224],[-497,-235],[-530,-235],[-541,-227],[-547,-206],[-543,-193],[-414,-22]],[[159,-87],[522,-162]],[[-259,-119],[-270,-108],[-285,-103],[-319,-112],[-475,-224]]] },
  { name: 'Pueblo Motorsports Park', where: 'Pueblo', kind: '2.2-mile road course · drag strip', note: 'Built in the early 1970s beside Lake Pueblo.',
    map: [[[120,374],[234,123],[236,107],[226,80],[150,-8],[111,-31],[90,-31],[24,-13],[9,-3],[-17,34],[-36,45],[-76,47],[-84,44],[-93,30],[-92,18],[-80,-4],[-37,-48],[-7,-64],[96,-100],[114,-113],[119,-123],[128,-201],[153,-273],[172,-361],[169,-432],[178,-551],[166,-574],[145,-582],[-91,-583]],[[-91,-583],[-98,-582],[-107,-570],[-401,575],[-428,665]],[[-321,256],[-317,309],[-307,332],[-291,351],[-278,362],[-241,378],[-227,380],[-201,375],[-168,355],[-155,334],[-149,312],[-145,204],[-139,184],[-116,167],[-36,146],[-19,147],[3,160],[16,189],[25,311],[32,372],[39,390],[60,405],[89,405],[107,394],[120,374]],[[75,-342],[65,-348],[68,-378],[76,-385],[87,-384],[92,-376],[87,-348],[75,-342]]] },
  { name: 'Colorado National Speedway', where: 'Dacono', kind: '⅜-mile asphalt oval', note: 'Opened in 1965 as a dirt mile; the state’s last asphalt short track, with NASCAR weekly racing.',
    map: [[[-66,57],[-67,-66],[-63,-78],[-53,-95],[-44,-103],[-32,-112],[-17,-119],[2,-122],[20,-119],[35,-113],[48,-102],[58,-89],[66,-74],[69,-53],[69,63],[64,76],[55,89],[43,100],[33,107],[3,116],[-15,115],[-30,110],[-42,102],[-54,88],[-66,57]],[[69,59],[59,41],[-48,-39],[-58,-48],[-67,-62]],[[-66,57],[-56,39],[-48,31],[52,-36],[61,-45],[68,-58]]] },
  { name: 'Bandimere Speedway', where: 'Morrison → Hudson', kind: 'Drag strip', note: '65 years of drag racing ended in October 2024. A new speedway is planned near Hudson.', photo: 'bandimere-start',
    map: [[[58,-543],[-58,543]]] },
];

export const MOUNTAIN_EVENTS = [
  { name: 'Pikes Peak International Hill Climb', when: 'June', note: 'Since 1916. The 105th running is June 27, 2027.' },
  { name: 'Pikes Peak APEX', when: 'June', note: 'Mountain-bike racing around the peak.' },
  { name: 'Pikes Peak Marathon & Ascent', when: 'September', note: 'Up the Barr Trail to the summit, and for the marathon, back down.' },
];

export const VIDEO = {
  id: 'Hg6L_7qLIEQ',
  title: 'Climbkhana: Pikes Peak',
  year: 2017,
  note: 'Ken Block (1967–2023) and the Hoonicorn V2, a 1965 Ford Mustang with twin turbos and about 1,400 hp on methanol, sliding up the Pikes Peak Highway. Co-directed by Pikes Peak veteran Jeff Zwart and Brian Scotto.',
};

export const SOURCES = [
  ['PPIHC · History & records', 'https://ppihc.org/history/'],
  ['PPIHC · Kings of the Mountain', 'https://ppihc.org/quicklinks/kings-of-the-mountain/'],
  ['PPIHC · Hall of Fame', 'https://ppihc.org/hall-of-fame/'],
  ['PPIHC · 105th running date', 'https://ppihc.org/?p=22384'],
  ['PPIHC · Course name origins', 'https://ppihc.org/wp-content/uploads/PPIHC-Course-Reference-Point-Name-Origins.pdf'],
  ['Visit COS · Pikes Peak', 'https://www.visitcos.com/things-to-do/pikes-peak/'],
  ['Visit COS · Pikes Peak Highway', 'https://www.visitcos.com/things-to-do/pikes-peak/pikes-peak-highway/'],
  ['Drive to the Summit (mile notes)', 'https://pikespeak.us.com/?p=2421'],
  ['Motor1 · Climbkhana', 'https://www.motor1.com/news/181501/ken-block-pikes-peak-video/'],
  ['RMPBS · High Plains Raceway', 'https://www.rmpbs.org/blogs/outdoors/high-plains-raceway'],
  ['NASCAR · Colorado National Speedway', 'https://www.nascar.com/news-media/2025/08/07/colorado-national-speedway-short-track/'],
  ['Wikimedia Commons · Hill Climb photos', 'https://commons.wikimedia.org/wiki/Category:Pikes_Peak_International_Hill_Climb'],
  ['USGS The National Map · aerial imagery', 'https://www.usgs.gov/programs/national-geospatial-program/national-map'],
  ['OpenStreetMap · roads and track outlines', 'https://www.openstreetmap.org/copyright'],
];
