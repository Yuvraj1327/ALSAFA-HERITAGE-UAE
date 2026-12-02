# Delete / archive / void / terminate policy (migration 0023)

**Nothing in ALSAFA ERP is hard-deleted.** There is no `DELETE` route in the API, no DELETE privilege for the application database role, and no
screen with a permanent-delete button. Records leave the active view in one of five audited ways; every one needs a reason, is written to
`audit_log` (who, when, why, old and new values) and keeps its history available to reports.

| Kind | Meaning | Reversible | Modules |
|---|---|---|---|
| **Void** | a money record is cancelled; it no longer counts in balances but stays visible | no (re-enter a corrected record) | daily reports (+ their expense rows and supplier entries), head-office expenses (button/dialog now say **Void expense**), supplier ledger entries, cash transfers, POS settlements |
| **Archive** | hidden from active lists, alerts and dashboard counts; read-only; history and reports keep it | **yes (Restore)** | employees, trade licences, tasks, customers |
| **Terminate** | a contract is closed from a date; everything linked is kept | no (final) | **rental agreements (new)** |
| **Deactivate** | can no longer take new work | **yes (Activate)** | suppliers, users (existing); **branches (new)** |
| **Cancel** | a business process is stopped with a reason | no | orders (existing) |

## The five actions added in 0023

| Module | Action | Who | Rules |
|---|---|---|---|
| Tasks | Archive / Restore | Owner (`tasks:manage`) | reason required; archived task is read-only; hidden from the list (filter *Show: Archived*), alerts and overdue counts; **stays in reports** (completion history; "Archived (not completed)" column in *Tasks by branch*); the old hard-delete grant, privilege and policy were removed |
| Rental agreements | Terminate | Owner (`rentals_cheques:manage`) | needs a **date** (inside the agreement period, not in the future), a **reason** and an explicit **confirmation**; only `Active` agreements; final; **all linked cheques (pending, cleared, bounced, replaced) and every balance stay exactly as they are**; pending cheques of a terminated agreement stop raising due-date alerts (mark them cleared/bounced if the bank presents them) |
| Customers | Archive / Restore | Owner (all branches), Branch User (own branch only) | reason required; blocked while the customer has **open orders** (not delivered/cancelled); archived customer: hidden from lists and the order form, read-only, **no new orders** (API 409 + database trigger), **orders, payments and history untouched and reachable**; the mobile number stays reserved (a duplicate attempt says "restore the archived customer") |
| Branches | Activate / Deactivate | Owner (`branch_management:manage`) | reason required; deactivation is **blocked** while the branch has active Branch Users, undelivered orders, active rental agreements, open (non-archived) tasks, cash on hand, or when it is the only active branch (checked in the UI list and again atomically in the database); an inactive branch takes no new reports, orders, customers or tasks; its history stays in every report |
| Head-office expenses | wording | - | every label, confirmation and message says **Void** (it always was a void) |

Everything above is covered by tests: database (constraints, triggers, privileges), backend API (permissions, rules, audit, reports), frontend (dialogs, reasons, permissions) and real-browser end-to-end scenarios.

## Restore of archived employees and trade licences (P0 of the Edit & Delete audit)

Archiving an employee or a licence was always possible but, until now, it could not be undone and archived rows could not even be listed. Both are fixed. **No migration was needed**: the archive columns (`archived_at`, `archived_by`, `archive_reason`) already exist and the generic audit trigger already covers both tables.

| | Employees | Trade licences |
|---|---|---|
| Endpoint | `POST /api/v1/employees/{id}/restore` | `POST /api/v1/trade-licenses/{id}/restore` |
| Who | **Owner only**: the same grant as archiving (`employees:update` / `trade_licenses:update`, which only the Owner holds). A Branch User gets 403 and nothing changes. | same |
| Body | `{ "reason": "..." }`, 3 to 500 characters, required | same |
| Result | `200` with the record (like Edit); the record is active again | same |
| What changes | `archived_at`, `archived_by` and `archive_reason` are cleared together (a database CHECK requires them to move as one). Nothing else on the row is touched. | same |
| Refused with | `404` unknown id; `409 not_archived` if it is not archived | `404`; `409 not_archived`; **`409 duplicate_license`** if another *active* licence now holds the same number (only one active licence per number; the number may be reused while a licence is archived) |
| Audit | One `UPDATE` row in `audit_log` with who, when, the restore **reason**, and the old values (which still contain the original archive reason and time) and new values. Archive and restore history therefore stays complete however many times a record is archived and restored. | same |

* **Listing archived records.** `GET /employees` and `GET /trade-licenses` accept `archived_only=true` (only archived rows). The older `include_archived=true` (active and archived together) still works and the default is unchanged (active only). The Employees and Trade Licences screens have a **Show** filter: *Active* / *Archived* / *Active and archived*; archived rows carry an **Archived** badge.
* **Where the buttons are.** Row menu of the list (`Actions` > **Restore**) and the detail page (**Restore employee** / **Restore licence**). An archived record stays read-only (no Edit, no status or renew actions) until it is restored.
* **Not changed.** Archiving, payroll and alert rules, branch rules (restoring does not re-check the branch) and every permission. Restoring brings the record back exactly as it was archived: its salary, leave state, visa and passport dates are not recomputed.

## Row action menus, mobile cards, Deactivate (P0)

* Every list that shows records now has an **Actions** menu on each row (visible on desktop and on phones). The menu only *shows* what the caller may do; it re-uses the detail page's dialogs and the existing API calls, and the API checks the permission, the branch and the record's state again:
  employees (View / Edit / Archive / Restore), trade licences (same), suppliers (View ledger / Edit / Deactivate / Activate), tasks (View / Edit / Archive / Restore), customers (View / Edit / Archive / Restore; a Branch User only for their own branch), rental agreements (View / Edit / Terminate, open agreements only; Terminate is Owner only and final), orders (View / Edit open orders / Cancel for the Owner only, cancellable states only).
* **Phones (below 768px):** every table (`DataTable`) is shown as a list of cards: first column as the title, the other columns as label / value pairs, and the Actions column as the card footer, so no action is hidden off-screen. From 768px up the layout is the unchanged table.
* **Deactivate / Activate** is now a visible button on the Users list (Branch Users only; the Owner account has no actions), and on the Suppliers list menu and the supplier page. Both use the existing update call (`PATCH /users/{id}` with `is_active`, `PUT /suppliers/{id}` with every field sent back unchanged) behind a confirmation. Nothing is deleted; ledgers, reports and history stay.
* **Shop Expenses:** each itemised line has **Edit in Daily Report**, which opens `/daily-reports?edit=<report id>` and the existing Owner-only *Edit daily report* dialog (reason required, audited). A Branch User following that link gets no dialog, and the report is not even requested; Branch Users still cannot edit or void a submitted report.
