# pantry-shelf

A home web app for keeping track of food: what's in the kitchen and the
pantry, exactly where it lives, how full it is, what needs restocking, the
grocery lists to restock it, and a recipe book that knows what you have.
It's a sibling of [movie-shelf](../movie-shelf), with the same look,
and mirrors its ingredients into a Koillection **"Pantry"** collection.

Runs on the Pi, served at **http://\<pi-ip\>:5010**.

<img width="430" alt="Home screen" src="docs/home.png" />

## Features

### Home
- A scrolling banner of ingredient and recipe pictures (tap one to open it).
- **Search** for any ingredient or recipe. Each result shows where it lives
  and how full each spot is. If nothing matches, you can add it from there.
- Big buttons: **Kitchen**, **Pantry**, **Grocery List**, **Recipes**, **Meal Plan**, **What's for Dinner?**, with
  warning counts for anything running low.
- **📷 Scan barcode** is for things coming and going. Something you have: mark it empty (or use
  one of a counted stack), or add packets to the pantry. Something new: add it as a kitchen
  ingredient or a pantry item, or pick what it is from what you have, and the barcode is saved
  with it. Then the camera is back for the next one. The camera is live over https; over
  plain http each scan is a photo.
- Quick buttons: **+ Add ingredient**, **Running low**, **Put away**, **Duplicates**.

### Kitchen: areas › shelves › ingredients
- **Areas** (spice drawer, upper cupboard, counter…) are picture cards. Each
  uses its own photo, or an emoji if it has none, and doesn't show the
  ingredients inside. **Edit areas** creates, renames, re-pictures, reorders
  and deletes them.
- Tapping an area zooms into it. Each **shelf** is drawn as a wooden plank
  with its name, a subtitle describing what it holds, and everything on it
  standing in its container. Tap an item to open it. **Edit shelves** manages them.
- **Photos** fills the containers with the ingredient photos, **Labels** adds
  handwritten names (except on store packaging that already has the name
  printed on it), and **Meters** swaps the shelves for tiles showing each
  item's name and level. Each device remembers its choice.

