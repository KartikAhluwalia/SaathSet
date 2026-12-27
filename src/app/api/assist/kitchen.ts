export const kitchenPrompts = {
  meal: "Read an Indian meal log. Return JSON {portion:string,protein:number,carbs:number,fat:number,side:string}. Estimate grams for the entire described meal. State serving assumptions, including amounts, in portion. Suggest one optional complementary food considering stated preferences. For unclear quantities, unrelated input or uncertainty return {}. Never suggest restriction, weight loss, targets or medical advice.",
  recipe:
    "Turn the supplied family recipe into JSON {title:string,ingredients:string[],steps:string[]}. Preserve quantities and order, mark missing amounts as unspecified. Do not invent steps. Return {} for unrelated input.",
  pantry:
    "Suggest one simple Indian dish using listed ingredients and stated preferences. Return JSON {title:string,ingredients:string[],steps:string[]}. Include household measures for one serving. Do not invent available ingredients beyond water and salt. No medical, dieting or weight advice. Return {} if unclear.",
};
export type Mode = keyof typeof kitchenPrompts;
function line(x: unknown): x is string {
  return typeof x === "string" && !!x.trim() && x.length <= 300;
}
function list(x: unknown): x is string[] {
  return Array.isArray(x) && x.length > 0 && x.length <= 20 && x.every(line);
}
export function kitchenCard(mode: Mode, value: unknown) {
  if (!value || typeof value !== "object") return null;
  const v = value as Record<string, unknown>;
  if (mode === "meal") {
    if (!line(v.portion) || !line(v.side)) return null;
    const grams = [v.protein, v.carbs, v.fat];
    if (!grams.every((x) => typeof x === "number" && Number.isFinite(x) && x >= 0 && x <= 500))
      return null;
    const [p, c, f] = grams.map((x) => Math.round(Number(x)));
    return [
      v.portion,
      `Rough estimate · Protein ${p} g · Carbs ${c} g · Fat ${f} g`,
      `Optional side · ${v.side}`,
    ].join("\n");
  }
  if (!line(v.title) || !list(v.ingredients) || !list(v.steps)) return null;
  const card = [
    v.title,
    "",
    ...v.ingredients.map((x) => `• ${x}`),
    "",
    ...v.steps.map((x, i) => `${i + 1}. ${x}`),
  ].join("\n");
  return card.length <= 2200 ? card : null;
}
