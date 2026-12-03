import { expect, test } from '@playwright/test';

test.describe('Yantra Care Atlas End-to-End Browser Verification', () => {
  test('loads architecture graph, selects node, opens inspector, and measures interactions', async ({ page }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const t0 = performance.now();
    await page.goto('/Yantra-Care-Atlas/#/architecture');
    await expect(page.getByTestId('arch-node-api-core')).toBeVisible({ timeout: 20000 });
    const graphReadyMs = Math.round(performance.now() - t0);

    // Verify official Yantra Care icon loaded properly
    const imgLoaded = await page.locator('header img').evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
    expect(imgLoaded).toBe(true);

    // Click another node and verify right inspector updates
    const tSel = performance.now();
    await page.getByTestId('arch-node-app-yantra-erp').click();
    await expect(page.getByTestId('right-inspector')).toContainText('Yantra ERP');
    const selectMs = Math.round(performance.now() - tSel);

    // Zoom toolbar works
    await page.getByRole('button', { name: 'Zoom in' }).click();
    await expect(page.getByTestId('graph-bottom-toolbar')).toBeVisible();

    // Global Search Command Palette (Ctrl+K trigger)
    const tSearch = performance.now();
    await page.getByTestId('global-search-trigger').click();
    await page.getByTestId('command-palette-input').fill('TunnelBroker');
    await expect(page.getByText('WebSocket TunnelBroker (/tunnel/v1)').first()).toBeVisible();
    const searchMs = Math.round(performance.now() - tSearch);
    await page.keyboard.press('Escape');

    // Theme switching works
    const tTheme = performance.now();
    const html = page.locator('html');
    await expect(html).toHaveClass(/dark/);
    await page.getByTestId('theme-toggle').click();
    await expect(html).toHaveClass(/light/);
    const themeMs = Math.round(performance.now() - tTheme);
    await page.getByTestId('theme-toggle').click();

    console.log(
      `[PERF_MEASURED] graphReadyMs=${graphReadyMs} selectMs=${selectMs} searchMs=${searchMs} themeMs=${themeMs}`
    );

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('navigates across Workflows, API, Database, Simulator, Presentation, Export & Mobile', async ({ page }) => {
    const pageErrors: string[] = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Workflows playback & view switching
    await page.goto('/Yantra-Care-Atlas/#/workflows');
    await expect(page.getByText('Business Workflows (26)')).toBeVisible();
    await page.getByRole('button', { name: 'Next step' }).click();
    await expect(page.getByText('STEP 2/')).toBeVisible();
    await page.getByRole('button', { name: 'Sequence' }).click();
    await page.getByRole('button', { name: 'Data Flow' }).click();

    // API Explorer filtering
    await page.goto('/Yantra-Care-Atlas/#/api');
    await page.getByTestId('api-search-input').fill('/bookings');
    await expect(page.getByText('/api/bookings').first()).toBeVisible();

    // Database Explorer
    await page.goto('/Yantra-Care-Atlas/#/database');
    await page.getByTestId('db-search-input').fill('store_registry');
    await expect(page.getByText('store_registry').first()).toBeVisible();

    // Failure Simulator
    await page.goto('/Yantra-Care-Atlas/#/simulator');
    await page.getByTestId('sim-scenario-redis-unavailable').click();
    await expect(page.getByText('4. Redis Unavailable').first()).toBeVisible();

    // Presentation Studio
    await page.goto('/Yantra-Care-Atlas/#/presentation');
    await expect(page.getByText('Scene 1 of 12')).toBeVisible();
    await page.getByRole('button', { name: 'Next' }).click();
    await expect(page.getByText('Scene 2 of 12')).toBeVisible();

    // Export Studio
    await page.goto('/Yantra-Care-Atlas/#/export');
    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-svg-btn').click(),
    ]);
    expect(download.suggestedFilename()).toContain('.svg');
    await expect(page.getByTestId('export-status')).toContainText('vector SVG');

    // Direct refresh test on sub-route under GitHub Pages base path
    await page.reload();
    await expect(page.getByText('Export Studio').first()).toBeVisible();

    // Mobile viewport check
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/Yantra-Care-Atlas/#/overview');
    await expect(page.getByText('Yantra Care Atlas — Living System Architecture')).toBeVisible();

    expect(pageErrors).toEqual([]);
  });
});
