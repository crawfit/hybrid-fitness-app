/**
 * Builds src/data/food/common-foods.json — the offline "Common foods" bundle.
 *   node scripts/make-food-db.mjs
 *
 * Values are per 100 g (kcal, protein, carbs, fat, fiber), taken from USDA FoodData Central
 * (SR Legacy / Foundation) figures, rounded to 1 decimal. Compiled offline: the app ships no
 * API key and makes no USDA calls. Portions are human units with their gram weight; "100 g"
 * and grams are always available in the UI, so they are not listed here.
 *
 * Row format: name | category | kcal | P | C | F | fiber | portions ("label=grams; label=grams")
 */
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROWS = `
Chicken breast, skinless, raw|Poultry|120|22.5|0|2.6|0|1 breast=174; 4 oz=113
Chicken breast, skinless, cooked (roasted)|Poultry|165|31|0|3.6|0|1 breast=140; 1 oz=28; 1 cup chopped=140
Chicken breast, grilled|Poultry|151|30.5|0|3.2|0|1 breast=140; 4 oz=113
Chicken thigh, skinless, raw|Poultry|119|19.7|0|3.9|0|1 thigh=110; 4 oz=113
Chicken thigh, skinless, cooked (roasted)|Poultry|209|25.9|0|10.9|0|1 thigh=52; 4 oz=113
Chicken drumstick, skinless, cooked|Poultry|172|28.3|0|5.7|0|1 drumstick=44
Chicken wing, with skin, cooked|Poultry|290|26.9|0|19.5|0|1 wing=34
Chicken, rotisserie, meat and skin|Poultry|239|27.3|0|13.6|0|1 cup=140; 3 oz=85
Ground chicken, cooked|Poultry|189|23.3|0|10.9|0|4 oz=113
Turkey breast, roasted|Poultry|147|30.1|0|2.1|0|3 oz=85; 1 oz=28
Ground turkey 93% lean, raw|Poultry|150|18.7|0|8.3|0|4 oz=113
Ground turkey 93% lean, cooked|Poultry|213|27.1|0|11.6|0|4 oz=113; 1 patty=85
Ground turkey 99% lean, cooked|Poultry|117|25.7|0|1.6|0|4 oz=113
Turkey, deli sliced|Poultry|104|17.1|4.2|1.7|0.5|1 slice=28; 2 oz=56
Duck breast, skinless, cooked|Poultry|201|23.5|0|11.2|0|1/2 breast=110
Ground beef 90% lean, raw|Beef|176|20|0|10|0|4 oz=113
Ground beef 90% lean, cooked|Beef|217|26.1|0|11.7|0|4 oz=113; 1 patty=85
Ground beef 80% lean, raw|Beef|254|17.2|0|20|0|4 oz=113
Ground beef 80% lean, cooked|Beef|272|25.9|0|17.9|0|4 oz=113; 1 patty=85
Ground beef 95% lean, cooked|Beef|164|26.1|0|6.4|0|4 oz=113
Sirloin steak, lean, raw|Beef|140|21.5|0|6|0|1 steak (8 oz)=227; 4 oz=113
Sirloin steak, lean, grilled|Beef|186|30|0|7|0|1 steak (6 oz)=170; 3 oz=85
Ribeye steak, grilled|Beef|291|24|0|21|0|1 steak (8 oz)=227; 3 oz=85
Flank steak, grilled|Beef|192|28|0|8.2|0|3 oz=85; 6 oz=170
Beef tenderloin (filet), grilled|Beef|218|29.6|0|10.1|0|1 filet (6 oz)=170
Beef chuck roast, braised|Beef|250|29|0|14|0|3 oz=85
Beef brisket, braised|Beef|291|27.7|0|19.3|0|3 oz=85
Roast beef, deli sliced|Beef|117|18.6|1.4|3.7|0|1 slice=28; 2 oz=56
Beef jerky|Beef|410|33.2|11|25.6|1.8|1 oz=28
Bison, ground, cooked|Beef|238|23.8|0|15.1|0|4 oz=113
Pork tenderloin, raw|Pork|109|20.9|0|2.2|0|4 oz=113
Pork tenderloin, roasted|Pork|143|26.2|0|3.5|0|3 oz=85
Pork chop, boneless, cooked|Pork|196|27.3|0|8.9|0|1 chop=150
Pork loin roast, cooked|Pork|199|27.1|0|9.2|0|3 oz=85
Ground pork, cooked|Pork|297|25.7|0|20.8|0|4 oz=113
Bacon, cooked|Pork|541|37|1.4|42|0|1 slice=8; 3 slices=24
Turkey bacon, cooked|Poultry|382|29.6|4.2|26.9|0|1 slice=8
Ham, deli sliced|Pork|145|18.5|1|7|0|1 slice=28; 2 oz=56
Pork sausage, cooked|Pork|333|19|1.4|27|0|1 link=68; 1 patty=27
Chicken sausage, cooked|Poultry|172|16.7|3.5|10.1|0|1 link=85
Pulled pork, no sauce|Pork|234|26.9|0|13.3|0|3 oz=85
Lamb leg, roasted, lean|Lamb|191|28.3|0|7.7|0|3 oz=85
Ground lamb, cooked|Lamb|283|24.8|0|19.7|0|4 oz=113
Salmon, Atlantic, farmed, raw|Fish & seafood|208|20.4|0|13.4|0|1 fillet=198; 4 oz=113
Salmon, Atlantic, farmed, cooked|Fish & seafood|206|22.1|0|12.4|0|1 fillet=154; 4 oz=113
Salmon, sockeye, cooked|Fish & seafood|169|25.4|0|6.7|0|1 fillet=154; 4 oz=113
Salmon, canned, drained|Fish & seafood|156|23.1|0|6.4|0|1 can=113; 3 oz=85
Smoked salmon (lox)|Fish & seafood|117|18.3|0|4.3|0|1 oz=28; 3 oz=85
Tuna, canned in water, drained|Fish & seafood|116|25.5|0|0.8|0|1 can (drained)=120; 3 oz=85
Tuna, canned in oil, drained|Fish & seafood|198|29.1|0|8.2|0|1 can (drained)=120; 3 oz=85
Tuna, yellowfin, raw|Fish & seafood|109|24.4|0|0.5|0|4 oz=113
Tuna steak, cooked|Fish & seafood|130|29.2|0|0.6|0|1 steak=150
Cod, cooked|Fish & seafood|105|22.8|0|0.9|0|1 fillet=180; 4 oz=113
Tilapia, cooked|Fish & seafood|128|26.2|0|2.7|0|1 fillet=87; 4 oz=113
Halibut, cooked|Fish & seafood|111|22.5|0|1.6|0|1/2 fillet=159; 4 oz=113
Sea bass, cooked|Fish & seafood|124|23.6|0|2.6|0|1 fillet=101
Trout, rainbow, cooked|Fish & seafood|168|23.8|0|7.4|0|1 fillet=71
Mackerel, cooked|Fish & seafood|262|23.9|0|17.8|0|1 fillet=88
Sardines, canned in oil, drained|Fish & seafood|208|24.6|0|11.5|0|1 can=92
Shrimp, raw|Fish & seafood|85|20.1|0|0.5|0|4 oz=113; 1 large=10
Shrimp, cooked|Fish & seafood|99|24|0.2|0.3|0|3 oz=85; 1 large=8
Scallops, cooked|Fish & seafood|111|20.5|5.4|0.8|0|3 oz=85
Crab, cooked|Fish & seafood|97|19.4|0|1.5|0|3 oz=85
Mussels, cooked|Fish & seafood|172|23.8|7.4|4.5|0|3 oz=85
Lobster, cooked|Fish & seafood|89|19|0|0.9|0|3 oz=85
Egg, whole, raw|Eggs|143|12.6|0.7|9.5|0|1 large egg=50; 1 medium egg=44; 1 extra large egg=56
Egg, whole, hard-boiled|Eggs|155|12.6|1.1|10.6|0|1 large egg=50
Egg, scrambled|Eggs|149|10|1.6|11|0|1 large egg=61; 2 eggs=122
Egg, fried|Eggs|196|13.6|0.8|14.8|0|1 large egg=46
Egg, poached|Eggs|143|12.5|0.7|9.9|0|1 large egg=50
Egg white, raw|Eggs|52|10.9|0.7|0.2|0|1 large white=33; 1 cup=243
Liquid egg whites|Eggs|48|10|0.7|0|0|3 tbsp=46; 1 cup=243
Egg yolk, raw|Eggs|322|15.9|3.6|26.5|0|1 yolk=17
Milk, whole|Dairy|61|3.2|4.8|3.3|0|1 cup=244; 1 tbsp=15
Milk, 2%|Dairy|50|3.3|4.8|2|0|1 cup=244
Milk, 1%|Dairy|42|3.4|5|1|0|1 cup=244
Milk, skim|Dairy|34|3.4|5|0.1|0|1 cup=245
Chocolate milk, low-fat|Dairy|62|3.2|10.4|1|0.8|1 cup=250
Greek yogurt, nonfat, plain|Dairy|59|10.2|3.6|0.4|0|1 container=170; 1 cup=245
Greek yogurt, 2%, plain|Dairy|73|9.9|3.9|1.9|0|1 container=170; 1 cup=245
Greek yogurt, whole milk, plain|Dairy|97|9|4|5|0|1 container=170; 1 cup=245
Yogurt, low-fat, plain|Dairy|63|5.3|7|1.6|0|1 cup=245
Yogurt, fruit, low-fat|Dairy|99|4|18.6|1.1|0|1 container=170
Skyr, plain|Dairy|63|11|4|0.2|0|1 container=150
Kefir, low-fat, plain|Dairy|41|3.8|4.5|1|0|1 cup=243
Cottage cheese, 2%|Dairy|84|11|4.3|2.3|0|1/2 cup=113; 1 cup=226
Cottage cheese, 4%|Dairy|98|11.1|3.4|4.3|0|1/2 cup=113; 1 cup=210
Cheddar cheese|Dairy|403|24.9|1.3|33.1|0|1 slice=28; 1 oz=28; 1 cup shredded=113
Mozzarella, part-skim|Dairy|254|24.3|2.8|15.9|0|1 oz=28; 1 stick=28
Mozzarella, fresh|Dairy|300|22.2|2.2|22.4|0|1 oz=28
Parmesan, grated|Dairy|431|38.5|4.1|28.6|0|1 tbsp=5; 1 oz=28
Feta cheese|Dairy|264|14.2|4.1|21.3|0|1 oz=28; 1/4 cup crumbled=38
Swiss cheese|Dairy|380|26.9|1.4|27.8|0|1 slice=28
American cheese, slice|Dairy|371|18.1|4.8|30.7|0|1 slice=21
Goat cheese, soft|Dairy|264|18.5|0|21.1|0|1 oz=28
Cream cheese|Dairy|342|6.2|4.1|34.2|0|1 tbsp=14.5; 2 tbsp=29
Ricotta, part-skim|Dairy|138|11.4|5.1|7.9|0|1/2 cup=124
Butter|Dairy|717|0.9|0.1|81.1|0|1 tbsp=14; 1 tsp=5
Heavy cream|Dairy|340|2.8|2.7|36|0|1 tbsp=15; 1 cup=238
Half and half|Dairy|131|3.1|4.3|11.5|0|1 tbsp=15; 1 cup=242
Sour cream|Dairy|198|2.4|4.6|19.4|0|1 tbsp=12; 2 tbsp=24
Ice cream, vanilla|Dairy|207|3.5|23.6|11|0.7|1/2 cup=66
Frozen yogurt|Dairy|127|3|21.6|3.6|0|1/2 cup=72
White rice, cooked|Grains|130|2.7|28.2|0.3|0.4|1 cup=158; 1/2 cup=79
White rice, uncooked|Grains|365|7.1|80|0.7|1.3|1/4 cup=46; 1/2 cup=93
Jasmine rice, cooked|Grains|129|2.9|28|0.2|0.4|1 cup=158
Basmati rice, cooked|Grains|121|3.5|25.2|0.4|0.4|1 cup=163
Brown rice, cooked|Grains|123|2.7|25.6|1|1.6|1 cup=195; 1/2 cup=98
Brown rice, uncooked|Grains|370|7.9|77.2|2.9|3.5|1/4 cup=46
Wild rice, cooked|Grains|101|4|21.3|0.3|1.8|1 cup=164
Oats, rolled, dry|Grains|379|13.2|67.7|6.5|10.1|1/2 cup=40; 1 cup=81
Oats, steel-cut, dry|Grains|379|13|67|6.5|10|1/4 cup=40
Oatmeal, cooked with water|Grains|71|2.5|12|1.5|1.7|1 cup=234
Oatmeal, cooked with milk|Grains|105|4.9|13.7|3.4|1.4|1 cup=240
Quinoa, cooked|Grains|120|4.4|21.3|1.9|2.8|1 cup=185; 1/2 cup=93
Quinoa, uncooked|Grains|368|14.1|64.2|6.1|7|1/4 cup=43
Pasta, cooked|Grains|158|5.8|30.9|0.9|1.8|1 cup=140; 2 cups=280
Pasta, dry|Grains|371|13|74.7|1.5|3.2|2 oz=56; 1 cup=91
Whole wheat pasta, cooked|Grains|149|6|30|1.7|3.9|1 cup=140
Egg noodles, cooked|Grains|138|4.5|25.2|2.1|1.2|1 cup=160
Rice noodles, cooked|Grains|108|1.8|24|0.2|1|1 cup=176
Couscous, cooked|Grains|112|3.8|23.2|0.2|1.4|1 cup=157
Bulgur, cooked|Grains|83|3.1|18.6|0.2|4.5|1 cup=182
Barley, pearled, cooked|Grains|123|2.3|28.2|0.4|3.8|1 cup=157
Buckwheat groats, cooked|Grains|92|3.4|19.9|0.6|2.7|1 cup=168
Polenta (cornmeal), cooked|Grains|70|1.6|15|0.3|1|1 cup=240
Cream of wheat, cooked|Grains|57|1.7|11.9|0.2|0.6|1 cup=251
Instant ramen noodles, dry|Grains|440|9.2|64.3|16.6|2.4|1 block=85
White bread|Bread & bakery|266|8.9|49|3.3|2.7|1 slice=25; 2 slices=50
Whole wheat bread|Bread & bakery|252|12.4|42.7|3.5|6|1 slice=32; 2 slices=64
Multigrain bread|Bread & bakery|265|13.4|43.3|4.2|7.4|1 slice=26
Sourdough bread|Bread & bakery|272|10.8|51.9|2.4|2.2|1 slice=50
Rye bread|Bread & bakery|259|8.5|48.3|3.3|5.8|1 slice=32
Bagel, plain|Bread & bakery|257|10|50.5|1.6|2.2|1 bagel=105
English muffin|Bread & bakery|227|8.9|44.2|1.7|3.5|1 muffin=57
Flour tortilla|Bread & bakery|306|8.2|49.4|8|3.5|1 medium (8 in)=49; 1 large (10 in)=72
Corn tortilla|Bread & bakery|218|5.7|44.6|2.9|6.3|1 tortilla=26
Whole wheat tortilla|Bread & bakery|300|9.7|45.5|8.6|7.4|1 medium (8 in)=45
Pita bread, white|Bread & bakery|275|9.1|55.7|1.2|2.2|1 pita=60
Naan|Bread & bakery|291|9.6|50.4|5.1|2.2|1 piece=90
Hamburger bun|Bread & bakery|279|9.3|50.1|4.3|2.3|1 bun=51
Hot dog bun|Bread & bakery|279|9.3|50.1|4.3|2.3|1 bun=43
Croissant|Bread & bakery|406|8.2|45.8|21|2.6|1 medium=57
Blueberry muffin|Bread & bakery|377|4.4|54.5|16.2|1.4|1 medium=113
Rice cake, plain|Bread & bakery|387|8.2|81.5|2.8|4.2|1 cake=9; 2 cakes=18
Saltine crackers|Bread & bakery|421|9.5|74|8.8|2.8|5 crackers=15
Graham crackers|Bread & bakery|430|6.7|76.8|10.6|3.4|1 sheet=14
Pancakes|Bread & bakery|227|6.4|28.3|9.7|0.9|1 pancake (6 in)=77; 3 pancakes=231
Waffle, frozen, toasted|Bread & bakery|273|6.6|41|9|2|1 waffle=35
Bread crumbs|Bread & bakery|395|13.4|71.9|5.3|4.5|1/4 cup=27
Granola|Cereal|471|10|64|20|7|1/2 cup=60; 1/4 cup=30
Corn flakes|Cereal|357|7.5|84|0.4|3.3|1 cup=28
Toasted oat cereal (O's)|Cereal|376|12.1|73.2|6.7|10|1 cup=28
Bran flakes|Cereal|321|10.7|80.6|2.3|13.7|1 cup=36
Muesli|Cereal|363|10|66|6|7|1/2 cup=55
Frosted shredded wheat|Cereal|356|8.3|83.1|1.8|9.8|1 cup=54
Black beans, cooked|Legumes|132|8.9|23.7|0.5|8.7|1 cup=172; 1/2 cup=86
Chickpeas, cooked|Legumes|164|8.9|27.4|2.6|7.6|1 cup=164; 1/2 cup=82
Lentils, cooked|Legumes|116|9|20.1|0.4|7.9|1 cup=198; 1/2 cup=99
Kidney beans, cooked|Legumes|127|8.7|22.8|0.5|6.4|1 cup=177
Pinto beans, cooked|Legumes|143|9|26.2|0.7|9|1 cup=171
Navy beans, cooked|Legumes|140|8.2|26|0.6|10.5|1 cup=182
Split peas, cooked|Legumes|118|8.3|21.1|0.4|8.3|1 cup=196
Refried beans, canned|Legumes|91|5.4|15.6|1.2|5.1|1/2 cup=121
Baked beans, canned|Legumes|94|4.8|21.1|0.4|4.1|1/2 cup=127
Edamame, shelled, cooked|Legumes|121|11.9|8.9|5.2|5.2|1 cup=155; 1/2 cup=78
Tofu, firm|Legumes|144|17.3|2.8|8.7|2.3|1/2 block=126; 3 oz=85
Tofu, extra firm|Legumes|91|10|2.6|5|1|3 oz=85
Tofu, silken|Legumes|55|4.8|2.9|2.7|0.1|1/2 cup=124
Tempeh|Legumes|192|20.3|7.6|10.8|4.8|3 oz=85; 1 cup=166
Hummus|Legumes|166|7.9|14.3|9.6|6|2 tbsp=30; 1/4 cup=62
Seitan|Legumes|370|75|14|1.9|0.6|3 oz=85
Almonds|Nuts & seeds|579|21.2|21.6|49.9|12.5|1 oz (23 almonds)=28; 1/4 cup=36
Peanuts, dry roasted|Nuts & seeds|585|24.4|21.3|49.7|8|1 oz=28; 1/4 cup=37
Peanut butter, smooth|Nuts & seeds|588|25.1|20|50|6|1 tbsp=16; 2 tbsp=32
Peanut butter, powdered|Nuts & seeds|413|50|33|12.5|8.3|2 tbsp=12
Almond butter|Nuts & seeds|614|21|18.8|55.5|10.3|1 tbsp=16; 2 tbsp=32
Cashews|Nuts & seeds|553|18.2|30.2|43.9|3.3|1 oz=28
Walnuts|Nuts & seeds|654|15.2|13.7|65.2|6.7|1 oz (14 halves)=28; 1/4 cup=30
Pistachios|Nuts & seeds|560|20.2|27.2|45.3|10.6|1 oz (49 nuts)=28
Pecans|Nuts & seeds|691|9.2|13.9|72|9.6|1 oz=28
Macadamia nuts|Nuts & seeds|718|7.9|13.8|75.8|8.6|1 oz=28
Brazil nuts|Nuts & seeds|659|14.3|11.7|67.1|7.5|1 nut=5; 1 oz=28
Mixed nuts, roasted|Nuts & seeds|607|20|21|54|7|1 oz=28; 1/4 cup=34
Trail mix|Nuts & seeds|462|13.8|44.9|29.4|5|1/4 cup=38
Chia seeds|Nuts & seeds|486|16.5|42.1|30.7|34.4|1 tbsp=12; 2 tbsp=24
Flaxseed, ground|Nuts & seeds|534|18.3|28.9|42.2|27.3|1 tbsp=7
Sunflower seeds|Nuts & seeds|584|20.8|20|51.5|8.6|1 oz=28
Pumpkin seeds|Nuts & seeds|559|30.2|10.7|49|6|1 oz=28
Hemp seeds|Nuts & seeds|553|31.6|8.7|48.8|4|3 tbsp=30
Coconut, shredded, unsweetened|Nuts & seeds|660|6.9|23.7|64.5|16.3|2 tbsp=10
Banana|Fruit|89|1.1|22.8|0.3|2.6|1 medium=118; 1 large=136; 1 small=101
Apple|Fruit|52|0.3|13.8|0.2|2.4|1 medium=182; 1 small=149; 1 cup sliced=109
Orange|Fruit|47|0.9|11.8|0.1|2.4|1 medium=131
Clementine|Fruit|47|0.9|12|0.2|1.7|1 fruit=74
Strawberries|Fruit|32|0.7|7.7|0.3|2|1 cup=152; 1 medium berry=12
Blueberries|Fruit|57|0.7|14.5|0.3|2.4|1 cup=148; 1/2 cup=74
Raspberries|Fruit|52|1.2|11.9|0.7|6.5|1 cup=123
Blackberries|Fruit|43|1.4|9.6|0.5|5.3|1 cup=144
Mixed berries, frozen|Fruit|48|0.7|11.5|0.3|3.5|1 cup=140
Grapes|Fruit|69|0.7|18.1|0.2|0.9|1 cup=151; 10 grapes=49
Mango|Fruit|60|0.8|15|0.4|1.6|1 cup sliced=165; 1 mango=336
Pineapple|Fruit|50|0.5|13.1|0.1|1.4|1 cup chunks=165
Watermelon|Fruit|30|0.6|7.6|0.2|0.4|1 cup diced=152; 1 wedge=286
Cantaloupe|Fruit|34|0.8|8.2|0.2|0.9|1 cup cubed=160
Honeydew melon|Fruit|36|0.5|9.1|0.1|0.8|1 cup cubed=170
Pear|Fruit|57|0.4|15.2|0.1|3.1|1 medium=178
Peach|Fruit|39|0.9|9.5|0.3|1.5|1 medium=150
Nectarine|Fruit|44|1.1|10.6|0.3|1.7|1 medium=142
Plum|Fruit|46|0.7|11.4|0.3|1.4|1 plum=66
Kiwi|Fruit|61|1.1|14.7|0.5|3|1 kiwi=69
Cherries, sweet|Fruit|63|1.1|16|0.2|2.1|1 cup=154
Grapefruit|Fruit|42|0.8|10.7|0.1|1.6|1/2 fruit=123
Avocado|Fruit|160|2|8.5|14.7|6.7|1 avocado=150; 1/2 avocado=75; 1/4 avocado=38
Lemon|Fruit|29|1.1|9.3|0.3|2.8|1 lemon=58
Lime|Fruit|30|0.7|10.5|0.2|2.8|1 lime=67
Papaya|Fruit|43|0.5|10.8|0.3|1.7|1 cup=145
Pomegranate arils|Fruit|83|1.7|18.7|1.2|4|1/2 cup=87
Applesauce, unsweetened|Fruit|42|0.2|11.3|0.1|1.1|1/2 cup=122; 1 cup=244
Dates, Medjool|Fruit|277|1.8|75|0.2|6.7|1 date=24
Raisins|Fruit|299|3.1|79.2|0.5|3.7|1 small box=43; 1/4 cup=41
Dried cranberries, sweetened|Fruit|308|0.2|82.4|1.1|5.3|1/4 cup=40
Dried apricots|Fruit|241|3.4|62.6|0.5|7.3|1/4 cup=33
Prunes|Fruit|240|2.2|63.9|0.4|7.1|1 prune=10; 1/4 cup=44
Broccoli, raw|Vegetables|34|2.8|6.6|0.4|2.6|1 cup chopped=91
Broccoli, cooked|Vegetables|35|2.4|7.2|0.4|3.3|1 cup=156; 1/2 cup=78
Spinach, raw|Vegetables|23|2.9|3.6|0.4|2.2|1 cup=30; 2 cups=60
Spinach, cooked|Vegetables|23|3|3.8|0.3|2.4|1 cup=180
Kale, raw|Vegetables|35|2.9|4.4|1.5|4.1|1 cup chopped=21
Kale, cooked|Vegetables|36|2.5|5.6|1.2|2.5|1 cup=118
Romaine lettuce|Vegetables|17|1.2|3.3|0.3|2.1|1 cup shredded=47
Mixed salad greens|Vegetables|17|1.5|3|0.3|2|1 cup=30; 2 cups=60
Iceberg lettuce|Vegetables|14|0.9|3|0.1|1.2|1 cup shredded=72
Arugula|Vegetables|25|2.6|3.7|0.7|1.6|1 cup=20
Tomato, raw|Vegetables|18|0.9|3.9|0.2|1.2|1 medium=123; 1 cherry tomato=17; 1 cup cherry tomatoes=149
Cucumber|Vegetables|15|0.7|3.6|0.1|0.5|1 cup sliced=104; 1 cucumber=301
Carrots, raw|Vegetables|41|0.9|9.6|0.2|2.8|1 medium=61; 1 cup chopped=128; 1 baby carrot=10
Carrots, cooked|Vegetables|35|0.8|8.2|0.2|3|1 cup=156
Bell pepper, red, raw|Vegetables|31|1|6|0.3|2.1|1 medium=119; 1 cup chopped=149
Bell pepper, green, raw|Vegetables|20|0.9|4.6|0.2|1.7|1 medium=119
Onion, raw|Vegetables|40|1.1|9.3|0.1|1.7|1 medium=110; 1 cup chopped=160
Onion, sauteed|Vegetables|132|1|7.9|10.8|1.7|1/4 cup=22
Green onion|Vegetables|32|1.8|7.3|0.2|2.6|1 tbsp chopped=6
Garlic|Vegetables|149|6.4|33.1|0.5|2.1|1 clove=3
Mushrooms, white, raw|Vegetables|22|3.1|3.3|0.3|1|1 cup sliced=70
Mushrooms, cooked|Vegetables|28|2.2|5.3|0.5|2.2|1 cup=156
Zucchini, raw|Vegetables|17|1.2|3.1|0.3|1|1 medium=196; 1 cup sliced=113
Zucchini, cooked|Vegetables|15|1.1|2.7|0.4|1|1 cup=180
Asparagus, cooked|Vegetables|22|2.4|4.1|0.2|2|6 spears=90; 1 cup=180
Green beans, raw|Vegetables|31|1.8|7|0.2|2.7|1 cup=100
Green beans, cooked|Vegetables|35|1.9|7.9|0.3|3.2|1 cup=125
Cauliflower, raw|Vegetables|25|1.9|5|0.3|2|1 cup=107
Cauliflower, cooked|Vegetables|23|1.8|4.1|0.5|2.3|1 cup=124
Brussels sprouts, cooked|Vegetables|36|2.6|7.1|0.5|2.6|1 cup=156
Cabbage, raw|Vegetables|25|1.3|5.8|0.1|2.5|1 cup shredded=89
Bok choy, cooked|Vegetables|12|1.6|1.8|0.2|1|1 cup=170
Celery|Vegetables|16|0.7|3|0.2|1.6|1 stalk=40; 1 cup chopped=101
Corn, sweet, cooked|Vegetables|96|3.4|21|1.5|2.4|1 ear=103; 1 cup=164
Peas, green, cooked|Vegetables|84|5.4|15.6|0.2|5.5|1 cup=160; 1/2 cup=80
Snap peas, raw|Vegetables|42|2.8|7.6|0.2|2.6|1 cup=98
Mixed vegetables, frozen, cooked|Vegetables|65|2.9|13|0.2|4.4|1 cup=182
Eggplant, cooked|Vegetables|35|0.8|8.7|0.2|2.5|1 cup=99
Butternut squash, cooked|Vegetables|40|0.9|10.5|0.1|3.2|1 cup=205
Spaghetti squash, cooked|Vegetables|27|0.7|6.5|0.3|1.4|1 cup=155
Pumpkin, canned|Vegetables|34|1.1|8.1|0.3|2.9|1/2 cup=122
Beets, cooked|Vegetables|44|1.7|10|0.2|2|1 cup=170
Radishes|Vegetables|16|0.7|3.4|0.1|1.6|1 cup=116
Okra, cooked|Vegetables|22|1.9|4.5|0.2|2.5|1 cup=160
Jalapeno pepper|Vegetables|29|0.9|6.5|0.4|2.8|1 pepper=14
Sauerkraut|Vegetables|19|0.9|4.3|0.1|2.9|1/4 cup=35
Pickles, dill|Vegetables|11|0.3|2.3|0.2|1|1 spear=35
Olives, black|Vegetables|115|0.8|6.3|10.7|3.2|5 large=22
Potato, raw|Potatoes|77|2|17.5|0.1|2.1|1 medium=213; 1 small=170
Potato, baked (with skin)|Potatoes|93|2.5|21.2|0.1|2.2|1 medium=173; 1 large=299
Potato, boiled|Potatoes|87|1.9|20.1|0.1|1.8|1 cup diced=156; 1 medium=167
Red potatoes, roasted|Potatoes|112|2.3|18.5|3.6|2|1 cup=150
Mashed potatoes|Potatoes|113|1.9|16.9|4.2|1.5|1 cup=210; 1/2 cup=105
Sweet potato, raw|Potatoes|86|1.6|20.1|0.1|3|1 medium=130
Sweet potato, baked|Potatoes|90|2|20.7|0.2|3.3|1 medium=114; 1 cup=200
French fries|Potatoes|312|3.4|41.4|14.7|3.8|medium serving=117; small serving=71
Hash browns|Potatoes|265|3.1|35|12.5|3.2|1 patty=58
Olive oil|Fats & oils|884|0|0|100|0|1 tbsp=13.5; 1 tsp=4.5
Extra virgin olive oil|Fats & oils|884|0|0|100|0|1 tbsp=13.5; 1 tsp=4.5
Coconut oil|Fats & oils|892|0|0|99.1|0|1 tbsp=13.6; 1 tsp=4.5
Avocado oil|Fats & oils|884|0|0|100|0|1 tbsp=14
Canola oil|Fats & oils|884|0|0|100|0|1 tbsp=14
Ghee|Fats & oils|876|0.3|0|99.5|0|1 tbsp=13
Mayonnaise|Fats & oils|680|1|0.6|74.9|0|1 tbsp=14
Mayonnaise, light|Fats & oils|324|0.9|9.2|32.4|0|1 tbsp=15
Whey protein powder|Supplements|400|80|10|5|0|1 scoop=30; 2 scoops=60
Whey protein isolate|Supplements|370|90|1.7|1|0|1 scoop=28
Casein protein powder|Supplements|364|73|9|3|0|1 scoop=33
Plant protein powder|Supplements|394|64|18|7.6|3|1 scoop=33
Collagen peptides|Supplements|364|90|0|0|0|1 scoop=11
Creatine monohydrate|Supplements|0|0|0|0|0|1 scoop=5
Mass gainer powder|Supplements|380|15|73|3|1|1 scoop=165
Protein bar|Supplements|333|33|37|12|8|1 bar=60
Dark chocolate, 70-85%|Snacks & sweets|598|7.8|45.9|42.6|10.9|1 oz=28; 1 square=10
Milk chocolate|Snacks & sweets|535|7.7|59.4|29.7|3.4|1 bar=43
Potato chips|Snacks & sweets|536|7|52.9|34.6|4.4|1 oz=28; 1 small bag=28
Tortilla chips|Snacks & sweets|489|7|63.4|23.6|4.5|1 oz=28
Popcorn, air-popped|Snacks & sweets|387|12.9|77.8|4.5|14.5|1 cup=8; 3 cups=24
Popcorn, microwave, butter|Snacks & sweets|535|7.5|54.7|31.6|9.9|1 cup=11
Pretzels|Snacks & sweets|380|10.3|79.8|2.6|2.9|1 oz=28
Granola bar|Snacks & sweets|471|10.1|64.4|19.8|5.3|1 bar=24
Chocolate chip cookie|Snacks & sweets|488|5.4|64.3|24.5|2.4|1 cookie=16
Glazed donut|Snacks & sweets|421|6.4|49.4|22.9|1.5|1 donut=60
Brownie|Snacks & sweets|466|6.2|50.2|29.1|2.4|1 piece=56
Gummy candy|Snacks & sweets|343|6.9|77|0|0|10 pieces=22
Honey|Snacks & sweets|304|0.3|82.4|0|0.2|1 tbsp=21; 1 tsp=7
Maple syrup|Snacks & sweets|260|0|67|0.1|0|1 tbsp=20
Sugar, white|Snacks & sweets|387|0|100|0|0|1 tsp=4.2; 1 tbsp=12.6
Jam|Snacks & sweets|250|0.4|60|0.1|1|1 tbsp=20
Nutella-style hazelnut spread|Snacks & sweets|539|6.3|57.5|30.9|3.4|1 tbsp=19; 2 tbsp=37
Ketchup|Condiments|101|1|27.4|0.1|0.3|1 tbsp=17
Mustard, yellow|Condiments|60|3.7|5.8|3.3|4|1 tsp=5
Soy sauce|Condiments|53|8.1|4.9|0.6|0.8|1 tbsp=16
BBQ sauce|Condiments|172|0.8|40.8|0.6|0.9|2 tbsp=36
Ranch dressing|Condiments|430|1.3|5.9|44.5|0|2 tbsp=30
Italian dressing|Condiments|240|0.4|11.8|21.1|0|2 tbsp=29
Balsamic vinegar|Condiments|88|0.5|17|0|0|1 tbsp=16
Hot sauce|Condiments|11|0.5|1.8|0.4|0.3|1 tsp=5
Sriracha|Condiments|93|1.9|19|0.9|2.2|1 tsp=6
Teriyaki sauce|Condiments|89|5.9|15.6|0|0.1|1 tbsp=18
Marinara sauce|Condiments|50|1.4|8.1|1.5|1.9|1/2 cup=132
Pesto|Condiments|418|5|5.6|42.5|1.4|1 tbsp=16
Salsa|Condiments|36|1.5|7|0.2|1.9|2 tbsp=32; 1/4 cup=65
Guacamole|Condiments|155|2|8.6|14.7|6.5|2 tbsp=30
Tahini|Condiments|595|17|21|53.8|9.3|1 tbsp=15
Orange juice|Beverages|45|0.7|10.4|0.2|0.2|1 cup=248
Apple juice|Beverages|46|0.1|11.3|0.1|0.2|1 cup=248
Coffee, black|Beverages|1|0.1|0|0|0|1 cup=237
Latte, whole milk|Beverages|56|3|4.6|2.9|0|1 grande (16 oz)=473
Cola|Beverages|42|0|10.6|0|0|1 can (12 oz)=368
Sports drink|Beverages|26|0|6.4|0|0|1 bottle (20 oz)=591
Beer, regular|Beverages|43|0.5|3.6|0|0|1 bottle (12 oz)=356
Beer, light|Beverages|29|0.2|1.6|0|0|1 bottle (12 oz)=354
Wine, red|Beverages|85|0.1|2.6|0|0|1 glass (5 oz)=147
Almond milk, unsweetened|Beverages|15|0.6|0.3|1.2|0.2|1 cup=240
Oat milk|Beverages|48|0.8|6.6|2.1|0.8|1 cup=240
Soy milk, unsweetened|Beverages|33|2.9|1.7|1.6|0.4|1 cup=243
Coconut water|Beverages|19|0.7|3.7|0.2|1.1|1 cup=240
Pizza, cheese|Prepared|266|11.4|33.3|9.7|2.3|1 slice=107
Pizza, pepperoni|Prepared|298|12.2|34.6|12|2.5|1 slice=111
Chicken nuggets|Prepared|296|15.3|16.5|18.8|1|6 pieces=96
Hamburger, plain|Prepared|265|13.4|30.3|9.8|1.2|1 burger=110
Burrito, bean and cheese|Prepared|214|8.4|29.1|7.2|3.4|1 burrito=200
California roll|Prepared|143|3.9|27|2.4|1.3|1 piece=30; 8 pieces=240
Fried rice|Prepared|168|6.3|21.1|6.2|1|1 cup=137
Macaroni and cheese|Prepared|164|7|18.8|6.6|1|1 cup=200
Chicken noodle soup|Prepared|31|1.6|3.8|1|0.3|1 cup=248
Chili con carne with beans|Prepared|106|8.3|9.7|3.8|3.9|1 cup=253
Caesar salad, no chicken|Prepared|190|4.4|8.4|15.9|1.8|1 cup=100
Spaghetti with meat sauce|Prepared|149|7.8|17.5|5.2|1.8|1 cup=250
`;

