import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, ChevronUp, MessageSquarePlus,
  RotateCw, Search, ShieldCheck, Star, ThumbsDown, ThumbsUp,
} from 'lucide-react';
import { useAuth } from '../AuthContext';
import { apiRequest } from '../auth/api';
import { ReviewForm } from '../commerce/ReviewModal';
import { InteractiveStars, StarDisplay } from '../commerce/StarRating';
import { Skeleton, useToast } from '../components/ui';
import { Failure, Pagination, Price, ProductImage } from './Products';
import { preferred, useCatalogData } from './data';

function formatReviewMonth(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  const month = new Intl.DateTimeFormat('en-US', { month: 'short' }).format(date);
  return `${month}, ${date.getFullYear()}`;
}

export function ReviewCard({ review, showProductLink = false }) {
  const { user } = useAuth();
  const notify = useToast();
  const [helpfulCount, setHelpfulCount] = useState(review.helpfulCount ?? 0);
  const [notHelpfulCount, setNotHelpfulCount] = useState(review.notHelpfulCount ?? 0);
  const [userVote, setUserVote] = useState(review.userVote ?? null);
  const [voting, setVoting] = useState(false);

  useEffect(() => {
    setHelpfulCount(review.helpfulCount ?? 0);
    setNotHelpfulCount(review.notHelpfulCount ?? 0);
    setUserVote(review.userVote ?? null);
  }, [review._id, review.helpfulCount, review.notHelpfulCount, review.userVote]);

  async function castVote(kind) {
    if (voting) return;
    if (!user) {
      notify('Sign in to vote on reviews.', 'warning');
      return;
    }

    const prevHelpful = helpfulCount;
    const prevNotHelpful = notHelpfulCount;
    const prevVote = userVote;
    const nextVote = prevVote === kind ? null : kind;

    let optHelpful = prevHelpful;
    let optNotHelpful = prevNotHelpful;
    if (prevVote === 'helpful') optHelpful = Math.max(0, optHelpful - 1);
    if (prevVote === 'not_helpful') optNotHelpful = Math.max(0, optNotHelpful - 1);
    if (nextVote === 'helpful') optHelpful += 1;
    if (nextVote === 'not_helpful') optNotHelpful += 1;

    setHelpfulCount(optHelpful);
    setNotHelpfulCount(optNotHelpful);
    setUserVote(nextVote);
    setVoting(true);

    try {
      const res = await apiRequest(`reviews/${encodeURIComponent(review._id)}/vote`, {
        method: 'POST',
        body: { vote: kind },
      });
      setHelpfulCount(res.helpfulCount);
      setNotHelpfulCount(res.notHelpfulCount);
      setUserVote(res.userVote);
    } catch (failure) {
      setHelpfulCount(prevHelpful);
      setNotHelpfulCount(prevNotHelpful);
      setUserVote(prevVote);
      notify(failure.message || 'Could not update review vote.', 'warning');
    } finally {
      setVoting(false);
    }
  }

  const authorText = [review.authorName || 'Vento Customer', review.authorLocation]
    .filter(Boolean)
    .join(', ');
  const dateStamp = formatReviewMonth(review.createdAt);

  return (
    <article className="review-card bento-tile">
      <div className="review-card-top">
        <div className="review-head-rating">
          <StarDisplay rating={review.rating} size={15} />
          <strong className="review-score-num">{Number(review.rating).toFixed(1)}</strong>
          <span className="review-dot" aria-hidden="true">•</span>
          <h3>{review.title}</h3>
        </div>
        {showProductLink && review.product && (
          <Link className="text-action"
            to={'/products/' + encodeURIComponent(review.product.slug) + '/reviews'}>
            {review.product.title} <ArrowRight size={14} />
          </Link>
        )}
      </div>

      {review.variantLabel && (
        <div className="review-variant-line">
          Review for: <span>{review.variantLabel}</span>
        </div>
      )}

      <p className="review-body">{review.body}</p>

      <div className="review-author-line">{authorText}</div>

      <div className="review-card-footer">
        <div className="review-vote-row" role="group" aria-label="Review helpfulness">
          <button type="button"
            className={'vote-pill' + (userVote === 'helpful' ? ' active' : '')}
            aria-pressed={userVote === 'helpful'}
            aria-label={`Helpful for ${helpfulCount}${userVote === 'helpful' ? ' (selected)' : ''}`}
            disabled={voting}
            aria-busy={voting}
            onClick={() => castVote('helpful')}>
            <ThumbsUp size={14} />
            <span>Helpful for {helpfulCount}</span>
          </button>
          <button type="button"
            className={'vote-pill vote-down' + (userVote === 'not_helpful' ? ' active' : '')}
            aria-pressed={userVote === 'not_helpful'}
            aria-label={`Not helpful (${notHelpfulCount})${userVote === 'not_helpful' ? ' (selected)' : ''}`}
            disabled={voting}
            aria-busy={voting}
            onClick={() => castVote('not_helpful')}>
            <ThumbsDown size={14} />
            <span>{notHelpfulCount}</span>
          </button>
        </div>

        <div className="review-verified-stamp">
          <CheckCircle2 size={14} />
          <span>Verified Purchase{dateStamp ? ` · ${dateStamp}` : ''}</span>
        </div>
      </div>
    </article>
  );
}

