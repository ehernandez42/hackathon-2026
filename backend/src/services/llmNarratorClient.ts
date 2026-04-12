import { formatCents } from './currency'
import { config } from '../config'

export interface GenerateNarrationInput {
    roomTitle: string
    roomDescription: string
    eventType: string
    currentPriceCents: number
    displayName?: string | null
    bidCount?: number
    leadingBidder?: string | null
    recentTranscriptLines?: string[]
    recentBidSummaries?: string[]
}

let warnedAboutFallbackOnlyMode = false

interface OpenAiResponseEnvelope {
    output_text?: string
    output?: Array<{
        type?: string
        content?: Array<{
            type?: string
            text?: string
        }>
    }>
    error?: {
        message?: string
    }
}

export function resolveNarratorProviderMode(provider: string | null | undefined): 'fallback' | 'openai' | 'unsupported' {
    const normalized = provider?.trim().toLowerCase()

    if (!normalized || normalized === 'fallback' || normalized === 'disabled' || normalized === 'none') {
        return 'fallback'
    }

    if (normalized === 'openai') {
        return 'openai'
    }

    return 'unsupported'
}

export async function generateNarration(input: GenerateNarrationInput): Promise<string> {
    const provider = config.auctionRuntime.narratorProvider
    const providerMode = resolveNarratorProviderMode(provider)

    if (providerMode === 'openai') {
        const narration = await generateOpenAiNarration(input)
        if (narration) {
            return narration
        }
    }

    if (providerMode === 'unsupported' && !warnedAboutFallbackOnlyMode) {
        warnedAboutFallbackOnlyMode = true
        console.warn(`[Narrator] Unsupported LLM narrator provider "${provider}"; using fallback narration text`)
    }

    return fallbackNarration(input)
}

export function buildNarratorPrompt(input: GenerateNarrationInput): string {
    const sections = [
        `Event type: ${input.eventType}`,
        `Room title: ${input.roomTitle}`,
        `Room description: ${input.roomDescription || 'None'}`,
        `Current price: ${formatCents(input.currentPriceCents)}`,
        `Latest display name: ${input.displayName ?? 'None'}`,
        `Bid count: ${input.bidCount ?? 0}`,
        `Leading bidder: ${input.leadingBidder ?? 'None'}`,
    ]

    if (input.recentBidSummaries?.length) {
        sections.push(`Recent bids:\n- ${input.recentBidSummaries.join('\n- ')}`)
    }

    if (input.recentTranscriptLines?.length) {
        sections.push(`Recent transcript:\n- ${input.recentTranscriptLines.join('\n- ')}`)
    }

    sections.push('Write the next live auctioneer line now.')
    return sections.join('\n')
}

export function extractNarrationText(response: OpenAiResponseEnvelope): string | null {
    const direct = normalizeNarrationText(response.output_text)
    if (direct) {
        return direct
    }

    const parts = response.output
        ?.flatMap((item) => item.content ?? [])
        .map((content) => normalizeNarrationText(content.text))
        .filter((text): text is string => Boolean(text))

    if (!parts?.length) {
        return null
    }

    return normalizeNarrationText(parts.join(' '))
}

async function generateOpenAiNarration(input: GenerateNarrationInput): Promise<string | null> {
    const apiKey = config.auctionRuntime.narratorApiKey
    if (!apiKey) {
        warnNarratorFallbackOnce('[Narrator] NARRATOR_PROVIDER is "openai" but no narrator API key is configured; using fallback narration text')
        return null
    }

    const controller = new AbortController()
    const timeout = setTimeout(() => controller.abort(), config.auctionRuntime.narratorTimeoutMs)

    try {
        const response = await fetch('https://api.openai.com/v1/responses', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                Authorization: `Bearer ${apiKey}`,
            },
            body: JSON.stringify({
                model: config.auctionRuntime.narratorModel,
                max_output_tokens: 90,
                reasoning: { effort: 'low' },
                instructions: [
                    'You are an energetic but concise live auctioneer narrator for a sports-card auction.',
                    'Return only spoken narration text.',
                    'Use 1 to 2 short sentences, max 32 words total.',
                    'Keep it specific to the provided facts.',
                    'Do not mention missing context, prompts, or analysis.',
                    'Do not use markdown, quotes, stage directions, or emojis.',
                ].join(' '),
                input: buildNarratorPrompt(input),
            }),
            signal: controller.signal,
        })

        if (!response.ok) {
            const body = await response.text()
            console.error('[Narrator] OpenAI narration request failed:', response.status, body)
            return null
        }

        const body = await response.json() as OpenAiResponseEnvelope
        if (body.error?.message) {
            console.error('[Narrator] OpenAI narration API returned an error:', body.error.message)
            return null
        }

        return extractNarrationText(body)
    } catch (err) {
        console.error('[Narrator] OpenAI narration request failed:', err)
        return null
    } finally {
        clearTimeout(timeout)
    }
}

function normalizeNarrationText(text: string | null | undefined): string | null {
    const normalized = text?.replace(/\s+/g, ' ').trim() ?? ''
    return normalized || null
}

function warnNarratorFallbackOnce(message: string): void {
    if (warnedAboutFallbackOnlyMode) {
        return
    }

    warnedAboutFallbackOnlyMode = true
    console.warn(message)
}

export function fallbackNarration(input: GenerateNarrationInput): string {
    switch (input.eventType) {
        case 'auction_started':
            return `Welcome to the auction for ${input.roomTitle}. Opening at ${formatCents(input.currentPriceCents)}.`
        case 'bid_burst':
            if (input.displayName) {
                return `${input.displayName} leads at ${formatCents(input.currentPriceCents)}. Bid count is now ${input.bidCount ?? 1}.`
            }
            return `The current bid is ${formatCents(input.currentPriceCents)}.`
        case 'going_once':
            return `Going once at ${formatCents(input.currentPriceCents)}${input.leadingBidder ? ` to ${input.leadingBidder}` : ''}.`
        case 'going_twice':
            return `Going twice at ${formatCents(input.currentPriceCents)}${input.leadingBidder ? ` to ${input.leadingBidder}` : ''}.`
        case 'auction_closed':
            if (input.displayName) {
                return `Sold to ${input.displayName} for ${formatCents(input.currentPriceCents)}.`
            }
            return `The lot closes without a winning bidder.`
        default:
            return `Current bid is ${formatCents(input.currentPriceCents)}.`
    }
}
