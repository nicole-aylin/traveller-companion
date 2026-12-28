// Trade economics data (spec 11): GURPS Traveller: Far Trader (FT) and Stars Without Number: Suns of Gold (SoG).
// Neither book uses the Mongoose engine; these tables supply structure and numbers, every roll stays Mongoose.
// FT tables were read from the scanned pages (printed page = PDF − 1). Prose entries are written fresh, not quoted.
// Data only, like rules.js.

// ---------- §1 World economics (FT p.11-14) ----------
// TL modifier (FT p.11): [highest TL of the band, modifier]; TL 14+ continue the pattern (interpretation E1)
export const FT_TL_MOD = [[2, -0.5], [5, 0], [8, 0.5], [11, 1], [13, 1.5], [15, 2], [99, 2.5]];
// Port modifier (FT p.12): rows UWTN 7+, 6-6.5, 5-5.5, 4-4.5, 3-3.5, 2-2.5, 1-1.5, <1; columns V IV III II I 0 (A B C D E X)
export const FT_PORT_MOD = [
  [0, -1, -1.5, -2, -2.5, -5],
  [0, -0.5, -1, -1.5, -2, -4.5],
  [0, 0, -0.5, -1, -1.5, -4],
  [0.5, 0, 0, -0.5, -1, -3.5],
  [0.5, 0.5, 0, 0, -0.5, -3],
  [1, 0.5, 0.5, 0, 0, -2.5],
  [1, 1, 0.5, 0.5, 0, 0],
  [1.5, 1, 1, 0.5, 0.5, 0],
];
// Tariff range by port modifier (FT p.13 sidebar); positive modifiers read as 0 (interpretation)
export const FT_TARIFF = [[0, '0-10%'], [-0.5, '10-50%'], [-1, '50-100%'], [-1.5, '100-200%'], [-99, '200% or more']];
// Base per-capita income by TL (FT p.14), Cr per year; above TL 13 ×1.6 per TL (interpretation E1)
export const FT_PCI = [55, 85, 135, 220, 350, 560, 895, 1430, 2290, 3660, 5860, 9375, 15000, 24400];
export const FT_PCI_CLASS = { Ri: 1.6, In: 1.4, Ag: 1.2, Po: 0.8, Ex: 0.8, Ni: 0.8 };

// ---------- §2 Bilateral trade (FT p.14-19) ----------
// Distance modifier (FT p.15): [highest parsecs of the band, modifier]
export const FT_DIST_MOD = [[1, 0], [2, 0.5], [5, 1], [9, 1.5], [19, 2], [29, 2.5], [59, 3], [99, 3.5], [199, 4], [299, 4.5], [599, 5], [999, 5.5], [Infinity, 6]];
// Long-haul tonnage modifier (FT p.16), credits unaffected
export const FT_LONG_HAUL = [[49, 0], [99, -0.5], [499, -1], [999, -1.5], [Infinity, -2]];
// FT p.16-17 volume columns are half-decade bands offset from the credits column:
// credits(b): b = n → 10^n to 5×10^n, b = n.5 → 5×10^n to 10^(n+1) (b 0 = 0-5).
// Tons per year = credits(b − 4), tons per week = credits(b − 5.5); passengers per year = credits(b − 5.5), per week = credits(b − 7).
export const FT_OFFSET = { credits: 0, tonsYear: 4, tonsWeek: 5.5, paxYear: 5.5, paxWeek: 7 };
// The free-trader daily columns don't follow the pattern: [BTN, low, high] (FT p.16, p.17)
export const FT_TONS_DAY = [[6.5, 0, 5], [7, 5, 10], [7.5, 10, 50], [8, 10, 50], [8.5, 50, 100], [9, 100, 500], [9.5, 500, 1000], [10, 1000, 5000]];
export const FT_PAX_DAY = [[7, 0, 5, 'week'], [7.5, 5, 10, 'week'], [8, 0, 5], [8.5, 5, 10], [9, 5, 10], [9.5, 10, 50], [10, 50, 100]];
// Route classes (FT p.18-19) and the free traders' share of freight (FT p.24; house 15%, interpretation E9)
export const FT_ROUTE = [
  { key: 'main', name: 'Main', btn: 10, share: 0.02, width: 3.2 },
  { key: 'feeder', name: 'Feeder', btn: 9, share: 0.15, width: 2 },
  { key: 'minor', name: 'Minor', btn: 8, share: 0.15, width: 1.1 },
];
export const TRAFFIC_CLASS = { main: 'Main Route', feeder: 'Feeder Route', minor: 'Backwater', none: 'Frontier' };

