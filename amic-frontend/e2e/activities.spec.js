import { readFile } from "node:fs/promises";
import { expect, test } from "@playwright/test";

const adminEmail = "e2e-admin@example.org";
const adminPassword = "E2E-local-only-password-2027";
const coverPath = "e2e/fixtures/cover.png";

function futureDate(days = 30) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

async function clickNext(page, count) {
  for (let index = 0; index < count; index += 1) {
    await page.getByRole("button", { name: /^Suivant/ }).click();
  }
}

async function fillEvent(page, { image = true, paid = false } = {}) {
  await page.goto("/activities/events/new");
  if (image) await page.locator("#event-image-input").setInputFiles(coverPath);
  await page.locator('input[name="title"]').fill(`E2E événement ${Date.now()}`);
  await page.locator('textarea[name="description"]').fill("Événement fictif pour les tests E2E.");
  await page.locator('input[name="start_date"]').fill(futureDate());
  await page.locator('input[name="location"]').fill("Lieu E2E fictif");

  if (paid) {
    await page.getByLabel("Événement payant").check();
    await page.locator('input[name="price"]').fill("250");
    await page.locator('input[name="payment_beneficiary"]').fill("AMIC E2E fictif");
    await page.locator('input[name="payment_bank"]').fill("Banque E2E fictive");
    await page.locator('input[name="payment_rib"]').fill("E2E-FAKE-RIB-0001");
  }
}

async function fillTraining(page, { image = true } = {}) {
  await page.goto("/activities/trainings/new");
  if (image) await page.locator("#training-image-input").setInputFiles(coverPath);
  await page.locator('input[name="title"]').fill(`E2E formation ${Date.now()}`);
  await page.locator('textarea[name="description"]').fill("Formation fictive pour les tests E2E.");
  await page.locator('input[name="start_date"]').fill(futureDate());
  await page.locator('input[name="end_date"]').fill(futureDate(31));
  await page.locator('input[name="location"]').fill("Salle E2E fictive");
  await page.locator('input[name="price"]').fill("350");
  await page.locator('input[name="payment_beneficiary"]').fill("AMIC E2E fictif");
  await page.locator('input[name="payment_bank"]').fill("Banque E2E fictive");
  await page.locator('input[name="payment_rib"]').fill("E2E-FAKE-RIB-0002");
}

async function fillWebinar(page, { image = true } = {}) {
  await page.goto("/activities/webinars/new");
  if (image) await page.locator("#webinar-image-input").setInputFiles(coverPath);
  await page.locator('input[name="title"]').fill(`E2E webinaire ${Date.now()}`);
  await page.locator('input[name="start_date"]').fill(futureDate());
  await clickNext(page, 1);
  await page.locator('select[name="platform"]').selectOption("Zoom");
  await page.locator('input[name="meeting_url"]').fill("https://example.test/e2e-room");
}

async function createActivity(page, kind, { paid = false } = {}) {
  const endpoint = {
    event: "/api/events/",
    training: "/api/trainings/",
    webinar: "/api/webinars/",
  }[kind];
  const steps = { event: 4, training: 4, webinar: 6 }[kind];
  const submitName = {
    event: /Confirmer et créer l'événement/,
    training: /Créer la formation/,
    webinar: /Créer le webinaire/,
  }[kind];

  if (kind === "event") await fillEvent(page, { paid });
  if (kind === "training") await fillTraining(page);
  if (kind === "webinar") await fillWebinar(page);
  await clickNext(page, steps);

  const responsePromise = page.waitForResponse(
    (response) =>
      new URL(response.url()).pathname === endpoint &&
      response.request().method() === "POST",
  );
  const dialogHandler = (dialog) => dialog.accept();
  page.on("dialog", dialogHandler);
  await page.getByRole("button", { name: submitName }).click();
  const response = await responsePromise;
  const responseBody = await response.json();
  page.off("dialog", dialogHandler);
  expect(response.status(), JSON.stringify(responseBody)).toBe(201);
  return responseBody;
}

async function submitPublicRegistration(page, email) {
  const inputs = page.locator(".public-reg-form input");
  await inputs.nth(0).fill("E2E");
  await inputs.nth(1).fill("Participant");
  await inputs.nth(2).fill(email);
  await page
    .locator(".public-reg-field")
    .filter({ hasText: "Organisation" })
    .locator("input")
    .fill("Organisation fictive E2E");
  await page.getByRole("button", { name: "S'inscrire" }).click();
}

