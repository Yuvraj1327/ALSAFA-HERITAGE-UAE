/**
 * P0 of the Edit & Delete audit: mobile cards for every table, Restore + "show archived" for employees and licences,
 * a row-action menu on every list, visible Deactivate for Users and Suppliers, and the Shop Expenses link to the report.
 *
 * What is checked here is what the screen SHOWS and which existing API call it makes. Permissions and business
 * rules stay on the server (backend tests); no new business logic lives in these menus.
 */
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { toast } from 'sonner'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { DataTable, type DataTableColumn } from '@/components/common/data-table'
import { createFakeSupabase, makeSession } from '@/test/fake-supabase'
import {
  OWNER_DASHBOARD,
  PROFILE_BRANCH,
  PROFILE_OWNER,
  REPORT_SAMPLE,
  alertSummary,
  apiError,
  renderApp,
  stubApi,
  type ApiReply,
} from '@/test/render-app'

const fake = vi.hoisted(() => ({ current: null as unknown }))
vi.mock('@/lib/supabase', () => ({
  get supabase() {
    return (fake.current as { client: unknown }).client
  },
}))
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn() }, Toaster: () => null }))

type Call = { url?: string; method?: string; data?: unknown; params?: unknown }
const body = (c: Call | undefined) =>
  JSON.parse((c?.data as string) ?? '{}') as Record<string, unknown>
const find = (calls: Call[], url: string, method: string) =>
  calls.find((c) => c.url === url && (c.method ?? 'get') === method)
const page = <T,>(items: T[]) => ({ items, total: items.length, page: 1, page_size: 25 })

const BRANCHES = [
  { id: 'b1', name: 'Test Branch One', sort_order: 1, is_active: true },
  { id: 'b2', name: 'Test Branch Two', sort_order: 2, is_active: true },
]

const originalMatchMedia = window.matchMedia
beforeEach(() => {
  const sb = createFakeSupabase()
  fake.current = sb
  sb.state.session = makeSession()
  Element.prototype.hasPointerCapture ??= () => false
  Element.prototype.releasePointerCapture ??= () => undefined
  Element.prototype.scrollIntoView ??= () => undefined
  vi.mocked(toast.success).mockClear()
  vi.mocked(toast.error).mockClear()
})
afterEach(() => {
  window.matchMedia = originalMatchMedia
})

/** Opens the "Actions for ..." menu of a row and returns the menu. */
async function openMenu(user: ReturnType<typeof userEvent.setup>, name: RegExp | string) {
  await user.click(await screen.findByRole('button', { name }))
  return screen.findByRole('menu')
}
const menuItem = (menu: HTMLElement, name: RegExp | string) =>
  within(menu).queryByRole('menuitem', { name })

/* ===================================================================================== DataTable */
describe('DataTable on phones (cards) and desktop (table)', () => {
  type Row = { id: string; name: string; amount: string }
  const rows: Row[] = [
    { id: 'r1', name: 'Alpha', amount: '10.00' },
    { id: 'r2', name: 'Beta', amount: '20.00' },
  ]
  const columns: DataTableColumn<Row>[] = [
    { key: 'n', header: 'Name', cell: (r) => r.name },
    { key: 'a', header: 'Amount', align: 'right', cell: (r) => r.amount },
    {
      key: 'x',
      header: 'Actions',
      cell: (r) => <button type="button">Edit {r.name}</button>,
    },
  ]
  const mount = () =>
    render(<DataTable caption="Things" rows={rows} getRowId={(r) => r.id} columns={columns} />)
  const screenWidth = (matches: boolean) => {
    window.matchMedia = ((query: string) => ({
      matches,
      media: query,
      addEventListener() {},
      removeEventListener() {},
    })) as never
  }

  it('desktop (and no matchMedia, as in tests): a normal table with an Actions column', () => {
    window.matchMedia = undefined as never
    mount()
    expect(screen.getByRole('table')).toBeInTheDocument()
    expect(screen.getByRole('columnheader', { name: 'Actions' })).toBeInTheDocument()
    expect(screen.getAllByRole('row')).toHaveLength(3) // header + 2
  })

  it('also a table when the screen is at least 768px wide', () => {
    screenWidth(true)
    mount()
    expect(screen.getByRole('table')).toBeInTheDocument()
  })

  it('phone: one card per row, no table; the first column is the title and Actions are the card footer', () => {
    screenWidth(false)
    mount()
    expect(screen.queryByRole('table')).not.toBeInTheDocument()
    const list = screen.getByRole('list', { name: 'Things' })
    const cards = within(list).getAllByRole('listitem')
    expect(cards).toHaveLength(2)
    const first = cards[0]!
    expect(within(first).getByText('Alpha')).toBeInTheDocument()
    // other columns are label / value pairs
    expect(within(first).getByText('Amount')).toBeInTheDocument()
    expect(within(first).getByText('10.00')).toBeInTheDocument()
    // the action is in the card (reachable without sideways scrolling) and it is not duplicated as a field
    expect(within(first).getByRole('button', { name: 'Edit Alpha' })).toBeInTheDocument()
    expect(within(first).queryByText('Actions')).not.toBeInTheDocument()
    expect(within(first).queryByText('Edit Beta')).not.toBeInTheDocument()
  })

  it('phone: loading shows skeleton cards, empty and error states are unchanged', () => {
    screenWidth(false)
    const { rerender } = render(
      <DataTable
        caption="Things"
        rows={undefined}
        isLoading
        getRowId={(r: Row) => r.id}
        columns={columns}
      />,
    )
    expect(screen.getByRole('list', { name: 'Things' })).toHaveAttribute('aria-busy', 'true')
    rerender(
      <DataTable
        caption="Things"
        rows={[]}
        getRowId={(r: Row) => r.id}
        columns={columns}
        emptyTitle="Nothing here"
      />,
    )
    expect(screen.getByText('Nothing here')).toBeInTheDocument()
  })

  it('a column marked kind="actions" is the footer even when it is not headed "Actions"', () => {
    screenWidth(false)
    render(
      <DataTable
        caption="Things"
        rows={rows}
        getRowId={(r) => r.id}
        columns={[
          { key: 'n', header: 'Name', cell: (r) => r.name },
          {
            key: 'z',
            header: 'More',
            kind: 'actions',
            cell: (r) => <button type="button">Do {r.name}</button>,
          },
        ]}
      />,
    )
    const first = within(screen.getByRole('list')).getAllByRole('listitem')[0]!
    expect(within(first).getByRole('button', { name: 'Do Alpha' })).toBeInTheDocument()
    expect(within(first).queryByText('More')).not.toBeInTheDocument()
  })
})

