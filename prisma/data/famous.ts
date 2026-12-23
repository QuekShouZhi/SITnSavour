import { est, item, SPICY, VEG, type SeedOutlet } from "./types";

const maxwell: SeedOutlet = {
  id: "outlet-maxwell",
  name: "Maxwell Food Centre",
  type: "FOOD_COURT",
  address: "1 Kadayanallur Street, Singapore 069184",
  latitude: 1.2803,
  longitude: 103.8447,
  image: "stallfront",
  merchants: [
    {
      id: "mx-tian-tian", name: "Tian Tian Hainanese Chicken Rice", cuisine: "Hainanese",
      description: "One of Singapore's best-known chicken rice stalls.",
      opensAt: "10:00", closesAt: "20:00", takeawayFeeCents: 30,
      items: [
        item("Hainanese Chicken Rice", 5, "Popular", "Poached chicken, fragrant rice, chilli and ginger."),
        est("Chicken Rice (Large)", 7.5, "Popular", "Bigger portion of chicken with fragrant rice."),
        est("Oyster Sauce Vegetables", 5, "Sides", "Blanched greens with oyster sauce."),
      ],
    },
    {
      id: "mx-zhen-zhen", name: "Zhen Zhen Porridge", cuisine: "Cantonese",
      description: "Thick, smooth Cantonese porridge. Go early.",
      opensAt: "05:30", closesAt: "14:00", takeawayFeeCents: 30,
      items: [
        item("Sliced Fish, Chicken & Century Egg Porridge", 5, "Popular", "Porridge with sliced fish, shredded chicken and century egg."),
        item("Porridge Bowl", 4, "Popular", "Smooth porridge with a choice of one topping."),
      ],
    },
    {
      id: "mx-oyster-cake", name: "Maxwell Fuzhou Oyster Cake", cuisine: "Fuzhou Snacks",
      description: "Deep-fried oyster cakes, a rare heritage snack.",
      opensAt: "09:00", closesAt: "20:00", takeawayFeeCents: 10,
      items: [item("Fuzhou Oyster Cake", 2.5, "Popular", "Crisp fritter filled with oyster, minced pork and prawn.")],
    },
    {
      id: "mx-old-nyonya", name: "Old Nyonya", cuisine: "Peranakan",
      description: "Nyonya laksa and rendang.",
      opensAt: "10:00", closesAt: "21:00", takeawayFeeCents: 30, image: "laksa",
      items: [
        item("Nyonya Laksa", 5, "Popular", "Rice noodles in rich coconut and dried shrimp gravy.", { tags: SPICY, image: "laksa" }),
        item("Rendang Chicken Nasi Lemak", 7, "Popular", "Coconut rice with slow-cooked chicken rendang.", { tags: SPICY }),
      ],
    },
    {
      id: "mx-tong-xin-ju", name: "Tong Xin Ju Special Shanghai Tim Sum", cuisine: "Shanghainese",
      description: "Hand-wrapped dumplings, fried or steamed.",
      opensAt: "11:30", closesAt: "20:30", takeawayFeeCents: 30, image: "dumplings",
      items: [
        item("Fried Dumplings (8 pcs)", 5.6, "Popular", "Pan-fried pork dumplings with vinegar and ginger.", { image: "dumplings" }),
        item("Steamed Dumplings (8 pcs)", 5.6, "Popular", "Steamed pork dumplings.", { image: "dumplings" }),
        item("Hot & Sour Soup", 4, "Sides", "Thick, peppery soup with tofu and egg.", { tags: SPICY }),
      ],
    },
    {
      id: "mx-sisaket", name: "Sisaket Thai Food", cuisine: "Thai",
      description: "Thai one-plate meals and curries.",
      opensAt: "10:00", closesAt: "20:30", takeawayFeeCents: 40, image: "thaiSpread",
      items: [
        item("Phad Thai", 6.5, "Popular", "Rice noodles fried with prawns, egg and peanuts.", { image: "padThai" }),
        item("Basil Chicken with Rice", 7.5, "Popular", "Minced chicken stir-fried with holy basil and chilli.", { tags: SPICY }),
        item("Green Curry Chicken with Rice", 8, "Mains", "Coconut green curry with chicken.", { tags: SPICY }),
      ],
    },
    {
      id: "mx-pakistani-biryani", name: "Pakistani Dum Biryani", cuisine: "Pakistani",
      description: "Halal-certified dum biryani.",
      opensAt: "10:30", closesAt: "20:00", takeawayFeeCents: 40, halal: true, image: "biryani",
      items: [
        item("Chicken Dum Biryani", 8, "Popular", "Layered basmati rice slow-cooked with spiced chicken.", { tags: SPICY, image: "biryani" }),
        item("Mutton Dum Biryani", 9, "Popular", "Layered basmati rice slow-cooked with tender mutton.", { tags: SPICY, image: "biryani" }),
      ],
    },
    {
      id: "mx-sultan-kebab", name: "Sultan Kebab", cuisine: "Turkish",
      description: "Halal-certified kebabs and kunefe.",
      opensAt: "10:00", closesAt: "21:00", takeawayFeeCents: 40, halal: true, image: "kebab",
      items: [
        item("Kebab Wrap", 9, "Popular", "Sliced grilled meat, salad and sauce in a warm wrap.", { image: "kebab" }),
        item("Tombik", 10, "Popular", "Kebab meat stuffed in round Turkish bread."),
        item("Kunefe", 14, "Desserts", "Crisp shredded pastry with cheese and syrup."),
      ],
    },
  ],
};

