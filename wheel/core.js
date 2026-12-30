// Fridge wheel: which foods go on the wheel and which three it stops on. No page code in here, so the tests run it as it is.
// Rules, in this order: what the person can't eat is out before anything is chosen; only foods found in their photos;
// three foods that share at least three of our dinners; if there are none, two such foods and a third found one.
(function (root) {
  // The app's own table (app/lib/mealCheck.ts ALLERGY_TO_TAGS and HARD_DIETS). wheel-tests/core.test.mjs holds the two equal.
  const ALLERGY = {
    nuts: ["peanuts", "tree nuts"], dairy: ["milk"], gluten: ["wheat", "oats"], shellfish: ["shellfish", "molluscs"], eggs: ["eggs"], soy: ["soy"],
    fish: ["fish"], sesame: ["sesame"], celery: ["celery"], mustard: ["mustard"], lupin: ["lupin"], sulphites: ["sulphites"], molluscs: ["molluscs"], buckwheat: ["buckwheat"],
  };
  const DIETS = ["vegetarian", "vegan", "pescatarian", "eggless-vegetarian", "no-pork", "no-beef", "no-pork-no-alcohol"];
  const LABELS = {
    nuts: "Nuts and peanuts", dairy: "Dairy", gluten: "Gluten", shellfish: "Shellfish", eggs: "Eggs", soy: "Soy", fish: "Fish", sesame: "Sesame", celery: "Celery",
    mustard: "Mustard", lupin: "Lupin", sulphites: "Sulphites", molluscs: "Molluscs", buckwheat: "Buckwheat (soba)", vegetarian: "Vegetarian", vegan: "Vegan",
    pescatarian: "Pescatarian", "eggless-vegetarian": "Vegetarian, no eggs", "no-pork": "No pork", "no-beef": "No beef", "no-pork-no-alcohol": "No pork or alcohol",
  };

  // Wheel name: [what it is called in a fridge or a recipe, what it is not, 1 = a dinner can be built on it]
  const FOODS = {
    Chicken: [/\bchicken\b/, /broth|stock|bouillon|soup|nugget|sausage/, 1], Beef: [/\bbeef\b|\bsteaks?\b/, /broth|stock|bouillon|jerky|sauce|seasoning|tuna|salmon|swordfish|halibut|\bcod\b|cauliflower|\bham\b|pork|turkey/, 1],
    Pork: [/\bpork\b/, /rind|sausage/, 1], Ham: [/\bham\b/, /$^/, 1], Bacon: [/\bbacon\b/, /\bbits\b/, 1], Sausage: [/sausage|chorizo|kielbasa/, /$^/, 1],
    Turkey: [/\bturkey\b/, /bacon|broth|sausage/, 1], Shrimp: [/\bshrimps?\b|\bprawns?\b/, /paste|chip/, 1], Salmon: [/\bsalmon\b/, /$^/, 1], Tuna: [/\btuna\b/, /$^/, 1],
    Tofu: [/\btofu\b/, /$^/, 1], Eggs: [/\beggs?\b/, /noodle|roll|nog|white|substitute|plant/, 1], Cheddar: [/cheddar/, /$^/], Mozzarella: [/mozzarella/, /$^/],
    Parmesan: [/parmesan|parmigiano/, /$^/], Feta: [/\bfeta\b/, /$^/], "Cream cheese": [/cream cheese/, /$^/], "Sour cream": [/sour cream/, /$^/],
    Yogurt: [/yogurt/, /drink|covered|pretzel/], Cream: [/heavy (whipping )?cream|whipping cream/, /$^/], Ranch: [/\branch\b/, /$^/], "Hot sauce": [/hot sauce|sriracha|buffalo sauce/, /$^/],
    "BBQ sauce": [/barbecue sauce|bbq sauce/, /$^/], "Soy sauce": [/soy sauce/, /$^/], Salsa: [/\bsalsa\b/, /$^/], Marinara: [/marinara|pasta sauce/, /$^/], Pesto: [/pesto/, /$^/],
    Hummus: [/hummus/, /$^/], Tortillas: [/tortillas?\b/, /chip/, 1], Bread: [/\bbread\b|baguette|\bbuns?\b/, /crumb|breaded/, 1], Pickles: [/\bpickles?\b/, /jalap/],
    Olives: [/\bolives?\b/, /\boil\b/], Spinach: [/spinach/, /$^/], Lettuce: [/lettuce|romaine/, /$^/], Kale: [/\bkale\b/, /$^/], Broccoli: [/broccoli/, /$^/, 1],
    Cauliflower: [/cauliflower/, /$^/, 1], Carrots: [/\bcarrots?\b/, /$^/], Celery: [/\bcelery\b/, /salt|seed/], "Bell pepper": [/bell peppers?/, /$^/],
    Tomatoes: [/\btomato(es)?\b/, /sauce|paste|canned|crushed|diced|puree|soup|sun|ketchup/], Cucumber: [/cucumbers?/, /$^/], Zucchini: [/zucchini/, /$^/, 1],
    Mushrooms: [/mushrooms?/, /soup/, 1], Corn: [/\bcorn\b/, /starch|tortilla|chip|syrup|meal|bread|dog/], "Green beans": [/green beans?/, /$^/], Asparagus: [/asparagus/, /$^/],
    Cabbage: [/cabbage|coleslaw/, /$^/], Avocado: [/avocados?/, /\boil\b/], Potatoes: [/\bpotato(es)?\b/, /sweet|chip/, 1], "Sweet potato": [/sweet potato(es)?/, /$^/, 1],
    Lemon: [/\blemons?\b|lemon juice/, /pepper|ade\b/], Lime: [/\blimes?\b|lime juice/, /$^/], Jalapeno: [/jalape/, /$^/], "Black beans": [/black beans?/, /sauce/, 1],
    Chickpeas: [/chickpeas?|garbanzo/, /flour/, 1], Rice: [/\brice\b/, /vinegar|noodle|paper|wine|krispies|cake/, 1], Pasta: [/\bpasta\b|penne|spaghetti|linguine|rigatoni|fettuccine/, /sauce/, 1],
    Peas: [/\bpeas\b/, /chick|snap|snow|black.?eyed/],
  };
  // "cashew cheddar", "oat milk", "gluten-free bread": another food than the plain one, so it never counts as it
  const OTHER_KIND = /vegan|plant|dairy[- ]free|non[- ]dairy|gluten[- ]free|eggless|egg[- ]free|meatless|imitation|almond|cashew|coconut|oat |soy (milk|yogurt|cheese|chorizo|cream)/;
  const known = new Map(); // the catalog has 25,000 ingredient lines and far fewer names
  const nameOf = (raw) => {
    const s = String(raw || "").toLowerCase().trim();
    if (!known.has(s)) known.set(s, !s || OTHER_KIND.test(s) ? [] : Object.keys(FOODS).filter((k) => FOODS[k][0].test(s) && !FOODS[k][1].test(s)));
    return known.get(s);
  };
  // Found in the fridge, shown on the wheel, never stopped on. fruit = fine next to any food rule.
  const EXTRA = [
    ["Strawberries", /strawberr/, 1], ["Blueberries", /blueberr/, 1], ["Grapes", /\bgrapes?\b/, 1], ["Apples", /\bapples?\b/, 1], ["Oranges", /\boranges?\b/, 1], ["Mango", /\bmango/, 1],
    ["Pears", /\bpears?\b/, 1], ["Ketchup", /ketchup/], ["Mayo", /mayo/], ["Mustard", /mustard/], ["Milk", /^(whole |skim |2% |1% )?milk$/], ["Butter", /^(salted |unsalted )?butter$/],
    ["Cheese", /^((shredded|sliced|string) )?cheese( slices)?$/], ["Pizza", /\bpizza\b/], ["Ice cream", /ice cream/], ["Jam", /\bjam\b|\bjelly\b/],
  ];
  const NOT_FRUIT = /juice|jam|jelly|yogurt|syrup|sauce|cider|vinegar|soda|cake|bar\b|candy|ice cream|sorbet|milk|muffin|\bpies?\b|waffle|shake|smoothie|cereal|oat/;

  /** The dinners this person can eat. A dinner whose tags cannot be read is out as soon as there is any rule. */
  function allowed(dinners, rules) {
    const tags = new Set(), diets = [];
    for (const r of rules || []) {
      if (Object.prototype.hasOwnProperty.call(ALLERGY, r)) ALLERGY[r].forEach((t) => tags.add(t));
      else if (DIETS.includes(r)) diets.push(r);
      else throw new Error("unknown food rule"); // never drop a rule in silence
    }
    if (!tags.size && !diets.length) return dinners.slice();
    return dinners.filter((d) => Array.isArray(d.contains_allergens) && Array.isArray(d.diet_tags) && !d.contains_allergens.some((t) => tags.has(t)) && diets.every((x) => d.diet_tags.includes(x)));
  }

  // A food someone ticked off never shows on their wheel, even when an allowed dinner uses its safe cousin (turkey bacon, corn tortillas).
  const MEAT = ["Chicken", "Beef", "Pork", "Ham", "Bacon", "Sausage", "Turkey"], SEA = ["Shrimp", "Salmon", "Tuna"], PIG = ["Pork", "Ham", "Bacon", "Sausage"];
  const MILKY = ["Cheddar", "Mozzarella", "Parmesan", "Feta", "Cream cheese", "Sour cream", "Yogurt", "Cream", "Ranch", "Pesto"];
  const HIDE = {
    nuts: ["Pesto"], dairy: MILKY, gluten: ["Bread", "Tortillas", "Pasta", "Soy sauce"], shellfish: ["Shrimp"], eggs: ["Eggs", "Ranch"], soy: ["Tofu", "Soy sauce"], fish: ["Salmon", "Tuna"],
    sesame: ["Hummus"], celery: ["Celery"], mustard: ["BBQ sauce", "Ranch"], lupin: [], sulphites: [], molluscs: [], buckwheat: [],
    vegetarian: [...MEAT, ...SEA], vegan: [...MEAT, ...SEA, ...MILKY, "Eggs"], pescatarian: MEAT, "eggless-vegetarian": [...MEAT, ...SEA, "Eggs", "Ranch"],
    "no-pork": PIG, "no-pork-no-alcohol": PIG, "no-beef": ["Beef", "Sausage"],
  };

  const key = (foods) => foods.slice().sort().join("+");
  // Dinner sets Roland saw and liked in the mock-up: these go first when the food is there.
  const LIKED = new Set([["Beef", "Pickles", "Cheddar"], ["Beef", "Cheddar", "Sour cream"], ["Beef", "Mozzarella", "Marinara"], ["Chicken", "Tortillas", "Cheddar"], ["Chicken", "Spinach", "Parmesan"],
    ["Chicken", "Hot sauce", "Ranch"], ["Shrimp", "Parmesan", "Lemon"], ["Bacon", "Cheddar", "Potatoes"], ["Sausage", "Bell pepper", "Marinara"], ["Sausage", "Spinach", "Parmesan"]].map(key));

  const LIKED_DINNERS = new Set(["e5a98b96-74ca-535d-972f-c791eecc7ba8","d0c7dc99-d8c8-5ee0-9e82-4375cc95af8b","1adc7a49-0b14-5dd5-b098-706398208cec","89835f44-a47a-59cd-a94f-c06ecf57ca7f","28870194-96c9-53fa-9565-f50bd3dc32c1","09b50bbf-77f5-5441-9bb1-f1f0eea22168","7562c87a-4d66-554a-800c-395bc2413246","7a99fabd-2a84-5f81-9be9-a58683c6a9b1","617f92f5-6cfb-51a1-b98d-5c451f5bc36c","8d700eff-6616-5a6e-bb89-6cf7713df0dd","db906ab3-ec52-5485-ac17-5c676937a54f","e3003894-bb8d-5dc4-a209-c675b19c80b3","0c5ab34e-9e4c-5fc0-b909-b8f572810fe3","f0569def-d146-58ab-9055-438496d834e6","1bc292ae-1313-5025-a38d-b4f46889d4fc","af1d2596-83dd-5133-bf13-dd4aebbe4d6f","3d047b98-359f-5e68-823b-bcacf5bb1e63","b4c49dc8-2a65-50be-af8a-1b6975aecd0a","3d67ed21-86c8-59f9-8dd3-48324aa31157","5e429bd8-9c7e-5892-befa-b2cf1bcdf27b","9ca9af26-3efd-5952-820c-ac481c53851f","fa600587-cb0e-54bf-97d5-6ba8897f9f27","a11a2216-db08-5bcd-9eab-5d6f5b09f7b2","a3e95a83-f3ae-55ad-a64e-ae8932ab4910","2021040e-bfdb-5ffb-875a-4302567cb574","78f80f5b-3f30-58cb-862a-24b2be0656de","b633e25d-25d9-5042-b4bb-44a06021d120","33dadf7f-bf04-57be-a5ea-722e070defbe","9756a20f-b2af-5003-84b0-474df83b2b3b","a466b594-7f79-5f31-9516-6390a339fab0"]);
  // Everyday dinners before unusual ones: his thirty, then the kitchens most people here cook from and the app's own top dinners.
  const FAMILIAR = new Set(["american", "italian", "mexican"]);
  const rank = (x) => x.gap - (LIKED_DINNERS.has(x.d.id) ? 50 : 0) - (FAMILIAR.has(x.d.cuisine) ? 4 : 0) - (x.d.top_rank ? 2 : 0);

  const read = new WeakMap(); // each dinner's foods, worked out once
  function foodsOf(d) {
    if (!read.has(d)) {
      const all = d.recipe_ingredients || [], must = all.filter((i) => !i.optional).map((i) => nameOf(i.name));
      read.set(d, { must, mustSet: new Set(must.flat()), allSet: new Set(all.flatMap((i) => nameOf(i.name))) });
    }
    return read.get(d);
  }

  /** Everything the page needs: { slices, sets }. sets = [{ pick: 3 foods, dinners: 3 }], best first. Empty sets = take another photo. */
  function plan(found, dinners, rules, rand) {
    rand = rand || Math.random;
    const strict = (rules || []).length > 0;
    const ok = allowed(dinners, rules).map((d) => {
      // toppings marked optional (cheddar on Sloppy Joes) count only for someone with no food rules
      const r = foodsOf(d); return { d, foods: strict ? r.mustSet : r.allSet, must: r.must };
    });
    const possible = new Set(ok.flatMap((x) => [...x.foods]));
    // a food no allowed dinner uses is not shown: someone without dairy never sees Cheddar on their wheel
    const hidden = new Set((rules || []).flatMap((r) => HIDE[r]));
    const mine = [...new Set((found || []).flatMap(nameOf))].filter((f) => possible.has(f) && !hidden.has(f));
    const have = new Set(mine);
    const triples = new Map(), pairs = new Map();
    const add = (m, k, foods, x) => { if (!m.has(k)) m.set(k, { foods, list: [] }); m.get(k).list.push(x); };
    for (const x of ok) {
      const h = [...x.foods].filter((f) => have.has(f)).sort();
      x.gap = x.must.filter((names) => !names.some((f) => have.has(f))).length; // left to buy
      for (let i = 0; i < h.length; i++) for (let j = i + 1; j < h.length; j++) {
        add(pairs, h[i] + "+" + h[j], [h[i], h[j]], x);
        for (let k = j + 1; k < h.length; k++) add(triples, h[i] + "+" + h[j] + "+" + h[k], [h[i], h[j], h[k]], x);
      }
    }
    // the dinners with the least left to buy, then the best photo; one of each name
    const best = (list) => {
      const names = new Set();
      return list.slice().sort((a, b) => rank(a) - rank(b) || (b.d.photo_score || 0) - (a.d.photo_score || 0)).filter((x) => !names.has(x.d.name) && names.add(x.d.name)).slice(0, 3);
    };
    const main = (foods) => foods.some((f) => FOODS[f][2]);
    const worth = (s) => (LIKED.has(key(s.foods)) ? 200 : 0) - s.top.reduce((a, x) => a + rank(x), 0) / 3 + rand() * 3;
    const ranked = (m) => [...m.values()].filter((s) => main(s.foods)).map((s) => ({ foods: s.foods, top: best(s.list) })).filter((s) => s.top.length === 3)
      .map((s) => ({ ...s, w: worth(s) })).sort((a, b) => b.w - a.w);
    // the same dinner does not come back in the next sets while there is something else
    const spread = (list) => {
      const used = new Set(), first = [], later = [];
      for (const s of list) (s.top.filter((x) => used.has(x.d.id)).length > 1 ? later : (s.top.forEach((x) => used.add(x.d.id)), first)).push(s);
      return first.concat(later);
    };
    let sets = spread(ranked(triples)).slice(0, 12).map((s) => ({ pick: s.foods, dinners: s.top.map((x) => x.d), all: true }));
    if (sets.length < 3) {
      const more = spread(ranked(pairs)).filter((s) => !sets.some((t) => s.foods.every((f) => t.pick.includes(f)))).slice(0, 6 - sets.length);
      for (const s of more) {
        // third stop: the found food most of these three dinners use, else any other one
        const rest = mine.filter((f) => !s.foods.includes(f)).map((f) => [f, s.top.filter((x) => x.foods.has(f)).length + rand() * 0.5]).sort((a, b) => b[1] - a[1]);
        if (!rest.length) continue;
        const pick = s.foods.concat(rest[0][0]);
        sets.push({ pick, dinners: s.top.map((x) => ({ ...x.d, uses: pick.filter((f) => x.foods.has(f)) })), all: false });
      }
    }
    // slices: every food a set needs, then the rest, 18 at most
    const need = [...new Set(sets.flatMap((s) => s.pick))];
    const extra = EXTRA.filter(([, re, fruit]) => (fruit || !strict) && (found || []).some((f) => { const s = String(f).toLowerCase(); return re.test(s) && !OTHER_KIND.test(s) && !(fruit && NOT_FRUIT.test(s)); })).map((e) => e[0]);
    const slices = [...new Set(need.concat(mine, extra))].slice(0, 18);
    sets = sets.filter((s) => s.pick.every((f) => slices.includes(f)));
    for (let i = slices.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [slices[i], slices[j]] = [slices[j], slices[i]]; }
    return { slices, sets };
  }

  const NAMES = new Set([...Object.keys(FOODS), ...EXTRA.map((x) => x[0])]);
  const api = { ALLERGY, DIETS, LABELS, FOODS, HIDE, NAMES, nameOf, allowed, plan };
  if (typeof module !== "undefined" && module.exports) module.exports = api; else root.WheelCore = api;
})(typeof window !== "undefined" ? window : globalThis);
