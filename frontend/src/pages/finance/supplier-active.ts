import type { Supplier } from '@/schemas/finance'

/**
 * The body for PUT /suppliers/{id} that changes ONLY the active flag: every other field is sent back exactly as it is
 * stored, so Deactivate / Activate cannot alter a supplier's details (same shape the Edit dialog sends).
 */
export function supplierActiveBody(s: Supplier, isActive: boolean) {
  return {
    name: s.name,
    ...(s.category ? { category: s.category } : {}),
    ...(s.payment_terms ? { payment_terms: s.payment_terms } : {}),
    ...(s.notes ? { notes: s.notes } : {}),
    is_active: isActive,
  }
}