// ---------- §3 Freight rates (FT p.22-23) ----------
// Average freight rates, Cr per ton per parsec: [weeks booked ahead, 1 parsec, 2+ parsecs, express]
export const FT_FREIGHT_RATE = [[16, 450, 400, 800], [12, 505, 450, 885], [8, 570, 505, 975], [4, 640, 570, 1075], [2, 670, 605, 1130], [0, 700, 650, 1200]];
// Liner cargo by jump capability (FT p.23): [jump, Cr per jump, Cr per parsec]
export const FT_LINER = [[1, 435, 435], [2, 725, 365], [3, 1125, 375]];
// Weekly series (FT p.24, p.35-36)
export const SERIES = { rate: { vol: 0.025, regress: 0.2 }, freight: { vol: 0.25, regress: 0.2 }, pax: { vol: 0.02, regress: 0.2 }, paxVol: { vol: 0.25, regress: 0.2 } };
export const SPECIAL_HANDLING = [['', 'None', 0], ['bio', 'Biohazard', -1], ['corrosive', 'Corrosive', -1], ['explosive', 'Explosive', -2], ['flammable', 'Flammable', -1]];

// ---------- §4 Friction and trouble (SoG p.13-14, p.19-23; formula house, interpretation E14) ----------
export const FRICTION_BASE = 2;
export const FRICTION_TARIFF = pm => (pm >= -0.5 ? 0 : pm >= -1.5 ? 1 : 2);
export const FRICTION_LAW = law => (law >= 10 ? 2 : law >= 8 ? 1 : 0);
export const FRICTION_GOV = gov => ([0, 7].includes(gov) ? [1, 'disorder'] : [6, 11, 13, 14, 15].includes(gov) ? [1, 'rapacious'] : [0, '']);
export const FRICTION_ZONE = { A: 1, R: 2 };
// SoG world types (p.20-23) and their trouble tables, rewritten for the Third Imperium.
// Each table: two delays (weeks), two cargo losses (×10% of the lot), two Friction spikes (SoG p.19).
export const SOG_TYPES = {
  alien: { name: 'Alien', threshold: 4, table: [
    ['loss', '1D4', 'Handlers unfamiliar with the cargo damage part of it'],
    ['loss', '1D4', 'A native pest gets into the hold'],
    ['delay', '2', 'Local rites must be observed before any deal closes'],
    ['delay', '1D6+1', 'Native buyers distrust the goods; finding one takes time'],
    ['friction', '1D4+1', 'The goods turn out to upset native biology; the price must change'],
    ['friction', '1D4', 'An unexplained native custom raises the price'],
  ] },
  savage: { name: 'Savage', threshold: 5, table: [
    ['friction', '1D6', 'A local warlord demands his "tax" for safe passage'],
    ['loss', '1D6', 'Fighting near the landing field burns part of the cargo'],
    ['delay', '1D4', 'Raiders on the roads stop anything moving'],
    ['loss', '1D4', 'Desperate locals carry off what they can'],
    ['friction', '2', 'The strongman who protects the port wants a bigger share'],
    ['delay', '1D6+1', 'The town the buyer lives in is under siege'],
  ] },
  tyrannical: { name: 'Tyrannical', threshold: 4, table: [
    ['friction', '1D4+1', 'A ministry official needs persuading'],
    ['loss', '1D6', 'State security confiscates part of the cargo "for the people"'],
    ['delay', '1D4', 'Every crate must be inspected by the planetary police'],
    ['friction', '1D6', 'The secret police take an interest in the crew; it costs to make them lose it'],
    ['friction', '1D6', 'The ruler announces a new levy on offworld trade'],
    ['delay', '1D6+1', 'The crew is held for questioning as suspected agitators'],
  ] },
  primitive: { name: 'Primitive', threshold: 3, table: [
    ['delay', '1D6+1', 'Two local lords argue over who collects the dues'],
    ['friction', '1D4', 'The offworlders frightened the locals; trust has to be bought back'],
    ['friction', '1D4', 'The priests want gifts before they bless the bargain'],
    ['delay', '1D4', 'Sickness has laid up the porters'],
    ['loss', '1D4', 'Beasts or bandits get at the stockpile'],
    ['loss', '1D4', 'Rain soaks the goods waiting on the open field'],
  ] },
  decadent: { name: 'Decadent', threshold: 4, table: [
    ['friction', '2', 'A bored official skims to pay for his habits'],
    ['delay', '1D4+1', 'The merchants can\'t be bothered to finish the deal this week'],
    ['loss', '5', 'A noble takes half the cargo because he can'],
    ['delay', '1D6+1', 'The dock workers are on a month-long festival'],
    ['friction', '1D4', 'Fashion turns against the goods'],
    ['loss', '1D4', 'Thrill-seeking thieves raid the warehouse'],
  ] },
  industrial: { name: 'Industrial', threshold: 3, table: [
    ['loss', '1D6', 'A local cartel arranges an "accident" in the warehouse'],
    ['loss', '1D4', 'An industrial accident at the port damages part of the lot'],
    ['friction', '1D4', 'A strike at the port raises costs'],
    ['friction', '1D6', 'The local monopoly pushes back against the competition'],
    ['delay', '1D4', 'The factories are backlogged'],
    ['delay', '1D6+1', 'The buyer is retooling and can\'t take delivery'],
  ] },
  agricultural: { name: 'Agricultural', threshold: 2, table: [
    ['loss', '1D4', 'Mould in the hold spoils part of the lot'],
    ['friction', '1D4', 'The growers\' co-operative forces a better price for itself'],
    ['delay', '1D4', 'It\'s harvest and nobody can spare the labour'],
    ['delay', '1', 'Local customs drag the deal out (and add 1 Friction)', 1],
    ['friction', '2', 'The goods cause allergies among the locals'],
    ['loss', '1D4', 'A plant-disease quarantine destroys suspect containers'],
  ] },
  cosmopolitan: { name: 'Cosmopolitan', threshold: 3, table: [
    ['friction', '1D4', 'Customs finds unpaid duties on an earlier visit'],
    ['friction', '1', 'A starport clerk took a dislike to the crew'],
    ['delay', '1D4', 'Paperwork at the Starport Authority stalls the deal'],
    ['friction', '2', 'Another trader just flooded the market'],
    ['loss', '1D4', 'A rival trader takes part of the lot through fraud'],
    ['delay', '1D6+1', 'A quarantine board holds the ship for checks'],
  ] },
};
// an entry's 4th value is extra Friction on top of a delay

