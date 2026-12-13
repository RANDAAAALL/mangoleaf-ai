import { test, expect, type Page } from "@playwright/test";
import { execFileSync } from "node:child_process";
import { readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { translations } from "../../src/lib/translations";

declare global {
  interface Window {
    historyFixture: {
      calls: string[];
      deletions: number;
      holding: boolean;
      release: () => void;
    };
  }
}

const origin = "https://appassets.androidplatform.net";
let script: Buffer;
let styles: Buffer;
// A real decodable local fixture keeps the browser image pipeline in this check.
const photo = readFileSync(
  resolve(
    "tools/e2e/fixtures/photos",
    readdirSync("tools/e2e/fixtures/photos").find((name) =>
      /\.jpe?g$/i.test(name),
    )!,
  ),
);

test.beforeAll(() => {
  execFileSync(
    "bun",
    [
      "-e",
      `
    const result=await Bun.build({entrypoints:['tools/e2e/support/native-history-harness.tsx'],target:'browser',
      define:{'process.env.NODE_ENV':'"production"','process.env.NEXT_PUBLIC_APP_TARGET':'"android"','process.env.NEXT_PUBLIC_CLOUD_ENVIRONMENT':'"testing"'}});
    if(!result.success)throw Error(String(result.logs));
    await Bun.write('.tools/performance-20261026/native-history-harness.js',result.outputs[0]);
  `,
    ],
    { cwd: process.cwd(), stdio: "pipe" },
  );
  script = readFileSync(
    ".tools/performance-20261026/native-history-harness.js",
  );
  const build = JSON.parse(readFileSync(".test-app/current.json", "utf8"));
  const directory = resolve(build.directory, "out/_next/static/css");
  styles = Buffer.concat(
    readdirSync(directory)
      .filter((name) => name.endsWith(".css"))
      .map((name) => readFileSync(resolve(directory, name))),
  );
});

/** Refuse all external traffic; count actual img-handler reads separately from JS fetches. */
async function openHistory(page: Page, query = "") {
  const reads: string[] = [];
  await page.route("**/*", async (route) => {
    const url = new URL(route.request().url());
    if (url.origin !== origin)
      throw Error("History attempted an external photo request");
    if (url.pathname.startsWith("/_native/photos/")) {
      reads.push(url.pathname);
      await route.fulfill(
        url.pathname.endsWith("missing")
          ? { status: 404 }
          : { contentType: "image/jpeg", body: photo },
      );
    } else if (url.pathname === "/fixture.js")
      await route.fulfill({ contentType: "text/javascript", body: script });
    else if (url.pathname === "/fixture.css")
      await route.fulfill({ contentType: "text/css", body: styles });
    else
      await route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/fixture.css"><div id="root"></div><script type="module" src="/fixture.js"></script>',
      });
  });
  await page.addInitScript(() => {
    // Metadata readers must never convert every saved image into a JS Blob.
    window.fetch = () => {
      throw Error("History must not fetch a photo Blob");
    };
  });
  await page.goto(`${origin}/${query}`);
  await expect(page.locator("output")).toHaveText(
    (page.viewportSize()?.width ?? 0) >= 768 ? "4" : "1",
  );
  return reads;
}

