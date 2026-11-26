import { useTranslation } from 'react-i18next'
import { SkeletonLine } from '../../components/ui/Skeleton'

/*
 * Loading shapes for the Discipline portal's own cards. Each is the card's real
 * markup with bars where its data goes and its fixed words left in place, inside
 * the grid the real cards use, so the placeholder is the layout that is coming.
 */

function Announce({ label }) {
    const { t } = useTranslation()
    return <span className="sr-only" role="status" aria-live="polite">{label || t('common.loading')}</span>
}

const range = n => Array.from({ length: n }, (_, i) => i)

/** `.staff-card` (activities, staff): avatar, name over role, meta, actions. */
export function StaffCardsSkeleton({ count = 6, label, actions = true }) {
    const { t } = useTranslation()
    return (
        <>
            <Announce label={label} />
            <div className="staff-cards-grid" aria-hidden="true">
                {range(count).map(i => (
                    <div key={i} className="staff-card">
                        <div className="staff-card-top">
                            <div className="staff-card-avatar"><span className="skel skel-fill" /></div>
                            <div>
                                <div className="staff-card-name"><SkeletonLine width={`${7 + (i % 3) * 2}rem`} /></div>
                                <div className="staff-card-role"><SkeletonLine width="9rem" /></div>
                            </div>
                        </div>
                        <div className="staff-card-meta"><span><SkeletonLine width="6rem" /></span><span><SkeletonLine width="5rem" /></span></div>
                        {actions && (
                            <div className="staff-card-actions">
                                <span className="btn btn-primary btn-sm">{t('common.edit')}</span>
                            </div>
                        )}
                    </div>
                ))}
            </div>
        </>
    )
}

/** `.disc-club-card` for clubs: icon, name over category, meta, capacity bar. */
export function ClubCardsSkeleton({ count = 6, label }) {
    return (
        <>
            <Announce label={label} />
            <div className="disc-club-grid" aria-hidden="true">
                {range(count).map(i => (
                    <article key={i} className="disc-club-card">
                        <header className="disc-club-card-top">
                            <div className="disc-activity-icon"><span className="skel skel-fill" /></div>
                            <div className="disc-club-card-head">
                                <h3 className="disc-club-card-name"><SkeletonLine width={`${6 + (i % 3) * 2}rem`} /></h3>
                                <p className="disc-club-card-cat"><SkeletonLine width="4rem" /></p>
                            </div>
                        </header>
                        <div className="disc-club-card-meta"><span><SkeletonLine width="7rem" /></span><span><SkeletonLine width="5rem" /></span></div>
                        <div className="disc-club-card-capacity">
                            <div className="disc-club-card-capacity-label"><SkeletonLine width="5rem" /></div>
                            <div className="disc-club-card-bar"><span className="disc-club-card-bar-fill" style={{ width: '0%' }} /></div>
                        </div>
                    </article>
                ))}
            </div>
        </>
    )
}

/** `.disc-club-card` as a prefect: avatar, name over role, id and date. */
export function PrefectCardsSkeleton({ count = 3, label }) {
    return (
        <>
            <Announce label={label} />
            <div className="disc-club-grid" aria-hidden="true">
                {range(count).map(i => (
                    <article key={i} className="disc-club-card">
                        <header className="disc-club-card-top">
                            <div className="staff-card-avatar"><span className="skel skel-fill" /></div>
                            <div className="disc-club-card-head">
                                <h3 className="disc-club-card-name"><SkeletonLine width={`${7 + (i % 2) * 2}rem`} /></h3>
                                <p className="disc-club-card-cat"><SkeletonLine width="6rem" /></p>
                            </div>
                        </header>
                        <div className="disc-club-card-meta"><span><SkeletonLine width="5rem" /></span><span><SkeletonLine width="7rem" /></span></div>
                    </article>
                ))}
            </div>
        </>
    )
}
