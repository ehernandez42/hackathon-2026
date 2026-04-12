import test from 'node:test'
import assert from 'node:assert/strict'
import {
    buildNarratorPrompt,
    extractNarrationText,
    fallbackNarration,
    generateNarration,
    resolveNarratorProviderMode,
} from './llmNarratorClient'

test('generateNarration falls back without warning when no LLM provider is configured', async () => {
    const input = {
        eventType: 'auction_started',
        roomTitle: '1986 Fleer Jordan Rookie',
        roomDescription: 'PSA 8',
        currentPriceCents: 50000,
    }
    const originalWarn = console.warn
    let warned = false
    console.warn = () => {
        warned = true
    }

    try {
        await assert.doesNotReject(async () => {
            const narration = await generateNarration(input)
            assert.equal(narration, fallbackNarration(input))
        })
        assert.equal(warned, false)
    } finally {
        console.warn = originalWarn
    }
})

test('resolveNarratorProviderMode only warns for explicitly unsupported providers', () => {
    assert.equal(resolveNarratorProviderMode(undefined), 'fallback')
    assert.equal(resolveNarratorProviderMode('fallback'), 'fallback')
    assert.equal(resolveNarratorProviderMode(' disabled '), 'fallback')
    assert.equal(resolveNarratorProviderMode('openai'), 'openai')
})

test('buildNarratorPrompt includes recent bidding and transcript context when present', () => {
    const prompt = buildNarratorPrompt({
        eventType: 'bid_burst',
        roomTitle: '1986 Fleer Jordan Rookie',
        roomDescription: 'PSA 8',
        currentPriceCents: 12345,
        displayName: 'Alice',
        bidCount: 4,
        leadingBidder: 'Alice',
        recentBidSummaries: ['Bob bid 120 at 2026-04-11T10:00:00.000Z'],
        recentTranscriptLines: ['Going once at $120.'],
    })

    assert.match(prompt, /Recent bids:/)
    assert.match(prompt, /Recent transcript:/)
    assert.match(prompt, /Alice/)
})

test('extractNarrationText prefers flattened output text and normalizes whitespace', () => {
    assert.equal(
        extractNarrationText({
            output: [
                {
                    content: [
                        { type: 'output_text', text: ' Going once ' },
                        { type: 'output_text', text: ' at $120. ' },
                    ],
                },
            ],
        }),
        'Going once at $120.',
    )
})
