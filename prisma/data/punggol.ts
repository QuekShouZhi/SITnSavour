import { est, item, SPICY, VEG, type SeedOutlet } from "./types";

/**
 * SIT @ Punggol. The stall line-up follows SIT's own Foodgle Hub listing.
 * The last two stalls (sit-western, sit-drinks) are NOT on that listing: they are
 * generic fillers so the campus also has Western food and drinks.
 */
const sitPunggol: SeedOutlet = {
  id: "outlet-sit-punggol",
  name: "SIT @ Punggol (Foodgle Hub)",
  type: "FOOD_COURT",
  address: "1 Punggol Coast Road, Block E4, #01-10, SIT Campus Court, Singapore 828608",
  latitude: 1.4137,
  longitude: 103.9122,
  image: "hall",
  merchants: [
    {
      id: "sit-economy-rice", name: "Chinese Economy Rice", cuisine: "Chinese",
      description: "Cai png with a daily spread of meat, egg and vegetable dishes over rice.",
      opensAt: "07:30", closesAt: "19:30", takeawayFeeCents: 30,
      items: [
        est("1 Meat + 2 Veg Rice", 4.2, "Popular", "Choice of one meat and two vegetables with steamed rice."),
        est("2 Meat + 1 Veg Rice", 5.2, "Popular", "Choice of two meats and one vegetable with steamed rice."),
        est("3 Veg Rice", 3.5, "Rice Sets", "Three vegetable or tofu dishes with steamed rice."),
        est("Economy Bee Hoon with Egg & Luncheon Meat", 3.3, "Breakfast", "Fried bee hoon with a fried egg and luncheon meat."),
      ],
    },
    {
      id: "sit-mala", name: "Mala Hotpot", cuisine: "Sichuan",
      description: "Mala xiang guo, stir-fried to order at your spice level.",
      opensAt: "07:30", closesAt: "19:30", takeawayFeeCents: 40,
      items: [
        est("Mala Xiang Guo (Chicken Set)", 8.5, "Popular", "Sliced chicken, vegetables and instant noodles tossed in mala paste.", { tags: SPICY }),
        est("Mala Xiang Guo (Beef Set)", 10.5, "Popular", "Sliced beef, vegetables and instant noodles tossed in mala paste.", { tags: SPICY }),
        est("Mala Xiang Guo (Vegetable Set)", 7, "Mains", "Mushrooms, lotus root, tofu skin and greens in mala paste.", { tags: SPICY }),
        est("Mala Tang", 7.5, "Mains", "Meat, vegetables and noodles in a numbing, spicy broth.", { tags: SPICY, image: "redStew" }),
        est("Plain Rice", 0.8, "Sides", "Steamed jasmine rice.", { tags: VEG }),
      ],
    },
    {
      id: "sit-chicken-rice", name: "Sunbo Express Chicken Rice & Ayam Penyet", cuisine: "Hainanese & Indonesian",
      description: "Halal-certified Hainanese chicken rice and smashed fried chicken with sambal.",
      opensAt: "07:30", closesAt: "19:30", takeawayFeeCents: 30, halal: true,
      items: [
        item("Roasted Chicken Rice Set", 5.5, "Popular", "Roasted chicken over fragrant rice with chilli and ginger."),
        item("Chicken Char Siew Rice Set", 5.5, "Popular", "Honey-glazed chicken char siew over fragrant rice."),
        item("Lemon Chicken Cutlet Rice Set", 5.5, "Rice Sets", "Crispy chicken cutlet with tangy lemon sauce and rice."),
        est("Ayam Penyet Set", 6.5, "Rice Sets", "Smashed fried chicken with sambal belacan, tempeh, tau kwa and rice.", { tags: SPICY, image: "friedChicken" }),
        est("Steamed Chicken Rice", 4.5, "Rice Sets", "Silky poached chicken with soy dressing and fragrant rice."),
      ],
    },
    {
      id: "sit-rice-noodle", name: "Warming Rice Noodle", cuisine: "Chinese (Yunnan)",
      description: "Yunnan-style rice noodles in slow-cooked broth.",
      opensAt: "07:30", closesAt: "19:30", takeawayFeeCents: 40, image: "beefNoodles",
      items: [
        est("Signature Rice Noodle Soup", 6.5, "Popular", "Rice noodles in rich bone broth with sliced meat and vegetables.", { image: "beefNoodles" }),
        est("Tomato Beef Rice Noodle", 7.5, "Popular", "Tangy tomato broth with sliced beef."),
        est("Sour & Spicy Rice Noodle", 6.8, "Mains", "Pickled vegetables and chilli in a hot, tangy broth.", { tags: SPICY }),
        est("Beef Slice Rice Noodle", 7.5, "Mains", "Clear beef broth with tender beef slices and spring onion.", { image: "beefNoodles" }),
      ],
    },
    {
      id: "sit-ytf", name: "Yong Tau Foo", cuisine: "Hakka",
      description: "Stuffed tofu, vegetables and fishballs, in soup, dry or with laksa gravy.",
      opensAt: "07:30", closesAt: "19:30", takeawayFeeCents: 30,
      items: [
        est("6-Piece Yong Tau Foo (Soup)", 5, "Popular", "Six assorted pieces with bee hoon in clear anchovy broth."),
        est("6-Piece Yong Tau Foo (Dry)", 5, "Popular", "Six assorted pieces with noodles, sweet sauce and chilli."),
        est("Laksa Yong Tau Foo", 6, "Mains", "Six assorted pieces in creamy coconut laksa gravy.", { tags: SPICY, image: "laksa" }),
        est("Extra Piece", 0.8, "Sides", "Add one more piece of your choice."),
      ],
    },
    {
      id: "sit-indian-muslim", name: "Indian Muslim Cuisine", cuisine: "Indian Muslim",
      description: "Prata off the griddle, briyani and mee goreng.",
      opensAt: "07:30", closesAt: "19:30", takeawayFeeCents: 30, image: "biryani",
      items: [
        est("Plain Prata (2 pcs)", 2.8, "Popular", "Crisp, flaky flatbread with curry on the side."),
        est("Egg Prata", 2.2, "Popular", "Griddled flatbread folded with egg, served with curry."),
        est("Chicken Briyani", 7, "Mains", "Spiced basmati rice with tender chicken, achar and curry.", { tags: SPICY, image: "biryani" }),
        est("Mee Goreng", 5.5, "Mains", "Yellow noodles fried with egg, tomato and chilli.", { tags: SPICY, image: "redFriedNoodles" }),
        est("Teh Tarik", 1.6, "Drinks", "Hot pulled milk tea.", { tags: VEG }),
      ],
    },
    {
      id: "sit-pao-fan", name: "Fu Man Seafood Pao Fan", cuisine: "Chinese Seafood",
      description: "Rice in rich seafood broth, topped with crispy rice.",
      opensAt: "07:30", closesAt: "19:30", takeawayFeeCents: 40, image: "prawns",
      items: [
        item("Signature Pao Fan", 5.9, "Popular", "Rice in golden seafood broth with crispy rice puffs."),
        est("Sliced Fish Pao Fan", 6.9, "Popular", "Fresh sliced fish in seafood broth with rice."),
        est("Prawn Pao Fan", 7.9, "Mains", "Whole prawns in robust prawn broth with rice.", { image: "prawns" }),
        est("Mixed Seafood Pao Fan", 9.9, "Mains", "Prawn, clams and sliced fish in seafood broth."),
      ],
    },
    {
      id: "sit-japanese", name: "Japanese Cuisine", cuisine: "Japanese",
      description: "Donburi, curry rice and ramen at student-friendly prices.",
      opensAt: "07:30", closesAt: "19:30", takeawayFeeCents: 40, image: "eggNoodles",
      items: [
        est("Chicken Katsu Curry Rice", 6.8, "Popular", "Panko chicken cutlet with Japanese curry and rice."),
        est("Salmon Don", 8.5, "Popular", "Pan-seared salmon with teriyaki glaze over rice.", { image: "salmon" }),
        est("Shoyu Ramen", 6.5, "Mains", "Springy noodles in soy broth with ajitama egg.", { image: "eggNoodles" }),
        est("Gyudon", 6.9, "Mains", "Simmered beef and onions over rice with onsen egg."),
        est("Gyoza (5 pcs)", 3.8, "Sides", "Pan-fried dumplings with ponzu dip.", { image: "dumplings" }),
      ],
    },
    {
      id: "sit-wok-paradise", name: "Wok Paradise", cuisine: "Zi Char",
      description: "Halal zi char: fried rice, hor fun and wok-fried noodles.",
      opensAt: "07:30", closesAt: "19:30", takeawayFeeCents: 40, halal: true, image: "friedRice",
      items: [
        est("Egg Fried Rice", 5, "Popular", "Wok-tossed rice with egg and spring onion.", { image: "friedRice" }),
        est("Nasi Goreng Kampung", 5.5, "Popular", "Spicy fried rice with ikan bilis and kangkong.", { tags: SPICY, image: "friedRice" }),
        est("Beef Hor Fun", 6.5, "Mains", "Flat rice noodles with sliced beef in silky egg gravy."),
        est("Sweet & Sour Chicken Rice", 5.8, "Mains", "Crispy chicken in sweet and sour sauce with rice."),
      ],
    },
    {
      id: "sit-tong-ji", name: "Tong Ji Mian Shi", cuisine: "Chinese Noodles",
      description: "Dry-tossed noodles and laksa.",
      opensAt: "09:00", closesAt: "18:30", takeawayFeeCents: 30, image: "soupNoodles",
      items: [
        item("Signature Dry Noodles", 3.9, "Popular", "Springy noodles tossed in house sauce.", { image: "dryNoodles" }),
        item("Laksa", 5, "Popular", "Thick bee hoon in spicy coconut gravy with tau pok and prawn.", { tags: SPICY, image: "laksa" }),
        est("Fishball Noodle Soup", 4.2, "Mains", "Bouncy fishballs and noodles in clear broth.", { image: "soupNoodles" }),
        est("Dumpling Soup", 4.5, "Sides", "Handmade dumplings in clear broth.", { image: "wontons" }),
      ],
    },
    {
      id: "sit-western", name: "Campus Western Grill", cuisine: "Western",
      description: "Hawker-style chops with fries, coleslaw and baked beans.",
      opensAt: "10:30", closesAt: "19:30", takeawayFeeCents: 40, image: "grilledChicken",
      items: [
        est("Grilled Chicken Chop", 7.5, "Popular", "Chicken thigh with black pepper sauce and two sides.", { image: "grilledChicken" }),
        est("Fish & Chips", 7.5, "Popular", "Battered fish fillet with fries and tartar sauce."),
        est("Chicken Burger with Fries", 6.5, "Mains", "Crispy chicken burger with a side of fries."),
        est("French Fries", 3, "Sides", "Crispy salted fries.", { tags: VEG, image: "fries" }),
      ],
    },
    {
      id: "sit-drinks", name: "Campus Kopi & Toast", cuisine: "Drinks & Toast",
      description: "Kopi, teh, Milo and kaya toast sets.",
      opensAt: "07:30", closesAt: "19:30", takeawayFeeCents: 20, image: "latte",
      items: [
        est("Kopi C", 1.5, "Hot Drinks", "Local coffee with evaporated milk and sugar.", { tags: VEG, image: "kopi" }),
        est("Teh", 1.4, "Hot Drinks", "Ceylon tea with condensed milk.", { tags: VEG }),
        est("Kopi O Kosong", 1.2, "Hot Drinks", "Black local coffee, no sugar.", { tags: VEG, image: "kopi" }),
        est("Iced Milo", 2.2, "Cold Drinks", "Chocolate malt drink over ice.", { tags: VEG }),
        est("Iced Lemon Tea", 1.9, "Cold Drinks", "House-brewed tea with fresh lemon.", { tags: VEG, image: "limeTea" }),
        est("Kaya Butter Toast Set", 4.2, "Popular", "Kaya toast, two soft-boiled eggs and a hot kopi or teh.", { tags: VEG }),
      ],
    },
  ],
};