const oldAirportRoad: SeedOutlet = {
  id: "outlet-old-airport-road",
  name: "Old Airport Road Food Centre",
  type: "FOOD_COURT",
  address: "51 Old Airport Road, Singapore 390051",
  latitude: 1.3083,
  longitude: 103.8858,
  image: "stallfront",
  merchants: [
    {
      id: "oar-nam-sing", name: "Nam Sing Hokkien Mee", cuisine: "Hokkien",
      description: "Long-running stall for drier, fragrant Hokkien mee.",
      opensAt: "10:00", closesAt: "18:00", takeawayFeeCents: 30,
      items: [
        item("Hokkien Mee (Small)", 5, "Popular", "Noodles fried in prawn stock with prawns and squid."),
        item("Hokkien Mee (Large)", 8, "Popular", "Larger plate for a big appetite."),
      ],
    },
    {
      id: "oar-xin-mei-xiang", name: "Xin Mei Xiang Lor Mee", cuisine: "Hokkien",
      description: "Thick, savoury lor mee with fried fish.",
      opensAt: "07:00", closesAt: "16:00", takeawayFeeCents: 30,
      items: [
        item("Signature Lor Mee (Small)", 6, "Popular", "Flat noodles in dark starchy gravy with fish, egg and garlic."),
        item("Signature Lor Mee (Large)", 8, "Popular", "Larger bowl with more toppings."),
      ],
    },
    {
      id: "oar-dong-ji", name: "Dong Ji Fried Kway Teow", cuisine: "Teochew",
      description: "Char kway teow with cockles and plenty of wok hei.",
      opensAt: "11:00", closesAt: "20:00", takeawayFeeCents: 30,
      items: [
        item("Fried Kway Teow (Small)", 4, "Popular", "Flat noodles fried with dark sauce, egg, lap cheong and cockles."),
        item("Fried Kway Teow (Medium)", 5, "Popular", "Medium plate."),
        item("Fried Kway Teow (Large)", 6, "Popular", "Large plate."),
      ],
    },
    {
      id: "oar-toa-payoh-rojak", name: "Toa Payoh Rojak", cuisine: "Local Snacks",
      description: "Rojak with charcoal-toasted you tiao and prawn paste.",
      opensAt: "12:00", closesAt: "19:00", takeawayFeeCents: 20,
      items: [
        item("Rojak", 3, "Popular", "Fruit, vegetables and you tiao tossed in prawn paste and peanuts."),
        item("Cuttlefish Add-on", 2, "Add-ons", "Extra cuttlefish."),
        item("Century Egg Add-on", 1, "Add-ons", "Extra century egg."),
      ],
    },
    {
      id: "oar-roast-paradise", name: "Roast Paradise", cuisine: "Cantonese Roast",
      description: "Thick-cut caramelised char siew and crackling roast pork.",
      opensAt: "10:30", closesAt: "18:30", takeawayFeeCents: 30, image: "roastPork",
      items: [
        item("Char Siew Rice", 4.5, "Popular", "Sticky, caramelised char siew over rice."),
        item("Char Siew Rice (Large)", 5.5, "Popular", "More char siew over rice."),
        item("Roast Pork", 2.5, "Sides", "Side of roast pork belly with crisp crackling.", { image: "roastPork" }),
      ],
    },
    {
      id: "oar-western-barbeque", name: "Western Barbeque", cuisine: "Western",
      description: "Old-school hawker Western since the 1970s.",
      opensAt: "11:00", closesAt: "23:00", takeawayFeeCents: 40, image: "steak",
      items: [
        item("Mixed Grill", 12, "Popular", "Assorted grilled meats with fries, egg and salad."),
        item("Sirloin Steak", 12, "Popular", "Grilled sirloin with brown sauce and fries.", { image: "steak" }),
        est("Chicken Chop", 8.5, "Mains", "Grilled chicken with garlic chilli sauce.", { image: "grilledChicken" }),
      ],
    },
    {
      id: "oar-siam", name: "Siam Cuisine", cuisine: "Thai",
      description: "Halal Thai rice sets.",
      opensAt: "11:00", closesAt: "20:00", takeawayFeeCents: 30, halal: true, image: "thaiSpread",
      items: [
        item("Yellow Curry Chicken with Turmeric Rice", 5.5, "Popular", "Mild yellow curry chicken with turmeric rice.", { tags: SPICY, image: "chickenCurryRice" }),
        item("Thai Basil Chicken Rice", 5.5, "Popular", "Minced chicken with basil and chilli.", { tags: SPICY }),
        item("Thai Omelette", 3, "Sides", "Fluffy, crisp-edged omelette."),
      ],
    },
    {
      id: "oar-nyonya-chendol", name: "Nyonya Chendol", cuisine: "Local Desserts",
      description: "Chendol with thick coconut milk and gula melaka.",
      opensAt: "09:30", closesAt: "21:30", takeawayFeeCents: 20,
      items: [
        item("Original Chendol", 2, "Popular", "Pandan jelly, coconut milk, gula melaka and shaved ice.", { tags: VEG }),
        item("Chendol with Red Beans & Sweet Corn", 2.5, "Popular", "Original with red beans and sweet corn.", { tags: VEG }),
        item("Durian Chendol", 3.5, "Desserts", "Topped with durian puree.", { tags: VEG }),
      ],
    },
  ],
};

