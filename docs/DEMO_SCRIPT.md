# Demo script (about 6 minutes)

The words below match what is on screen. Each page opens on a starting point, so the demo needs very little typing.

This is the Phase 1 preview: suggestions come from a sample of 728 real recipes, and every page shows a **Preview data** badge. Say so at the start; the full service and the test results are Phase 2 (`docs/PHASE2_PLAN.md`).

## Before you start

1. `npm run dev` in the project folder, then wait for "Ready".
2. Open <http://localhost:3000> at about 1280 px wide, in light mode. Close other tabs.
3. Open each page once beforehand so the first answer is instant.
4. Set the role in the header to **Guest**, and clear old saved data: switch to **User**, open **My kitchen** and use **Delete saved data**, then switch back to **Guest**.

## 0:00 Home (20 s)

- "This recommends recipes from Allrecipes. There are no user accounts in the data, so every suggestion comes from what you ask for: your fridge, your limits, or a recipe you like."
- Click the **Preview data** badge: "This preview uses a sample of real recipes and simplified methods. The full version comes in the next phase."
- The page asks **What's in your fridge?** Click the example **Leftover chicken**.

## 0:20 Cook from your fridge (1 min 30 s)

- The fridge now holds chicken, rice, onion, garlic, carrot, soy sauce, green onion and broccoli. **I always have the basics** is on, so oil, butter, sugar and flour never count as missing.
- The tabs split the results: **Cook now** (nothing missing), **Almost there** (1–2 missing) and **Shopping needed**.
- On a card: **You have 3 of 3 ingredients**, the green ticks, and the reason: *Uses your chicken, garlic and broccoli.* A tick like *roast chicken (your chicken)* means your chicken counts for it.
- Open **Almost there**: the missing items are highlighted. Click a recipe name: the drawer shows what you have, **Missing items** with **Copy list**, the steps and **More like this**.
- Open **Filters**, pick **Vegan** and set **Missing ingredients allowed** to **0**. If nothing fits, the page offers the smallest change, each with how many recipes it brings back. Click **Clear filters**.
- Open **How we picked these**: rules first, then four factors with their weights, and the course ideas behind them.
- You are a **Guest**, so after opening a recipe the page offers **Switch to User**. Click it: from now on searches are saved. Open another recipe; the search is saved and a **Recent searches** chip appears under the fridge.
- In that recipe's drawer, under the **Average** rating from the data set, give it **4 stars** in **Your rating**: "These are this role's own ratings. They are stored now; Phase 2 builds a content-based profile from them."

## 1:50 Plan your week (1 min 15 s)

- Open **Plan your week** from the menu. It opens on **Busy weekday, high protein**. The chips above the plan show the limits in plain words: *Ready in 30 min or less*, *Calories: no more than 700 kcal*, *Protein: at least 30 g*.
- Each meal says why it is there: *Meets all 3 of your limits*, the protein next to *your goal*, and the ingredients it shares with other meals.
- **Reuse ingredients**: switch **Off**, then **A little**. The shopping list gets shorter and more items show "×2" or "×3".
- **Try this change**: set **Cooking time** all the way down (10 min), open **Nutrition goals and limits** and set **Protein per portion, at least** all the way up (60 g). Too few meals fit, so the app offers the smallest changes, for example *Remove the time limit*. Click **Apply** on one.
- Click **Busy weekday, high protein** to go back.
- Click **Save plan**. The name follows the week ("Week of …"); keep **Next week** and save. Meal 1 goes on Monday, meal 2 on Tuesday, and so on.

## 3:05 My kitchen (40 s)

- Open **My kitchen**. **Recent searches** shows the fridge, the filters in words and *Recipes you opened*: "It remembers what you clicked, with its place in the list. That is implicit feedback; this preview stores it but does not rank with it."
- **My weekly plans** shows the plan by day. **Duplicate to next week**, then **Edit** the copy and move a meal to another day.
- Switch the role to **Admin**: My kitchen is empty, because each role has its own data. "No passwords: these are demo roles, and the data stays in this browser. The next phase moves it to a database."

## 3:45 Recipe and More like this (40 s)

- Open any recipe from **Browse recipes**.
- Nutrition per 100 g and per 300 g portion.
- **More like this**: one overall match per recipe. Turn on **Only as quick and light as this one**, and the list keeps only recipes that are no slower and no heavier.

## 4:25 Cook for a group (45 s)

- Click **Weekend for 4, nut and dairy free**.
- **How to balance tastes**: **Keep everyone happy** picks dishes that even the least keen person likes; **Best on average** is the alternative.
- The **Ingredients avoided** tile collects everyone's "Can't eat". Each dish shows how well it fits each person.

## 5:10 Compare methods and How it works (30 s)

- **Compare methods**, tab **Your ingredients**: it starts from your fridge. Three methods side by side. Rows marked **In 2 lists** were picked by more than one method. Set one column to **Random pick** or **Highest rated**: these yardsticks ignore your ingredients.
- **How it works**: one plain card per method, the **Glossary** (every ⓘ links here), and **For researchers**: the architecture, the proposal's UC1–UC4 and *Why there are no "people like you" suggestions*.

## If something goes wrong

- **An error card with a Try again button**: the dev server stopped. Run `npm run dev` again and click **Try again**.
- **Slow first answer**: the dev server compiles a page the first time it is opened. Open every page once before the demo.
- **Questions about accuracy**: the test protocol and the target results are in `docs/PHASE2_PLAN.md`; the preview does not claim them.
- **My kitchen is empty**: check the role in the header. Guest saves nothing, and Admin and User each have their own data.
