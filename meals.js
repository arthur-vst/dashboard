/* Meals: recipes, prices and the planner from Ticket Macro. No page access, so it can be tested on its own. */
(function (root) {
'use strict';
const INGREDIENTS = {
  poulet: { name: "Blanc de poulet", kcal100: 165, protein100: 31, carbs100: 0, fat100: 3.6, pricePerKg: 8.5 },
  pouletCuisse: { name: "Cuisse de poulet (sans peau)", kcal100: 143, protein100: 18.5, carbs100: 0, fat100: 7.5, pricePerKg: 7 },
  boeuf: { name: "Bœuf haché 5%", kcal100: 137, protein100: 21, carbs100: 0, fat100: 5, pricePerKg: 9.9 },
  saumon: { name: "Saumon", kcal100: 208, protein100: 20, carbs100: 0, fat100: 13, pricePerKg: 19 },
  dinde: { name: "Blanc de dinde", kcal100: 135, protein100: 30, carbs100: 0, fat100: 1, pricePerKg: 10 },
  porcTravers: { name: "Travers de porc désossé", kcal100: 242, protein100: 17, carbs100: 0, fat100: 19, pricePerKg: 9 },
  saucisse: { name: "Chair à saucisse", kcal100: 325, protein100: 13, carbs100: 2, fat100: 29, pricePerKg: 8 },
  lardons: { name: "Lardons", kcal100: 380, protein100: 14, carbs100: 0.5, fat100: 37, pricePerKg: 10 },
  jambon: { name: "Jambon blanc", kcal100: 120, protein100: 20, carbs100: 1, fat100: 4, pricePerKg: 12 },
  crevettes: { name: "Crevettes", kcal100: 99, protein100: 24, carbs100: 0.2, fat100: 0.3, pricePerKg: 18 },
  cabillaud: { name: "Cabillaud", kcal100: 82, protein100: 18, carbs100: 0, fat100: 0.7, pricePerKg: 16 },
  oeufs: { name: "Œufs", kcal100: 155, protein100: 13, carbs100: 1.1, fat100: 11, pricePerKg: 6 },
  thon: { name: "Thon au naturel", kcal100: 116, protein100: 26, carbs100: 0, fat100: 1, pricePerKg: 16 },
  riz: { name: "Riz", kcal100: 350, protein100: 7, carbs100: 77, fat100: 0.6, pricePerKg: 1.8 },
  quinoa: { name: "Quinoa", kcal100: 368, protein100: 14, carbs100: 64, fat100: 6, pricePerKg: 4 },
  pates: { name: "Pâtes", kcal100: 350, protein100: 12, carbs100: 71, fat100: 1.5, pricePerKg: 1.3 },
  patesPoisChiche: { name: "Pâtes de pois chiches", kcal100: 352, protein100: 20, carbs100: 52, fat100: 6, pricePerKg: 4 },
  pdt: { name: "Pommes de terre", kcal100: 77, protein100: 2, carbs100: 17, fat100: 0.1, pricePerKg: 1.2 },
  lentilles: { name: "Lentilles", kcal100: 350, protein100: 25, carbs100: 60, fat100: 1, pricePerKg: 2.5 },
  haricotsRouges: { name: "Haricots rouges", kcal100: 127, protein100: 8.7, carbs100: 22, fat100: 0.5, pricePerKg: 1.8 },
  poisChiches: { name: "Pois chiches (cuits)", kcal100: 164, protein100: 8.9, carbs100: 27, fat100: 2.6, pricePerKg: 2 },
  pain: { name: "Pain", kcal100: 265, protein100: 9, carbs100: 49, fat100: 3.2, pricePerKg: 2.5 },
  fromageRape: { name: "Fromage râpé", kcal100: 350, protein100: 25, carbs100: 2, fat100: 28, pricePerKg: 9 },
  ricotta: { name: "Ricotta (allégée)", kcal100: 138, protein100: 11, carbs100: 5, fat100: 8, pricePerKg: 7 },
  mozzarella: { name: "Mozzarella", kcal100: 280, protein100: 27, carbs100: 3, fat100: 17, pricePerKg: 9 },
  parmesan: { name: "Parmesan", kcal100: 400, protein100: 36, carbs100: 4, fat100: 28, pricePerKg: 15 },
  feta: { name: "Feta", kcal100: 264, protein100: 14, carbs100: 4, fat100: 21, pricePerKg: 11 },
  fromageCottage: { name: "Fromage cottage", kcal100: 98, protein100: 11, carbs100: 3.4, fat100: 4.3, pricePerKg: 4 },
  fromageBlanc: { name: "Fromage blanc", kcal100: 60, protein100: 8, carbs100: 4, fat100: 0.2, pricePerKg: 2 },
  cremeFraiche: { name: "Crème fraîche", kcal100: 210, protein100: 2.5, carbs100: 3, fat100: 21, pricePerKg: 2.5 },
  lait: { name: "Lait", kcal100: 42, protein100: 3.4, carbs100: 5, fat100: 1, pricePerKg: 1, liquid: true },
  laitCoco: { name: "Lait de coco", kcal100: 230, protein100: 2.3, carbs100: 3.3, fat100: 24, pricePerKg: 7.5, liquid: true },
  yaourtGrec0: { name: "Yaourt grec 0%", kcal100: 59, protein100: 10, carbs100: 3.6, fat100: 0.4, pricePerKg: 4 },
  beurre: { name: "Beurre", kcal100: 717, protein100: 0.9, carbs100: 0.1, fat100: 81, pricePerKg: 8 },
  beurreCacahuete: { name: "Beurre de cacahuète", kcal100: 588, protein100: 25, carbs100: 20, fat100: 50, pricePerKg: 9 },
  mayonnaise: { name: "Mayonnaise", kcal100: 680, protein100: 1, carbs100: 1, fat100: 75, pricePerKg: 6 },
  olives: { name: "Olives", kcal100: 115, protein100: 0.8, carbs100: 6, fat100: 11, pricePerKg: 9 },
  tomates: { name: "Tomates", kcal100: 18, protein100: 0.9, carbs100: 3.9, fat100: 0.2, pricePerKg: 2.5 },
  courgette: { name: "Courgette", kcal100: 17, protein100: 1.2, carbs100: 3.1, fat100: 0.3, pricePerKg: 2.2 },
  concombre: { name: "Concombre", kcal100: 15, protein100: 0.7, carbs100: 3.6, fat100: 0.1, pricePerKg: 2 },
  oignon: { name: "Oignon", kcal100: 40, protein100: 1.1, carbs100: 9, fat100: 0.1, pricePerKg: 1.3 },
  ail: { name: "Ail", kcal100: 149, protein100: 6.4, carbs100: 33, fat100: 0.5, pricePerKg: 6 },
  carotte: { name: "Carotte", kcal100: 41, protein100: 0.9, carbs100: 10, fat100: 0.2, pricePerKg: 1.1 },
  brocoli: { name: "Brocoli", kcal100: 34, protein100: 2.8, carbs100: 7, fat100: 0.4, pricePerKg: 2.8 },
  chouFleur: { name: "Chou-fleur", kcal100: 25, protein100: 1.9, carbs100: 5, fat100: 0.3, pricePerKg: 2.5 },
  chouKale: { name: "Chou kale", kcal100: 49, protein100: 4.3, carbs100: 8.8, fat100: 0.9, pricePerKg: 5 },
  chouBlanc: { name: "Chou blanc", kcal100: 25, protein100: 1.3, carbs100: 5.8, fat100: 0.1, pricePerKg: 1.5 },
  courgeButternut: { name: "Courge butternut", kcal100: 45, protein100: 1, carbs100: 12, fat100: 0.1, pricePerKg: 2.8 },
  epinards: { name: "Épinards", kcal100: 23, protein100: 2.9, carbs100: 3.6, fat100: 0.4, pricePerKg: 4 },
  salade: { name: "Salade verte", kcal100: 15, protein100: 1.4, carbs100: 2.9, fat100: 0.2, pricePerKg: 7.5 },
  poivron: { name: "Poivron", kcal100: 31, protein100: 1, carbs100: 6, fat100: 0.3, pricePerKg: 3 },
  champignons: { name: "Champignons", kcal100: 22, protein100: 3.1, carbs100: 3.3, fat100: 0.3, pricePerKg: 4 },
  cornichons: { name: "Cornichons", kcal100: 11, protein100: 0.3, carbs100: 2.3, fat100: 0.2, pricePerKg: 4 },
  huile: { name: "Huile d'olive", kcal100: 884, protein100: 0, carbs100: 0, fat100: 100, pricePerKg: 7, liquid: true },
  vinaigre: { name: "Vinaigre de vin", kcal100: 19, protein100: 0, carbs100: 0.4, fat100: 0, pricePerKg: 3, liquid: true },
  sauceBBQ: { name: "Sauce barbecue", kcal100: 172, protein100: 0.3, carbs100: 40, fat100: 0.5, pricePerKg: 5, liquid: true },
};

const RECIPES = [
  {
    id: "poulet_riz_brocoli", name: "Poulet, riz et brocoli", veg: false,
    items: [["poulet", 150], ["riz", 70], ["brocoli", 150], ["huile", 10]],
    steps: [
      "Faites cuire le riz dans l'eau bouillante salée selon le temps indiqué sur le paquet.",
      "Pendant ce temps, coupez le poulet en morceaux et faites-le dorer à la poêle avec un filet d'huile, 8-10 min.",
      "Faites cuire le brocoli à la vapeur ou à l'eau 5-7 min, jusqu'à ce qu'il soit tendre.",
      "Dressez le riz, le poulet et le brocoli ensemble, salez et poivrez.",
    ],
  },
  {
    id: "pates_bolo", name: "Pâtes bolognaise", veg: false,
    items: [["pates", 90], ["boeuf", 120], ["tomates", 150], ["oignon", 30], ["huile", 5]],
    steps: [
      "Faites revenir l'oignon émincé dans un filet d'huile, puis ajoutez la viande hachée et faites-la dorer.",
      "Ajoutez les tomates, salez, poivrez et laissez mijoter 15-20 min à couvert.",
      "Pendant ce temps, faites cuire les pâtes al dente dans l'eau bouillante salée.",
      "Égouttez les pâtes et mélangez-les à la sauce avant de servir.",
    ],
  },
  {
    id: "saumon_pdt", name: "Saumon, pommes de terre vapeur", veg: false,
    items: [["saumon", 130], ["pdt", 250], ["courgette", 100], ["huile", 5]],
    steps: [
      "Faites cuire les pommes de terre à l'eau bouillante ou à la vapeur 15-20 min.",
      "Faites cuire le saumon à la poêle avec un peu d'huile, 3-4 min de chaque côté, ou au four 12-15 min à 180°C.",
      "Faites cuire la courgette en dés à la poêle 5-6 min.",
      "Dressez le tout ensemble et assaisonnez selon votre goût.",
    ],
  },
  {
    id: "omelette_legumes", name: "Omelette aux légumes", veg: true,
    items: [["oeufs", 150], ["poivron", 80], ["champignons", 80], ["fromageRape", 20]],
    steps: [
      "Coupez le poivron et les champignons en petits morceaux et faites-les revenir 5 min à la poêle.",
      "Battez les œufs dans un bol, salez et poivrez.",
      "Versez les œufs sur les légumes et laissez prendre à feu doux.",
      "Parsemez de fromage râpé, repliez l'omelette et servez.",
    ],
  },
  {
    id: "chili", name: "Chili con carne", veg: false,
    items: [["boeuf", 100], ["haricotsRouges", 150], ["tomates", 150], ["oignon", 40], ["riz", 60]],
    steps: [
      "Faites revenir l'oignon puis ajoutez la viande hachée et faites-la dorer.",
      "Ajoutez les tomates et les haricots rouges égouttés, salez, poivrez et laissez mijoter 15-20 min.",
      "Faites cuire le riz séparément dans l'eau bouillante salée.",
      "Servez le chili sur le riz.",
    ],
  },
  {
    id: "salade_thon", name: "Salade de thon", veg: false,
    items: [["thon", 112], ["salade", 100], ["tomates", 100], ["oeufs", 50], ["huile", 10]],
    steps: [
      "Faites cuire l'œuf dur (10 min à l'eau bouillante), laissez refroidir et écalez-le.",
      "Coupez la salade et les tomates, disposez-les dans une assiette.",
      "Ajoutez le thon égoutté et l'œuf coupé en quartiers.",
      "Arrosez d'un filet d'huile avant de servir.",
    ],
  },
  {
    id: "gratin_pates", name: "Gratin de pâtes", veg: true,
    items: [["pates", 90], ["fromageRape", 60], ["cremeFraiche", 50], ["lait", 50]],
    steps: [
      "Faites cuire les pâtes al dente dans l'eau bouillante salée.",
      "Mélangez la crème fraîche, le lait et la moitié du fromage râpé dans un plat.",
      "Ajoutez les pâtes égouttées, mélangez et parsemez du reste de fromage.",
      "Passez au four 10 min à 200°C jusqu'à ce que ce soit gratiné.",
    ],
  },
  {
    id: "riz_cantonais", name: "Riz cantonais", veg: false,
    items: [["riz", 80], ["poulet", 100], ["oeufs", 50], ["carotte", 50], ["oignon", 30], ["huile", 10]],
    steps: [
      "Faites cuire le riz à l'eau bouillante salée, puis égouttez et laissez refroidir légèrement.",
      "Faites revenir l'oignon et la carotte en petits dés à la poêle avec un peu d'huile.",
      "Ajoutez le poulet coupé en dés et faites-le dorer.",
      "Poussez le tout sur le côté, cassez l'œuf dans la poêle, brouillez-le, puis mélangez avec le riz et les légumes.",
    ],
  },
  {
    id: "dahl_lentilles", name: "Dahl de lentilles", veg: true,
    items: [["lentilles", 90], ["oignon", 40], ["tomates", 100], ["huile", 10], ["riz", 40]],
    steps: [
      "Faites revenir l'oignon dans un filet d'huile jusqu'à ce qu'il soit translucide.",
      "Ajoutez les lentilles rincées et les tomates, couvrez d'eau et laissez mijoter 20-25 min jusqu'à ce que les lentilles soient tendres.",
      "Faites cuire le riz séparément.",
      "Servez le dahl sur le riz.",
    ],
  },
  {
    id: "steak_puree", name: "Steak haché, purée maison", veg: false,
    items: [["boeuf", 130], ["pdt", 300], ["lait", 30]],
    steps: [
      "Faites cuire les pommes de terre à l'eau bouillante salée 20 min, jusqu'à ce qu'elles soient tendres.",
      "Égouttez et écrasez-les avec le lait pour obtenir une purée lisse.",
      "Faites cuire le steak haché à la poêle 3-4 min de chaque côté selon la cuisson désirée.",
      "Servez le steak avec la purée.",
    ],
  },
  {
    id: "poulet_poelee", name: "Poêlée de poulet et légumes", veg: false,
    items: [["poulet", 120], ["courgette", 120], ["poivron", 80], ["fromageBlanc", 60]],
    steps: [
      "Coupez le poulet en morceaux et faites-le dorer à la poêle avec un peu d'huile, 8-10 min.",
      "Ajoutez la courgette et le poivron coupés en dés, poursuivez la cuisson 5-6 min.",
      "Salez, poivrez et retirez du feu.",
      "Servez avec le fromage blanc à part ou mélangé.",
    ],
  },
  {
    id: "tartine_thon", name: "Tartine de thon", veg: false,
    items: [["pain", 80], ["thon", 112], ["tomates", 80], ["salade", 30]],
    steps: [
      "Faites griller légèrement le pain.",
      "Égouttez le thon et mélangez-le avec un peu d'huile.",
      "Garnissez le pain de thon, de tomates en tranches et de salade.",
      "Assaisonnez selon votre goût.",
    ],
  },
  {
    id: "curry_poulet", name: "Curry de poulet", veg: false,
    items: [["poulet", 130], ["laitCoco", 100], ["riz", 70], ["oignon", 30], ["poivron", 60]],
    steps: [
      "Coupez le poulet en morceaux et faites-le dorer à la poêle avec l'oignon émincé.",
      "Ajoutez le poivron coupé en lanières et poursuivez la cuisson 3-4 min.",
      "Versez le lait de coco, couvrez et laissez mijoter 12-15 min.",
      "Servez avec le riz cuit.",
    ],
  },
  {
    id: "soupe_legumes", name: "Soupe de légumes et œuf", veg: true,
    items: [["carotte", 100], ["courgette", 100], ["pdt", 100], ["oignon", 30], ["oeufs", 50]],
    steps: [
      "Coupez tous les légumes en petits morceaux.",
      "Faites-les revenir 2-3 min dans une casserole, puis couvrez d'eau et laissez mijoter 15-20 min.",
      "Pochez l'œuf séparément dans une eau frémissante 3-4 min.",
      "Servez la soupe avec l'œuf poché déposé dessus.",
    ],
  },
  {
    id: "champignons_creme", name: "Champignons à la crème, pâtes", veg: true,
    items: [["pates", 90], ["champignons", 150], ["cremeFraiche", 60], ["oignon", 30]],
    steps: [
      "Faites cuire les pâtes al dente dans l'eau bouillante salée.",
      "Faites revenir l'oignon puis les champignons émincés à la poêle jusqu'à évaporation de leur eau.",
      "Ajoutez la crème fraîche, salez, poivrez et laissez épaissir 2-3 min.",
      "Mélangez avec les pâtes égouttées et servez.",
    ],
  },
  {
    id: "epinards_creme", name: "Épinards à la crème et œufs", veg: true,
    items: [["epinards", 200], ["cremeFraiche", 40], ["oeufs", 100], ["fromageRape", 20]],
    steps: [
      "Faites tomber les épinards dans une poêle chaude jusqu'à ce qu'ils réduisent.",
      "Ajoutez la crème fraîche et laissez mijoter 2-3 min.",
      "Dans une autre poêle, faites cuire les œufs au plat ou brouillés selon votre préférence.",
      "Servez les œufs sur le lit d'épinards, parsemez de fromage râpé.",
    ],
  },
  {
    id: "brochettes_poulet", name: "Brochettes de poulet, salade", veg: false,
    items: [["poulet", 150], ["poivron", 80], ["salade", 80], ["huile", 10], ["tomates", 80]],
    steps: [
      "Coupez le poulet et le poivron en morceaux et enfilez-les sur des brochettes en alternant.",
      "Faites griller les brochettes 10-12 min en les retournant régulièrement, avec un filet d'huile.",
      "Coupez les tomates et disposez la salade dans une assiette.",
      "Servez les brochettes avec la salade et les tomates.",
    ],
  },
  {
    id: "curry_legumes", name: "Curry de légumes", veg: true,
    items: [["poivron", 100], ["courgette", 120], ["riz", 70], ["laitCoco", 100], ["oignon", 30]],
    steps: [
      "Faites cuire le riz à l'eau bouillante salée.",
      "Faites revenir l'oignon et le poivron dans une poêle.",
      "Ajoutez la courgette puis le lait de coco, couvrez et laissez mijoter 10-12 min.",
      "Servez le curry avec le riz.",
    ],
  },
  {
    id: "salade_lentilles", name: "Salade de lentilles", veg: true,
    items: [["lentilles", 80], ["tomates", 100], ["oignon", 30], ["huile", 15], ["fromageBlanc", 40]],
    steps: [
      "Faites cuire les lentilles à l'eau bouillante 20 min, puis égouttez et laissez refroidir.",
      "Coupez les tomates et l'oignon en petits morceaux.",
      "Mélangez les lentilles, les tomates, l'oignon et l'huile dans un saladier.",
      "Ajoutez le fromage blanc, mélangez délicatement et servez.",
    ],
  },
  {
    id: "baked_penne", name: "Gratin de pâtes, viande et ricotta", veg: false,
    items: [["pates", 43], ["boeuf", 142], ["tomates", 205], ["oignon", 25], ["ail", 2], ["ricotta", 53], ["mozzarella", 14], ["parmesan", 6], ["epinards", 35]],
    steps: [
      "Faites dorer la viande hachée dans une grande casserole, puis ajoutez l'oignon émincé et l'ail.",
      "Versez les tomates, salez et poivrez, laissez mijoter 15-20 min pour réduire la sauce, puis ajoutez les épinards ciselés.",
      "Faites cuire les pâtes al dente et mélangez-les à la sauce.",
      "Disposez la moitié dans un plat, ajoutez la ricotta au milieu, recouvrez du reste, puis parsemez de mozzarella et parmesan.",
      "Enfournez 25-30 min à 200°C jusqu'à ce que ce soit doré.",
    ],
    source: "The Meal Prep Manual", sourceUrl: "https://mealprepmanual.com/baked-penne/",
  },
  {
    id: "dump_bake_chicken_pasta", name: "Pâtes crémeuses au poulet, tout-au-four", veg: false,
    items: [["pouletCuisse", 136], ["pates", 56], ["chouFleur", 45], ["courgeButternut", 45], ["fromageCottage", 45], ["huile", 5], ["lait", 72], ["parmesan", 11]],
    steps: [
      "Coupez le poulet en morceaux et disposez-le au fond d'un plat à gratin, salez.",
      "Mixez le fromage cottage, le lait, l'huile, le chou-fleur et la courge (cuits ou décongelés) pour obtenir une sauce lisse.",
      "Répartissez les pâtes crues sur le poulet en alternant avec la sauce en plusieurs couches.",
      "Couvrez et enfournez 45 min à 190°C, puis mélangez et parsemez de parmesan avant de servir.",
    ],
    source: "The Meal Prep Manual", sourceUrl: "https://mealprepmanual.com/easy-dump-and-bake-creamy-chicken-pasta/",
  },
  {
    id: "tuscan_egg_bake", name: "Gratin d'œufs à la toscane", veg: false,
    items: [["oeufs", 90], ["saucisse", 40], ["epinards", 60], ["tomates", 40], ["feta", 15]],
    steps: [
      "Faites revenir la chair à saucisse émiettée dans une poêle jusqu'à ce qu'elle soit bien cuite.",
      "Ajoutez les épinards et les tomates, laissez réduire quelques minutes.",
      "Battez les œufs et versez-les dans un plat allant au four avec la préparation et la feta émiettée.",
      "Enfournez 25-30 min à 180°C jusqu'à ce que les œufs soient pris.",
    ],
    source: "The Meal Prep Manual (recette reconstituée à partir de la description publique, page complète réservée aux membres)",
    sourceUrl: "https://mealprepmanual.com/tuscan-egg-bake/",
  },
  {
    id: "mediterranean_pasta_salad", name: "Salade de pâtes au poulet, façon méditerranéenne", veg: false,
    items: [["poulet", 136], ["patesPoisChiche", 45], ["concombre", 30], ["epinards", 30], ["tomates", 45], ["oignon", 25], ["huile", 20], ["vinaigre", 12], ["ail", 2], ["feta", 22]],
    steps: [
      "Faites mariner le poulet avec un peu d'huile, d'ail et d'épices, puis faites-le cuire au four ou à la poêle jusqu'à cuisson complète.",
      "Faites cuire les pâtes al dente, égouttez et laissez refroidir.",
      "Coupez le concombre et les tomates, mélangez-les avec les pâtes, l'oignon et les épinards.",
      "Préparez une vinaigrette avec l'huile, le vinaigre et l'ail, versez sur la salade avec le poulet tranché et la feta.",
    ],
    source: "The Meal Prep Manual", sourceUrl: "https://mealprepmanual.com/mediterranean-chicken-pasta-salad/",
  },
  {
    id: "hidden_veg_butter_chicken", name: "Poulet au beurre, légumes cachés", veg: false,
    items: [["pouletCuisse", 182], ["yaourtGrec0", 35], ["oignon", 20], ["chouFleur", 45], ["courgeButternut", 45], ["ail", 3], ["tomates", 88], ["huile", 3], ["beurre", 6], ["beurreCacahuete", 3], ["riz", 45]],
    steps: [
      "Faites mariner le poulet coupé en morceaux avec le yaourt et vos épices à curry pendant au moins 30 min, puis faites-le cuire au four ou à la poêle.",
      "Faites revenir l'oignon et l'ail, ajoutez le chou-fleur et la courge, puis les tomates, et laissez mijoter 10 min.",
      "Mixez cette préparation jusqu'à obtenir une sauce lisse, puis remettez-la dans la poêle avec le beurre et le beurre de cacahuète.",
      "Ajoutez le poulet cuit à la sauce et servez avec le riz cuit.",
    ],
    source: "The Meal Prep Manual", sourceUrl: "https://mealprepmanual.com/hidden-vegetable-butter-chicken/",
  },
  {
    id: "bbq_burger_bowl", name: "Bowl burger BBQ et cheddar", veg: false,
    items: [["boeuf", 182], ["chouKale", 30], ["huile", 10], ["pdt", 182], ["tomates", 20], ["cornichons", 30], ["fromageRape", 17], ["sauceBBQ", 30]],
    steps: [
      "Coupez les pommes de terre en dés, enrobez-les d'huile et faites-les rôtir au four 25-30 min à 220°C.",
      "Faites dorer la viande hachée à la poêle, puis ajoutez le chou kale ciselé en fin de cuisson pour le faire tomber.",
      "Répartissez la viande et les pommes de terre dans les bols.",
      "Garnissez de tomates, de cornichons, de cheddar râpé et d'un filet de sauce barbecue.",
    ],
    source: "The Meal Prep Manual", sourceUrl: "https://mealprepmanual.com/bbq-cheddar-burger-bowls/",
  },
  {
    id: "roasted_turkey_cauliflower", name: "Dinde rôtie, purée de chou-fleur", veg: false,
    items: [["dinde", 180], ["chouFleur", 250], ["carotte", 300], ["lait", 50], ["beurre", 5]],
    steps: [
      "Faites rôtir la dinde au four ou à la poêle jusqu'à ce qu'elle soit bien cuite, puis laissez reposer avant de trancher.",
      "Faites cuire le chou-fleur à l'eau ou à la vapeur jusqu'à ce qu'il soit très tendre.",
      "Mixez le chou-fleur avec le lait et le beurre jusqu'à obtenir une purée lisse, salez et poivrez.",
      "Faites rôtir ou revenir les carottes et servez le tout ensemble.",
    ],
    source: "The Meal Prep Manual (recette reconstituée à partir de la description publique, page complète réservée aux membres)",
    sourceUrl: "https://mealprepmanual.com/roasted-turkey-with-cauliflower-puree/",
  },
  {
    id: "boneless_ribs_mac_cheese", name: "Travers de porc, mac & cheese au chou-fleur (prise de masse)", veg: false,
    items: [["porcTravers", 150], ["sauceBBQ", 40], ["chouFleur", 150], ["pates", 40], ["fromageRape", 35], ["lait", 40], ["chouBlanc", 80], ["mayonnaise", 12], ["carotte", 30], ["huile", 5]],
    steps: [
      "Assaisonnez le porc avec vos épices préférées et faites-le cuire au four jusqu'à cuisson complète, puis badigeonnez de sauce barbecue.",
      "Faites cuire les pâtes al dente et le chou-fleur à l'eau, égouttez.",
      "Préparez une sauce avec le lait et le fromage râpé fondu, mélangez avec les pâtes et le chou-fleur.",
      "Préparez une salade de chou avec le chou blanc, la carotte, la mayonnaise et un filet d'huile, et servez le tout ensemble.",
    ],
    source: "The Meal Prep Manual (recette reconstituée à partir de la description publique, page complète réservée aux membres)",
    sourceUrl: "https://mealprepmanual.com/boneless-ribs-with-cauliflower-mac-cheese-weight-gain/",
  },
  {
    id: "carbonara_creme", name: "Carbonara à la crème", veg: false,
    items: [["pates", 90], ["lardons", 60], ["cremeFraiche", 60], ["parmesan", 15], ["oeufs", 40]],
    steps: [
      "Faites cuire les pâtes al dente dans l'eau bouillante salée.",
      "Faites revenir les lardons à la poêle jusqu'à ce qu'ils soient dorés.",
      "Hors du feu, mélangez l'œuf, la crème fraîche et le parmesan dans un bol.",
      "Égouttez les pâtes, ajoutez-les aux lardons puis versez le mélange crème-œuf en remuant vivement pour lier la sauce sans cuire l'œuf.",
    ],
  },
  {
    id: "wrap_poulet", name: "Wrap de poulet aux crudités", veg: false,
    items: [["pain", 80], ["poulet", 100], ["salade", 40], ["tomates", 60], ["fromageBlanc", 30]],
    steps: [
      "Faites cuire le poulet coupé en lanières à la poêle.",
      "Tartinez le pain de fromage blanc.",
      "Garnissez de salade, de tomates et de poulet.",
      "Roulez ou pliez et servez.",
    ],
  },
  {
    id: "buddha_bowl", name: "Buddha bowl végétarien", veg: true,
    items: [["riz", 60], ["poisChiches", 120], ["carotte", 60], ["epinards", 50], ["huile", 10]],
    steps: [
      "Faites cuire le riz à l'eau bouillante salée.",
      "Faites revenir les épinards et la carotte râpée quelques minutes à la poêle.",
      "Réchauffez les pois chiches égouttés.",
      "Dressez le tout dans un bol et arrosez d'un filet d'huile.",
    ],
  },
  {
    id: "crevettes_ail", name: "Poêlée de crevettes à l'ail", veg: false,
    items: [["crevettes", 130], ["riz", 70], ["courgette", 100], ["ail", 3], ["huile", 8]],
    steps: [
      "Faites cuire le riz à l'eau bouillante salée.",
      "Faites revenir l'ail et la courgette dans l'huile 3-4 min.",
      "Ajoutez les crevettes et faites-les cuire 3-4 min jusqu'à ce qu'elles rosissent.",
      "Servez avec le riz.",
    ],
  },
  {
    id: "croque_monsieur", name: "Croque-monsieur revisité", veg: false,
    items: [["pain", 80], ["jambon", 60], ["fromageRape", 40], ["lait", 30], ["beurre", 5]],
    steps: [
      "Faites chauffer le lait et le beurre dans une petite casserole pour une béchamel express, épaississez à feu doux.",
      "Disposez le jambon et le fromage râpé sur le pain.",
      "Nappez de béchamel et parsemez du reste de fromage.",
      "Passez au four ou au grille-pain jusqu'à ce que le fromage soit fondu et doré.",
    ],
  },
  {
    id: "salade_pates_thon_olives", name: "Salade de pâtes au thon et olives", veg: false,
    items: [["pates", 80], ["thon", 100], ["tomates", 80], ["olives", 30], ["huile", 10], ["oignon", 20]],
    steps: [
      "Faites cuire les pâtes al dente, égouttez et laissez refroidir.",
      "Coupez les tomates et l'oignon en petits morceaux.",
      "Mélangez les pâtes, le thon égoutté, les tomates, l'oignon et les olives.",
      "Arrosez d'huile et mélangez avant de servir.",
    ],
  },
  {
    id: "chili_vegetarien", name: "Chili végétarien", veg: true,
    items: [["haricotsRouges", 120], ["poisChiches", 80], ["tomates", 150], ["oignon", 40], ["poivron", 60], ["riz", 50]],
    steps: [
      "Faites revenir l'oignon et le poivron dans une poêle.",
      "Ajoutez les tomates, les haricots rouges et les pois chiches égouttés, laissez mijoter 15-20 min.",
      "Faites cuire le riz séparément.",
      "Servez le chili sur le riz.",
    ],
  },
  {
    id: "cabillaud_riz_epinards", name: "Cabillaud, riz et épinards", veg: false,
    items: [["cabillaud", 150], ["riz", 70], ["epinards", 100], ["huile", 8], ["carotte", 50]],
    steps: [
      "Faites cuire le riz à l'eau bouillante salée.",
      "Faites revenir les épinards à la poêle jusqu'à ce qu'ils réduisent.",
      "Faites cuire le cabillaud à la poêle avec un peu d'huile, 3-4 min de chaque côté, ou au four 12-15 min.",
      "Servez le poisson avec le riz et les épinards, avec la carotte en accompagnement.",
    ],
  },
  {
    id: "salade_cesar_legere", name: "Salade César légère au poulet", veg: false,
    items: [["poulet", 120], ["salade", 100], ["parmesan", 15], ["pain", 30], ["huile", 10]],
    steps: [
      "Faites cuire le poulet à la poêle, puis coupez-le en lanières.",
      "Faites griller le pain coupé en cubes pour des croûtons maison.",
      "Disposez la salade, le poulet, les croûtons et le parmesan.",
      "Arrosez d'un filet d'huile avant de servir.",
    ],
  },
  {
    id: "riz_saute_legumes_oeuf", name: "Riz sauté aux légumes et œuf", veg: true,
    items: [["riz", 80], ["oeufs", 60], ["carotte", 50], ["poivron", 50], ["oignon", 30], ["huile", 10]],
    steps: [
      "Faites cuire le riz à l'eau bouillante salée, égouttez et laissez refroidir légèrement.",
      "Faites revenir l'oignon, la carotte et le poivron dans l'huile.",
      "Poussez les légumes sur le côté, cassez les œufs dans la poêle et brouillez-les.",
      "Ajoutez le riz, mélangez bien le tout et servez.",
    ],
  },
  {
    id: "saumon_quinoa_brocoli", name: "Saumon, quinoa et brocoli", veg: false,
    items: [["saumon", 120], ["quinoa", 60], ["brocoli", 120], ["huile", 8]],
    steps: [
      "Faites cuire le quinoa dans l'eau bouillante salée selon le temps indiqué sur le paquet.",
      "Faites cuire le brocoli à la vapeur ou à l'eau 5-7 min.",
      "Faites cuire le saumon à la poêle avec un peu d'huile, 3-4 min de chaque côté.",
      "Dressez le tout ensemble.",
    ],
  },
];

const SCALE_MIN = 0.5;
const SCALE_MAX = 3.5;

function computeTotals(recipe, scale = 1) {
  let kcal = 0, protein = 0, carbs = 0, fat = 0, price = 0;
  for (const [id, qty] of recipe.items) {
    const ing = INGREDIENTS[id];
    if (!ing) continue;
    const q = qty * scale;
    kcal += (ing.kcal100 * q) / 100;
    protein += (ing.protein100 * q) / 100;
    carbs += (ing.carbs100 * q) / 100;
    fat += (ing.fat100 * q) / 100;
    price += (ing.pricePerKg * q) / 1000;
  }
  return { kcal, protein, carbs, fat, price };
}

// Macro fit is the priority; budget is only a mild nudge (the objective wins
// if the two conflict). Each day is solved jointly: lunch + dinner portions
// are fitted together so the day's total lands on the daily objective.
function solveDay(a, b, daily, lunchT, dinnerT) {
  const rows = [];
  [["kcal", 0.4], ["protein", 0.3], ["carbs", 0.15], ["fat", 0.15]].forEach(([k, w]) => {
    if (daily[k] > 0) rows.push([a[k] / daily[k], b[k] / daily[k], 1, w]);
  });
  // small pull toward the requested lunch/dinner split
  if (lunchT.kcal > 0) rows.push([a.kcal / lunchT.kcal, 0, 1, 0.03]);
  if (dinnerT.kcal > 0) rows.push([0, b.kcal / dinnerT.kcal, 1, 0.03]);
  let Saa = 0, Sab = 0, Sbb = 0, Sa = 0, Sb = 0;
  rows.forEach(([ca, cb, t, w]) => {
    Saa += w * ca * ca; Sab += w * ca * cb; Sbb += w * cb * cb; Sa += w * ca * t; Sb += w * cb * t;
  });
  const clamp = (x) => Math.max(SCALE_MIN, Math.min(SCALE_MAX, x));
  const errAt = (s1, s2) => rows.reduce((e, [ca, cb, t, w]) => e + w * (s1 * ca + s2 * cb - t) ** 2, 0);
  const cands = [];
  const det = Saa * Sbb - Sab * Sab;
  if (det > 1e-12) cands.push([clamp((Sa * Sbb - Sb * Sab) / det), clamp((Sb * Saa - Sa * Sab) / det)]);
  [SCALE_MIN, SCALE_MAX].forEach((s1) => cands.push([s1, Sbb > 0 ? clamp((Sb - Sab * s1) / Sbb) : 1]));
  [SCALE_MIN, SCALE_MAX].forEach((s2) => cands.push([Saa > 0 ? clamp((Sa - Sab * s2) / Saa) : 1, s2]));
  let best = null;
  cands.forEach(([s1, s2]) => {
    const err = errAt(s1, s2);
    if (!best || err < best.err) best = { err, s1, s2 };
  });
  return best;
}

function ratingAdjust(recipe, ratings) {
  const r = ratings[recipe.id];
  if (r === "like") return -0.04;
  if (r === "dislike") return 0.5;
  return 0;
}

function bestPairs(lunchOptions, dinnerOptions, daily, lunchT, dinnerT, fairDay, people, ratings) {
  const out = [];
  for (const l of lunchOptions) {
    const a = computeTotals(l, 1);
    for (const d of dinnerOptions) {
      if (d.id === l.id) continue;
      const b = computeTotals(d, 1);
      const sol = solveDay(a, b, daily, lunchT, dinnerT);
      const dayPrice = (a.price * sol.s1 + b.price * sol.s2) * people;
      let score = sol.err + ratingAdjust(l, ratings) + ratingAdjust(d, ratings);
      if (fairDay > 0.01) score += (Math.abs(dayPrice - fairDay) / fairDay) * 0.02;
      out.push({ l, d, s1: sol.s1, s2: sol.s2, score });
    }
  }
  out.sort((x, y) => x.score - y.score);
  const top = out.slice(0, 2);
  return top[Math.floor(Math.random() * top.length)] || null;
}

function pickPlan(pool, lunchTargets, dinnerTargets, budgetWeek, people, days, ratings) {
  const daily = {
    kcal: lunchTargets.kcal + dinnerTargets.kcal,
    protein: lunchTargets.protein + dinnerTargets.protein,
    carbs: lunchTargets.carbs + dinnerTargets.carbs,
    fat: lunchTargets.fat + dinnerTargets.fat,
  };
  let remainingBudget = budgetWeek;
  const plan = [];
  const usedIds = new Set();
  for (let d = 0; d < days; d++) {
    let options = pool.filter((r) => !usedIds.has(r.id));
    if (options.length < 2) options = pool; // pool exhausted: reuse is the only option
    const fairDay = remainingBudget / (days - d);
    const pick = bestPairs(options, options, daily, lunchTargets, dinnerTargets, fairDay, people, ratings);
    usedIds.add(pick.l.id);
    usedIds.add(pick.d.id);
    const day = { lunch: { recipe: pick.l, scale: pick.s1 }, dinner: { recipe: pick.d, scale: pick.s2 } };
    remainingBudget -= (computeTotals(pick.l, pick.s1).price + computeTotals(pick.d, pick.s2).price) * people;
    plan.push(day);
  }
  return plan;
}

const PRESETS = {
  cut: { label: "Cut", kcal: 1800, protein: 160, carbs: 166, fat: 55 },
  maintain: { label: "Maintain", kcal: 2200, protein: 150, carbs: 243, fat: 70 },
  bulk: { label: "Bulk", kcal: 2800, protein: 170, carbs: 339, fat: 85 },
};
const KEYS = ["kcal", "protein", "carbs", "fat"], SLOTS = ["lunch", "dinner"];

// Lunch and dinner together cover the whole daily goal, in the requested proportion.
function targets(goals, lunchShare, dinnerShare) {
  const sum = Math.max(1, lunchShare + dinnerShare), part = (s) => Object.fromEntries(KEYS.map((k) => [k, (goals[k] * s) / sum]));
  return { lunch: part(lunchShare), dinner: part(dinnerShare) };
}

// Replaces one meal, never with the one being replaced, then re-fits the portions of the whole day.
function swapMeal(pool, plan, index, slot, t, budget, people, ratings, skip = []) {
  const day = plan[index], other = day[slot === "lunch" ? "dinner" : "lunch"].recipe, current = day[slot].recipe.id;
  const daily = Object.fromEntries(KEYS.map((k) => [k, t.lunch[k] + t.dinner[k]]));
  const used = new Set(), price = (m) => computeTotals(m.recipe, m.scale).price * people;
  let left = budget;
  plan.forEach((d, i) => SLOTS.forEach((s) => { used.add(d[s].recipe.id); if (i !== index) left -= price(d[s]); }));
  const fresh = pool.filter((r) => !used.has(r.id));
  const options = [fresh.filter((r) => !skip.includes(r.id)), fresh, pool.filter((r) => r.id !== current && r.id !== other.id)].find((o) => o.length);
  if (!options) return day;
  const pick = slot === "lunch"
    ? bestPairs(options, [other], daily, t.lunch, t.dinner, left, people, ratings)
    : bestPairs([other], options, daily, t.lunch, t.dinner, left, people, ratings);
  return pick ? { lunch: { recipe: pick.l, scale: pick.s1 }, dinner: { recipe: pick.d, scale: pick.s2 } } : day;
}

function shopping(plan, people) {
  const map = {};
  plan.forEach((d) => SLOTS.forEach((s) => d[s].recipe.items.forEach(([id, q]) => { if (INGREDIENTS[id]) map[id] = (map[id] || 0) + q * d[s].scale * people; })));
  return Object.keys(map).map((id) => ({ id, name: INGREDIENTS[id].name, qty: map[id], price: (INGREDIENTS[id].pricePerKg * map[id]) / 1000 })).sort((a, b) => a.name.localeCompare(b.name, "fr"));
}

function average(plan) {
  const sum = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  plan.forEach((d) => SLOTS.forEach((s) => { const t = computeTotals(d[s].recipe, d[s].scale); KEYS.forEach((k) => { sum[k] += t[k] / plan.length; }); }));
  return sum;
}

function quantity(id, q, round = Math.round) {
  const big = q >= 1000, liquid = INGREDIENTS[id].liquid;
  const text = big ? Number((q / 1000).toFixed(2)) + (liquid ? " L" : " kg") : Math.round(q) + (liquid ? " ml" : " g");
  return id === "oeufs" ? `${Math.max(1, round(q / 50 - 0.01))} (${text})` : text;
}

const clean = (r) => {
  if (!r || typeof r.name !== "string" || !r.name.trim() || !Array.isArray(r.items)) return null;
  const items = r.items.filter((x) => Array.isArray(x) && Object.hasOwn(INGREDIENTS, x[0]) && typeof x[1] === "number" && x[1] > 0 && x[1] <= 2000).map((x) => [x[0], x[1]]);
  return items.length ? { name: r.name.trim().slice(0, 90), veg: r.veg === true, items, steps: (Array.isArray(r.steps) ? r.steps : []).filter((s) => typeof s === "string" && s.trim()).slice(0, 20) } : null;
};

function request(names, idea, veg) {
  const list = Object.keys(INGREDIENTS).map((id) => `${id}: ${INGREDIENTS[id].name}`).join("\n");
  return `Tu es un générateur de recettes pour une application française de planification de menus (déjeuner ou dîner, quantités pour 1 personne).
Utilise UNIQUEMENT les ingrédients de cette liste (identifiant: nom), avec des quantités réalistes en grammes :
${list}
${idea ? `\nIdée à respecter : "${idea}"\n` : ""}${veg ? "\nRecettes végétariennes uniquement.\n" : ""}
Ne propose pas de recette trop proche de celles déjà existantes : ${names.join(", ")}.

Génère exactement ${idea ? "1 recette correspondant à cette idée, avec un nom en français" : "2 nouvelles recettes variées et réalistes, avec des noms en français"}. Réponds UNIQUEMENT avec un tableau JSON valide, sans texte autour, exactement dans ce format :
[{"name":"Nom de la recette","veg":true,"items":[["identifiant_ingredient",150]],"steps":["Étape 1","Étape 2","Étape 3"]}]
3 à 7 ingrédients (identifiants exacts de la liste), 3 à 5 étapes courtes.`;
}

function readAnswer(text) {
  text = String(text);
  const a = text.search(/\[\s*\{/), b = text.lastIndexOf("]");
  if (a < 0 || b < a) return [];
  try { return JSON.parse(text.slice(a, b + 1)).map(clean).filter(Boolean); } catch (e) { return []; }
}

const api = { INGREDIENTS, RECIPES, PRESETS, KEYS, SLOTS, computeTotals, pickPlan, targets, swapMeal, shopping, average, quantity, clean, request, readAnswer };
if (typeof module === "object") module.exports = api; else root.M = api;
})(this);
