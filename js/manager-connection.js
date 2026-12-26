import {
  managerSessionKey,
  forgetStoredManagerKeys,
  randomHex,
  bytesHex,
  managerHandshake,
  completeManagerHandshake,
  encryptManagerCommand,
  decryptManagerResponse,
  eraseManagerSession,
  managerClientBulkFrame,
  decryptManagerBulk,
  sha,
} from "./manager-crypto.js";
import { managerDemandTiming } from "./manager-connection-timing.js";

const sleep = (ms, signal) =>
  new Promise((resolve, reject) => {
    if (signal.aborted) {
      reject(new Error("CANCELLED"));
      return;
    }
    const aborted = () => {
      clearTimeout(timer);
      reject(new Error("CANCELLED"));
    };
    const timer = setTimeout(() => {
      signal.removeEventListener("abort", aborted);
      resolve();
    }, ms);
    signal.addEventListener("abort", aborted, { once: true });
  });
export class ManagerConnection {
  constructor({ api, user, onState = () => {}, onTiming = () => {}, onPresence = () => {}, timingVersion = 1, WebSocketImpl = WebSocket }) {
    this.api = api;
    this.user = user;
    this.onState = onState;
    this.onTiming = onTiming;
    this.onPresence = onPresence;
    this.timingVersion = timingVersion === 2 ? 2 : 1;
    this.WebSocketImpl = WebSocketImpl;
    this.waiters = [];
    this.abort = new AbortController();
    this.closed = false;
    this.busy = false;
  }
  async open(systemId) {
    if (this.closed || this.opening || this.session) throw new Error("BUSY");
    this.opening = true;
    try {
      return await this.openSession(systemId);
    } catch (error) {
      this.close();
      throw this.failure || error;
    } finally {
      this.opening = false;
    }
  }
  requireOpen() {
    if (!this.closed) return;
    eraseManagerSession(this.session);
    this.session = null;
    this.key = null;
    throw this.failure || new Error("CANCELLED");
  }
  async openSession(systemId) {
    this.onState("waiting");
    // A fresh key per session (F5); the old stored per-account key is removed.
    forgetStoredManagerKeys();
    this.key = await managerSessionKey();
    this.requireOpen();
    this.sessionId = randomHex(8);
    this.identity = await this.api(
      `/gates/${encodeURIComponent(systemId)}/identity`,
    );
    this.requireOpen();
    // Advisory only: a gate without recent polls is told apart from a slow
    // one at once, while the demand below still waits for it.
    void this.api(`/gates/${encodeURIComponent(systemId)}/presence`).then(
      (presence) => {
        if (!this.closed && presence?.communicating === false) this.onPresence(presence);
      },
      () => {},
    );
    const clientPublicKey = bytesHex(
      await crypto.subtle.exportKey("raw", this.key.publicKey),
    );
    this.requireOpen();
    const requestedAt = Date.now();
    this.creation = this.api("/connection-requests", "POST", {
      systemId,
      clientPublicKey,
      sessionId: this.sessionId,
      ...(this.timingVersion === 2 ? { timingVersion: 2 } : {}),
    });
    const request = await this.creation;
    this.requestId = request.requestId;
    if (this.closed) {
      await this.cancelDemand();
      this.requireOpen();
    }
    this.demandTiming = managerDemandTiming(request, this.timingVersion, requestedAt);
    this.onTiming(this.demandTiming);
    const shortenDeadline = (expiresAt) => {
      clearTimeout(this.initialDeadline);
      this.initialDeadline = setTimeout(() => this.fail(new Error("NO_COMMUNICATION")), Math.max(0, expiresAt - Date.now()));
    };
    let end = this.demandTiming.expiresAt;
    shortenDeadline(end);
    let state;
    while (!this.closed && Date.now() < end) {
      state = await this.api(`/connection-requests/${this.requestId}`);
      this.requireOpen();
      if (state.timingVersion !== undefined || state.expiresAt !== undefined) {
        const actual = managerDemandTiming(state, this.timingVersion, requestedAt);
        if (actual.timingVersion !== this.demandTiming.timingVersion) throw new Error("INVALID_CONNECTION_TIMING");
        if (actual.expiresAt < end) { end = actual.expiresAt; shortenDeadline(end); }
      }
      if (Date.now() >= end) throw new Error("NO_COMMUNICATION");
      if (state.state === "ready" && state.nonce && state.clientTicket) break;
      await sleep(Math.min(1500, Math.max(0, end - Date.now())), this.abort.signal);
    }
    if (this.closed || state?.state !== "ready")
      throw new Error("NO_COMMUNICATION");
    const url = new URL(state.relayUrl);
    url.pathname = "/v1/manager/client";
    if (
      url.protocol !== "wss:" &&
      !(
        url.protocol === "ws:" &&
        ["localhost", "127.0.0.1"].includes(url.hostname)
      )
    )
      throw new Error("INVALID_RELAY");
    this.onState("connecting");
    this.socket = new this.WebSocketImpl(url.href);
    this.socket.binaryType = "arraybuffer";
    const ready = this.next((v) => v.type === "relay_ready");
    // A socket failure may happen before the open promise settles.
    // Observe rejection immediately; awaiting `ready` below still propagates it.
    void ready.catch(() => {});
    this.socket.onmessage = (event) => {
      if (typeof event.data !== "string") {
        this.onBulk?.(new Uint8Array(event.data));
        return;
      }
      let value;
      try {
        value = JSON.parse(event.data);
      } catch {
        this.fail(new Error("INVALID_FRAME"));
        return;
      }
      if (value.type === "manager_challenge") {
        void this.renew(value.nonce).catch((error) => this.fail(error));
        return;
      }
      const index = this.waiters.findIndex((v) => v.match(value));
      if (index >= 0) {
        const [waiter] = this.waiters.splice(index, 1);
        clearTimeout(waiter.timer);
        waiter.resolve(value);
      }
    };
    this.socket.onclose = () => this.fail(new Error("DISCONNECTED"));
    this.socket.onerror = () => this.fail(new Error("CONNECTION_FAILED"));
    await new Promise((resolve, reject) => {
      const finish = (error) => {
        clearTimeout(timer);
        this.abort.signal.removeEventListener("abort", aborted);
        error ? reject(error) : resolve();
      };
      const aborted = () => finish(this.failure || new Error("CANCELLED"));
      const timer = setTimeout(() => finish(new Error("CONNECTION_TIMEOUT")), 10000);
      this.abort.signal.addEventListener("abort", aborted, { once: true });
      this.socket.onopen = () => finish();
      this.socket.addEventListener(
        "error",
        () => {
          finish(new Error("CONNECTION_FAILED"));
        },
        { once: true },
      );
    });
    this.requireOpen();
    this.socket.send(
      JSON.stringify({
        type: "client_auth",
        requestId: this.requestId,
        ticket: state.clientTicket,
      }),
    );
    await ready;
    this.requireOpen();
    const grant = await this.authorize(state.nonce);
    const handshake = await managerHandshake({
      identity: this.identity,
      keyPair: this.key,
      sessionId: this.sessionId,
      grant,
    });
    this.requireOpen();
    const response = this.next((v) =>
      ["device_hello", "hello_error", "server_busy"].includes(v.type),
    );
    this.socket.send(JSON.stringify(handshake.hello));
    this.session = await completeManagerHandshake(
      handshake.state,
      await response,
    );
    this.requireOpen();
    clearTimeout(this.initialDeadline);
    this.onState("active");
    this.capabilities = await this.command("ADMIN_GET_CAPABILITIES", {
      clientAdminVersions: [1],
      clientBulkVersions: [1],
    });
    this.requireOpen();
    this.startHeartbeat();
    this.sessionDeadline = Date.now() + 280000;
    this.maximum = setTimeout(
      () => this.fail(new Error("SECURE_SESSION_EXPIRED")),
      280000,
    );
    return this.capabilities;
  }
  remainingSessionMs() {
    return this.closed || !this.session ? 0 : Math.max(0, (this.sessionDeadline ?? 0) - Date.now());
  }
  startHeartbeat() {
    clearInterval(this.heartbeat);
    this.heartbeat = setInterval(() => {
      // No bulk packets are in flight while a human approves the validated
      // import. Keep the existing 30-second secure session alive in that gap.
      if (!this.busy && (!this.transfer || this.importAwaitingConfirmation))
        void this.command("ADMIN_PING", {}).catch((error) => {
          // Background timer delays can outlive the controller's freshness
          // window. Renew an idle read-only channel; never replay a transfer
          // or hide integrity/authorization/storage errors behind a retry.
          this.fail(error?.message === "RESPONSE_TIMEOUT" && !this.transfer
            ? new Error("SECURE_SESSION_EXPIRED") : error);
        });
    }, 10000);
  }
  next(match, timeout = 15000) {
    if (this.closed) return Promise.reject(new Error("CANCELLED"));
    return new Promise((resolve, reject) => {
      const waiter = {
        match,
        resolve,
        reject,
        timer: setTimeout(() => {
          this.waiters = this.waiters.filter((v) => v !== waiter);
          reject(new Error("RESPONSE_TIMEOUT"));
        }, timeout),
      };
      this.waiters.push(waiter);
    });
  }
  async authorize(nonce) {
    if (!/^[a-f0-9]{64}$/.test(nonce)) throw new Error("INVALID_NONCE");
    const grant = await this.api(
      `/connection-requests/${this.requestId}/grants`,
      "POST",
      { nonce },
    );
    this.requireOpen();
    const response = this.next((v) => v.type === "manager_authorized");
    this.socket.send(JSON.stringify({ type: "manager_authorize", ...grant }));
    await response;
    return grant;
  }
  async renew(nonce) {
    if (this.closed) return;
    // F13: a challenge that arrives during a renewal is answered right after
    // it with the newest nonce (the gate rotates it), instead of being lost.
    if (this.renewing) {
      this.pendingNonce = nonce;
      return;
    }
    this.renewing = true;
    try {
      let next = nonce;
      while (next && !this.closed) {
        this.pendingNonce = null;
        await this.authorize(next);
        next = this.pendingNonce;
      }
    } finally {
      this.renewing = false;
      this.pendingNonce = null;
    }
  }
  // `options.tz` (minutes east of UTC) replaces the gate's own time zone for
  // this one command: the System clock card uses it to move the gate to the
  // computer's time zone. Every other command keeps the gate's time zone.
  async command(cmd, payload = {}, timeout = cmd === "ADMIN_LIST_HISTORY" ? 35000 : 15000, options = {}) {
    if (this.closed || !this.session) throw new Error("DISCONNECTED");
    // The idle keep-alive must not turn a user's request into BUSY: wait for
    // the ping to finish. A user command in flight still refuses a second one.
    // The same goes for a background read, which itself waits its turn.
    while (this.busy && cmd !== "ADMIN_PING" &&
      (options.background || this.pendingBackground || this.pendingCommand === "ADMIN_PING")) {
      await this.inflight;
      if (this.closed || !this.session) throw new Error("DISCONNECTED");
    }
    if (this.busy) throw new Error("BUSY");
    this.busy = true;
    if (this.transfer && !(cmd === "ADMIN_PING" && this.importAwaitingConfirmation) && !/^ADMIN_(IMPORT|EXPORT|FOTA)_/.test(cmd)) {
      this.busy = false;
      throw new Error("BUSY");
    }
    this.pendingCommand = cmd;
    this.pendingBackground = Boolean(options.background);
    let settle;
    this.inflight = new Promise((resolve) => { settle = resolve; });
    try {
      const command = {
        cmd,
        freshnessMs: 15000,
        utc: Math.floor(Date.now() / 1000),
        ...(Number.isInteger(options.tz)
          ? { tz: String(options.tz + 0) }
          : this.timeZoneOffset === undefined
          ? {}
          : { tz: String(this.timeZoneOffset) }),
        admin: { version: 1, requestId: crypto.randomUUID(), payload },
      };
      const text = await encryptManagerCommand(this.session, command);
      if (cmd === "ADMIN_FACTORY_RESET_COMMIT") this.factoryResetExpected = true;
      const response = this.next(
        (v) => v.type === "frame" && v.seq === this.session.seq,
        timeout,
      );
      this.socket.send(text);
      const data = await decryptManagerResponse(this.session, await response);
      if (Number.isInteger(data.clock?.tz)) this.timeZoneOffset = data.clock.tz;
      // The gate clock as it answered, for the System clock card.
      if (typeof data.clock?.set === "boolean" && Number.isSafeInteger(data.clock.utc) && Number.isInteger(data.clock.tz))
        this.lastClock = { set: data.clock.set, utc: data.clock.utc, tz: data.clock.tz, receivedAtMs: Date.now() };
      if (data.cmd !== cmd) throw new Error("RESPONSE_MISMATCH");
      if (data.status !== "OK") {
        if (cmd === "ADMIN_FACTORY_RESET_COMMIT") this.factoryResetExpected = false;
        throw Object.assign(
          new Error(data.admin?.error?.code ?? data.status ?? "COMMAND_FAILED"),
          // The gate sends its reason as a number (WIFIGATE gate messages).
          { code: data.admin?.error?.code, field: data.admin?.error?.field, reason: data.admin?.error?.message, reasonCode: data.admin?.error?.reason, firmwareRefusal: true, command: cmd },
        );
      }
      return data.admin;
    } catch (error) {
      if (["RESPONSE_TIMEOUT", "DISCONNECTED"].includes(error.message))
        this.fail(error);
      throw error;
    } finally {
      this.busy = false;
      this.pendingCommand = null;
      this.pendingBackground = false;
      settle();
    }
  }
  fail(error) {
    if (this.closed) return this.closing;
    this.failure = error;
    const state = error.firmwareRefusal === true &&
      (error.code === "UNAUTHORIZED" || error.message === "UNAUTHORIZED")
      ? "CREDENTIAL_REVOKED" : error.message;
    if (!((this.firmwareRebootExpected || this.factoryResetExpected) && ["DISCONNECTED", "CONNECTION_FAILED", "RESPONSE_TIMEOUT"].includes(error.message))) this.onState(state);
    this.close();
  }
  bulkReceiver() {
    const frames = [];
    let waiting, terminal;
    this.onBulk = (data) => {
      if (waiting) {
        const r = waiting;
        waiting = null;
        r.resolve(data);
      } else if (frames.length < 32) frames.push(data);
      else {
        terminal = new Error("BULK_OVERFLOW");
        this.fail(terminal);
      }
    };
    return {
      next: () => {
        if (terminal) return Promise.reject(terminal);
        if (frames.length) return Promise.resolve(frames.shift());
        if (this.closed) return Promise.reject(new Error("DISCONNECTED"));
        return new Promise((resolve, reject) => {
          const timer = setTimeout(() => {
            waiting = null;
            reject(new Error("BULK_TIMEOUT"));
          }, 15000);
          waiting = {
            resolve: (data) => {
              clearTimeout(timer);
              resolve(data);
            },
            reject: (error) => {
              clearTimeout(timer);
              reject(error);
            },
          };
        });
      },
      close: () => {
        this.onBulk = null;
        terminal = new Error("CANCELLED");
        waiting?.reject(terminal);
        waiting = null;
        frames.length = 0;
      },
    };
  }
  collectionCapacity(collection) {
    if (!["USERS", "ADMINS"].includes(collection))
      throw new Error("INVALID_COLLECTION");
    const value =
      this.capabilities?.data?.limits?.[
        collection === "USERS" ? "maxUsers" : "maxAdmins"
      ];
    if (
      !Number.isInteger(value) ||
      value < 1 ||
      value > (collection === "USERS" ? 5000 : 20)
    )
      throw new Error("INVALID_CAPABILITIES");
    return value;
  }
  async exportCollection(collection, onProgress = () => {}) {
    try {
      return await this.exportCollectionBulk(collection, onProgress);
    } catch (error) {
      // Collections created by invitations have no bulk index; the gate asks
      // for its paged list instead, as the mobile app already does.
      if (!["UNSUPPORTED_COMMAND", "UNSUPPORTED_MTU"].includes(error?.message)) throw error;
      return this.listCollection(collection);
    }
  }
  async listCollection(collection) {
    const capacity = this.collectionCapacity(collection);
    const cmd = collection === "USERS" ? "ADMIN_LIST_USERS" : "ADMIN_LIST_ADMINS";
    const maximum = this.capabilities?.data?.limits?.maxPageItems;
    let limit = Number.isInteger(maximum) && maximum > 0 ? maximum : 20;
    for (let restarts = 0; ; restarts++) {
      const rows = [];
      const seen = new Set();
      let cursor = null;
      try {
        for (;;) {
          const page = (await this.command(cmd, { page: { limit, cursor }, query: "" })).data;
          if (!Array.isArray(page?.items)) throw new Error("INVALID_EXPORT");
          // Large profiles can exhaust the response byte budget before the item limit.
          if (page.items.length) limit = Math.min(limit, page.items.length);
          rows.push(...page.items);
          if (rows.length > capacity) throw new Error("INVALID_EXPORT");
          cursor = page.page?.hasMore ? page.page.nextCursor : null;
          if (page.page?.hasMore && (!cursor || seen.has(cursor))) throw new Error("INVALID_EXPORT");
          if (!cursor) {
            // No digest covers a paged read; callers must not claim one.
            rows.paged = true;
            return rows;
          }
          seen.add(cursor);
        }
      } catch (error) {
        // The list changed under the cursor: read it again from page 1.
        if (error?.message !== "STALE_CURSOR" || cursor === null || restarts >= 3) throw error;
      }
    }
  }
  async exportCollectionBulk(collection, onProgress) {
    if (this.transfer) throw new Error("BUSY");
    const capacity = this.collectionCapacity(collection);
    this.transfer = true;
    const receiver = this.bulkReceiver();
    let id;
    try {
      const begin = (
        await this.command("ADMIN_EXPORT_BEGIN", { collection }, 60000)
      ).data;
      id = begin.transferId;
      if (
        !Number.isInteger(id) ||
        id < 1 ||
        !Number.isInteger(begin.recordCount) ||
        begin.recordCount < 0 ||
        begin.recordCount > capacity
      )
        throw new Error("INVALID_EXPORT");
      const parts = [];
      let received = 0,
        lastSeq = 0;
      const ack = async () =>
        this.socket.send(
          await managerClientBulkFrame(this.session, {
            type: 2,
            transferId: id,
            byteOffset: received,
            flagsOrValue: 1,
          }),
        );
      if (begin.recordCount) {
        await ack();
        for (;;) {
          const f = await decryptManagerBulk(
            this.session,
            await receiver.next(),
          );
          if (
            f.type !== 1 ||
            f.transferId !== id ||
            f.packetSeq <= lastSeq ||
            f.byteOffset !== received ||
            received + f.plaintext.length > begin.recordCount * 1024
          )
            throw new Error("INVALID_EXPORT");
          lastSeq = f.packetSeq;
          parts.push(f.plaintext);
          received += f.plaintext.length;
          onProgress(received);
          await ack();
          if (f.flagsOrValue & 1) break;
        }
      }
      const result = (
        await this.command("ADMIN_EXPORT_FINISH", { transferId: id }, 60000)
      ).data;
      id = null;
      const bytes = new Uint8Array(received);
      let at = 0;
      for (const part of parts) {
        bytes.set(part, at);
        at += part.length;
      }
      if (
        result.byteCount !== bytes.length ||
        result.recordCount !== begin.recordCount ||
        result.sha256 !== bytesHex(await sha(bytes))
      )
        throw new Error("EXPORT_DIGEST_MISMATCH");
      return new TextDecoder("utf-8", { fatal: true })
        .decode(bytes)
        .split("\n")
        .filter(Boolean)
        .map((row) => JSON.parse(row));
    } finally {
      if (id && !this.closed)
        await this.command("ADMIN_EXPORT_ABORT", { transferId: id }).catch(
          () => {},
        );
      receiver.close();
      this.transfer = false;
    }
  }
  async beginPreparedImport(payload) {
    const deadline = Date.now() + 90000;
    for (;;) {
      if (this.closed) throw new Error("DISCONNECTED");
      try {
        return await this.command("ADMIN_IMPORT_BEGIN", payload, 120000);
      } catch (error) {
        // A confirmed cleanup refusal has not created a transfer. Only this
        // controller response permits retry; never replay a timed-out BEGIN,
        // another BUSY reason, validation, COMMIT or any access mutation.
        if (!error.firmwareRefusal || error.code !== "BUSY" || error.field !== "cleanup") throw error;
        if (Date.now() >= deadline) throw new Error("IMPORT_PREPARATION_TIMEOUT");
        await new Promise(resolve => setTimeout(resolve, 500));
      }
    }
  }
  async importCollection(
    collection,
    mode,
    rows,
    expectedRevision,
    confirmCommit,
    onProgress = () => {},
  ) {
    if (this.transfer) throw new Error("BUSY");
    const capacity = this.collectionCapacity(collection);
    if (!rows.length || rows.length > capacity)
      throw new Error("INVALID_IMPORT");
    this.transfer = true;
    const data = new TextEncoder().encode(
      rows.map((r) => JSON.stringify(r) + "\n").join(""),
    );
    if (data.length > capacity * 1024) {
      this.transfer = false;
      throw new Error("IMPORT_TOO_LARGE");
    }
    const receiver = this.bulkReceiver();
    let id;
    try {
      const begin = (
        await this.beginPreparedImport(
          {
            collection,
            mode,
            schemaVersion: 2,
            recordCount: rows.length,
            byteCount: data.length,
            sha256: bytesHex(await sha(data)),
            expectedRevision,
          },
        )
      ).data;
      id = begin.transferId;
      let offset = begin.acceptedOffset,
        receiveSeq = 0,
        credits = begin.credits;
      const size = Math.min(476, begin.maxPacketBytes);
      if (
        !Number.isInteger(id) ||
        id < 1 ||
        !Number.isInteger(offset) ||
        offset !== 0 ||
        !Number.isInteger(size) ||
        size < 1 ||
        !Number.isInteger(credits) ||
        credits < 1 ||
        credits > 20
      )
        throw new Error("INVALID_IMPORT");
      let sent = offset,
        inFlight = [];
      while (offset < data.length) {
        while (inFlight.length < credits && sent < data.length) {
          const end = Math.min(data.length, sent + size);
          this.socket.send(
            await managerClientBulkFrame(this.session, {
              type: 1,
              transferId: id,
              byteOffset: sent,
              flagsOrValue: end === data.length ? 1 : 0,
              plaintext: data.slice(sent, end),
            }),
          );
          sent = end;
          inFlight.push(end);
        }
        const f = await decryptManagerBulk(this.session, await receiver.next());
        if (
          f.transferId !== id ||
          f.packetSeq <= receiveSeq ||
          ![2, 3].includes(f.type) ||
          f.byteOffset < 0 ||
          f.byteOffset > sent ||
          f.flagsOrValue < 1 ||
          f.flagsOrValue > 20
        )
          throw new Error("INVALID_IMPORT_ACK");
        receiveSeq = f.packetSeq;
        if (f.type === 3) {
          if (f.flagsOrValue !== 1) throw new Error("IMPORT_REJECTED");
          offset = f.byteOffset;
          sent = offset;
          inFlight = [];
          credits = 1;
          continue;
        }
        if (f.byteOffset < offset) throw new Error("INVALID_IMPORT_ACK");
        offset = f.byteOffset;
        inFlight = inFlight.filter((end) => end > offset);
        credits = f.flagsOrValue;
        onProgress(offset, data.length);
      }
      const digest = bytesHex(await sha(data));
      let validation;
      do {
        validation = (
          await this.command(
            "ADMIN_IMPORT_VALIDATE",
            { transferId: id, sha256: digest },
            120000,
          )
        ).data;
        if (validation.pending) await sleep(100, this.abort.signal);
      } while (validation.pending);
      if (!validation.valid || validation.rejected)
        throw new Error("IMPORT_REJECTED");
      let confirmed;
      try {
        this.importAwaitingConfirmation = true;
        confirmed = await confirmCommit(validation);
      } finally {
        this.importAwaitingConfirmation = false;
      }
      if (!confirmed) return { cancelled: true };
      const result = (
        await this.command(
          "ADMIN_IMPORT_COMMIT",
          { transferId: id, sha256: digest, expectedRevision },
          120000,
        )
      ).data;
      id = null;
      return result;
    } finally {
      if (id && !this.closed)
        await this.command(
          "ADMIN_IMPORT_ABORT",
          { transferId: id },
          60000,
        ).catch(() => {});
      receiver.close();
      this.transfer = false;
      data.fill(0);
    }
  }
  async updateFirmware(prepared, onProgress = () => {}) {
    if(this.transfer)throw new Error("BUSY");
    const {bytes,beginPayload}=prepared;
    if(!(bytes instanceof Uint8Array)||bytes.length<9||bytes.length>3*1024*1024+32776)throw new Error("INVALID_FIRMWARE_PACKAGE");
    this.transfer=true;const receiver=this.bulkReceiver();let id,finished=false;
    try {
      const begin=(await this.command("ADMIN_FOTA_BEGIN",beginPayload,120000)).data;id=begin.transferId;
      let offset=begin.acceptedOffset,credits=begin.credits,receivedSeq=0;
      const size=Math.min(476,begin.maxPacketBytes);
      if(!Number.isInteger(id)||id<1||!Number.isInteger(offset)||offset<0||offset>bytes.length||!Number.isInteger(size)||size<1||!Number.isInteger(credits)||credits<1||credits>32)throw new Error("INVALID_FOTA_RESPONSE");
      let sent=offset,inFlight=[];
      while(offset<bytes.length){
        while(inFlight.length<Math.min(8,credits)&&sent<bytes.length){
          const end=Math.min(bytes.length,sent+size);
          this.requireOpen();this.socket.send(await managerClientBulkFrame(this.session,{type:1,transferId:id,byteOffset:sent,flagsOrValue:end===bytes.length?1:0,plaintext:bytes.slice(sent,end)}));
          sent=end;inFlight.push(end);
        }
        const f=await decryptManagerBulk(this.session,await receiver.next());
        if(f.transferId!==id||f.packetSeq<=receivedSeq||![2,3].includes(f.type)||f.byteOffset<0||f.byteOffset>sent||f.flagsOrValue<1||f.flagsOrValue>32)throw new Error("INVALID_FOTA_ACK");
        receivedSeq=f.packetSeq;
        if(f.type===3){if(f.flagsOrValue!==1)throw new Error("FOTA_REJECTED");offset=sent=f.byteOffset;inFlight=[];credits=1;continue;}
        if(f.byteOffset<offset)throw new Error("INVALID_FOTA_ACK");
        offset=f.byteOffset;inFlight=inFlight.filter(end=>end>offset);credits=f.flagsOrValue;onProgress(offset,bytes.length);
      }
      const verified=(await this.command("ADMIN_FOTA_STATUS",{transferId:id,manifestSha256:beginPayload.manifestSha256},120000)).data;
      if(verified.state!=="READY"||verified.verifiedOffset!==bytes.length)throw new Error("FOTA_NOT_VERIFIED");
      this.firmwareRebootExpected=true;
      try {
        const result=await this.command("ADMIN_FOTA_FINISH",{transferId:id,manifestSha256:beginPayload.manifestSha256},120000);
        if(result.data?.verified!==true||result.data.targetVersion!==beginPayload.version)throw new Error("FOTA_NOT_VERIFIED");
        finished=true;return result;
      } catch(error) {
        // A reboot can close the socket before FINISH's ACK arrives. Never
        // resend FINISH: reconnect and verify the installed version instead.
        if(error.firmwareRefusal||!["DISCONNECTED","CONNECTION_FAILED","RESPONSE_TIMEOUT"].includes(this.failure?.message??error.message))throw error;
        finished=true;return {data:{rebootUnconfirmed:true}};
      } finally {this.firmwareRebootExpected=false;}
    } finally {
      // Interrupted transfers remain resumable for this same authenticated
      // owner. Never erase a verified checkpoint merely because a tab closed.
      receiver.close();this.transfer=false;bytes.fill(0);
      if(finished)this.close();
    }
  }
  close() {
    if (this.closed) return this.closing;
    this.closed = true;
    this.abort.abort();
    clearInterval(this.heartbeat);
    clearTimeout(this.maximum);
    clearTimeout(this.initialDeadline);
    for (const w of this.waiters) {
      clearTimeout(w.timer);
      w.reject(new Error("CANCELLED"));
    }
    this.waiters = [];
    this.socket?.close();
    eraseManagerSession(this.session);
    this.session = null;
    this.key = null;
    if (this.requestId) this.closing = this.cancelDemand();
    else if (this.creation) this.closing = this.creation.then(request => {
      this.requestId = request.requestId;
      return this.cancelDemand();
    }).catch(() => {});
    return this.closing;
  }
  cancelDemand() {
    if (this.requestId && !this.cancellingDemand) this.cancellingDemand = this.api(
      `/connection-requests/${this.requestId}/cancel`, "POST", {},
    ).catch(() => {});
    return this.cancellingDemand;
  }
}