const lauPaSat: SeedOutlet = {
  id: "outlet-lau-pa-sat",
  name: "Lau Pa Sat",
  type: "FOOD_COURT",
  address: "18 Raffles Quay, Singapore 048582",
  latitude: 1.2806,
  longitude: 103.8504,
  image: "lauPaSat",
  merchants: [
    {
      id: "lps-satay-7-8", name: "Best Satay 7 & 8", cuisine: "Satay",
      description: "Satay Street favourite, grilled over charcoal every night.",
      opensAt: "19:00", closesAt: "03:00", takeawayFeeCents: 50, image: "skewers",
      items: [
        est("Chicken Satay (10 sticks)", 9, "Popular", "Charcoal-grilled chicken skewers with peanut sauce.", { image: "skewers" }),
        est("Mutton Satay (10 sticks)", 9, "Popular", "Charcoal-grilled mutton skewers with peanut sauce.", { image: "skewers" }),
        est("Beef Satay (10 sticks)", 9, "Popular", "Charcoal-grilled beef skewers with peanut sauce.", { image: "skewers" }),
        est("Ketupat", 1, "Sides", "Compressed rice cake.", { tags: VEG }),
      ],
    },
    {
      id: "lps-warong-pak-sapari", name: "Warong Pak Sapari", cuisine: "Malay",
      description: "Halal-certified mee soto.",
      opensAt: "09:00", closesAt: "21:00", takeawayFeeCents: 40, halal: true,
      items: [
        item("Mee Soto Original", 5.8, "Popular", "Yellow noodles in spiced chicken broth with shredded chicken."),
        item("Bergedil Add-on", 1.5, "Add-ons", "Fried potato patty."),
      ],
    },
    {
      id: "lps-taliwang", name: "Nasi Lemak Ayam Taliwang", cuisine: "Malay & Indonesian",
      description: "Halal-certified nasi lemak with Lombok-style grilled chicken.",
      opensAt: "09:00", closesAt: "23:59", takeawayFeeCents: 40, halal: true,
      items: [
        item("Nasi Lemak Ayam Taliwang", 9.2, "Popular", "Coconut rice with spicy grilled chicken and sambal.", { tags: SPICY }),
        item("Chicken Fillet Curry Rice", 7.5, "Mains", "Crispy chicken fillet with curry and rice."),
      ],
    },
    {
      id: "lps-delhi-express", name: "Delhi Express Indian Cuisine", cuisine: "North Indian",
      description: "Curries and tandoor breads.",
      opensAt: "11:00", closesAt: "22:00", takeawayFeeCents: 40, image: "butterChicken",
      items: [
        item("Butter Chicken", 8, "Popular", "Chicken in creamy tomato gravy.", { image: "butterChicken" }),
        item("Paneer Butter Masala", 6, "Popular", "Cottage cheese in buttery tomato gravy.", { tags: VEG }),
        item("Garlic Naan", 3, "Sides", "Tandoor-baked bread with garlic butter.", { tags: VEG }),
      ],
    },
    {
      id: "lps-thunder-tea", name: "Thunder Tea Rice", cuisine: "Hakka",
      description: "Lei cha: greens, tofu and nuts with herbal tea soup. Open 24 hours.",
      opensAt: "00:00", closesAt: "23:59", takeawayFeeCents: 40,
      items: [
        item("Thunder Tea Rice", 6.2, "Popular", "Rice with greens, tofu, peanuts and green tea soup."),
        item("Thunder Tea Special", 9.9, "Popular", "Thunder tea rice with extra toppings."),
      ],
    },
    {
      id: "lps-rokus", name: "Rokus a.g.b.", cuisine: "Korean Fusion",
      description: "Tteokbokki burgers, rice bowls and folded kimbap.",
      opensAt: "11:00", closesAt: "22:30", takeawayFeeCents: 40, image: "burger",
      items: [
        item("Tteokbokki Burger", 13.9, "Popular", "Burger with chewy rice cakes in gochujang sauce.", { tags: SPICY, image: "burger" }),
        item("Jumeokbap aRicebowl", 8.9, "Popular", "Korean seasoned rice bowl with toppings."),
        item("Folded Kimbap", 5.9, "Sides", "Layered seaweed rice sandwich."),
      ],
    },
    {
      id: "lps-lao-fu-zi", name: "Lao Fu Zi Fried Kway Teow", cuisine: "Teochew",
      description: "Char kway teow, black or white.",
      opensAt: "11:45", closesAt: "22:00", takeawayFeeCents: 40,
      items: [
        item("Char Kway Teow (Black)", 7.5, "Popular", "Flat noodles in dark sweet sauce with cockles and egg."),
        item("Char Kway Teow (White)", 7.5, "Popular", "Lighter version without dark sauce."),
        item("Laksa", 7.5, "Mains", "Rice noodles in coconut gravy.", { tags: SPICY, image: "laksa" }),
      ],
    },
    {
      id: "lps-lion-city", name: "Lion City Dim Sum", cuisine: "Dim Sum",
      description: "Over 50 dim sum items, open 24 hours.",
      opensAt: "00:00", closesAt: "23:59", takeawayFeeCents: 30, image: "dimSum",
      items: [
        item("Large Juicy Pork Bao", 2.3, "Popular", "Fluffy bun with juicy pork filling."),
        item("Otah Siew Mai", 2.8, "Popular", "Siew mai with a spicy otah twist.", { tags: SPICY }),
        est("Har Gow (3 pcs)", 4.5, "Steamed", "Prawn dumplings in translucent skin.", { image: "harGow" }),
        est("Char Siew Bao", 2, "Steamed", "Steamed bun with barbecued pork."),
      ],
    },
  ],
};