const slug = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
const seen = new Set();
const foods = ROWS.trim()
  .split('\n')
  .map((line) => {
    const [name, category, kcal, p, c, f, fiber, portions] = line.split('|');
    let id = `usda-${slug(name)}`;
    while (seen.has(id)) id += '-2';
    seen.add(id);
    const n = (x) => Math.round(Number(x) * 10) / 10;
    return {
      id,
      name,
      category,
      per100: { kcal: n(kcal), proteinG: n(p), carbsG: n(c), fatG: n(f), fiberG: n(fiber) },
      portions: (portions ?? '')
        .split(';')
        .map((x) => x.trim())
        .filter(Boolean)
        .map((x) => {
          const i = x.lastIndexOf('=');
          return { label: x.slice(0, i).trim(), grams: Number(x.slice(i + 1)) };
        }),
    };
  });

for (const f of foods) {
  for (const [k, v] of Object.entries(f.per100)) if (!Number.isFinite(v)) throw new Error(`${f.name}: bad ${k}`);
  for (const p of f.portions) if (!(p.grams > 0)) throw new Error(`${f.name}: bad portion ${p.label}`);
}

const out = join(dirname(fileURLToPath(import.meta.url)), '..', 'src/data/food/common-foods.json');
writeFileSync(out, JSON.stringify(foods) + '\n');
console.log(`wrote ${foods.length} foods → ${out}`);
