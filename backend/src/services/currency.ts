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

export function formatAuctionAmount(amountCents: number): string {
    const amount = amountCents / 100
    const hasFraction = amountCents % 100 !== 0

    return amount.toLocaleString('en-US', {
        minimumFractionDigits: hasFraction ? 2 : 0,
        maximumFractionDigits: hasFraction ? 2 : 0,
    })
}
