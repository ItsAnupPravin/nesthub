"use client";

import { useCallback, useEffect, useState } from "react";
import { Check, Plus, ShoppingCart, Trash2 } from "lucide-react";
import { AppShell } from "@/components/AppShell";
import { AuthGate } from "@/components/AuthGate";
import { useHouseholdStream } from "@/lib/useHouseholdStream";

interface MealItem {
  id: string;
  mealDate: string;
  slot: string;
  title: string;
}

interface RecipeItem {
  id: string;
  title: string;
  ingredients: string[];
  servings: number;
}

interface ShoppingItem {
  id: string;
  name: string;
  category: string;
  quantity: string;
  checked: boolean;
}

export default function MealsAndShoppingPage() {
  const [authenticated, setAuthenticated] = useState<boolean | null>(null);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [household, setHousehold] = useState({ name: "NestHub", timezone: "Europe/Stockholm" });
  const [meals, setMeals] = useState<MealItem[]>([]);
  const [recipes, setRecipes] = useState<RecipeItem[]>([]);
  const [shopping, setShopping] = useState<ShoppingItem[]>([]);

  const [mealDate, setMealDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [mealTitle, setMealTitle] = useState("");
  const [recipeTitle, setRecipeTitle] = useState("");
  const [recipeIngredients, setRecipeIngredients] = useState("");
  const [shopName, setShopName] = useState("");

  const loadData = useCallback(async () => {
    const meRes = await fetch("/api/v1/auth/me");
    if (!meRes.ok) {
      const err = await meRes.json().catch(() => ({ needsSetup: false }));
      setAuthenticated(false);
      setNeedsSetup(Boolean(err.needsSetup));
      return;
    }
    const me = await meRes.json();
    setAuthenticated(true);
    setHousehold({ name: me.auth.householdName, timezone: me.auth.householdTimezone });

    const [mRes, sRes] = await Promise.all([fetch("/api/v1/meals"), fetch("/api/v1/shopping")]);
    if (mRes.ok) {
      const mData = await mRes.json();
      setMeals(mData.meals ?? []);
      setRecipes(mData.recipes ?? []);
    }
    if (sRes.ok) {
      const sData = await sRes.json();
      setShopping(sData.items ?? []);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const sseConnected = useHouseholdStream(Boolean(authenticated), loadData);

  async function saveMeal(e: React.FormEvent) {
    e.preventDefault();
    if (!mealTitle.trim()) return;
    await fetch("/api/v1/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ mealDate, slot: "DINNER", title: mealTitle }),
    });
    setMealTitle("");
    loadData();
  }

  async function saveRecipe(e: React.FormEvent) {
    e.preventDefault();
    if (!recipeTitle.trim()) return;
    const ingredients = recipeIngredients
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    await fetch("/api/v1/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        kind: "recipe",
        title: recipeTitle,
        ingredients: ingredients.length > 0 ? ingredients : [recipeTitle],
      }),
    });
    setRecipeTitle("");
    setRecipeIngredients("");
    loadData();
  }

  async function generateShopping(recipeId: string) {
    await fetch("/api/v1/meals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ kind: "generate-shopping", recipeId }),
    });
    loadData();
  }

  async function addShopItem(e: React.FormEvent) {
    e.preventDefault();
    if (!shopName.trim()) return;
    await fetch("/api/v1/shopping", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: shopName }),
    });
    setShopName("");
    loadData();
  }

  async function toggleShop(item: ShoppingItem) {
    await fetch("/api/v1/shopping", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id: item.id, checked: !item.checked }),
    });
    loadData();
  }

  async function clearChecked() {
    await fetch("/api/v1/shopping", { method: "DELETE" });
    loadData();
  }

  if (authenticated === null) {
    return <div className="min-h-screen bg-nest-bg grid place-items-center text-nest-muted">Loading...</div>;
  }
  if (!authenticated) {
    return <AuthGate needsSetup={needsSetup} onAuthenticated={loadData} />;
  }

  return (
    <AppShell householdName={household.name} timezone={household.timezone} sseConnected={sseConnected}>
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="space-y-6">
          <div className="bg-nest-surface border border-nest-line rounded-[18px] p-5 space-y-4">
            <h1 className="text-xl font-serif font-medium">Meal Plan (Dinner)</h1>
            <form onSubmit={saveMeal} className="flex flex-wrap gap-2">
              <input
                type="date"
                value={mealDate}
                onChange={(e) => setMealDate(e.target.value)}
                className="min-h-[42px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
              />
              <input
                type="text"
                required
                placeholder="Dinner title..."
                value={mealTitle}
                onChange={(e) => setMealTitle(e.target.value)}
                className="flex-1 min-h-[42px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
              />
              <button type="submit" className="min-h-[42px] px-3.5 rounded-xl bg-nest-accent text-white text-sm font-semibold">
                Save
              </button>
            </form>
            <ul className="space-y-2">
              {meals.map((m) => (
                <li key={m.id} className="p-3 rounded-xl bg-nest-paper border border-nest-line flex justify-between text-sm">
                  <span className="font-medium">{m.title}</span>
                  <span className="text-xs text-nest-muted">{m.mealDate}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="bg-nest-surface border border-nest-line rounded-[18px] p-5 space-y-4">
            <h2 className="text-lg font-semibold">Recipes</h2>
            <form onSubmit={saveRecipe} className="space-y-2">
              <input
                type="text"
                required
                placeholder="Recipe name..."
                value={recipeTitle}
                onChange={(e) => setRecipeTitle(e.target.value)}
                className="w-full min-h-[42px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Ingredients (comma-separated)..."
                  value={recipeIngredients}
                  onChange={(e) => setRecipeIngredients(e.target.value)}
                  className="flex-1 min-h-[42px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
                />
                <button type="submit" className="min-h-[42px] px-3.5 rounded-xl bg-nest-accent text-white text-sm font-semibold">
                  Add
                </button>
              </div>
            </form>
            <ul className="space-y-2">
              {recipes.map((r) => (
                <li key={r.id} className="p-3 rounded-xl bg-nest-paper border border-nest-line flex items-center justify-between gap-2">
                  <div>
                    <div className="font-medium text-sm">{r.title}</div>
                    <div className="text-xs text-nest-muted">{r.ingredients.join(", ")}</div>
                  </div>
                  <button
                    type="button"
                    onClick={() => generateShopping(r.id)}
                    className="min-h-[36px] px-3 rounded-lg bg-nest-green text-nest-accent text-xs font-semibold flex items-center gap-1"
                  >
                    <ShoppingCart className="w-3.5 h-3.5" />
                    <span>+ Shopping</span>
                  </button>
                </li>
              ))}
            </ul>
          </div>
        </section>

        <section className="bg-nest-surface border border-nest-line rounded-[18px] p-5 space-y-4 h-fit">
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-serif font-medium">Shopping List</h2>
            <button
              type="button"
              onClick={clearChecked}
              className="min-h-[36px] px-3 rounded-lg border border-nest-line text-xs flex items-center gap-1 hover:bg-nest-rose"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Clear checked</span>
            </button>
          </div>
          <form onSubmit={addShopItem} className="flex gap-2">
            <input
              type="text"
              required
              placeholder="Quick add item..."
              value={shopName}
              onChange={(e) => setShopName(e.target.value)}
              className="flex-1 min-h-[42px] px-3 rounded-xl bg-nest-paper border border-nest-line text-sm"
            />
            <button type="submit" className="min-h-[42px] px-3.5 rounded-xl bg-nest-accent text-white text-sm font-semibold flex items-center gap-1">
              <Plus className="w-4 h-4" />
              <span>Add</span>
            </button>
          </form>
          <ul className="divide-y divide-nest-line">
            {shopping.map((item) => (
              <li key={item.id} className="py-2.5 flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => toggleShop(item)}
                  className={`w-9 h-9 rounded-lg border grid place-items-center ${
                    item.checked ? "bg-nest-accent border-nest-accent text-white" : "border-nest-line bg-nest-paper"
                  }`}
                >
                  {item.checked ? <Check className="w-4 h-4" /> : null}
                </button>
                <div className={item.checked ? "line-through text-nest-muted" : ""}>
                  <div className="text-sm font-medium">{item.name}</div>
                  <div className="text-xs text-nest-muted">{item.category}</div>
                </div>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </AppShell>
  );
}
