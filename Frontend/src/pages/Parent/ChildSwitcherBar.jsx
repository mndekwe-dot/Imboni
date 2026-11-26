import { useTranslation } from 'react-i18next'
import '../../styles/skeleton.css'

function initials(name = '') {
    return name.split(' ').filter(Boolean).slice(0, 2).map(w => w[0].toUpperCase()).join('')
}

/**
 * The "which child am I looking at" strip under the header on Results,
 * Attendance and Behaviour.
 *
 * It used to appear only once the children had loaded, so it was inserted
 * ABOVE the page and pushed everything down ~60px mid-load -- the biggest
 * layout shift in the parent portal. While `loading`, it now draws itself with
 * one placeholder tab of the real tab's size, so the strip is on screen from
 * the first paint and the content below never moves. A parent with no linked
 * children (the only case where the strip then goes away) sees the "no
 * children" note instead of any content to push.
 */
export function ChildSwitcherBar({ loading, students, activeIdx, onSelect }) {
    const { t } = useTranslation()
    if (!loading && students.length === 0) return null
    return (
        <div className="child-switcher-bar">
            <span className="child-switcher-label">{t('common.viewing')}</span>
            {loading ? (
                <span className="child-tab child-tab-placeholder" aria-hidden="true">
                    <span className="child-tab-avatar skel" />
                    <span className="skel child-tab-placeholder-name" />
                </span>
            ) : students.map((c, i) => (
                <button key={c.id} type="button"
                    className={`child-tab${i === activeIdx ? ' active' : ''}`}
                    aria-pressed={i === activeIdx}
                    onClick={() => onSelect(i)}>
                    <span className="child-tab-avatar">{initials(c.student_name)}</span>
                    <span className="child-tab-name">{c.student_name}</span>
                    <span className="child-tab-grade">&middot; {c.grade}{c.section}</span>
                </button>
            ))}
        </div>
    )
}
