import { useEffect, useState } from 'react'
import { getSchoolIdentity } from '../api/discovery'
import { readHint, writeHint } from './libraryFeatureCache'

const HINT_KEY = 'imboni_school_identity'

/**
 * The school behind the current hostname, for branding pages shown before login.
 *
 * Fails soft on purpose. If the request errors -- offline, backend restarting,
 * an old deployment without the endpoint -- the caller renders unbranded rather
 * than blocking or showing an error. Nobody should be unable to sign in because
 * a decorative school name could not be fetched.
 *
 * Returns { school, loading }, where `school` is null on the bare domain and on
 * any failure.
 */
export function useSchoolIdentity() {
    // Seeded from the last answer for this host. The login card used to grow a
    // school-name block once the lookup landed, pushing the whole form down
    // mid-load (a layout shift on every visit to /login). `loading` still
    // reports the live request, so anything that DECIDES on the answer (Start's
    // redirect) waits for it exactly as before; only the drawing starts early.
    const [school, setSchool] = useState(() => readHint(HINT_KEY))
    const [loading, setLoading] = useState(true)

    useEffect(() => {
        let alive = true

        getSchoolIdentity()
            .then(data => {
                if (!alive) return
                // The endpoint answers `{name: null}` on the bare domain; treat
                // that the same as no school rather than rendering an empty name.
                const found = data && data.name ? data : null
                writeHint(HINT_KEY, found)
                setSchool(found)
            })
            .catch(() => {
                if (alive) setSchool(null)
            })
            .finally(() => {
                if (alive) setLoading(false)
            })

        return () => { alive = false }
    }, [])

    return { school, loading }
}
