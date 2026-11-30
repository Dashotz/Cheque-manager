/**
 * Cheque Printing Engine
 * Handles physical leaf printing and alignment test sheets.
 * Supports Short Bond Paper Carrier Sheet (8.5" x 11" Portrait) for Canon/desktop printers,
 * as well as Direct Feed (8.0" x 3.0" Landscape) for specialized cheque slots.
 */

import { getCalibration } from '../services/storage.js';
import { showToast } from '../components/toast/toast.js';

export function applyPrintPageStyle(paperMode) {
  let el = document.getElementById('dynamicPrintPageStyle');
  if (!el) {
    el = document.createElement('style');
    el.id = 'dynamicPrintPageStyle';
    document.head.appendChild(el);
  }
  if (paperMode === 'direct-cheque') {
    el.textContent = `
      @page {
        size: 8in 3in landscape;
        margin: 0mm !important;
      }
      @page :left { margin: 0mm !important; }
      @page :right { margin: 0mm !important; }
      @page :first { margin: 0mm !important; }
      @media print {
        html, body { width: 8in !important; height: 3in !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; }
        #printContainer, .print-container-layer { width: 8in !important; height: 3in !important; overflow: visible !important; }
        .physical-print-leaf { width: 8in !important; height: 3in !important; top: 0 !important; left: 0 !important; overflow: visible !important; }
      }
    `;
  } else {
    // Short Bond Paper Carrier Sheet (8.5" x 11" Portrait) - Cheque flush Top-Left
    el.textContent = `
      @page {
        size: letter portrait;
        margin: 0mm !important;
      }
      @page :left { margin: 0mm !important; }
      @page :right { margin: 0mm !important; }
      @page :first { margin: 0mm !important; }
      @media print {
        html, body { width: 8.5in !important; height: 11in !important; margin: 0 !important; padding: 0 !important; overflow: visible !important; }
        #printContainer, .print-container-layer { width: 8.5in !important; height: 11in !important; overflow: visible !important; }
        .physical-print-leaf { width: 8.0in !important; height: 3.0in !important; top: 0 !important; left: 0 !important; overflow: visible !important; }
      }
    `;
  }
}