const punggolCoast: SeedOutlet = {
  id: "outlet-punggol-coast-hc",
  name: "Punggol Coast Hawker Centre",
  type: "FOOD_COURT",
  address: "84 Punggol Way, #02-55, Singapore 829911",
  latitude: 1.4149,
  longitude: 103.9106,
  image: "hall",
  merchants: [
    {
      id: "pchc-huay-kwang", name: "Huay Kwang Thai Wanton Mee", cuisine: "Thai Chinese",
      description: "Thai-style wanton noodles from Ubi.",
      opensAt: "10:00", closesAt: "20:00", takeawayFeeCents: 30, image: "dryNoodles",
      items: [
        item("Signature Thai Style Char Siew Wanton Mee", 7, "Popular", "Springy egg noodles with char siew, wantons and Thai seasoning."),
        item("Black Sauce Char Siew Fried Wanton Mee", 5, "Popular", "Dark sauce noodles with char siew and fried wantons."),
        item("Wanton Kuey Teow Soup", 3.5, "Mains", "Flat rice noodles with wantons in clear broth."),
      ],
    },
    {
      id: "pchc-sickander", name: "SJ Sickander Ammal Muslim Foods", cuisine: "Indian Muslim",
      description: "Halal prata, murtabak and Indian rojak.",
      opensAt: "07:00", closesAt: "21:00", takeawayFeeCents: 30, halal: true, image: "curryFlatbread",
      items: [
        item("Plain Prata with Mutton Curry", 2, "Popular", "Crisp prata with rich mutton curry.", { image: "curryFlatbread" }),
        est("Chicken Murtabak", 7, "Popular", "Stuffed pan-fried flatbread with minced chicken, egg and onion.", { tags: SPICY }),
        est("Indian Rojak (4 pcs)", 5, "Mains", "Fritters of your choice with sweet, spicy dip.", { tags: SPICY }),
      ],
    },
    {
      id: "pchc-hock-hai", name: "Hock Hai (Hong Lim) Curry Chicken Noodle", cuisine: "Local Noodles",
      description: "Hong Lim favourite for curry chicken noodles.",
      opensAt: "09:00", closesAt: "20:30", takeawayFeeCents: 30, image: "laksa",
      items: [
        item("Curry Chicken Noodle", 5, "Popular", "Yellow noodles, tender chicken and potato in fragrant curry.", { tags: SPICY, image: "soupNoodles" }),
        est("Curry Chicken Rice Set", 5.5, "Mains", "Curry chicken and potato with steamed rice.", { tags: SPICY, image: "chickenCurryRice" }),
        est("Satay Bee Hoon", 5.5, "Mains", "Rice vermicelli smothered in peanut satay sauce."),
      ],
    },
    {
      id: "pchc-braised-duck", name: "South Buona Vista Braised Duck", cuisine: "Teochew",
      description: "Teochew-style braised duck with rice or porridge.",
      opensAt: "11:00", closesAt: "18:00", takeawayFeeCents: 30,
      items: [
        item("Braised Duck Rice", 5, "Popular", "Sliced braised duck over rice with dark gravy."),
        item("Braised Duck Porridge", 3.5, "Popular", "Teochew porridge with braised duck."),
        item("Braised Duck Meat (Single Portion)", 6, "Sides", "Plate of sliced braised duck to share."),
      ],
    },
    {
      id: "pchc-dosa", name: "Dosa Delight", cuisine: "Indian Vegetarian",
      description: "Meat-free South Indian dosai, idli and vadai.",
      opensAt: "08:00", closesAt: "20:00", takeawayFeeCents: 20, image: "dosa",
      items: [
        item("Plain Dosa", 2.6, "Popular", "Crisp rice and lentil crepe with sambar and chutneys.", { tags: VEG, image: "dosa" }),
        est("Masala Dosa", 3.8, "Popular", "Dosa filled with spiced potato.", { tags: [...VEG, ...SPICY], image: "dosa" }),
        est("Idli Vadai Set", 4, "Mains", "Steamed rice cakes and a lentil fritter with chutneys.", { tags: VEG, image: "idli" }),
        est("Vegetable Biryani", 5.5, "Mains", "Basmati rice cooked with vegetables and spices.", { tags: VEG, image: "vegBiryani" }),
      ],
    },
    {
      id: "pchc-jades", name: "Jade's Chicken", cuisine: "Korean",
      description: "Halal Korean fried chicken, jjajangmyeon and army stew.",
      opensAt: "10:30", closesAt: "20:00", takeawayFeeCents: 40, halal: true, image: "spicyWings",
      items: [
        item("Korean Fried Chicken (Soy)", 6, "Popular", "Crispy chicken in savoury soy glaze.", { image: "friedChicken" }),
        item("Korean Fried Chicken (Sweet Spicy)", 6, "Popular", "Crispy chicken in sweet gochujang glaze.", { tags: SPICY, image: "spicyWings" }),
        est("Jjajangmyeon", 6.5, "Mains", "Noodles in thick black bean sauce."),
        est("Army Stew (Single)", 8.5, "Mains", "Kimchi broth with sausage, tofu and instant noodles.", { tags: SPICY }),
      ],
    },
    {
      id: "pchc-kedai-salima", name: "Kedai Salima", cuisine: "Malay",
      description: "Halal Malay breakfast classics and kacang pool.",
      opensAt: "07:00", closesAt: "19:00", takeawayFeeCents: 30, halal: true,
      items: [
        est("Nasi Lemak", 4.5, "Popular", "Coconut rice with egg, ikan bilis, peanuts and sambal.", { tags: SPICY }),
        est("Mee Rebus", 4, "Popular", "Yellow noodles in sweet, spicy potato gravy.", { tags: SPICY }),
        item("Lontong", 3, "Mains", "Rice cakes and vegetables in coconut curry."),
        est("Kacang Pool", 5.5, "Mains", "Spiced fava bean stew with egg and toasted bread."),
      ],
    },
    {
      id: "pchc-hokkien-mee", name: "Singapore Fried Hokkien Mee", cuisine: "Hokkien",
      description: "Wok-fried noodles simmered in prawn stock.",
      opensAt: "10:00", closesAt: "15:30", takeawayFeeCents: 30,
      items: [
        item("Hokkien Mee (Small)", 5, "Popular", "Yellow noodles and bee hoon with prawns, squid and sambal."),
        est("Hokkien Mee (Large)", 8, "Popular", "Larger plate with extra prawns and squid."),
      ],
    },
    {
      id: "pchc-kopi-desserts", name: "Kopi Kiosk Desserts", cuisine: "Local Desserts",
      description: "Chendol, bubur cha cha and cheng tng.",
      opensAt: "10:00", closesAt: "21:00", takeawayFeeCents: 20,
      items: [
        est("Chendol", 2.8, "Popular", "Shaved ice with pandan jelly, coconut milk and gula melaka.", { tags: VEG }),
        est("Bubur Cha Cha", 2.8, "Desserts", "Sweet potato, yam and sago in warm coconut milk.", { tags: VEG }),
        est("Cheng Tng", 2.8, "Desserts", "Light, cooling sweet soup with longan and barley.", { tags: VEG }),
      ],
    },
  ],
};

