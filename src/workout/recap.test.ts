import { expect, test } from "vitest";
import { splitRecap } from "./recap";

test("separates a spoken recap without converting units", () => {
  expect(
    splitRecap("Aaj maine 3 sets squats kiye, 10 push-ups aur 15 minute walk ki."),
  ).toEqual(["3 sets squats", "10 push-ups", "15 minute walk"]);
  expect(
    splitRecap("Today, I did three sets of squats, ten push-ups and a fifteen minute walk."),
  ).toEqual(["three sets of squats", "ten push-ups", "a fifteen minute walk"]);
});
test("keeps weights and set counts together", () => {
  expect(splitRecap("3 sets of 10 curls with 7.5 kg and 2 km walk")).toEqual([
    "3 sets of 10 curls with 7.5 kg",
    "2 km walk",
  ]);
  expect(splitRecap("10 squats 8 push ups 15 minute walk")).toHaveLength(3);
  expect(splitRecap("  , ; ")).toEqual([]);
});
