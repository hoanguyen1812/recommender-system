# Golden diff

Generated 2026-12-09T06:06:19Z. Before: `D:\Projects\recommender-system\web\src\test\golden`. After: `D:\Projects\recommender-system\data\parity\after`.

| | API answers | Preview recipes |
|---|---|---|
| Compared | 559 | 728 |
| Changed | 114 | 85 |
| Changed values | 197 | 95 |
| Unexplained | 0 | 0 |

## Changes by rule

| Rule | What it does | Changed values |
|---|---|---|
| I2 | Encoding leftovers removed from an ingredient name | 3 |
| I3 | Punctuation variants merged | 2 |
| I4 | Spacing variants merged | 32 |
| I5 | Broken singular form repaired | 8 |
| T2 | Unicode and non-breaking spaces normalised | 2 |
| T4 | ®, ™ and © removed | 238 |
| T6 | Spaces trimmed and collapsed | 2 |
| T7 | Space before punctuation removed | 3 |
| T9 | Spaced ellipsis joined | 1 |
| T10 | Doubled small word removed | 6 |

## Unexplained changes (possible bugs)

None. Every changed value is explained by a cleaning rule.

## API answers

| Item | Path | Before | After | Why |
|---|---|---|---|---|
| constraints:top_rated:none | `.body.items[13].recipe.name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| constraints:top_rated:none | `.body.items[14].recipe.name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| constraints:top_rated:protein-mains | `.body.items[2].recipe.name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| fridge:0:defaults | `.body.buckets.shoppingNeeded[3].recipe.name` | Banana and Nutella® French Toast | Banana and Nutella French Toast | text cleaning: T4 |
| fridge:0:fewest-missing | `.body.buckets.almostThere[22].matched[0].name` | non-fat milk | nonfat milk | ingredient name: I4 |
| fridge:0:fewest-missing | `.body.buckets.almostThere[22].reasons` | [Your milk works for non-fat milk.] | [Your milk works for nonfat milk.] | ingredient name: I4 |
| fridge:0:fewest-missing | `.body.buckets.almostThere[45].recipe.name` | Caramel Flans from EAGLE BRAND® | Caramel Flans from EAGLE BRAND | text cleaning: T4 |
| fridge:0:fewest-missing | `.body.buckets.shoppingNeeded[14].recipe.name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| fridge:0:fewest-missing | `.body.buckets.shoppingNeeded[27].recipe.name` | BUSH'S® Savory Stewed Tomatoes | BUSH'S Savory Stewed Tomatoes | text cleaning: T4 |
| fridge:0:fewest-missing | `.body.buckets.shoppingNeeded[39].recipe.name` | Banana and Nutella® French Toast | Banana and Nutella French Toast | text cleaning: T4 |
| fridge:0:main-only-quickest | `.body.buckets.shoppingNeeded[13].missing` | [italian seasoned breadcrumb] | [italian seasoned bread crumb] | ingredient name: I4 |
| fridge:0:top-rated-exclude | `.body.buckets.almostThere[18].matched[0].name` | non-fat milk | nonfat milk | ingredient name: I4 |
| fridge:0:top-rated-exclude | `.body.buckets.almostThere[18].reasons` | [Your milk works for non-fat milk.] | [Your milk works for nonfat milk.] | ingredient name: I4 |
| fridge:0:top-rated-exclude | `.body.buckets.shoppingNeeded[2].recipe.name` | Banana and Nutella® French Toast | Banana and Nutella French Toast | text cleaning: T4 |
| fridge:0:top-rated-exclude | `.body.buckets.shoppingNeeded[16].recipe.name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| fridge:0:vegetarian-30min | `.body.buckets.shoppingNeeded[0].recipe.name` | Banana and Nutella® French Toast | Banana and Nutella French Toast | text cleaning: T4 |
| fridge:0:vegetarian-30min | `.body.buckets.shoppingNeeded[5].recipe.name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| fridge:0:vegetarian-30min | `.body.buckets.shoppingNeeded[9].missing` | [lowfat vanilla yogurt] | [low fat vanilla yogurt] | ingredient name: I4 |
| fridge:1:fewest-missing | `.body.buckets.shoppingNeeded[38].recipe.name` | BUSH'S® Savory Stewed Tomatoes | BUSH'S Savory Stewed Tomatoes | text cleaning: T4 |
| fridge:1:top-rated-exclude | `.body.buckets.shoppingNeeded[1].recipe.name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| fridge:2:fewest-missing | `.body.buckets.almostThere[44].recipe.name` | BUSH'S® Savory Stewed Tomatoes | BUSH'S Savory Stewed Tomatoes | text cleaning: T4 |
| fridge:2:top-rated-exclude | `.body.buckets.shoppingNeeded[14].missing` | [cole slaw mix] | [coleslaw mix] | ingredient name: I4 |
| fridge:2:top-rated-exclude | `.body.buckets.shoppingNeeded[14].reasons` | [You need 4 more ingredients: cole slaw mix, hummus, fresh jalapeno and 1 more.] | [You need 4 more ingredients: coleslaw mix, hummus, fresh jalapeno and 1 more.] | ingredient name: I4 |
| fridge:3:fewest-missing | `.body.buckets.almostThere[28].recipe.name` | Boursin® Cheese Mashed Potatoes | Boursin Cheese Mashed Potatoes | text cleaning: T4 |
| fridge:3:fewest-missing | `.body.buckets.shoppingNeeded[16].recipe.name` | BUSH'S® Savory Stewed Tomatoes | BUSH'S Savory Stewed Tomatoes | text cleaning: T4 |
| fridge:3:top-rated-exclude | `.body.buckets.almostThere[7].recipe.name` | Boursin® Cheese Mashed Potatoes | Boursin Cheese Mashed Potatoes | text cleaning: T4 |
| fridge:3:top-rated-exclude | `.body.buckets.shoppingNeeded[5].recipe.name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| fridge:3:vegetarian-30min | `.body.buckets.almostThere[0].recipe.name` | Boursin® Cheese Mashed Potatoes | Boursin Cheese Mashed Potatoes | text cleaning: T4 |
| fridge:4:main-only-quickest | `.body.buckets.shoppingNeeded[8].missing` | [italian seasoned breadcrumb] | [italian seasoned bread crumb] | ingredient name: I4 |
| fridge:5:defaults | `.body.buckets.almostThere[18].matched[0].name` | non-fat milk | nonfat milk | ingredient name: I4 |
| fridge:5:defaults | `.body.buckets.almostThere[18].reasons` | [Your milk works for non-fat milk.] | [Your milk works for nonfat milk.] | ingredient name: I4 |
| fridge:5:defaults | `.body.buckets.shoppingNeeded[9].missing` | [lowfat vanilla yogurt] | [low fat vanilla yogurt] | ingredient name: I4 |
| fridge:5:defaults | `.body.buckets.shoppingNeeded[16].recipe.name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| fridge:5:fewest-missing | `.body.buckets.almostThere[12].matched[0].name` | non-fat milk | nonfat milk | ingredient name: I4 |
| fridge:5:fewest-missing | `.body.buckets.almostThere[12].reasons` | [Your milk works for non-fat milk.] | [Your milk works for nonfat milk.] | ingredient name: I4 |
| fridge:5:fewest-missing | `.body.buckets.almostThere[29].recipe.name` | Caramel Flans from EAGLE BRAND® | Caramel Flans from EAGLE BRAND | text cleaning: T4 |
| fridge:5:fewest-missing | `.body.buckets.shoppingNeeded[4].recipe.name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| fridge:5:main-only-quickest | `.body.buckets.shoppingNeeded[5].missing` | [italian seasoned breadcrumb] | [italian seasoned bread crumb] | ingredient name: I4 |
| fridge:5:max-missing-1 | `.body.buckets.almostThere[12].matched[0].name` | non-fat milk | nonfat milk | ingredient name: I4 |
| fridge:5:max-missing-1 | `.body.buckets.almostThere[12].reasons` | [Your milk works for non-fat milk.] | [Your milk works for nonfat milk.] | ingredient name: I4 |
| fridge:5:max-missing-2 | `.body.buckets.almostThere[18].matched[0].name` | non-fat milk | nonfat milk | ingredient name: I4 |
| fridge:5:max-missing-2 | `.body.buckets.almostThere[18].reasons` | [Your milk works for non-fat milk.] | [Your milk works for nonfat milk.] | ingredient name: I4 |
| fridge:5:top-rated-exclude | `.body.buckets.almostThere[13].matched[0].name` | non-fat milk | nonfat milk | ingredient name: I4 |
| fridge:5:top-rated-exclude | `.body.buckets.almostThere[13].reasons` | [Your milk works for non-fat milk.] | [Your milk works for nonfat milk.] | ingredient name: I4 |
| fridge:5:top-rated-exclude | `.body.buckets.shoppingNeeded[5].missing` | [lowfat vanilla yogurt] | [low fat vanilla yogurt] | ingredient name: I4 |
| fridge:5:top-rated-exclude | `.body.buckets.shoppingNeeded[12].recipe.name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| fridge:5:vegetarian-30min | `.body.buckets.shoppingNeeded[2].missing` | [lowfat vanilla yogurt] | [low fat vanilla yogurt] | ingredient name: I4 |
| fridge:5:vegetarian-30min | `.body.buckets.shoppingNeeded[4].recipe.name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| fridge:5:vegetarian-30min | `.body.buckets.shoppingNeeded[18].recipe.name` | Banana and Nutella® French Toast | Banana and Nutella French Toast | text cleaning: T4 |
| fridge:6:fewest-missing | `.body.buckets.shoppingNeeded[30].recipe.name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| fridge:6:top-rated-exclude | `.body.buckets.shoppingNeeded[3].recipe.name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| fridge:7:fewest-missing | `.body.buckets.shoppingNeeded[21].missing` | [molass] | [molasses] | ingredient name: I5 |
| fridge:7:fewest-missing | `.body.buckets.shoppingNeeded[21].reasons` | [You need 5 more ingredients: molass, onion, picante sauce and 2 more.] | [You need 5 more ingredients: molasses, onion, picante sauce and 2 more.] | ingredient name: I5 |
| fridge:8:defaults | `.body.buckets.shoppingNeeded[19].recipe.name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| fridge:8:fewest-missing | `.body.buckets.almostThere[38].recipe.name` | Caramel Flans from EAGLE BRAND® | Caramel Flans from EAGLE BRAND | text cleaning: T4 |
| fridge:8:fewest-missing | `.body.buckets.shoppingNeeded[4].recipe.name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| fridge:8:fewest-missing | `.body.buckets.shoppingNeeded[18].recipe.name` | BUSH'S® Savory Stewed Tomatoes | BUSH'S Savory Stewed Tomatoes | text cleaning: T4 |
| fridge:8:top-rated-exclude | `.body.buckets.shoppingNeeded[4].recipe.name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| fridge:8:top-rated-exclude | `.body.buckets.shoppingNeeded[14].missing` | [cole slaw mix] | [coleslaw mix] | ingredient name: I4 |
| fridge:8:top-rated-exclude | `.body.buckets.shoppingNeeded[14].reasons` | [You need 4 more ingredients: cole slaw mix, hummus, fresh jalapeno and 1 more.] | [You need 4 more ingredients: coleslaw mix, hummus, fresh jalapeno and 1 more.] | ingredient name: I4 |
| fridge:8:vegetarian-30min | `.body.buckets.shoppingNeeded[3].recipe.name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| pantry:random:0:none | `.body.items[11].missingIngredients` | [jell-ou00ae mix] | [jell-o mix] | ingredient name: I2 |
| pantry:random:0:quick-light | `.body.items[6].recipe.name` | Boursin® Cheese Mashed Potatoes | Boursin Cheese Mashed Potatoes | text cleaning: T4 |
| pantry:random:1:none | `.body.items[4].recipe.name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| pantry:random:1:protein-mains | `.body.items[1].missingIngredients` | [italian seasoned breadcrumb] | [italian seasoned bread crumb] | ingredient name: I4 |
| pantry:random:1:protein-mains | `.body.items[3].recipe.name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| pantry:random:1:quick-light | `.body.items[5].missingIngredients` | [italian seasoned breadcrumb] | [italian seasoned bread crumb] | ingredient name: I4 |
| pantry:random:1:quick-light | `.body.items[9].recipe.name` | Boursin® Cheese Mashed Potatoes | Boursin Cheese Mashed Potatoes | text cleaning: T4 |
| pantry:top_rated:0:none | `.body.items[13].recipe.name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| pantry:top_rated:0:none | `.body.items[14].recipe.name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| pantry:top_rated:0:protein-mains | `.body.items[2].recipe.name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| pantry:top_rated:1:none | `.body.items[13].recipe.name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| pantry:top_rated:1:none | `.body.items[14].recipe.name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| pantry:top_rated:1:protein-mains | `.body.items[2].recipe.name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipe:2072 | `.body.description` | Like Kahlua® liqueur but with an Italian kick from e… | Like Kahlua liqueur but with an Italian kick from e… | text cleaning: T4 |
| recipe:2072 | `.body.name` | Allie's Espresso Kahlua® Liqueur | Allie's Espresso Kahlua Liqueur | text cleaning: T4 |
| recipe:2072:250g | `.body.description` | Like Kahlua® liqueur but with an Italian kick from e… | Like Kahlua liqueur but with an Italian kick from e… | text cleaning: T4 |
| recipe:2072:250g | `.body.name` | Allie's Espresso Kahlua® Liqueur | Allie's Espresso Kahlua Liqueur | text cleaning: T4 |
| recipe:278 | `.body.description` | … in my house who love their 3 Musketeers®. It is a quick and easy dessert that looks and tastes fantastic. It's also flexible. You can make numerous substitutions such as Cool Whip® for whipping cream for a sweeter trifle… | … in my house who love their 3 Musketeers. It is a quick and easy dessert that looks and tastes fantastic. It's also flexible. You can make numerous substitutions such as Cool Whip for whipping cream for a sweeter trifle… | text cleaning: T4 |
| recipe:278 | `.body.name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipe:278:250g | `.body.description` | … in my house who love their 3 Musketeers®. It is a quick and easy dessert that looks and tastes fantastic. It's also flexible. You can make numerous substitutions such as Cool Whip® for whipping cream for a sweeter trifle… | … in my house who love their 3 Musketeers. It is a quick and easy dessert that looks and tastes fantastic. It's also flexible. You can make numerous substitutions such as Cool Whip for whipping cream for a sweeter trifle… | text cleaning: T4 |
| recipe:278:250g | `.body.name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipe:287 | `.body.name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipe:287:250g | `.body.name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipe:33845 | `.body.name` | BUSH'S® Savory Stewed Tomatoes | BUSH'S Savory Stewed Tomatoes | text cleaning: T4 |
| recipe:33845:250g | `.body.name` | BUSH'S® Savory Stewed Tomatoes | BUSH'S Savory Stewed Tomatoes | text cleaning: T4 |
| recipes:3:duration: | `.body.items[3].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes:3:duration: | `.body.items[9].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:3:duration:Dessert | `.body.items[1].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes:3:duration:Main | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:3:name: | `.body.items[7].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes:3:name: | `.body.items[9].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:3:name:Dessert | `.body.items[2].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes:3:name:Main | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:3:rating: | `.body.items[8].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes:3:rating: | `.body.items[9].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:3:rating:Dessert | `.body.items[2].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes:3:rating:Main | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:3:relevance: | `.body.items[0].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes:3:relevance: | `.body.items[4].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:3:relevance:Dessert | `.body.items[0].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes:3:relevance:Main | `.body.items[1].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes::duration:Dessert | `.body.items[4].name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| recipes::duration:Dessert | `.body.items[24].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes::duration:Dessert | `.body.items[34].name` | Caramel Flans from EAGLE BRAND® | Caramel Flans from EAGLE BRAND | text cleaning: T4 |
| recipes::duration:Drink | `.body.items[25].name` | Almond Joy® Cocktail | Almond Joy Cocktail | text cleaning: T4 |
| recipes::duration:Drink | `.body.items[34].name` | Baileys® Iced Coffee | Baileys Iced Coffee | text cleaning: T4 |
| recipes::duration:Drink | `.body.items[36].name` | Banana Berry Smoothie with Truvia® Natural Sweetener | Banana Berry Smoothie with Truvia Natural Sweetener | text cleaning: T4 |
| recipes::duration:Main | `.body.items[36].name` | Old Bay® Grilled Lime Tuna Steak | Old Bay Grilled Lime Tuna Steak | text cleaning: T4 |
| recipes::name: | `.body.items[16].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes::name: | `.body.items[18].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes::name:Dessert | `.body.items[2].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes::name:Dessert | `.body.items[11].name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| recipes::name:Dessert | `.body.items[30].name` | Caramel Flans from EAGLE BRAND® | Caramel Flans from EAGLE BRAND | text cleaning: T4 |
| recipes::name:Drink | `.body.items[7].name` | Almond Joy® Cocktail | Almond Joy Cocktail | text cleaning: T4 |
| recipes::name:Drink | `.body.items[18].name` | Baileys® Iced Coffee | Baileys Iced Coffee | text cleaning: T4 |
| recipes::name:Drink | `.body.items[20].name` | Banana Berry Smoothie with Truvia® Natural Sweetener | Banana Berry Smoothie with Truvia Natural Sweetener | text cleaning: T4 |
| recipes::name:Main | `.body.items[5].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes::rating: | `.body.items[13].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes::rating: | `.body.items[14].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes::rating:Dessert | `.body.items[2].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes::rating:Dessert | `.body.items[11].name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| recipes::rating:Dessert | `.body.items[49].name` | Caramel Flans from EAGLE BRAND® | Caramel Flans from EAGLE BRAND | text cleaning: T4 |
| recipes::rating:Drink | `.body.items[7].name` | Almond Joy® Cocktail | Almond Joy Cocktail | text cleaning: T4 |
| recipes::rating:Drink | `.body.items[18].name` | Baileys® Iced Coffee | Baileys Iced Coffee | text cleaning: T4 |
| recipes::rating:Drink | `.body.items[20].name` | Banana Berry Smoothie with Truvia® Natural Sweetener | Banana Berry Smoothie with Truvia Natural Sweetener | text cleaning: T4 |
| recipes::rating:Main | `.body.items[4].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes::relevance: | `.body.items[13].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes::relevance: | `.body.items[14].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes::relevance:Dessert | `.body.items[2].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes::relevance:Dessert | `.body.items[11].name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| recipes::relevance:Dessert | `.body.items[49].name` | Caramel Flans from EAGLE BRAND® | Caramel Flans from EAGLE BRAND | text cleaning: T4 |
| recipes::relevance:Drink | `.body.items[7].name` | Almond Joy® Cocktail | Almond Joy Cocktail | text cleaning: T4 |
| recipes::relevance:Drink | `.body.items[18].name` | Baileys® Iced Coffee | Baileys Iced Coffee | text cleaning: T4 |
| recipes::relevance:Drink | `.body.items[20].name` | Banana Berry Smoothie with Truvia® Natural Sweetener | Banana Berry Smoothie with Truvia Natural Sweetener | text cleaning: T4 |
| recipes::relevance:Main | `.body.items[4].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:chick:duration:Main | `.body.items[40].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:chick:name: | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:chick:name:Main | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:chick:rating: | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:chick:rating:Main | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:chick:relevance:Main | `.body.items[46].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:chicken:duration:Main | `.body.items[40].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:chicken:name: | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:chicken:name:Main | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:chicken:rating: | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:chicken:rating:Main | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:chicken:relevance:Main | `.body.items[46].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:icken:duration:Main | `.body.items[40].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:icken:name: | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:icken:name:Main | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:icken:rating: | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:icken:rating:Main | `.body.items[2].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:icken:relevance:Main | `.body.items[46].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:paging:1 | `.body.items[16].name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| recipes:paging:1 | `.body.items[18].name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| recipes:paging:2 | `.body.items[26].name` | Allie's Espresso Kahlua® Liqueur | Allie's Espresso Kahlua Liqueur | text cleaning: T4 |
| recipes:paging:2 | `.body.items[39].name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| recipes:paging:2 | `.body.items[48].name` | Almond Joy® Cocktail | Almond Joy Cocktail | text cleaning: T4 |
| recipes:paging:8 | `.body.items[0].name` | BUSH'S® Savory Stewed Tomatoes | BUSH'S Savory Stewed Tomatoes | text cleaning: T4 |
| recipes:paging:8 | `.body.items[7].name` | Caramel Flans from EAGLE BRAND® | Caramel Flans from EAGLE BRAND | text cleaning: T4 |
| recipes:®:duration: | `.body.items.length` | 14 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:duration: | `.body.total` | 14 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:duration:Dessert | `.body.items.length` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:duration:Dessert | `.body.total` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:duration:Drink | `.body.items.length` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:duration:Drink | `.body.total` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:duration:Main | `.body.items.length` | 2 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:duration:Main | `.body.total` | 2 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:name: | `.body.items.length` | 14 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:name: | `.body.total` | 14 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:name:Dessert | `.body.items.length` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:name:Dessert | `.body.total` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:name:Drink | `.body.items.length` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:name:Drink | `.body.total` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:name:Main | `.body.items.length` | 2 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:name:Main | `.body.total` | 2 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:rating: | `.body.items.length` | 14 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:rating: | `.body.total` | 14 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:rating:Dessert | `.body.items.length` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:rating:Dessert | `.body.total` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:rating:Drink | `.body.items.length` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:rating:Drink | `.body.total` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:rating:Main | `.body.items.length` | 2 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:rating:Main | `.body.total` | 2 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:relevance: | `.body.items.length` | 14 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:relevance: | `.body.total` | 14 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:relevance:Dessert | `.body.items.length` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:relevance:Dessert | `.body.total` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:relevance:Drink | `.body.items.length` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:relevance:Drink | `.body.total` | 3 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:relevance:Main | `.body.items.length` | 2 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| recipes:®:relevance:Main | `.body.total` | 2 | 0 | follows from other changes: T4 (the search text '®' no longer appears in any cleaned name) |
| similar:content_based:11 | `.body.items[7].recipe.name` | Banana Berry Smoothie with Truvia® Natural Sweetener | Banana Berry Smoothie with Truvia Natural Sweetener | text cleaning: T4 |
| similar:hybrid:11 | `.body.items[6].recipe.name` | Banana Berry Smoothie with Truvia® Natural Sweetener | Banana Berry Smoothie with Truvia Natural Sweetener | text cleaning: T4 |
| similar:random:3821 | `.body.items[8].recipe.name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| stats | `.body.kpis.ingredients` | 968 | 965 | follows from other changes: I2, I3, I4, I5 (3 names in the preview recipes merge into others (978 raw names, 975 ingredients)) |

## Preview recipes

| Item | Path | Before | After | Why |
|---|---|---|---|---|
| 25 1-2-3 Pie Crust | `.directions` | [Mix 1/4 cup flour, vinegar and 1/2 cup ice water together in a small bowl with a wire whisk. Mix well, making a slurry. Combine remaining flour and SPLENDA® Granulated Sweetener together in a medium mixing bowl. Cut in shortening using a pastry cutter or two knives until mixture resembles a very coarse meal. Add slurry. Mix with a spoon until just blended. Add more water as necessary.] | [Mix 1/4 cup flour, vinegar and 1/2 cup ice water together in a small bowl with a wire whisk. Mix well, making a slurry. Combine remaining flour and SPLENDA Granulated Sweetener together in a medium mixing bowl. Cut in shortening using a pastry cutter or two knives until mixture resembles a very coarse meal. Add slurry. Mix with a spoon until just blended. Add more water as necessary.] | text cleaning: T4 |
| 130 15-Minute Chicken and Rice Florentine | `.description` | …th cream of chicken soup, nutmeg, Minute® Brown Rice, spinach and Parmesan cheese… | …th cream of chicken soup, nutmeg, Minute Brown Rice, spinach and Parmesan cheese… | text cleaning: T4 |
| 278 3 Musketeers® Trifle | `.description` | … in my house who love their 3 Musketeers®. It is a quick and easy dessert that looks and tastes fantastic. It's also flexible. You can make numerous substitutions such as Cool Whip® for whipping cream for a sweeter trifle… | … in my house who love their 3 Musketeers. It is a quick and easy dessert that looks and tastes fantastic. It's also flexible. You can make numerous substitutions such as Cool Whip for whipping cream for a sweeter trifle… | text cleaning: T4 |
| 278 3 Musketeers® Trifle | `.name` | 3 Musketeers® Trifle | 3 Musketeers Trifle | text cleaning: T4 |
| 287 30 Minute Almond Chicken by Minute® Rice | `.name` | 30 Minute Almond Chicken by Minute® Rice | 30 Minute Almond Chicken by Minute Rice | text cleaning: T4 |
| 364 5 Minute - Key Lime Pie | `.description` | …e in no time! With this easy Ready Crust® Graham Cracker Pie Crust recipe, you'll… | …e in no time! With this easy Ready Crust Graham Cracker Pie Crust recipe, you'll… | text cleaning: T4 |
| 373 5-Minute Coleslaw | `.directions` | [In large bowl, combine Hellmann's® or Best Foods® Light Mayonnaise, lemon juice, sugar and salt.] | [In large bowl, combine Hellmann's or Best Foods Light Mayonnaise, lemon juice, sugar and salt.] | text cleaning: T4 |
| 491 A 20-Minute Chicken Parmesan | `.description` | … make! And delicious! Barilla Napoletana® ready-made tomato sauce and garlic with… | … make! And delicious! Barilla Napoletana ready-made tomato sauce and garlic with… | text cleaning: T4 |
| 596 A Little Country Pumpkin Cake | `.directions` | [Heat oven to 350 degrees F. Grease 10-inch round cake pan with CRISCO® Butter Flavor Shortening or CRISCO® Shortening. Flour lightly., Combine granulated sugar, melted CRISCO® Shortening, pumpkin and eggs in large bowl. Beat at medium-high speed of electric mixer 5 minutes., For frosting, melt CRISCO® Butter Flavor All-Vegetable Shortening in small saucepan on low heat. Transfer to medium bowl. Add confectioners' sugar. Beat at low, then high speed until blended. Add milk and vanilla. Beat at high speed until smooth and frosting is of desired spreading consistency.] | [Heat oven to 350 degrees F. Grease 10-inch round cake pan with CRISCO Butter Flavor Shortening or CRISCO Shortening. Flour lightly., Combine granulated sugar, melted CRISCO Shortening, pumpkin and eggs in large bowl. Beat at medium-high speed of electric mixer 5 minutes., For frosting, melt CRISCO Butter Flavor All-Vegetable Shortening in small saucepan on low heat. Transfer to medium bowl. Add confectioners' sugar. Beat at low, then high speed until blended. Add milk and vanilla. Beat at high speed until smooth and frosting is of desired spreading consistency.] | text cleaning: T4 |
| 673 A Scotsman's Shepherd Pie | `.description` | …mb, the smoky, heather taste of Guinness® Draught (Irish, I admit), and the toppi… | …mb, the smoky, heather taste of Guinness Draught (Irish, I admit), and the toppi… | text cleaning: T4 |
| 1155 Adrian Leon's Breast of Chicken with Manchamantal Sauce (Red Mole) | `.directions` | [Heat the sunflower oil until smoking in a heavy 6 quart stockpot and pan fry the chili mixture. Stirring constantly for 10-15 minutes add the blended tomato mixture and continue to cook and stir for about 10 minutes, add the SPLENDA® Granulated Sweetener and keep frying 15 more minutes(thin with stock as needed). Stir in the pineapple and apple puree. Continue cooking until the mole is thick enough to coat the back of a spoon.] | [Heat the sunflower oil until smoking in a heavy 6 quart stockpot and pan fry the chili mixture. Stirring constantly for 10-15 minutes add the blended tomato mixture and continue to cook and stir for about 10 minutes, add the SPLENDA Granulated Sweetener and keep frying 15 more minutes(thin with stock as needed). Stir in the pineapple and apple puree. Continue cooking until the mole is thick enough to coat the back of a spoon.] | text cleaning: T4 |
| 1165 Adrian Leon's Mango Lobster Ceviche | `.directions` | [Mix lime juice, orange juice, SPLENDA® Granulated Sweetener, mango puree, habanero sauce, olive oil, salt and pepper in a glass bowl.] | [Mix lime juice, orange juice, SPLENDA Granulated Sweetener, mango puree, habanero sauce, olive oil, salt and pepper in a glass bowl.] | text cleaning: T4 |
| 1171 Adrian Leon's Torta de Queso with Tropical Fruit | `.directions` | [Beat the goat cheese and cream cheese using an electric mixer in large bowl until fluffy. Gradually beat in SPLENDA® Granulated Sweetener. Add vanilla. Beat in eggs, one at a time. Mix in mascarpone cheese and transfer filling to the spring form pan., Topping: Mix all the fruit and the 2 tablespoons of SPLENDA® Granulated Sweetener and let it rest for about 5 minutes.] | [Beat the goat cheese and cream cheese using an electric mixer in large bowl until fluffy. Gradually beat in SPLENDA Granulated Sweetener. Add vanilla. Beat in eggs, one at a time. Mix in mascarpone cheese and transfer filling to the spring form pan., Topping: Mix all the fruit and the 2 tablespoons of SPLENDA Granulated Sweetener and let it rest for about 5 minutes.] | text cleaning: T4 |
| 1212 Aebleskiver (Danish Pancakes) | `.description` | …nd of jam, peanut butter, honey, Nutella®, chocolate chips, fruit (diced apples, … | …nd of jam, peanut butter, honey, Nutella, chocolate chips, fruit (diced apples, … | text cleaning: T4 |
| 1299 After-School Butterscotch Brownies | `.directions` | [Combine butter, SPLENDA® Brown Sugar Blend and vanilla in a large mixer bowl, beat at medium speed until creamy. Beat in eggs. Gradually beat in flour mixture. Stir in 1 cup of the morsels and the nuts. Spread into an ungreased 13 x 9-inch baking pan. Sprinkle with remaining 2/3 cup morsels.] | [Combine butter, SPLENDA Brown Sugar Blend and vanilla in a large mixer bowl, beat at medium speed until creamy. Beat in eggs. Gradually beat in flour mixture. Stir in 1 cup of the morsels and the nuts. Spread into an ungreased 13 x 9-inch baking pan. Sprinkle with remaining 2/3 cup morsels.] | text cleaning: T4 |
| 1305 After School Veggie Pita | `.ingredients` | [cole slaw mix] | [coleslaw mix] | ingredient name: I4 |
| 1672 Alfredo Beef Sandwiches | `.directions` | [Split hoagie buns nearly all the way through but leave a long side attached. Spread 2 tablespoons of Classico® Light Creamy Alfredo pasta sauce over the bottom of each bun. Fill buns with meatballs and cheese., Place sandwiches on a large baking sheet. Bake, uncovered, for 6 to 8 minutes or until buns are toasted and cheese is melted. Meanwhile, heat the remaining Classico® Light Creamy Alfredo pasta sauce and serve with sandwiches for dipping.] | [Split hoagie buns nearly all the way through but leave a long side attached. Spread 2 tablespoons of Classico Light Creamy Alfredo pasta sauce over the bottom of each bun. Fill buns with meatballs and cheese., Place sandwiches on a large baking sheet. Bake, uncovered, for 6 to 8 minutes or until buns are toasted and cheese is melted. Meanwhile, heat the remaining Classico Light Creamy Alfredo pasta sauce and serve with sandwiches for dipping.] | text cleaning: T4 |
| 1678 Alfredo Chicken and Broccoli | `.directions` | [Meanwhile, brush Grilled & Ready® Chicken Breast Fillets with oil and sprinkle with Italian seasoning. Prepare in microwave according to package directions.] | [Meanwhile, brush Grilled & Ready Chicken Breast Fillets with oil and sprinkle with Italian seasoning. Prepare in microwave according to package directions.] | text cleaning: T4 |
| 1721 Alfredo Shrimp with Angel Hair Pasta | `.description` | … use the traditional flavors of Classico® Pasta Sauce, was originally submitted b… | … use the traditional flavors of Classico Pasta Sauce, was originally submitted b… | text cleaning: T4 |
| 2053 Allie's Awesome Easy Spice Cake | `.directions` | [Preheat oven to 350 degrees F (175 degrees C). Grease a 10-inch fluted tube pan (such as a Bundt®).] | [Preheat oven to 350 degrees F (175 degrees C). Grease a 10-inch fluted tube pan (such as a Bundt).] | text cleaning: T4 |
| 2072 Allie's Espresso Kahlua® Liqueur | `.description` | Like Kahlua® liqueur but with an Italian kick from e… | Like Kahlua liqueur but with an Italian kick from e… | text cleaning: T4 |
| 2072 Allie's Espresso Kahlua® Liqueur | `.name` | Allie's Espresso Kahlua® Liqueur | Allie's Espresso Kahlua Liqueur | text cleaning: T4 |
| 2370 Almond Cookies from Crisco Baking Sticks® | `.name` | Almond Cookies from Crisco Baking Sticks® | Almond Cookies from Crisco Baking Sticks | text cleaning: T4 |
| 2566 Almond Joy® Cocktail | `.description` | Liquid Almond Joy® bar with a kick. | Liquid Almond Joy bar with a kick. | text cleaning: T4 |
| 2566 Almond Joy® Cocktail | `.name` | Almond Joy® Cocktail | Almond Joy Cocktail | text cleaning: T4 |
| 3265 Amazing Almond Flour Pancakes (Gluten-Free and Paleo-Friendly) | `.description` | …d a recipe that was like the Aunt Jemima® pancakes I grew up with: delicious and … | …d a recipe that was like the Aunt Jemima pancakes I grew up with: delicious and … | text cleaning: T4 |
| 3402 Amazing Garlic Chicken Livers | `.description` | …ic, and liver flavors blend together to to make a surprisingly mild gourmet dish. | …ic, and liver flavors blend together to make a surprisingly mild gourmet dish. | text cleaning: T10 |
| 3517 Amazing Pineapple Cranberry Sauce | `.description` | … variation on classic, fresh Ocean Spray® cranberry sauce! My grandma has made it… | … variation on classic, fresh Ocean Spray cranberry sauce! My grandma has made it… | text cleaning: T4 |
| 4206 Ancho Tortilla Soup | `.description` | …level. Ancho Chile Pepper from McCormick® Gourmet Collection® is an easy to use ground form...just th… | …level. Ancho Chile Pepper from McCormick Gourmet Collection is an easy to use ground form...just th… | text cleaning: T4 |
| 4275 Andrea's Broccoli Slaw | `.ingredients` | [stone-ground mustard] | [stone ground mustard] | ingredient name: I3 |
| 4545 Angel Salad | `.description` | …e will take several hours, as the Jell-O® must set. Substitute frozen whipped top… | …e will take several hours, as the Jell-O must set. Substitute frozen whipped top… | text cleaning: T4 |
| 4717 Anise Bread | `.ingredients` | [molass] | [molasses] | ingredient name: I5 |
| 5027 Antipasto Platter from Margherita® Meats | `.name` | Antipasto Platter from Margherita® Meats | Antipasto Platter from Margherita Meats | text cleaning: T4 |
| 5036 Antipasto Salad | `.description` | …t dish to wow the guests. Hillshire Farm® smoked sausage comes together with deli… | …t dish to wow the guests. Hillshire Farm smoked sausage comes together with deli… | text cleaning: T4 |
| 5495 Apple Breakfast (Easy Slow Cooker Oatmeal) | `.ingredients` | [molass] | [molasses] | ingredient name: I5 |
| 6783 Apple Pie Oatmeal | `.directions` | [Top oatmeal with SPLENDA® Brown Sugar Blend, chopped apple and spice.] | [Top oatmeal with SPLENDA Brown Sugar Blend, chopped apple and spice.] | text cleaning: T4 |
| 6923 Apple-Raisin Stuffing | `.description` | …refer a stuffing that is a little sweet?  Try this exquisite stuffing that balanc… | …refer a stuffing that is a little sweet? Try this exquisite stuffing that balanc… | text cleaning: T2, T6 |
| 7995 Apricot-Orange Gelatin Salad | `.ingredients` | [jell-ou00ae mix] | [jell-o mix] | ingredient name: I2 |
| 8933 Asian Chicken and Rice Lettuce Wraps | `.directions` | [Cook UNCLE BEN'S® Ready Rice® Jasmine according to package directions.] | [Cook UNCLE BEN'S Ready Rice Jasmine according to package directions.] | text cleaning: T4 |
| 9165 Asian Marinated Asparagus | `.directions` | [Fill a large bowl with with cold water, add ice.] | [Fill a large bowl with cold water, add ice.] | text cleaning: T10 |
| 9573 Asparagus Beef Bundles | `.directions` | [Mix cream cheese, horseradish, parsley, and chopped chives in a bowl. Lay thinly sliced beef onto a large sheet of waxed paper. Spread cream cheese mixture over each roast beef slice. Place one asparagus spear onto each slice so the tip overlaps an edge. Roll beef slice around the the asparagus. Secure by tying a chive around the wrapped asparagus.] | [Mix cream cheese, horseradish, parsley, and chopped chives in a bowl. Lay thinly sliced beef onto a large sheet of waxed paper. Spread cream cheese mixture over each roast beef slice. Place one asparagus spear onto each slice so the tip overlaps an edge. Roll beef slice around the asparagus. Secure by tying a chive around the wrapped asparagus.] | text cleaning: T10 |
| 10575 Austrian Jam Wreaths | `.directions` | [Combine butter, powdered sugar and egg yolk in large mixer bowl. Beat at medium speed, scraping bowl often, until creamy. Reduce speed to low. Add flour and vanilla, beat until well mixed . Stir in finely chopped almonds by hand. Cover, refrigerate until firm.] | [Combine butter, powdered sugar and egg yolk in large mixer bowl. Beat at medium speed, scraping bowl often, until creamy. Reduce speed to low. Add flour and vanilla, beat until well mixed. Stir in finely chopped almonds by hand. Cover, refrigerate until firm.] | text cleaning: T7 |
| 13594 Baileys and Coffee | `.description` | Baileys® Original Irish Cream and hot coffee mak… | Baileys Original Irish Cream and hot coffee mak… | text cleaning: T4 |
| 13608 Baileys Holiday Martini | `.description` | Baileys® Original Irish Cream, Smirnoff® No.21™ Vodka, and a hint of Godiva® Chocolate garnished with a fresh raspbe… | Baileys Original Irish Cream, Smirnoff No.21 Vodka, and a hint of Godiva Chocolate garnished with a fresh raspbe… | text cleaning: T4 |
| 13608 Baileys Holiday Martini | `.directions` | [Add Baileys Original Irish Cream, Smirnoff No.21™ Vodka, and Godiva Original Liqueur.] | [Add Baileys Original Irish Cream, Smirnoff No.21 Vodka, and Godiva Original Liqueur.] | text cleaning: T4 |
| 13612 Baileys® Iced Coffee | `.description` | Enjoy this simple Baileys® iced coffee for a 5 o'clock coffee brea… | Enjoy this simple Baileys iced coffee for a 5 o'clock coffee brea… | text cleaning: T4 |
| 13612 Baileys® Iced Coffee | `.name` | Baileys® Iced Coffee | Baileys Iced Coffee | text cleaning: T4 |
| 14248 Baked Chipotle Potato Wedges with Layered Dip | `.directions` | [Heat oven to 450 degrees F. Spray 15x10x1 inch baking pan with nonstick cooking spray. In large bowl drizzle Simply Potatoes® with oil, stir to coat potatoes well. Sprinkle with 2 tablespoons taco seasoning mix, stir to coat. Spread potatoes in single layer in baking pan.] | [Heat oven to 450 degrees F. Spray 15x10x1 inch baking pan with nonstick cooking spray. In large bowl drizzle Simply Potatoes with oil, stir to coat potatoes well. Sprinkle with 2 tablespoons taco seasoning mix, stir to coat. Spread potatoes in single layer in baking pan.] | text cleaning: T4 |
| 15087 Baked Pancake with Caramel Banana Sauce | `.description` | … this baked pancake topped with Marzetti® Old Fashioned Caramel Dip, butter, crea… | … this baked pancake topped with Marzetti Old Fashioned Caramel Dip, butter, crea… | text cleaning: T4 |
| 16394 Banana and Nutella® French Toast | `.name` | Banana and Nutella® French Toast | Banana and Nutella French Toast | text cleaning: T4 |
| 16477 Banana Berry Pancakes | `.ingredients` | [lowfat vanilla yogurt] | [low fat vanilla yogurt] | ingredient name: I4 |
| 16491 Banana Berry Smoothie with Truvia® Natural Sweetener | `.name` | Banana Berry Smoothie with Truvia® Natural Sweetener | Banana Berry Smoothie with Truvia Natural Sweetener | text cleaning: T4 |
| 17074 Banana Loaf with NUTELLA® | `.description` | … breakfast recipe for banana and NUTELLA® lovers! | … breakfast recipe for banana and NUTELLA lovers! | text cleaning: T4 |
| 17074 Banana Loaf with NUTELLA® | `.directions` | [Bake for 50 to 60 minutes or until a tester inserted in centre comes out clean. Let cool in pan on rack for 10 minutes. Turn out onto rack to cool completely. Serve sliced banana bread spread with a tablespoon (15 mL) of NUTELLA®.] | [Bake for 50 to 60 minutes or until a tester inserted in centre comes out clean. Let cool in pan on rack for 10 minutes. Turn out onto rack to cool completely. Serve sliced banana bread spread with a tablespoon (15 mL) of NUTELLA.] | text cleaning: T4 |
| 17074 Banana Loaf with NUTELLA® | `.name` | Banana Loaf with NUTELLA® | Banana Loaf with NUTELLA | text cleaning: T4 |
| 17844 Bandito Baked Beans | `.description` | …and it's ready to go in just 20 minutes.  Picante sauce is the ingredient that makes these baked beans … | …and it's ready to go in just 20 minutes. Picante sauce is the ingredient that makes these baked beans … | text cleaning: T2, T6 |
| 17844 Bandito Baked Beans | `.ingredients` | [molass] | [molasses] | ingredient name: I5 |
| 18061 Barbecue Chicken Pizza | `.directions` | [Spread barbecue sauce over pizza crust to within 1/2 inch of the edge. Sprinkle evenly with Grilled & Ready® Grilled Chicken Breast Strips, onion and cheese. Bake for 10 to 12 minutes or until cheese is melted and toppings are heated through. Garnish with cilantro. Serve immediately.] | [Spread barbecue sauce over pizza crust to within 1/2 inch of the edge. Sprinkle evenly with Grilled & Ready Grilled Chicken Breast Strips, onion and cheese. Bake for 10 to 12 minutes or until cheese is melted and toppings are heated through. Garnish with cilantro. Serve immediately.] | text cleaning: T4 |
| 19299 Bauernomlett (Farmer's Omelet) | `.description` | … this simple dish is served at breakfast , lunch or dinner. It's also called 'Far… | … this simple dish is served at breakfast, lunch or dinner. It's also called 'Far… | text cleaning: T7 |
| 20273 Beef and Brie Sliders | `.description` | … Dijon-style mustard, pepper, and VOSKOS® Nonfat Blueberry Greek Yogurt turn them… | … Dijon-style mustard, pepper, and VOSKOS Nonfat Blueberry Greek Yogurt turn them… | text cleaning: T4 |
| 20273 Beef and Brie Sliders | `.directions` | [Combine bread crumbs, VOSKOS® Nonfat Blueberry Greek Yogurt, mustard, salt, and pepper in a large bowl. Add ground beef, mix well. Shape mixture into twelve small patties.] | [Combine bread crumbs, VOSKOS Nonfat Blueberry Greek Yogurt, mustard, salt, and pepper in a large bowl. Add ground beef, mix well. Shape mixture into twelve small patties.] | text cleaning: T4 |
| 22587 Best Burgers Yet | `.directions` | [Heat lard in a a skillet over medium heat, cook and stir shallots and garlic until fragrant and tender, 3 to 5 minutes. Add shallot mixture to meat mixture, season with salt and black pepper. Form mixture into patties, taking care to handle mixture as little as possible.] | [Heat lard in a skillet over medium heat, cook and stir shallots and garlic until fragrant and tender, 3 to 5 minutes. Add shallot mixture to meat mixture, season with salt and black pepper. Form mixture into patties, taking care to handle mixture as little as possible.] | text cleaning: T10 |
| 28880 Boursin® Cheese Mashed Potatoes | `.name` | Boursin® Cheese Mashed Potatoes | Boursin Cheese Mashed Potatoes | text cleaning: T4 |
| 29716 Bread in a Bag | `.ingredients` | [non-fat milk] | [nonfat milk] | ingredient name: I4 |
| 30014 Breadsticks | `.description` | These taste soooo close to Olive Garden® breadsticks! So delicious! Goes well wi… | These taste soooo close to Olive Garden breadsticks! So delicious! Goes well wi… | text cleaning: T4 |
| 31185 Broccoli Rice Casserole | `.description` | …coli and rice in a creamy cheese sauce . . . yum! | …coli and rice in a creamy cheese sauce ... yum! | text cleaning: T9 |
| 33845 BUSH'S® Savory Stewed Tomatoes | `.name` | BUSH'S® Savory Stewed Tomatoes | BUSH'S Savory Stewed Tomatoes | text cleaning: T4 |
| 37933 Candy Bar Popcorn | `.description` | Popcorn and Snickers™ - a much-too-easy yummy treat! Of course you can substitute the Snickers™ with any variety of meltable candy bars… | Popcorn and Snickers - a much-too-easy yummy treat! Of course you can substitute the Snickers with any variety of meltable candy bars… | text cleaning: T4 |
| 39058 Caramel Flan | `.directions` | [In heavy skillet, over medium heat, cook sugar, stirring constantly until melted and caramel-colored. Pour into ungreased 1 1/2 -quart ring mold* or 9-inch round or square baking pan, tilting to coat bottom completely. In medium bowl, beat eggs, stir in water, EAGLE BRAND®, vanilla and salt. Pour over caramelized sugar, set pan in larger pan (a broiler pan). Fill larger pan with 1-inch hot water. Bake 55 to 60 minutes or until knife inserted near center comes out clean. Cool. Chill. Loosen side of flan with knife, invert onto serving plate with rim. Garnish as desired. Refrigerate leftovers.] | [In heavy skillet, over medium heat, cook sugar, stirring constantly until melted and caramel-colored. Pour into ungreased 1 1/2 -quart ring mold* or 9-inch round or square baking pan, tilting to coat bottom completely. In medium bowl, beat eggs, stir in water, EAGLE BRAND, vanilla and salt. Pour over caramelized sugar, set pan in larger pan (a broiler pan). Fill larger pan with 1-inch hot water. Bake 55 to 60 minutes or until knife inserted near center comes out clean. Cool. Chill. Loosen side of flan with knife, invert onto serving plate with rim. Garnish as desired. Refrigerate leftovers.] | text cleaning: T4 |
| 39060 Caramel Flans from EAGLE BRAND® | `.name` | Caramel Flans from EAGLE BRAND® | Caramel Flans from EAGLE BRAND | text cleaning: T4 |
| 43911 Cheesy Chicken with Pasta | `.description` | … pasta casserole is made with Campbell's® Supper Bakes™ Cheesy Chicken with Pasta. | … pasta casserole is made with Campbell's Supper Bakes Cheesy Chicken with Pasta. | text cleaning: T4 |
| 44797 Chef John's Beef Sliders | `.description` | …of time. They are perfect for Super Bowl® parties. | …of time. They are perfect for Super Bowl parties. | text cleaning: T4 |
| 49769 Chicken Italiano | `.directions` | [COOK: In large nonstick skillet, heat oil . Add chicken, cook over medium-high heat 8 to 10 minutes or until light brown. Add tomatoes, water, rice, contents of seasoning packet and basil. Bring to a boil. Cover, reduce heat. Simmer 15 to 18 minutes or until liquid is absorbed and internal juices of chicken run clear. (Or insert instant-read meat thermometer in thickest part of chicken. Temperature should read 170 degrees F.)] | [COOK: In large nonstick skillet, heat oil. Add chicken, cook over medium-high heat 8 to 10 minutes or until light brown. Add tomatoes, water, rice, contents of seasoning packet and basil. Bring to a boil. Cover, reduce heat. Simmer 15 to 18 minutes or until liquid is absorbed and internal juices of chicken run clear. (Or insert instant-read meat thermometer in thickest part of chicken. Temperature should read 170 degrees F.)] | text cleaning: T7 |
| 65201 Cookie Balls | `.ingredients` | [chocolate sandwich cooky] | [chocolate sandwich cookie] | ingredient name: I5 |
| 86831 Easy Lemon Chicken | `.directions` | [Stir the lemon juice, 1/4 cup soy sauce, chicken broth, ginger, garlic, SPLENDA® Granulated Sweetener and 1 tsp. cornstarch together in a medium-sized mixing bowl.] | [Stir the lemon juice, 1/4 cup soy sauce, chicken broth, ginger, garlic, SPLENDA Granulated Sweetener and 1 tsp. cornstarch together in a medium-sized mixing bowl.] | text cleaning: T4 |
| 91791 Endless Summer Lemonade | `.directions` | [Thinly slice lemons crosswise. Try to remove as many seeds as possible. Put lemon slices into a large punch bowl. Pour SPLENDA® Granulated Sweetener, over the top of the lemons. Using a potato masher or wooden spoon, pound lemons and sweetener mixture until granules dissolve and lemon slices are broken.] | [Thinly slice lemons crosswise. Try to remove as many seeds as possible. Put lemon slices into a large punch bowl. Pour SPLENDA Granulated Sweetener, over the top of the lemons. Using a potato masher or wooden spoon, pound lemons and sweetener mixture until granules dissolve and lemon slices are broken.] | text cleaning: T4 |
| 118676 Hearty Vegetarian Lasagna | `.description` | … use the traditional flavors of Classico® Pasta Sauce, was originally submitted b… | … use the traditional flavors of Classico Pasta Sauce, was originally submitted b… | text cleaning: T4 |
| 119148 Herb Chicken with Rice | `.description` | …fast, easy and delicious with Campbell's® Supper Bakes™ Herb Chicken with Rice. | …fast, easy and delicious with Campbell's Supper Bakes Herb Chicken with Rice. | text cleaning: T4 |
| 124882 Huwe Hunting Breakfast | `.description` | … either chili or scrambled eggs, Tabasco®, salsa, green chili, or what-not. This … | … either chili or scrambled eggs, Tabasco, salsa, green chili, or what-not. This … | text cleaning: T4 |
| 125218 Icy Lemonade Slush | `.directions` | [Place the lemon, SPLENDA® Granulated Sweetener, cold water, and ice cubes into the container of a blender. Blend until smooth, and serve immediately.] | [Place the lemon, SPLENDA Granulated Sweetener, cold water, and ice cubes into the container of a blender. Blend until smooth, and serve immediately.] | text cleaning: T4 |
| 127718 Italian Salami Appetizer Kebabs | `.description` | …omatoes, savory meatballs and Margherita® Hard Salami-wrapped mozzarella balls, a… | …omatoes, savory meatballs and Margherita Hard Salami-wrapped mozzarella balls, a… | text cleaning: T4 |
| 129413 Japanese Soup with Tofu and Mushrooms | `.directions` | [In a medium saucepan, bring stock to a boil, reduce heat to simmer, add mushrooms, and cook for 3 minutes. In a small bowl, mix miso paste and soy sauce together, stir into stock along with tofu. Simmer 5 minutes, and serve topped with with green onion.] | [In a medium saucepan, bring stock to a boil, reduce heat to simmer, add mushrooms, and cook for 3 minutes. In a small bowl, mix miso paste and soy sauce together, stir into stock along with tofu. Simmer 5 minutes, and serve topped with green onion.] | text cleaning: T10 |
| 162459 Old Bay® Grilled Lime Tuna Steak | `.description` | …e refreshing flavors of lime and Old Bay® seasoning. Swordfish steaks also taste … | …e refreshing flavors of lime and Old Bay seasoning. Swordfish steaks also taste … | text cleaning: T4 |
| 162459 Old Bay® Grilled Lime Tuna Steak | `.name` | Old Bay® Grilled Lime Tuna Steak | Old Bay Grilled Lime Tuna Steak | text cleaning: T4 |
| 167791 Pan-Fried Wild Salmon | `.directions` | [Gently lay the salmon into the hot oil with the skin side facing up and cook until the the flesh side is golden brown, 5 to 7 minutes, turn and continue cooking until the skin side is slightly browned, about 5 minutes more. Remove the salmon from the skillet, allowing any oil to drain from the fish back into the pan.] | [Gently lay the salmon into the hot oil with the skin side facing up and cook until the flesh side is golden brown, 5 to 7 minutes, turn and continue cooking until the skin side is slightly browned, about 5 minutes more. Remove the salmon from the skillet, allowing any oil to drain from the fish back into the pan.] | text cleaning: T10 |
| 175753 Pfeffernusse Cookies | `.ingredients` | [molass] | [molasses] | ingredient name: I5 |
| 186914 Quick and Easy Shrimp Scampi | `.description` | Shrimp plus Golden Dipt® Garlic Herb Marinade makes great tastin… | Shrimp plus Golden Dipt Garlic Herb Marinade makes great tastin… | text cleaning: T4 |
| 188124 Quick Pumpkin Spice Latte | `.description` | …drink it. It is similar to the Starbucks® Pumpkin Spice Latte, but I personally l… | …drink it. It is similar to the Starbucks Pumpkin Spice Latte, but I personally l… | text cleaning: T4 |
| 199077 Salmon Dill Biscuits | `.directions` | [Preheat oven to 400 degrees F. Line a muffin pan with twelve Reynolds® Foil Baking Cups, set aside. In a large bowl stir together flour, sugar, baking powder, baking soda, and salt. Make a well in the center of flour mixture, set aside.] | [Preheat oven to 400 degrees F. Line a muffin pan with twelve Reynolds Foil Baking Cups, set aside. In a large bowl stir together flour, sugar, baking powder, baking soda, and salt. Make a well in the center of flour mixture, set aside.] | text cleaning: T4 |
| 199764 Salted and Blackened Tilapia | `.directions` | [Lightly salt one side of each tilapia filets with Diamond Crystal® Kosher Salt. Rub Cajun seasoning on both sides of the filets.] | [Lightly salt one side of each tilapia filets with Diamond Crystal Kosher Salt. Rub Cajun seasoning on both sides of the filets.] | text cleaning: T4 |
| 200816 Saucy Slow-Cooked Italian Sausages | `.description` | … use the traditional flavors of Classico® Pasta Sauce, was originally submitted b… | … use the traditional flavors of Classico Pasta Sauce, was originally submitted b… | text cleaning: T4 |
| 203250 Scrumptious Salmon Cakes | `.ingredients` | [italian seasoned breadcrumb] | [italian seasoned bread crumb] | ingredient name: I4 |
| 213607 Soothing Warm Milk | `.directions` | [In two large mugs, stir together the milk, vanilla and SPLENDA® Granulated Sweetener. Heat in the microwave on full power for 2 minutes. Stir in nutmeg, and serve hot.] | [In two large mugs, stir together the milk, vanilla and SPLENDA Granulated Sweetener. Heat in the microwave on full power for 2 minutes. Stir in nutmeg, and serve hot.] | text cleaning: T4 |
| 222221 Steamed Broccoli Drizzled with Roasted Beet Sauce | `.directions` | [Wrap each beet separately in a square of heavy-duty aluminum foil and put in the oven for 1-1/4 hours or until beets are tender. When cool enough to handle, slip off skins and coarsely chop beets. In a food processor, process beets and garlic until smooth. Add Dannon® Plain Yogurt, salt and pepper to taste.] | [Wrap each beet separately in a square of heavy-duty aluminum foil and put in the oven for 1-1/4 hours or until beets are tender. When cool enough to handle, slip off skins and coarsely chop beets. In a food processor, process beets and garlic until smooth. Add Dannon Plain Yogurt, salt and pepper to taste.] | text cleaning: T4 |
| 239344 Tomato Basil Chicken | `.directions` | [Combine chicken RED GOLD® or REDPACK® DICED TOMATOES WITH BASIL, GARLIC & OREGANO, water, rice mix, basil and olive oil in a nonstick skillet and mix well.] | [Combine chicken RED GOLD or REDPACK DICED TOMATOES WITH BASIL, GARLIC & OREGANO, water, rice mix, basil and olive oil in a nonstick skillet and mix well.] | text cleaning: T4 |
