const { expect, test } = require("@playwright/test");

async function readCanvasStats(page, waitMs = 700) {
  await page.waitForTimeout(waitMs);

  return page.locator("canvas").first().evaluate((canvas) => {
    const copy = document.createElement("canvas");
    copy.width = canvas.width;
    copy.height = canvas.height;
    const context = copy.getContext("2d");

    if (context === null) {
      return { nonEmpty: 0, colors: 0, width: canvas.width, height: canvas.height };
    }

    context.drawImage(canvas, 0, 0);
    const pixels = context.getImageData(0, 0, copy.width, copy.height).data;
    let nonEmpty = 0;
    const colors = new Set();

    for (let i = 0; i < pixels.length; i += 548) {
      const r = pixels[i];
      const g = pixels[i + 1];
      const b = pixels[i + 2];
      const a = pixels[i + 3];

      if (a > 0 && r + g + b > 30) {
        nonEmpty += 1;
      }

      colors.add(`${r >> 4}:${g >> 4}:${b >> 4}`);
    }

    return { nonEmpty, colors: colors.size, width: canvas.width, height: canvas.height };
  });
}

test("menu opens record and starts a nonblank 3d game", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: "3D Tetris" })).toBeVisible();
  await page.getByRole("button", { name: "Посмотреть рекорд" }).click();
  await expect(page.getByText("Рекорд: 0")).toBeVisible();
  await page.getByRole("button", { name: "Начать" }).click();
  await expect(page.locator("canvas")).toBeVisible();

  const stats = await readCanvasStats(page);
  expect(stats.width).toBeGreaterThan(300);
  expect(stats.height).toBeGreaterThan(300);
  expect(stats.nonEmpty).toBeGreaterThan(120);
  expect(stats.colors).toBeGreaterThan(8);

  const backStats = await readCanvasStats(page, 6100);
  expect(backStats.nonEmpty).toBeGreaterThan(120);
  expect(backStats.colors).toBeGreaterThan(8);

  await page.keyboard.press("Space");
  const score = await page.locator(".hud div").filter({ hasText: "Счет" }).locator("strong").innerText();
  expect(Number(score)).toBeGreaterThan(0);
});

test("game canvas is framed on a mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/");
  await page.getByRole("button", { name: "Начать" }).click();
  await expect(page.locator("canvas")).toBeVisible();

  const stats = await readCanvasStats(page);
  expect(stats.width).toBeGreaterThan(300);
  expect(stats.height).toBeGreaterThan(600);
  expect(stats.nonEmpty).toBeGreaterThan(90);
});
