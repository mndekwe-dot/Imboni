import { SkeletonLine } from '../ui/Skeleton'
import { asButton } from '../../utils/a11y'
/**
 * ConversationItem — one row in the conversation list panel.
 *
 * Used by every portal's Messages page.
 *
 * Props:
 *   initials       {string}  Avatar letters, e.g. 'GM'
 *   avatarClass    {string}  CSS class for avatar colour, e.g. 'teacher', 'parent'
 *   avatarStyle    {object}  Optional inline style override (e.g. custom background)
 *   name           {string}  Contact display name
 *   typeTag        {string}  Badge label, e.g. 'Teacher', 'Parent' (omit to hide)
 *   typeClass      {string}  CSS class for the badge colour
 *   time           {string}  Timestamp string, e.g. '10 min', 'Yesterday'
 *   preview        {string}  Message snippet
 *   isUnread       {boolean} Highlights the row and shows an unread dot
 *   isActive       {boolean} Shows the selected/open state
 *   isOnline       {boolean} Shows a green presence indicator on the avatar
 */
export function ConversationItem({
    initials,
    avatarClass = '',
    avatarStyle,
    name,
    typeTag,
    typeClass = '',
    time,
    preview,
    isUnread = false,
    isActive = false,
    isOnline = false,
    onClick,
}) {
    return (
        <div className={`conv-item${isActive ? ' active' : ''}${isUnread ? ' unread' : ''}`} {...asButton(onClick)}>
            <div
                className={`conv-avatar has-presence ${avatarClass}`}
                style={avatarStyle || undefined}
            >
                {initials}
                {isOnline && (
                    <span className="presence-dot" />
                )}
            </div>
            <div className="conv-body">
                {/* The name owns the top row. The role tag sits with the preview:
                    it repeats on nearly every conversation, so giving it fixed width
                    up here meant the one field that identifies the row was the only
                    one that truncated. */}
                <div className="conv-top">
                    <span className="conv-name">{name}</span>
                    <span className="conv-time">{time}</span>
                </div>
                <div className="conv-bottom">
                    {typeTag && (
                        <span className={`conv-type-tag ${typeClass}`}>{typeTag}</span>
                    )}
                    <span className="conv-preview">{preview}</span>
                    {isUnread && <span className="unread-dot"></span>}
                </div>
            </div>
        </div>
    )
}

/**
 * The conversation list while it loads: the real `.conv-item` -- avatar, name
 * and time over the preview -- with bars for the words.
 */
export function ConversationListSkeleton({ count = 5, label }) {
    return (
        <>
            <span className="sr-only" role="status" aria-live="polite">{label}</span>
            {Array.from({ length: count }, (_, i) => (
                <div key={i} className="conv-item" aria-hidden="true">
                    <div className="conv-avatar"><span className="skel skel-fill" /></div>
                    <div className="conv-body">
                        <div className="conv-top">
                            <span className="conv-name"><SkeletonLine width={`${6 + (i % 3) * 2}rem`} /></span>
                            <span className="conv-time"><SkeletonLine width="2.5rem" /></span>
                        </div>
                        <div className="conv-bottom"><span className="conv-preview"><SkeletonLine width="80%" /></span></div>
                    </div>
                </div>
            ))}
        </>
    )
}
