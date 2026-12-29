import { describe, expect, it } from 'vitest'
import { requireApiOrigin } from './requestOrigin'

describe('authenticated API destination', () => {
    const base = 'https://school.example'
    it.each(['/imboni/me/', 'imboni/me/', base + '/imboni/me/'])('allows %s', url => {
        expect(() => requireApiOrigin({ url }, base)).not.toThrow()
    })
    it('supports the same-origin production proxy', () => {
        expect(() => requireApiOrigin({ url: '/imboni/me/', baseURL: '' }, '')).not.toThrow()
    })
    it.each([
        { url: 'https://other.example/' },
        { url: '//other.example/' },
        { url: 'http://school.example/' },
        { url: '/imboni/me/', baseURL: 'https://other.example' },
        { url: 'https://user@school.example/' },
    ])('blocks an untrusted destination %o', config => {
        expect(() => requireApiOrigin(config, base)).toThrow(/blocked/)
    })
})
