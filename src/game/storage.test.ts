import { beforeEach, describe, expect, it } from "vitest";
import { readHighScore, saveHighScore } from "./storage";

describe("high score storage", () => {
  beforeEach(() => {
    window.localStorage.clear();
  });

  it("returns zero when storage is empty", () => {
    expect(readHighScore()).toBe(0);
  });

  it("keeps the highest score", () => {
    expect(saveHighScore(120)).toBe(120);
    expect(saveHighScore(80)).toBe(120);
    expect(readHighScore()).toBe(120);
  });

  it("ignores invalid stored values", () => {
    window.localStorage.setItem("tetris3d.highScore", "nope");

    expect(readHighScore()).toBe(0);
  });
});
