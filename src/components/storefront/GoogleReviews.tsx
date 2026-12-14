import React, { useState, useRef, useEffect } from 'react';
import {
  Star,
  CheckCircle2,
  ExternalLink,
  MessageSquarePlus,
  Camera,
  X,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';

const OFFICIAL_GOOGLE_REVIEWS_URL =
  'https://www.google.com/search?kgmid=/g/11zzzv7wvh&hl=es-419&q=Suplementos+Top&shem=epsd1,esd2e,ltae,rimspwouoe,sdpie&shndl=30&source=sh/x/loc/osrp/m5/1&kgs=929f2f8a20a5035d&utm_source=epsd1,esd2e,ltae,rimspwouoe,sdpie,sh/x/loc/osrp/m5/1#lrd=0x95bccb8e0be55e2d:0x69c3046a73d1ee2a,1,,,,';
const OFFICIAL_GOOGLE_WRITE_REVIEW_URL =
  'https://www.google.com/search?kgmid=/g/11zzzv7wvh&hl=es-419&q=Suplementos+Top&shem=epsd1,esd2e,ltae,rimspwouoe,sdpie&shndl=30&source=sh/x/loc/osrp/m5/1&kgs=929f2f8a20a5035d&utm_source=epsd1,esd2e,ltae,rimspwouoe,sdpie,sh/x/loc/osrp/m5/1#lrd=0x95bccb8e0be55e2d:0x69c3046a73d1ee2a,3,,,,';

const AVATAR_COLORS = ['#16A34A', '#2563EB', '#7C3AED', '#D97706', '#DB2777', '#0891B2'];

const GoogleGIcon: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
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
);