export function executePhysicalChequePrint(cheque) {
  const calib = getCalibration();
  applyPrintPageStyle(calib.paperMode || 'carrier-short-bond');

  const printContainer = document.getElementById('printContainer');
  if (!printContainer) return;
  printContainer.innerHTML = '';

  const leaf = document.createElement('div');
  leaf.className = 'physical-print-leaf';

  // Apply calibration global offsets
  const offX = Number(calib.offsetXmm) || 0;
  const offY = Number(calib.offsetYmm) || 0;
  const fields = calib.fields;

  // Respect per-field print toggles (defaults to all true for legacy records)
  const pf = cheque.printFields || { date: true, payee: true, amount: true };
  const shouldPrintDate = pf.date !== false && Boolean(cheque.date);
  const shouldPrintPayee = pf.payee !== false && Boolean(cheque.payee);
  const shouldPrintAmount = pf.amount !== false && Number(cheque.amount) > 0;

  // 1. Date Field (Top Right: Centered in boxes, Y lifted 0.9mm UP, YYYY horizontal fixed)
  if (shouldPrintDate) {
    const [y, m, d] = (cheque.date || '').split('-');
    const dateEl = document.createElement('div');
    dateEl.className = 'phys-field phys-date-container';
    const datePosX = (fields.date?.xMm ?? 155.2) + offX;
    const datePosY = (fields.date?.yMm ?? 0.1) + offY;
    dateEl.style.left = `${datePosX}mm`;
    dateEl.style.top = `${datePosY}mm`;
    dateEl.style.fontSize = `${fields.date?.fontSizePt || 9.5}pt`;
    dateEl.innerHTML = `
      <span class="phys-digit">${(m && m[0]) || ''}</span>
      <span class="phys-digit">${(m && m[1]) || ''}</span>
      <span class="phys-date-gap"></span>
      <span class="phys-digit">${(d && d[0]) || ''}</span>
      <span class="phys-digit">${(d && d[1]) || ''}</span>
      <span class="phys-date-gap phys-date-gap-year"></span>
      <span class="phys-digit">${(y && y[0]) || ''}</span>
      <span class="phys-digit">${(y && y[1]) || ''}</span>
      <span class="phys-digit">${(y && y[2]) || ''}</span>
      <span class="phys-digit">${(y && y[3]) || ''}</span>
    `;
    leaf.appendChild(dateEl);
  }

  // 2. Payee Field (Line 2 Left: sits right above pre-printed line, clear of ORDER OF)
  if (shouldPrintPayee) {
    const payeeEl = document.createElement('div');
    payeeEl.className = 'phys-field phys-payee';
    payeeEl.style.left = `${(fields.payee?.xMm ?? 34.0) + offX}mm`;
    payeeEl.style.top = `${(fields.payee?.yMm ?? 7.8) + offY}mm`;
    payeeEl.style.fontSize = `${fields.payee?.fontSizePt || 13.0}pt`;
    payeeEl.style.fontWeight = '600';
    payeeEl.textContent = cheque.payee;
    leaf.appendChild(payeeEl);
  }

  // 3. Amount in Words & 4. Amount in Figures
  if (shouldPrintAmount) {
    const wordsEl = document.createElement('div');
    wordsEl.className = 'phys-field phys-words';
    wordsEl.style.left = `${(fields.amountWords?.xMm ?? 28.0) + offX}mm`;
    wordsEl.style.top = `${(fields.amountWords?.yMm ?? 15.0) + offY}mm`;
    wordsEl.style.whiteSpace = 'nowrap';
    wordsEl.style.wordBreak = 'keep-all';
    wordsEl.style.overflow = 'visible';
    wordsEl.style.maxWidth = '175mm';
    wordsEl.style.display = 'inline-block';
    const rawWords = (cheque.amountInWords || '').replace(/-/g, ' ');
    const wLen = rawWords.length;
    if (wLen > 90) {
      wordsEl.style.fontSize = '8.2pt';
      wordsEl.style.letterSpacing = '-0.2px';
    } else if (wLen > 75) {
      wordsEl.style.fontSize = '8.8pt';
      wordsEl.style.letterSpacing = '-0.1px';
    } else if (wLen > 60) {
      wordsEl.style.fontSize = '9.4pt';
    } else {
      wordsEl.style.fontSize = `${fields.amountWords?.fontSizePt || 9.8}pt`;
    }
    wordsEl.textContent = rawWords;
    leaf.appendChild(wordsEl);

    const figEl = document.createElement('div');
    figEl.className = 'phys-field phys-figures';
    figEl.style.left = `${(fields.amountFigures?.xMm ?? 153.5) + offX}mm`;
    figEl.style.top = `${(fields.amountFigures?.yMm ?? 6.5) + offY}mm`;
    figEl.style.fontSize = `${fields.amountFigures?.fontSizePt || 13.5}pt`;
    figEl.textContent = Number(cheque.amount).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
    leaf.appendChild(figEl);
  }

  // 5. Optional Cross Cheque Stamp (Slashes across ACCOUNT No., clear of payee name & pesos)
  if (cheque.isCrossed) {
    const crossEl = document.createElement('div');
    crossEl.className = 'phys-field phys-cross-container';
    crossEl.style.left = `${(fields.crossCheque?.xMm ?? 6.0) + offX}mm`;
    crossEl.style.top = `${(fields.crossCheque?.yMm ?? -12.0) + offY}mm`;
    const crossStyle = cheque.crossStyle || (document.getElementById('btnCrossStyleLinesOnly')?.classList.contains('active') ? 'lines-only' : 'account-payee');
    const isLinesOnly = crossStyle === 'lines-only';
    crossEl.innerHTML = `
      <svg width="35mm" height="35mm" viewBox="0 0 100 100" style="overflow: visible; display: block;">
        <g transform="translate(50, 47) rotate(-45)">
          <line x1="-40" y1="-6.5" x2="40" y2="-6.5" stroke="#000" stroke-width="2.6" />
          <line x1="-40" y1="6.5" x2="40" y2="6.5" stroke="#000" stroke-width="2.6" />
          ${!isLinesOnly ? `
            <text x="0" y="0" text-anchor="middle" dominant-baseline="central" fill="#000" font-family="Arial, sans-serif" font-weight="bold" font-size="4.8" letter-spacing="0.25">// ACCOUNT PAYEE ONLY //</text>
          ` : ''}
        </g>
      </svg>
    `;
    leaf.appendChild(crossEl);
  }

  printContainer.appendChild(leaf);

  const origTitle = document.title;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    printContainer.innerHTML = '';
    document.title = origTitle;
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup, { once: true });

  // Temporarily clear page title so browser header prints blank
  document.title = '';

  // Trigger system print dialog
  setTimeout(() => {
    window.print();
  }, 100);
}

