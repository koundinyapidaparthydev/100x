import { chromium } from "@playwright/test";
import assert from "node:assert/strict";
const browser = await chromium.launch();
try {
  for (const width of [1280, 375]) {
    const page = await browser.newPage({ viewport: { width, height: 850 } });
    page.setDefaultTimeout(5000);
    page.on("pageerror", (e) => console.error(e.message));
    await page.goto(process.argv[2] || "https://kp-100x-demo.web.app");
    const click = (name) => page.getByRole("button", { name }).click();
    await click(/Run sandbox/);
    console.log(width, (await page.innerText("article")).slice(-210));
    assert.doesNotMatch(await page.innerText(".safe"), /jordan|415/);
    await click("Reject");
    await click(/Regenerate/);
    await page.locator("textarea").fill("Verify staging session expiry.");
    await click("Approve draft");
    await page.locator("summary").click();
    assert.match(await page.innerText("ol"), /Rejected[\s\S]*Approved/);
    if(width<720) await page.selectOption("select","1"); else await click(/MVP-A/);
    await click(/Run sandbox/);
    assert.match(await page.inputValue("textarea"), /Retry once/);
    if(width<720) await page.selectOption("select","2"); else await click(/MVP-C/);
    assert.equal(await page.locator("textarea").count(), 0);
    await click(/Assign to legal/);
    if(width<720) await page.selectOption("select","0"); else await click(/MVP-B/);
    assert.match(await page.innerText(".draft"), /Verify staging/);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await click("Reset demo");
    assert.equal(await page.locator("details").count(), 0);
    await page.close();
  }
} finally {
  await browser.close();
}
