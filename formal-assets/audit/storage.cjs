const { chromium } = require("playwright");
(async () => {
  const browser = await chromium.launch({
    executablePath: process.env.CHROME || "/usr/bin/chromium",
  });
  try {
    for (const blocked of [true, false]) {
      const page = await browser.newPage();
      const errors = [];
      page.on("pageerror", e => errors.push(e.message));
      if (blocked)
        await page.addInitScript(() =>
          Object.defineProperty(window, "localStorage", {
            get() {
              throw new DOMException("Storage denied", "SecurityError");
            },
          })
        );
      await page.route("**/*", r =>
        r.request().url() === "http://whp.test/"
          ? r.fulfill({
              path: "dist/whp-playtest.html",
              contentType: "text/html",
            })
          : r.abort()
      );
      if (!blocked)
        await page.addInitScript(() =>
          localStorage.setItem(
            "whp-v4-save:autosave",
            JSON.stringify({ schemaVersion: 4, playerName: "future" })
          )
        );
      await page.goto("http://whp.test/");
      await page.waitForTimeout(1800);
      console.log(
        "blocked",
        blocked,
        "errors",
        errors,
        "body",
        (await page.locator("body").innerText()).slice(0, 100)
      );
      if (!blocked) {
        page.setDefaultTimeout(12000);
        const version = () =>
          page.evaluate(
            () =>
              JSON.parse(localStorage.getItem("whp-v4-save:autosave"))
                .schemaVersion
          );
        for (const label of [
          "打开护照",
          "开始游戏",
          "跳过",
          "确认旅行者",
          "跳过",
          "打开菜单",
          "人物互动",
          "拍照打卡",
        ]) {
          await page
            .getByRole("button", { name: new RegExp("^" + label) })
            .first()
            .click();
          await page.waitForTimeout(250);
          console.log(label, "autosave schema", await version());
        }
      }
      await page.close();
    }
  } finally {
    await browser.close();
  }
})();
