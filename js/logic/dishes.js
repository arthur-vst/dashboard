/* Common foods and dishes as they are eaten, for estimating a described meal. Typical figures, not exact ones.
   One line each: name | words for it, English and French | kcal, protein, carbs, fat for 100 g (or 100 ml) | usual portion, g | one piece, g | other amounts
   Rice, pasta and the like are cooked weights here; DRY below holds the same foods weighed dry.
   Other amounts: slice, bowl, glass… in g; ml: a drink; many: a portion even when written in the singular; base: what is left of it when its filling is described. */
const TABLE = `
Rice, cooked|rice,riz,white rice,riz blanc,basmati,riz basmati,brown rice,riz complet|130,2.7,28,0.3|180||bowl:220 cup:160
Fried rice|fried rice,riz cantonais,riz saute,riz frit|170,5,25,5.5|300
Risotto|risotto|150,4,20,5.5|300
Pasta, cooked|pasta,pates,spaghetti,penne,tagliatelle,macaroni,coquillettes,fusilli,linguine|155,5.5,30,1|220||bowl:250
Pasta bolognese|bolognese,bolognaise,pasta bolognese,pates bolognaise,spaghetti bolognese,spaghetti bolognaise,pasta bolo,pates bolo,bolo|145,7.5,17,5|380
Carbonara|carbonara,pasta carbonara,pates carbonara,spaghetti carbonara|210,8.5,22,9.5|350
Pasta with pesto|pesto pasta,pasta pesto,pates pesto|215,6.5,27,9|300
Pasta with tomato sauce|tomato pasta,pasta tomato sauce,pates sauce tomate,pates tomate,spaghetti sauce tomate|125,4.2,22,2.3|330
Lasagna|lasagna,lasagne|150,8.5,13,7|350
Mac and cheese|mac & cheese,mac n cheese,macaroni & cheese,gratin pates|190,8,20,8.5|300
Chickpea pasta, cooked|chickpea pasta,pates pois chiches,pates lentilles,lentil pasta|155,8.5,23,2.6|220
Ravioli|ravioli,raviolis,tortellini|180,7.5,26,5|250||many:1
Gnocchi|gnocchi|155,4,33,0.6|250||many:1
Noodles, cooked|noodles,nouilles,udon,soba|138,4.5,25,2|250
Ramen|ramen,instant noodles,nouilles instantanees|85,4.5,10,3|550
Pad thai|pad thai|160,7.5,21,5|350
Quinoa, cooked|quinoa|120,4.4,21,1.9|180
Couscous, cooked|semolina,semoule|125,4,24,0.5|180
Couscous with meat|couscous|130,7.5,15,4.5|500
Bulgur, cooked|bulgur,boulgour,ble|95,3.3,19,0.5|180
Polenta, cooked|polenta|75,1.8,15.5,0.4|250
Buckwheat, cooked|buckwheat,sarrasin|100,3.5,20,0.7|180
Rice cakes|rice cake,rice cakes,galettes riz,galette riz|385,8,82,2.8|20|8
Lentils, cooked|lentils,lentilles|115,8.5,18,0.5|200
Dahl|dahl,dal,dhal|115,6,15,3.5|300
Chickpeas, cooked|chickpeas,pois chiches|150,8.5,22,2.6|130
Beans, cooked|beans,kidney beans,haricots rouges,haricots blancs,black beans|120,8.3,20,0.5|130
Baked beans|baked beans|85,4.8,15,0.5|200
Hummus|hummus,houmous|280,7.5,14,21|50
Falafel|falafel|310,12,30,16|100|18|many:1
Potatoes|potato,potatoes,pommes de terre,pomme de terre,pdt,patate,patates,boiled potatoes|80,2,17.5,0.1|220|130
Fried potatoes|roast potatoes,pommes de terre sautees,patates sautees,potatoes sautees,wedges,potatoes wedges|150,2.5,22,6|200
Mashed potato|mash,mashed potato,mashed potatoes,puree,puree pommes de terre|105,2,15,4|220
Sweet potato|sweet potato,sweet potatoes,patate douce,patates douces|88,1.6,20,0.1|200
Fries|fries,french fries,frites,chips & dip|300,3.5,38,14.5|130
Hash browns|hash brown,hash browns,rosti|265,2.8,28,16|100|55
Potato gratin|gratin dauphinois,potato gratin,dauphinois,gratin|145,4,14,8|250
Raclette|raclette|200,10,10,13.5|550
Tartiflette|tartiflette|180,7.5,12,11.5|350
Cheese fondue|fondue,fondue savoyarde|260,14,17,14.5|400
Bread|bread,pain,pain complet,wholemeal bread,sourdough,pain campagne|260,9,50,2|60||slice:30
Baguette|baguette|270,9,55,1.3|80|250|slice:20 many:1
Toast|toast,toasts,tartine,tartines,pain grille|285,9,52,3.5|60|30
Sandwich bread|sandwich bread,pain mie|265,8.5,47,4|50||slice:25
Bread roll|bread roll,petit pain|270,9,52,2.5|60|60
Bagel|bagel|260,10,50,1.7|90|90
Tortilla|tortilla,tortilla wrap|300,8,50,7.5|62|62
Pita|pita,pain pita,pitta|265,9,54,1.2|70|70
Naan|naan,nan|300,9,48,8|100|100
Cheese naan|cheese naan,naan fromage,nan fromage|320,11.5,40,12.5|150|150
Crackers|crackers,gressins|430,9.5,68,14|30|5
Croissant|croissant|410,8,45,22|60|60
Chocolate croissant|pain chocolat,pain au chocolat,chocolatine,chocolate croissant|420,7.5,46,23|70|70
Brioche|brioche|370,8.5,50,15|60||slice:35
Raisin pastry|pain raisins,pain aux raisins|345,6.5,48,14|100|100
Apple turnover|chausson pommes,chausson aux pommes,apple turnover|340,4,41,18|100|100
Pancakes|pancake,pancakes|230,6.5,35,7.5|120|40
Crepe|crepe,crepes|200,6.5,28,7|130|65
Buckwheat galette|galette complete,galette,galette sarrasin|185,11,15,9|250|250
Waffle|waffle,waffles,gaufre,gaufres|320,7,42,14|100|100
Cereal|cereal,cereals,cereales,corn flakes,cornflakes|380,7.5,80,3|45||bowl:50 handful:25
Granola|granola,muesli|435,10,62,16|50||bowl:60 handful:30
Porridge|porridge,oatmeal|85,3.5,13,2|300
Oats, dry|oats,flocons avoine,avoine|370,13,59,7|50
Chicken breast|chicken,poulet,chicken breast,blanc poulet,blancs poulet,filet poulet,escalope poulet,grilled chicken,poulet grille|160,30,0,3.8|140|140|slice:20
Roast chicken, leg or thigh|chicken leg,chicken thigh,cuisse poulet,cuisses poulet,chicken thighs,roast chicken,poulet roti,chicken drumstick|205,25,0,11.5|150|120
Fried chicken|fried chicken,poulet frit,kfc,crispy chicken,poulet pane,escalope milanaise,schnitzel|265,20,12,15.5|180|90|many:1
Nuggets|nuggets,chicken nuggets,nugget|285,15,17,17|110|18
Chicken wings|wings,chicken wings,ailes poulet|265,22,3,18|200|40
Half a roast chicken|demi poulet,half chicken,demi poulet roti,half roast chicken|205,25,0,11.5|300|300
Turkey|turkey,dinde,escalope dinde|140,29,0,2.2|140
Duck breast|duck,canard,magret,magret canard|230,24,0,15|170
Duck confit|duck confit,confit canard|290,25,0,21|180|180
Beef steak|steak,beef,boeuf,entrecote,bavette,rumsteck,sirloin,faux filet|210,27,0,11.5|170|170
Ribeye|cote boeuf,ribeye,rib eye|270,24,0,19|250|250
Minced beef patty|minced beef,ground beef,beef patty,steak hache,viande hachee,boeuf hache|215,24,0,13|120|120
Steak tartare|tartare,steak tartare,tartare boeuf|165,19,2,9|200
Beef stew|stew,beef stew,boeuf bourguignon,bourguignon,pot feu,blanquette,blanquette veau|120,12,4,6|350
Meatballs|meatball,meatballs,boulettes,boulettes viande,boulette|225,16,8,14.5|150|30
Rabbit|rabbit,lapin|165,28,0,5.8|150
Liver|liver,foie,foie veau|165,24,4,5.8|130
Crab|crab,crabe,surimi|100,13,8,1.8|80
Veal|veal,veau,escalope veau|175,28,0,7|140
Lamb|lamb,agneau,gigot,lamb chops,cotelettes agneau|250,25,0,17|150
Pork|pork,porc,pork chop,cote porc,filet mignon,roti porc|200,27,0,10|150
Ribs|ribs,travers porc,spare ribs|290,22,5,20|250
Sausage|sausage,saucisse,chipolata,toulouse|290,14,2,25|125|65
Merguez|merguez|290,15,1,25|110|55
Bacon|bacon|400,28,1,32|30|10
Lardons|lardons|300,16,0.7,26|50
Ham|ham,jambon,jambon blanc|115,20,1,3.5|45|45|slice:45
Cured ham|cured ham,jambon cru,prosciutto,serrano,jambon bayonne|235,27,0.5,14|40||slice:15
Cured sausage|salami,saucisson,chorizo,cured sausage,rosette|400,25,2,33|40||slice:6
Pate|rillettes,pate campagne,pate foie,pate croute,terrine|330,15,2,29|45||slice:40
Foie gras|foie gras|470,9,3,47|45||slice:45
Salmon|salmon,saumon,pave saumon|205,22,0,13|140|140
Smoked salmon|smoked salmon,saumon fume|180,22,0.5,10|60||slice:25
White fish|fish,poisson,cod,cabillaud,white fish,colin,sea bass,bar grille,sole,dorade,merlu|100,21,0,1.5|150|150
Breaded fish|fish fingers,poisson pane,batonnets poisson,breaded fish|215,12,19,10|100|28|many:1
Fish and chips|fish & chips|230,9.5,23,11.5|450
Tuna|tuna,thon|120,26,0,1.5|100||can:110
Sardines|sardine,sardines,maquereau,mackerel|215,23,0,13.5|95||can:95
Shrimp|shrimp,shrimps,prawn,prawns,crevettes,crevette,gambas|100,22,0.3,1.2|100|10
Mussels|mussels,moules,moules marinieres|100,13,4,3.5|250||many:1
Mussels and fries|moules frites|175,9,18,7.5|450
Oysters|oysters,huitres,oyster,huitre|70,8.5,4,2|100|14
Squid rings|calamari,calamars|210,13,15,11|130
Eggs|egg,eggs,oeuf,oeufs,boiled egg,boiled eggs,oeuf dur,oeufs durs,oeuf coque|145,12.5,0.8,10.3|110|55
Fried eggs|fried egg,fried eggs,oeuf plat,oeufs plat,oeufs au plat|195,13,0.8,15.5|110|55
Scrambled eggs|scrambled eggs,scrambled egg,oeufs brouilles|165,11,1.5,12.5|140|60|many:1
Omelette|omelette,omelet|170,11.5,0.8,13.5|170|170
Tofu|tofu|135,14.5,2,8|120
Veggie patty|veggie patty,steak vegetal,veggie steak,steak soja|190,16,11,9|100|100
Cheese|cheese,fromage,cheddar,comte,emmental,gouda,gruyere,fromage rape,grated cheese,cantal|395,26,0.8,32|30||slice:25
Soft cheese|camembert,brie,goat cheese,chevre,fromage chevre,roquefort,blue cheese,bleu,reblochon|300,19,0.5,25|35||slice:25
Mozzarella|mozzarella,mozza|250,18,1.5,19|60|125|many:1
Burrata|burrata|290,14,1.5,25.5|125|125
Feta|feta|265,15,1.5,22|40
Halloumi|halloumi|320,22,2,25|80
Parmesan|parmesan,parmigiano|400,35,0.5,29|15
Cottage cheese|cottage cheese,cottage|98,11,3.5,4.3|150
Cream cheese|cream cheese,philadelphia,st moret,saint moret,boursin|270,6,4,25.5|30
Yogurt|yogurt,yoghurt,yaourt,yaourt nature,plain yogurt|62,4,5,3|125|125|bowl:250
Sweet yogurt|yaourt fruits,yaourt sucre,fruit yogurt|90,3.5,14,2.2|125|125
Greek yogurt|greek yogurt,greek yoghurt,yaourt grec|115,6,4.5,8.8|150|150|bowl:250
Skyr|skyr|62,10.5,4,0.2|150|150|bowl:250
Fromage blanc|fromage blanc,petit suisse|75,7.5,4,3.2|120||bowl:250
Salad with dressing|salad,salade,salade verte,green salad,mixed salad,side salad,salade composee|85,1.2,3.5,7.5|120||bowl:200 handful:30
Caesar salad|caesar salad,salade cesar,caesar,cesar|155,10,6,10.5|350
Nicoise salad|nicoise salad,salade nicoise,nicoise|115,7.5,6,7|350
Greek salad|greek salad,salade grecque|110,3.5,4.5,8.7|300
Goat cheese salad|salade chevre chaud,salade chevre,chevre chaud,goat cheese salad|195,8,11,13.5|350
Tomato and mozzarella|tomate mozzarella,tomates mozzarella,tomato mozzarella,caprese|150,8.5,3,11.8|250
Taboule|taboule,tabbouleh|150,3.5,22,5|200
Coleslaw|coleslaw|150,1.2,9,12.3|120
Vegetables|vegetables,veggies,veg,legumes,ratatouille,poelee legumes|55,1.8,7,2|200
Raw vegetables|crudites,raw vegetables|45,1,6,1.8|150
Tomato|tomato,tomatoes,tomate,tomates,cherry tomatoes,tomates cerises|20,0.9,3.5,0.2|120|120
Cucumber|cucumber,concombre|15,0.7,2.8,0.1|120
Carrots|carrot,carrots,carotte,carottes,carottes rapees|42,0.9,8.5,0.3|120|75
Broccoli|broccoli,brocoli|38,2.8,4.5,0.7|150
Green beans|green beans,haricots verts|35,1.9,5,0.4|150
Spinach|spinach,epinards|30,2.9,2,0.6|150
Peas|peas,petits pois|80,5.5,12,0.6|130
Courgette|courgette,courgettes,zucchini|20,1.2,2.5,0.4|170
Aubergine|aubergine,eggplant,aubergines|60,1,5,3.7|170
Peppers|bell pepper,poivron,poivrons,pepper,peppers|30,1,5,0.4|120
Mushrooms|mushroom,mushrooms,champignon,champignons|28,2.8,2.5,0.5|100
Cauliflower|cauliflower,chou fleur|27,2,3.5,0.4|170
Cabbage|cabbage,chou,choux bruxelles,brussels sprouts,kale|32,2,5,0.3|150
Sweetcorn|corn,sweetcorn|95,3.2,18,1.5|80|150|many:1
Onion|onion,onions,oignon,oignons|42,1.1,8.5,0.2|40
Leeks|leek,leeks,poireau,poireaux,asparagus,asperges|30,1.8,4.5,0.3|150
Beetroot|beetroot,beet,betterave,betteraves|45,1.6,8.5,0.2|120
Radish|radish,radishes,radis|16,0.8,2.5,0.1|80|8|many:1
Celery|celery,celeri,celeri branche|16,0.8,2,0.2|80
Celeriac|celeriac,celeri rave|38,1.4,5.5,0.3|130
Fennel|fennel,fenouil|28,1.2,4.5,0.2|150
Artichoke|artichoke,artichaut,artichauts|44,3,6.5,0.3|120|120
Pumpkin|pumpkin,squash,courge,potiron,potimarron,butternut,citrouille|38,1,7.5,0.1|200
Turnip|turnip,turnips,navet,navets,parsnip,panais|38,0.9,7.5,0.2|150
Endive|endive,endives,chicory|17,1,2.4,0.1|120|120
Garlic|garlic,ail|140,6.2,28,0.5|4|4
Ginger|ginger,gingembre|75,1.8,15,0.8|5
Edamame|edamame|120,11.5,7,5|100
Avocado|avocado,avocat,avocados,avocats|165,2,2.5,16|100|140
Guacamole|guacamole,guaca|160,1.9,5,14.5|60
Avocado toast|avocado toast,toast avocat,tartine avocat|210,5.5,20,11.8|150|150
Olives|olive,olives|150,1,2,15|30|4
Gherkins|gherkins,cornichons,pickles|15,0.5,2.3,0.2|20
Soup|soup,soupe,velouté,veloute,potage,vegetable soup,soupe legumes|45,1.2,6,1.7|300||bowl:300
Onion soup|onion soup,soupe oignon,gratinee|80,3.5,8,3.7|350
Miso soup|miso,miso soup,soupe miso|25,1.8,2.3,0.9|250
Pho|pho,bo bun,bobun|95,6,12,2.5|550
Chili con carne|chili,chili con carne|110,8,10,4.2|350
Curry|curry,chicken curry,curry poulet,poulet curry,butter chicken,tikka masala,poulet coco|135,10,6,7.8|300
Vegetable curry|vegetable curry,veggie curry,curry legumes|100,2.5,10,5.5|300
Chicken basquaise|poulet basquaise,tajine,tagine|115,10,7,5|350
Paella|paella|150,8,19,4.5|400
Moussaka|moussaka|135,7,8,8.3|350
Cassoulet|cassoulet|160,9,12,8.3|400
Choucroute|choucroute|140,8,5,9.7|500
Shepherds pie|hachis parmentier,shepherds pie,cottage pie|130,7,11,6.3|350
Quiche|quiche,quiche lorraine|270,9,18,18|150|150|slice:150
Savoury tart|savoury tart,tarte salee,tarte legumes,cake sale|240,6.5,20,15|150||slice:150
Pizza|pizza,margherita,pizza margherita,pizza reine|250,10.5,30,9.5|400|400|slice:100
Cheese pizza|4 fromages,pizza 4 fromages,pizza quatre fromages,pepperoni pizza,pizza pepperoni|275,12,29,12|420|420|slice:105
Calzone|calzone|255,11,29,10.5|420|420
Burger|burger,hamburger|255,13,21,13|230|230
Cheeseburger|cheeseburger,cheese burger|265,14,20,14|240|240
Chicken burger|chicken burger,burger poulet,mcchicken|250,12,24,11.8|210|210
Veggie burger|veggie burger,burger vege,burger vegetarien|230,9,26,10|220|220
Big Mac|big mac,bigmac|230,12,19,11.7|219|219
Hot dog|hot dog,hotdog|265,10,23,14.8|150|150
Kebab|kebab,doner,kebab sandwich,sandwich kebab,gyros|215,12,18,10.5|350|350
Tacos, French|french tacos,o tacos,tacos francais,tacos viandes,tacos viande|225,11,21,11|450|450
Tacos|taco,tacos|215,11,18,11|240|80
Burrito|burrito|185,9,23,6.5|400|400
Quesadilla|quesadilla,quesadillas|290,13,24,15.8|180|180
Fajitas|fajita,fajitas|170,10,17,6.7|300|150
Nachos|nachos|320,8,31,18|200||many:1
Sandwich|sandwich,club sandwich|245,11,27,10|230|230|base:Baguette:110
Ham and butter sandwich|jambon beurre,sandwich jambon beurre|260,11,31,10|220|220
Panini|panini|260,12,29,10.5|220|220|base:Baguette:110
Wrap|wrap|220,11,22,9.7|220|220|base:Tortilla:62
Croque-monsieur|croque monsieur,croque|265,14,20,14|170|170
Croque-madame|croque madame|255,14.5,17,14.3|220|220
Poke bowl|poke bowl,poke|145,8,18,4.5|450|450|base:Rice, cooked:220
Sushi|sushi,sushis,nigiri|150,6.5,25,2.3|240|30|many:1
Maki|maki,makis,california roll,california|160,5,28,2.9|180|22|many:1
Sashimi|sashimi,sashimis|165,22,0,8.5|130|13|many:1
Gyoza|gyoza,gyozas,dumplings,raviolis vapeur,dim sum|210,9,24,8.5|130|21|many:1
Spring rolls|nem,nems,spring roll,spring rolls|240,8,24,12.5|140|35
Summer rolls|rouleau printemps,rouleaux printemps,summer roll,summer rolls|120,6,19,2.2|160|80
Samosa|samosa,samosas|270,6.5,28,14.5|120|40
Yakitori|yakitori,brochette,brochettes,skewer,skewers|190,20,4,10.3|150|50
Stir fry|stir fry,wok,saute legumes|115,8,10,4.8|350
Apple|apple,apples,pomme,pommes|54,0.3,12,0.2|150|150
Banana|banana,bananas,banane,bananes|90,1.1,20,0.3|120|120
Orange|orange,oranges|47,0.9,9.5,0.2|150|150
Clementine|clementine,clementines,mandarin,mandarine,mandarines|48,0.8,10,0.2|140|70
Pear|pear,pears,poire,poires|56,0.4,12,0.2|160|160
Peach|peach,peaches,peche,peches,nectarine,nectarines|44,0.9,9,0.3|140|140
Apricot|apricot,apricots,abricot,abricots|48,1,9.5,0.3|100|45
Kiwi|kiwi,kiwis|60,1.1,11.5,0.6|80|80
Grapes|grape,grapes,raisin,raisins frais|70,0.7,16,0.3|130|5|many:1
Strawberries|strawberry,strawberries,fraise,fraises|34,0.7,6.5,0.3|150|15
Berries|berries,blueberries,myrtilles,raspberries,framboises,fruits rouges|50,1,9,0.5|100
Cherries|cherry,cherries,cerise,cerises|65,1.1,14,0.3|120|8
Mango|mango,mangue|63,0.7,14,0.4|180|200
Pineapple|pineapple,ananas|52,0.5,12,0.2|150||slice:80
Melon|melon,pasteque,watermelon|33,0.8,7.3,0.2|200||slice:150
Grapefruit|grapefruit,pamplemousse|40,0.8,8,0.1|200|250
Fruit|fruit,fruits|55,0.7,12,0.3|130|130
Fruit salad|fruit salad,salade fruits|60,0.6,13.5,0.2|180
Stewed fruit|compote,applesauce,stewed fruit|65,0.3,15,0.2|100|100
Dried fruit|dried fruit,fruits secs,raisins secs,dates,datte,dattes,figues seches|285,2.5,66,0.5|35|8|many:1
Plum|plum,plums,prune,prunes,mirabelle,mirabelles|48,0.7,10.5,0.2|100|50
Fig|fig,figs,figue,figues|70,0.9,15.5,0.3|100|50
Lemon|lemon,lemons,lime,limes,citron,citrons|35,0.9,6.5,0.3|60|60
Pomegranate|pomegranate,grenade|75,1.4,15,1|130|200
Papaya|papaya,papaye|42,0.5,9.3,0.2|200
Lychee|lychee,lychees,litchi,litchis|66,0.9,15,0.3|100|12|many:1
Passion fruit|passion fruit,fruit passion,fruits passion|76,2.2,15,0.7|40|20
Coconut|coconut,noix coco,coco,coco rape|360,3.5,9,34|40
Seeds|seeds,graines,chia,chia seeds,graines chia,flax seeds,graines lin,sunflower seeds,graines tournesol,pumpkin seeds,graines courge,sesame|560,20,14,47|15||tbsp:10
Nuts|nuts,noix,almonds,amandes,cashews,noix cajou,hazelnuts,noisettes,walnuts,pistachios,pistaches|610,18,13,53|30|1.3|handful:30
Peanuts|peanuts,cacahuetes|600,26,13,49|30||handful:30
Peanut butter|peanut butter,beurre cacahuete,almond butter,puree amande|600,25,15,49|20
Crisps|crisps,chips,potato chips,doritos|530,6,52,33|35||handful:15
Popcorn|popcorn|450,9,58,20|50||handful:8
Chocolate|chocolate,chocolat,milk chocolate,chocolat lait|540,7,57,31|25|25
Dark chocolate|dark chocolate,chocolat noir|570,8,35,42|20||square:10
Chocolate bar|chocolate bar,snickers,mars,twix,kinder bueno,kitkat,barre chocolatee|500,6.5,60,26|50|50
Protein bar|protein bar,barre proteinee|370,33,34,12|55|55
Cereal bar|cereal bar,barre cereales|410,6,66,13.5|25|25
Nutella|nutella,pate tartiner,chocolate spread|540,6,57.5,31|20
Jam|jam,confiture|250,0.5,61,0.1|20
Honey|honey,miel|320,0.4,80,0|15
Maple syrup|maple syrup,sirop erable,sirop agave|265,0,66,0|20
Sugar|sugar,sucre|400,0,100,0|5|5
Sweets|sweets,candy,bonbons,haribo,bonbon|340,5,79,0.3|40|4|handful:40
Biscuits|biscuit,biscuits,petit beurre,gateaux secs,oreo,oreos|480,6,66,21|30|10
Cookie|cookie,cookies|490,5.5,62,24|50|50
Brownie|brownie,brownies|440,5.5,50,24|70|70
Muffin|muffin,muffins|385,5.5,48,19|100|100
Donut|donut,donuts,doughnut,doughnuts,beignet,beignets|410,6,48,21.5|65|65
Cake|cake,gateau,gateaux,chocolate cake,gateau chocolat,moelleux chocolat,fondant chocolat|400,5.5,48,20.5|90|90|slice:90
Cheesecake|cheesecake|330,6,27,22|120|120|slice:120
Carrot cake|carrot cake|400,4.5,47,21.5|100|100|slice:100
Fruit tart|apple pie,tarte pommes,tarte,tart,fruit tart,tarte fruits,tarte citron,tarte tatin,pie|265,3,37,11.5|130|130|slice:130
Chocolate mousse|chocolate mousse,mousse chocolat|320,6.5,28,20|90|90
Creme brulee|creme brulee,creme caramel,flan,panna cotta|230,4.5,22,13.8|120|120
Tiramisu|tiramisu|285,5,28,17|130|130
Eclair|eclair,eclairs,profiteroles,chou creme|270,5.5,30,14|90|90
Macaron|macaron,macarons|430,8,55,19.5|45|15
Galette des rois|galette rois,frangipane|430,7,40,27|110|110|slice:110
Christmas log|buche,buche noel,yule log|330,4.5,40,17|90|90|slice:90
Rice pudding|riz lait,riz au lait,rice pudding|130,3.5,21,3.5|150
Ice cream|ice cream,glace,glaces,gelato,magnum|210,3.5,25,10.8|100|80|scoop:55 many:1
Sorbet|sorbet|125,0.3,30.5,0.1|100||scoop:55
Flour|flour,farine,wheat flour,farine ble|350,10,73,1.1|50||tbsp:10 cup:125
Cornstarch|cornstarch,cornflour,maizena,fecule|350,0.3,87,0.1|15||tbsp:10
Breadcrumbs|breadcrumbs,chapelure|375,12,74,3|20||tbsp:8
Coconut milk|coconut milk,lait coco|195,1.9,3.5,19.5|100
Mascarpone|mascarpone|400,5,4,41|40
Ricotta|ricotta|145,9,4,10.5|60
Butter|butter,beurre|740,0.7,0.7,82|10
Olive oil|oil,olive oil,huile,huile olive|890,0,0,99|10||tbsp:13 tsp:5
Oil from frying|fried,deep fried,frit|890,0,0,99|10
Vinaigrette|vinaigrette,dressing|450,0.5,4,48|15
Mayonnaise|mayonnaise,mayo,aioli|700,1,2,77|15
Ketchup|ketchup|105,1.2,24,0.2|15
Mustard|mustard,moutarde|150,7,6,11|8
Barbecue sauce|bbq sauce,sauce bbq,barbecue sauce,sauce barbecue,bbq,sauce teriyaki,teriyaki|170,0.5,40,0.5|25
Burger sauce|algerienne,sauce algerienne,samourai,sauce samourai,sauce blanche,andalouse,ranch|380,1.5,8,38|30
Soy sauce|soy sauce,sauce soja,soja|60,8,6,0.1|15
Tomato sauce|tomato sauce,sauce tomate|55,1.5,7,2.2|100
Pesto|pesto|450,5,6,45|30
Cream|cream,creme,creme fraiche,sour cream|290,2.3,3,30|30
Creamy sauce|creamy sauce,sauce creme,pepper sauce,sauce poivre,sauce fromage,cheese sauce,bechamel,hollandaise,bearnaise,sauce bearnaise|200,2.5,6,18.5|50
Sauce|sauce,gravy|120,1.5,7,9.5|40
Water|water,eau,sparkling water,eau gazeuse|0,0,0,0|250||ml:1
Coffee|coffee,cafe,espresso,expresso,americano,cafe noir,black coffee|2,0.2,0.2,0|100|100|ml:1
Coffee with milk|latte,cafe lait,cafe au lait,cappuccino,flat white,cafe creme,caffe latte|45,2.8,4.2,1.9|240|240|ml:1
Tea|tea,green tea,tea vert,herbal tea,tisane,infusion|1,0,0.2,0|250|250|ml:1
Iced tea|iced tea,ice tea,tea glace|28,0,7,0|330|330|ml:1
Hot chocolate|hot chocolate,chocolat chaud,cocoa|80,3.5,11,2.6|250|250|ml:1
Milk|milk,lait,lait demi ecreme|47,3.3,4.8,1.6|200||ml:1
Oat milk|oat milk,lait avoine,soy milk,lait soja,plant milk|45,0.8,6.8,1.5|200||ml:1
Almond milk|almond milk,lait amande|20,0.5,1.8,1.2|200||ml:1
Juice|juice,jus,orange juice,jus orange,apple juice,jus pomme,jus fruits|44,0.5,10,0.1|200||ml:1
Smoothie|smoothie|58,0.8,13,0.3|300|300|ml:1
Milkshake|milkshake|115,3.5,17,3.7|350|350|ml:1
Soda|coke,coca,coca cola,soda,pepsi,fanta,orangina,sprite,oasis,limonade,lemonade|42,0,10.5,0|330|330|ml:1
Diet soda|coke zero,coca zero,diet coke,coca light,pepsi max,zero,diet soda,coke light,coca cola zero|0.5,0,0,0|330|330|ml:1
Energy drink|red bull,redbull,monster,energy drink,monster energy|46,0,11.3,0|250|250|ml:1
Sugar-free energy drink|sugar free red bull,red bull zero,monster zero,monster ultra|3,0,0.5,0|500|500|ml:1
Protein shake|protein shake,shaker,shaker proteine|65,10,4,1|300|300|ml:1
Whey powder|whey,protein powder,whey protein,proteine poudre|390,78,7,6|30||scoop:30
Beer|beer,beers,biere,bieres,lager,ipa|43,0.4,3.3,0|330|330|ml:1 pint:500 bottle:330
Non-alcoholic beer|alcohol free beer,biere sans alcool|24,0.3,5.3,0|330|330|ml:1
Cider|cider,cidre|45,0,4.5,0|250||ml:1
Wine|wine,vin,red wine,white wine,vin rouge,vin blanc,rose,champagne,prosecco|82,0.1,2,0|125|125|ml:1 glass:125 bottle:750
Spirits|whisky,whiskey,vodka,gin,rhum,rum,tequila,shot,pastis,ricard|235,0,0,0|40|40|ml:1 glass:40
Cocktail|cocktail,cocktails,mojito,spritz,aperol spritz,margarita,gin tonic,pina colada|105,0.1,11,0.1|220|220|ml:1
`;
/* What is weighed before cooking: the cooked food | kcal, protein, carbs, fat for 100 g dry | usual portion, dry. */
const DRY = `
Rice, cooked|350,7,77,0.6|65
Pasta, cooked|350,12,71,1.5|90
Chickpea pasta, cooked|352,20,52,6|80
Noodles, cooked|350,11,71,1.8|75
Quinoa, cooked|368,14,64,6|60
Couscous, cooked|355,12,72,1.5|60
Bulgur, cooked|345,12,69,1.5|60
Lentils, cooked|350,25,60,1|70
Chickpeas, cooked|350,20,53,6|50
Beans, cooked|320,22,55,1.2|55
Polenta, cooked|355,8,77,1.5|60
Buckwheat, cooked|345,12.5,69,3|60
`;
const DISH = TABLE.trim().split('\n').map(l => {
  const [name, words, figures, portion, piece, more] = l.split('|'), [kcal, protein, carbs, fat] = figures.split(',').map(Number), u = {};
  const base = more && more.match(/base:(.+):(\d+)/); if (base) u.base = { name: base[1], g: +base[2] };
  for (const m of (more || '').replace(/base:.+/, '').matchAll(/(\w+):(\d+)/g)) u[m[1]] = +m[2];
  return { name, words: words.split(','), kcal, protein, carbs, fat, portion: +portion, piece: +piece || null, u };
});
const BEFORE = ['dry', 'dried', 'raw', 'uncooked'], AFTER = ['sec', 'seche', 'cru', 'crue', 'dry', 'raw', 'uncooked'];
/* `dry` and `cooked` name each other. Each is also found by its state: "riz cru", "cooked rice". */
const PAIRS = DRY.trim().split('\n').map(l => {
  const [name, figures, portion] = l.split('|'), [kcal, protein, carbs, fat] = figures.split(',').map(Number), cooked = DISH.find(f => f.name === name), w = cooked.words;
  const dry = { name: name.replace('cooked', 'dry'), words: w.flatMap(x => [...BEFORE.map(b => b + ' ' + x), ...AFTER.map(a => x + ' ' + a)]), kcal, protein, carbs, fat, portion: +portion, piece: null, u: { handful: 40, cup: 180 }, cooked: name };
  cooked.dry = dry.name; cooked.words = [...w, ...w.flatMap(x => ['cooked ' + x, x + ' cuit', x + ' cuite'])]; return dry;
});
export const DISHES = [...DISH, ...PAIRS];
