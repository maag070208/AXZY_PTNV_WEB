import { test, expect } from "./support/fixtures";
import { E2E_PREFIX, newRunId, route } from "./support/env";
import { waitForToast } from "./support/pages/components";
import type { APIRequestContext } from "@playwright/test";

/**
 * Recepción (`/reception`): tablero del día, alta de una reserva desde la
 * lista, búsqueda por folio, detalle y check-in con una habitación libre.
 *
 * La habitación se siembra por API (zona → tipo → habitación disponible) para
 * que el check-in tenga dónde asignar; lo que se prueba es la pantalla.
 */

const RUN_ID = newRunId();
const PREFIX = `${E2E_PREFIX}-RECEPCION ${RUN_ID}`;
const GUEST = `${PREFIX} Huésped`;

let roomTypeName = "";
let roomNumber = "";
let walkInRoomNumber = "";

/** Día local `AAAA-MM-DD` desplazado, sin pasar por UTC. */
const day = (offset: number): string => {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const dayOfMonth = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${dayOfMonth}`;
};

/** `AAAA-MM-DD` → `dd/mm/aaaa`, que es lo que escribe el ITDatePicker. */
const displayDay = (iso: string): string => {
  const [year, month, dayOfMonth] = iso.split("-");
  return `${dayOfMonth}/${month}/${year}`;
};

const create = async (api: APIRequestContext, path: string, data: unknown) => {
  const response = await api.post(path, { data });
  if (response.status() !== 200 && response.status() !== 201) {
    throw new Error(`${path}: HTTP ${response.status()} → ${await response.text()}`);
  }
  return (await response.json()) as { id: string; name: string };
};

test.describe("Recepción (pantalla)", () => {
  test.beforeAll(async ({ ctxApi }) => {
    const kit = await create(ctxApi, "hotel/kits", { name: `${PREFIX} KIT` });
    const building = await create(ctxApi, "hotel/zones", { name: `${PREFIX} EDIFICIO`, kind: "BUILDING" });
    const zone = await create(ctxApi, "hotel/zones", {
      name: `${PREFIX} ZONA`,
      kind: "FLOOR",
      parentId: building.id,
    });
    const roomType = await create(ctxApi, "hotel/room-types", {
      name: `${PREFIX} TIPO`,
      capacity: 4,
      kitId: kit.id,
    });
    roomTypeName = roomType.name;
    roomNumber = `E2E-${RUN_ID.slice(0, 8)}`;

    await create(ctxApi, "hotel/rooms", {
      zoneId: zone.id,
      typeId: roomType.id,
      number: roomNumber,
      status: "AVAILABLE",
    });

    // Segunda habitación, solo para el walk-in.
    walkInRoomNumber = `E2W-${RUN_ID.slice(0, 8)}`;
    await create(ctxApi, "hotel/rooms", {
      zoneId: zone.id,
      typeId: roomType.id,
      number: walkInRoomNumber,
      status: "AVAILABLE",
    });
  });

  test("tablero, alta, búsqueda por folio, detalle y check-in", async ({ page }) => {
    const arrival = day(20);
    const departure = day(22);

    // 1. Tablero del día.
    await page.goto(route("/reception"));
    await expect(page.getByRole("heading", { name: "Recepción", level: 1 })).toBeVisible();
    for (const kpi of ["Llegadas hoy", "Salidas hoy", "En casa", "Habitaciones disponibles"]) {
      await expect(page.getByText(kpi, { exact: true })).toBeVisible({ timeout: 15_000 });
    }
    await expect(page.getByText("Llegadas de hoy", { exact: true })).toBeVisible();
    await expect(page.getByText("Salidas de hoy", { exact: true })).toBeVisible();
    await expect(page.getByText("Huéspedes en casa", { exact: true })).toBeVisible();

    // 2. Alta desde la lista de reservas.
    await page.goto(route("/reception/reservations"));
    await expect(page.getByRole("heading", { name: "Reservas", level: 1 })).toBeVisible();
    await page.getByRole("button", { name: "Nueva reserva" }).click();

    await page.locator('input[name="reservationGuest"]').fill(GUEST);
    await page.locator('input[name="reservationPhone"]').fill("6641234567");
    await page.locator('input[name="reservationEmail"]').fill("recepcion-e2e@example.com");
    await page.locator('input[name="reservationDocument"]').fill("E2E-DOC-001");
    await page.locator('input[name="reservationAdults"]').fill("2");
    await page.locator('input[name="reservationArrival"]').fill(displayDay(arrival));
    await page.locator('input[name="reservationDeparture"]').fill(displayDay(departure));
    await page.locator('input[name="reservationRate"]').fill("1500");

    // El tipo de habitación se elige por nombre (la opción agrega la capacidad).
    const roomTypeSelect = page.locator('select[name="reservationRoomType"]');
    const roomTypeLabels = await roomTypeSelect.locator("option").allTextContents();
    const roomTypeLabel = roomTypeLabels.find((label) => label.includes(roomTypeName));
    expect(roomTypeLabel, "el tipo de habitación sembrado debe aparecer en el alta").toBeTruthy();
    await roomTypeSelect.selectOption({ label: roomTypeLabel! });

    await page.getByRole("button", { name: "Guardar reserva" }).click();
    await waitForToast(page, "Reserva guardada");

    // 3. La reserva queda en la tabla; se busca por folio.
    const row = page.locator("table tbody tr").filter({ hasText: GUEST });
    await expect(row).toBeVisible({ timeout: 15_000 });
    const text = await row.innerText();
    const folio = text.match(/PN-\d{5,}/)?.[0];
    expect(folio, "la fila debe traer el folio PN-#####").toBeTruthy();

    await page.locator('input[name="filter-folio"]').fill(folio!);
    await expect(page.locator("table tbody tr").filter({ hasText: GUEST })).toBeVisible();

    // 4. Detalle de la reserva.
    await page.locator("table tbody tr").filter({ hasText: GUEST }).click();
    await expect(page.getByRole("heading", { name: "Detalle de reserva", level: 1 })).toBeVisible();
    await expect(page.getByText(folio!, { exact: true }).first()).toBeVisible();
    await expect(page.getByText(GUEST, { exact: true }).first()).toBeVisible();

    // 5. Check-in con la habitación disponible.
    await page.getByRole("button", { name: "Check-in", exact: true }).click();
    const roomSelect = page.locator('select[name="checkInRoom"]');
    await expect(roomSelect).toBeVisible({ timeout: 15_000 });
    const roomLabels = await roomSelect.locator("option").allTextContents();
    const roomLabel = roomLabels.find((label) => label.includes(roomNumber));
    expect(roomLabel, "la habitación sembrada debe estar disponible para el check-in").toBeTruthy();
    await roomSelect.selectOption({ label: roomLabel! });

    await page.getByRole("button", { name: "Hacer check-in" }).click();
    await waitForToast(page, "Check-in registrado");
    await expect(page.getByText("En casa", { exact: true }).first()).toBeVisible({ timeout: 15_000 });
  });
  test("Fase 1: walk-in, pestañas del detalle, acompañante, pase exprés y no-show bloqueado", async ({ page }) => {
    // 1. Walk-in desde la lista: queda en casa y navega al detalle.
    await page.goto(route("/reception/reservations"));
    await page.getByRole("button", { name: "Walk-in" }).first().click();
    await page.locator('input[name="walkInGuest"]').fill(`${PREFIX} Walk-in`);
    await page.locator('input[name="walkInAdults"]').fill("2");
    await page.locator('input[name="walkInRate"]').fill("900");

    const walkInRoomSelect = page.locator('select[name="walkInRoom"]');
    await expect
      .poll(async () => (await walkInRoomSelect.locator("option").allTextContents()).some((l) => l.includes(walkInRoomNumber)), {
        timeout: 15_000,
      })
      .toBe(true);
    const walkInLabels = await walkInRoomSelect.locator("option").allTextContents();
    await walkInRoomSelect.selectOption({ label: walkInLabels.find((l) => l.includes(walkInRoomNumber))! });

    await page.getByRole("button", { name: "Registrar walk-in" }).click();
    await waitForToast(page, "Walk-in registrado");
    await expect(page.getByRole("heading", { name: "Detalle de reserva", level: 1 })).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("En casa", { exact: true }).first()).toBeVisible();

    // 2. Huéspedes: alta de un acompañante (adultos 2 → máximo 1).
    await page.getByRole("button", { name: "Huéspedes" }).click();
    await page.getByRole("button", { name: "Agregar" }).first().click();
    await page.locator('input[name="companionName"]').fill(`${PREFIX} Acompañante`);
    await page.getByRole("button", { name: "Agregar" }).last().click();
    await waitForToast(page, "Acompañante agregado");
    await expect(page.getByText(`${PREFIX} Acompañante`)).toBeVisible();

    // 3. Historial: el walk-in y el acompañante quedan registrados.
    await page.getByRole("button", { name: "Historial" }).click();
    await expect(page.getByText("Acompañante agregado", { exact: true }).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByText("Check-in", { exact: true }).first()).toBeVisible();

    // 4. Una reserva en casa no ofrece No-show ni pase exprés.
    await expect(page.getByRole("button", { name: "No-show" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Pase exprés" })).toHaveCount(0);

    // 5. Check-in exprés: un código inexistente muestra el mensaje claro.
    await page.goto(route("/reception"));
    await page.locator('input[name="expressCode"]').fill("000000");
    await page.getByRole("button", { name: "Buscar" }).click();
    await expect(page.getByText("No existe un pase con ese código.")).toBeVisible({ timeout: 15_000 });
  });
});
