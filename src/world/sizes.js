// How much floor each thing of a room takes, across and deep, in metres

export const SIZE = {
  hearth: [2.1, 0.95], barfire: [1.12, 0.36], stove: [0.85, 0.75], drum: [0.8, 0.8], brazier: [0.9, 0.9], wood: [1.1, 0.5],
  bed: [1.15, 2.1], double: [1.7, 2.1], bunk: [1.05, 2.1], cot: [0.85, 2], chest: [0.95, 0.5], armchair: [0.95, 0.9], chair: [0.45, 0.45], sofa: [2.1, 0.9],
  table: [1.45, 1.2], zabuton: [0.58, 0.58], desk: [1.4, 0.7], stand: [0.5, 0.5], bookcase: [1.22, 0.34], clock: [0.54, 0.36], kitchen: [3.42, 0.7], radio: [1.4, 0.65], scope: [0.6, 0.6],
  bench: [2.6, 0.75], boat: [1.15, 3.7], crate: [0.6, 0.6], barrel: [0.62, 0.62], rack: [1.5, 0.45],
  counter: [2.8, 0.75], aisle: [3.4, 0.95], shelves: [3.4, 0.45], fridge: [3.1, 0.8], papers: [1.1, 0.5], tyres: [0.75, 0.75], sacks: [1.1, 0.8],
  seats: [1.95, 0.62], shoes: [1.34, 0.36], hbed: [1, 2.1], gurney: [0.64, 1.95], wheelchair: [0.68, 1.02], labbench: [2.4, 0.8], hood: [1.42, 0.84], theatre: [0.62, 1.95], trolley: [0.68, 0.44], monitor: [0.46, 0.42], clerk: [1.42, 0.72],
  dresser: [1.4, 0.52], heater: [1.3, 0.24], bags: [0.8, 0.5], tub: [0.7, 0.7],
  longtable: [2.8, 0.95], longbench: [2.6, 0.36], rack19: [0.66, 0.66], console: [2.5, 0.95], batteries: [1.25, 0.5], lockers: [1.45, 0.5], generator: [2, 0.95], cabinet: [1.05, 0.42], partition: [1.8, 0.4], vending: [1, 0.82], cans: [1.3, 0.75], water: [1.25, 0.95], beam: [0.5, 1.7],
  tinshelf: [1.5, 0.42], pigeon: [1.4, 0.36], magstand: [0.7, 0.34], scales: [0.5, 0.6], keitruck: [1.5, 3.4], oildrum: [0.6, 0.6], compressor: [1.1, 0.5], toolchest: [0.76, 0.5], easel: [0.8, 0.7], oden: [0.7, 0.6], records: [1.3, 0.36], keyrack: [1, 0.3],
  oratory: [1.56, 1.6], vestments: [1.12, 0.46], staff: [0.34, 0.34],
  narthex: [4.1, 0.4], post: [0.5, 0.5], kneeler: [0.72, 0.86], altar: [2.7, 1.05], pew: [3.8, 0.62], pulpit: [1.15, 1.15], organ: [1.4, 1.5], candles: [0.6, 0.6], font: [0.85, 0.85], tomb: [1.2, 2.3],
  // what a lived-in house is fitted with
  getabako: [0.92, 0.36], umbrellas: [0.26, 0.26], toilet: [0.44, 0.74], squat: [0.5, 0.74], bathtub: [1.3, 0.8], washplace: [0.62, 0.42], washstand: [0.64, 0.5], washer: [0.62, 0.6], basket: [0.42, 0.32],
  sink: [2.04, 0.64], icebox: [0.62, 0.66], diner: [1.2, 0.76], seat: [0.42, 0.46], cupboard: [0.92, 0.42], tvset: [1, 0.46], closet: [1.7, 0.8], alcove: [1.7, 0.6], westbed: [1.02, 2.06], studydesk: [1.12, 0.62],
  swivel: [0.5, 0.5], wardrobe: [0.92, 0.56], heatfan: [0.5, 0.28], quartz: [0.46, 0.26], bowl: [0.46, 0.4], carbon: [0.3, 0.34], twobar: [0.54, 0.3], oilfins: [0.66, 0.34], panelheat: [0.76, 0.28], roomfir: [0.8, 0.8], cubes: [0.84, 0.32], phone: [0.42, 0.32], piano: [1.48, 0.62], sewing: [0.9, 0.48], lowtable: [1.1, 0.6], plant: [0.4, 0.4], boxes: [0.9, 0.62], sheeted: [1.5, 0.8],
  breadrack: [1.24, 0.46], breadtable: [1.44, 0.84], till: [1.3, 0.6], oven: [1.3, 0.96], mixer: [0.62, 0.72], worktable: [1.7, 0.8],
  postcounter: [2.4, 0.62], formdesk: [1.3, 0.46], poboxes: [1.3, 0.34], teller: [0.72, 0.74], safe: [0.72, 0.68], mailbags: [1.1, 0.8], officedesk: [1.2, 0.72], files: [0.92, 0.44],
  hallcounter: [3, 0.66], copier: [0.92, 0.7], valleymodel: [1.7, 1.2], banner: [0.44, 0.44], council: [2.6, 1.1], lockbox: [0.92, 0.42], sinklet: [1.2, 0.56], tvstool: [0.56, 0.42], floorlamp: [0.4, 0.4], drinkfridge: [0.7, 0.66], magazines: [2.4, 0.42], barcounter: [2.2, 0.55], barstool: [0.36, 0.36], bottleshelf: [2.2, 0.32], stool: [0.36, 0.36], altarcase: [0.72, 0.5], kerbs: [0.4, 0.4], bigtub: [2.4, 1.5], waterheater: [0.7, 0.62],
  depotbench: [2.04, 0.5], leverframe: [1.02, 0.46], tokenbox: [0.52, 0.42], mikoshi: [1.5, 2.4], taiko: [1.12, 0.8], nagamochi: [1.48, 0.6], matoi: [0.46, 0.46],
  bandai: [1.6, 0.56], basketshelf: [1.5, 0.42], kneader: [0.86, 1.0], pool: [3.64, 1.64],
};
// what lies so flat you step over it
export const SOFT = new Set(['zabuton', 'squat', 'bed', 'double']);
// how much higher you stand on what lies there
export const LYING = { bed: 0.12, double: 0.12 };
// how high the tall ones are
export const TALL = { bookcase: 1.95, clock: 2.05, cabinet: 1.9, rack19: 2, lockers: 1.9, vending: 1.8, cupboard: 1.86, icebox: 1.62, wardrobe: 1.86, closet: 2.3, alcove: 2.3, files: 1.8, poboxes: 1.7, breadrack: 1.6, oven: 1.75, teller: 1.5, lockbox: 1.8, washstand: 1.86, piano: 1.2, tokenbox: 1.38, mikoshi: 2, taiko: 1.6, matoi: 2.3 };