/* ===================================================================================== Employees */
const employee = (over: Record<string, unknown> = {}) => ({
  id: 'e1',
  full_name: 'Test Employee',
  branch_id: 'b1',
  branch_name: 'Test Branch One',
  role_title: 'Presser',
  monthly_salary: '1500.00',
  status: 'Active',
  stored_status: 'Active',
  leave: null,
  visa_cancelled: false,
  visa_cancelled_date: null,
  visa_expiry: '2027-06-01',
  visa_status: 'normal',
  visa_days_remaining: 200,
  passport_expiry: '2027-12-01',
  passport_status: 'normal',
  passport_days_remaining: 400,
  notes: null,
  payroll_eligible: true,
  archived: false,
  archive_reason: null,
  created_at: '2026-10-01T08:00:00Z',
  updated_at: '2026-10-02T08:00:00Z',
  created_by_name: 'Test Owner',
  updated_by_name: 'Test Owner',
  ...over,
})
const ARCHIVED_EMP = employee({
  archived: true,
  archive_reason: 'Left company',
  payroll_eligible: false,
})
const EMP_SUMMARY = {
  total_active: 1,
  on_leave: 0,
  close_to_limit: 0,
  visa_cancelled: 0,
  monthly_payroll: '1500.00',
  payroll_employees: 1,
}

function employeesApi(profile: object, rows: object[], fail?: ApiReply) {
  return stubApi((c): ApiReply => {
    const url = c.url ?? ''
    const method = c.method ?? 'get'
    if (url === '/branches') return { status: 200, body: BRANCHES }
    if (url === '/alerts/summary') return { status: 200, body: alertSummary() }
    if (url === '/employees/summary') return { status: 200, body: EMP_SUMMARY }
    if (url === '/employees/leave/summary')
      return { status: 200, body: { on_leave: 0, approaching: 0, items: [] } }
    if (url === '/employees/e1/restore' && method === 'post')
      return fail ?? { status: 200, body: { employee: employee(), history: [] } }
    if (url === '/employees/e1/archive' && method === 'post') return { status: 204, body: null }
    if (url === '/employees') return { status: 200, body: page(rows) }
    return { status: 200, body: profile }
  })
}

