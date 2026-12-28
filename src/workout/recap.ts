// Keep the user's wording, especially weights, distances and set/rep pairs.
export function splitRecap(text: string) {
  const chunks = text
    .trim()
    .replace(/^(?:(?:today|i|did|also|completed|aaj|maine)\b[ ,]*)+/i, "")
    .split(/(?:[,;!\n]+|\.(?!\d)|\b(?:and then|and|then|aur|phir|plus)\b|और|फिर)\s*/iu);
  const entries: string[] = [];
  for (const chunk of chunks) {
    const part = chunk.trim();
    if (!part) continue;
    // A translated transcript may lack punctuation. Split only after a named movement.
    for (const item of part.split(
      /(?<=\b(?:squats?|push[ -]?ups?|sit[ -]?ups?|pull[ -]?ups?|lunges?|curls?|planks?|walk|run|burpees?|crunches?|jumping jacks))\s+(?=\d+\s+(?!kg\b|lbs?\b))/i,
    )) {
      const clean = item.replace(/\s+(?:kiye|kiya|ki|kare)$/i, "").trim();
      if (clean) entries.push(clean);
    }
  }
  return entries;
}