// ---------- §5 Goods: SoG types and FT packing (interpretations E17, E26) ----------
// SoG cargo types as tags on the Core goods (no effect on prices)
export const GOOD_TYPES = {
  11: ['Consumer', 'Tech'], 12: ['Tool', 'Bulky'], 13: ['Consumer'], 14: ['Mineral', 'Agricultural', 'Bulky'], 15: ['Agricultural', 'Common'], 16: ['Mineral', 'Bulky'],
  21: ['Tech', 'Compact'], 22: ['Tool', 'Tech'], 23: ['Consumer', 'Tech'], 24: ['Military', 'Tech'], 25: ['Tech', 'Bulky'], 26: ['Biotech'],
  31: ['Mineral', 'Luxury', 'Compact'], 32: ['Medical', 'Tech'], 33: ['Livestock'], 34: ['Luxury', 'Agricultural'], 35: ['Luxury', 'Compact'], 36: ['Medical'],
  41: ['Mineral', 'Bulky'], 42: ['Medical', 'Biotech', 'Compact'], 43: ['Tool'], 44: ['Mineral', 'Rare', 'Compact'], 45: ['Mineral', 'Rare'], 46: ['Tool', 'Tech'],
  51: ['Agricultural', 'Luxury'], 52: ['Consumer', 'Cultural'], 53: ['Mineral', 'Bulky'], 54: ['Agricultural', 'Biotech'], 55: ['Agricultural', 'Bulky'], 56: ['Tool', 'Bulky'],
  61: ['Biotech', 'Illegal'], 62: ['Medical', 'Illegal'], 63: ['Luxury', 'Illegal'], 64: ['Luxury', 'Illegal'], 65: ['Military', 'Illegal'],
};
// FT packing types (FT p.58): tons per hour; fees per ton (FT p.66)
export const FT_LOAD_RATE = { breakbulk: { name: 'Breakbulk', tph: 30, fee: 20 }, roro: { name: 'Ride on / ride off', tph: 120, fee: 0 }, container: { name: 'Container', tph: 180, fee: 4 }, dryBulk: { name: 'Dry bulk', tph: 360, fee: 1 }, liquidBulk: { name: 'Liquid bulk', tph: 540, fee: 1 } };
export const GOOD_PACKING = { 14: 'dryBulk', 15: 'dryBulk', 16: 'dryBulk', 53: 'dryBulk', 55: 'dryBulk', 41: 'liquidBulk', 33: 'roro', 25: 'roro', 56: 'roro' };
export const FT_PORT_FEES = { minHandling: 500, lighterage: 10, shuttle: 50, extraCrewMult: 1.5, extraCrewSpeed: 4 / 3, hazardSlow: 4 / 3 };
// Terms of shipping (FT p.54-55), ordered from best for the buyer to best for the seller
export const TERMS = [
  ['EXW', 'Ex works: the buyer collects from the seller and pays all handling'],
  ['FAS', 'Free alongside ship: the seller delivers to the dock, the buyer pays loading'],
  ['FOB', 'Free on board: the seller pays loading through the ship\'s hatch'],
  ['CIF', 'Cost, insurance and freight: the seller pays carriage and 0.1% insurance'],
  ['DES', 'Delivered ex ship: the seller pays until it\'s at the destination, aboard'],
  ['DEQ', 'Delivered ex quay: the seller pays discharge and clears customs'],
  ['DFD', 'Delivered to a named place: the seller pays everything'],
];
// who pays handling at each end: [origin payer, destination payer] by terms
export const TERMS_HANDLING = { EXW: ['buyer', 'buyer'], FAS: ['buyer', 'buyer'], FOB: ['seller', 'buyer'], CIF: ['seller', 'buyer'], DES: ['seller', 'buyer'], DEQ: ['seller', 'seller'], DFD: ['seller', 'seller'] };

