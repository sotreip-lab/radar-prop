import { expect, test } from "@playwright/test";

const USUARIO = process.env.RADAR_E2E_USUARIO || "bautista";
const CLAVE = process.env.RADAR_E2E_CLAVE || "Prueba1234";

test.beforeEach(async ({ page, isMobile }) => {
  test.skip(!!isMobile, "solo PC");
  await page.goto("/");
  await page.getByLabel("Usuario o email").fill(USUARIO);
  await page.getByLabel("Contraseña").fill(CLAVE);
  await page.getByRole("button", { name: "Ingresar" }).click();
  await expect(page.getByText("Revisado:")).toBeVisible();
});

test("PC: diseño de El Ojo de Dios con semáforo, detalle con crédito y selección", async ({ page }) => {
  await expect(page.locator("header")).toContainText("nuevas en 24 h");
  await expect(page.locator("aside")).toContainText("Pedido del cliente");
  await page.locator("input.c-big").fill("150000");
  await page.locator("aside .c-chip", { hasText: "Casa" }).first().click();
  await expect(page.locator(".c-pill").first()).toContainText("Verde");
  const fila = page.locator("tr.c-r.c-Verde").first();
  await fila.click();
  const det = page.locator("tr.c-det").first();
  await expect(det).toContainText("Crédito hipotecario UVA");
  await expect(det.locator(".c-cred-estado").first()).toContainText(/Califica|No califica/);
  await expect(det).toContainText("TEA");
  await fila.locator("input.c-ckp").click();
  await expect(fila.locator("input.c-ckp")).toBeChecked();
  await expect(page.locator(".c-selbar")).toContainText("1 seleccionada");
  await page.getByRole("button", { name: "Quitar selección" }).click();
  await expect(page.locator(".c-selbar")).toHaveCount(0);
});

test("PC: mapa con zona y orden por columna", async ({ page }) => {
  await page.locator(".c-bar").getByRole("button", { name: "Mapa" }).click();
  await expect(page.locator(".c-maptools")).toContainText("en el mapa");
  await page.getByRole("button", { name: "Usar lo que se ve" }).click();
  await expect(page.locator(".c-maptools")).toContainText("adentro");
  await expect(page.locator(".c-zona-activa")).toBeVisible();
  await page.getByRole("button", { name: "Borrar zona" }).click();
  await page.locator("th", { hasText: "Precio" }).first().click();
  await expect(page.locator("th", { hasText: "Precio" }).first()).toContainText("▲");
});

test("PC: simulador de crédito con líneas que califican y que no", async ({ page }) => {
  await page.locator("header").getByRole("button", { name: "Crédito UVA" }).click();
  await page.getByLabel("Valor de la propiedad").fill("300000");
  const sel = page.getByLabel("Línea de crédito");
  await expect(sel.locator("optgroup")).toHaveCount(2);
  await expect(page.locator(".c-cred-estado, .cred-estado").first()).toContainText(/Califica/);
});

test("PC: Ver detalle desde el mapa abre una ventana y el detalle entra sin correrse al costado", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.locator("input.c-big").fill("150000");
  await page.locator("aside .c-chip", { hasText: "Casa" }).first().click();
  await expect(page.locator(".c-pill").first()).toContainText("Verde");
  await page.locator(".c-bar").getByRole("button", { name: "Mapa" }).click();
  await expect(page.locator(".c-maptools")).toContainText("en el mapa");
  // primer punto del mapa -> popup -> Ver detalle
  await page.waitForTimeout(800);
  const punto = await page.evaluate(() => { // los puntos van en un canvas: busco un píxel con color de marcador
    const cv = document.querySelector(".c-mapwrap canvas.leaflet-zoom-animated") as HTMLCanvasElement;
    const ctx = cv.getContext("2d")!; const b = cv.getBoundingClientRect(); const k = cv.width / b.width;
    const img = ctx.getImageData(0, 0, cv.width, cv.height).data;
    for (let y = 40; y < cv.height - 40; y += 2) for (let x = 40; x < cv.width - 40; x += 2) {
      const i = (y * cv.width + x) * 4;
      if (img[i + 3] > 200 && Math.max(img[i], img[i + 1], img[i + 2]) - Math.min(img[i], img[i + 1], img[i + 2]) > 80) return { x: b.left + x / k, y: b.top + y / k + 4 };
    }
    return null;
  });
  expect(punto).not.toBeNull();
  await page.mouse.click(punto!.x, punto!.y);
  await page.getByRole("button", { name: "Ver detalle" }).first().click();
  const dlg = page.getByRole("dialog", { name: "Detalle de la propiedad" });
  await expect(dlg).toBeVisible();
  await expect(dlg.locator(".c-grid")).toContainText("Operación");
  const caja = await dlg.evaluate((el) => ({ sw: el.scrollWidth, cw: el.clientWidth }));
  expect(caja.sw).toBeLessThanOrEqual(caja.cw + 1);
  await page.screenshot({ path: "test-results/detalle-mapa.png" });
  await page.keyboard.press("Escape");
  await expect(dlg).toHaveCount(0);
  // detalle desplegado en la tabla: entra en lo que se ve
  await page.locator("tr.c-r").first().click();
  const ins = page.locator(".c-detin").first();
  await expect(ins).toContainText("Operación");
  const r = await ins.evaluate((el) => { const tw = el.closest(".c-tw")!.getBoundingClientRect(); const b = el.getBoundingClientRect(); return { izq: b.left - tw.left, der: tw.right - b.right }; });
  expect(r.izq).toBeGreaterThanOrEqual(0);
  expect(r.der).toBeGreaterThanOrEqual(0);
  await ins.scrollIntoViewIfNeeded();
  await page.screenshot({ path: "test-results/detalle-tabla.png" });
});