describe('Employees: show archived, row menu, restore', () => {
  it('an active employee offers View, Edit and Archive (no Restore) in the row menu', async () => {
    const user = userEvent.setup()
    employeesApi(PROFILE_OWNER, [employee()])
    renderApp('/employees')
    const menu = await openMenu(user, /Actions for Test Employee/)
    expect(menuItem(menu, /View details/)).toBeInTheDocument()
    expect(menuItem(menu, /^Edit$/)).toBeInTheDocument()
    expect(menuItem(menu, /^Archive$/)).toBeInTheDocument()
    expect(menuItem(menu, /Restore/)).not.toBeInTheDocument()
    expect(menuItem(menu, /Delete/i)).not.toBeInTheDocument()
  })

  it('"Show: Archived employees" asks the API for archived_only; archived rows are badged and offer Restore, not Edit/Archive', async () => {
    const user = userEvent.setup()
    const calls = employeesApi(PROFILE_OWNER, [ARCHIVED_EMP])
    renderApp('/employees')
    await screen.findByText('Test Employee')
    // the default list never asks for archived rows
    const first = calls.find((c) => c.url === '/employees')
    expect(first?.params).not.toHaveProperty('archived_only')
    expect(first?.params).not.toHaveProperty('include_archived')
    await user.click(screen.getByRole('combobox', { name: /Show/ }))
    await user.click(await screen.findByRole('option', { name: 'Archived employees' }))
    await waitFor(() =>
      expect(
        calls.some(
          (c) =>
            c.url === '/employees' &&
            (c.params as { archived_only?: boolean })?.archived_only === true,
        ),
      ).toBe(true),
    )
    expect(screen.getAllByText('Archived').length).toBeGreaterThan(0)
    const menu = await openMenu(user, /Actions for Test Employee/)
    expect(menuItem(menu, /^Restore$/)).toBeInTheDocument()
    expect(menuItem(menu, /^Edit$/)).not.toBeInTheDocument()
    expect(menuItem(menu, /^Archive$/)).not.toBeInTheDocument()
    // "Active and archived" uses include_archived
    await user.keyboard('{Escape}')
    await user.click(screen.getByRole('combobox', { name: /Show/ }))
    await user.click(await screen.findByRole('option', { name: 'Active and archived' }))
    await waitFor(() =>
      expect(
        calls.some(
          (c) =>
            c.url === '/employees' &&
            (c.params as { include_archived?: boolean })?.include_archived === true,
        ),
      ).toBe(true),
    )
  })

  it('Restore needs a reason, then calls POST /employees/{id}/restore with it', async () => {
    const user = userEvent.setup()
    const calls = employeesApi(PROFILE_OWNER, [ARCHIVED_EMP])
    renderApp('/employees')
    const menu = await openMenu(user, /Actions for Test Employee/)
    await user.click(within(menu).getByRole('menuitem', { name: /Restore/ }))
    const dialog = await screen.findByRole('dialog', { name: /Restore Test Employee/ })
    expect(dialog).toHaveTextContent('Left company')
    await user.click(within(dialog).getByRole('button', { name: 'Restore' }))
    expect(await within(dialog).findByText(/at least 3 characters/)).toBeInTheDocument()
    expect(find(calls, '/employees/e1/restore', 'post')).toBeUndefined()
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Rehired')
    await user.click(within(dialog).getByRole('button', { name: 'Restore' }))
    await waitFor(() => expect(find(calls, '/employees/e1/restore', 'post')).toBeTruthy())
    expect(body(find(calls, '/employees/e1/restore', 'post'))).toEqual({ reason: 'Rehired' })
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Employee restored'))
  })

  it('Archive from the row menu sends the existing archive call with the reason', async () => {
    const user = userEvent.setup()
    const calls = employeesApi(PROFILE_OWNER, [employee()])
    renderApp('/employees')
    const menu = await openMenu(user, /Actions for Test Employee/)
    await user.click(within(menu).getByRole('menuitem', { name: /^Archive$/ }))
    const dialog = await screen.findByRole('dialog', { name: /Archive Test Employee/ })
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Left company')
    await user.click(within(dialog).getByRole('button', { name: 'Archive' }))
    await waitFor(() => expect(find(calls, '/employees/e1/archive', 'post')).toBeTruthy())
    expect(body(find(calls, '/employees/e1/archive', 'post'))).toEqual({ reason: 'Left company' })
  })

  it('the server refusal is shown inside the restore dialog', async () => {
    const user = userEvent.setup()
    employeesApi(
      PROFILE_OWNER,
      [ARCHIVED_EMP],
      apiError(409, 'not_archived', 'This employee is not archived'),
    )
    renderApp('/employees')
    const menu = await openMenu(user, /Actions for Test Employee/)
    await user.click(within(menu).getByRole('menuitem', { name: /Restore/ }))
    const dialog = await screen.findByRole('dialog', { name: /Restore Test Employee/ })
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Rehired')
    await user.click(within(dialog).getByRole('button', { name: 'Restore' }))
    expect(await within(dialog).findByText('This employee is not archived')).toBeInTheDocument()
  })

  it('the employee page of an archived employee has a Restore button (Edit and status actions stay hidden)', async () => {
    const user = userEvent.setup()
    const calls = stubApi((c): ApiReply => {
      const url = c.url ?? ''
      if (url === '/branches') return { status: 200, body: BRANCHES }
      if (url === '/alerts/summary') return { status: 200, body: alertSummary() }
      if (url === '/employees/e1/restore')
        return { status: 200, body: { employee: employee(), history: [] } }
      if (url === '/employees/e1')
        return { status: 200, body: { employee: ARCHIVED_EMP, history: [] } }
      return { status: 200, body: PROFILE_OWNER }
    })
    renderApp('/employees/e1')
    await user.click(await screen.findByRole('button', { name: /Restore employee/ }))
    expect(screen.queryByRole('button', { name: /Cancel visa/ })).not.toBeInTheDocument()
    const dialog = await screen.findByRole('dialog', { name: /Restore this employee/ })
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Rehired')
    await user.click(within(dialog).getByRole('button', { name: 'Restore' }))
    await waitFor(() => expect(find(calls, '/employees/e1/restore', 'post')).toBeTruthy())
  })

  it('a Branch User cannot open Employees at all', async () => {
    employeesApi(PROFILE_BRANCH, [employee()])
    renderApp('/employees')
    expect(await screen.findByText('Access denied')).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Actions for/ })).not.toBeInTheDocument()
  })
})

/* ===================================================================================== Trade licences */
const licence = (over: Record<string, unknown> = {}) => ({
  id: 'l1',
  branch_id: 'b1',
  branch_name: 'Test Branch One',
  license_no: 'TL-100',
  authority: 'Test Authority',
  expiry_date: '2027-11-30',
  renewal_fee: '2500.00',
  notes: null,
  status: 'normal',
  days_remaining: 300,
  renewal_count: 1,
  last_renewed_on: '2025-11-25',
  archived: false,
  created_at: '2025-01-01T08:00:00Z',
  updated_at: '2025-11-25T08:00:00Z',
  updated_by_name: 'Test Owner',
  ...over,
})
const LIC_SUMMARY = {
  total: 1,
  expired: 0,
  expiring_30: 0,
  expiring_60: 0,
  renewal_fees_due: '0.00',
  fees_due_count: 0,
}

function licencesApi(profile: object, rows: object[], fail?: ApiReply) {
  return stubApi((c): ApiReply => {
    const url = c.url ?? ''
    const method = c.method ?? 'get'
    if (url === '/branches') return { status: 200, body: BRANCHES }
    if (url === '/alerts/summary') return { status: 200, body: alertSummary() }
    if (url === '/trade-licenses/summary') return { status: 200, body: LIC_SUMMARY }
    if (url === '/trade-licenses/l1/restore' && method === 'post')
      return fail ?? { status: 200, body: { license: licence(), renewals: [], history: [] } }
    if (url === '/trade-licenses') return { status: 200, body: page(rows) }
    return { status: 200, body: profile }
  })
}