// ---------- §6 Far Trader speculative lots (FT p.36-40) ----------
export const FT_ORIGIN_PRICE = [[3, 1000000], [5, 100000], [8, 50000], [10, 20000], [99, 10000]];
export const FT_RISK = [[5, 'high'], [10, 'moderate'], [99, 'low']];
export const FT_LOT_SIZE = [[8, 'Large', 6], [14, 'Medium', 4], [99, 'Small', 2]]; // nD − n tons
// Trade class affinity (FT p.38); FT's Eo (exotic ocean) is read as Mongoose Fl (interpretation)
export const FT_CLASS_MOD = [[5, ['De']], [6, ['As', 'Va']], [7, ['As', 'De', 'Fl', 'Ic', 'Na', 'Va']], [8, ['Ri']], [9, ['In']], [11, []], [12, ['Ag']], [13, ['Ri']], [14, ['Ni']], [15, ['Fl']], [99, ['Wa']]];
// Reaction table (FT p.39): [highest result, name, low risk %, moderate %, high %]
export const FT_REACTION = [[0, 'Disastrous', 70, 25, 0], [3, 'Very bad', 86, 65, 30], [6, 'Bad', 94, 85, 70], [9, 'Poor', 98, 95, 90], [12, 'Neutral', 100, 100, 100], [15, 'Good', 102, 105, 110], [18, 'Very good', 106, 115, 130], [99, 'Excellent', 114, 135, 170]];
// Sample goods (FT p.38-40), category names
export const FT_GOODS = { 0: 'Live Animals', 10: 'Meat & Meat Preparations', 20: 'Dairy Products', 30: 'Fish', 40: 'Grains', 50: 'Vegetables & Fruit', 60: 'Sugar', 70: 'Coffee, Tea, Cocoa & Spices', 80: 'Animal Feed', 90: 'Miscellaneous Edible Products', 210: 'Raw Hides & Skins', 220: 'Oil Seeds', 230: 'Rubber', 240: 'Wood', 250: 'Pulp & Waste Paper', 260: 'Textile Fibers', 270: 'Mineral Fertilizers', 280: 'Metal Ore & Scrap Metal', 290: 'Crude Animal & Vegetable Material', 320: 'Coal & Coke', 330: 'Petroleum & Petroleum Products', 340: 'Natural Gas', 510: 'Organic Chemicals', 520: 'Inorganic Chemicals', 530: 'Dyes & Coloring Materials', 540: 'Medicines', 550: 'Soap, Cleaners, Polish & Perfume', 560: 'Fertilizer', 570: 'Plastics', 580: 'Plastic Products', 590: 'Chemicals, Other', 610: 'Leather', 620: 'Rubber Manufactures', 630: 'Wood Manufactures', 640: 'Paper Manufactures', 650: 'Yarns & Fabrics', 660: 'Stone Manufactures', 670: 'Iron & Steel', 680: 'Nonferrous Metals', 690: 'Metallic Manufactures', 710: 'Generators', 721: 'Agricultural Machinery', 722: 'Tractors & Harvesters', 723: 'Civil Engineering Machinery', 724: 'Textile & Leather Machines', 725: 'Paper-making Machines', 726: 'Bookbinding & Printing Machines', 727: 'Food-processing Machines', 728: 'Glass-working Machines', 736: 'Metal-working Machines', 741: 'Heating & Cooling Equipment', 742: 'Liquid Pumps', 743: 'Air Pumps', 744: 'Mechanical Handling Equipment', 745: 'Fire-suppression Equipment', 746: 'Ball Bearings', 747: 'Valves', 748: 'Transmission Shafts, Gears & Flywheels', 749: 'Molds & Gaskets', 751: 'Office Machines', 752: 'Computers', 761: 'Televisions & Receivers', 762: 'Radios & Receivers', 763: 'Sound Recording Equipment', 764: 'Telecom Equipment', 771: 'Electrical Machinery', 772: 'Printed Circuits & Semiconductors', 773: 'Fiber Optics', 774: 'Medical Imaging Devices', 775: 'Household Appliances', 776: 'Photographic Devices', 778: 'Batteries', 781: 'Wheeled Passenger Vehicles', 782: 'Wheeled Cargo Vehicles', 784: 'Vehicle Parts', 788: 'Hover Vehicles', 789: 'Gravitic Vehicles', 791: 'Railway Vehicles', 792: 'Aircraft', 793: 'Aquatic Ships & Boats', 811: 'Prefabricated Buildings', 812: 'Plumbing', 820: 'Furniture', 830: 'Travel Goods', 831: 'Clothing & Accessories', 850: 'Footwear', 851: 'Sporting Goods', 870: 'Scientific Equipment', 872: 'Medical Devices', 873: 'Measuring Instruments', 881: 'Photographic Devices', 882: 'Films', 883: 'Multimedia Entertainment', 884: 'Filters', 885: 'Watches & Clocks', 891: 'Arms & Ammunition', 892: 'Printed Matter', 895: 'Toys', 896: 'Works of Art', 897: 'Jewelry', 898: 'Musical Instruments' };

