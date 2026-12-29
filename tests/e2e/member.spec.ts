import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
test("public navigation, offline fallback and private routes", async ({
  page,
  context,
  request,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const res = await page.goto("/");
  expect(res?.headers()["content-security-policy"]).toContain(
    "frame-ancestors 'none'",
  );
  expect(
    await page.evaluate(() => document.body.scrollWidth),
  ).toBeLessThanOrEqual(390);
  await page.getByRole("button", { name: "Menu" }).click();
  await page.getByRole("link", { name: "FAQs" }).click();
  await page.goto("/admin");
  await expect(page).toHaveURL(/login/);
  expect(
    (
      await request.post("/profile", {
        headers: { origin: "https://example.invalid" },
      })
    ).status(),
  ).toBe(403);
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await context.setOffline(true);
  await page.goto("/privacy");
  await expect(page.getByText("You’re offline")).toBeVisible();
  await context.setOffline(false);
});
test("registration, verification, onboarding, editing, photo, privacy and account security", async ({
  page,
  request,
  browser,
}) => {
  page.setDefaultTimeout(8000);
  const handle = "riya" + randomUUID().replaceAll("-", "").slice(0, 9);
  const email = handle + "@example.com";
  const pass = randomUUID();
  const field = (name: string) => page.locator('[name="' + name + '"]');
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  let previous = "";
  const code = async () => {
    let id = "";
    await expect
      .poll(async () => {
        const list = await (
          await request.get("http://127.0.0.1:54324/api/v1/messages")
        ).json();
        id = list.messages.find(
          (m: { ID: string; To: { Address: string }[] }) =>
            m.ID !== previous && m.To[0].Address === email,
        )?.ID;
        return !!id;
      })
      .toBe(true);
    previous = id;
    const msg = await (
      await request.get("http://127.0.0.1:54324/api/v1/message/" + id)
    ).json();
    return msg.Text.match(/\b\d{6}\b/)[0];
  };
  await page.goto("/register");
  await field("email").fill(email);
  await field("password").fill(pass);
  await click("Create account");
  await expect(page).toHaveURL(/verify/);
  await field("email").fill(email);
  await field("token").fill(await code());
  await click("Verify email");
  await expect(page).toHaveURL(/onboarding/);
  await field("full_name").fill("Riya Sharma");
  await field("display_name").fill("Riya");
  await field("username").fill(handle.toUpperCase());
  await field("bio").fill("I build for the web.");
  await click("Continue");
  for (const [k, v] of Object.entries({
    country: "India",
    city: "Pune",
    state: "Maharashtra",
    organization: "Example University",
    education: "Graduate",
  }))
    await field(k).fill(v);
  await field("member_type").selectOption("Student");
  await click("Continue");
  await page.getByLabel("Web development").check();
  await page.getByLabel("Learn new skills").check();
  await click("Continue");
  for (const k of ["guidelines", "privacy", "eligibility"])
    await field(k).check();
  await click("Finish onboarding");
  await expect(page.getByText("Welcome, Riya!")).toBeVisible();
  expect(
    (await page.context().cookies()).some(
      (c) => c.name.startsWith("sb-") && c.httpOnly,
    ),
  ).toBe(true);
  await page.goto("/admin");
  await expect(page).toHaveURL(/home/);
  await page.goto("/profile");
  await field("display_name").fill("Riya S");
  await field("photo").setInputFiles("public/glt-192.png");
  await click("Save profile");
  await expect(page.getByText("Profile saved.")).toBeVisible();
  await page.goto("/preview");
  await expect(page.getByText(/hidden from/)).toBeVisible();
  await page.goto("/privacy");
  await field("profile").selectOption("public");
  await field("visibility").selectOption("verified");
  await field("detail").selectOption("city");
  await click("Save privacy settings");
  await expect(page.getByText("Settings saved.")).toBeVisible();
  await page.goto("/preview?as=verified");
  await expect(page.getByText("Pune")).toBeVisible();
  const anon = await browser.newPage();
  await anon.goto("http://localhost:3000/@" + handle);
  await expect(anon.getByText("Riya S", { exact: true })).toBeVisible();
  await expect(anon.locator("article img")).toHaveJSProperty("complete", true);
  await expect
    .poll(() =>
      anon
        .locator("article img")
        .evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  await expect(anon.locator("body")).not.toContainText(
    /Pune|Riya Sharma|Example University|@example.com/,
  );
  await page.goto("/account");
  await click("Log out everywhere");
  await expect(page).toHaveURL("http://localhost:3000/");
  const nextPassword = randomUUID();
  await page.goto("/forgot");
  await field("email").fill(email);
  await click("Send code");
  await expect(page).toHaveURL(/reset/);
  await field("email").fill(email);
  await field("token").fill(await code());
  await field("password").fill(nextPassword);
  await click("Reset password");
  await expect(page).toHaveURL(/login/);
  await field("email").fill(email);
  await field("password").fill(nextPassword);
  await click("Log in");
  await expect(page).toHaveURL(/home/);
  await page.goto("/account");
  await page.locator("summary").click();
  await field("confirm").fill("DELETE");
  await click("Request deletion");
  await expect(page.getByText(/Deletion requested/)).toBeVisible();
  await anon.reload();
  await expect(anon.getByText("Page unavailable")).toBeVisible();
  await anon.close();
});
