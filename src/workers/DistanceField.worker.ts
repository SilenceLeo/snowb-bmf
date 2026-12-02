import {
  processAtlasForMsdf,
  processAtlasForSdf,
} from 'src/file/export/sdf/atlasProcessor'
import type {
  DistanceFieldRequest,
  DistanceFieldResponse,
} from 'src/file/export/sdf/distanceFieldWorker'

// eslint-disable-next-line no-restricted-globals
const ctx: Worker = self as unknown as Worker

function bitmapToImageData(bitmap: ImageBitmap): ImageData {
  const { width, height } = bitmap
  const context = new OffscreenCanvas(width, height).getContext('2d', {
    willReadFrequently: true,
  })!
  context.drawImage(bitmap, 0, 0)
  bitmap.close()
  return context.getImageData(0, 0, width, height)
}

function imageDataToBitmap(imageData: ImageData): ImageBitmap {
  const canvas = new OffscreenCanvas(imageData.width, imageData.height)
  canvas.getContext('2d')!.putImageData(imageData, 0, 0)
  return canvas.transferToImageBitmap()
}

ctx.addEventListener(
  'message',
  async (msg: MessageEvent<DistanceFieldRequest>) => {
    const { id, job } = msg.data
    try {
      const pages = msg.data.pages.map(bitmapToImageData)
      const result =
        job.kind === 'edt'
          ? processAtlasForSdf(pages, job.glyphs, job.padding, job.config)
          : await processAtlasForMsdf(
              pages,
              job.glyphs,
              job.padding,
              job.config,
            )
      const bitmaps = result.map(imageDataToBitmap)
      const response: DistanceFieldResponse = { id, pages: bitmaps }
      ctx.postMessage(response, bitmaps)
    } catch (e) {
      const response: DistanceFieldResponse = {
        id,
        error: e instanceof Error ? e.message : String(e),
      }
      ctx.postMessage(response)
    }
  },
)