describe('Trade licences: show archived, row menu, restore', () => {
  it('Show: Archived licences asks for archived_only; an archived licence offers Restore only', async () => {
    const user = userEvent.setup()
    const calls = licencesApi(PROFILE_OWNER, [licence({ archived: true })])
    renderApp('/trade-licenses')
    await screen.findByText('Test Branch One')
    await user.click(screen.getByRole('combobox', { name: /Show/ }))
    await user.click(await screen.findByRole('option', { name: 'Archived licences' }))
    await waitFor(() =>
      expect(
        calls.some(
          (c) =>
            c.url === '/trade-licenses' &&
            (c.params as { archived_only?: boolean })?.archived_only === true,
        ),
      ).toBe(true),
    )
    expect(screen.getAllByText('Archived').length).toBeGreaterThan(0)
    const menu = await openMenu(user, /Actions for licence TL-100/)
    expect(menuItem(menu, /^Restore$/)).toBeInTheDocument()
    expect(menuItem(menu, /^Edit$/)).not.toBeInTheDocument()
    expect(menuItem(menu, /^Archive$/)).not.toBeInTheDocument()
  })

  it('an active licence offers View, Edit and Archive', async () => {
    const user = userEvent.setup()
    licencesApi(PROFILE_OWNER, [licence()])
    renderApp('/trade-licenses')
    const menu = await openMenu(user, /Actions for licence TL-100/)
    expect(menuItem(menu, /^Edit$/)).toBeInTheDocument()
    expect(menuItem(menu, /^Archive$/)).toBeInTheDocument()
    expect(menuItem(menu, /Restore/)).not.toBeInTheDocument()
  })

  it('Restore with a reason calls POST /trade-licenses/{id}/restore', async () => {
    const user = userEvent.setup()
    const calls = licencesApi(PROFILE_OWNER, [licence({ archived: true })])
    renderApp('/trade-licenses')
    const menu = await openMenu(user, /Actions for licence TL-100/)
    await user.click(within(menu).getByRole('menuitem', { name: /Restore/ }))
    const dialog = await screen.findByRole('dialog', { name: /Restore licence TL-100/ })
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Branch reopened')
    await user.click(within(dialog).getByRole('button', { name: 'Restore' }))
    await waitFor(() => expect(find(calls, '/trade-licenses/l1/restore', 'post')).toBeTruthy())
    expect(body(find(calls, '/trade-licenses/l1/restore', 'post'))).toEqual({
      reason: 'Branch reopened',
    })
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Licence restored'))
  })

  it('shows the duplicate-number refusal from the server inside the dialog', async () => {
    const user = userEvent.setup()
    licencesApi(
      PROFILE_OWNER,
      [licence({ archived: true })],
      apiError(
        409,
        'duplicate_license',
        'Another licence now uses this number; it cannot be restored while that one is active',
      ),
    )
    renderApp('/trade-licenses')
    const menu = await openMenu(user, /Actions for licence TL-100/)
    await user.click(within(menu).getByRole('menuitem', { name: /Restore/ }))
    const dialog = await screen.findByRole('dialog', { name: /Restore licence TL-100/ })
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Branch reopened')
    await user.click(within(dialog).getByRole('button', { name: 'Restore' }))
    expect(
      await within(dialog).findByText(/Another licence now uses this number/),
    ).toBeInTheDocument()
  })

  it('the licence page of an archived licence has Restore', async () => {
    const user = userEvent.setup()
    const calls = stubApi((c): ApiReply => {
      const url = c.url ?? ''
      if (url === '/branches') return { status: 200, body: BRANCHES }
      if (url === '/alerts/summary') return { status: 200, body: alertSummary() }
      if (url === '/trade-licenses/l1/restore')
        return { status: 200, body: { license: licence(), renewals: [], history: [] } }
      if (url === '/trade-licenses/l1')
        return {
          status: 200,
          body: { license: licence({ archived: true }), renewals: [], history: [] },
        }
      return { status: 200, body: PROFILE_OWNER }
    })
    renderApp('/trade-licenses/l1')
    await user.click(await screen.findByRole('button', { name: /Restore licence/ }))
    const dialog = await screen.findByRole('dialog', { name: /Restore this licence/ })
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Branch reopened')
    await user.click(within(dialog).getByRole('button', { name: 'Restore' }))
    await waitFor(() => expect(find(calls, '/trade-licenses/l1/restore', 'post')).toBeTruthy())
  })
})

/* ===================================================================================== Suppliers */
const supplier = (over: Record<string, unknown> = {}) => ({
  id: 's1',
  name: 'Chem Co',
  category: 'Detergents',
  payment_terms: '30 days',
  notes: null,
  is_active: true,
  opening_outstanding: '1000.00',
  new_dues: '250.00',
  total_paid: '400.00',
  outstanding: '850.00',
  created_at: '2026-10-01T08:00:00Z',
  ...over,
})
function suppliersApi(profile: object, current: ReturnType<typeof supplier>, fail?: ApiReply) {
  return stubApi((c): ApiReply => {
    const url = c.url ?? ''
    const method = c.method ?? 'get'
    if (url === '/branches') return { status: 200, body: BRANCHES }
    if (url === '/alerts/summary') return { status: 200, body: alertSummary() }
    if (url === '/opening-balances') return { status: 200, body: { status: 'not_configured' } }
    if (url === '/suppliers/summary')
      return {
        status: 200,
        body: {
          total_suppliers: 1,
          total_outstanding: '850.00',
          total_paid: '400.00',
          with_outstanding: 1,
        },
      }
    if (url === '/suppliers/s1' && method === 'put')
      return fail ?? { status: 200, body: { ...current, is_active: !current.is_active } }
    if (url === '/suppliers/s1/entries') return { status: 200, body: page([]) }
    if (url === '/suppliers/s1') return { status: 200, body: current }
    if (url === '/suppliers') return { status: 200, body: page([current]) }
    return { status: 200, body: profile }
  })
}

