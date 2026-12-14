import { chromium } from "@playwright/test";
import assert from "node:assert/strict";

const browser = await chromium.launch({ channel: "msedge" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(9000);
  await page.goto("http://127.0.0.1:8090/swagger-ui/index.html");
  const menu = page.locator("select#select");
  await menu.selectOption({ label: "Products" });
  const op = page.locator(".opblock-get").filter({ hasText: "/api/categoriessyy" }).first();
  await op.locator(".opblock-summary").click();
  await op.getByRole("button", { name: "Try it out" }).click();
  const response = page.waitForResponse("http://127.0.0.1:8090/api/categoriessyy");
  await op.getByRole("button", { name: "Execute" }).click();
  const result = await response;
  assert.equal(result.status(), 200);
  assert((await result.json()).data.length >= 6);
  console.log("Swagger UI executed category query through the gateway");
  await menu.selectOption({ label: "Users" });
  await page.locator(".opblock-post").filter({ hasText: "/api/userssyy/register" }).waitFor();
  await menu.selectOption({ label: "Orders" });
  await page.locator(".opblock-post").filter({ hasText: "/api/orderssyy" }).waitFor();
  console.log("Verified three API documents");
} finally {
  await browser.close();
}
