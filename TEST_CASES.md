# TrackExpense — Test Cases

Manual QA test plan. Each case lists **preconditions → steps → expected result**.
Run in a browser (mobile + desktop widths). For a clean run, reset data first:
**Settings → Clear All Data**, or DevTools → Application → Clear site data.

> Suggested default rates used below (editable in the app): `1 USD = 4100 KHR`.

---

## 1. Multi-currency (primary)

Each transaction keeps the currency it was entered in. Changing the display
currency or an exchange rate never rewrites stored amounts.

### TC-CUR-01 — Default display currency
- **Steps:** Fresh install (clear all data) → open Settings.
- **Expected:** Display currency shows **USD**; the KHR rate shows `4100`. Only USD and KHR are offered.

### TC-CUR-02 — Enter a transaction in another currency
- **Steps:** + → pick **KHR** above the amount → enter **41000** → Add transaction.
- **Expected:** The row shows **−៛41,000** with **≈ $10.00** beneath it.
  The KHR amount field accepts whole numbers only (no cents).

### TC-CUR-03 — Totals mix currencies
- **Preconditions:** Income **3000 USD**, expense **410000 KHR**, expense **100 USD**.
- **Expected:** Dashboard balance is **$2,800.00**; money out this month is **$200.00**.

### TC-CUR-04 — Switching display currency rewrites nothing
- **Steps:** With TC-CUR-03 data, Settings → Display currency → **KHR**, then back to **USD**.
- **Expected:** In KHR the balance reads **៛11,480,000**. Back in USD it is exactly
  **$2,800.00** again, and every row still shows its original amount and currency.

### TC-CUR-05 — Editing a rate updates totals, not entries
- **Steps:** Settings → set `1 USD = 4000 KHR` → leave the field.
- **Expected:** Toast *"KHR rate updated"*. The 410000 KHR row is unchanged but its
  hint reads **≈ $102.50**; the dashboard totals move accordingly.

### TC-CUR-06 — Invalid rate guard
- **Steps:** Clear a rate field, or enter `0` / `-5`, then leave the field.
- **Expected:** The field snaps back to the previous rate; nothing is saved.

### TC-CUR-07 — Last currency is remembered
- **Steps:** Add a KHR transaction → open + again.
- **Expected:** The form opens with **KHR** preselected.

### TC-CUR-08 — Riel symbol and decimals
- **Expected:** Riel amounts render as **៛** with no decimals; dollars as a plain **$**
  (never **US$**) with two.

### TC-CUR-09 — Upgrade from 1.0
- **Preconditions:** A device with 1.0 data kept in KHR.
- **Steps:** Open 1.1.
- **Expected:** Every old transaction and budget shows the same number as before,
  now labelled KHR. Display currency is still KHR.

### TC-CUR-10 — Negative balance is marked
- **Preconditions:** Expenses larger than income.
- **Expected:** The balance shows a leading **−** (1.0 showed it as positive).

---

## 2. Transactions

| ID | Steps | Expected |
|----|-------|----------|
| TC-TX-01 | Tap **+**, add an **Expense** (amount, category, description, date) | Appears at top of list; expense reduces balance |
| TC-TX-02 | Add an **Income** | Shown in green with `+`; increases balance |
| TC-TX-03 | Tap a transaction → edit amount/category → Save | List + dashboard update immediately |
| TC-TX-04 | Delete a transaction → confirm | Removed; totals recalculate |
| TC-TX-05 | Enter amount `0` or empty → submit | Validation error "Amount must be greater than 0" |
| TC-TX-06 | Use search + type/category filters | List narrows; summary (income/expense/net) reflects filtered set |
| TC-TX-07 | Switch type filter to Income while a category filter is set | Category filter resets if not valid for the new type |

---

## 3. Categories

| ID | Steps | Expected |
|----|-------|----------|
| TC-CAT-01 | Create a category (name, icon, color, type) | Appears in its group and in the transaction form picker |
| TC-CAT-02 | Edit/rename a category used by transactions | Existing transactions show the **new name** (cascade) |
| TC-CAT-03 | Delete a category | Removed; existing transactions keep their label (not deleted) |
| TC-CAT-04 | Create a duplicate name within the same type | Blocked with an error message |

---

## 4. Budget

| ID | Steps | Expected |
|----|-------|----------|
| TC-BUD-01 | Set a monthly budget | Saved; usage bar reflects spend ÷ budget |
| TC-BUD-02 | Spend < 80% of budget | Green status, "X left to spend" |
| TC-BUD-03 | Spend ≥ 80% | Amber "near limit" warning |
| TC-BUD-04 | Spend > 100% | Red "over budget" warning with overspend amount |
| TC-BUD-05 | Navigate prev/next month | Budget + spending shown per selected month |

---

## 5. Reports

