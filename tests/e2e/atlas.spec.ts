import { expect, test } from '@playwright/test';

test.describe('Yantra Care Atlas — Phase 3 UI/UX & Graph Reliability Verification', () => {
  test('renders uncluttered default System Map, preserves drag/viewport, supports drill-down, search & Escape', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    const t0 = performance.now();
    await page.goto('/Yantra-Care-Atlas/');
    await expect(page.getByTestId('arch-node-api-core')).toBeVisible({ timeout: 20000 });
    const graphReadyMs = Math.round(performance.now() - t0);

    // 1. Initial clean state: no inspector open, minimap hidden, core ecosystem nodes + technician-only store present
    await expect(page.getByTestId('right-inspector')).toHaveCount(0);
    await expect(page.getByTestId('arch-node-app-customer-flutter')).toBeVisible();
    await expect(page.getByTestId('arch-node-app-tech-flutter')).toBeVisible();
    await expect(page.getByTestId('arch-node-mod-tech-store')).toBeVisible();
    await expect(page.getByTestId('arch-node-app-yantra-erp')).toBeVisible();

    // Verify 5 primary workspaces in sidebar
    const sidebarLinks = page.getByTestId('primary-sidebar').locator('a');
    await expect(sidebarLinks).toHaveCount(5);

    // Verify edges render crisply without default dimming
    const edgePaths = page.locator('g.react-flow__edge path.react-flow__edge-path');
    expect(await edgePaths.count()).toBeGreaterThan(8);
    const firstEdgeOpacity = await edgePaths
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).opacity || '1'));
    expect(firstEdgeOpacity).toBeGreaterThanOrEqual(0.75);

    // Verify logo image loads cleanly
    const imgLoaded = await page
      .locator('header img')
      .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
    expect(imgLoaded).toBe(true);

    // Capture initial viewport readout before selecting
    const initialZoom = await page.getByTestId('canvas-zoom-readout').innerText();

    // 2. Select node -> inspector opens cleanly WITHOUT changing viewport zoom!
    const tSel = performance.now();
    await page.getByTestId('arch-node-app-yantra-erp').click();
    await expect(page.getByTestId('right-inspector')).toBeVisible();
    await expect(page.getByTestId('right-inspector')).toContainText('Yantra ERP');
    await expect(page.getByTestId('right-inspector')).toContainText('Technical');
    const selectMs = Math.round(performance.now() - tSel);
    expect(await page.getByTestId('canvas-zoom-readout').innerText()).toBe(initialZoom);

    // 3. Escape closes inspector cleanly & clears selection
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('right-inspector')).toHaveCount(0);

    // 4. Drag node -> position persists after selecting a different node
    const erpNode = page.getByTestId('arch-node-app-yantra-erp');
    const boxBefore = await erpNode.boundingBox();
    expect(boxBefore).not.toBeNull();
    await page.mouse.move(boxBefore!.x + boxBefore!.width / 2, boxBefore!.y + boxBefore!.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      boxBefore!.x + boxBefore!.width / 2 + 70,
      boxBefore!.y + boxBefore!.height / 2 - 40,
      { steps: 8 }
    );
    await page.mouse.up();
    const boxAfterDrag = await erpNode.boundingBox();
    expect(Math.abs(boxAfterDrag!.x - boxBefore!.x)).toBeGreaterThan(30);

    // Click another node and ensure dragged node stays where dropped
    await page.getByTestId('arch-node-api-core').click();
    await expect(page.getByTestId('right-inspector')).toBeVisible();
    const boxAfterOtherSelect = await erpNode.boundingBox();
    expect(Math.abs(boxAfterOtherSelect!.x - boxAfterDrag!.x)).toBeLessThan(8);
    await page.keyboard.press('Escape');

    // 5. Zoom does NOT hide overview nodes or reset layout
    await page.getByTestId('canvas-zoom-in').click();
    await expect(page.getByTestId('arch-node-api-core')).toBeVisible();
    await expect(page.getByTestId('arch-node-app-yantra-erp')).toBeVisible();

    // 6. Subsystem drill-down & Breadcrumb Back navigation
    await page.getByTestId('drill-node-api-core').click();
    await expect(page.getByTestId('subsystem-breadcrumbs')).toBeVisible();
    await expect(page.getByTestId('arch-node-svc-tunnel-broker')).toBeVisible();
    await page.getByTestId('breadcrumb-back-btn').click();
    await expect(page.getByTestId('subsystem-breadcrumbs')).toHaveCount(0);
    await expect(page.getByTestId('arch-node-group-infra')).toBeVisible();

    // 7. Integrated Search jumps directly to hidden/L2 module
    const tSearch = performance.now();
    await page.getByTestId('map-search-input').fill('Tunnel');
    await expect(page.getByTestId('map-search-results')).toContainText('WebSocket TunnelBroker');
    await page
      .getByTestId('map-search-results')
      .getByText('WebSocket TunnelBroker')
      .first()
      .click();
    await expect(page.getByTestId('arch-node-svc-tunnel-broker')).toBeVisible();
    await expect(page.getByTestId('right-inspector')).toContainText('TunnelBroker');
    const searchMs = Math.round(performance.now() - tSearch);

    // Reset button restores clean overview
    await page.getByTestId('canvas-reset-view').click();
    await expect(page.getByTestId('right-inspector')).toHaveCount(0);
    await expect(page.getByTestId('subsystem-breadcrumbs')).toHaveCount(0);

    // 8. Theme switching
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

  test('verifies consolidated workspaces, exports, and multi-viewport responsiveness', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Business Flows
    await page.goto('/Yantra-Care-Atlas/#/workflows');
    await expect(page.getByText('Business Workflows (26)')).toBeVisible();
    await page.getByRole('button', { name: 'Next step' }).click();
    await expect(page.getByText('STEP 2/')).toBeVisible();

    // Consolidated Technical Reference tabs
    await page.goto('/Yantra-Care-Atlas/#/reference');
    await page.getByTestId('api-search-input').fill('/bookings');
    await expect(page.getByText('/api/bookings').first()).toBeVisible();
    await page.getByTestId('ref-tab-database').click();
    await page.getByTestId('db-search-input').fill('store_registry');
    await expect(page.getByText('store_registry').first()).toBeVisible();
    await page.getByTestId('ref-tab-events').click();
    await page.getByTestId('ref-tab-security').click();

    // Consolidated Infrastructure tabs
    await page.goto('/Yantra-Care-Atlas/#/infrastructure');
    await page.getByTestId('infra-tab-simulator').click();
    await page.getByTestId('sim-scenario-redis-unavailable').click();
    await expect(page.getByText('4. Redis Unavailable').first()).toBeVisible();

    // Consolidated Presentation & Export tabs
    await page.goto('/Yantra-Care-Atlas/#/presentation');
    await expect(page.getByText('Scene 1 of 12')).toBeVisible();
    await page.getByTestId('pres-tab-export').click();
    const [svgDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-svg-btn').click(),
    ]);
    expect(svgDownload.suggestedFilename()).toContain('.svg');
    await expect(page.getByTestId('export-status')).toContainText('vector SVG');

    // Backward-compatible route check & reload check
    await page.goto('/Yantra-Care-Atlas/#/export');
    await page.reload();
    await expect(page.getByText('Export Studio').first()).toBeVisible();

    // Desktop & laptop viewports: check zero horizontal overflow
    for (const vp of [
      { width: 1920, height: 1080 },
      { width: 1440, height: 900 },
      { width: 1366, height: 768 },
      { width: 1024, height: 768 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/Yantra-Care-Atlas/#/architecture');
      await expect(page.getByTestId('arch-node-api-core')).toBeVisible();
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(hasOverflow).toBe(false);
    }

    // Mobile responsive layout & bottom-sheet inspector
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto('/Yantra-Care-Atlas/#/architecture');
    await expect(page.getByTestId('arch-node-api-core')).toBeVisible();
    const mobileOverflow = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth + 1
    );
    expect(mobileOverflow).toBe(false);
    await page.getByTestId('arch-node-api-core').click();
    await expect(page.getByTestId('mobile-inspector')).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