// Test alignment print sheet on Short Bond Paper (8.5" x 11" Portrait)
export function executeTestSheetPrint() {
  applyPrintPageStyle('carrier-short-bond');

  const printContainer = document.getElementById('printContainer');
  if (!printContainer) return;
  printContainer.innerHTML = '';

  const calib = getCalibration();
  const offX = Number(calib.offsetXmm) || 0;
  const offY = Number(calib.offsetYmm) || 0;
  const fields = calib.fields;

  const testSheet = document.createElement('div');
  testSheet.className = 'test-sheet-container';
  testSheet.style.position = 'relative';
  testSheet.style.width = '8.5in';
  testSheet.style.height = '11in';
  testSheet.style.background = '#ffffff';
  testSheet.style.boxSizing = 'border-box';
  testSheet.style.fontFamily = 'Arial, sans-serif';
  testSheet.style.color = '#000000';

  testSheet.innerHTML = `
    <!-- ================= 8.0" x 3.0" BDO CHEQUE BOUNDARY (TOP-LEFT FLUSH) ================= -->
    <div style="position: absolute; top: 0; left: 0; width: 203.2mm; height: 76.2mm; border: 2px dashed #000; box-sizing: border-box;">
      
      <!-- Top edge alignment label & ruler -->
      <div style="position: absolute; top: 1mm; left: 2mm; font-size: 7pt; font-weight: bold; background: #000; color: #fff; padding: 1px 4px; border-radius: 2px;">
        ┌── BDO CHEQUE ALIGNMENT BOUNDARY • 8.0" × 3.0" (203.2mm × 76.2mm) • FLUSH TOP-LEFT CORNER ──┐
      </div>

      <!-- Corner Marks -->
      <div style="position: absolute; top: 0; right: 0; font-size: 10pt; font-weight: bold; line-height: 1;">┐</div>
      <div style="position: absolute; bottom: 0; left: 0; font-size: 10pt; font-weight: bold; line-height: 1;">└</div>
      <div style="position: absolute; bottom: 0; right: 0; font-size: 10pt; font-weight: bold; line-height: 1;">┘</div>

      <!-- Top edge millimeter ruler ticks (every 20mm) -->
      <div style="position: absolute; top: 4mm; left: 20mm; font-size: 6pt; color: #555;">| 20mm</div>
      <div style="position: absolute; top: 4mm; left: 40mm; font-size: 6pt; color: #555;">| 40mm</div>
      <div style="position: absolute; top: 4mm; left: 60mm; font-size: 6pt; color: #555;">| 60mm</div>
      <div style="position: absolute; top: 4mm; left: 80mm; font-size: 6pt; color: #555;">| 80mm</div>
      <div style="position: absolute; top: 4mm; left: 100mm; font-size: 6pt; color: #555;">| 100mm</div>
      <div style="position: absolute; top: 4mm; left: 120mm; font-size: 6pt; color: #555;">| 120mm</div>
      <div style="position: absolute; top: 4mm; left: 140mm; font-size: 6pt; color: #555;">| 140mm</div>
      <div style="position: absolute; top: 4mm; left: 160mm; font-size: 6pt; color: #555;">| 160mm</div>
      <div style="position: absolute; top: 4mm; left: 180mm; font-size: 6pt; color: #555;">| 180mm</div>
      <div style="position: absolute; top: 200mm; left: 200mm; font-size: 6pt; color: #555;">| 200mm</div>

      <!-- Left edge millimeter ruler ticks -->
      <div style="position: absolute; top: 15mm; left: 1mm; font-size: 6pt; color: #555;">— 15mm</div>
      <div style="position: absolute; top: 30mm; left: 1mm; font-size: 6pt; color: #555;">— 30mm</div>
      <div style="position: absolute; top: 45mm; left: 1mm; font-size: 6pt; color: #555;">— 45mm</div>
      <div style="position: absolute; top: 60mm; left: 1mm; font-size: 6pt; color: #555;">— 60mm</div>
      <div style="position: absolute; top: 74mm; left: 1mm; font-size: 6pt; color: #555;">— 76.2mm</div>

      <!-- 1. DATE BOX OUTLINE & TEST DIGITS -->
      <div style="position: absolute; top: 7.1mm; left: 145.0mm; font-size: 6.5pt; color: #666; font-weight: bold;">
        DATE
      </div>
      <div style="position: absolute; top: 7.1mm; left: 154.5mm; width: 44.5mm; height: 7.5mm; border: 1px dotted #888; box-sizing: border-box; display: flex; align-items: center; justify-content: center;">
        <span style="font-size: 5.5pt; color: #888;">[MM - DD - YYYY]</span>
      </div>
      <!-- Test Date text at exact calibrated position -->
      <div class="phys-field phys-date-container" style="left: ${(fields.date?.xMm ?? 155.2) + offX}mm; top: ${(fields.date?.yMm ?? 0.1) + offY}mm;">
        <span class="phys-digit">1</span>
        <span class="phys-digit">0</span>
        <span class="phys-date-gap"></span>
        <span class="phys-digit">0</span>
        <span class="phys-digit">8</span>
        <span class="phys-date-gap phys-date-gap-year"></span>
        <span class="phys-digit">2</span>
        <span class="phys-digit">0</span>
        <span class="phys-digit">2</span>
        <span class="phys-digit">6</span>
      </div>

      <!-- 2. PAY TO THE ORDER OF OUTLINE & TEST PAYEE -->
      <div style="position: absolute; top: 19.0mm; left: 10mm; font-size: 6.5pt; color: #888; font-weight: bold;">
        PAY TO THE ORDER OF
      </div>
      <div style="position: absolute; top: 24.2mm; left: 22mm; width: 129mm; border-bottom: 1px dotted #888;"></div>
      <div class="phys-field phys-payee" style="left: ${(fields.payee?.xMm ?? 34.0) + offX}mm; top: ${(fields.payee?.yMm ?? 7.8) + offY}mm;">
        JUAN DELA CRUZ
      </div>

      <!-- 3. AMOUNT IN FIGURES (PESO BOX) -->
      <div style="position: absolute; top: 22.0mm; left: 140mm; font-size: 9pt; font-weight: bold; color: #888;">₱</div>
      <div style="position: absolute; top: 19.6mm; left: 144.5mm; width: 51.2mm; height: 10.1mm; border: 1px dotted #888; box-sizing: border-box;">
        <span style="position: absolute; top: 0.5mm; right: 1mm; font-size: 5.5pt; color: #aaa;">[AMOUNT BOX]</span>
      </div>
      <div class="phys-field phys-figures" style="left: ${(fields.amountFigures?.xMm ?? 153.5) + offX}mm; top: ${(fields.amountFigures?.yMm ?? 6.5) + offY}mm;">
        150,000.00
      </div>

      <!-- 4. PESOS LINE OUTLINE & TEST WORDS -->
      <div style="position: absolute; top: 27.5mm; left: 10mm; font-size: 6.5pt; color: #888; font-weight: bold;">
        PESOS
      </div>
      <div style="position: absolute; top: 32.0mm; left: 22mm; width: 129mm; border-bottom: 1px dotted #888;"></div>
      <div class="phys-field phys-words" style="left: ${(fields.amountWords?.xMm ?? 28.0) + offX}mm; top: ${(fields.amountWords?.yMm ?? 15.0) + offY}mm;">
        ONE HUNDRED FIFTY THOUSAND PESOS ONLY
      </div>

      <!-- 5. CROSS CHEQUE TEST STAMP (Slashes across ACCOUNT No.) -->
      <div class="phys-field phys-cross-container" style="left: ${(fields.crossCheque?.xMm ?? 6.0) + offX}mm; top: ${(fields.crossCheque?.yMm ?? -12.0) + offY}mm;">
        <svg width="35mm" height="35mm" viewBox="0 0 100 100" style="overflow: visible; display: block;">
          <g transform="translate(50, 47) rotate(-45)">
            <line x1="-40" y1="-6.5" x2="40" y2="-6.5" stroke="#000" stroke-width="2.6" />
            <line x1="-40" y1="6.5" x2="40" y2="6.5" stroke="#000" stroke-width="2.6" />
            <text x="0" y="0" text-anchor="middle" dominant-baseline="central" fill="#000" font-family="Arial, sans-serif" font-weight="bold" font-size="4.8" letter-spacing="0.25">// ACCOUNT PAYEE ONLY //</text>
          </g>
        </svg>
      </div>

      <!-- Watermark Note in Cheque Area -->
      <div style="position: absolute; bottom: 3mm; left: 25mm; font-size: 6.5pt; color: #777;">
        ★ CALIBRATION STATUS: Global Offset X = ${offX}mm, Offset Y = ${offY}mm • Mode: Short Bond Paper Carrier
      </div>
    </div>

    <!-- Right Margin Label (X > 203.2mm up to 215.9mm = 12.7mm / 0.5in margin) -->
    <div style="position: absolute; top: 15mm; left: 204.5mm; width: 10mm; font-size: 6pt; color: #888; writing-mode: vertical-rl; transform: rotate(180deg);">
      ◄ 8.0" CHEQUE RIGHT EDGE | 8.5" SHORT BOND CARRIER MARGIN ►
    </div>

    <!-- Bottom Cheque Edge Indicator -->
    <div style="position: absolute; top: 76.5mm; left: 0; width: 203.2mm; border-top: 1px dashed #333; font-size: 6.5pt; color: #444; text-align: center; padding-top: 1mm;">
      ▲ BOTTOM EDGE OF 3.0" BDO CHEQUE LEAF (76.2mm) ▲
    </div>

    <!-- ================= INSTRUCTIONS & FEED GUIDE (BELOW CHEQUE) ================= -->
    <div style="position: absolute; top: 85mm; left: 10mm; width: 195mm; border: 1.5px solid #222; border-radius: 6px; padding: 12px 16px; box-sizing: border-box; background: #fafafa;">
      <div style="font-size: 11pt; font-weight: bold; margin-bottom: 6px; color: #000; border-bottom: 1.5px solid #333; padding-bottom: 4px;">
        🖨️ EPSON (L121, L3210) & DESKTOP PRINTER SHORT BOND PAPER ALIGNMENT GUIDE
      </div>
      
      <p style="font-size: 8.5pt; color: #333; margin: 0 0 10px 0; line-height: 1.4;">
        Epson EcoTank printers (L121, L3210) have a rear paper tray designed for standard Letter/Short Bond sheets.
        Feeding small 3.0" cheque leaves directly can trigger paper-out or skew errors. Using a standard <strong>Short Bond Paper (8.5" × 11" / Letter)</strong> as a carrier sheet solves this completely.
      </p>

      <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 12px; font-size: 8pt; color: #222;">
        <div style="background: #fff; padding: 8px 10px; border: 1px solid #ccc; border-radius: 4px;">
          <div style="font-weight: bold; color: #000; margin-bottom: 4px;">STEP 1: Attach Cheque to Carrier Paper</div>
          <p style="margin: 0; line-height: 1.35; color: #444;">
            Take a fresh, clean Short Bond Paper (8.5" × 11"). Place your physical BDO cheque <strong>flush to the top edge and left edge</strong> (Top-Left corner). Secure the corners lightly with removable tape (e.g. painter's tape or Post-It adhesive) so it feeds flat.
          </p>
        </div>

        <div style="background: #fff; padding: 8px 10px; border: 1px solid #ccc; border-radius: 4px;">
          <div style="font-weight: bold; color: #000; margin-bottom: 4px;">STEP 2: Rear Tray Paper Guide (L121 / L3210)</div>
          <p style="margin: 0; line-height: 1.35; color: #444;">
            Insert the carrier sheet into the Epson rear feeder in <strong>Portrait</strong> (top 8.5" edge with the taped cheque feeds in first). Snug the left blue/grey edge guide against the paper so it feeds straight without tilting.
          </p>
        </div>

        <div style="background: #fff; padding: 8px 10px; border: 1px solid #ccc; border-radius: 4px;">
          <div style="font-weight: bold; color: #000; margin-bottom: 4px;">STEP 3: Critical Print Dialog Settings</div>
          <p style="margin: 0; line-height: 1.35; color: #444;">
            In Chrome/Edge print window:<br>
            • Paper Size: <strong>Letter</strong> (8.5 × 11 in)<br>
            • Scale: <strong>100% / Actual Size</strong> (do NOT use "Fit to printable area")<br>
            • Margins: <strong>None</strong>
          </p>
        </div>

        <div style="background: #fff; padding: 8px 10px; border: 1px solid #ccc; border-radius: 4px;">
          <div style="font-weight: bold; color: #000; margin-bottom: 4px;">STEP 4: Fine-Tune with Calibration Console</div>
          <p style="margin: 0; line-height: 1.35; color: #444;">
            If your Epson printer's roller feeds slightly shifted, check the ruler ticks above. Go to Cheque Manager <strong>Calibration</strong> tab, nudge Offset X or Y by ±0.5mm, click Save, and print this test sheet again.
          </p>
        </div>
      </div>

      <div style="margin-top: 10px; padding: 6px 10px; background: #e8f4fd; border-left: 3px solid #0284c7; font-size: 8pt; color: #0369a1;">
        <strong>Ready to Issue Cheques:</strong> When you click <em>Issue & Print Cheque</em>, Cheque Manager prints ONLY the text ink at the exact calibrated coordinates directly onto your BDO cheque!
      </div>
    </div>
  `;

  printContainer.appendChild(testSheet);

  const origTitle = document.title;
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    printContainer.innerHTML = '';
    document.title = origTitle;
    window.removeEventListener('afterprint', cleanup);
  };
  window.addEventListener('afterprint', cleanup, { once: true });

  // Temporarily clear page title so browser header prints blank
  document.title = '';

  showToast('Opening print dialog for Short Bond Alignment Test Sheet...', 'info');

  setTimeout(() => {
    window.print();
  }, 100);
}