function BreakdownBars({ breakdown, totalCount }) {
  return (
    <div className="rating-bars" aria-label="Rating breakdown">
      {[5, 4, 3, 2, 1].map(star => {
        const count = breakdown?.[star] ?? 0;
        const pct = totalCount > 0 ? Math.round((count / totalCount) * 100) : 0;
        return (
          <div key={star} className="rating-bar-row">
            <span className="rating-bar-label">{star} <Star size={13} fill="currentColor" /></span>
            <span className="rating-bar-track" aria-hidden="true">
              <span className="rating-bar-fill" style={{ width: `${pct}%` }} />
            </span>
            <span className="rating-bar-count">{count}</span>
          </div>
        );
      })}
    </div>
  );
}

function RateAndReviewBox({ product, onSubmitted }) {
  const { user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [eligible, setEligible] = useState(false);
  const [checking, setChecking] = useState(Boolean(user));
  const [draftRating, setDraftRating] = useState(5);
  const [submitted, setSubmitted] = useState(false);

  useEffect(() => {
    if (!user || !product?._id) {
      setEligible(false);
      setChecking(false);
      return;
    }
    let active = true;
    setChecking(true);
    apiRequest('orders?status=DELIVERED')
      .then(res => {
        if (!active) return;
        const found = (res.orders ?? []).some(order =>
          order.items?.some(item => String(item.productId) === String(product._id)),
        );
        setEligible(found);
      })
      .catch(() => {
        if (active) setEligible(false);
      })
      .finally(() => {
        if (active) setChecking(false);
      });
    return () => { active = false; };
  }, [user, product?._id]);

  return (
    <div className="review-panel">
      <div className="review-panel-head">
        <h3><MessageSquarePlus size={18} /> Rate &amp; add a review</h3>
        {eligible && !submitted && <span className="tag-pill status-paid">Verified buyer eligible</span>}
      </div>

      {!user ? (
        <div className="review-gate">
          <p>Tap a star to rate <strong>{product.title}</strong>, then sign in to publish your review.</p>
          <InteractiveStars value={draftRating} onChange={setDraftRating} />
          <button type="button" className="action fill-cyan"
            onClick={() => navigate('/login', { state: { from: location.pathname + location.search } })}>
            Sign in to add review <ArrowRight size={16} />
          </button>
        </div>
      ) : checking ? (
        <Skeleton height="6rem" />
      ) : submitted ? (
        <div className="commerce-banner info" role="status">
          <CheckCircle2 size={18} />
          <span>Thank you! Your verified review for <strong>{product.title}</strong> is live.</span>
        </div>
      ) : eligible ? (
        <ReviewForm
          productId={product._id}
          productTitle={product.title}
          initialRating={draftRating}
          onSubmitted={res => {
            setSubmitted(true);
            onSubmitted?.(res);
          }}
        />
      ) : (
        <div className="review-gate">
          <InteractiveStars value={draftRating} onChange={setDraftRating} />
          <p className="review-eligibility">
            Verified purchase required — once an order containing <strong>{product.title}</strong> is delivered, you can submit your review here or from your Orders page.
          </p>
          <div className="review-gate-actions">
            <Link className="btn-secondary" to="/orders">Check my orders</Link>
            <Link className="text-action" to={'/products/' + encodeURIComponent(product.slug)}>View product</Link>
          </div>
        </div>
      )}
    </div>
  );
}

function sentimentLabel(avg, count) {
  if (!count) return 'New Arrival';
  if (avg >= 4.5) return 'Excellent';
  if (avg >= 3.8) return 'Very Good';
  if (avg >= 3.0) return 'Good';
  return 'Mixed';
}

export function ProductReviewsSection({ product, fullPage = false, initialBreakdown = null }) {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [ratingFilter, setRatingFilter] = useState(null);
  const [sort, setSort] = useState('helpful');
  const [nonce, setNonce] = useState(0);
  const [liveStats, setLiveStats] = useState(null);
  const [open, setOpen] = useState(true);
  const [expandedReviews, setExpandedReviews] = useState(false);

  const qs = new URLSearchParams({
    page: String(page),
    sort,
    ...(ratingFilter && { rating: String(ratingFilter) }),
  });

  const { data, error, retry } = useCatalogData(`products/${product._id}/reviews?${qs.toString()}`);

  const userKey = user ? String(user._id ?? user.id ?? '') : '';
  const prevSyncRef = useRef(`${userKey}:${nonce}`);
  useEffect(() => {
    const sig = `${userKey}:${nonce}`;
    if (prevSyncRef.current !== sig) {
      prevSyncRef.current = sig;
      retry();
    }
  }, [userKey, nonce, retry]);

  const avg = liveStats?.ratingAvg ?? data?.ratingAvg ?? product.ratingAvg ?? 0;
  const count = liveStats?.ratingCount ?? data?.ratingCount ?? product.ratingCount ?? 0;
  const breakdown = data?.breakdown ?? initialBreakdown ?? { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  const sentiment = sentimentLabel(avg, count);

  const allLoaded = data?.reviews ?? [];
  const showAll = fullPage || expandedReviews;
  const visibleReviews = showAll ? allLoaded : allLoaded.slice(0, 1);
  const extraCount = Math.max(0, (data?.total ?? allLoaded.length) - 1);

  return (
    <section className="reviews" id="reviews" aria-labelledby="reviews-heading">
      <div className="collapsible-head">
        <div>
          <h2 id="reviews-heading">Ratings &amp; reviews</h2>
          <div className="reviews-hero-line">
            <span className="reviews-hero-score">
              <strong>{count > 0 ? avg.toFixed(1) : '—'}</strong>
              <Star size={17} fill="currentColor" />
            </span>
            <span className="sentiment-pill">{sentiment}</span>
            <span className="verified-buyers-note">
              <ShieldCheck size={15} />
              {count > 0
                ? `based on ${count} rating${count === 1 ? '' : 's'} by Verified Buyers`
                : 'Verified Buyers reviews'}
            </span>
          </div>
        </div>
        <div className="reviews-head-actions">
          {!fullPage && (
            <Link className="text-action" to={'/products/' + encodeURIComponent(product.slug) + '/reviews'}>
              All reviews <ArrowRight size={16} />
            </Link>
          )}
          {!fullPage && (
            <button type="button" className="collapse-btn" aria-expanded={open}
              aria-label={open ? 'Collapse ratings and reviews' : 'Expand ratings and reviews'}
              onClick={() => setOpen(v => !v)}>
              <ChevronDown size={18} />
            </button>
          )}
        </div>
      </div>

      {(fullPage || open) && (
        <div className="reviews-bento-grid">
          <div className="reviews-bento-sidebar">
            <div className="rating-summary-card bento-tile">
              <div className="rating-big-score">
                <strong>{count > 0 ? avg.toFixed(1) : '—'}</strong>
                <div>
                  <StarDisplay rating={avg} size={20} />
                  <span>{count} verified review{count === 1 ? '' : 's'}</span>
                </div>
              </div>

              <BreakdownBars breakdown={breakdown} totalCount={count} />
            </div>

            <RateAndReviewBox
              product={product}
              onSubmitted={res => {
                setLiveStats({ ratingAvg: res.ratingAvg, ratingCount: res.ratingCount });
                setRatingFilter(null);
                setSort('newest');
                setPage(1);
                setNonce(n => n + 1);
              }}
            />
          </div>

          <div className="reviews-bento-feed">
            <div className="reviews-toolbar bento-tile">
              <div className="reviews-active-filter">
                {ratingFilter ? (
                  <button type="button" className="filter-pill active"
                    onClick={() => { setRatingFilter(null); setPage(1); }}>
                    Showing {ratingFilter}★ reviews · Clear filter
                  </button>
                ) : (
                  <span>{showAll ? `Showing ${data?.total ?? 0} verified reviews` : 'Top verified buyer review'}</span>
                )}
              </div>

              <label className="reviews-sort-label">
                Sort
                <select aria-label="Sort reviews" value={sort} onChange={e => { setSort(e.target.value); setPage(1); }}>
                  <option value="helpful">Most helpful</option>
                  <option value="newest">Most recent</option>
                  <option value="highest">Highest rated</option>
                  <option value="lowest">Lowest rated</option>
                </select>
              </label>
            </div>

            {error ? <Failure error={error} retry={retry} /> : !data ? <Skeleton height="10rem" />
              : !data.total ? (
                <div className="review-card bento-tile">
                  <p>{ratingFilter ? `No ${ratingFilter}-star reviews yet.` : 'No verified reviews yet.'}</p>
                </div>
              ) : (
                <>
                  <div className={'review-cards-bento' + (showAll ? ' expanded' : ' single')}>
                    {visibleReviews.map(review => (
                      <ReviewCard key={review._id} review={review} />
                    ))}
                  </div>

                  {!fullPage && extraCount > 0 && (
                    <div className="reviews-view-more-bar">
                      <button type="button" className="btn-secondary view-more-reviews-btn"
                        aria-expanded={expandedReviews}
                        onClick={() => {
                          setExpandedReviews(v => !v);
                          if (expandedReviews) setPage(1);
                        }}>
                        {expandedReviews ? (
                          <><ChevronUp size={16} /> Show top review only</>
                        ) : (
                          <><ChevronDown size={16} /> View more ({extraCount} more review{extraCount === 1 ? '' : 's'})</>
                        )}
                      </button>

                      <Link className="text-action" to={'/products/' + encodeURIComponent(product.slug) + '/reviews'}>
                        Full reviews page <ArrowRight size={15} />
                      </Link>
                    </div>
                  )}

                  {showAll && data.totalPages > 1 && (
                    <Pagination page={page} totalPages={data.totalPages} change={setPage} />
                  )}
                </>
              )}
          </div>
        </div>
      )}
    </section>
  );
}

export function ProductReviewsPage() {
  const { slug } = useParams();
  const { data, error, retry } = useCatalogData('products/' + encodeURIComponent(slug));

  const product = data?.product;
  const variant = product ? preferred(product.variants ?? []) : null;

  return (
    <main className="wrap commerce-page">
      <div className="commerce-heading">
        <div>
          <Link className="back-link" to={'/products/' + encodeURIComponent(slug)}>
            <ArrowLeft size={16} /> Back to product
          </Link>
          {product && <h1>{product.title} — Reviews<span>.</span></h1>}
        </div>
        <Link className="text-action" to="/reviews">All store reviews <ArrowRight size={16} /></Link>
      </div>

      {error?.status === 404 || error?.status === 400 ? (
        <div className="commerce-empty">
          <h2>Product unavailable</h2>
          <Link className="action fill-cyan" to="/catalog">Browse catalog <ArrowRight size={18} /></Link>
        </div>
      ) : error ? (
        <Failure error={error} retry={retry} />
      ) : !product ? (
        <Skeleton height="18rem" />
      ) : (
        <>
          <div className="review-product-strip">
            <div className="review-product-thumb">
              <ProductImage src={variant?.images?.[0]} alt={product.title} />
            </div>
            <div className="review-product-meta">
              <div className="eyebrow">{product.brand}</div>
              <h2>{product.title}</h2>
              {variant && <Price variant={variant} />}
            </div>
            <Link className="btn-secondary" to={'/products/' + encodeURIComponent(product.slug)}>
              View 3D &amp; options <ArrowRight size={15} />
            </Link>
          </div>
          <ProductReviewsSection product={product} fullPage />
        </>
      )}
    </main>
  );
}

export function AllReviewsPage() {
  const { user } = useAuth();
  const [page, setPage] = useState(1);
  const [ratingFilter, setRatingFilter] = useState(null);
  const [sort, setSort] = useState('helpful');
  const [queryInput, setQueryInput] = useState('');
  const [q, setQ] = useState('');
  const [nonce, setNonce] = useState(0);

  const [catalogList, setCatalogList] = useState([]);
  const [selectedSlug, setSelectedSlug] = useState('');
  const [selectedProduct, setSelectedProduct] = useState(null);

  const qs = new URLSearchParams({
    page: String(page),
    sort,
    ...(ratingFilter && { rating: String(ratingFilter) }),
    ...(q && { q }),
  });

  const { data, error, retry } = useCatalogData('reviews?' + qs.toString());

  const userKey = user ? String(user._id ?? user.id ?? '') : '';
  const prevSyncRef = useRef(`${userKey}:${nonce}`);
  useEffect(() => {
    const sig = `${userKey}:${nonce}`;
    if (prevSyncRef.current !== sig) {
      prevSyncRef.current = sig;
      retry();
    }
  }, [userKey, nonce, retry]);

  useEffect(() => {
    let active = true;
    apiRequest('products?sort=name&page=1')
      .then(res => {
        if (!active) return;
        const list = res.products ?? [];
        setCatalogList(list);
        if (list.length && !selectedSlug) setSelectedSlug(list[0].slug);
      })
      .catch(() => {});
    return () => { active = false; };
  }, []);

  useEffect(() => {
    if (!user) return;
    apiRequest('orders?status=DELIVERED')
      .then(res => {
        const firstDeliveredSlug = null;
        const firstPid = res.orders?.[0]?.items?.[0]?.productId;
        if (firstPid && catalogList.length) {
          const match = catalogList.find(p => String(p._id) === String(firstPid));
          if (match) setSelectedSlug(match.slug);
        }
        return firstDeliveredSlug;
      })
      .catch(() => {});
  }, [user, catalogList]);

  const loadSelected = useCallback(slug => {
    if (!slug) return;
    const found = catalogList.find(p => p.slug === slug);
    if (found) setSelectedProduct(found);
  }, [catalogList]);

  useEffect(() => {
    loadSelected(selectedSlug);
  }, [selectedSlug, loadSelected]);

  const totalAll = Object.values(data?.breakdown ?? {}).reduce((s, n) => s + n, 0);

  return (
    <main className="wrap commerce-page">
      <div className="commerce-heading">
        <div>
          <div className="eyebrow">Community ratings</div>
          <h1>Customer reviews<span>.</span></h1>
        </div>
        <Link className="text-action" to="/catalog">Browse all products <ArrowRight size={16} /></Link>
      </div>

      <div className="reviews-overview-grid">
        <div className="rating-summary-card">
          <h2>Rating breakdown</h2>
          <p className="review-eligibility">{totalAll} verified customer reviews across Vento</p>
          <BreakdownBars breakdown={data?.breakdown} totalCount={totalAll} />
        </div>

        <div className="review-composer-wrap">
          {catalogList.length > 0 && (
            <label className="product-picker-label">
              Choose a product to rate &amp; review
              <select value={selectedSlug} onChange={e => setSelectedSlug(e.target.value)}>
                {catalogList.map(p => (
                  <option key={p._id} value={p.slug}>{p.title}</option>
                ))}
              </select>
            </label>
          )}
          {selectedProduct && (
            <RateAndReviewBox
              key={selectedProduct._id}
              product={selectedProduct}
              onSubmitted={() => {
                setPage(1);
                setNonce(n => n + 1);
              }}
            />
          )}
        </div>
      </div>

      <div className="dash-toolbar reviews-search-bar">
        <form className="dash-search" onSubmit={e => { e.preventDefault(); setQ(queryInput.trim()); setPage(1); }}>
          <Search size={16} />
          <input type="search" placeholder="Search reviews or product titles…"
            value={queryInput} onChange={e => setQueryInput(e.target.value)} />
          <button type="submit">Search</button>
        </form>

        <div className="dash-filters-inline">
          {ratingFilter && (
            <button type="button" className="filter-pill active"
              onClick={() => { setRatingFilter(null); setPage(1); }}>
              {ratingFilter}★ only · Clear
            </button>
          )}
          <select aria-label="Sort reviews" value={sort} onChange={e => { setSort(e.target.value); setPage(1); }}>
            <option value="helpful">Most helpful</option>
            <option value="newest">Most recent</option>
            <option value="highest">Highest rated</option>
            <option value="lowest">Lowest rated</option>
          </select>
        </div>
      </div>

      {error ? (
        <div className="commerce-empty" role="alert">
          <p>{error.message}</p>
          <button type="button" className="action" onClick={retry}><RotateCw size={16} /> Retry</button>
        </div>
      ) : !data ? (
        <div className="orders-list" role="status" aria-label="Loading reviews">
          <Skeleton height="8rem" />
          <Skeleton height="8rem" />
        </div>
      ) : !data.reviews?.length ? (
        <div className="commerce-empty">
          <h2>No reviews match this filter</h2>
          <p>Try clearing the star filter or search text.</p>
        </div>
      ) : (
        <>
          <div className="review-cards-bento expanded">
            {data.reviews.map(review => (
              <ReviewCard key={review._id} review={review} showProductLink />
            ))}
          </div>
          <Pagination page={page} totalPages={data.totalPages} change={setPage} />
        </>
      )}
    </main>
  );
}
