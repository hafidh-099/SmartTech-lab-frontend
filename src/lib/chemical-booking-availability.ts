export type ChemicalBookingBlockReason =
  | 'expired'
  | 'expiring_soon'
  | 'out_of_stock'

export function getChemicalBookingBlockReason(
  chemical: {
    expiryDate?: string | null
    currentQuantity: number | string
  },
  today = new Date(),
): ChemicalBookingBlockReason | null {
  const expiryDate = chemical.expiryDate?.slice(0, 10)
  const todayKey = dateKey(today)
  const validExpiryDate =
    expiryDate && /^\d{4}-\d{2}-\d{2}$/.test(expiryDate)
      ? expiryDate
      : null
  if (validExpiryDate && validExpiryDate < todayKey) {
    return 'expired'
  }
  if (validExpiryDate && validExpiryDate <= addDays(todayKey, 30)) {
    return 'expiring_soon'
  }
  const quantity = Number(chemical.currentQuantity)
  if (!Number.isFinite(quantity) || quantity <= 0) {
    return 'out_of_stock'
  }
  return null
}

function dateKey(date: Date): string {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

function addDays(key: string, days: number): string {
  const [year, month, day] = key.split('-').map(Number)
  const date = new Date(Date.UTC(year, month - 1, day))
  date.setUTCDate(date.getUTCDate() + days)
  return date.toISOString().slice(0, 10)
}