### Pantry: shelves › (optional) bins › ingredients
- Each shelf is a plank holding **bins** (cardboard boxes that show a 2×2
  sample of what's inside) and/or loose ingredients. Tap a bin to zoom in.
- **Archived** (top of the Pantry) lists ingredients you've hidden because
  you don't plan to restock them. Restore them from there.

### Ingredients
- Tapping any ingredient opens its card, with **Kitchen** and **Pantry**
  sections. An ingredient can be in both, or in several spots in one space:
  - where it lives (change it with a drop-down)
  - a 0–10 level meter (tap a segment), plus **Full** / **Empty** buttons
  - container type and size; for the pantry, refill quantity and price to replace
  - an optional **Best before** or **Expires** date (refilling a spot that was empty clears its old date)
- **Unopened packets**: tap **Count packets** on a spot to keep a count ("2 tubs") instead of
  a level. A spice can have its jar in the drawer and refills in the pantry. Taking one offers
  to mark the jar full, and taking the last offers to add it to a grocery list; it's
  also under **Running low** at zero.
- **Containers** are picked from groups: spice jars and mills, mason and glass jars,
  pantry bins, oil and squeeze bottles, and store packaging.
- Salt and pepper always stand side by side, whatever the shelf's sort order.
- **Store packaging**: tub, bag, box, can and bottle containers take their color from the
  photo, with a strip down the side showing how full they are.
- **Add to grocery list**, **Archive**, **Edit details** (name, label name, brand, category, barcodes,
  description, notes, picture, color, and each spot's location and container), **Delete**.
- **Color**: a container's contents take their color from the photo. If it
  looks off, choose one in **Edit details** or while adding the ingredient; **Auto-detect** goes back to the photo's.
  Add up to 4 colors for a mix (Italian seasoning), and pick what it looks like:
  one of 27 looks, in groups: powders and liquids, herbs and spices, grains and beans, nuts and sweets. An empty container
  keeps a few bits inside and spilled around it, so you can still tell what it held.
- **Purchase history**: every time it was bought, how much, the price, the days
  between purchases, and how often you usually buy it. Ticking it off a grocery
  list logs a purchase automatically; you can also log one by hand.
- **Used in recipes**: every saved recipe that calls for it.
- Anything at 20% or less is outlined amber; 10% or less is red, and
  empty ones are greyed out.

### Adding an ingredient
A three-step wizard:
1. **Find it**: type a name. It checks what you already have (so you don't add
   duplicates) and searches two free databases:
   - [TheMealDB](https://www.themealdb.com/) ingredient list: ~600 generic
     ingredients, each with a clean product photo and a short description.
   - [Open Food Facts](https://world.openfoodfacts.org/): packaged products
     with brands, sizes and front-of-pack photos (good Canadian and Kirkland coverage).
   Or just use the name as typed.
   **📷 Scan barcode** opens the camera: take a photo of the barcode (it's read on the Pi and
   not kept), or type the number into the search box. Name, brand, size and photo come from Open
   Food Facts. If you already have it, you can add one more packet; if it looks like
   something you have, you can add it as a refill. A code that isn't listed is saved with
   the name you type.
2. **Details & picture**: check the name, brand, category and description,
   then choose a picture from the search results, upload or take a photo, or
   paste an image URL (a web page's link works too, using its main picture).
3. **Where it lives**: kitchen spot, pantry spot, both or neither, each with a
   container, a fill level, an optional date and (for the pantry) a refill quantity and price.

Two boxes at the end leave a request on the **Claude notes** page: **Claude review
description** (is the import right, does it read like the others, is the category right)
and **Claude create container image** (draw one in the same style).

Opening the wizard from inside a shelf or bin pre-selects that spot.

### Running low
Everything at or below 20%, split into **Empty**, **10% or less** and **20%
or less**, with a filter for Everywhere / Kitchen / Pantry. Each item has an
add-to-list button and a Full button, and each section has **Add all to a list**.

### Dates
Everything whose date has passed or is coming up in the next 2 months, soonest first.
Yellow is best before and red is expires; both are softer until the day has passed. Empty
spots aren't listed. The **📅 Dates** button on the home, Kitchen and Pantry pages counts what's
past its date, or what's coming up when nothing is. **Used up** marks the spot empty.

### Lists
- A list is for **groceries**, **packing** or **chores**, picked when you make it (or
  under **Edit**). Packing and chore lists have their own symbol instead of a store, and
  what's on them never counts as shopping: no purchases, put-away or matching ingredients.
- **Save to reuse** keeps an unticked copy under **Saved**, to start new lists from; saving
  again under the same name offers to replace it. A finished list can be used again too.
  **Uncheck all** starts a packing, chore or pinned list over.
- Each grocery list is a card with its store's logo and what's left to buy. Pick the
  store when making or editing a list; Costco, Superstore, Canadian Tire, Home
  Depot and IKEA have logos (also found from a name like "Costco run"), and
  anything else gets a grocery bag. To add one, put an image in
  `static/stores/` and a line in `STORES` in `lists.js`.
- A checklist per list. Add things by hand (autocompletes your ingredients),
  from an ingredient card, from Running Low, or from a recipe. Items show
  where they came from (pantry / kitchen / recipe) and where they live.
- **New list**: name it, or leave it blank and it's named after the date. You
  can also give it a store. The creation date is always kept.
- **Pinned lists** are for staples. They stay at the top and never finish.
- **Done shopping** (or packing, or chores) moves a list to **Finished lists** (a button at the bottom
  of the Lists page), where you can look back at past trips.
- Ticking off a tracked ingredient, or finishing a list, asks whether to add it to…

### Put away
Lists what you bought and where each item lives (every spot). **Put away**
sets that spot back to full, or adds what you bought to a spot that counts packets. Items without a home get a drop-down to choose one.

### Duplicates
- **Same thing, several spots**: one ingredient in two spots of the same
  space. **Combine here** pours the others into one (levels add up).
  If one spot tops up the other (a big jug and the bottle it fills), tap **♻️ Refill** on
  it in the ingredient's card: it gets a Refill tag and isn't listed here.
- **Similar names**: separately added ingredients that look like the same
  thing ("Flour" / "flours"). **Keep this one** merges the others into it,
  moving their stock, purchase history, grocery entries and recipe links.

### Logging in
Anyone on the network can look around. The first change on a device asks for a
**Koillection username and password** (the same login as movie-shelf), then
carries on with what you were doing. A device stays logged in for a year; log
out from the home screen footer. Passwords are checked against Koillection and
never stored. After 8 wrong passwords in 5 minutes, logging in pauses.
To log every device out, delete `data/secret_key` and restart the container.

### Recipes
- **From Paprika**: in Paprika, export in the *Paprika Recipe Format*
  (`.paprikarecipes`), then **+ Add recipe → Import from Paprika**. Photos,
  ratings, notes, dates and categories (as collections) come along. It runs in
  the background, and importing the same file again skips what's already here.
- **From a photo**: **+ Add recipe → From a photo** opens the camera or your
  pictures. Add up to 6 pages of a recipe (a cookbook, a card, a screenshot).
  The text is read on the Pi itself with [RapidOCR](https://github.com/RapidAI/RapidOCR),
  so photos never leave it, and they aren't saved. It takes 5 to 10 seconds a
  page, copes with columns, and opens in the editor beside your photos with
  doubtful amounts listed. Small printed fractions are its weak spot, joined-up
  handwriting mostly won't work, and two recipes in one photo run together.
- **Add**: import from a URL (uses [recipe-scrapers](https://github.com/hhursev/recipe-scrapers),
  which covers hundreds of sites plus any page with schema.org recipe data),
  **browse** TheMealDB's free recipe collection, **paste** a recipe's text, or
  type one in. Pasted text fills in the servings and times when it finds them. The
  source can be a link, or words like "Grandma" or a cookbook. Imports open in an editor so you can tidy the ingredients and
  directions before saving.
- An imported recipe comes with its categories already picked, from the site's own
  category, the title or the description, or a note that it couldn't tell. Change them before saving. If the photo a page
  names is missing, its link-preview picture is used.
- **Sections**: a recipe made of several parts keeps its headings ("Earl Grey Buttercream").
  They aren't numbered or crossed off. They're found when importing, pasting or reading a
  photo; in the editor, a heading is a line starting with `#`.
- Some big sites (Allrecipes, Serious Eats, Budget Bytes…) block automated
  imports. For those, copy the recipe in your browser and use **Paste recipe text**.
- A **recipe book** with 1–5 star ratings, collections (Breakfast, Lunch,
  Dinner, Dessert, Salad, Appetizer, Sides, Snack, Baking, Drinks, Component (things
  to cook with: broth, a spice mix, simple syrup); add or rename your own
  with ⚙️), filtering, and sorting by name, rating, date added, times made, last made or
  *missing ingredients*, each reversible with ⇅.
- In a recipe, each ingredient line is coloured by what you have:
  **green** in stock, **amber** low, **red** out, grey not tracked. Lines are
  matched to your ingredients automatically ("2 cups brown sugar" → Brown
  Sugar, "100g flour" → Plain Flour); tap 🔗 to fix a match or mark a line
  untracked. **Select missing** → **Add to list** sends what you're short of
  to a grocery list. Tap a direction step to cross it off while cooking.
- **Scale** a recipe (½× to 3×, or any number). Amounts inside the directions
  aren't scaled.
- **Units**: **US cups** or **Metric** converts every amount, pan size and
  temperature, with the original beside each ingredient; tap it again for the
  recipe as written. **Manual** turns each unit into a dropdown (tbsp to tsp,
  say), including ½, ⅓ and ¼ cup to count scoops. Picks last while
  Manual is on; turning it off puts every unit back. Weights and cups convert
  into each other only for things with a known density (`CUP_GRAMS` in
  `units.js`), and roughly for fresh produce (`ROUGH`,
  shown as "about", in pounds from 1 lb up); other weights become ounces and pounds, and other cups
  millilitres. If the recipe gives both units, its own figure is used.
- **Cooking mode**: large text, ingredients and steps to tick off, and the
  screen stays on (browsers only allow that over https). Your place is kept on
  the device for 12 hours.
- **I made this** logs a date, a rating (half stars) and how it went. See it on
  the recipe, or everything under **History**.

### Meal Plan
Monday to Sunday for any week: breakfast, lunch and dinner, with small spots
between them and after dinner for snacks or dessert. Tap a spot and type to
search your recipes, or use what you typed as a placeholder. Tap a planned meal
to open it, cook it, log it, move it or swap it. ⚠ shows how many of its
ingredients are low or out, and **Shop for this week** adds those to a list.

### What's for Dinner?
Picks a recipe, from Dinner or any other collection, leaving out what you made in the
last two weeks unless you untick that.
- **Help me choose**: three questions, such as what sounds good, how long you've got, or
  whether you're going to the store. The choices change each time; 🔀 deals new ones and
  Back undoes one.
- **Use what I have**: add ingredients and see the recipes that use some, most or all of them.
- **Surprise me**: one at random.

Then open it, put it on the meal plan, or ask for something else.

### Claude notes
**📝 Claude notes** on the home screen takes a note, up to 6 photos, or both, to go
through later with Claude on the command line. Photos are kept bigger than ingredient
pictures (1800 px) so small print stays readable. **Done** notes move to the bottom.

```bash
docker exec pantry-shelf python claude_notes.py                      # what's waiting, with photo paths
docker exec pantry-shelf python claude_notes.py done 3 "What I did"  # finish one, with a reply
```

## Where things are stored

| What | Where |
|---|---|
| Everything (locations, ingredients, stock, lists, put-away, purchases, recipes, meal plan, cooking log) | `data/pantry.db` (SQLite) |
| Ingredient, location and recipe pictures (≤600px) | `data/images/` |
| Weekly backups (newest 3) | `data/backups/` |
| Koillection mirror of each ingredient | the **Pantry** collection in Koillection |

`data/` is mounted into the container, so it survives rebuilds.

### Backups

The app backs itself up automatically: **once a week** it saves a copy of
the database and pictures to `data/backups/<date>_<time>/` and keeps the
**3 newest** (about three weeks of history). The home screen footer shows
when the last one was made.

- The database copy is made with SQLite's backup API, so it's consistent
  even while someone is using the app, and each one is integrity-checked.
- Pictures are hard-linked rather than copied. They never change once
  saved, so this costs no extra disk space, and a picture deleted later
  still exists in any backup that uses it.
- A backup is due 7 days after the previous one. The app checks hourly,
  and the first one is made a minute after the app first starts.
- Make one right now (before a big clean-up, say) with **Back up now** in the
  home screen footer, once logged in.
- Change the schedule in `docker-compose.yml` with `BACKUP_INTERVAL_DAYS`
  and `BACKUP_KEEP`.

These live on the Pi's own disk, so they protect against mistakes and a
corrupted database, not against the disk failing. For that, include
`/home/pi/Scripts/pantry-shelf/data` in an off-Pi backup (e.g. Backrest).

### Rolling back to a backup

```bash
cd /home/pi/Scripts/pantry-shelf
./restore.sh                      # lists backups, newest first
./restore.sh 2026-11-18_031500    # roll back to that one
```

`restore.sh` stops the container, moves the current database and pictures
aside to `data/pre-restore-<time>/`, puts the chosen backup in place, and
starts the container again. Anything changed since that backup is lost from
the app, but it's kept in the `pre-restore-` folder.

**Undoing a restore** (going back to how things were just before it):

```bash
cd /home/pi/Scripts/pantry-shelf
docker compose stop pantry-shelf
sudo rm -rf data/pantry.db data/pantry.db-wal data/pantry.db-shm data/images
sudo mv data/pre-restore-<time>/* data/
sudo rmdir data/pre-restore-<time>
docker compose start pantry-shelf
```

**By hand** (if the script can't be used): stop the container; delete
`data/pantry.db`, `data/pantry.db-wal` and `data/pantry.db-shm` (the last two
may not exist, and stale ones would corrupt the restored copy); copy
`data/backups/<name>/pantry.db` to `data/pantry.db`; replace `data/images`
with `cp -al data/backups/<name>/images data/images`; start the container.

The `pre-restore-` folders aren't cleaned up automatically. Delete them
once you're happy with the restore.

Restoring the database doesn't change the Koillection mirror. To bring
Koillection back in line, use **Re-send to Koillection** in the home screen
footer.

### Koillection mirror
Koillection isn't a great fit as the database here: levels change daily,
and lists, purchase logs and recipe links don't map onto it. Fetching item
fields one by one would also make every screen slow. So the app's own SQLite
file is the source of truth, and each ingredient is pushed (in the
background) to a Koillection **Pantry** collection as an item with its
picture and these text fields:

`Category`, `Brand`, `Kitchen Location`, `Kitchen Level`, `Pantry Location`,
`Pantry Level`, `Container`, `Status` (Stocked / Needs restock / Archived), `Description`.

It's one-way: edits made in Koillection are overwritten the next time that
ingredient changes here. Deleting or merging an ingredient deletes its
Koillection item. The home screen footer shows the mirror's status. To push
everything again, use **Re-send to Koillection** beside it (when logged in).
Turn it off with `KOI_MIRROR=0`. Credentials come from `KOILLECTION_*`
environment variables or koicli's `~/.config/koicli/config.toml` (shared
with movie-shelf).

## Architecture

```
app.py            Flask routes (thin)
store.py          Business logic: snapshot, locations, ingredients/stock, lists, put-away, recipes, duplicates
auth.py           Koillection-account login; every change needs it
meals.py          Meal plan and cooking log
paprika.py        Paprika export importer (background job)
barcode.py        Reads a barcode from a photo (zxing-cpp) and looks it up
recipe_text.py    Finds section headings and guesses categories
photo.py          Reads a recipe out of photos (RapidOCR, in its own process)
claude_notes.py   Notes and photos for Claude, plus the command that reads them
db.py             SQLite schema + connection helpers
sources.py        TheMealDB / Open Food Facts lookups, image download+resize, recipe import/paste, line matching
koi_mirror.py     Background one-way push to Koillection
backup.py         Weekly database + picture backups, keeps 3
restore.sh        Roll back to a backup
koillection_client.py  Koillection REST client (copied from movie-shelf)
static/
  index.html      Shell
  style.css       movie-shelf palette + shelf/bin visuals
  core.js         State, router, modals, toasts, home, search
  places.js       Kitchen / Pantry / bins, location editor
  photos.js       Fits ingredient photos to the dark page: removes white backgrounds, frames the rest
  ingredient.js   Ingredient card, add wizard, image picker, add-to-grocery
  scan.js         Scanner on the home page (things coming and going)
  lists.js        Running low, dates, put away, duplicates, grocery lists
  recipes.js      Recipe book, import/photo/browse/paste, editor
  units.js        Scaling and US ↔ metric conversion
  cook.js         Cooking mode, "I made this" log
  plan.js         Weekly meal plan
  dinner.js       What's for dinner?
  notes.js        Claude notes
  jars.js, scenes.js  Container and home button drawings
```

The browser loads everything once from `/api/snapshot` (a home pantry is
small) and reloads it after each change, and every minute so a list ticked
on one phone shows up on another. Viewing needs no login, so it's still meant
for the home network.

## Installation

```bash
cd /home/pi/Scripts/pantry-shelf
docker compose up -d --build
```

`static/` is mounted read-only, so UI edits only need a browser refresh.
Python changes need `docker compose up -d --build`.
