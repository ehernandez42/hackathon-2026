export interface SynthesizeNarrationInput {
    text: string
    voice: string
    speed: number
}

export interface SynthesizeNarrationResult {
    audioBuffer: Buffer | null
    contentType: string
    provider: string
    generatedAt: string
}

export interface NarrationAudioProvider {
    synthesize(input: SynthesizeNarrationInput): Promise<SynthesizeNarrationResult>
}