| ID | Steps | Expected |
|----|-------|----------|
| TC-REP-01 | Switch Daily / Weekly / Monthly / Yearly | Range label + figures update |
| TC-REP-02 | Navigate prev/next period | Summary, breakdowns, savings analysis update |
| TC-REP-03 | Period with no data | "Nothing to report" empty state |
| TC-REP-04 | Period with data | Income/Expense bars + category breakdown + savings rate correct |

---

## 6. Settings & Data

| ID | Steps | Expected |
|----|-------|----------|
| TC-SET-01 | Toggle Dark Mode | Theme switches instantly; persists after reload |
| TC-SET-02 | Export Data to JSON | Downloads `trackexpense-backup-YYYY-MM-DD.json` with all data |
| TC-SET-03 | Import a valid backup | Confirms, replaces all data, app reflects imported data |
| TC-SET-04 | Import an invalid/non-backup file | Rejected with "not a valid TrackExpense backup" |
| TC-SET-05 | Clear All Data → confirm | Transactions/budgets removed, default categories restored |

---

## 7. PWA / Offline

| ID | Steps | Expected |
|----|-------|----------|
| TC-PWA-01 | Build + preview (`npm run preview`), load once, then go offline | App still loads and works |
| TC-PWA-02 | Open in Chrome/Edge | Install prompt available; installs as standalone app |
| TC-PWA-03 | Reload after data entry | All data persists (IndexedDB) |

---

## 8. Regression — known fixes

| ID | Steps | Expected |
|----|-------|----------|
| TC-REG-01 | Open Settings, toggle Dark Mode repeatedly | Toggle knob stays centered & travels smoothly (no misalignment) |
| TC-REG-02 | Open the add-transaction modal, open the category dropdown, press **Esc** | Only the dropdown closes; the modal stays open |
| TC-REG-03 | Change currency and close the dialog quickly | No "Invalid currency code" crash |

---

## 9. Budgets by category

- **TC-BUD-10:** Budget → Category budgets → **Food**, **200** → Add limit. A Food
  bar appears showing spent of 200.
- **TC-BUD-11:** Add Food expenses up to **160+**. A toast reports *"…% of your Food
  budget is used"* once, when 80% is first crossed.
- **TC-BUD-12:** Push Food past 200. Toast *"You are now over your Food budget"*; the
  bar turns red. Further Food expenses do not repeat the toast.
- **TC-BUD-13:** Next month with no budgets → **Copy budgets from …** copies the
  overall and category limits.
- **TC-BUD-14:** Rename the Food category → its budget follows the new name.

## 10. Repeating transactions

- **TC-REC-01:** + → amount 650, Bills, Repeat **Every month**, date = today → Add.
  One transaction is recorded today with a repeat icon; Repeating lists the rule
  with next month's date.
- **TC-REC-02:** Start date 3 months ago, monthly → 4 transactions are recorded
  (one per month up to today).
- **TC-REC-03:** Start on the **31st** → short months record on their last day and
  the rule returns to the 31st afterwards.
- **TC-REC-04:** Pause a rule, wait past its date (or change the device date),
  reopen → nothing is recorded. Resume → next date is the upcoming occurrence;
  the paused period is not back-filled.
- **TC-REC-05:** Remove a rule → already recorded transactions stay.
- **TC-REC-06:** Reload the app twice on a due date → the occurrence is recorded once.

## 11. Backup, restore and export

- **TC-DAT-10:** With 5+ transactions and no backup, the dashboard shows a backup
  reminder. **Back up now** downloads a file and hides it; **Remind me in 7 days**
  hides it for a week.
- **TC-DAT-11:** Restore → **Add what is missing** with a backup that overlaps local
  data: only entries not already present are added; local settings are kept.
  Running it again adds nothing.
- **TC-DAT-12:** Restore → **Replace everything**: local data is replaced by the backup.
- **TC-DAT-13:** A 1.0 backup file (no currencies) restores, with amounts labelled
  in the currency that backup was kept in.
- **TC-DAT-14:** **Export transactions as CSV** opens in Excel / Google Sheets with
  Khmer and Korean descriptions intact and one row per transaction.
- **TC-DAT-15:** Settings → **Protect** asks the browser for persistent storage and
  reports the result.

## 12. Everyday use (1.1 additions)

- **TC-USE-01:** Transactions opens on the current month. The arrows move a month
  at a time; **Show all time** lists everything; typing in the search box looks
  through every month.
- **TC-USE-02:** Budget → enter 1000 with **Use this budget every month** ticked →
  Set budget. Next month shows 1000 without setting anything.
- **TC-USE-03:** In one month, untick the box, enter 700 → Update. That month uses
  700; other months still use 1000. The bin in that month returns it to 1000.
- **TC-USE-04:** On a phone, **Back up now** opens the share sheet with one `.json`
  file. Closing the sheet without sending does not update "Last backup". On a
  computer the file downloads.