describe('Suppliers: row menu and a visible Deactivate', () => {
  it('Deactivate asks for confirmation, then sends the same update call with ONLY is_active changed', async () => {
    const user = userEvent.setup()
    const calls = suppliersApi(PROFILE_OWNER, supplier())
    renderApp('/suppliers')
    const menu = await openMenu(user, /Actions for supplier Chem Co/)
    expect(menuItem(menu, /View ledger/)).toBeInTheDocument()
    expect(menuItem(menu, /^Edit$/)).toBeInTheDocument()
    await user.click(within(menu).getByRole('menuitem', { name: /Deactivate/ }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('Deactivate Chem Co?')
    expect(dialog).toHaveTextContent('stay exactly as they are')
    expect(find(calls, '/suppliers/s1', 'put')).toBeUndefined() // nothing is sent before confirming
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }))
    await waitFor(() => expect(find(calls, '/suppliers/s1', 'put')).toBeTruthy())
    expect(body(find(calls, '/suppliers/s1', 'put'))).toEqual({
      name: 'Chem Co',
      category: 'Detergents',
      payment_terms: '30 days',
      is_active: false,
    })
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Supplier deactivated'))
  })

  it('an inactive supplier offers Activate', async () => {
    const user = userEvent.setup()
    const calls = suppliersApi(PROFILE_OWNER, supplier({ is_active: false }))
    renderApp('/suppliers')
    const menu = await openMenu(user, /Actions for supplier Chem Co/)
    expect(menuItem(menu, /Deactivate/)).not.toBeInTheDocument()
    await user.click(within(menu).getByRole('menuitem', { name: /Activate/ }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Activate' }))
    await waitFor(() => expect(find(calls, '/suppliers/s1', 'put')).toBeTruthy())
    expect(body(find(calls, '/suppliers/s1', 'put')).is_active).toBe(true)
  })

  it('the supplier page has a visible Deactivate button', async () => {
    const user = userEvent.setup()
    const calls = suppliersApi(PROFILE_OWNER, supplier())
    renderApp('/suppliers/s1')
    await user.click(await screen.findByRole('button', { name: 'Deactivate' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }))
    await waitFor(() => expect(find(calls, '/suppliers/s1', 'put')).toBeTruthy())
    expect(body(find(calls, '/suppliers/s1', 'put')).is_active).toBe(false)
  })

  it('a server refusal is shown inside the dialog', async () => {
    const user = userEvent.setup()
    suppliersApi(
      PROFILE_OWNER,
      supplier(),
      apiError(422, 'invalid', 'Could not change the supplier'),
    )
    renderApp('/suppliers')
    const menu = await openMenu(user, /Actions for supplier Chem Co/)
    await user.click(within(menu).getByRole('menuitem', { name: /Deactivate/ }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }))
    expect(await within(dialog).findByText('Could not change the supplier')).toBeInTheDocument()
  })

  it('a Branch User cannot open Suppliers', async () => {
    suppliersApi(PROFILE_BRANCH, supplier())
    renderApp('/suppliers')
    expect(await screen.findByText('Access denied')).toBeInTheDocument()
  })
})

/* ===================================================================================== Users */
const USER_ROW = {
  user_id: 'u9',
  full_name: 'Branch Person',
  role: 'branch',
  branch_id: 'b1',
  is_active: true,
  created_at: '2026-11-10T06:00:00Z',
}
const OWNER_ROW = {
  ...USER_ROW,
  user_id: 'u1',
  full_name: 'The Owner',
  role: 'owner',
  branch_id: null,
}

