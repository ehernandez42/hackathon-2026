export function centsToDecimalString(amountCents: number): string {
    return (amountCents / 100).toFixed(2)
}

export function decimalStringToCents(amount: string): number {
    const normalized = amount.trim()
    if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
        throw new Error('Invalid currency amount')
    }

    const [wholePart, fractionPart = ''] = normalized.split('.')
    const cents = Number(wholePart) * 100 + Number((fractionPart + '00').slice(0, 2))
    return cents
}

export function formatCents(amountCents: number): string {
    return `$${(amountCents / 100).toLocaleString('en-US', {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
    })}`
}
