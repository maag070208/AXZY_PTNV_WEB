import { test, expect } from "./support/fixtures";
import { E2E_PREFIX, newRunId, route } from "./support/env";
import { waitForToast } from "./support/pages/components";
import type { APIRequestContext, Locator } from "@playwright/test";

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
let payRoomNumber = "";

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

/**
 * Los montos (ITInputNumber) llegan precargados y se reformatean al enfocar: `fill` dejaba el cursor al
 * final y anexaba ("1000" + "400"). Se escribe como un usuario: enfocar, seleccionar todo y teclear.
 */
const fillMoney = async (input: Locator, amount: string) => {
  await input.click();
  await input.press("ControlOrMeta+a");
  await input.pressSequentially(amount);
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

    // Tercera habitación, para el walk-in con cobro de la Fase 2.
    payRoomNumber = `E2P-${RUN_ID.slice(0, 8)}`;
    await create(ctxApi, "hotel/rooms", {
      zoneId: zone.id,
      typeId: roomType.id,
      number: payRoomNumber,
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

  test("Fase 2: caja, walk-in con cobro, cuenta, reembolso, check-out con saldo y cierre con diferencia", async ({ page }) => {
    // 1. Caja: se abre con tipo de cambio y fondo (si ya había una abierta, se reutiliza).
    await page.goto(route("/reception/cash"));
    await expect(page.getByRole("heading", { name: "Caja", level: 1 })).toBeVisible();
    const openButton = page.getByRole("button", { name: "Abrir caja" }).first();
    if (await openButton.isVisible({ timeout: 10_000 }).catch(() => false)) {
      await openButton.click();
      await page.locator('input[name="cashUsdRate"]').fill("17.5");
      await page.locator('input[name="cashOpeningMxn"]').fill("500");
      await page.getByRole("button", { name: "Abrir caja" }).last().click();
      await waitForToast(page, "Caja abierta");
    }
    await expect(page.getByRole("button", { name: "Cerrar caja" })).toBeVisible({ timeout: 15_000 });

    // 2. Walk-in de 1 noche a $1,000 con un anticipo de $400 en efectivo.
    await page.goto(route("/reception/reservations"));
    await page.getByRole("button", { name: "Walk-in" }).first().click();
    await page.locator('input[name="walkInGuest"]').fill(`${PREFIX} Cobro`);
    await page.locator('input[name="walkInAdults"]').fill("1");
    await page.locator('input[name="walkInRate"]').fill("1000");
    const roomSelect = page.locator('select[name="walkInRoom"]');
    await expect
      .poll(async () => (await roomSelect.locator("option").allTextContents()).some((l) => l.includes(payRoomNumber)), {
        timeout: 15_000,
      })
      .toBe(true);
    const labels = await roomSelect.locator("option").allTextContents();
    await roomSelect.selectOption({ label: labels.find((l) => l.includes(payRoomNumber))! });
    await page.getByText("Cobrar ahora").click();
    await fillMoney(page.locator('input[name="walkInPaymentAmount"]'), "400");
    await page.getByRole("button", { name: "Registrar walk-in" }).click();
    await waitForToast(page, "Walk-in registrado");
    await expect(page.getByRole("heading", { name: "Detalle de reserva", level: 1 })).toBeVisible({ timeout: 15_000 });

    // 3. Cuenta: saldo $600; cobro del resto (Idempotency-Key lo manda la pantalla).
    await page.getByRole("button", { name: "Cuenta", exact: true }).click();
    await expect(page.getByText("$600.00 MXN").first()).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Cobrar", exact: true }).first().click();
    await fillMoney(page.locator('input[name="paymentAmount"]'), "600");
    await page.getByRole("button", { name: "Registrar cobro" }).click();
    await waitForToast(page, "Cobro registrado");
    await expect(page.getByText("$0.00 MXN").first()).toBeVisible({ timeout: 15_000 });

    // 4. Reembolso parcial de $100 (ADMIN tiene reception.refund): el saldo vuelve a $100.
    await page.getByRole("button", { name: "Reembolsar" }).first().click();
    await fillMoney(page.locator('input[name="refundAmount"]'), "100");
    await page.locator('textarea[name="refundReason"]').fill("E2E reembolso parcial");
    await page.getByRole("button", { name: "Reembolsar" }).last().click();
    await waitForToast(page, "Reembolso registrado");
    await expect(page.getByText("$100.00 MXN").first()).toBeVisible({ timeout: 15_000 });

    // 5. Check-out con saldo: 409 RESERVATION_BALANCE_DUE → aviso con el saldo y botón para cobrar.
    await page.getByRole("button", { name: "Check-out", exact: true }).click();
    await expect(page.getByText(/saldo pendiente de/)).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Cobrar", exact: true }).first().click();
    await fillMoney(page.locator('input[name="paymentAmount"]'), "100");
    await page.getByRole("button", { name: "Registrar cobro" }).click();
    await waitForToast(page, "Cobro registrado");
    await page.getByRole("button", { name: "Check-out", exact: true }).click();
    await waitForToast(page, "Check-out registrado");

    // 6. Cierre de caja con diferencia: exige motivo.
    await page.goto(route("/reception/cash"));
    await page.getByRole("button", { name: "Cerrar caja" }).first().click();
    await page.locator('input[name="cashCountedMxn"]').fill("1");
    await page.locator('input[name="cashCountedUsd"]').fill("0");
    await page.getByRole("button", { name: "Cerrar caja" }).last().click();
    await expect(page.getByText("escribe el motivo de la diferencia", { exact: false })).toBeVisible();
    await page.locator('textarea[name="cashDifferenceReason"]').fill("E2E diferencia");
    await page.getByRole("button", { name: "Cerrar caja" }).last().click();
    await waitForToast(page, "Caja cerrada");
  });
  test("Fase 4: tarifas y políticas, cotización en el alta, cancelación con política, agotado y lista de espera", async ({ page, ctxApi }) => {
    // Tipo propio con una sola habitación, para no interferir con el resto de los casos.
    const kit = await create(ctxApi, "hotel/kits", { name: `${PREFIX} F4 KIT` });
    const building = await create(ctxApi, "hotel/zones", { name: `${PREFIX} F4 EDIFICIO`, kind: "BUILDING" });
    const zone = await create(ctxApi, "hotel/zones", { name: `${PREFIX} F4 ZONA`, kind: "FLOOR", parentId: building.id });
    const type = await create(ctxApi, "hotel/room-types", { name: `${PREFIX} F4 TIPO`, capacity: 2, kitId: kit.id });
    await create(ctxApi, "hotel/rooms", {
      zoneId: zone.id,
      typeId: type.id,
      number: `E4-${RUN_ID.slice(0, 8)}`,
      status: "AVAILABLE",
    });
    const policy = await create(ctxApi, "reception/policies", {
      name: `${PREFIX} POLÍTICA`,
      freeCancellationHours: 48,
      refundPercent: 100,
      penaltyNights: 1,
      noShowNights: 1,
    });
    const rateName = `${PREFIX} TARIFA`;
    await create(ctxApi, "reception/rates", {
      name: rateName,
      roomTypeId: type.id,
      currency: "MXN",
      nightlyRate: 1000,
      weekendRate: 1500,
      startDate: day(-1),
      endDate: day(120),
      minNights: 1,
      priority: 0,
      cancellationPolicyId: policy.id,
    });
    // Cupo en cero: el tipo queda agotado en esas noches.
    await create(ctxApi, "reception/quotas", { roomTypeId: type.id, startDate: day(60), endDate: day(70), maxRooms: 0 });

    const pickType = async () => {
      const select = page.locator('select[name="reservationRoomType"]');
      const labels = await select.locator("option").allTextContents();
      const label = labels.find((item) => item.includes(type.name));
      expect(label, "el tipo de la Fase 4 debe aparecer en el alta").toBeTruthy();
      await select.selectOption({ label: label! });
    };

    // 1. Administración: pestañas y lo sembrado por API.
    await page.goto(route("/reception/rates"));
    await expect(page.getByRole("heading", { name: "Tarifas y políticas", level: 1 })).toBeVisible();
    await expect(page.getByText(rateName, { exact: false }).first()).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Políticas", exact: true }).click();
    await expect(page.getByText(`${PREFIX} POLÍTICA`, { exact: false }).first()).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Cupos", exact: true }).click();
    await expect(page.getByText("máx. 0 habitaciones", { exact: false }).first()).toBeVisible({ timeout: 15_000 });

    // 2. Alta con cotización: la tarjeta de la tarifa aparece y la reserva guarda su precio.
    const guest = `${PREFIX} F4 Huésped`;
    await page.goto(route("/reception/reservations"));
    await page.getByRole("button", { name: "Nueva reserva" }).click();
    await page.locator('input[name="reservationGuest"]').fill(guest);
    await page.locator('input[name="reservationArrival"]').fill(displayDay(day(30)));
    await page.locator('input[name="reservationDeparture"]').fill(displayDay(day(32)));
    await pickType();
    await expect(page.locator('button[name="reservationQuoteRate"]').filter({ hasText: rateName })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Guardar reserva" }).click();
    await waitForToast(page, "Reserva guardada");

    // 3. Detalle con tarifa aplicada; cancelar muestra política, penalización y reembolso sugerido.
    await page.locator("table tbody tr").filter({ hasText: guest }).click();
    await expect(page.getByRole("heading", { name: "Detalle de reserva", level: 1 })).toBeVisible();
    await expect(page.getByText("Precio y política", { exact: true })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Cancelar", exact: true }).click();
    await expect(page.getByTestId("cancel-penalty")).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("cancel-refund")).toBeVisible();
    await page.getByRole("button", { name: "Cancelar reserva" }).click();
    await waitForToast(page, "Reserva cancelada");

    // 4. Noches con cupo cero: «Agotado» y alta en la lista de espera con los datos precargados.
    const waiting = `${PREFIX} F4 Espera`;
    await page.goto(route("/reception/reservations"));
    await page.getByRole("button", { name: "Nueva reserva" }).click();
    await page.locator('input[name="reservationGuest"]').fill(waiting);
    await page.locator('input[name="reservationArrival"]').fill(displayDay(day(61)));
    await page.locator('input[name="reservationDeparture"]').fill(displayDay(day(63)));
    await pickType();
    await expect(page.getByText("Agotado.", { exact: false })).toBeVisible({ timeout: 15_000 });
    await page.getByRole("button", { name: "Agregar a lista de espera" }).click();
    await expect(page.locator('input[name="waitlistGuest"]')).toHaveValue(waiting);
    await page.getByRole("button", { name: "Agregar", exact: true }).click();
    await waitForToast(page, "Agregado a la lista de espera");

    await page.goto(route("/reception/waitlist"));
    await expect(page.getByRole("heading", { name: "Lista de espera", level: 1 })).toBeVisible();
    await expect(page.locator("table tbody tr").filter({ hasText: waiting })).toBeVisible({ timeout: 15_000 });
    await expect(page.locator("table tbody tr").filter({ hasText: waiting }).getByText("En espera")).toBeVisible();
  });
  test("Fase 6: precheck con caja abierta bloquea, cierre del día (con no-shows), banner, acciones deshabilitadas y reapertura", async ({ page, ctxApi }) => {
    // Se asegura una caja abierta (si ya había, se reutiliza) para comprobar que bloquea el cierre.
    const current = await ctxApi.get("reception/cash-sessions/current");
    if (!(await current.json())) {
      await create(ctxApi, "reception/cash-sessions/open", { usdRate: 17.5, openingMxn: 0, openingUsd: 0 });
    }

    // Toda prueba que cierre el día debe reabrirlo: este guard lo garantiza aunque falle algo.
    const reopenIfClosed = async () => {
      const response = await ctxApi.get("reception/business-day");
      const business = (await response.json()) as { closed?: boolean; auditId?: string | null };
      if (business.closed && business.auditId) {
        await ctxApi.post(`reception/night-audit/${business.auditId}/reopen`, { data: { reason: "E2E limpieza" } });
      }
    };

    try {
      // 1. Con la caja abierta, el cierre está bloqueado.
      await page.goto(route("/reception/night-audit"));
      await expect(page.getByRole("heading", { name: "Cierre del día", level: 1 })).toBeVisible();
      await expect(page.getByText("Cajas abiertas", { exact: false }).first()).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole("button", { name: "Cerrar día", exact: true })).toBeDisabled();

      // 2. Se cierra la caja del usuario E2E por API (contado = esperado; puede venir de la Fase 2) y el precheck se despeja.
      const session = (await (await ctxApi.get("reception/cash-sessions/current")).json()) as {
        id: string;
        expectedMxn: number;
        expectedUsd: number;
      } | null;
      if (session) {
        const response = await ctxApi.post(`reception/cash-sessions/${session.id}/close`, {
          data: { countedMxn: session.expectedMxn ?? 0, countedUsd: session.expectedUsd ?? 0, differenceReason: null },
        });
        expect(response.status()).toBeLessThan(300);
      }
      // Rutas hash: un `goto` a la misma URL no recarga y el precheck seguiría en caché; se recarga.
      await page.reload();
      await expect(page.getByRole("heading", { name: "Cierre del día", level: 1 })).toBeVisible();
      // Llegadas pendientes: se pasan a no-show al cerrar.
      const markNoShows = page.getByText("Marcar como no-show al cerrar", { exact: false });
      if (await markNoShows.isVisible({ timeout: 10_000 }).catch(() => false)) await markNoShows.click();

      // 3. Cerrar día → confirmación → PDF ofrecido.
      await page.getByRole("button", { name: "Cerrar día", exact: true }).click();
      await page.getByRole("button", { name: "Cerrar día", exact: true }).last().click();
      await waitForToast(page, "Día cerrado");
      await expect(page.getByRole("button", { name: "PDF de cierre" }).first()).toBeVisible();

      // 4. Banner en el tablero y acciones de escritura deshabilitadas.
      await page.goto(route("/reception"));
      await expect(page.getByText("está cerrado", { exact: false }).first()).toBeVisible({ timeout: 15_000 });
      await expect(page.getByRole("button", { name: "Walk-in" }).first()).toBeDisabled();

      // 5. Reabrir desde el historial, con motivo.
      await page.goto(route("/reception/night-audit"));
      await page.locator("table tbody tr").filter({ hasText: "Cerrado" }).first().click();
      await page.getByRole("button", { name: "Reabrir", exact: true }).click();
      await page.locator('textarea[name="nightAuditReopenReason"]').fill("E2E reapertura");
      await page.getByRole("button", { name: "Reabrir día" }).click();
      await waitForToast(page, "Día reabierto");

      await page.goto(route("/reception"));
      await expect(page.getByText("está cerrado", { exact: false })).toHaveCount(0);
    } finally {
      await reopenIfClosed();
    }
  });

  test("Fase 6: reportes (KPIs, exportar) e historial del huésped por correo", async ({ page, ctxApi }) => {
    const email = `e2e-${RUN_ID.slice(0, 8)}@example.com`;
    const guest = `${PREFIX} F6 Historial`;
    await create(ctxApi, "reception/reservations", {
      guestName: guest,
      guestEmail: email,
      adults: 1,
      children: 0,
      arrivalDate: day(40),
      departureDate: day(42),
      nightlyRate: 900,
      currency: "MXN",
    });

    await page.goto(route("/reception/reports"));
    await expect(page.getByRole("heading", { name: "Reportes", level: 1 })).toBeVisible();
    await expect(page.getByText("Ocupación", { exact: true }).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Exportar CSV" })).toBeEnabled({ timeout: 15_000 });
    await expect(page.getByRole("button", { name: "Exportar PDF" })).toBeEnabled();

    await page.getByRole("button", { name: "Huéspedes", exact: true }).click();
    await page.locator('input[name="guestHistoryQuery"]').fill(email);
    await expect(page.getByText(guest, { exact: false }).first()).toBeVisible({ timeout: 15_000 });
    await expect(page.getByTestId("guest-history-summary").first()).toBeVisible();
  });
});
