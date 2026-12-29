import { expect, type Page } from "@playwright/test";
export async function communityFlow(page: Page, handle: string) {
  const click = (name: string) =>
    page.getByRole("button", { name, exact: true }).click();
  const field = (name: string) => page.locator('[name="' + name + '"]');
  const fits = async () =>
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  const saved = () =>
    expect(page.getByText("Saved.", { exact: true }).first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await fits();
  const menu = page.getByRole("button", { name: "Menu" });
  await menu.focus();
  await page.keyboard.press("Enter");
  const navigation = page.getByRole("navigation", { name: "Main" });
  await expect(navigation.getByRole("link", { name: "Home" })).toBeFocused();
  await expect(
    navigation.getByRole("link", { name: "Team Finder" }),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(menu).toBeFocused();
  await page.goto("/groups");
  await fits();
  await page.getByRole("link", { name: "Web Lab", exact: true }).click();
  await expect(page).toHaveURL(/groups\?id=/);
  await click("Join group");
  await page.getByRole("link", { name: "Discussion", exact: true }).click();
  await page
    .getByLabel("Share with the community")
    .fill("Synthetic discussion " + handle);
  await field("image").setInputFiles("public/glt-192.png");
  await click("Publish post");
  await expect(
    page
      .locator("p.story")
      .filter({ hasText: "Synthetic discussion " + handle }),
  ).toBeVisible();
  await expect
    .poll(() =>
      page
        .locator("img.photo")
        .first()
        .evaluate((el) => (el as HTMLImageElement).naturalWidth),
    )
    .toBeGreaterThan(0);
  await page.getByRole("link", { name: "Comments · 0" }).first().click();
  await page.getByLabel("Your reply").fill("Testing comments");
  await click("Add comment");
  await expect(
    page.locator("p.story").filter({ hasText: "Testing comments" }),
  ).toBeVisible();
  await fits();
  await page.goto("/connect");
  await fits();
  await page
    .locator("summary")
    .filter({ hasText: "My matching preferences" })
    .click();
  await field("skills").first().fill("TypeScript, CSS");
  await click("Save matching preferences");
  await saved();
  await page.goto("/events");
  await fits();
  await page.getByRole("link", { name: "Accessible web workshop" }).click();
  await expect(page).toHaveURL(/events\?id=/);
  await click("Register");
  await expect(
    page.getByRole("button", { name: "Cancel registration" }),
  ).toBeVisible();
  await click("Cancel registration");
  await expect(
    page.getByRole("button", { name: "Register", exact: true }),
  ).toBeVisible();
  await page.goto("/teams");
  await fits();
  await page
    .locator("summary")
    .filter({ hasText: "Create a team request" })
    .click();
  const form = page
    .locator("form")
    .filter({ has: page.locator('[name="project"]') });
  for (const [k, v] of Object.entries({
    project: "Demo build",
    description: "Local synthetic team",
    title: "Demo " + handle,
    skills: "TypeScript",
    size: "3",
    experience: "Any",
    deadline: "2037-04-30",
  }))
    await form.locator('[name="' + k + '"]').fill(v);
  await form.locator('[name="mode"]').selectOption("online");
  await click("Create team request");
  await expect(
    page.getByRole("link", { name: "Demo " + handle }),
  ).toBeVisible();
  await page.goto("/journey");
  await fits();
  await expect(
    page.getByText("Team request created", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Share on public profile" })
    .first()
    .click();
  await expect(
    page.getByRole("button", { name: "Stop sharing" }),
  ).toBeVisible();
  await page.goto("/notifications");
  await fits();
  await expect(page.getByText(/New · Event registration/)).toBeVisible();
  await click("Mark all read");
  await page.goto("/safety");
  await expect(page).toHaveURL(/home/);
  await page.setViewportSize({ width: 1366, height: 900 });
  await fits();
}

export async function peerFlow(
  owner: Page,
  peer: Page,
  handle: string,
  applicant: string,
) {
  const button = (page: Page, name: string) =>
    page.getByRole("button", { name, exact: true });
  const search = "/connect?q=" + handle;
  await peer.goto(search);
  await expect(peer.getByText(/No matches yet/)).toBeVisible();
  await owner.goto("/privacy");
  await owner.locator('[name="searchable"]').check();
  await owner.locator('[name="connections"]').selectOption("members");
  await button(owner, "Save privacy settings").click();
  await expect(owner.getByText("Settings saved.")).toBeVisible();
  await peer.reload();
  await expect(
    peer.getByText("Shared interests", { exact: true }),
  ).toBeVisible();
  await button(peer, "Send request").click();
  await expect(peer.getByText("View connection")).toBeVisible();
  await owner.goto("/connect?tab=connections");
  await button(owner, "Accept").click();
  await expect(button(owner, "Remove connection")).toBeVisible();

  await peer.goto("/teams?q=" + handle);
  await peer.getByText("Apply to join", { exact: true }).click();
  await peer
    .getByLabel("Private note to the team owner")
    .fill("Synthetic application");
  await button(peer, "Send application").click();
  await expect(button(peer, "Withdraw")).toBeVisible();
  await owner.goto("/teams?q=" + handle);
  await owner.getByText("Review applicants →").click();
  await expect(owner.getByText("Synthetic application")).toBeVisible();
  await button(owner, "Accept applicant").click();
  await expect(
    owner.getByText("Accepted teammates · @" + applicant),
  ).toBeVisible();

  await owner.goto("/connect?tab=connections");
  await owner.getByText("Safety options for @" + applicant).click();
  await button(owner, "Block member").click();
  await expect(button(owner, "Remove connection")).toHaveCount(0);
  await peer.goto(search);
  await expect(peer.getByText(/No matches yet/)).toBeVisible();
  await peer.goto("/connect?tab=connections");
  await expect(peer.getByText("Nothing here yet.")).toBeVisible();
}
