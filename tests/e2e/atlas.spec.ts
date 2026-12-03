import fs from 'node:fs';
import { expect, test } from '@playwright/test';

test.describe('Yantra Care Atlas — Phase 6 Enterprise Release & Interaction Verification', () => {
  test('verifies Light default, System Map interactions, edge selection, resize, orientation, nav history & dark theme', async ({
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

    // 1. Enterprise Light mode default & 5 primary workspaces
    const html = page.locator('html');
    await expect(html).toHaveClass(/light/);
    await expect(page.getByTestId('primary-nav').locator('a')).toHaveCount(5);

    // 2. Concise overview nodes & business connector labels switch cleanly to Technical & Hidden
    await expect(page.getByTestId('right-inspector')).toHaveCount(0);
    await expect(page.getByTestId('arch-node-app-customer-flutter')).toContainText('Customer App');
    await expect(page.getByTestId('arch-node-mod-tech-store')).toContainText('Technician Parts Store');
    await expect(page.getByTestId('arch-node-app-yantra-erp')).toContainText('Yantra ERP');
    await expect(page.getByText('Data persistence').first()).toBeVisible();

    await page.getByTestId('map-view-options-btn').click();
    await page.getByTestId('label-mode-technical').click();
    await expect(page.getByText('MySQL').first()).toBeVisible();
    await page.getByTestId('label-mode-business').click();

    // 3. Diagram orientation switching (Top -> Down and back to Left -> Right)
    const custBefore = await page.getByTestId('arch-node-app-customer-flutter').boundingBox();
    const apiBefore = await page.getByTestId('arch-node-api-core').boundingBox();
    expect(apiBefore!.x).toBeGreaterThan(custBefore!.x);

    await page.getByRole('button', { name: 'Top ↓ Down' }).click();
    await page.waitForTimeout(160);
    const custDown = await page.getByTestId('arch-node-app-customer-flutter').boundingBox();
    const apiDown = await page.getByTestId('arch-node-api-core').boundingBox();
    expect(apiDown!.y).toBeGreaterThan(custDown!.y + 80);

    await page.getByRole('button', { name: 'Left → Right' }).click();
    await page.getByTestId('map-view-options-btn').click();
    await page.waitForTimeout(320);

    // Official Yantra Care icon loaded cleanly
    const imgLoaded = await page
      .locator('header img')
      .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
    expect(imgLoaded).toBe(true);

    const initialZoom = await page.getByTestId('canvas-zoom-readout').innerText();

    // 4. Selecting node opens Inspector WITHOUT shifting zoom + Inspector resizing works
    const tSel = performance.now();
    await page.getByTestId('arch-node-app-yantra-erp').click();
    const inspector = page.getByTestId('right-inspector');
    await expect(inspector).toBeVisible();
    await expect(inspector).toContainText('Yantra ERP');
    await expect(inspector).toContainText('Technical');
    const selectMs = Math.round(performance.now() - tSel);
    expect(await page.getByTestId('canvas-zoom-readout').innerText()).toBe(initialZoom);

    const inspBoxBefore = await inspector.boundingBox();
    const resizeSep = inspector.locator('[role="separator"]');
    const sepBox = await resizeSep.boundingBox();
    await page.mouse.move(sepBox!.x + 2, sepBox!.y + sepBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(sepBox!.x - 60, sepBox!.y + sepBox!.height / 2, { steps: 6 });
    await page.mouse.up();
    const inspBoxAfter = await inspector.boundingBox();
    expect(inspBoxAfter!.width).toBeGreaterThan(inspBoxBefore!.width + 30);

    await page.keyboard.press('Escape');
    await expect(inspector).toHaveCount(0);

    // 5. Edge selection opens Edge Inspector cleanly
    await page.getByText('Data persistence').first().click();
    await expect(inspector).toBeVisible();
    await expect(inspector).toContainText('db-mysql-primary');
    await page.keyboard.press('Escape');

    // 6. Node dragging persists across selection
    const erpNode = page.getByTestId('arch-node-app-yantra-erp');
    const boxBeforeDrag = await erpNode.boundingBox();
    await page.mouse.move(boxBeforeDrag!.x + boxBeforeDrag!.width / 2, boxBeforeDrag!.y + boxBeforeDrag!.height / 2);
    await page.mouse.down();
    await page.mouse.move(
      boxBeforeDrag!.x + boxBeforeDrag!.width / 2 + 65,
      boxBeforeDrag!.y + boxBeforeDrag!.height / 2 - 35,
      { steps: 8 }
    );
    await page.mouse.up();
    const boxAfterDrag = await erpNode.boundingBox();
    expect(Math.abs(boxAfterDrag!.x - boxBeforeDrag!.x)).toBeGreaterThan(25);

    await page.getByTestId('arch-node-api-core').click();
    const boxAfterSelect = await erpNode.boundingBox();
    expect(Math.abs(boxAfterSelect!.x - boxAfterDrag!.x)).toBeLessThan(8);
    await page.keyboard.press('Escape');

    // 7. Global Search shortcut (Ctrl+K) + Map search jumps to hidden internal module, Back & Forward history
    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog', { name: 'Global Search and Command Palette' })).toBeVisible();
    await page.keyboard.press('Escape');

    const tSearch = performance.now();
    await page.getByTestId('map-search-input').fill('Tunnel');
    await expect(page.getByTestId('map-search-results')).toContainText('WebSocket TunnelBroker');
    await page.getByTestId('map-search-results').getByText('WebSocket TunnelBroker').first().click();
    await expect(page.getByTestId('arch-node-svc-tunnel-broker')).toBeVisible();
    const searchMs = Math.round(performance.now() - tSearch);

    await page.getByTestId('breadcrumb-back-btn').click();
    await expect(page.getByTestId('arch-node-api-core')).toBeVisible();
    await page.getByTestId('breadcrumb-forward-btn').click();
    await expect(page.getByTestId('arch-node-svc-tunnel-broker')).toBeVisible();
    await page.getByTestId('canvas-reset-view').click();
    await expect(page.getByTestId('subsystem-breadcrumbs')).toHaveCount(0);

    // 8. Dark Charcoal theme toggle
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

  test('verifies BPMN multi-branch Business Flows, Follow camera release, keyboard nav & 7 viewports', async ({
    page,
    browser,
  }) => {
    const consoleErrors: string[] = [];
    const pageErrors: string[] = [];
    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/Yantra-Care-Atlas/#/workflows');
    await expect(page.getByTestId('workflow-browser')).toBeVisible();
    await expect(page.getByTestId('workflow-diagram-canvas')).toBeVisible();

    // Multiple conditional branches rendered on Stage 2
    await expect(page.getByTestId('bpmn-node-exc-step-2-0')).toBeVisible();
    await expect(page.getByTestId('bpmn-node-exc-step-2-1')).toBeVisible();
    await expect(page.getByTestId('bpmn-node-alt-step-2-0')).toBeVisible();

    // Follow camera toggle activates and cleanly releases when user manually drags canvas
    const followBtn = page.getByRole('button', { name: 'Follow' });
    await followBtn.click();
    await expect(followBtn).toHaveAttribute('aria-pressed', 'true');
    await page.getByRole('button', { name: 'Next step' }).click();
    await expect(page.getByTestId('workflow-step-counter')).toHaveText('Stage 2 of 7');

    const wfCanvasBox = await page.getByTestId('workflow-diagram-canvas').boundingBox();
    await page.mouse.move(wfCanvasBox!.x + wfCanvasBox!.width / 2, wfCanvasBox!.y + wfCanvasBox!.height / 2);
    await page.mouse.down();
    await page.mouse.move(wfCanvasBox!.x + wfCanvasBox!.width / 2 + 80, wfCanvasBox!.y + wfCanvasBox!.height / 2, {
      steps: 6,
    });
    await page.mouse.up();
    await expect(followBtn).toHaveAttribute('aria-pressed', 'false');

    // Vertical & Swimlane mode switch
    await page.getByTestId('wf-mode-vertical').click();
    await expect(page.getByTestId('bpmn-node-step-1')).toBeVisible();
    await page.getByTestId('wf-mode-process').click();

    // Playback controls & progressive Inspector disclosure
    await page.getByTestId('wf-domain-technician_operations').click();
    await page.getByTestId('wf-item-wf-05-tech-assignment').click();
    await expect(page.getByTestId('bpmn-node-gw-step-1')).toContainText('Decision');
    await page.getByTestId('workflow-play-toggle').click();
    await page.getByTestId('workflow-play-toggle').click();

    await page.getByTestId('bpmn-node-step-1').click();
    await expect(page.getByTestId('workflow-step-inspector')).toContainText('Process Explanation');
    await expect(page.getByTestId('workflow-step-inspector')).not.toContainText('svc-admin-api');
    await page.getByTestId('workflow-tech-toggle').click();
    await expect(page.getByTestId('workflow-step-inspector')).toContainText('svc-admin-api');
    await page.keyboard.press('Escape');

    // Keyboard navigation across Presentation scenes (ArrowRight / ArrowLeft)
    await page.goto('/Yantra-Care-Atlas/#/presentation');
    await expect(page.getByText('Scene 1 of 12')).toBeVisible();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByText('Scene 2 of 12')).toBeVisible();
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByText('Scene 1 of 12')).toBeVisible();

    // Check Mobile System Map vertical stack + genuine mobile touch tap on a true hasTouch context
    const mobileCtx = await browser.newContext({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
    });
    const mPage = await mobileCtx.newPage();
    await mPage.goto('/Yantra-Care-Atlas/');
    await expect(mPage.getByTestId('arch-node-api-core')).toBeVisible({ timeout: 15000 });
    const mCust = await mPage.getByTestId('arch-node-app-customer-flutter').boundingBox();
    const mApi = await mPage.getByTestId('arch-node-api-core').boundingBox();
    expect(mApi!.y).toBeGreaterThan(mCust!.y + 100);
    await mPage.getByTestId('arch-node-api-core').tap();
    await expect(mPage.getByTestId('mobile-inspector')).toBeVisible();
    await mobileCtx.close();

    // Verify all 7 viewports have zero horizontal page overflow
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

  test('verifies SVG, PNG & standalone offline HTML exports and measures production asset budget', async ({
    page,
    context,
  }) => {
    const assetRequests: { url: string; bytes: number }[] = [];
    page.on('response', async (res) => {
      if (res.url().includes('/Yantra-Care-Atlas/assets/')) {
        try {
          const buf = await res.body();
          assetRequests.push({ url: res.url().split('/').pop() || '', bytes: buf.length });
        } catch {
          // ignore aborted prefetch
        }
      }
    });

    await page.goto('/Yantra-Care-Atlas/#/presentation?tab=export');
    await expect(page.getByTestId('export-svg-btn')).toBeVisible();

    // 1. Download & inspect SVG
    const [svgDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-svg-btn').click(),
    ]);
    const svgPath = await svgDownload.path();
    expect(svgPath).toBeTruthy();
    const svgContent = fs.readFileSync(svgPath!, 'utf8');
    expect(svgContent).toContain('<svg');
    expect(svgContent).toContain('Yantra Care');
    expect(svgContent).toContain('<path');
    expect(svgContent).not.toContain('C:\\Users\\');

    // 2. Download & inspect PNG header bytes
    const [pngDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-png-btn').click(),
    ]);
    const pngPath = await pngDownload.path();
    expect(pngPath).toBeTruthy();
    const pngBytes = fs.readFileSync(pngPath!);
    expect(pngBytes.length).toBeGreaterThan(5000);
    expect(pngBytes[0]).toBe(0x89);
    expect(pngBytes[1]).toBe(0x50); // 'P'
    expect(pngBytes[2]).toBe(0x4e); // 'N'
    expect(pngBytes[3]).toBe(0x47); // 'G'

    // 3. Download standalone HTML & verify it renders completely OFFLINE
    const [htmlDownload] = await Promise.all([
      page.waitForEvent('download'),
      page.getByTestId('export-html-btn').click(),
    ]);
    const htmlPath = await htmlDownload.path();
    expect(htmlPath).toBeTruthy();
    const htmlContent = fs.readFileSync(htmlPath!, 'utf8');
    expect(htmlContent).toContain('<svg');
    expect(htmlContent).toContain('Yantra Care Atlas');

    await context.setOffline(true);
    const offlinePage = await context.newPage();
    const offlineErrors: string[] = [];
    offlinePage.on('pageerror', (e) => offlineErrors.push(e.message));
    await offlinePage.setContent(htmlContent);
    await expect(offlinePage.locator('svg').first()).toBeVisible();
    await expect(offlinePage.locator('body')).toContainText('Yantra Care');
    expect(offlineErrors).toEqual([]);
    await offlinePage.close();
    await context.setOffline(false);

    // 4. Report observed runtime asset count on /presentation?tab=export load
    const totalTransferredHeaderBytes = assetRequests.reduce((s, r) => s + r.bytes, 0);
    console.log(
      `[PERF_BUNDLE] loadedChunks=${assetRequests.length} reportedContentBytes=${totalTransferredHeaderBytes}`
    );
  });
});