test("connexion admin réussie", async ({ page }) => {
  await page.goto("/dashboard");
  await expect(page.getByRole("button", { name: "Notifications" })).toBeVisible();
});

test("connexion admin refusée avec de mauvais identifiants", async ({ browser, baseURL }) => {
  const context = await browser.newContext();
  const page = await context.newPage();
  await page.goto(baseURL);
  await page.getByLabel("Adresse email :").fill(adminEmail);
  await page.getByLabel("Mot de passe :").fill(`${adminPassword}-incorrect`);
  await page.getByRole("button", { name: "Se connecter" }).click();
  await expect(page.getByRole("alert")).toContainText("Email ou mot de passe incorrect");
  await context.close();
});

for (const kind of ["event", "training", "webinar"]) {
  test(`création ${kind} avec image`, async ({ page }) => {
    const activity = await createActivity(page, kind);
    expect(activity.image).toContain("/uploads/");
    expect(activity.status).toBe("draft");
  });

  test(`refus de création ${kind} sans image`, async ({ page }) => {
    if (kind === "event") await fillEvent(page, { image: false });
    if (kind === "training") await fillTraining(page, { image: false });
    if (kind === "webinar") await fillWebinar(page, { image: false });
    await clickNext(page, { event: 4, training: 4, webinar: 6 }[kind]);

    const submitName = {
      event: /Confirmer et créer l'événement/,
      training: /Créer la formation/,
      webinar: /Créer le webinaire/,
    }[kind];
    await page.getByRole("button", { name: submitName }).click();
    await expect(page.getByRole("alert")).toContainText("image de couverture");
  });
}

test("publication, inscription publique, doublon, notification, confirmation, paiement et exports", async ({ context, page }) => {
  const websocketPromise = page.waitForEvent(
    "websocket",
    (websocket) => websocket.url().includes("/ws/notifications"),
  );
  const event = await createActivity(page, "event", { paid: true });
  await websocketPromise;
  await page.goto(`/activities/events/${event.id}`);
  await page.getByRole("button", { name: "Publier" }).click();
  await expect(page.getByText("Publiée").first()).toBeVisible();

  const publicPage = await context.newPage();
  await publicPage.goto(`/inscription/evenement/${event.public_token}`);
  const participantEmail = `e2e-${Date.now()}@example.org`;
  await submitPublicRegistration(publicPage, participantEmail);
  await expect(
    publicPage.getByRole("heading", { name: "Inscription enregistrée" }),
  ).toBeVisible();

  await expect(page.locator(".header-badge")).toHaveText("1");
  await page.getByRole("button", { name: "Notifications" }).click();
  await expect(page.getByText(/s'est inscrit\(e\) à l'événement/)).toBeVisible();

  await publicPage.goto(`/inscription/evenement/${event.public_token}`);
  await submitPublicRegistration(publicPage, participantEmail);
  await expect(publicPage.locator(".public-reg-error")).toContainText("déjà inscrit");

  await page.getByRole("button", { name: /^Participants/ }).click();
  const participantRow = page
    .locator(".event-detail-registrations-table tbody tr")
    .filter({ hasText: participantEmail });
  await expect(participantRow).toBeVisible();
  await participantRow.locator("select").nth(0).selectOption("confirmed");
  await participantRow.locator("select").nth(1).selectOption("paid");
  await expect(participantRow.locator("select").nth(0)).toHaveValue("confirmed");
  await expect(participantRow.locator("select").nth(1)).toHaveValue("paid");

  const [excelDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: "Télécharger Excel" }).click(),
  ]);
  expect(excelDownload.suggestedFilename()).toMatch(/\.xlsx$/);
  expect((await readFile(await excelDownload.path())).subarray(0, 2).toString()).toBe("PK");

  await page.getByRole("button", { name: "Fiche" }).click();
  const [pdfDownload] = await Promise.all([
    page.waitForEvent("download"),
    page.getByRole("button", { name: /Télécharger la fiche PDF/ }).click(),
  ]);
  expect(pdfDownload.suggestedFilename()).toMatch(/\.pdf$/);
  expect((await readFile(await pdfDownload.path())).subarray(0, 4).toString()).toBe("%PDF");
  await publicPage.close();
});
