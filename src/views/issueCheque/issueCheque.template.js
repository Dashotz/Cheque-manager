/**
 * Issue Cheque View Template
 * Photorealistic BDO cheque leaf live preview + rapid entry form
 */

export const issueChequeTemplate = `
<section class="view-panel active" id="viewNewCheque">
  <div class="view-header">
    <div>
      <h1 class="view-title">Issue Digital Cheque</h1>
      <p class="view-desc">Pick the Date, type the Payee and Amount. Words are converted automatically.</p>
    </div>
    <div class="view-actions">
      <button id="btnQuickClear" class="btn-tactile btn-ghost btn-sm">Clear Form</button>
      <button id="btnTestPrintAlign" class="btn-tactile btn-outline btn-sm" title="Print alignment test sheet on Short Bond Paper">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
        <span>Test Sheet</span>
      </button>
    </div>
  </div>

  <!-- SPLIT LAYOUT: LIVE PREVIEW + RAPID FORM -->
  <div class="issuing-grid">
    
    <!-- LEFT / TOP: LIVE CHEQUE PREVIEW CANVAS -->
    <div class="cheque-preview-card">
      <div class="card-header-bar">
        <div class="card-tag">
          <span class="tag-dot"></span>
          <span>Cheque Leaf (8" × 3")</span>
        </div>
        <div class="card-controls">
          <label class="toggle-control" title="Show or hide printed background guides">
            <input type="checkbox" id="toggleShowBgGuide" checked>
            <span class="toggle-slider"></span>
            <span class="toggle-label">Guide</span>
          </label>
        </div>
      </div>

      <!-- PHYSICAL CHEQUE CANVAS CONTAINER (Aspect Ratio 203.2mm x 76.2mm = ~2.667) -->
      <div class="cheque-stage-wrapper">
        <div class="cheque-canvas" id="chequeCanvas" data-show-bg="true">
          
          <!-- 1. TOP WHITE HEADER BAND (Placeholders for pre-printed bank info) -->
          <div class="cheque-top-white-band">
            <div class="top-acc-no">
              <div class="top-micro-label">ACCOUNT No.</div>
              <div class="top-bold-val mono">[ 000000000000 ]</div>
            </div>
            <div class="top-acc-name">
              <div class="top-micro-label">ACCOUNT NAME</div>
              <div class="top-bold-val">[ ACCOUNT HOLDER NAME ]</div>
            </div>
            <div class="top-check-brstn">
              <div class="top-check-col">
                <div class="top-micro-label">CHECK No.</div>
                <div class="top-bold-val mono" id="previewCheckNo">[ ---------- ]</div>
              </div>
              <div class="top-brstn-col">
                <div class="top-micro-label">BRSTN</div>
                <div class="top-bold-val mono">[ ---------- ]</div>
              </div>
            </div>
          </div>

          <!-- 2. SECURITY PATTERN MAIN CHEQUE BODY -->
          <div class="cheque-body-pattern">
            
            <!-- Left vertical documentary stamp -->
            <div class="doc-stamp-vert">DOCUMENTARY STAMP PAID</div>

            <!-- DATE SECTION (Top Right: boxes with M M D D Y Y Y Y underneath) -->
            <div class="bdo-date-container">
              <span class="date-label-side">DATE</span>
              <div class="date-boxes-wrap">
                <div class="date-boxes-row">
                  <div class="d-box" id="dBox0"></div>
                  <div class="d-box" id="dBox1"></div>
                  <span class="d-hyphen">-</span>
                  <div class="d-box" id="dBox2"></div>
                  <div class="d-box" id="dBox3"></div>
                  <span class="d-hyphen">-</span>
                  <div class="d-box" id="dBox4"></div>
                  <div class="d-box" id="dBox5"></div>
                  <div class="d-box" id="dBox6"></div>
                  <div class="d-box" id="dBox7"></div>
                </div>
                <div class="date-sub-letters">
                  <span class="sub-m">M</span><span class="sub-m">M</span>
                  <span class="sub-space"></span>
                  <span class="sub-d">D</span><span class="sub-d">D</span>
                  <span class="sub-space"></span>
                  <span class="sub-y">Y</span><span class="sub-y">Y</span><span class="sub-y">Y</span><span class="sub-y">Y</span>
                </div>
              </div>
            </div>

            <!-- PAYEE ROW + AMOUNT IN FIGURES WHITE BOX -->
            <div class="bdo-payee-amount-row">
              <div class="bdo-payee-block">
                <div class="payee-label-two-lines">
                  <span>PAY TO THE</span>
                  <span>ORDER OF</span>
                </div>
                <div class="payee-line-wrapper">
                  <div class="dynamic-payee-text" id="previewPayeeText">PAYEE NAME HERE</div>
                  <div class="payee-solid-underline"></div>
                </div>
              </div>

              <div class="bdo-amount-box-block">
                <span class="p-symbol-bold">P</span>
                <div class="amount-figures-white-box">
                  <span class="dynamic-amount-number mono" id="previewAmountFigures">0.00</span>
                </div>
              </div>
            </div>

            <!-- PESOS WORDS ROW -->
            <div class="bdo-words-row">
              <span class="pesos-label-bold">PESOS</span>
              <div class="words-line-wrapper">
                <div class="dynamic-words-text" id="previewWordsText">AMOUNT IN WORDS HERE</div>
                <div class="words-solid-underline"></div>
                <div class="bdo-disclaimer-text">
                  [ ELECTRONIC CLEARING STATEMENT / WAIVER ]
                </div>
              </div>
            </div>

            <!-- BOTTOM FOOTER ROW: PLACEHOLDERS FOR BANK LOGO, ADDRESS & SIGNATURE -->
            <div class="bdo-footer-bottom-row">
              <div class="bdo-branch-info-wrap">
                <div class="placeholder-bank-mark">[ BANK LOGO ]</div>
                <div class="placeholder-branch-text">[ BRANCH / ADDRESS ]</div>
              </div>

              <!-- Clean white rectangular signature box -->
              <div class="bdo-signature-box-wrap">
                <div class="signature-embossed-white-box">
                  <span class="placeholder-sig-text">[ SIGNATURE ]</span>
                </div>
              </div>
            </div>

            <!-- BOTTOM MICR ENCODING LINE PLACEHOLDER -->
            <div class="bdo-micr-line mono" id="previewMicrLine">
              [ MICR ENCODING LINE ]
            </div>

          </div>

          <!-- 3. OPTIONAL CROSS CHEQUE STAMP (Symmetrical parallel crossing, clear of payee name & margins) -->
          <div class="cheque-cross-stamp" id="printCrossStamp" style="display: none;">
            <svg viewBox="0 0 100 100" class="cross-svg-canvas">
              <g transform="translate(50, 47) rotate(-45)">
                <line x1="-40" y1="-6.5" x2="40" y2="-6.5" stroke="#0F172A" stroke-width="2.2" />
                <line x1="-40" y1="6.5" x2="40" y2="6.5" stroke="#0F172A" stroke-width="2.2" />
                <text id="previewCrossText" x="0" y="0" text-anchor="middle" dominant-baseline="central" fill="#0F172A" font-family="'Outfit', 'Plus Jakarta Sans', Arial, sans-serif" font-weight="800" font-size="4.8" letter-spacing="0.25">// ACCOUNT PAYEE ONLY //</text>
              </g>
            </svg>
          </div>

        </div>
      </div>

      <!-- Quick Helper Bar Below Preview -->
      <div class="preview-helper-bar">
        <span class="helper-info">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>
          Physical print output stamps <strong>only Date, Payee, and Amount</strong> onto your cheque leaf.
        </span>
        <span class="calibration-preview-tag" id="previewCalibrationOffsetTag">Offset: X 0.0mm / Y 0.0mm</span>
        <span class="mobile-swipe-hint mobile-only">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="15 18 9 12 15 6"/></svg>
          <span>Scroll to inspect cheque</span>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="9 18 15 12 9 6"/></svg>
        </span>
      </div>
    </div>

    <!-- RIGHT / BOTTOM: CHEQUE DETAILS ENTRY FORM -->
    <div class="cheque-form-card">
      <div class="card-header-bar">
        <div class="card-tag">
          <span class="tag-num" id="formCardTagNum">1</span>
          <span id="formCardTitle">Cheque Details Entry</span>
        </div>
        <span class="text-muted" id="formCardSubtitle" style="font-size: 11.5px;">Flexible Print Toggles</span>
      </div>

      <!-- EDIT MODE BANNER (shown only when editing a record from Register) -->
      <div class="edit-mode-banner" id="editModeBanner" style="display: none;">
        <div class="edit-banner-left">
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>
          <span id="editModeBannerText">Editing existing cheque record</span>
        </div>
        <button type="button" class="btn-micro" id="btnCancelEditMode">Cancel Edit</button>
      </div>

      <form id="chequeForm" class="cheque-entry-form" autocomplete="off">

        <!-- PRINT FIELD TOGGLES BAR (Name Only / Date & Amount / All Fields) -->
        <div class="print-toggles-bar">
          <div class="print-toggles-header">
            <span class="print-toggles-title">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
              Fields to Print
            </span>
            <div class="print-preset-btns">
              <button type="button" class="btn-micro print-preset-btn active" id="btnPresetAll" data-preset="all">All</button>
              <button type="button" class="btn-micro print-preset-btn" id="btnPresetNameOnly" data-preset="name-only">Name Only</button>
              <button type="button" class="btn-micro print-preset-btn" id="btnPresetDateAmount" data-preset="date-amount">Date &amp; Amount</button>
            </div>
          </div>
          <div class="print-toggles-row">
            <label class="toggle-control print-field-toggle" title="Include Check Number">
              <input type="checkbox" id="togglePrintCheckNo" checked>
              <span class="toggle-slider"></span>
              <span class="toggle-label">Check No.</span>
            </label>
            <label class="toggle-control print-field-toggle" title="Include Cheque Date when printing">
              <input type="checkbox" id="togglePrintDate" checked>
              <span class="toggle-slider"></span>
              <span class="toggle-label">Date</span>
            </label>
            <label class="toggle-control print-field-toggle" title="Include Amount in Figures & Words when printing">
              <input type="checkbox" id="togglePrintAmount" checked>
              <span class="toggle-slider"></span>
              <span class="toggle-label">Amount</span>
            </label>
            <label class="toggle-control print-field-toggle" title="Include Payee Name when printing">
              <input type="checkbox" id="togglePrintPayee" checked>
              <span class="toggle-slider"></span>
              <span class="toggle-label">Name (Payee)</span>
            </label>
          </div>
        </div>

        <!-- ROW 0: CHECK NUMBER + ISSUED BY -->
        <div class="form-row-dual">
          <div class="form-group" id="groupInputCheckNo">
            <div class="label-row">
              <label for="inputCheckNo" class="input-label">
                <span>Check Number</span>
                <span class="print-off-pill" id="badgeCheckNoOff" style="display: none;">OFF</span>
              </label>
              <span class="input-hint">Numbers Only</span>
            </div>
            <div class="input-wrapper">
              <input type="text" id="inputCheckNo" class="input-field mono" placeholder="e.g. 0001234567" inputmode="numeric" autocomplete="off">
            </div>
          </div>

          <div class="form-group">
            <div class="label-row">
              <label for="inputIssuedBy" class="input-label">
                <span>Issued By</span>
              </label>
              <span class="input-hint">Letters Only</span>
            </div>
            <div class="input-wrapper">
              <input type="text" id="inputIssuedBy" class="input-field" placeholder="e.g. Maria Santos" list="issuerList" autocomplete="off">
              <datalist id="issuerList"></datalist>
            </div>
          </div>
        </div>
        
        <!-- ROW 1: DUAL FAST ENTRY (DATE + AMOUNT FIGURES) -->
        <div class="form-row-dual">
          <!-- 1. DATE INPUT -->
          <div class="form-group" id="groupInputDate">
            <div class="label-row">
              <label for="inputDate" class="input-label">
                <span class="label-badge">1</span>
                <span>Cheque Date</span>
                <span class="print-off-pill" id="badgeDatePrintOff" style="display: none;">Print OFF</span>
              </label>
              <div class="quick-date-buttons">
                <button type="button" class="btn-micro" id="btnDateToday">Today</button>
                <button type="button" class="btn-micro" id="btnDatePlus30">+30d</button>
                <button type="button" class="btn-micro" id="btnDatePlus60">+60d</button>
              </div>
            </div>
            <div class="input-wrapper">
              <input type="date" id="inputDate" class="input-field mono">
            </div>
          </div>

          <!-- 2. AMOUNT INPUT -->
          <div class="form-group" id="groupInputAmount">
            <div class="label-row">
              <label for="inputAmount" class="input-label">
                <span class="label-badge">2</span>
                <span>Amount (PHP)</span>
                <span class="print-off-pill" id="badgeAmountPrintOff" style="display: none;">Print OFF</span>
              </label>
              <span class="input-hint">Numeric</span>
            </div>
            <div class="input-wrapper input-with-prefix">
              <span class="currency-prefix">₱</span>
              <input type="text" id="inputAmount" class="input-field input-amount mono" placeholder="0.00" inputmode="decimal">
            </div>
          </div>
        </div>

        <!-- 3. PAYEE INPUT WITH AUTOCOMPLETE -->
        <div class="form-group" id="groupInputPayee">
          <div class="label-row">
            <label for="inputPayee" class="input-label">
              <span class="label-badge">3</span>
              <span>Pay to the Order of (Payee)</span>
              <span class="print-off-pill" id="badgePayeePrintOff" style="display: none;">Print OFF</span>
            </label>
            <span class="input-hint">Clean format without ***</span>
          </div>
          <div class="input-wrapper">
            <input type="text" id="inputPayee" class="input-field input-uppercase" placeholder="Type payee name (e.g. FRANCIS CRUZ)" list="payeeList" autofocus autocomplete="off">
            <datalist id="payeeList">
              <!-- Populated dynamically from payee history -->
            </datalist>
          </div>
          <!-- Dynamic Payee History Container -->
          <div class="payee-history-section" id="payeeHistorySection">
            <div class="payee-history-header" id="payeeHistoryHeader" style="display: none;">
              <span class="history-label-title">
                <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align: -1px; margin-right: 4px;">
                  <circle cx="12" cy="12" r="10"/>
                  <polyline points="12 6 12 12 14 14"/>
                </svg>
                Previous Payees (<span id="payeeHistoryCount">0</span>):
              </span>
              <span class="history-label-hint">Click to autofill</span>
            </div>
            <div class="quick-payee-chips" id="quickPayeeChips">
              <!-- Populated dynamically from actual history -->
            </div>
            <div class="payee-history-empty" id="payeeHistoryEmpty">
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="vertical-align: -1px; margin-right: 4px; opacity: 0.7;">
                <circle cx="12" cy="12" r="10"/>
                <line x1="12" y1="16" x2="12" y2="12"/>
                <line x1="12" y1="8" x2="12.01" y2="8"/>
              </svg>
              <span>No previous payees yet. As you enter payees (e.g. FRANCIS CRUZ), they will appear here as suggestions.</span>
            </div>
          </div>
        </div>

        <!-- 4. AMOUNT IN WORDS (AUTO-CALCULATED, EDITABLE) -->
        <div class="form-group" id="groupInputWords">
          <div class="label-row">
            <label for="inputAmountWords" class="input-label">
              <span>Amount in Words (Pesos)</span>
            </label>
            <button type="button" class="btn-micro" id="btnRegenerateWords" title="Recalculate from numeric amount">
              <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="23 4 23 10 17 10"/><path d="M20.49 15a9 9 0 1 1-2.12-9.36L23 10"/></svg>
              Recalculate
            </button>
          </div>
          <div class="input-wrapper">
            <textarea id="inputAmountWords" class="input-textarea input-uppercase" rows="2" placeholder="AMOUNT IN WORDS WILL APPEAR AUTOMATICALLY"></textarea>
          </div>
        </div>

        <!-- 5. CROSS CHEQUE (ACCOUNT PAYEE ONLY) FORM OPTION -->
        <div class="form-group cross-toggle-group">
          <div class="cross-cheque-card" id="formCrossChequeBox">
            <div class="cross-card-main">
              <div class="cross-badge-pill">
                <span class="cross-badge-symbol">//</span>
              </div>
              <div class="cross-card-details">
                <div class="cross-card-heading">
                  <span class="cross-card-label">Cross Cheque</span>
                  <span class="badge-status status-draft cross-status-chip" id="formCrossStatusBadge">Standard (Uncrossed)</span>
                </div>
                <p class="cross-card-description">
                  Restricts negotiation to bank deposit only (cannot be encashed over the counter).
                </p>
                <div class="cross-style-selector" id="crossStyleSelector" style="display: none;">
                  <button type="button" class="cross-style-pill active" id="btnCrossStyleAccountPayee" data-style="account-payee">
                    <span>// ACCOUNT PAYEE ONLY //</span>
                  </button>
                  <button type="button" class="cross-style-pill" id="btnCrossStyleLinesOnly" data-style="lines-only">
                    <span>// Two Parallel Lines Only</span>
                  </button>
                </div>
              </div>
            </div>
            <div class="cross-card-switch">
              <label class="toggle-control toggle-large" title="Toggle Cross Cheque">
                <input type="checkbox" id="formToggleCrossCheque">
                <span class="toggle-slider"></span>
              </label>
            </div>
          </div>
        </div>

        <!-- OPTIONAL REMARKS -->
        <div class="form-group form-group-compact">
          <label for="inputRemarks" class="input-label">Internal Remarks / Reference (Optional)</label>
          <input type="text" id="inputRemarks" class="input-field input-sm" placeholder="e.g. Invoice #2026-884, Rent for March">
        </div>

        <!-- SUBMIT ACTIONS -->
        <div class="form-actions-bar">
          <button type="button" id="btnSaveDraft" class="btn-tactile btn-outline">
            <span id="btnSaveDraftLabel">Save as Draft</span>
          </button>
          <button type="button" id="btnPrintCheque" class="btn-tactile btn-primary btn-cta">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><polyline points="6 9 6 2 18 2 18 9"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>
            <span id="btnPrintChequeLabel">Authorize &amp; Print Cheque</span>
          </button>
        </div>

      </form>
    </div>

  </div>
</section>
`;
