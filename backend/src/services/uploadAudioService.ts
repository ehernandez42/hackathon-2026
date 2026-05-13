import { UTApi, UTFile } from 'uploadthing/server'

export class UploadAudioService {

    private getApi() {
        return new UTApi()
    }

    async uploadAudioClip(roomId: string, filename: string, buffer: Buffer, contentType: string): Promise<string> {
        const api = this.getApi()
        const bytes = new Uint8Array(buffer)
        const fileFromBytes = new UTFile([bytes], filename, {
            type: contentType,
            customId: `${roomId}/${filename}`
        })

        const result = await api.uploadFiles(fileFromBytes)

        if (result.error || !result.data?.url) {
            throw new Error(`UploadThing upload failed for ${roomId}/${filename}`)
        }
        return result.data.url
    }
}
