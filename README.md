# Cheque Manager

Cheque Manager is a desktop program for printing **BDO cheques** (for now) and keeping a shared record of all issued cheques across office computers.

> **Note:** The cheque layout and printer alignment are currently set up for **BDO cheques only**.

Its purpose is to replace manual handwriting on cheques with clean, aligned printing, reduce mistakes on dates and amounts, and let office staff see and manage the same cheque history together.

---

## What It Does

- **Issue & Print Cheques**: Enter the Check Number, Issued By name, Date, Payee Name, and Amount. The amount in words is filled in automatically using words only.
- **Flexible Print Toggles**: Turn **Check No.**, **Date**, **Amount**, and **Name (Payee)** on or off before printing. For example, you can print the Payee Name first, then edit the same cheque later to add and print only the Date and Amount.
- **Cross Cheque Option**: Add an `ACCOUNT PAYEE ONLY` stamp or two parallel lines to the top-left corner of the cheque.
- **Cheque Register**: View all issued cheques in one table with Check No., Date, Payee, Amount, Issued By, Crossed status, and Status (`Issued`, `Printed`, `PDC`, `Cleared`, `Void`). You can search, filter, edit, reprint, mark as cleared, void with a reason, or export the list to CSV.
- **Dashboard**: See monthly totals, pending post-dated cheques, cleared cheques, voided cheques, recent activity, and a summary of cheques issued by each staff member.
- **Shared Office History**: Computers connected to the same office Wi-Fi or network automatically share the same cheque history. Each computer still keeps its own printer calibration and remembers its own operator name.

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