export const GoogleReviews: React.FC = () => {
  const { settings } = useStore();
  const [lightboxImg, setLightboxImg] = useState<{ url: string; author: string } | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const pauseUntilRef = useRef<number>(0);
  const isHoveredRef = useRef<boolean>(false);
  const dragStateRef = useRef<{ active: boolean; startX: number; scrollLeft: number }>({
    active: false,
    startX: 0,
    scrollLeft: 0,
  });

  const reviewsUrl = settings.googleReviewsUrl || OFFICIAL_GOOGLE_REVIEWS_URL;
  const writeReviewUrl = settings.googleWriteReviewUrl || OFFICIAL_GOOGLE_WRITE_REVIEW_URL;
  const ratingScore = settings.googleRating || '5.0';
  const realReviews = (settings.googleReviews || []).filter(
    (r) => r.name.trim() && r.comment.trim()
  );

  // Duplicate list so infinite auto-scroll & manual swipe loop seamlessly
  const marqueeReviews =
    realReviews.length > 0
      ? [...realReviews, ...realReviews, ...(realReviews.length < 4 ? realReviews : [])]
      : [];

  useEffect(() => {
    const el = viewportRef.current;
    if (!el || marqueeReviews.length === 0) return;

    let rafId = 0;
    let lastTime = performance.now();
    let carry = 0;

    const tick = (now: number) => {
      const dt = Math.min(64, now - lastTime);
      lastTime = now;

      const isPaused = isHoveredRef.current || dragStateRef.current.active || now < pauseUntilRef.current;
      if (!isPaused && el.scrollWidth > el.clientWidth) {
        carry += (dt / 1000) * 38; // ~38px per second smooth glide
        if (carry >= 1) {
          const step = Math.floor(carry);
          carry -= step;
          el.scrollLeft += step;
          const half = el.scrollWidth / 2;
          if (el.scrollLeft >= half) {
            el.scrollLeft -= half;
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [marqueeReviews.length]);

  const scrollByCards = (direction: -1 | 1) => {
    const el = viewportRef.current;
    if (!el) return;
    pauseUntilRef.current = performance.now() + 2500;
    el.scrollBy({ left: direction * 328, behavior: 'smooth' });
  };

  const handleTouchStart = () => {
    pauseUntilRef.current = performance.now() + 3000;
  };

  const handleTouchEnd = () => {
    pauseUntilRef.current = performance.now() + 1800;
  };

  const handleMouseDown = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = viewportRef.current;
    if (!el) return;
    dragStateRef.current = {
      active: true,
      startX: e.pageX - el.offsetLeft,
      scrollLeft: el.scrollLeft,
    };
  };

  const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    const el = viewportRef.current;
    if (!el || !dragStateRef.current.active) return;
    e.preventDefault();
    const x = e.pageX - el.offsetLeft;
    const walk = (x - dragStateRef.current.startX) * 1.25;
    el.scrollLeft = dragStateRef.current.scrollLeft - walk;
  };

  const stopDragging = () => {
    if (dragStateRef.current.active) {
      dragStateRef.current.active = false;
      pauseUntilRef.current = performance.now() + 1800;
    }
  };

  return (
    <section className="google-reviews-section" aria-label="Opiniones reales de clientes en Google">
      <div className="container">
        {/* Clean Header with Google Rating Badge + Title */}
        <div className="google-reviews-header">
          <div className="google-header-left">
            <span className="google-eyebrow">OPINIONES VERIFICADAS</span>
            <h2 className="google-title">Reseñas reales en Google</h2>
            <p className="google-subtitle">
              Conocé la experiencia de quienes retiran en Recoleta y compran desde todo el país.
            </p>
          </div>

          <a
            href={reviewsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="google-badge-box"
            title="Ver perfil oficial en Google Maps"
          >
            <div className="google-g-logo">
              <GoogleGIcon size={24} />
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
              <span className="google-score-text">20 opiniones en Google · Sede Recoleta</span>
            </div>
          </a>
        </div>
      </div>

      {/* Hybrid Auto-Scrolling + Manually Swipeable/Draggable Carousel */}
      {marqueeReviews.length > 0 && (
        <div
          className="google-marquee-outer"
          onMouseEnter={() => { isHoveredRef.current = true; }}
          onMouseLeave={() => {
            isHoveredRef.current = false;
            stopDragging();
          }}
        >
          <button
            type="button"
            className="google-nav-arrow google-nav-arrow--prev"
            onClick={() => scrollByCards(-1)}
            aria-label="Reseña anterior"
          >
            <ChevronLeft size={18} />
          </button>

          <div
            ref={viewportRef}
            className="google-marquee-viewport"
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
            onMouseDown={handleMouseDown}
            onMouseMove={handleMouseMove}
            onMouseUp={stopDragging}
          >
            <div className="google-marquee-track">
              {marqueeReviews.map((rev, index) => (
                <article key={`${rev.id}-${index}`} className="review-card">
                <div className="review-card-top">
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
                        <span>Google</span>
                        {rev.date && (
                          <>
                            <span className="review-dot">·</span>
                            <span>{rev.date}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                  <div className="review-g-mini" title="Publicado en Google">
                    <GoogleGIcon size={16} />
                  </div>
                </div>

                <div className="review-stars-row">
                  {[...Array(Math.min(5, Math.max(1, Math.round(rev.rating || 5))))].map((_, i) => (
                    <Star key={i} size={14} fill="#FBBC05" color="#FBBC05" />
                  ))}
                </div>

                <p className="review-comment">“{rev.comment}”</p>

                {rev.photoUrl && (
                  <button
                    type="button"
                    className="review-photo-thumb"
                    onClick={() => setLightboxImg({ url: rev.photoUrl!, author: rev.name })}
                    title="Ampliar foto de la reseña"
                  >
                    <img
                      src={rev.photoUrl}
                      alt={`Foto adjunta en reseña de ${rev.name}`}
                      loading="lazy"
                    />
                    <span className="review-photo-pill">
                      <Camera size={11} />
                      <span>Ver foto</span>
                    </span>
                  </button>
                )}
              </article>
              ))}
            </div>
          </div>

          <button
            type="button"
            className="google-nav-arrow google-nav-arrow--next"
            onClick={() => scrollByCards(1)}
            aria-label="Siguiente reseña"
          >
            <ChevronRight size={18} />
          </button>
        </div>
      )}

      {/* Clean, Polished Action Bar: Leer reseñas en Google + Dejar una reseña */}
      <div className="container">
        <div className="google-actions-strip">
          <div className="google-actions-copy">
            <span className="google-direct-tag">PERFIL OFICIAL EN GOOGLE</span>
            <p className="google-actions-text">
              ¿Ya compraste o retiraste en Recoleta? Leé todas las reseñas o dejá tu opinión en Google.
            </p>
          </div>
          <div className="google-direct-actions">
            <a
              href={reviewsUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="google-direct-btn-primary"
            >
              <GoogleGIcon size={16} />
              <span>Leer reseñas en Google</span>
              <ExternalLink size={14} />
            </a>
            <a
              href={writeReviewUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="google-direct-btn-secondary"
            >
              <MessageSquarePlus size={16} />
              <span>Dejar una reseña</span>
            </a>
          </div>
        </div>
      </div>

      {/* Lightbox modal for review photos */}
      {lightboxImg && (
        <div
          className="review-lightbox-backdrop"
          onClick={() => setLightboxImg(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Foto de reseña de ${lightboxImg.author}`}
        >
          <div className="review-lightbox-box" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="review-lightbox-close"
              onClick={() => setLightboxImg(null)}
              aria-label="Cerrar foto"
            >
              <X size={18} />
            </button>
            <img src={lightboxImg.url} alt={`Foto de ${lightboxImg.author}`} />
            <span className="review-lightbox-caption">Foto compartida por {lightboxImg.author} en Google</span>
          </div>
        </div>
      )}

      <style>{`
        .google-reviews-section {
          padding: 2.75rem 0 2.75rem;
          background: #F8FAFC;
          border-top: 1px solid #E2E8F0;
          border-bottom: 1px solid #E2E8F0;
          overflow: hidden;
        }

        .google-reviews-header {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 1.25rem;
          margin-bottom: 1.5rem;
          flex-wrap: wrap;
        }

        .google-header-left {
          max-width: 600px;
        }

        .google-eyebrow {
          display: inline-block;
          font-size: 0.7rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #16A34A;
          margin-bottom: 0.25rem;
        }

        .google-title {
          font-family: var(--font-display);
          font-size: clamp(1.3rem, 1.9vw, 1.65rem);
          font-weight: 800;
          color: #0F172A;
          margin: 0;
          letter-spacing: -0.02em;
          line-height: 1.2;
        }

        .google-subtitle {
          font-size: 0.88rem;
          color: #64748B;
          margin: 0.3rem 0 0;
          line-height: 1.45;
        }

        .google-badge-box {
          display: inline-flex;
          align-items: center;
          gap: 0.8rem;
          background: #FFFFFF;
          border: 1.5px solid #E2E8F0;
          padding: 0.65rem 1rem;
          border-radius: 14px;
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
          border-radius: 10px;
          flex-shrink: 0;
        }

        .google-score-row {
          display: flex;
          align-items: center;
          gap: 0.45rem;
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
          font-size: 0.72rem;
          color: #64748B;
          font-weight: 600;
          display: block;
          margin-top: 2px;
        }

        /* Hybrid Auto-Scrolling + Manually Swipeable Carousel */
        .google-marquee-outer {
          position: relative;
          width: 100%;
        }

        .google-marquee-outer::before,
        .google-marquee-outer::after {
          content: '';
          position: absolute;
          top: 0;
          bottom: 0;
          width: 44px;
          z-index: 2;
          pointer-events: none;
        }

        .google-marquee-outer::before {
          left: 0;
          background: linear-gradient(90deg, #F8FAFC 0%, rgba(248, 250, 252, 0) 100%);
        }

        .google-marquee-outer::after {
          right: 0;
          background: linear-gradient(-90deg, #F8FAFC 0%, rgba(248, 250, 252, 0) 100%);
        }

        .google-marquee-viewport {
          position: relative;
          width: 100%;
          overflow-x: auto;
          overflow-y: hidden;
          -webkit-overflow-scrolling: touch;
          scrollbar-width: none;
          -ms-overflow-style: none;
          cursor: grab;
          padding: 0.5rem 0 1.4rem;
          user-select: none;
        }

        .google-marquee-viewport:active {
          cursor: grabbing;
        }

        .google-marquee-viewport::-webkit-scrollbar {
          display: none;
        }

        .google-marquee-track {
          display: flex;
          align-items: stretch;
          gap: 1.15rem;
          width: max-content;
          padding: 0 1rem;
        }

        .google-nav-arrow {
          display: none;
          position: absolute;
          top: 50%;
          transform: translateY(-55%);
          z-index: 4;
          width: 36px;
          height: 36px;
          border-radius: 50%;
          border: 1px solid #E2E8F0;
          background: rgba(255, 255, 255, 0.95);
          color: #0F172A;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.12);
          transition: transform 0.15s ease, background 0.15s ease;
        }

        .google-nav-arrow:hover {
          background: #FFFFFF;
          transform: translateY(-55%) scale(1.06);
        }

        .google-nav-arrow--prev {
          left: 12px;
        }

        .google-nav-arrow--next {
          right: 12px;
        }

        @media (min-width: 768px) {
          .google-nav-arrow {
            display: inline-flex;
          }
        }

        .review-card {
          width: 310px;
          flex-shrink: 0;
          background: #FFFFFF;
          border: 1.5px solid #E2E8F0;
          border-radius: 16px;
          padding: 1.2rem;
          box-shadow: 0 6px 18px rgba(15, 23, 42, 0.05);
          transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
          display: flex;
          flex-direction: column;
          gap: 0.6rem;
        }

        .review-card:hover {
          transform: translateY(-3px);
          box-shadow: 0 12px 26px -4px rgba(15, 23, 42, 0.1);
          border-color: #CBD5E1;
        }

        .review-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 0.5rem;
        }

        .review-card-head {
          display: flex;
          align-items: center;
          gap: 0.7rem;
          min-width: 0;
        }

        .review-g-mini {
          flex-shrink: 0;
          opacity: 0.9;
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
          font-size: 0.92rem;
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
          gap: 0.3rem;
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
          flex: 1;
        }

        /* Optional Customer Review Photo Thumbnail */
        .review-photo-thumb {
          position: relative;
          width: 100%;
          height: 112px;
          border-radius: 10px;
          overflow: hidden;
          border: 1px solid #E2E8F0;
          background: #F8FAFC;
          padding: 0;
          cursor: pointer;
          margin-top: 0.25rem;
          display: flex;
          align-items: center;
          justify-content: center;
          transition: border-color 0.15s ease;
        }

        .review-photo-thumb:hover {
          border-color: #16A34A;
        }

        .review-photo-thumb img {
          width: 100%;
          height: 100%;
          object-fit: cover;
          background: #F8FAFC;
          display: block;
          transition: transform 0.25s ease;
        }

        .review-photo-thumb:hover img {
          transform: scale(1.04);
        }

        .review-photo-pill {
          position: absolute;
          right: 8px;
          bottom: 8px;
          display: inline-flex;
          align-items: center;
          gap: 0.3rem;
          background: rgba(15, 23, 42, 0.78);
          backdrop-filter: blur(4px);
          color: #FFFFFF;
          font-size: 0.68rem;
          font-weight: 700;
          padding: 0.22rem 0.55rem;
          border-radius: 999px;
        }

        /* Polished Bottom Action Strip */
        .google-actions-strip {
          background: #FFFFFF;
          border: 1.5px solid #E2E8F0;
          border-radius: 16px;
          padding: 1.15rem 1.4rem;
          box-shadow: 0 6px 20px rgba(15, 23, 42, 0.05);
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1.1rem;
          flex-wrap: wrap;
        }

        .google-actions-copy {
          display: flex;
          flex-direction: column;
          gap: 0.3rem;
          max-width: 520px;
        }

        .google-direct-tag {
          align-self: flex-start;
          font-size: 0.68rem;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: #15803D;
          background: #DCFCE7;
          padding: 0.2rem 0.6rem;
          border-radius: 999px;
        }

        .google-actions-text {
          font-size: 0.86rem;
          color: #475569;
          margin: 0;
          line-height: 1.45;
          font-weight: 500;
        }

        .google-direct-actions {
          display: flex;
          align-items: center;
          gap: 0.7rem;
          flex-wrap: wrap;
        }

        .google-direct-btn-primary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          background: #FFFFFF;
          color: #0F172A;
          border: 1.5px solid #CBD5E1;
          padding: 0.72rem 1.25rem;
          border-radius: 999px;
          font-family: var(--font-display);
          font-size: 0.85rem;
          font-weight: 800;
          text-decoration: none;
          white-space: nowrap;
          box-shadow: 0 3px 10px rgba(15, 23, 42, 0.06);
          transition: all 0.18s ease;
        }

        .google-direct-btn-primary:hover {
          border-color: #0F172A;
          background: #F8FAFC;
          transform: translateY(-1px);
        }

        .google-direct-btn-secondary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          background: #16A34A;
          color: #FFFFFF;
          border: 1.5px solid #16A34A;
          padding: 0.72rem 1.3rem;
          border-radius: 999px;
          font-family: var(--font-display);
          font-size: 0.85rem;
          font-weight: 800;
          text-decoration: none;
          white-space: nowrap;
          box-shadow: 0 4px 14px rgba(22, 163, 74, 0.28);
          transition: all 0.18s ease;
        }

        .google-direct-btn-secondary:hover {
          background: #15803D;
          border-color: #15803D;
          transform: translateY(-1px);
        }

        @media (max-width: 640px) {
          .google-reviews-header {
            align-items: flex-start;
          }
          .google-badge-box {
            width: 100%;
          }
          .review-card {
            width: 280px;
          }
          .google-actions-strip {
            padding: 1.15rem;
          }
          .google-direct-actions {
            width: 100%;
            flex-direction: column;
          }
          .google-direct-btn-primary,
          .google-direct-btn-secondary {
            width: 100%;
          }
        }

        /* Lightbox */
        .review-lightbox-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.78);
          backdrop-filter: blur(4px);
          z-index: 9999;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 1.25rem;
        }

        .review-lightbox-box {
          position: relative;
          background: #FFFFFF;
          border-radius: 16px;
          padding: 1rem;
          max-width: 480px;
          width: 100%;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.75rem;
          box-shadow: 0 24px 50px rgba(0, 0, 0, 0.35);
        }

        .review-lightbox-box img {
          max-height: 65vh;
          width: 100%;
          object-fit: contain;
          border-radius: 10px;
          background: #F8FAFC;
        }

        .review-lightbox-caption {
          font-size: 0.82rem;
          font-weight: 600;
          color: #475569;
        }

        .review-lightbox-close {
          position: absolute;
          top: 10px;
          right: 10px;
          width: 34px;
          height: 34px;
          border-radius: 50%;
          border: 1px solid #E2E8F0;
          background: #FFFFFF;
          color: #0F172A;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
      `}</style>
    </section>
  );
};