// ---------- §7 Headquarters and holdings (SoG p.24-26) ----------
// [cost in SoG credits, holding points, example]
export const HQ_LEVELS = [null, [10000, 3, 'A storefront office'], [25000, 6, 'A floor of an office block'], [100000, 12, 'A whole office building'], [200000, 18, 'Several buildings'], [500000, 27, 'Plus branch offices'], [1000000, 36, 'A business campus'], [4000000, 48, 'A company town'], [8000000, 60, 'Offices in every city'], [16000000, 75, 'Agents in every town'], [40000000, 90, 'A private city or orbital habitat']];
// SoG TL (0 neolithic … 4 spaceflight) read on the Traveller scale (house)
export const SOG_TL = [0, 3, 5, 7, 9];
// Holdings with trade effects (SoG p.25-26): cost, points, min population, SoG TL, effect key
export const HOLDINGS = [
  { key: 'bribery', name: 'Bribery ring', minor: [100000, 2, 0, 0], major: [250000, 5, 0, 0], effect: 'Before each deal the factor rolls Streetwise (INT) 8+: Friction −1 (major −2). A natural 2 destroys the ring and raises the world\'s Friction by 1' },
  { key: 'friendship', name: 'Friendship society', minor: [250000, 1, 0, 0], major: [500000, 5, 0, 0], effect: 'Diplomat (SOC) 9+ before a deal: Friction −1 (major −2)' },
  { key: 'market', name: 'Market access', minor: [250000, 2, 10000, 2], major: [500000, 5, 100000, 2], effect: 'Supply cap ×2 (major ×4)' },
  { key: 'production', name: 'Production centre', minor: [200000, 2, 1000, 1], major: [1500000, 5, 100000, 2], effect: 'Tens (major hundreds) of tons a month of one table good at 50% of base price', multiple: true },
  { key: 'bank', name: 'Commercial bank', minor: [100000, 1, 100000, 2], major: [500000, 5, 1000000, 3], effect: 'Moves Cr100,000 (major Cr1,000,000) a month to another banked world, no fee' },
  { key: 'depot', name: 'Ship service depot', single: [500000, 3, 10000, 3], effect: 'Fuel and maintenance where there is no proper port' },
  { key: 'security', name: 'Corp security', minor: [50000, 3, 1000, 0], major: [250000, 6, 10000, 0], effect: 'Trouble threshold −1 (house)' },
  { key: 'disavowed', name: 'Disavowed ops', minor: [100000, 2, 0, 0], major: [200000, 5, 0, 0], effect: 'Friction −1 (major −2). On each deal a natural 2 on 2D exposes it: the deal fails, Friction rises by the same amount and the holding is lost' },
  { key: 'special', name: 'Special services', minor: [100000, 2, 100000, 0], major: [350000, 5, 1000000, 0], effect: 'Friction −1 (major −2): quiet help for the local powers' },
  { key: 'importExport', name: 'Import/export line', single: [250000, 1, 10000, 2], effect: 'Supplies a less developed area (note only)' },
  { key: 'medical', name: 'Medical service', minor: [500000, 2, 1000, 4], major: [1000000, 5, 10000, 4], effect: 'Goodwill; major also Friction −1' },
  { key: 'extra', name: 'Extraterritoriality', single: [5000000, 10, 0, 0], effect: 'Only the company\'s own consul can try its people (note only)' },
  { key: 'carte', name: 'Carte blanche', single: [25000000, 15, 0, 0], effect: 'The company\'s people are effectively above the local law (note only)' },
  { key: 'shipyard', name: 'Shipyard', minor: [5000000, 10, 100000, 4], major: [50000000, 20, 1000000, 4], effect: 'Builds and repairs ships (note only)' },
  { key: 'shadow', name: 'Shadow government', single: [250000000, 25, 0, 0], effect: 'The company is the government: Friction 1' },
];
// Cost modifier, worst applies (SoG p.26)
export const HOLDING_COST_MOD = [['Under 1 million people', 0.5], ['Over 9 million people', 2], ['Survival gear needed on the surface', 2], ['Deep space or ultra-hostile world', 4]];

// ---------- §8 Exchange (FT p.46-48) ----------
// TL: [local credits per Imperial credit, Imperial credits per local credit]; TL 13+ as TL 12 (interpretation E22)
export const FT_EXCHANGE = [[330, 0.003], [200, 0.005], [145, 0.007], [100, 0.01], [50, 0.02], [33, 0.03], [20, 0.05], [13, 0.075], [8, 0.12], [5, 0.2], [3.2, 0.31], [2, 0.5], [1, 1]];
export const FT_EXCHANGE_PCI = 15000;
export const FT_TRANSFER = [{ min: 10, name: 'Branch bank', fee: 0 }, { min: 8, name: 'Correspondent bank', fee: 0.01 }];

