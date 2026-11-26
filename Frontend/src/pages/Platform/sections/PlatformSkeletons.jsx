import { useTranslation } from 'react-i18next'
import { SkeletonLine } from '../../../components/ui/Skeleton'

function Announce() {
    const { t } = useTranslation()
    return <span className="sr-only" role="status" aria-live="polite">{t('common.loading')}</span>
}

/**
 * The console's label-over-value grid (`.pf-grid` of `.pf-field-label` /
 * `.pf-field-value`) with bars for the values: the school overview and the
 * ticket's school context both open on this shape.
 */
export function PfGridSkeleton({ fields = 6, callout = false }) {
    const grid = (
        <div className="pf-grid" aria-hidden="true">
            {Array.from({ length: fields }, (_, i) => (
                <div key={i}>
                    <span className="pf-field-label"><SkeletonLine width="50%" /></span>
                    <span className="pf-field-value"><SkeletonLine width={`${55 + (i % 3) * 15}%`} /></span>
                </div>
            ))}
        </div>
    )
    return (
        <>
            <Announce />
            {callout ? <div className="pf-callout pf-mb">{grid}</div> : <div className="pf-mb">{grid}</div>}
        </>
    )
}

/** The ticket queue's rows: subject and status chip over a sub-line. */
export function TicketRowsSkeleton({ rows = 4 }) {
    return (
        <>
            <Announce />
            {Array.from({ length: rows }, (_, i) => (
                <div key={i} className="platform-ticket-row" aria-hidden="true">
                    <div className="platform-ticket-row-top">
                        <span className="platform-strong"><SkeletonLine width={`${45 + (i % 3) * 12}%`} /></span>
                        <span className="platform-chip"><SkeletonLine width="3rem" /></span>
                    </div>
                    <div className="platform-ticket-row-sub"><SkeletonLine width="60%" /></div>
                </div>
            ))}
        </>
    )
}
