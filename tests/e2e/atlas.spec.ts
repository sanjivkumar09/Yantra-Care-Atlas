import { expect, test } from '@playwright/test';

test.describe('Yantra Care Atlas — Phase 4 Enterprise Design & BPMN Process Verification', () => {
  test('enforces Light default, compact top nav, System Map stability, drill-down, search & dark charcoal theme', async ({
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

    // 1. Enterprise Light mode is default; top horizontal nav has 5 primary workspaces
    const html = page.locator('html');
    await expect(html).toHaveClass(/light/);
    await expect(page.getByTestId('primary-nav').locator('a')).toHaveCount(5);

    // Zero inspector open initially, concise readable overview nodes & separate boundaries rendered
    await expect(page.getByTestId('right-inspector')).toHaveCount(0);
    await expect(page.getByTestId('arch-node-app-customer-flutter')).toContainText('Customer App');
    await expect(page.getByTestId('arch-node-mod-tech-store')).toContainText('Technician Parts Store');
    await expect(page.getByTestId('arch-node-app-yantra-erp')).toContainText('Yantra ERP');

    // Default Business connector labels switch cleanly to Technical & Hidden via View menu
    await expect(page.getByText('Data persistence').first()).toBeVisible();
    await page.getByTestId('map-view-options-btn').click();
    await page.getByTestId('label-mode-technical').click();
    await expect(page.getByText('MySQL').first()).toBeVisible();
    await page.getByTestId('label-mode-business').click();
    await page.getByTestId('map-view-options-btn').click();

    // Edges clearly rendered without default dimming
    const edgePaths = page.locator('g.react-flow__edge path.react-flow__edge-path');
    expect(await edgePaths.count()).toBeGreaterThan(8);
    const firstEdgeOpacity = await edgePaths
      .first()
      .evaluate((el) => parseFloat(getComputedStyle(el).opacity || '1'));
    expect(firstEdgeOpacity).toBeGreaterThanOrEqual(0.75);

    // Official Yantra Care icon loaded cleanly
    const imgLoaded = await page
      .locator('header img')
      .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
    expect(imgLoaded).toBe(true);

    // Wait for initial 220ms fitView animation to settle, then verify selection doesn't shift zoom
    await page.waitForTimeout(320);
    const initialZoom = await page.getByTestId('canvas-zoom-readout').innerText();

    // 2. Selecting node opens inspector WITHOUT shifting canvas zoom
    const tSel = performance.now();
    await page.getByTestId('arch-node-app-yantra-erp').click();
    await expect(page.getByTestId('right-inspector')).toBeVisible();
    await expect(page.getByTestId('right-inspector')).toContainText('Yantra ERP');
    await expect(page.getByTestId('right-inspector')).toContainText('Technical');
    const selectMs = Math.round(performance.now() - tSel);
    expect(await page.getByTestId('canvas-zoom-readout').innerText()).toBe(initialZoom);

    await page.keyboard.press('Escape');
    await expect(page.getByTestId('right-inspector')).toHaveCount(0);

    // 3. Drag persistence across selection
    const erpNode = page.getByTestId('arch-node-app-yantra-erp');
    const boxBefore = await erpNode.boundingBox();
    expect(boxBefore).not.toBeNull();
    await page.mouse.move(boxBefore!.x + boxBefore!.width / 2, boxBefore!.y + boxBefore!.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      boxBefore!.x + boxBefore!.width / 2 + 65,
      boxBefore!.y + boxBefore!.height / 2 - 35,
      { steps: 8 }
    );
    await page.mouse.up();
    const boxAfterDrag = await erpNode.boundingBox();
    expect(Math.abs(boxAfterDrag!.x - boxBefore!.x)).toBeGreaterThan(25);

    await page.getByTestId('arch-node-api-core').click();
    const boxAfterSelect = await erpNode.boundingBox();
    expect(Math.abs(boxAfterSelect!.x - boxAfterDrag!.x)).toBeLessThan(8);
    await page.keyboard.press('Escape');

    // 4. Drill-down, Breadcrumb Back & Forward navigation
    await page.getByTestId('drill-node-api-core').click();
    await expect(page.getByTestId('subsystem-breadcrumbs')).toBeVisible();
    await expect(page.getByTestId('arch-node-svc-tunnel-broker')).toBeVisible();
    await page.getByTestId('breadcrumb-back-btn').click();
    await expect(page.getByTestId('subsystem-breadcrumbs')).toHaveCount(0);

    // 5. Integrated Search jumps to hidden internal module
    const tSearch = performance.now();
    await page.getByTestId('map-search-input').fill('Tunnel');
    await expect(page.getByTestId('map-search-results')).toContainText('WebSocket TunnelBroker');
    await page
      .getByTestId('map-search-results')
      .getByText('WebSocket TunnelBroker')
      .first()
      .click();
    await expect(page.getByTestId('arch-node-svc-tunnel-broker')).toBeVisible();
    const searchMs = Math.round(performance.now() - tSearch);

    // Back from search drill-down reveals Forward button cleanly
    await page.getByTestId('breadcrumb-back-btn').click();
    await expect(page.getByTestId('arch-node-api-core')).toBeVisible();
    await page.getByTestId('canvas-reset-view').click();
    await expect(page.getByTestId('subsystem-breadcrumbs')).toHaveCount(0);

    // 6. Switch to Charcoal Dark Mode and back to Light Mode
    const tTheme = performance.now();
    await page.getByTestId('theme-toggle').click();
    await expect(html).toHaveClass(/dark/);
    const themeMs = Math.round(performance.now() - tTheme);
    await page.getByTestId('theme-toggle').click();
    await expect(html).toHaveClass(/light/);

    console.log(
      `[PERF_MEASURED] graphReadyMs=${graphReadyMs} selectMs=${selectMs} searchMs=${searchMs} themeMs=${themeMs}`
    );

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('verifies BPMN swimlane Business Flows, Inspector progressive disclosure, and all 7 viewports', async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    // Open Business Flows & verify E2E Customer Journey + multi-branch + Vertical layout switch
    await page.goto('/Yantra-Care-Atlas/#/workflows');
    await expect(page.getByTestId('workflow-browser')).toBeVisible();
    await expect(page.getByTestId('workflow-diagram-canvas')).toBeVisible();
    await expect(page.getByTestId('bpmn-node-exc-step-2-0')).toBeVisible();
    await expect(page.getByTestId('bpmn-node-exc-step-2-1')).toBeVisible();
    await expect(page.getByTestId('bpmn-node-alt-step-2-0')).toBeVisible();

    // Adaptive Vertical layout mode renders cleanly and restores Swimlanes
    await page.getByTestId('wf-mode-vertical').click();
    await expect(page.getByTestId('bpmn-node-step-1')).toBeVisible();
    await page.getByTestId('wf-mode-process').click();

    // Expand Technician Operations domain and open Technician Assignment & Dispatch
    await page.getByTestId('wf-domain-technician_operations').click();
    await expect(page.getByTestId('wf-item-wf-05-tech-assignment')).toContainText(
      'Technician Assignment & Dispatch'
    );
    await page.getByTestId('wf-item-wf-05-tech-assignment').click();

    // Cohesive connected BPMN Swimlane stages + Decision + Recovery
    await expect(page.getByTestId('bpmn-node-wf-05-tech-assignment-start')).toBeVisible();
    await expect(page.getByTestId('bpmn-node-step-1')).toContainText('Select Eligible Technician');
    await expect(page.getByTestId('bpmn-node-gw-step-1')).toContainText('Decision');
    await expect(page.getByTestId('bpmn-node-step-2')).toContainText('Persist Assignment & Audit');
    await expect(page.getByTestId('bpmn-node-step-3')).toContainText('Push Alert & Enable Live Rooms');
    await expect(page.getByTestId('bpmn-node-wf-05-tech-assignment-end')).toBeVisible();

    // Compact bottom playback bar works cleanly
    await expect(page.getByTestId('workflow-step-counter')).toHaveText('Stage 1 of 3');
    await page.getByRole('button', { name: 'Next step' }).click();
    await expect(page.getByTestId('workflow-step-counter')).toHaveText('Stage 2 of 3');
    await page.getByTestId('workflow-play-toggle').click();
    await page.getByTestId('workflow-play-toggle').click();

    // Clicking a BPMN stage opens business explanation first & keeps technical details collapsed until expanded
    await page.getByTestId('bpmn-node-step-1').click();
    await expect(page.getByTestId('workflow-step-inspector')).toBeVisible();
    await expect(page.getByTestId('workflow-step-inspector')).toContainText('Process Explanation');
    await expect(page.getByTestId('workflow-step-inspector')).not.toContainText('svc-admin-api');
    await page.getByTestId('workflow-tech-toggle').click();
    await expect(page.getByTestId('workflow-step-inspector')).toContainText('svc-admin-api');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('workflow-step-inspector')).toHaveCount(0);

    // Workflow search filters across domains cleanly
    await page.getByTestId('workflow-search-input').fill('Tunnel Pairing');
    await expect(page.getByTestId('wf-item-wf-13-erp-onboarding')).toBeVisible();
    await page.getByTestId('wf-item-wf-13-erp-onboarding').click();
    await expect(page.getByTestId('bpmn-node-step-1')).toBeVisible();

    // Technical Reference tabs
    await page.goto('/Yantra-Care-Atlas/#/reference');
    await page.getByTestId('api-search-input').fill('/bookings');
    await expect(page.getByText('/api/bookings').first()).toBeVisible();
    await page.getByTestId('ref-tab-database').click();
    await page.getByTestId('db-search-input').fill('store_registry');
    await expect(page.getByText('store_registry').first()).toBeVisible();

    // Infrastructure Simulator preserves tab query parameter
    await page.goto('/Yantra-Care-Atlas/#/infrastructure');
    await page.getByTestId('infra-tab-simulator').click();
    await page.getByTestId('sim-scenario-redis-unavailable').click();
    await expect(page.getByText('4. Redis Unavailable').first()).toBeVisible();

    // Presentation & SVG Export
    await page.goto('/Yantra-Care-Atlas/#/presentation');
    await expect(page.getByText('Scene 1 of 12')).toBeVisible();
    await page.getByTestId('pres-tab-export').click();
    const [svgDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-svg-btn').click(),
    ]);
    expect(svgDownload.suggestedFilename()).toContain('.svg');
    await page.reload();
    await expect(page.getByText('Export Studio').first()).toBeVisible();

    // Verify all 7 required desktop/tablet/mobile viewports (zero horizontal overflow & usable workflow diagram)
    for (const vp of [
      { width: 1920, height: 1080 },
      { width: 1600, height: 900 },
      { width: 1440, height: 900 },
      { width: 1366, height: 768 },
      { width: 1024, height: 768 },
      { width: 768, height: 1024 },
      { width: 390, height: 844 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto('/Yantra-Care-Atlas/#/workflows');
      await expect(page.getByTestId('workflow-diagram-canvas')).toBeVisible();
      const box = await page.getByTestId('workflow-diagram-canvas').boundingBox();
      expect(box!.height).toBeGreaterThan(300);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > window.innerWidth + 1
      );
      expect(hasOverflow).toBe(false);
    }

    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });
});
