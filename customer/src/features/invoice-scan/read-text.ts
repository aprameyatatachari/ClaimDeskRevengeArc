import languageUrl from '@tesseract.js-data/eng/4.0.0_best_int/eng.traineddata.gz?url'
import type { Worker } from 'tesseract.js'
// One engine build instead of a folder of them: every browser we support has WebAssembly SIMD.
import coreUrl from 'tesseract.js-core/tesseract-core-simd-lstm.wasm.js?url'
import workerUrl from 'tesseract.js/dist/worker.min.js?url'

const RECOGNISING = 'recognizing text'

/**
 * Start the text reader. tesseract.js never settles its own promise when the language can't be
 * loaded, only calls `errorHandler`, so that is what rejects here.
 */
async function startReader(onProgress: (fraction: number) => void): Promise<Worker> {
  const { createWorker, OEM } = await import('tesseract.js')
  return new Promise((resolve, reject) => {
    createWorker('eng', OEM.LSTM_ONLY, {
      workerPath: workerUrl,
      corePath: coreUrl,
      // It appends "/eng.traineddata.gz" to this. After a "#" that is ignored, which leaves the
      // content-hashed address of our own copy.
      langPath: `${languageUrl}#`,
      workerBlobURL: false,
      logger: ({ status, progress }) => {
        if (status === RECOGNISING) onProgress(progress)
      },
      errorHandler: (reason: unknown) => reject(new Error(String(reason))),
    }).then(resolve, reject)
  })
}

/**
 * Read the text in a photo, on this device. The reader is served from our own site and loaded
 * on first use (about 7 MB), so the photo is never sent anywhere.
 */
export async function readText(
  photo: File,
  onProgress: (fraction: number) => void,
): Promise<string> {
  const reader = await startReader(onProgress)
  try {
    const { PSM } = await import('tesseract.js')
    // Reads straight across the page, which keeps each amount on the row of its part.
    await reader.setParameters({ tessedit_pageseg_mode: PSM.SINGLE_COLUMN })
    const { data } = await reader.recognize(photo)
    return data.text
  } finally {
    await reader.terminate()
  }
}
