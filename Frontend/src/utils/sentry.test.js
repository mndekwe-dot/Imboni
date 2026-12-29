import { expect, it } from 'vitest'
import { sanitizeEvent } from './sentry'

it('keeps error types and removes private request and navigation details', () => {
    const result = sanitizeEvent({
        request: { url: '/reset/private-example', headers: { Authorization: 'private-example' } },
        user: { email: 'private-example' },
        breadcrumbs: [{ message: 'private-example' }],
        exception: { values: [{ type: 'TypeError', value: 'private-example' }] },
        spans: [{ op: 'http', description: 'private-example', data: { url: 'private-example' } }],
    })
    expect(JSON.stringify(result)).not.toContain('private-example')
    expect(result.exception.values[0].type).toBe('TypeError')
})
