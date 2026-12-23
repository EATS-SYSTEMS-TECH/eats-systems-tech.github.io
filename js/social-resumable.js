// An upload session URL grants write access to one private object. It stays
// inside the transfer and never goes through the authenticated API client.
const chunkBytes = 8 * 1024 * 1024;
const transient = status => status === 0 || status === 408 || status === 429 || status >= 500;
const failure = () => new Error("social-upload-failed");

function put(url, file, start, end, probe, signal, onUploadProgress) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const xhr = new XMLHttpRequest();
    xhr.open("PUT", url);
    xhr.timeout = 180_000;
    xhr.withCredentials = false;
    const range = probe ? "*" : start + "-" + (end - 1);
    xhr.setRequestHeader("Content-Range", "bytes " + range + "/" + file.size);
    if (!probe) {
      xhr.setRequestHeader("Content-Type", "video/mp4");
      xhr.upload.onprogress = event => onUploadProgress({
        loaded: start + event.loaded, total: file.size,
        lengthComputable: event.lengthComputable && event.total === end - start,
      });
    }
    const abort = () => xhr.abort();
    signal.addEventListener("abort", abort, { once: true });
    xhr.onloadend = () => {
      signal.removeEventListener("abort", abort);
      if (signal.aborted) return reject(signal.reason);
      if (transient(xhr.status)) return resolve(null);
      if (xhr.status === 200 || xhr.status === 201) {
        return end === file.size ? resolve(end) : reject(failure());
      }
      if (xhr.status !== 308) return reject(failure());
      const range = xhr.getResponseHeader("Range");
      // A bare 308 on a chunk needs a status check. Only a status response
      // without Range confirms that GCS has not persisted any bytes.
      if (!range) return resolve(probe ? 0 : null);
      const match = /^bytes=0-(\d+)$/.exec(range ?? "");
      const offset = match ? Number(match[1]) + 1 : NaN;
      if (!Number.isSafeInteger(offset) || offset < start || offset > end) return reject(failure());
      // Even a full byte range is not a terminal upload acknowledgement.
      resolve(offset === file.size ? null : offset);
    };
    xhr.send(probe ? null : file.slice(start, end, file.type));
  });
}

function pause(ms, signal) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const abort = () => { clearTimeout(timer); reject(signal.reason); };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", abort);
      resolve();
    }, ms);
    signal.addEventListener("abort", abort, { once: true });
  });
}

export async function resumeSocialVideo(uploadUrl, file, {signal, onUploadProgress, onRecover}) {
  if (typeof uploadUrl !== "string" || !uploadUrl.startsWith("https://storage.googleapis.com/")) throw failure();
  const url = new URL(uploadUrl);
  if (url.origin !== "https://storage.googleapis.com" || url.hash || url.username || url.password) throw failure();
  let offset = 0;
  let highestConfirmed = 0;
  let failures = 0;
  while (offset < file.size) {
    const end = Math.min(offset + chunkBytes, file.size);
    let next = await put(url, file, offset, end, false, signal, onUploadProgress);
    // A dropped response does not imply that the chunk was lost. Query the
    // storage service before resending any bytes, including the final chunk.
    if (next === null || next === offset) {
      onRecover();
      do {
        if (++failures > 3) throw failure();
        await pause(500 * 2 ** (failures - 1), signal);
        next = await put(url, file, offset, end, true, signal, onUploadProgress);
      } while (next === null);
    }
    // Replaying a range after a restart must not reset the recovery budget.
    if (next > highestConfirmed) {
      failures = 0;
      highestConfirmed = next;
    }
    offset = next;
  }
}
