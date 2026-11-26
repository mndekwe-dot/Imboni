import { SkeletonLine } from '../ui/Skeleton'
import { asButton } from '../../utils/a11y'
export function AnnouncementItem({
    type = 'general',
    icon = 'campaign',
    title,
    date,
    body,
    author,
    audience,
    isUnread = false,
    onClick,
}) {
    const badgeLabel = type.charAt(0).toUpperCase() + type.slice(1)
    const itemClass = `ann-item ${type}${isUnread ? ' unread' : ' read-item'}`
        + (onClick ? ' is-clickable' : '')

    return (
        <div className={itemClass} {...asButton(onClick)}>
            <div className="ann-item-top">
                <div className={`ann-item-icon ${type}`}>
                    <span className="material-symbols-rounded" aria-hidden="true">{icon}</span>
                </div>
                <div className="ann-item-head">
                    <div className="ann-item-title">{title}</div>
                    <div className="ann-item-meta">
                        <span className={`ann-type-badge ${type}`}>{badgeLabel}</span>
                        <span className="ann-dot"></span>
                        <span>{date}</span>
                        {audience && <><span className="ann-dot"></span><span>{audience}</span></>}
                        {isUnread && <span className="ann-new-dot"></span>}
                    </div>
                </div>
            </div>
            <div className="ann-item-body">{body}</div>
            <div className="ann-item-footer">
                {author
                    ? <span className="ann-item-author">
                        <span className="material-symbols-rounded" aria-hidden="true">person</span>{author}
                      </span>
                    : <span />
                }
                <button
                    className="ann-read-btn"
                    onClick={e => e.stopPropagation()}
                >
                    {isUnread ? 'Mark Read' : '✓ Read'}
                </button>
            </div>
        </div>
    )
}

/**
 * The staff announcement list (Discipline, DOS) while it loads: their shared
 * `.ann-item` markup -- author avatar, title over a sub-line, category badge,
 * a two-line excerpt, footer -- with bars for the words, so each placeholder is
 * the size of the item that replaces it.
 */
export function StaffAnnouncementSkeleton({ count = 3, label }) {
    return (
        <>
            <span className="sr-only" role="status" aria-live="polite">{label}</span>
            {Array.from({ length: count }, (_, i) => (
                <div key={i} className="ann-item" aria-hidden="true">
                    <div className="ann-item-header">
                        <div className="ann-avatar"><span className="skel skel-fill" /></div>
                        <div className="ann-item-meta">
                            <div className="ann-item-title"><SkeletonLine width={`${45 + (i % 3) * 12}%`} /></div>
                            <div className="ann-item-sub"><SkeletonLine width="9rem" /></div>
                        </div>
                        <span className="ann-badge"><SkeletonLine width="3.5rem" /></span>
                    </div>
                    <p className="ann-excerpt"><SkeletonLine width="100%" /><br /><SkeletonLine width="70%" /></p>
                    <div className="ann-item-footer"><span className="ann-views"><SkeletonLine width="4rem" /></span></div>
                </div>
            ))}
        </>
    )
}
