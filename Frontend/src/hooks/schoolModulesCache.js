/**
 * The session's answer to "which switchable parts of Imboni does this school have on?".
 *
 * A leaf module with no imports beyond the hint helpers in libraryFeatureCache.js
 * (itself import-free), so the test setup can clear it without pulling the API
 * client into the module graph early.
 * Cleared on sign-out: the next person on a shared machine may belong to a
 * school with different modules switched off.
 */
import { readHint, writeHint } from './libraryFeatureCache'

let modules = null

export const getModulesCache = () => modules

export function setModulesCache(value) {
    modules = value
    writeHint(HINT_KEY, value)
}

export function resetSchoolModulesCache() {
    modules = null
}

/* Last known answer for the sidebar only, so a school with Matron or Boarding
   switched off does not see those links drawn and then pulled out on every
   load. See the note on getLibraryNavHint. */
const HINT_KEY = 'imboni_nav_hint_modules'

export function getModulesNavHint() {
    const hint = readHint(HINT_KEY)
    return hint && typeof hint === 'object' ? hint : null
}
