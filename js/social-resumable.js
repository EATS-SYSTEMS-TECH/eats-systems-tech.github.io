// An upload session URL grants write access to one private object. It stays
// inside the transfer and never goes through the authenticated API client.
const chunkBytes = 8 * 1024 * 1024;
const transient = status => status === 0 || status === 408 || status === 429 || status >= 500;
const failure = () => new Error("social-upload-failed");

function put(url, file, start, end, probe, signal, onUploadProgress, control) {
  return new Promise((resolve, reject) => {
    signal.throwIfAborted();
    const xhr = new XMLHttpRequest();
    control.active = xhr;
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
      control.active = null;
      signal.removeEventListener("abort", abort);
      if (signal.aborted) return reject(signal.reason);
      if (transient(xhr.status)) return resolve(null);
      if (xhr.status === 200 || xhr.status === 201) {
        if (end !== file.size) return reject(failure());
        // Keep a minimal storage receipt, never a session URL or object name.
        if (xhr.responseText) {
          try {
            const {size, crc32c} = JSON.parse(xhr.responseText);
            if (size != null && String(size) !== String(file.size)) return reject(failure());
            if (size != null && typeof crc32c === "string" && /^[A-Za-z0-9+/]{6}==$/.test(crc32c)) {
              control.receipt = {size:file.size, crc32c};
            }
          } catch { return reject(failure()); }
        }
        return resolve(end);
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

// Pausing disconnects only this in-flight PUT. Cancellation permanently
// discards the session. A resume always checks the server before sending data.
function controlTransfer({signal, onControl}) {
  const control = {};
  let gate;
  function hold(reason) {
    if (gate || signal.aborted) return;
    const waiting = {reason};
    waiting.promise = new Promise(resolve => { waiting.resolve = resolve; });
    gate = waiting;
    onControl?.(toggle, reason);
    control.active?.abort();
  }
  function release() {
    const waiting = gate;
    gate = null;
    waiting?.resolve();
  }
  function toggle() {
    if (gate) {
      release();
      onControl?.(toggle, null);
    } else hold("paused");
  }
  const offline = () => hold("offline");
  const online = () => { if (gate?.reason === "offline") toggle(); };
  signal.addEventListener("abort", release, {once:true});
  globalThis.addEventListener?.("offline", offline);
  globalThis.addEventListener?.("online", online);
  onControl?.(toggle, null);
  control.wait = async () => {
    const wasHeld = Boolean(gate);
    while (gate) await gate.promise;
    signal.throwIfAborted();
    return wasHeld;
  };
  control.retry = () => {
    if (!onControl) throw failure();
    hold("interrupted");
  };
  control.dispose = () => {
    signal.removeEventListener("abort", release);
    globalThis.removeEventListener?.("offline", offline);
    globalThis.removeEventListener?.("online", online);
    onControl?.(null, null);
  };
  return control;
}

export async function resumeSocialVideo(uploadUrl, file, options) {
  if (typeof uploadUrl !== "string" || !uploadUrl.startsWith("https://storage.googleapis.com/")) throw failure();
  const url = new URL(uploadUrl);
  if (url.origin !== "https://storage.googleapis.com" || url.hash || url.username || url.password) throw failure();
  const control = controlTransfer(options);
  try {
    await sendChunks(url, file, options, control);
    return control.receipt;
  } finally {
    control.dispose();
  }
}

async function sendChunks(url, file, {signal, onUploadProgress, onRecover, onResume}, control) {
  let offset = 0;
  let highestConfirmed = 0;
  let failures = 0;
  while (offset < file.size) {
    const end = Math.min(offset + chunkBytes, file.size);
    let next = await control.wait() ? null : await put(url, file, offset, end, false, signal, onUploadProgress, control);
    // A dropped response does not imply that the chunk was lost. Query the
    // storage service before resending any bytes, including the final chunk.
    if (next === null || next === offset) {
      do {
        if (failures >= 3) control.retry();
        if (await control.wait()) failures = 0;
        onRecover();
        await pause(500 * 2 ** failures++, signal);
        if (await control.wait()) failures = 0;
        next = await put(url, file, offset, end, true, signal, onUploadProgress, control);
      } while (next === null);
      onResume?.(next);
    }
    // Replaying a range after a restart must not reset the recovery budget.
    if (next > highestConfirmed) {
      failures = 0;
      highestConfirmed = next;
    }
    offset = next;
  }
}