// ---------- §9 Trade tags (SoG p.32-44; examples written fresh for the Third Imperium) ----------
export const TRADE_TAGS = [
  { key: 'alien', name: 'Alien', desc: 'Non-human or very strange locals with their own idea of value', authority: ['A member of the trading caste', 'A human go-between the natives trust'], antagonist: ['An offworlder selling the natives dangerous tech', 'A native smuggling forbidden artefacts out'], thing: ['A sacred artefact', 'A native biological extract'], complication: ['Native behaviour turns dangerous in season', 'The natives suddenly demand one particular good'], regulation: ['Humans must stay in the trade enclave', 'Every deal opens with a long ritual'] },
  { key: 'closed', name: 'Closed', desc: 'Trade with offworlders is forbidden', authority: ['A quarantine officer', 'A guardian of cultural purity'], antagonist: ['A bribed enforcer', 'A smuggler who works the ban'], thing: ['Goods disguised as local produce', 'Codes for the orbital watch'], complication: ['The world was open until last year', 'An offworld gadget caused a disaster here'], regulation: ['Only "friends of the people" may trade', 'Trade only at the old market days'] },
  { key: 'communist', name: 'Communist', desc: 'Everything belongs to the state', authority: ['A planning commissar', 'The trade directorate\'s chief'], antagonist: ['A black-market boss', 'A zealot who sees traders as parasites'], thing: ['Quota certificates', 'A shortage good the plan forgot'], complication: ['The five-year plan changes overnight', 'A purge in the trade ministry'], regulation: ['All sales go through the state agency', 'Prices are fixed by decree'] },
  { key: 'disorganized', name: 'Disorganized', desc: 'There\'s no central authority to deal with', authority: ['A city boss', 'A port guild elder'], antagonist: ['A rival boss who wants the port', 'Bandits on the trade road'], thing: ['A safe-conduct token', 'Fuel, which everyone wants'], complication: ['Local feuds flare without warning', 'Nobody honours last month\'s deal'], regulation: ['Each district taxes goods passing through', 'Contracts are only as good as the guards'] },
  { key: 'dying', name: 'Dying', desc: 'The world is doomed in the near future', authority: ['An evacuation coordinator', 'A planetary governor in denial'], antagonist: ['A profiteer selling seats off-world', 'A cult that says the doom is deserved'], thing: ['Passage off-world', 'Heirlooms sold for nothing'], complication: ['Panic in the capital', 'The end comes sooner than predicted'], regulation: ['Cargo space must carry refugees', 'Export of heritage items is banned'] },
  { key: 'fractious', name: 'Fractious', desc: 'Rival factions struggle for control', authority: ['The faction holding the starport', 'A neutral arbitrator'], antagonist: ['A faction that sees traders as enemy suppliers', 'An agent provocateur'], thing: ['Arms for one side', 'A disputed shipment'], complication: ['A truce collapses', 'Trading with one side angers the other'], regulation: ['Permits from every faction', 'No goods may cross the lines'] },
  { key: 'kleptocratic', name: 'Kleptocratic', desc: 'The rulers are open thieves', authority: ['The minister of trade and his nephew', 'A port captain with expensive tastes'], antagonist: ['A rival who pays more', 'An honest inspector'], thing: ['A gift worthy of the minister', 'Stolen state assets for sale'], complication: ['The minister falls from favour', 'A reform drive targets bribe-payers'], regulation: ['A "facilitation fee" on every crate', 'Licences sold to the highest bidder'] },
  { key: 'laissez', name: 'Laissez faire', desc: 'Free trade is a prized value', authority: ['A chamber of commerce president', 'An exchange regulator'], antagonist: ['A ruthless competitor', 'A con artist'], thing: ['A contract that looks too good', 'Futures on next season\'s harvest'], complication: ['A market crash', 'A price war breaks out'], regulation: ['Caveat emptor: no consumer protection', 'Contracts are enforced to the letter'] },
  { key: 'megacorps', name: 'Megacorps', desc: 'Giant corporations control trade', authority: ['A megacorporation\'s sector manager', 'A company security chief'], antagonist: ['A corporate fixer', 'A company that wants the traders\' route'], thing: ['Proprietary components', 'A corporate scrip contract'], complication: ['A hostile takeover', 'A company war of lawsuits'], regulation: ['Only licensed carriers may land', 'Company goods may not be resold'] },
  { key: 'military', name: 'Military', desc: 'The world is heavily militarised', authority: ['The quartermaster general', 'The garrison commander'], antagonist: ['An officer selling army stores', 'A counter-intelligence officer'], thing: ['Surplus military vehicles', 'Spare parts the army needs'], complication: ['Mobilisation closes the port', 'War games in the shipping lanes'], regulation: ['All cargo is subject to requisition', 'Civilian ships need military escort'] },
  { key: 'opened', name: 'Opened', desc: 'Contact with other worlds is recent', authority: ['A native contact official', 'A Scout Service liaison'], antagonist: ['A trader exploiting native ignorance', 'A native traditionalist'], thing: ['Native crafts unknown off-world', 'A cheap trinket worth a fortune here'], complication: ['Culture shock causes unrest', 'The natives learn what things are really worth'], regulation: ['Technology exports are restricted', 'Contact is limited to one zone'] },
  { key: 'panopticon', name: 'Panopticon', desc: 'Everyone is always watched', authority: ['A surveillance bureau chief', 'A data-licence registrar'], antagonist: ['An informer', 'An analyst who suspects the crew'], thing: ['Records of a past deal', 'An unmonitored data channel'], complication: ['A past indiscretion surfaces', 'A citizen asks the crew for help escaping'], regulation: ['All transactions are logged and reviewed', 'Visitors carry tracking tags'] },
  { key: 'primitive', name: 'Primitive', desc: 'The locals have low technology', authority: ['A tribal chief', 'A priest-king'], antagonist: ['An offworld renegade setting himself up as a god', 'A rival chief'], thing: ['Native herbs with medical value', 'Tools that would change everything'], complication: ['Offworld goods upset the balance of power', 'A plague the natives blame on visitors'], regulation: ['High-tech goods may not be traded (interdiction)', 'Trade only through the chief\'s household'] },
  { key: 'restricted', name: 'Restricted', desc: 'Someone limits trade here', authority: ['A licensing board', 'A protective guild'], antagonist: ['A licensed monopolist', 'A smuggling ring'], thing: ['A trade licence', 'Restricted technology'], complication: ['Licences revoked without notice', 'A crackdown on unlicensed goods'], regulation: ['Quotas on imports', 'Only licensed goods may land'] },
  { key: 'scarcity', name: 'Scarcity', desc: 'The world badly lacks something', authority: ['A rationing administrator', 'A water baron'], antagonist: ['A hoarder', 'A speculator cornering the market'], thing: ['The scarce resource itself', 'A machine that makes it'], complication: ['Shortages cause riots', 'A rival shipment arrives first'], regulation: ['Prices of the scarce good are capped', 'All imports of it go to the state'] },
  { key: 'secret', name: 'Secret', desc: 'The wider universe is a secret here', authority: ['The inner council that knows', 'A keeper of the secret'], antagonist: ['A local who has discovered the truth', 'An outsider planning to reveal it'], thing: ['An offworld item that would betray the secret', 'A hidden landing site'], complication: ['A crash in a populated area', 'A local journalist investigates'], regulation: ['Offworlders must pass as locals', 'Any offworld tech must be hidden'] },
  { key: 'sophisticated', name: 'Sophisticated', desc: 'Jaded with traders and their wares', authority: ['A fashionable patron', 'An arbiter of taste'], antagonist: ['A rival trader with better taste', 'A critic who mocks the crew\'s goods'], thing: ['A genuinely new luxury', 'Antiques from a far world'], complication: ['Tastes change in a week', 'The crew commits a social blunder'], regulation: ['Imports need a cultural licence', 'Advertising is restricted'] },
  { key: 'theocratic', name: 'Theocratic', desc: 'Trade passes through the priesthood', authority: ['A temple treasurer', 'A high priest'], antagonist: ['A heresy hunter', 'A rival sect'], thing: ['Relics', 'Forbidden texts'], complication: ['A holy day closes the markets', 'A schism splits the church'], regulation: ['Goods must be blessed before sale', 'Some goods are sacrilegious'] },
  { key: 'thriving', name: 'Thriving', desc: 'The local economy is booming', authority: ['An ambitious entrepreneur', 'A planetary development minister'], antagonist: ['An established family losing its grip', 'A rival company muscling in'], thing: ['Construction materials', 'Shares in the boom'], complication: ['The bubble bursts', 'A labour shortage'], regulation: ['Foreign investment rules', 'Building permits take months'] },
  { key: 'tribute', name: 'Tribute', desc: 'Everyone works to pay tribute to someone', authority: ['A tribute collector', 'The overlord\'s steward'], antagonist: ['A rebel who wants the tribute stopped', 'An overseer skimming'], thing: ['The tribute shipment', 'Goods from the tributaries'], complication: ['The tribute falls short', 'The overlord raises the quota'], regulation: ['A share of every deal goes to the overlord', 'Tribute goods cannot be bought'] },
  { key: 'tyrannical', name: 'Tyrannical', desc: 'A brutal ruler controls everything', authority: ['The dictator\'s trade adviser', 'A secret police colonel'], antagonist: ['A dissident who wants help', 'An informer'], thing: ['Luxuries for the ruling circle', 'Contraband the regime wants'], complication: ['A crackdown', 'A coup attempt'], regulation: ['Exit visas required for crew', 'All contacts with locals are reported'] },
  { key: 'usurped', name: 'Usurped', desc: 'Someone else takes the profit of local trade', authority: ['An offworld company\'s agent', 'A puppet government official'], antagonist: ['The company enforcing its monopoly', 'A collaborator'], thing: ['Goods sold below their worth', 'Proof of the arrangement'], complication: ['Locals rise against the arrangement', 'The usurper\'s backers withdraw'], regulation: ['All exports go through the monopoly', 'Independent traders are fined'] },
  { key: 'vendor', name: 'Vendor', desc: 'Something precious is made only here', authority: ['The guild that makes it', 'A noble house that owns the source'], antagonist: ['A rival seeking the secret', 'A counterfeiter'], thing: ['The unique product', 'The secret of making it'], complication: ['The source is running out', 'A fake floods the market'], regulation: ['Export quotas on the product', 'Buyers must be certified'] },
  { key: 'xenophobic', name: 'Xenophobic', desc: 'The locals fear and hate outsiders', authority: ['A purity official', 'A reluctant trade envoy'], antagonist: ['A mob leader', 'A politician stirring hatred'], thing: ['Goods that hide their origin', 'A native who will deal with outsiders'], complication: ['A mob attacks the starport', 'An incident blamed on offworlders'], regulation: ['Offworlders confined to the starport', 'Locals who deal with outsiders are punished'] },
];
export const TAG_SLOTS = [['authority', 'Authority'], ['antagonist', 'Antagonist'], ['thing', 'Thing'], ['place', 'Place'], ['complication', 'Complication'], ['regulation', 'Regulation']];
// Adventure templates (SoG p.45-51), outlines written fresh
export const SCHEMES = [
  { key: 'favor', name: 'Do a favour', text: '{authority} will ease the way if the travellers recover {thing} from {place}. {antagonist} wants it too, and {complication} gets in the way.' },
  { key: 'unseat', name: 'Unseat an authority', text: '{authority} blocks the travellers\' trade. Evidence of their wrongdoing is kept at {place}; {antagonist} may help or betray. {regulation} makes acting openly impossible.' },
  { key: 'kill', name: 'Remove a target', text: '{antagonist} stands between the travellers and the market. They are found at {place}, guarded, and {complication} makes timing everything.' },
  { key: 'holding', name: 'Establish a holding', text: 'To set up in business the travellers need the blessing of {authority}, who first wants {thing}. {regulation} and {antagonist} make it harder.' },
  { key: 'plunder', name: 'Retrieve plunder', text: '{thing} was taken from the travellers and is now at {place}. {antagonist} holds it; {authority} won\'t help unless paid.' },
  { key: 'rebellion', name: 'Incite a rebellion', text: 'The travellers would profit if {authority} fell. Discontent centres on {place}, {antagonist} has the people\'s ear, and {complication} could light the fuse.' },
];
// Rival businesses (SoG p.76 one-roll table), entries written fresh for the Third Imperium
export const RIVAL = {
  scheme: ['Buy up a weak world\'s government', 'Corner the market in a strategic good', 'Use the travellers to ruin a competitor', 'Win an exclusive charter from the Imperium', 'Squeeze free traders off their routes', 'Seal off a world to everyone else', 'Make a world dependent on their goods', 'Take over a failing line through a proxy'],
  ceo: ['A Vilani traditionalist from an old trading family', 'A ruthless veteran of the free-trader life', 'A young heir, reckless and impatient', 'A noble who treats the firm as a hobby', 'A cold accountant interested only in margin', 'A charismatic gambler with too many debts'],
  strength: ['Once mighty, now badly hurt', 'An upstart, small but hungry', 'Big and complacent', 'Confined to one world but dominant there'],
  attitude: ['Unaware the travellers exist', 'Wants to make them employees', 'Wants their business ruined', 'An executive wants to use them to get ahead', 'Wants them as a catspaw against another firm', 'Is afraid of them'],
  problem: ['Leadership that can\'t adapt', 'Feuding executives', 'Unhappy workers', 'A government that hates them', 'Overextended on one big scheme', 'A new competitor with better goods'],
  business: ['Shipping and freight', 'Pharmaceuticals', 'Agricultural engineering', 'Arms and military vehicles', 'Medical services', 'Banking and loans', 'Mercenary contracts', 'Power generation', 'Construction', 'Robotics', 'Luxury goods', 'Information and news'],
};