const MALL = "88 Punggol Way, Punggol Coast Mall";

const standalone: SeedOutlet[] = [
  {
    id: "outlet-ya-kun-pcm", name: "Ya Kun Kaya Toast @ Punggol Coast Mall", type: "STANDALONE",
    address: `${MALL}, #02-53, Singapore`, latitude: 1.4151, longitude: 103.9108, image: "latte",
    merchants: [
      {
        id: "ya-kun-pcm", name: "Ya Kun Kaya Toast", cuisine: "Drinks & Toast",
        description: "Charcoal-grilled kaya toast, soft-boiled eggs and kopi.",
        opensAt: "07:30", closesAt: "22:00", takeawayFeeCents: 0, image: "latte",
        items: [
          item("Set A: Kaya Toast with Butter Set", 6.3, "Popular", "Kaya butter toast, two soft-boiled eggs and a hot drink.", { tags: VEG }),
          est("Kaya Toast with Butter", 2.9, "Toast", "Thin, crisp toast with kaya and cold butter.", { tags: VEG }),
          est("Kopi", 2.2, "Drinks", "Coffee with condensed milk.", { tags: VEG, image: "kopi" }),
          est("Iced Teh", 2.8, "Drinks", "Milk tea over ice.", { tags: VEG }),
        ],
      },
    ],
  },
  {
    id: "outlet-jollibee-pcm", name: "Jollibee @ Punggol Coast Mall", type: "STANDALONE",
    address: `${MALL}, #01-118, Singapore`, latitude: 1.4151, longitude: 103.9108, image: "friedChicken",
    merchants: [
      {
        id: "jollibee-pcm", name: "Jollibee", cuisine: "Fast Food",
        description: "Filipino fast food known for Chickenjoy and Jolly Spaghetti.",
        opensAt: "10:00", closesAt: "22:00", takeawayFeeCents: 0, halal: true, image: "friedChicken",
        items: [
          item("2 Pcs Chickenjoy Meal", 7.8, "Popular", "Two pieces of crispy fried chicken with sides.", { image: "friedChicken" }),
          item("2 Pcs Chickenjoy with Jolly Spaghetti", 10.3, "Popular", "Fried chicken with sweet-style spaghetti.", { image: "friedChicken" }),
          item("Dynamite Chicken Sandwich", 7.9, "Burgers", "Spicy crispy chicken fillet in a soft bun.", { tags: SPICY }),
          est("Peach Mango Pie", 2.8, "Desserts", "Crispy pie with peach and mango filling."),
        ],
      },
    ],
  },
  {
    id: "outlet-sukiya-pcm", name: "Sukiya @ Punggol Coast Mall", type: "STANDALONE",
    address: `${MALL}, #01-86/87, Singapore`, latitude: 1.4151, longitude: 103.9108,
    merchants: [
      {
        id: "sukiya-pcm", name: "Sukiya", cuisine: "Japanese",
        description: "Halal gyudon and Japanese curry.",
        opensAt: "08:00", closesAt: "22:00", takeawayFeeCents: 0, halal: true,
        items: [
          item("Gyudon", 4.9, "Popular", "Simmered beef and onions over Japanese rice."),
          est("Cheese Gyudon", 6.9, "Popular", "Gyudon topped with melted cheese."),
          est("Chicken Karaage Curry", 7.9, "Mains", "Fried chicken with Japanese curry and rice."),
          est("Miso Soup", 1.5, "Sides", "Miso broth with tofu and seaweed."),
        ],
      },
    ],
  },
];

export const punggolOutlets: SeedOutlet[] = [sitPunggol, punggolCoast, ...standalone];