const tekka: SeedOutlet = {
  id: "outlet-tekka",
  name: "Tekka Centre",
  type: "FOOD_COURT",
  address: "665 Buffalo Road, Singapore 210665",
  latitude: 1.3062,
  longitude: 103.8506,
  image: "stallfront",
  merchants: [
    {
      id: "tk-allauddin", name: "Allauddin's Briyani", cuisine: "Indian Muslim",
      description: "Muslim-owned briyani institution, listed in the Michelin Guide.",
      opensAt: "08:00", closesAt: "20:00", takeawayFeeCents: 30, image: "biryani",
      items: [
        item("Mutton Briyani Set", 7, "Popular", "Spiced basmati rice with tender mutton, dhal and achar.", { tags: SPICY, image: "biryani" }),
        est("Chicken Briyani Set", 6.5, "Popular", "Spiced basmati rice with chicken, dhal and achar.", { tags: SPICY, image: "biryani" }),
        item("Fried Chicken Add-on", 4, "Add-ons", "Add a piece of spiced fried chicken.", { image: "friedChicken" }),
      ],
    },
    {
      id: "tk-temasek-rojak", name: "Temasek Indian Rojak", cuisine: "Indian Muslim",
      description: "Halal pick-your-own fritters with spicy-sweet dip.",
      opensAt: "10:00", closesAt: "19:00", takeawayFeeCents: 20, halal: true,
      items: [
        item("Tempeh", 1, "Popular", "Fried fermented soybean cake.", { tags: VEG }),
        item("Fishball", 1.5, "Popular", "Fried fishballs."),
        item("Cuttlefish", 2, "Popular", "Spiced cuttlefish."),
      ],
    },
    {
      id: "tk-whampoa-prawn", name: "545 Whampoa Prawn Noodles", cuisine: "Hokkien",
      description: "Prawn noodles, soup or dry.",
      opensAt: "07:00", closesAt: "13:30", takeawayFeeCents: 30,
      items: [
        item("Prawn Noodles (Soup)", 5, "Popular", "Noodles in rich prawn and pork broth.", { image: "eggNoodles" }),
        item("Prawn Noodles (Dry)", 5, "Popular", "Noodles tossed in chilli with soup on the side.", { tags: SPICY }),
        item("Extra Prawns", 2, "Add-ons", "Add more prawns."),
      ],
    },
    {
      id: "tk-raja-bojun", name: "Raja Bojun Sri Lankan Food", cuisine: "Sri Lankan",
      description: "Sri Lankan rice sets and pol roti.",
      opensAt: "09:30", closesAt: "21:30", takeawayFeeCents: 30, image: "chickenCurryRice",
      items: [
        item("Chicken Curry Set", 7.5, "Popular", "Sri Lankan chicken curry with rice and sides.", { tags: SPICY, image: "chickenCurryRice" }),
        item("Chilli Chicken Set", 7.5, "Popular", "Fried chicken tossed in chilli with rice.", { tags: SPICY }),
        item("Pol Roti", 3.5, "Sides", "Coconut flatbread."),
      ],
    },
    {
      id: "tk-zam-zam", name: "Zam Zam Muslim Food", cuisine: "Indian Muslim",
      description: "Halal prata and briyani from early morning.",
      opensAt: "06:00", closesAt: "16:00", takeawayFeeCents: 30, halal: true, image: "curryFlatbread",
      items: [
        item("Egg Prata", 1.5, "Popular", "Griddled flatbread with egg and curry."),
        item("Chicken Briyani", 5.5, "Popular", "Fragrant basmati rice with chicken.", { tags: SPICY, image: "biryani" }),
        item("Mutton Curry", 4, "Mains", "Slow-cooked mutton in spiced gravy.", { tags: SPICY, image: "curryFlatbread" }),
      ],
    },
    {
      id: "tk-neha", name: "Neha Tiffin Centre", cuisine: "South Indian",
      description: "Halal thosai, putu mayam and snacks.",
      opensAt: "08:00", closesAt: "20:00", takeawayFeeCents: 20, halal: true, image: "dosa",
      items: [
        item("Plain Thosai", 2, "Popular", "Crisp fermented crepe with sambar and chutney.", { tags: VEG, image: "dosa" }),
        item("Onion Thosai", 2.5, "Popular", "Thosai with chopped onion.", { tags: VEG, image: "dosa" }),
        item("Putu Mayam (3 pcs)", 2, "Mains", "Steamed string hoppers with coconut and brown sugar.", { tags: VEG }),
        item("Samosa", 1, "Snacks", "Crisp pastry with spiced filling.", { image: "samosa" }),
      ],
    },
    {
      id: "tk-generation-coffee", name: "Generation Coffee", cuisine: "Coffee",
      description: "Kopi with a modern espresso approach.",
      opensAt: "07:30", closesAt: "14:45", takeawayFeeCents: 20, image: "icedCoffee",
      items: [
        item("Kopi C Siew Dai", 1.6, "Popular", "Coffee with evaporated milk, less sweet.", { tags: VEG, image: "kopi" }),
        item("Iced Dirty Matcha", 4, "Popular", "Iced matcha latte with a coffee shot.", { tags: VEG }),
        est("Teh C", 1.6, "Drinks", "Tea with evaporated milk.", { tags: VEG }),
      ],
    },
  ],
};

export const famousOutlets: SeedOutlet[] = [maxwell, oldAirportRoad, lauPaSat, tekka];
