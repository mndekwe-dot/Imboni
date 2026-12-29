// Authenticated requests may use the configured API or the same origin
// when the API is served through the web proxy.
export function requireApiOrigin(config, base) {
    const trusted = new URL(base || '/', document.baseURI)
    const configured = new URL(config.baseURL ?? base ?? '/', document.baseURI)
    const target = new URL(config.url ?? '', configured)
    if (!['http:', 'https:'].includes(trusted.protocol) ||
        configured.origin !== trusted.origin || target.origin !== trusted.origin ||
        target.username || target.password) {
        throw new Error('Request blocked outside the configured Imboni API.')
    }
}
