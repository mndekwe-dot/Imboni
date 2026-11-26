import { SkeletonLine } from '../../components/ui/Skeleton'
import { useTranslation } from 'react-i18next'

/**
 * The catalogue's book grid while it loads: the real `.lib-book-grid` and
 * `.lib-book-card` markup (spine, title, author, shelf badge, stock line) with
 * bars where the words go, so each placeholder is the size and position of the
 * card that replaces it. Used by the librarian's catalogue and the student's.
 */
export function BookGridSkeleton({ count = 6 }) {
    const { t } = useTranslation()
    return (
        <>
            <span className="sr-only" role="status" aria-live="polite">{t('common.loading')}</span>
            <div className="lib-book-grid" aria-hidden="true">
                {Array.from({ length: count }, (_, i) => (
                    <article key={i} className="lib-book-card">
                        <div className="lib-book-open lib-book-static">
                            <span className="lib-book-spine"><span className="skel skel-fill" /></span>
                            <span className="lib-book-body">
                                <span className="lib-book-title"><SkeletonLine width={`${65 + (i % 3) * 10}%`} /></span>
                                <span className="lib-book-author"><SkeletonLine width="45%" /></span>
                                <span className="lib-book-meta"><span className="badge"><SkeletonLine width="3.5rem" /></span></span>
                            </span>
                        </div>
                        <div className="lib-book-stock"><SkeletonLine width="6rem" /></div>
                    </article>
                ))}
            </div>
        </>
    )
}