// ---------- §10 Finance (FT p.41-52; DMs house, halved from FT, interpretation E24) ----------
export const BANK_PLAN_DM = [[100000, 1], [1000000, 0], [10000000, -1], [100000000, -2], [Infinity, -3]];
export const BANK_LOCATION_DM = { main: 1, feeder: 0, minor: -1, none: -2 };
export const VENTURE_RISK = [['extreme', 'Extreme', -2], ['high', 'High (speculative trade)', -1], ['moderate', 'Moderate (scheduled freight)', 0], ['minor', 'Minor', 1], ['negligible', 'Negligible', 2]];
export const SHORT_LOAN_BANDS = [[1, 0.1], [3, 0.25], [5, 0.5], [99, 1]];
export const SHARK_BANDS = [[-1, 0.1], [1, 0.25], [3, 0.5], [5, 1], [7, 1.5], [99, 2]];
export const ORGS = [['sole', 'Sole proprietorship'], ['partnership', 'Partnership'], ['corporation', 'Corporation']];
// Stock market (FT p.51): exchange level by 3D, then the individual stock chart
export const STOCK_LEVELS = [[3, 'boom', 'Boom'], [5, 'growing', 'Growing'], [15, 'stable', 'Stable'], [17, 'declining', 'Declining'], [18, 'bust', 'Bust']];
// [highest "down" roll, highest "no change" roll, down %, up %]: % as [dice, multiplier]
export const STOCK_CHART = { boom: [4, 7, [1, 0.5], [3, 2]], growing: [5, 10, [1, 1], [3, 1]], stable: [6, 14, [2, 1], [2, 1]], declining: [10, 15, [3, 1], [1, 1]], bust: [13, 16, [3, 2], [1, 0.5]] };
export const DIVIDEND = { negligible: 1, minor: 2, moderate: 4, high: 8, extreme: 16 };

// ---------- §11 Advertising (FT p.74) ----------
export const ADVERT_CAP = 4, ADVERT_FRONTIER_CAP = 2;
