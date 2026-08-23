import { chromium } from "playwright";

const url = process.argv[2] ?? "http://127.0.0.1:4173/";
const browser = await chromium.launch();
const errors = [];

async function check(name, fn) {
  try {
    await fn();
    console.log(`ok  ${name}`);
  } catch (err) {
    errors.push(`${name}: ${err.message}`);
    console.error(`fail ${name}: ${err.message}`);
  }
}

const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
const page = await context.newPage();
page.on("pageerror", (err) => errors.push(`pageerror: ${err.message}`));

await page.goto(url, { waitUntil: "networkidle" });

await check("no setup gate", async () => {
  const heading = await page.locator(".signal h1").innerText();
  if (!heading) throw new Error("missing status heading");
  if (await page.getByRole("button", { name: "Enter the lobby" }).count()) {
    throw new Error("setup form still blocks the board");
  }
});

await check("connection state visible", async () => {
  await page.locator(".signal h1").waitFor();
  await page.waitForFunction(() => {
    const el = document.querySelector(".signal h1");
    return el && ["connecting", "connected", "reconnecting"].includes(el.textContent?.trim() ?? "");
  });
  await page.waitForFunction(() => {
    const el = document.querySelector(".signal h1");
    return el?.textContent?.trim() === "connected";
  }, { timeout: 8000 });
});

await check("present users list", async () => {
  await page.locator(".roster li.you").waitFor({ timeout: 8000 });
  const count = await page.locator(".roster li").count();
  if (count < 1) throw new Error("roster empty");
});

await check("try this + state transitions", async () => {
  for (const needle of [
    "Open a second tab",
    "Close that tab",
    "Simulate a network drop",
    "State transitions",
    "connecting",
    "connected",
    "reconnecting",
    "SUBSCRIBED",
  ]) {
    if ((await page.getByText(needle, { exact: false }).count()) === 0) {
      throw new Error(`missing ${needle}`);
    }
  }
});

await check("second tab joins roster", async () => {
  const popupPromise = page.waitForEvent("popup");
  await page.getByRole("button", { name: "Open a second tab" }).click();
  const second = await popupPromise;
  await second.waitForLoadState("networkidle");
  await second.waitForFunction(() => {
    return document.querySelector(".signal h1")?.textContent?.trim() === "connected";
  }, { timeout: 8000 });
  await page.waitForFunction(() => {
    return document.querySelectorAll(".roster li").length >= 2;
  }, { timeout: 8000 });
  await second.close();
  await page.waitForFunction(() => {
    return document.querySelectorAll(".roster li").length === 1;
  }, { timeout: 8000 });
});

await check("simulate network drop", async () => {
  await page.getByRole("button", { name: "Simulate network drop" }).click();
  await page.waitForFunction(() => {
    return document.querySelector(".signal h1")?.textContent?.trim() === "reconnecting";
  }, { timeout: 4000 });
  await page.waitForFunction(() => {
    return document.querySelector(".signal h1")?.textContent?.trim() === "connected";
  }, { timeout: 8000 });
});

await page.screenshot({ path: "demo/scripts/desktop-board.png", fullPage: true });

const mobile = await browser.newPage({
  viewport: { width: 390, height: 844 },
  isMobile: true,
  hasTouch: true,
});
await mobile.goto(url, { waitUntil: "networkidle" });
await check("mobile board", async () => {
  await mobile.locator(".signal h1").waitFor();
  await mobile.getByRole("button", { name: "Open a second tab" }).waitFor();
});
await mobile.screenshot({ path: "demo/scripts/mobile-board.png", fullPage: true });
await mobile.close();

await browser.close();

if (errors.length) {
  console.error(`\n${errors.length} failure(s)`);
  process.exit(1);
}
console.log("\nall checks passed");
