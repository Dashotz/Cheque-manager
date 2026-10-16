/**
 * Calibration View Template
 * Alignment offset nudges, printer feed mode selector, and visualizer
 */

export const calibrationTemplate = `
<section class="view-panel" id="viewCalibration">
  <div class="view-header">
    <div>
      <h1 class="view-title">Printer Calibration Console</h1>
      <p class="view-desc">Tune mechanical feeder offsets (±0.1 mm) so print marks land squarely inside bank boxes.</p>
    </div>
    <div class="view-actions">
      <button id="btnResetCalibration" class="btn-tactile btn-ghost btn-sm">Reset to Default</button>
      <button id="btnPrintTestGrid" class="btn-tactile btn-outline btn-sm" title="Print alignment test sheet on Short Bond Paper">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
        <span>Print Test Sheet (Short Bond)</span>
      </button>
      <button id="btnSaveCalibration" class="btn-tactile btn-primary btn-sm">Save Calibration</button>
    </div>
  </div>

  <div class="calibration-grid">
    <div class="calib-controls-card">
      <h3 class="calib-card-title">Global Offset Alignment (mm)</h3>
      <p class="calib-hint">Use these controls if your printer roller starts printing too far left, right, high, or low.</p>

      <div class="calib-fields-grid">
        <div class="form-group">
          <label class="input-label">Horizontal Shift (X Offset)</label>
          <div class="nudge-control">
            <button type="button" class="btn-nudge" data-target="calibOffsetX" data-delta="-0.5">-0.5</button>
            <input type="number" id="calibOffsetX" class="input-field mono text-center" step="0.1" value="0.0">
            <button type="button" class="btn-nudge" data-target="calibOffsetX" data-delta="0.5">+0.5</button>
          </div>
          <span class="micro-hint">Negative = Shift Left | Positive = Shift Right</span>
        </div>

        <div class="form-group">
          <label class="input-label">Vertical Shift (Y Offset)</label>
          <div class="nudge-control">
            <button type="button" class="btn-nudge" data-target="calibOffsetY" data-delta="-0.5">-0.5</button>
            <input type="number" id="calibOffsetY" class="input-field mono text-center" step="0.1" value="0.0">
            <button type="button" class="btn-nudge" data-target="calibOffsetY" data-delta="0.5">+0.5</button>
          </div>
          <span class="micro-hint">Negative = Shift Up | Positive = Shift Down</span>
        </div>
      </div>

      <h3 class="calib-card-title mt-4">Date Field Independent Fine-Tuning (mm)</h3>
      <p class="calib-hint">Fine-tune only the Date numbers (±0.1 mm) so they sit squarely inside the BDO date boxes without affecting Payee or Amount.</p>

      <div class="calib-fields-grid">
        <div class="form-group">
          <label class="input-label">Date Horizontal (X Coordinate)</label>
          <div class="nudge-control">
            <button type="button" class="btn-nudge" data-target="calibDateX" data-delta="-0.2">-0.2</button>
            <input type="number" id="calibDateX" class="input-field mono text-center" step="0.1" value="155.2">
            <button type="button" class="btn-nudge" data-target="calibDateX" data-delta="0.2">+0.2</button>
          </div>
          <span class="micro-hint">Default: 155.2 mm (Lower = Left, Higher = Right)</span>
        </div>

        <div class="form-group">
          <label class="input-label">Date Vertical (Y Coordinate)</label>
          <div class="nudge-control">
            <button type="button" class="btn-nudge" data-target="calibDateY" data-delta="-0.2">-0.2 (Up)</button>
            <input type="number" id="calibDateY" class="input-field mono text-center" step="0.1" value="0.1">
            <button type="button" class="btn-nudge" data-target="calibDateY" data-delta="0.2">+0.2 (Down)</button>
          </div>
          <span class="micro-hint">Default: 0.1 mm (Lower = Up, Higher = Down)</span>
        </div>
      </div>

      <h3 class="calib-card-title mt-4">Printer Paper Feed & Carrier Mode</h3>
      <div class="feed-tray-selector">
        <label class="tray-option">
          <input type="radio" name="feedOrientation" value="carrier-short-bond" id="feedCarrierShortBond" checked>
          <span class="tray-card">
            <span class="tray-badge-pill">Recommended</span>
            <span class="tray-title">Short Bond Paper Carrier (8.5" × 11" Portrait)</span>
            <span class="tray-desc">For Canon, Epson & desktop printers that cannot feed 3-inch cheques directly. Cheque leaf is placed/taped flush to the Top-Left corner.</span>
          </span>
        </label>
        <label class="tray-option">
          <input type="radio" name="feedOrientation" value="direct-cheque" id="feedDirectCheque">
          <span class="tray-card">
            <span class="tray-title">Direct Cheque Feed (8.0" × 3.0" Landscape)</span>
            <span class="tray-desc">Cheque leaf fed directly into specialized printer feed tray accepting small 3-inch leaves.</span>
          </span>
        </label>
      </div>
    </div>

    <!-- Calibration Interactive Visualizer -->
    <div class="calib-visual-card">
      <h3 class="calib-card-title">Alignment Visualizer</h3>
      <div class="visualizer-wrapper">
        <div class="calib-test-stage" id="calibTestStage">
          <div class="grid-overlay"></div>
          <div class="calib-mock-leaf">
            <div class="calib-crosshair" id="calibCrosshair"></div>
            <div class="calib-marker marker-date" id="calibMarkerDate">DATE [MM-DD-YYYY]</div>
            <div class="calib-marker marker-payee" id="calibMarkerPayee">PAY TO THE ORDER OF</div>
            <div class="calib-marker marker-words" id="calibMarkerWords">PESOS (WORDS)</div>
            <div class="calib-marker marker-amount" id="calibMarkerAmount">₱ AMOUNT</div>
          </div>
        </div>
      </div>
      <div class="calib-tip-box">
        <strong>How to align with Epson (L121, L3210) & Desktop Printers (Short Bond Paper):</strong>
        <ol>
          <li>Click <em>Print Test Sheet</em> to print the alignment template onto blank Short Bond Paper (8.5" × 11").</li>
          <li>Hold your physical blank BDO cheque over the printed top-left box against a bright window or light to verify alignment.</li>
          <li>Attach your cheque flush to the top-left corner of a fresh Short Bond Paper using light removable tape and feed portrait into the rear paper tray (top edge first, snugly against the edge guide).</li>
          <li>In Chrome/Edge print window, set Paper: <strong>Letter</strong>, Margins: <strong>None</strong>, Scale: <strong>100% (Actual Size)</strong>.</li>
          <li>If print marks need fine-tuning, adjust the X / Y offset numbers above and click <em>Save Calibration</em>.</li>
        </ol>
      </div>
    </div>
  </div>
</section>
`;
