/** Wrapper around `chrome.downloads.download` with error surfacing. */

/**
 * Start a browser download. Resolves with the download id, or rejects with
 * an actionable message when Chrome refuses the download.
 */
export function downloadWithBrowser(options: {
  url: string;
  fileName: string;
  saveAs: boolean;
}): Promise<number> {
  return new Promise((resolve, reject) => {
    chrome.downloads.download(
      { url: options.url, filename: options.fileName, saveAs: options.saveAs },
      (downloadId) => {
        const lastError = chrome.runtime.lastError;
        if (lastError) {
          reject(new Error(`Download failed: ${lastError.message ?? "unknown error"}`));
          return;
        }
        resolve(downloadId);
      },
    );
  });
}

/**
 * Download an in-memory Blob (used for merged HLS output). The temporary
 * object URL is revoked after a delay, once Chrome has read the blob.
 */
export async function downloadBlob(blob: Blob, fileName: string, saveAs: boolean): Promise<number> {
  const objectUrl = URL.createObjectURL(blob);
  try {
    return await downloadWithBrowser({ url: objectUrl, fileName, saveAs });
  } finally {
    globalThis.setTimeout(() => {
      URL.revokeObjectURL(objectUrl);
    }, 15_000);
  }
}
