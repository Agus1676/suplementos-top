import React from 'react';
import { Star, CheckCircle2, ExternalLink, MessageSquarePlus } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

const OFFICIAL_GOOGLE_REVIEWS_URL = 'https://share.google/PDpjMxsu4OHKJft0u';

const AVATAR_COLORS = ['#16A34A', '#2563EB', '#7C3AED', '#D97706', '#DB2777', '#0891B2'];

export const GoogleReviews: React.FC = () => {
  const { settings } = useStore();
  const reviewsUrl = settings.googleReviewsUrl || OFFICIAL_GOOGLE_REVIEWS_URL;
  const ratingScore = settings.googleRating || '5.0';
  const realReviews = (settings.googleReviews || []).filter(
    (r) => r.name.trim() && r.comment.trim()
  );

  // Duplicate list only when we have real reviews so marquee loops smoothly
  const marqueeReviews = realReviews.length > 0
    ? [...realReviews, ...realReviews, ...(realReviews.length < 4 ? realReviews : [])]
    : [];

  return (
    <section className="google-reviews-section" aria-label="Opiniones reales de clientes en Google">
      <div className="container">
        {/* Header with clickable official Google Maps profile badge */}
        <div className="google-reviews-header">
          <a
            href={reviewsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="google-badge-box"
            title="Ver perfil y reseñas reales en Google"
          >
            <div className="google-g-logo">
              <svg width="24" height="24" viewBox="0 0 24 24" fill="none" aria-hidden="true">
                <path
                  d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
                  fill="#4285F4"
                />
                <path
                  d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
                  fill="#34A853"
                />
                <path
                  d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
                  fill="#FBBC05"
                />
                <path
                  d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
                  fill="#EA4335"
                />
              </svg>
            </div>
            <div>
              <div className="google-score-row">
                <span className="google-score-num">{ratingScore}</span>
                <div className="google-stars-row">
                  {[...Array(5)].map((_, i) => (
                    <Star key={i} size={15} fill="#FBBC05" color="#FBBC05" />
                  ))}
                </div>
              </div>
              <span className="google-score-text">
                Reseñas verificadas en Google Maps · Sede Recoleta
              </span>
            </div>
          </a>

          <div className="google-header-right">
            <div className="google-header-copy">
              <h2 className="google-title">Reseñas reales en Google</h2>
              <p className="google-subtitle">
                Conocé la experiencia real de quienes retiran en Recoleta y compran desde todo el país.
              </p>
            </div>
            <a
              href={reviewsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="google-cta-btn"
            >
              <span>Ver reseñas en Google</span>
              <ExternalLink size={14} />
            </a>
          </div>
        </div>
      </div>

      {/* Moving Carousel when real Google Reviews are loaded */}
      {marqueeReviews.length > 0 ? (
        <div className="google-marquee-viewport">
          <div className="google-marquee-track">
            {marqueeReviews.map((rev, index) => (
              <a
                key={`${rev.id}-${index}`}
                href={reviewsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="review-card"
              >
                <div className="review-card-head">
                  <div
                    className="review-avatar"
                    style={{ backgroundColor: AVATAR_COLORS[index % AVATAR_COLORS.length] }}
                  >
                    {rev.name.trim().charAt(0).toUpperCase()}
                  </div>
                  <div className="review-author-meta">
                    <span className="review-author-name">{rev.name}</span>
                    <div className="review-verified-row">
                      <CheckCircle2 size={12} className="review-check-icon" />
                      <span>Reseña en Google</span>
                      {rev.date && (
                        <>
                          <span className="review-dot">·</span>
                          <span>{rev.date}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="review-stars-row">
                  {[...Array(Math.min(5, Math.max(1, Math.round(rev.rating || 5))))].map((_, i) => (
                    <Star key={i} size={14} fill="#FBBC05" color="#FBBC05" />
                  ))}
                </div>

                <p className="review-comment">"{rev.comment}"</p>
              </a>
            ))}
          </div>
        </div>
      ) : (
        /* Clean Direct Official Google Card (Zero fake invented reviews) */
        <div className="container">
          <div className="google-direct-card">
            <div className="google-direct-left">
              <div className="google-direct-stars">
                {[...Array(5)].map((_, i) => (
                  <Star key={i} size={18} fill="#FBBC05" color="#FBBC05" />
                ))}
                <span className="google-direct-tag">Perfil Oficial en Google</span>
              </div>
              <h3 className="google-direct-heading">
                Consultá todas las opiniones reales de nuestros clientes en Google Maps
              </h3>
              <p className="google-direct-desc">
                Podés leer cada reseña original verificada por Google o dejar tu propia opinión después de comprar o retirar en Recoleta.
              </p>
            </div>
            <div className="google-direct-actions">
              <a
                href={reviewsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="google-direct-btn-primary"
              >
                <ExternalLink size={15} />
                <span>Leer reseñas en Google</span>
              </a>
              <a
                href={reviewsUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="google-direct-btn-secondary"
              >
                <MessageSquarePlus size={15} />
                <span>Dejar mi opinión</span>
              </a>
            </div>
          </div>
        </div>
      )}

      <style>{`
        .google-reviews-section {
          padding: 2.75rem 0 2.5rem;
          background: #F8FAFC;
          border-top: 1px solid #E2E8F0;
          border-bottom: 1px solid #E2E8F0;
          overflow: hidden;
        }

        .google-reviews-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1.5rem;
          margin-bottom: 1.75rem;
          flex-wrap: wrap;
        }

        .google-badge-box {
          display: inline-flex;
          align-items: center;
          gap: 0.85rem;
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          padding: 0.7rem 1.05rem;
          border-radius: 12px;
          box-shadow: 0 4px 14px rgba(15, 23, 42, 0.05);
          text-decoration: none;
          transition: transform 0.18s ease, border-color 0.18s ease, box-shadow 0.18s ease;
        }

        .google-badge-box:hover {
          transform: translateY(-2px);
          border-color: #CBD5E1;
          box-shadow: 0 8px 20px rgba(15, 23, 42, 0.08);
        }

        .google-g-logo {
          display: flex;
          align-items: center;
          justify-content: center;
          background: #F8FAFC;
          padding: 6px;
          border-radius: 8px;
          flex-shrink: 0;
        }

        .google-score-row {
          display: flex;
          align-items: center;
          gap: 0.5rem;
        }

        .google-score-num {
          font-family: var(--font-display);
          font-size: 1.15rem;
          font-weight: 900;
          color: #0F172A;
          line-height: 1;
        }

        .google-stars-row {
          display: flex;
          gap: 2px;
        }

        .google-score-text {
          font-size: 0.73rem;
          color: #64748B;
          font-weight: 500;
          display: block;
          margin-top: 2px;
        }

        .google-header-right {
          display: flex;
          align-items: center;
          gap: 1.25rem;
          flex-wrap: wrap;
        }

        .google-header-copy {
          text-align: right;
        }

        @media (max-width: 768px) {
          .google-header-copy {
            text-align: left;
            width: 100%;
          }
          .google-header-right {
            width: 100%;
            justify-content: space-between;
          }
        }

        .google-title {
          font-family: var(--font-display);
          font-size: 1.3rem;
          font-weight: 800;
          color: #0F172A;
          margin: 0;
          letter-spacing: -0.02em;
        }

        .google-subtitle {
          font-size: 0.84rem;
          color: #64748B;
          margin: 0.2rem 0 0;
        }

        .google-cta-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          background: #FFFFFF;
          color: #0F172A;
          border: 1.5px solid #CBD5E1;
          padding: 0.55rem 1.05rem;
          border-radius: 999px;
          font-size: 0.82rem;
          font-weight: 700;
          text-decoration: none;
          white-space: nowrap;
          box-shadow: 0 2px 8px rgba(15, 23, 42, 0.04);
          transition: all 0.15s ease;
        }

        .google-cta-btn:hover {
          background: #0F172A;
          color: #FFFFFF;
          border-color: #0F172A;
        }

        /* Continuous Marquee Animation */
        .google-marquee-viewport {
          position: relative;
          width: 100%;
          overflow: hidden;
          padding: 0.5rem 0 1rem;
        }

        .google-marquee-viewport::before,
        .google-marquee-viewport::after {
          content: '';
          position: absolute;
          top: 0;
          bottom: 0;
          width: 60px;
          z-index: 2;
          pointer-events: none;
        }

        .google-marquee-viewport::before {
          left: 0;
          background: linear-gradient(90deg, #F8FAFC 0%, rgba(248, 250, 252, 0) 100%);
        }

        .google-marquee-viewport::after {
          right: 0;
          background: linear-gradient(-90deg, #F8FAFC 0%, rgba(248, 250, 252, 0) 100%);
        }

        .google-marquee-track {
          display: flex;
          gap: 1.25rem;
          width: max-content;
          animation: marqueeScroll 45s linear infinite;
        }

        .google-marquee-track:hover {
          animation-play-state: paused;
        }

        @keyframes marqueeScroll {
          0% {
            transform: translateX(0);
          }
          100% {
            transform: translateX(-50%);
          }
        }

        .review-card {
          width: 320px;
          flex-shrink: 0;
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 14px;
          padding: 1.25rem;
          box-shadow: 0 4px 16px rgba(15, 23, 42, 0.05);
          transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
          display: flex;
          flex-direction: column;
          gap: 0.65rem;
          text-decoration: none;
        }

        .review-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 10px 24px -4px rgba(15, 23, 42, 0.09);
          border-color: #CBD5E1;
        }

        .review-card-head {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .review-avatar {
          width: 36px;
          height: 36px;
          border-radius: 50%;
          color: #FFFFFF;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 800;
          font-size: 0.95rem;
          flex-shrink: 0;
        }

        .review-author-meta {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }

        .review-author-name {
          font-size: 0.88rem;
          font-weight: 700;
          color: #0F172A;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        .review-verified-row {
          display: flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 0.72rem;
          color: #64748B;
        }

        .review-check-icon {
          color: #16A34A;
          flex-shrink: 0;
        }

        .review-dot {
          color: #CBD5E1;
        }

        .review-stars-row {
          display: flex;
          gap: 2px;
        }

        .review-comment {
          font-size: 0.84rem;
          line-height: 1.5;
          color: #334155;
          margin: 0;
          display: -webkit-box;
          -webkit-line-clamp: 4;
          -webkit-box-orient: vertical;
          overflow: hidden;
        }

        /* Official Direct Google Reviews Card */
        .google-direct-card {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 16px;
          padding: 1.6rem 1.75rem;
          box-shadow: 0 6px 20px rgba(15, 23, 42, 0.05);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1.5rem;
          flex-wrap: wrap;
        }

        .google-direct-left {
          max-width: 640px;
        }

        .google-direct-stars {
          display: flex;
          align-items: center;
          gap: 0.25rem;
          margin-bottom: 0.55rem;
        }

        .google-direct-tag {
          margin-left: 0.5rem;
          font-size: 0.7rem;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #15803D;
          background: #DCFCE7;
          padding: 0.2rem 0.55rem;
          border-radius: 999px;
        }

        .google-direct-heading {
          font-family: var(--font-display);
          font-size: 1.1rem;
          font-weight: 800;
          color: #0F172A;
          margin: 0 0 0.35rem;
        }

        .google-direct-desc {
          font-size: 0.86rem;
          color: #64748B;
          margin: 0;
          line-height: 1.5;
        }

        .google-direct-actions {
          display: flex;
          gap: 0.75rem;
          flex-wrap: wrap;
        }

        .google-direct-btn-primary {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          background: #16A34A;
          color: #FFFFFF;
          padding: 0.68rem 1.2rem;
          border-radius: 8px;
          font-size: 0.84rem;
          font-weight: 700;
          text-decoration: none;
          transition: background 0.15s ease;
        }

        .google-direct-btn-primary:hover {
          background: #15803D;
        }

        .google-direct-btn-secondary {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          background: #F8FAFC;
          color: #0F172A;
          border: 1px solid #CBD5E1;
          padding: 0.68rem 1.15rem;
          border-radius: 8px;
          font-size: 0.84rem;
          font-weight: 700;
          text-decoration: none;
          transition: background 0.15s ease, border-color 0.15s ease;
        }

        .google-direct-btn-secondary:hover {
          background: #F1F5F9;
          border-color: #94A3B8;
        }

        @media (max-width: 600px) {
          .google-direct-card {
            padding: 1.25rem;
          }
          .google-direct-actions {
            width: 100%;
          }
          .google-direct-btn-primary,
          .google-direct-btn-secondary {
            flex: 1;
            justify-content: center;
          }
        }
      `}</style>
    </section>
  );
};