test("H01: 500 native reports load photos only for mounted pages and keep metadata refreshes isolated", async ({
  page,
}) => {
  const reads = await openHistory(page);
  const desktop = page.viewportSize()!.width >= 768;
  const homeCount = desktop ? 4 : 1;
  const pageSize = desktop ? 6 : 4;
  await expect(page.locator('img[loading="lazy"]')).toHaveCount(homeCount);
  await expect
    .poll(() =>
      page
        .locator('img[loading="lazy"]')
        .first()
        .evaluate(
          (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
        ),
    )
    .toBe(true);
  expect(
    reads.every((path) => Number(path.split("-").at(-1)) < homeCount),
  ).toBe(true);
  await page
    .getByRole("button", { name: "History fixture", exact: true })
    .click();
  await expect(page.locator('img[loading="lazy"]')).toHaveCount(pageSize);
  const source = await page
    .locator('img[loading="lazy"]')
    .first()
    .getAttribute("src");
  await page
    .getByRole("button", { name: "Refresh reports fixture", exact: true })
    .click();
  await expect(page.locator('img[loading="lazy"]').first()).toHaveAttribute(
    "src",
    source!,
  );
  const listCount = await page.evaluate(
    () => window.historyFixture.calls.length,
  );
  await page
    .getByRole("button", { name: "Refresh guidelines fixture", exact: true })
    .click();
  expect(await page.evaluate(() => window.historyFixture.calls.length)).toBe(
    listCount,
  );
  await page
    .getByRole("button", { name: translations.en.nextPage, exact: true })
    .click();
  await expect(page.locator('img[loading="lazy"]').first()).toHaveAttribute(
    "src",
    `${origin}/_native/photos/fixture-${pageSize}`,
  );
  expect(
    reads.every((path) => Number(path.split("-").at(-1)) < pageSize * 2),
  ).toBe(true);
  // Offline mode still exercises the native handler; no network-backed fallback is permitted.
  await page.context().setOffline(true);
  await page
    .getByRole("button", {
      name: translations.en.historyDetailsScanLabel.replace(
        "{name}",
        "Healthy Leaf",
      ),
      exact: true,
    })
    .first()
    .click();
  const close = page
    .getByRole("button", {
      name: translations.en.closeDetailsBtn,
    })
    .first();
  await expect(close).toBeVisible();
  await expect(close.locator("..").locator("img")).toHaveAttribute(
    "src",
    `${origin}/_native/photos/fixture-${pageSize}`,
  );
  await expect
    .poll(() =>
      close
        .locator("..")
        .locator("img")
        .evaluate(
          (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
        ),
    )
    .toBe(true);
  await close.click();
  await page
    .getByRole("button", { name: "Refresh reports fixture", exact: true })
    .click();
  await expect(page.locator("output")).toHaveText(String(pageSize));
  const calls = await page.evaluate(() => window.historyFixture.calls);
  expect(new Set(calls)).toEqual(new Set(["storage.report.page"]));
});

test("H02: missing and rejected native photo paths preserve readable reports and Details", async ({
  page,
}) => {
  for (const flag of ["missing", "invalid"]) {
    await openHistory(page, `?${flag}`);
    await expect(
      page.getByText(translations.en.noImageOffline, { exact: true }).first(),
    ).toBeVisible();
    await page
      .getByRole("button", { name: "Details", exact: true })
      .first()
      .click();
    const close = page
      .getByRole("button", {
        name: translations.en.closeDetailsBtn,
      })
      .first();
    await expect(
      close.locator("..").getByText(translations.en.noImageOffline),
    ).toBeVisible();
    await close.click();
    await page.unrouteAll();
  }
});

test("H03: a temporarily unreadable private photo retries after metadata refresh", async ({
  page,
}) => {
  await openHistory(page, "?missing");
  await expect(
    page.getByText(translations.en.noImageOffline, { exact: true }).first(),
  ).toBeVisible();
  await page.route("**/_native/photos/missing", (route) =>
    route.fulfill({ contentType: "image/jpeg", body: photo }),
  );
  await page
    .getByRole("button", { name: "Refresh reports fixture", exact: true })
    .click();
  const recovered = page.locator('img[loading="lazy"][src$="/missing"]');
  await expect(recovered).toHaveCount(1);
  await expect
    .poll(() =>
      recovered.evaluate(
        (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
      ),
    )
    .toBe(true);
});

test("H04: selection spans filtered pages and a stale search cannot replace the current page", async ({
  page,
}) => {
  await openHistory(page, "?delayed");
  await page.getByRole("button", { name: "History fixture" }).click();
  const search = page.getByRole("textbox", {
    name: translations.en.searchPlaceholder,
  });
  await search.fill("nothing");
  await expect
    .poll(() => page.evaluate(() => window.historyFixture.holding))
    .toBe(true);
  await search.fill("leaf");
  const next = page.getByRole("button", { name: translations.en.nextPage });
  await next.click();
  // Deliver the stale empty result after the new page has already appeared.
  await expect(page.locator('img[loading="lazy"]').first()).toHaveAttribute(
    "src",
    /fixture-(4|6)$/,
  );
  await page.evaluate(() => window.historyFixture.release());
  await expect(next).toBeVisible();
  await page
    .getByRole("button", {
      name: translations.en.historySelectBtn,
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: /^Select all/ }).click();
  await expect(page.getByText("500 selected", { exact: true })).toBeVisible();
  await next.click();
  await expect(page.getByRole("checkbox").first()).toBeChecked();
  // Wide layouts hide search until selection is cancelled.
  await page
    .getByRole("button", {
      name: translations.en.historyCancelSelectionBtn,
      exact: true,
    })
    .click();
  await search.fill("scab");
  await expect(
    page.getByText(translations.en.historyNoMatchingResults),
  ).toBeVisible();
  await search.fill("");
  await page
    .getByRole("button", {
      name: translations.en.historySelectBtn,
      exact: true,
    })
    .click();
  await expect(page.getByText("0 selected", { exact: true })).toBeVisible();
});

test("H05: History read errors offer retry without showing an empty database", async ({
  page,
}) => {
  await openHistory(page, "?error");
  await page.getByRole("button", { name: "History fixture" }).click();
  await expect(page.getByRole("alert")).toContainText(
    translations.en.historyLoadFailed,
  );
  await expect(page.getByText(translations.en.noScanHistoryTitle)).toHaveCount(
    0,
  );
  await page
    .getByRole("button", { name: translations.en.retryPhotoCheckBtn })
    .click();
  await expect(
    page.getByRole("button", { name: translations.en.nextPage }),
  ).toBeVisible();
});

test("H06: a slow page turn keeps cards, Select and the pager stable in both directions", async ({
  page,
}) => {
  await openHistory(page, "?paging");
  await page.getByRole("button", { name: "History fixture" }).click();
  const size = page.viewportSize()!.width >= 768 ? 6 : 4;
  const cards = page.locator('img[loading="lazy"]');
  const select = page.getByRole("button", {
    name: translations.en.historySelectBtn,
    exact: true,
  });
  const pager = page.getByRole("navigation", {
    name: translations.en.scanHistoryTitle,
  });
  const pageTop = () =>
    pager.evaluate(
      (element) => element.getBoundingClientRect().top + window.scrollY,
    );
  const checkPage = async (number: number) => {
    await expect(page.getByText(translations.en.historyLoading)).toHaveCount(0);
    await expect(select).toBeEnabled();
    await expect(select).toHaveCSS("opacity", "1");
    await expect(pager).toContainText(`Page ${number} of 2`);
    await expect(cards).toHaveCount(number === 1 ? size : 7 - size);
    await expect(cards.first()).toHaveAttribute(
      "src",
      `${origin}/_native/photos/fixture-${number === 1 ? 0 : size}`,
    );
  };
  await checkPage(1);
  const top = await pageTop();
  for (const from of [1, 2]) {
    const button = pager.getByRole("button", {
      name:
        from === 1 ? translations.en.nextPage : translations.en.previousPage,
    });
    const first = await cards.first().evaluateHandle((image) => image);
    const before = await page.evaluate(
      () => window.historyFixture.calls.length,
    );
    await button.click();
    await expect
      .poll(() => page.evaluate(() => window.historyFixture.holding))
      .toBe(true);
    await checkPage(from);
    expect(await first.evaluate((image) => image.isConnected)).toBe(true);
    await first.dispose();
    expect(await pageTop()).toBeCloseTo(top, 0);
    await expect(pager).toHaveAttribute("aria-busy", "true");
    // Simulate a second tap arriving while the bridge reply is held.
    await button.dispatchEvent("click");
    await page.evaluate(() => window.historyFixture.release());
    await expect(pager).toHaveAttribute("aria-busy", "false");
    await checkPage(3 - from);
    expect(await pageTop()).toBeCloseTo(top, 0);
    expect(await page.evaluate(() => window.historyFixture.calls.length)).toBe(
      before + 1,
    );
  }
});

test("H07: search supersedes an unfinished page turn", async ({ page }) => {
  await openHistory(page, "?paging");
  await page.getByRole("button", { name: "History fixture" }).click();
  await page.getByRole("button", { name: translations.en.nextPage }).click();
  await expect
    .poll(() => page.evaluate(() => window.historyFixture.holding))
    .toBe(true);
  await page
    .getByRole("textbox", { name: translations.en.searchPlaceholder })
    .fill("scab");
  const empty = page.getByText(translations.en.historyNoMatchingResults);
  await expect(empty).toBeVisible();
  await page.evaluate(() => window.historyFixture.release());
  await expect(page.locator('img[loading="lazy"]')).toHaveCount(0);
  await expect(empty).toBeVisible();
});

test("H08: a failed page turn offers retry for the requested page", async ({
  page,
}) => {
  await openHistory(page, "?page-error");
  await page.getByRole("button", { name: "History fixture" }).click();
  await page.getByRole("button", { name: translations.en.nextPage }).click();
  await expect(page.getByRole("alert")).toContainText(
    translations.en.historyLoadFailed,
  );
  await page
    .getByRole("button", { name: translations.en.retryPhotoCheckBtn })
    .click();
  await expect(page.getByRole("navigation")).toContainText("Page 2 of");
  await expect(page.locator('img[loading="lazy"]').first()).toHaveAttribute(
    "src",
    /fixture-(4|6)$/,
  );
});

async function selectForDeletion(page: Page, count: number | "all") {
  await page.getByRole("button", { name: "Select", exact: true }).click();
  if (count === "all") {
    await page.getByRole("button", { name: /^Select all/ }).click();
  } else {
    for (let i = 0; i < count; i++)
      await page.getByRole("checkbox").nth(i).check();
  }
  await page
    .getByRole("button", { name: /^Delete (?:\(\d+\)|\d+ scans?)$/ })
    .click();
}

async function holdCommittedDelete(page: Page) {
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Delete", exact: true }).click();
  await page.waitForFunction(() => window.historyFixture.holding);
  // Commit has returned. Give layout two frames to expose any stale list.
  await page.evaluate(
    () =>
      new Promise<void>((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
      ),
  );
  await expect(dialog).toHaveAttribute("aria-busy", "true");
  await expect(
    dialog.getByRole("button", { name: translations.en.historyDeletingBtn }),
  ).toBeDisabled();
  await expect(dialog.getByRole("button", { name: "Cancel" })).toBeDisabled();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeVisible();
  await expect(page.getByText(translations.en.historyLoading)).toHaveCount(0);
  expect(await page.evaluate(() => window.historyFixture.deletions)).toBe(1);
}

async function releaseDeletePage(page: Page) {
  await page.evaluate(() => window.historyFixture.release());
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByRole("checkbox")).toHaveCount(0);
  expect(await page.evaluate(() => window.historyFixture.deletions)).toBe(1);
}

test("H09: deleting all five scans keeps confirmation over the old cards until History is empty", async ({
  page,
}) => {
  await openHistory(page, "?five&hold-delete");
  await page.getByRole("button", { name: "History fixture" }).click();
  await selectForDeletion(page, "all");
  await expect(page.getByRole("dialog")).toContainText(
    "Delete selected scans (5)?",
  );
  await holdCommittedDelete(page);
  await expect(page.getByText("5 selected", { exact: true })).toBeVisible();
  await releaseDeletePage(page);
  await expect(
    page.getByText(translations.en.noScanHistoryTitle),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Select", exact: true }),
  ).toBeDisabled();
  await expect(page.locator('img[loading="lazy"]')).toHaveCount(0);
  await expect(page.getByRole("navigation")).toHaveCount(0);
});

test("H10: a single Home deletion waits for the replacement recent photo", async ({
  page,
}) => {
  await openHistory(page, "?five&hold-delete");
  await page.getByTitle("Delete scan", { exact: true }).first().click();
  await holdCommittedDelete(page);
  await releaseDeletePage(page);
  const first = page.locator('img[loading="lazy"]').first();
  await expect(first).toHaveAttribute("src", /fixture-1$/);
  await expect(page.locator('img[src$="/fixture-0"]')).toHaveCount(0);
});

test("H11: a partial batch reveals the surviving rows and updated pagination together", async ({
  page,
}) => {
  await openHistory(page, "?five&hold-delete");
  await page.getByRole("button", { name: "History fixture" }).click();
  await selectForDeletion(page, 2);
  await holdCommittedDelete(page);
  await releaseDeletePage(page);
  const cards = page.locator('img[loading="lazy"]');
  await expect(cards).toHaveCount(3);
  await expect(cards.first()).toHaveAttribute("src", /fixture-2$/);
  await expect(page.getByRole("navigation")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Select", exact: true }),
  ).toBeEnabled();
});

test("H12: a failed post-delete read retries History without repeating the write", async ({
  page,
}) => {
  await openHistory(page, "?five&hold-delete&delete-read-error");
  await page.getByRole("button", { name: "History fixture" }).click();
  await selectForDeletion(page, 1);
  await holdCommittedDelete(page);
  await releaseDeletePage(page);
  await expect(page.getByRole("alert")).toContainText(
    translations.en.historyLoadFailed,
  );
  await expect(page.locator('img[loading="lazy"]')).toHaveCount(0);
  await page
    .getByRole("button", { name: translations.en.retryPhotoCheckBtn })
    .click();
  await expect(page.locator('img[loading="lazy"]')).toHaveCount(4);
  expect(await page.evaluate(() => window.historyFixture.deletions)).toBe(1);
});

test("H13: deleting a filtered selection preserves the search and unrelated rows", async ({
  page,
}) => {
  await openHistory(page, "?paging&hold-delete");
  await page.getByRole("button", { name: "History fixture" }).click();
  const search = page.getByRole("textbox", {
    name: translations.en.searchPlaceholder,
  });
  await search.fill("uncertain");
  await expect(page.locator('img[loading="lazy"]')).toHaveCount(1);
  await selectForDeletion(page, "all");
  await holdCommittedDelete(page);
  await releaseDeletePage(page);
  await expect(search).toHaveValue("uncertain");
  await expect(
    page.getByText(translations.en.historyNoMatchingResults),
  ).toBeVisible();
  await expect(page.getByText(translations.en.noScanHistoryTitle)).toHaveCount(
    0,
  );
  await search.fill("");
  await expect(page.locator('img[loading="lazy"]').first()).toHaveAttribute(
    "src",
    /fixture-1$/,
  );
});

test("H14: deleting the last page returns to the preceding page without an empty flash", async ({
  page,
}) => {
  await openHistory(page, "?paging&hold-delete");
  await page.getByRole("button", { name: "History fixture" }).click();
  await page.getByRole("button", { name: translations.en.nextPage }).click();
  await page.waitForFunction(() => window.historyFixture.holding);
  await page.evaluate(() => window.historyFixture.release());
  await expect(page.getByRole("navigation")).toContainText("Page 2 of 2");
  const pageSize = page.viewportSize()!.width >= 768 ? 6 : 4;
  await selectForDeletion(page, 7 - pageSize);
  await holdCommittedDelete(page);
  // The page-2 response redirects the query to page 1. Hold that read too.
  await page.evaluate(() => window.historyFixture.release());
  await page.waitForFunction(() => window.historyFixture.holding);
  await expect(page.getByRole("dialog")).toHaveAttribute("aria-busy", "true");
  await expect(page.getByText(translations.en.noScanHistoryTitle)).toHaveCount(
    0,
  );
  await releaseDeletePage(page);
  await expect(page.getByRole("navigation")).toHaveCount(0);
  const cards = page.locator('img[loading="lazy"]');
  await expect(cards).toHaveCount(pageSize);
  await expect(cards.first()).toHaveAttribute("src", /fixture-0$/);
});
