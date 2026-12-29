<div align="center">
  <img src="assets/logo.png" alt="Cheque Manager" width="96" height="96" />

  <h1>Cheque Manager</h1>

  <hr />

  <p><strong>Print aligned BDO cheques and share one office register in real time.</strong></p>

  <p>
    Local-first desktop app for Windows. No cloud uploads, no accounts,<br />
    zero-config Wi-Fi/LAN sync across office PCs, and millimeter printer calibration.
  </p>

  <p>
    <img src="https://img.shields.io/badge/release-v1.3.0-3B82F6?style=flat-square" alt="Release v1.3.0" />
    <img src="https://img.shields.io/badge/platform-Windows-475569?style=flat-square" alt="Platform Windows" />
    <img src="https://img.shields.io/badge/bank-BDO%20Cheques-1E3A8A?style=flat-square" alt="Bank BDO Cheques" />
    <img src="https://img.shields.io/badge/sync-Office%20LAN-6366F1?style=flat-square" alt="Office LAN Sync" />
    <img src="https://img.shields.io/badge/offline-100%25%20local-10B981?style=flat-square" alt="100% Local" />
  </p>
</div>

  <hr />

  <p><strong>Print aligned BDO cheques and share one office register in real time.</strong></p>

  <p>
    Local-first desktop app for Windows. No cloud uploads, no accounts,<br />
    zero-config Wi-Fi/LAN sync across office PCs, and millimeter printer calibration.
  </p>

  <p>
    <img src="https://img.shields.io/badge/release-v1.3.0-3B82F6?style=flat-square" alt="Release v1.3.0" />
    <img src="https://img.shields.io/badge/platform-Windows-475569?style=flat-square" alt="Platform Windows" />
    <img src="https://img.shields.io/badge/bank-BDO%20Cheques-1E3A8A?style=flat-square" alt="Bank BDO Cheques" />
    <img src="https://img.shields.io/badge/sync-Office%20LAN-6366F1?style=flat-square" alt="Office LAN Sync" />
    <img src="https://img.shields.io/badge/offline-100%25%20local-10B981?style=flat-square" alt="100% Local" />
  </p>
</div>

> **Note:** The cheque layout and printer alignment are currently set up for **BDO cheques only**.

---

## What It Does

- **Issue & Print Cheques:** Enter the Check Number, Issued By name, Date, Payee Name, and Amount. The amount in words is filled in automatically using words only.
- **Flexible Print Toggles:** Turn **Check No.**, **Date**, **Amount**, and **Name (Payee)** on or off before printing. For example, print the Payee Name first, then edit the same cheque later to add and print only the Date and Amount.
- **Cross Cheque Option:** Add an `ACCOUNT PAYEE ONLY` stamp or two parallel lines to the top-left corner of the cheque.
- **Cheque Register:** View all issued cheques in one paginated table with search, status tabs (`Issued`, `Printed`, `PDC`, `Cleared`, `Void`), and filters for **Date**, **Issued By**, **Payee**, and **Crossed**. Hover over any `VOID` badge to view its cancellation reason. Edit, reprint, mark as cleared, void with a reason, or export to CSV.
- **Dashboard:** See monthly totals, pending post-dated cheques, cleared cheques, voided cheques, recent activity, and a summary of cheques issued by each staff member.
- **Shared Office History:** Computers on the same office Wi-Fi or LAN automatically share the same cheque history in real time. Each computer keeps its own printer calibration and remembers its own operator name.

---

## Printer Calibration Guide

Go to the **Calibration** tab inside the app to enter the numbers below for your printer, then click **Save**. Always test on a blank piece of paper first using the **Test Sheet** button before printing on a real cheque.

### Default Settings (HP LaserJet 477 / 377 — Not Recommended)

The app's default calibration matches the **HP LaserJet 477** series.

> **Not Recommended:** Avoid using **HP LaserJet 477** and **HP LaserJet 377** printers for cheques. Cheque paper tends to get stuck in the back of these printers.

---

### Epson EcoTank L121

Use these calibration values for the **Epson EcoTank L121**:

| Setting | Value |
| --- | --- |
| **Global Horizontal Shift (X Offset)** | `0.0` *(default)* |
| **Global Vertical Shift (Y Offset)** | `12.0` |
| **Date Field Horizontal (X Coordinate)** | `151.0` |
| **Date Field Vertical (Y Coordinate)** | `-0.5` |

---

### Epson EcoTank L3210 Series & Similar Printers

**Important Paper Feeder Setup:**  
Adjust the sliding paper guide at the back tray of the printer so the cheque feeds **in the middle**, not pushed to the left or right side.

**Compatible Printers (Same Rear-Tray Feeder Design):**
- Epson EcoTank **L3210**
- Epson EcoTank **L3211** / **L3216**
- Epson EcoTank **L3250** / **L3251** / **L3256**
- Epson EcoTank **L3110** / **L3150**
- Epson EcoTank **L1210** / **L1250**
- Epson EcoTank **L5190** / **L5290**

Use these calibration values:

| Setting | Value |
| --- | --- |
| **Global Horizontal Shift (X Offset)** | `1.6` |
| **Global Vertical Shift (Y Offset)** | `-1.5` |
| **Date Field Horizontal (X Coordinate)** | `157.4` |
| **Date Field Vertical (Y Coordinate)** | `0.1` |

---

## Printing Reminders

- Leave the print window settings on their **default** values — no need to change scale or margins.
- If a printer shifts slightly because of roller wear, adjust the Global X or Y offset by `0.5` mm at a time in the **Calibration** tab and test again.
