/* HostBridge Boundary Layer: decouples Presentation Core from Standalone Offline HTML vs future Open-Science Host. */
(() => {
  'use strict';

  const HOST_BRIDGE_VERSION = 1;

  const DEFAULT_CAPABILITIES = Object.freeze({
    readResource: true,
    readMedia: true,
    openFilm: false,
    openFile: false,
    openRun: false,
    forkSession: false,
    mutateCatalog: false
  });

  function createStandaloneHostBridge({ data, findMediaScript, decodeGzipBase64 }) {
    const decodedMediaCache = new Map();
    const resources = data?.resources || {};

    function getResourceMeta(id) {
      const r = resources[id];
      if (!r) return null;
      return {
        id: r.id || id,
        path: r.path,
        storagePath: r.storagePath || r.path,
        sha256: r.sha256 || null,
        bytes: r.bytes ?? null,
        mimeType: r.mimeType || 'application/octet-stream',
        role: r.role || 'resource',
        origins: r.origins || []
      };
    }

    function readTextSync(id) {
      const r = resources[id];
      return r && r.text !== undefined ? r.text : null;
    }

    async function readText(id) {
      return readTextSync(id);
    }

    function readBinarySync(id) {
      const r = resources[id];
      if (!r?.base64) return null;
      const bin = atob(r.base64);
      const bytes = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      return bytes;
    }

    async function readBinary(id) {
      return readBinarySync(id);
    }

    function getAssetUrlSync(id) {
      const r = resources[id];
      if (!r) return '';
      if (r.base64) return `data:${r.mimeType || 'application/octet-stream'};base64,${r.base64}`;
      if (r.text !== undefined) return `data:${r.mimeType || 'text/plain'};charset=utf-8,${encodeURIComponent(r.text)}`;
      return '';
    }

    async function getAssetUrl(id) {
      return getAssetUrlSync(id);
    }

    function hasInlineMedia(item) {
      if (!item?.content) return false;
      if (item.content.access === 'embedded-html' && item.content.resourceId) {
        return readTextSync(item.content.resourceId) !== null;
      }
      if (item.content.inlinePlayable && item.content.embeddedMediaId) {
        return Boolean(findMediaScript?.(item.content.embeddedMediaId));
      }
      return false;
    }

    async function loadMediaHtml(item) {
      if (!item?.content) return null;
      if (item.content.access === 'embedded-html' && item.content.resourceId) {
        return readText(item.content.resourceId);
      }
      const mediaId = item.content.embeddedMediaId;
      if (!mediaId) return null;
      if (decodedMediaCache.has(mediaId)) return decodedMediaCache.get(mediaId);
      const script = findMediaScript?.(mediaId);
      if (!script) throw new Error('离线影片载荷未随本构建嵌入');
      const html = await decodeGzipBase64(script.textContent.trim());
      decodedMediaCache.set(mediaId, html);
      return html;
    }

    async function invokeAction(type, payload = {}) {
      return {
        ok: false,
        supported: false,
        action: type,
        payload,
        reason: '当前处于离线独立 HTML 模式；请在 Open-Science 宿主环境中执行原生操作。'
      };
    }

    return {
      version: HOST_BRIDGE_VERSION,
      id: 'standalone-offline',
      capabilities: { ...DEFAULT_CAPABILITIES },
      getData: () => data,
      getResourceMeta,
      readTextSync,
      readText,
      readBinarySync,
      readBinary,
      getAssetUrlSync,
      getAssetUrl,
      hasInlineMedia,
      loadMediaHtml,
      invokeAction
    };
  }

  function resolveHostBridge({ externalHost, fallback }) {
    if (!externalHost || typeof externalHost !== 'object') return fallback;
    const rawCaps = externalHost.capabilities && typeof externalHost.capabilities === 'object' ? externalHost.capabilities : {};
    const capabilities = {
      readResource: Boolean(rawCaps.readResource ?? (typeof externalHost.readText === 'function' || fallback.capabilities.readResource)),
      readMedia: Boolean(rawCaps.readMedia ?? (typeof externalHost.loadMediaHtml === 'function' || fallback.capabilities.readMedia)),
      openFilm: Boolean(rawCaps.openFilm),
      openFile: Boolean(rawCaps.openFile),
      openRun: Boolean(rawCaps.openRun),
      forkSession: Boolean(rawCaps.forkSession),
      mutateCatalog: Boolean(rawCaps.mutateCatalog)
    };

    return {
      version: Number(externalHost.version) || HOST_BRIDGE_VERSION,
      id: String(externalHost.id || 'open-science-host'),
      capabilities,
      getData: typeof externalHost.getData === 'function' ? () => externalHost.getData() : fallback.getData,
      getResourceMeta: typeof externalHost.getResourceMeta === 'function'
        ? id => externalHost.getResourceMeta(id) ?? fallback.getResourceMeta(id)
        : fallback.getResourceMeta,
      readTextSync: typeof externalHost.readTextSync === 'function'
        ? id => externalHost.readTextSync(id)
        : fallback.readTextSync,
      readText: typeof externalHost.readText === 'function'
        ? async id => {
            const val = await externalHost.readText(id);
            return val !== null && val !== undefined ? val : fallback.readText(id);
          }
        : fallback.readText,
      readBinarySync: typeof externalHost.readBinarySync === 'function'
        ? id => externalHost.readBinarySync(id)
        : fallback.readBinarySync,
      readBinary: typeof externalHost.readBinary === 'function'
        ? async id => {
            const bytes = await externalHost.readBinary(id);
            return bytes instanceof Uint8Array ? bytes : (bytes instanceof ArrayBuffer ? new Uint8Array(bytes) : fallback.readBinary(id));
          }
        : fallback.readBinary,
      getAssetUrlSync: typeof externalHost.getAssetUrlSync === 'function'
        ? id => externalHost.getAssetUrlSync(id)
        : fallback.getAssetUrlSync,
      getAssetUrl: typeof externalHost.getAssetUrl === 'function'
        ? async id => {
            const url = await externalHost.getAssetUrl(id);
            return url || fallback.getAssetUrl(id);
          }
        : fallback.getAssetUrl,
      hasInlineMedia: typeof externalHost.hasInlineMedia === 'function'
        ? item => Boolean(externalHost.hasInlineMedia(item))
        : (typeof externalHost.loadMediaHtml === 'function'
            ? item => Boolean(item?.content && ['native-film', 'html-video', 'embedded-html'].includes(item.content.access)) || fallback.hasInlineMedia(item)
            : fallback.hasInlineMedia),
      loadMediaHtml: typeof externalHost.loadMediaHtml === 'function'
        ? async item => {
            const html = await externalHost.loadMediaHtml(item);
            return html !== null && html !== undefined ? html : fallback.loadMediaHtml(item);
          }
        : fallback.loadMediaHtml,
      invokeAction: typeof externalHost.invokeAction === 'function'
        ? async (type, payload = {}) => {
            if (!capabilities[type]) {
              return { ok: false, supported: false, action: type, reason: `宿主未声明支持能力：${type}` };
            }
            const res = await externalHost.invokeAction(type, payload);
            return res && typeof res === 'object' ? { ok: true, supported: true, action: type, ...res } : { ok: true, supported: true, action: type, result: res };
          }
        : fallback.invokeAction
    };
  }

  const api = { HOST_BRIDGE_VERSION, DEFAULT_CAPABILITIES, createStandaloneHostBridge, resolveHostBridge };
  if (typeof window !== 'undefined') window.PresentationHostBridge = api;
  if (typeof globalThis !== 'undefined') globalThis.PresentationHostBridge = api;
})();
