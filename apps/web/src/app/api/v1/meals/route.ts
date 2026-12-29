import { NextRequest, NextResponse } from "next/server";
import { getAuthContext } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { publishHouseholdEvent } from "@/lib/sse";
import { CreateRecipeSchema, UpsertMealSchema } from "@/lib/validation";

export async function GET(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const [meals, recipes] = await Promise.all([
    prisma.mealPlan.findMany({
      where: { householdId: auth.householdId },
      include: { recipe: { select: { id: true, title: true, ingredientsJson: true } } },
      orderBy: [{ mealDate: "asc" }, { slot: "asc" }],
    }),
    prisma.recipe.findMany({
      where: { householdId: auth.householdId },
      orderBy: { createdAt: "desc" },
    }),
  ]);

  return NextResponse.json({
    meals,
    recipes: recipes.map((r) => ({
      id: r.id,
      title: r.title,
      servings: r.servings,
      ingredients: JSON.parse(r.ingredientsJson) as string[],
    })),
  });
}

export async function POST(req: NextRequest) {
  const auth = await getAuthContext(req);
  if (!auth || !auth.userId) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const body = await req.json().catch(() => null);

  if (body?.kind === "recipe") {
    const parsed = CreateRecipeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: "Invalid recipe payload" }, { status: 400 });
    }
    const recipe = await prisma.recipe.create({
      data: {
        householdId: auth.householdId,
        title: parsed.data.title,
        ingredientsJson: JSON.stringify(parsed.data.ingredients),
        servings: parsed.data.servings,
      },
    });
    publishHouseholdEvent(auth.householdId, "daily.updated", recipe.id);
    return NextResponse.json({ recipe }, { status: 201 });
  }

  if (body?.kind === "generate-shopping" && typeof body.recipeId === "string") {
    const recipe = await prisma.recipe.findFirst({
      where: { id: body.recipeId, householdId: auth.householdId },
    });
    if (!recipe) {
      return NextResponse.json({ error: "Recipe not found" }, { status: 404 });
    }
    const ingredients = JSON.parse(recipe.ingredientsJson) as string[];
    const existing = await prisma.shoppingItem.findMany({
      where: { householdId: auth.householdId, checked: false },
      select: { name: true },
    });
    const existingNames = new Set(existing.map((e) => e.name.toLowerCase()));
    const toAdd = ingredients.filter((ing) => !existingNames.has(ing.toLowerCase()));

    if (toAdd.length > 0) {
      await prisma.shoppingItem.createMany({
        data: toAdd.map((name) => ({
          householdId: auth.householdId,
          name,
          category: "From Meal Plan",
          quantity: "1",
        })),
      });
    }
    publishHouseholdEvent(auth.householdId, "daily.updated", recipe.id);
    return NextResponse.json({ addedCount: toAdd.length });
  }

  const parsed = UpsertMealSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json({ error: "Invalid meal plan payload" }, { status: 400 });
  }

  const meal = await prisma.mealPlan.upsert({
    where: {
      householdId_mealDate_slot: {
        householdId: auth.householdId,
        mealDate: parsed.data.mealDate,
        slot: parsed.data.slot,
      },
    },
    create: {
      householdId: auth.householdId,
      mealDate: parsed.data.mealDate,
      slot: parsed.data.slot,
      title: parsed.data.title,
      recipeId: parsed.data.recipeId ?? null,
    },
    update: {
      title: parsed.data.title,
      recipeId: parsed.data.recipeId ?? null,
    },
  });

  publishHouseholdEvent(auth.householdId, "daily.updated", meal.id);
  return NextResponse.json({ meal }, { status: 201 });
}