describe('Users: visible Deactivate / Activate', () => {
  const usersApi = (row = USER_ROW) =>
    stubApi((c): ApiReply => {
      const url = c.url ?? ''
      if (url === '/branches') return { status: 200, body: BRANCHES }
      if (url === '/alerts/summary') return { status: 200, body: alertSummary() }
      if (url === '/users/u9' && c.method === 'patch')
        return { status: 200, body: { ...row, is_active: !row.is_active } }
      if (url === '/users') return { status: 200, body: [OWNER_ROW, row] }
      return { status: 200, body: PROFILE_OWNER }
    })

  it('Deactivate is a visible button on the Branch User row, confirms, and PATCHes only is_active', async () => {
    const user = userEvent.setup()
    const calls = usersApi()
    renderApp('/users')
    const button = await screen.findByRole('button', { name: 'Deactivate user Branch Person' })
    await user.click(button)
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('can no longer sign in')
    expect(dialog).toHaveTextContent('Nothing is deleted')
    expect(find(calls, '/users/u9', 'patch')).toBeUndefined()
    await user.click(within(dialog).getByRole('button', { name: 'Deactivate' }))
    await waitFor(() => expect(find(calls, '/users/u9', 'patch')).toBeTruthy())
    expect(body(find(calls, '/users/u9', 'patch'))).toEqual({ is_active: false })
    await waitFor(() => expect(toast.success).toHaveBeenCalledWith('User deactivated'))
  })

  it('an inactive user shows Activate', async () => {
    const user = userEvent.setup()
    const calls = usersApi({ ...USER_ROW, is_active: false })
    renderApp('/users')
    await user.click(await screen.findByRole('button', { name: 'Activate user Branch Person' }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Activate' }))
    await waitFor(() =>
      expect(body(find(calls, '/users/u9', 'patch'))).toEqual({ is_active: true }),
    )
  })

  it('the Owner account row has no Edit or Deactivate', async () => {
    usersApi()
    renderApp('/users')
    await screen.findByText('The Owner')
    expect(screen.queryByRole('button', { name: /user The Owner/ })).not.toBeInTheDocument()
  })

  it('a Branch User cannot open User Management', async () => {
    stubApi((c): ApiReply => {
      if (c.url === '/branches') return { status: 200, body: BRANCHES }
      return { status: 200, body: PROFILE_BRANCH }
    })
    renderApp('/users')
    expect(await screen.findByText('Access denied')).toBeInTheDocument()
  })
})

/* ===================================================================================== Tasks */
const task = (over: Record<string, unknown> = {}) => ({
  id: 't1',
  title: 'Renew water contract',
  description: null,
  branch_id: 'b1',
  branch_name: 'Test Branch One',
  assignee_id: null,
  assignee_name: 'Unassigned',
  due_date: '2026-11-08',
  status: 'To Do',
  timing: 'overdue',
  days_to_due: -2,
  notes: null,
  created_at: '2026-11-01T08:00:00Z',
  created_by_name: 'Test Owner',
  updated_at: '2026-11-01T08:00:00Z',
  updated_by_name: null,
  completed_at: null,
  completed_by_name: null,
  archived: false,
  archived_at: null,
  archive_reason: null,
  archived_by_name: null,
  ...over,
}) // fmt: skip
function tasksApi(rows: object[]) {
  return stubApi((c): ApiReply => {
    const url = c.url ?? ''
    const method = c.method ?? 'get'
    if (url === '/branches') return { status: 200, body: BRANCHES }
    if (url === '/alerts/summary') return { status: 200, body: alertSummary() }
    if (url === '/tasks/summary')
      return {
        status: 200,
        body: { total: 1, to_do: 1, in_progress: 0, done: 0, overdue: 1, due_today: 0, due_7: 0 },
      }
    if (url === '/tasks/assignees') return { status: 200, body: [] }
    if (url === '/tasks/t1/archive' && method === 'post')
      return { status: 200, body: { task: task({ archived: true }), history: [] } }
    if (url === '/tasks/t1/restore' && method === 'post')
      return { status: 200, body: { task: task(), history: [] } }
    if (url === '/tasks') return { status: 200, body: page(rows) }
    return { status: 200, body: PROFILE_OWNER }
  })
}

describe('Tasks: row menu', () => {
  it('Archive from the row menu needs a reason and uses the existing archive call', async () => {
    const user = userEvent.setup()
    const calls = tasksApi([task()])
    renderApp('/tasks')
    const menu = await openMenu(user, /Actions for task Renew water contract/)
    expect(menuItem(menu, /^Edit$/)).toBeInTheDocument()
    await user.click(within(menu).getByRole('menuitem', { name: /^Archive$/ }))
    const dialog = await screen.findByRole('alertdialog')
    await user.click(within(dialog).getByRole('button', { name: 'Archive task' }))
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument()
    expect(find(calls, '/tasks/t1/archive', 'post')).toBeUndefined()
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Not needed')
    await user.click(within(dialog).getByRole('button', { name: 'Archive task' }))
    await waitFor(() => expect(find(calls, '/tasks/t1/archive', 'post')).toBeTruthy())
    expect(body(find(calls, '/tasks/t1/archive', 'post'))).toEqual({ reason: 'Not needed' })
  })

  it('an archived task offers Restore (and no Edit / Archive)', async () => {
    const user = userEvent.setup()
    const calls = tasksApi([task({ archived: true, archive_reason: 'Not needed' })])
    renderApp('/tasks')
    const menu = await openMenu(user, /Actions for task Renew water contract/)
    expect(menuItem(menu, /^Edit$/)).not.toBeInTheDocument()
    expect(menuItem(menu, /^Archive$/)).not.toBeInTheDocument()
    await user.click(within(menu).getByRole('menuitem', { name: /Restore/ }))
    const dialog = await screen.findByRole('alertdialog')
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Needed again')
    await user.click(within(dialog).getByRole('button', { name: 'Restore task' }))
    await waitFor(() => expect(find(calls, '/tasks/t1/restore', 'post')).toBeTruthy())
  })
})

/* ===================================================================================== Customers */
const customer = (over: Record<string, unknown> = {}) => ({
  id: 'c1',
  branch_id: 'b1',
  branch_name: 'SATWA',
  name: 'Aisha Khan',
  mobile: '+971501234567',
  whatsapp: null,
  address: 'Villa 4',
  area: 'Satwa',
  notes: null,
  order_count: 3,
  total_billed: '300.00',
  outstanding: '60.00',
  last_order_date: '2026-11-10',
  created_at: '2026-11-01T05:00:00Z',
  archived: false,
  archived_at: null,
  archive_reason: null,
  open_orders: 0,
  ...over,
}) // fmt: skip
function customersApi(profile: object, rows: object[]) {
  return stubApi((c): ApiReply => {
    const url = c.url ?? ''
    const method = c.method ?? 'get'
    if (url === '/branches') return { status: 200, body: BRANCHES }
    if (url === '/customers/c1/archive' && method === 'post')
      return { status: 200, body: customer({ archived: true }) }
    if (url === '/customers/c1/restore' && method === 'post')
      return { status: 200, body: customer() }
    if (url === '/customers') return { status: 200, body: page(rows) }
    return { status: 200, body: profile }
  })
}

describe('Customers: row menu (Owner and Branch User)', () => {
  it('a Branch User archives a customer of their branch from the list; the dialog explains that orders stay', async () => {
    const user = userEvent.setup()
    const calls = customersApi(PROFILE_BRANCH, [customer()])
    renderApp('/customers')
    const menu = await openMenu(user, /Actions for customer Aisha Khan/)
    expect(menuItem(menu, /^Edit$/)).toBeInTheDocument()
    await user.click(within(menu).getByRole('menuitem', { name: /^Archive$/ }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('All 3 order(s) and their payments stay exactly as they are')
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Moved away')
    await user.click(within(dialog).getByRole('button', { name: 'Archive customer' }))
    await waitFor(() => expect(find(calls, '/customers/c1/archive', 'post')).toBeTruthy())
    expect(body(find(calls, '/customers/c1/archive', 'post'))).toEqual({ reason: 'Moved away' })
  })

  it('an archived customer offers Restore only', async () => {
    const user = userEvent.setup()
    const calls = customersApi(PROFILE_OWNER, [
      customer({ archived: true, archive_reason: 'Moved away' }),
    ])
    renderApp('/customers')
    const menu = await openMenu(user, /Actions for customer Aisha Khan/)
    expect(menuItem(menu, /^Edit$/)).not.toBeInTheDocument()
    await user.click(within(menu).getByRole('menuitem', { name: /Restore/ }))
    const dialog = await screen.findByRole('alertdialog')
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Back again')
    await user.click(within(dialog).getByRole('button', { name: 'Restore customer' }))
    await waitFor(() => expect(find(calls, '/customers/c1/restore', 'post')).toBeTruthy())
  })
})

/* ===================================================================================== Rentals */
const AGREEMENT = {
  id: 'a1',
  branch_id: 'b1',
  branch_name: 'Test Branch One',
  landlord: 'Test Landlord LLC',
  unit: 'Shop 12',
  start_date: '2026-03-01',
  end_date: '2027-02-28',
  annual_rent: '12000.00',
  bank: 'ENBD',
  cheque_count: 4,
  first_cheque_date: '2026-03-01',
  first_cheque_no: '000100',
  notes: null,
  stored_status: 'Active',
  status: 'Active',
  days_to_end: 100,
  renewed_from_id: null,
  renewed_to_id: null,
  live_cheques: 4,
  schedule_total: '12000.00',
  pending_count: 2,
  cleared_count: 1,
  bounced_count: 1,
  next_cheque_date: '2026-12-01',
  created_at: '2026-03-01T08:00:00Z',
  updated_at: '2026-03-01T08:00:00Z',
  created_by_name: 'Test Owner',
  updated_by_name: null,
  terminated_on: null,
  terminated_at: null,
  termination_reason: null,
  terminated_by_name: null,
} // fmt: skip
function rentalsApi(rows: object[]) {
  return stubApi((c): ApiReply => {
    const url = c.url ?? ''
    if (url === '/branches') return { status: 200, body: BRANCHES }
    if (url === '/alerts/summary') return { status: 200, body: alertSummary() }
    if (url === '/rentals/summary')
      return {
        status: 200,
        body: {
          agreements_active: 1,
          expiring_30: 0,
          renewal_approaching: 0,
          expired_unrenewed: 0,
          annual_rent_active: '12000.00',
        },
      }
    if (url === '/rentals/upcoming-expiries') return { status: 200, body: page([]) }
    if (url === '/rentals') return { status: 200, body: page(rows) }
    return { status: 200, body: PROFILE_OWNER }
  })
}

describe('Rental agreements: row menu', () => {
  it('an open agreement offers View, Edit and Terminate; Terminate opens the existing dialog (date, reason, confirmation)', async () => {
    const user = userEvent.setup()
    rentalsApi([AGREEMENT])
    renderApp('/rentals')
    const menu = await openMenu(user, /Actions for agreement Test Branch One/)
    expect(menuItem(menu, /^Edit$/)).toBeInTheDocument()
    await user.click(within(menu).getByRole('menuitem', { name: /Terminate/ }))
    const dialog = await screen.findByRole('dialog', { name: 'Terminate this agreement?' })
    expect(within(dialog).getByRole('checkbox')).toBeInTheDocument()
    expect(within(dialog).getByRole('textbox', { name: /Reason/ })).toBeInTheDocument()
  })

  it('a terminated agreement only offers View', async () => {
    const user = userEvent.setup()
    rentalsApi([
      {
        ...AGREEMENT,
        stored_status: 'Terminated',
        status: 'Terminated',
        terminated_on: '2026-11-10',
        termination_reason: 'Landlord agreed',
      },
    ])
    renderApp('/rentals')
    const menu = await openMenu(user, /Actions for agreement Test Branch One/)
    expect(menuItem(menu, /View details/)).toBeInTheDocument()
    expect(menuItem(menu, /^Edit$/)).not.toBeInTheDocument()
    expect(menuItem(menu, /Terminate/)).not.toBeInTheDocument()
  })
})

/* ===================================================================================== Orders */
const order = (over: Record<string, unknown> = {}) => ({
  id: 'o1',
  order_no: 'ORD-0001',
  customer_id: 'c1',
  customer_name: 'Aisha Khan',
  mobile: '0501234567',
  area: 'Satwa',
  branch_id: 'b1',
  branch_name: 'SATWA',
  category: 'Wash & Fold',
  service_type: 'Standard',
  status: 'Scheduled',
  payment_status: 'Partial',
  order_date: '2026-11-10',
  pickup_at: '2026-11-10T06:00:00Z',
  pickup_address: 'Villa 4',
  delivery_at: '2026-11-12T10:00:00Z',
  delivery_address: 'Villa 4',
  final_payable: '100.00',
  amount_collected: '40.00',
  outstanding: '60.00',
  overdue: null,
  ...over,
})
function ordersApi(profile: object, rows: object[]) {
  return stubApi((c): ApiReply => {
    const url = c.url ?? ''
    const method = c.method ?? 'get'
    if (url === '/branches') return { status: 200, body: BRANCHES }
    if (url === '/orders/service-categories') return { status: 200, body: [] }
    if (url === '/orders/o1/cancel' && method === 'post')
      return { status: 200, body: { order: order({ status: 'Cancelled' }) } }
    if (url === '/orders') return { status: 200, body: page(rows) }
    return { status: 200, body: profile }
  })
}

describe('Orders: row menu', () => {
  it('the Owner can Edit and Cancel an open order from the list; Cancel needs a reason and uses the existing call', async () => {
    const user = userEvent.setup()
    const calls = ordersApi(PROFILE_OWNER, [order()])
    renderApp('/orders')
    const menu = await openMenu(user, /Actions for order ORD-0001/)
    expect(menuItem(menu, /View details/)).toBeInTheDocument()
    expect(menuItem(menu, /^Edit$/)).toBeInTheDocument()
    await user.click(within(menu).getByRole('menuitem', { name: /Cancel order/ }))
    const dialog = await screen.findByRole('alertdialog')
    expect(dialog).toHaveTextContent('The order and its payments are kept for the record')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel order' }))
    expect(await within(dialog).findByRole('alert')).toBeInTheDocument()
    expect(find(calls, '/orders/o1/cancel', 'post')).toBeUndefined()
    await user.type(within(dialog).getByRole('textbox', { name: /Reason/ }), 'Customer asked')
    await user.click(within(dialog).getByRole('button', { name: 'Cancel order' }))
    await waitFor(() => expect(find(calls, '/orders/o1/cancel', 'post')).toBeTruthy())
    expect(body(find(calls, '/orders/o1/cancel', 'post'))).toEqual({
      reason: 'Customer asked',
      confirm: true,
    })
  })

  it('a Branch User can Edit an open order but is never offered Cancel (Owner only)', async () => {
    const user = userEvent.setup()
    ordersApi(PROFILE_BRANCH, [order()])
    renderApp('/orders')
    const menu = await openMenu(user, /Actions for order ORD-0001/)
    expect(menuItem(menu, /^Edit$/)).toBeInTheDocument()
    expect(menuItem(menu, /Cancel order/)).not.toBeInTheDocument()
  })

  it.each(['Delivered', 'Cancelled'])('a %s order is closed: only View', async (status) => {
    const user = userEvent.setup()
    ordersApi(PROFILE_OWNER, [order({ status })])
    renderApp('/orders')
    const menu = await openMenu(user, /Actions for order ORD-0001/)
    expect(menuItem(menu, /View details/)).toBeInTheDocument()
    expect(menuItem(menu, /^Edit$/)).not.toBeInTheDocument()
    expect(menuItem(menu, /Cancel order/)).not.toBeInTheDocument()
  })

  it('an "Out for Delivery" order is still open (Edit) but can no longer be cancelled', async () => {
    const user = userEvent.setup()
    ordersApi(PROFILE_OWNER, [order({ status: 'Out for Delivery' })])
    renderApp('/orders')
    const menu = await openMenu(user, /Actions for order ORD-0001/)
    expect(menuItem(menu, /^Edit$/)).toBeInTheDocument()
    expect(menuItem(menu, /Cancel order/)).not.toBeInTheDocument()
  })
})

/* ===================================================================================== Shop expenses -> daily report */
const T0 = {
  lines: 1,
  total: '45.00',
  paid: '20.00',
  outstanding: '25.00',
  unpaid_amount: '0.00',
  unpaid_lines: 0,
  partial_paid: '20.00',
  partial_lines: 1,
  cash_paid: '20.00',
  bank_paid: '0.00',
}
const SHOP_ROW = {
  id: 'x1',
  report_id: 'r1',
  expense_date: '2026-11-09',
  branch_id: 'b1',
  branch_name: 'Test Branch One',
  line_no: 1,
  category: 'Repairs & Maintenance',
  description: 'Gas cylinder',
  amount: '45.00',
  remarks: null,
  supplier_id: null,
  supplier_name: null,
  payment_status: 'Partial',
  payment_account: 'Cash',
  amount_paid: '20.00',
  outstanding: '25.00',
  is_legacy: false,
  recorded_by: 'Test Branch User',
  recorded_at: '2026-11-09T10:00:00Z',
}
function expensesApi(profile: object, reportReply?: ApiReply) {
  return stubApi((c): ApiReply => {
    const url = c.url ?? ''
    if (url === '/branches') return { status: 200, body: BRANCHES }
    if (url === '/alerts/summary') return { status: 200, body: alertSummary() }
    if (url === '/opening-balances') return { status: 200, body: { status: 'not_configured' } }
    if (url === '/expenses/shop') return { status: 200, body: { ...page([SHOP_ROW]), totals: T0 } }
    if (url === '/expenses/shop/summary')
      return {
        status: 200,
        body: {
          totals: T0,
          by_category: [],
          by_branch: [],
          by_date: [],
          by_supplier: [],
          by_status: [],
        },
      }
    if (url === '/expenses/categories') return { status: 200, body: [] }
    if (url === '/expenses')
      return {
        status: 200,
        body: {
          ...page([]),
          totals: { total: '0.00', savings: '0.00', excl_savings: '0.00', count: 0 },
        },
      }
    if (url === '/suppliers') return { status: 200, body: page([]) }
    if (url === '/daily-reports/r1') return reportReply ?? { status: 200, body: REPORT_SAMPLE }
    if (url === '/daily-reports') return { status: 200, body: page([REPORT_SAMPLE]) }
    if (url === '/daily-reports/r1/history') return { status: 200, body: [] }
    if (url === '/daily-reports/supplier-options') return { status: 200, body: [] }
    if (url === '/dashboard/owner') return { status: 200, body: OWNER_DASHBOARD }
    return { status: 200, body: profile }
  })
}

describe('Shop expenses: link to the daily report', () => {
  it('each shop expense row has "Edit in Daily Report" linking to /daily-reports?edit=<report id>', async () => {
    const user = userEvent.setup()
    expensesApi(PROFILE_OWNER)
    renderApp('/expenses')
    await user.click(await screen.findByRole('tab', { name: 'Shop expenses' }))
    const link = await screen.findByRole('link', {
      name: /Edit daily report Test Branch One 2026-11-09/,
    })
    expect(link).toHaveAttribute('href', '/daily-reports?edit=r1')
  })

  it('following the link opens the existing Edit report dialog for that report', async () => {
    expensesApi(PROFILE_OWNER)
    renderApp('/daily-reports?edit=r1')
    const dialog = await screen.findByRole('dialog', { name: 'Edit daily report' })
    expect(dialog).toHaveTextContent('Owner only')
    expect(within(dialog).getByRole('textbox', { name: /Reason/ })).toBeInTheDocument()
  })

  it('a Branch User following the same link gets NO edit dialog and never requests the report by id', async () => {
    const calls = expensesApi(PROFILE_BRANCH)
    renderApp('/daily-reports?edit=r1')
    await screen.findByRole('heading', { name: 'Daily Reports', level: 1 })
    expect(screen.queryByRole('dialog', { name: 'Edit daily report' })).not.toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /Edit report/ })).not.toBeInTheDocument()
    expect(calls.some((c) => c.url === '/daily-reports/r1')).toBe(false)
  })

  it('a voided / unknown report shows a message instead of a dialog', async () => {
    expensesApi(PROFILE_OWNER, apiError(404, 'not_found', 'Report not found'))
    renderApp('/daily-reports?edit=r1')
    expect(await screen.findByText(/That report could not be opened/)).toBeInTheDocument()
    expect(screen.queryByRole('dialog', { name: 'Edit daily report' })).not.toBeInTheDocument()
  })
})
