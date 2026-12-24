// Unsplash photos, each checked by eye so the picture matches the dish it is used for.
// Dishes with no matching photo have no image; the UI then shows its placeholder icon.
const u = (id: string) => `https://images.unsplash.com/photo-${id}?w=800&q=80`;

export const IMG = {
  // Places
  hall: u("1555396273-367ea4eb4db5"),
  stallfront: u("1727539146324-4b54d679d3d6"),
  lauPaSat: u("1739857554154-80c15b7b1af7"),
  // Rice
  friedRice: u("1603133872878-684f208fb84b"),
  biryani: u("1589302168068-964664d93dc0"),
  vegBiryani: u("1563379091339-03b21ab4a4f8"),
  chickenCurryRice: u("1588166524941-3bf61a9c41db"),
  // Noodles
  soupNoodles: u("1555126634-323283e090fa"),
  eggNoodles: u("1569718212165-3a8278d5f624"),
  dryNoodles: u("1591814468924-caf88d1232e1"),
  redFriedNoodles: u("1626804475297-41608ea09aeb"),
  laksa: u("1617093727343-374698b1b08d"),
  beefNoodles: u("1582878826629-29b7ad1cdc43"),
  padThai: u("1559314809-0d155014e29e"),
  // Curries and Indian
  curryFlatbread: u("1565557623262-b51c2513a641"),
  butterChicken: u("1603894584373-5ac82b2ae398"),
  dosa: u("1668236543090-82eba5ee5976"),
  idli: u("1630383249896-424e482df921"),
  samosa: u("1601050690597-df0568f70950"),
  thaiSpread: u("1562565652-a0d8f0c59eb4"),
  // Meat, grill and fried
  friedChicken: u("1626082927389-6cd097cdc6ec"),
  spicyWings: u("1569058242253-92a9c755a0ec"),
  grilledChicken: u("1598515214211-89d3c73ae83b"),
  skewers: u("1555939594-58d7cb561ad1"),
  kebab: u("1529006557810-274b9b2fc783"),
  steak: u("1600891964092-4316c288032e"),
  burger: u("1568901346375-23c9450c58cd"),
  fries: u("1573080496219-bb080dd4f877"),
  roastPork: u("1529692236671-f1f6cf9683ba"),
  redStew: u("1534939561126-855b8675edd7"),
  salmon: u("1519708227418-c8fd9a32b7a2"),
  prawns: u("1565680018434-b513d5e5fd47"),
  // Dim sum
  dimSum: u("1496116218417-1a781b1c416c"),
  dumplings: u("1534422298391-e4f8c172dddb"),
  harGow: u("1563245372-f21724e3856d"),
  wontons: u("1541696432-82c6da8ce7bf"),
  // Drinks and sweets
  kopi: u("1514432324607-a09d9b4aefdd"),
  latte: u("1509042239860-f550ce710b93"),
  icedCoffee: u("1461023058943-07fcbe16d735"),
  limeTea: u("1556679343-c7306c1976bc"),
} as const;

export type ImageKey = keyof typeof IMG;

/** Hawker centre scenes, used as the cover for stalls with no matching food photo. */
export const STALL_COVERS = [
  u("1727539146324-4b54d679d3d6"),
  u("1734304185641-b6b8eb588603"),
  u("1739857829959-78c5a13d11f7"),
  u("1584198414538-f469f6fad430"),
];
