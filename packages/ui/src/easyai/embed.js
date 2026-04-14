// EASYAI-PATCH: Flowise UI is always served under the /flowise/ prefix when
// embedded inside easy-ai. We hardcode the prefix instead of sniffing
// window.location so server-side render, asset loading, and Router basename all
// agree regardless of how the page is reached.

export const FLOWISE_EMBED_PREFIX = '/flowise'

export function getEmbedPrefix() {
    return FLOWISE_EMBED_PREFIX
}

export function isEmbedMode() {
    return true
}
