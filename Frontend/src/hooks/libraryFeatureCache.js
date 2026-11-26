/**
 * The session's answer to "does this school's plan include the library?".
 *
 * A leaf module with NO imports, for the same reason schoolConfigCache.js is
 * one: the test setup clears it between tests, and importing the hook there
 * would drag `api/library` -- and through it axios -- into the module graph
 * before any test file's `vi.mock` had registered.
 */

let enabled = null

export const getLibraryCache = () => enabled

export function setLibraryCache(value) {
    enabled = value
    writeHint(HINT_KEY, value)
}

/**
 * Forget it.
 *
 * Called on sign-out, because the plan belongs to the school that was signed
 * in: on a shared office machine the next sign-in may be a different school on
 * a different plan, and it must not inherit this answer.
 */
export function resetLibraryFeatureCache() {
    enabled = null
}

/* ── Sidebar hint ───────────────────────────────────────────────────────────
   The last answer this browser saw for this school, kept across reloads.

   The sidebar used to hide the Library link until the server answered, then
   insert it: every link below it dropped 48px on every page load (a layout
   shift on each of the student portal's pages). Starting from the last known
   answer draws the sidebar at its final size straight away; the live answer
   still replaces it when it lands.

   Only the SIDEBAR reads this. Pages keep gating on the live answer, so a
   stale or edited hint can show a link, never open a portal the plan does
   not include. Keyed by host because the school is the subdomain: a shared
   machine signing into another school reads that school's own hint. */
const HINT_KEY = 'imboni_nav_hint_library'

export function getLibraryNavHint() {
    return readHint(HINT_KEY)
}

export function readHint(key) {
    try {
        const raw = localStorage.getItem(`${key}:${location.host}`)
        return raw === null ? null : JSON.parse(raw)
    } catch { return null }
}

export function writeHint(key, value) {
    try { localStorage.setItem(`${key}:${location.host}`, JSON.stringify(value)) }
    catch { /* private mode / quota: the hint is an optimisation, not state */ }
}
