import React from 'react';
import { ExternalLink, Play } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

const OFFICIAL_IG_URL =
  'https://www.instagram.com/suplementos_topp?jplx=MXI4bXl5aGUweWtucw%3D%3D&utm_source=qr';

const InstagramLogoSvg: React.FC<{ size?: number }> = ({ size = 18 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" aria-hidden="true">
    <rect x="2" y="2" width="20" height="20" rx="5.5" stroke="currentColor" strokeWidth="2.1" />
    <circle cx="12" cy="12" r="4.3" stroke="currentColor" strokeWidth="2.1" />
    <circle cx="17.6" cy="6.4" r="1.25" fill="currentColor" />
  </svg>
);

const WhatsAppLogoSvg: React.FC<{ size?: number }> = ({ size = 20 }) => (
  <svg width={size} height={size} viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path
      fillRule="evenodd"
      clipRule="evenodd"
      d="M16.004 3C8.832 3 3 8.832 3 16.004c0 2.536.732 4.902 1.998 6.901L3.31 29l6.283-1.648A12.94 12.94 0 0 0 16.004 29C23.176 29 29 23.176 29 16.004 29 8.832 23.176 3 16.004 3Zm0 23.62a10.56 10.56 0 0 1-5.388-1.473l-.387-.23-3.729.978.995-3.635-.252-.401a10.565 10.565 0 0 1-1.62-5.635c0-5.855 4.764-10.62 10.62-10.62 2.836 0 5.502 1.105 7.507 3.112a10.553 10.553 0 0 1 3.112 7.508c0 5.855-4.764 10.62-10.62 10.62l-.238-.224Zm5.826-7.953c-.32-.16-1.89-.932-2.183-1.038-.293-.107-.506-.16-.72.16-.213.32-.826 1.038-1.012 1.252-.187.213-.373.24-.693.08-.32-.16-1.35-.497-2.571-1.586-.95-.847-1.592-1.893-1.778-2.213-.186-.32-.02-.493.14-.652.144-.143.32-.373.48-.56.16-.186.213-.32.32-.533.106-.213.053-.4-.027-.56-.08-.16-.72-1.733-.986-2.372-.26-.623-.524-.539-.72-.549l-.613-.011c-.213 0-.56.08-.853.4-.293.32-1.12 1.093-1.12 2.666 0 1.573 1.146 3.093 1.306 3.306.16.213 2.255 3.443 5.464 4.828.763.33 1.359.527 1.824.674.766.244 1.464.209 2.015.127.615-.092 1.89-.773 2.156-1.52.266-.746.266-1.386.186-1.52-.08-.133-.293-.213-.613-.373Z"
      fill="currentColor"
    />
  </svg>
);

/**
 * Extracts the Instagram shortcode from any Reel or Post URL and builds
 * the official Instagram embed URL so real videos play directly on the site.
 */
function buildInstagramEmbedUrl(rawUrl: string): string | null {
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  const match = trimmed.match(/instagram\.com\/(?:[^/]+\/)?(reel|reels|p|tv)\/([A-Za-z0-9_-]+)/i);
  if (!match) return null;
  const type = match[1].toLowerCase() === 'p' ? 'p' : 'reel';
  const code = match[2];
  return `https://www.instagram.com/${type}/${code}/embed/`;
}

function extractInstagramUsername(url: string, fallbackHandle?: string): string {
  const match = url.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
  if (match && !['reel', 'reels', 'p', 'tv', 'explore'].includes(match[1].toLowerCase())) {
    return match[1];
  }
  return (fallbackHandle || 'suplementos_topp').replace(/^@/, '');
}

export const InstagramFeed: React.FC = () => {
  const { settings } = useStore();
  const profileUrl = settings.instagram || OFFICIAL_IG_URL;
  const username = extractInstagramUsername(profileUrl, settings.instagramHandle);
  const handle = `@${username}`;
  const whatsappUrl = `https://wa.me/${(settings.supportPhone || '5491165652990').replace(/[^0-9]/g, '')}`;

  const reelEmbeds = (settings.instagramReelUrls || [])
    .map((url) => ({
      originalUrl: url.trim(),
      embedUrl: buildInstagramEmbedUrl(url),
    }))
    .filter((item): item is { originalUrl: string; embedUrl: string } => Boolean(item.embedUrl));

  const profileEmbedUrl = `https://www.instagram.com/${username}/embed/`;

  return (
    <section className="ig-feed-section" aria-label="Instagram oficial de Suplementos Top">
      <div className="container">
        {/* Clean Section Header (removed redundant info box & duplicate follow button above profile) */}
        <div className="ig-header-row">
          <div className="ig-header-copy">
            <span className="ig-eyebrow">INSTAGRAM OFICIAL · {handle}</span>
            <h2 className="ig-title">Nuestros videos y novedades en Instagram</h2>
            <p className="ig-subtitle">
              Ingresos de stock, asesoramiento real desde Recoleta y envíos diarios a todo el país.
            </p>
          </div>
        </div>

        {/* Real Instagram Reels Grid (if specific reel URLs are configured) */}
        {reelEmbeds.length > 0 ? (
          <div className="ig-real-reels-grid">
            {reelEmbeds.map((reel, idx) => (
              <div key={`${reel.embedUrl}-${idx}`} className="ig-embed-card">
                <div className="ig-embed-frame-wrap">
                  <iframe
                    src={reel.embedUrl}
                    title={`Video real de ${handle} #${idx + 1}`}
                    className="ig-embed-iframe"
                    loading="lazy"
                    allow="autoplay; clipboard-write; encrypted-media; picture-in-picture; web-share"
                    allowFullScreen
                  />
                </div>
                <a
                  href={reel.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ig-embed-footer-link"
                >
                  <Play size={13} fill="currentColor" />
                  <span>Abrir Reel en Instagram</span>
                  <ExternalLink size={12} />
                </a>
              </div>
            ))}
          </div>
        ) : (
          /* Official Live Profile Embed directly from Instagram (@suplementos_topp) */
          <div className="ig-profile-embed-card">
            <div className="ig-custom-profile-head">
              <a
                href={profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ig-custom-profile-id"
              >
                <span className="ig-avatar-ring">
                  <img src="/logo.png" alt="Suplementos Top" className="ig-avatar-img" />
                </span>
                <div className="ig-profile-meta">
                  <div className="ig-profile-handle-row">
                    <strong className="ig-profile-handle">{username}</strong>
                    <span className="ig-profile-verified-dot">Oficial</span>
                  </div>
                  <span className="ig-profile-name">Suplementos TOP</span>
                  <div className="ig-profile-stats">
                    <span><strong>2.895</strong> seguidores</span>
                    <span className="ig-stats-sep">·</span>
                    <span><strong>37</strong> publicaciones</span>
                  </div>
                </div>
              </a>
              <a
                href={profileUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="ig-head-follow-cta"
              >
                <InstagramLogoSvg size={16} />
                <span>Ver perfil</span>
              </a>
            </div>

            {/* Tight responsive 3x2 grid viewport — zero trailing white gap */}
            <div className="ig-profile-embed-frame-wrap">
              <div className="ig-profile-iframe-scaler">
                <iframe
                  src={profileEmbedUrl}
                  title={`Perfil oficial de Instagram ${handle}`}
                  className="ig-profile-embed-iframe"
                  loading="lazy"
                  scrolling="no"
                />
              </div>
            </div>

            {/* Clean Bottom CTA Bar with Official Instagram & WhatsApp Pills */}
            <div className="ig-profile-embed-bar">
              <div className="ig-profile-embed-info">
                <span className="ig-bar-badge-icon">
                  <InstagramLogoSvg size={18} />
                </span>
                <span>
                  Mirá todos los Reels, ingresos y promos en vivo desde <strong>{handle}</strong>
                </span>
              </div>
              <div className="ig-profile-embed-actions">
                <a
                  href={profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ig-pill-instagram"
                >
                  <InstagramLogoSvg size={17} />
                  <span>Ver Reels en Instagram</span>
                  <ExternalLink size={13} />
                </a>
                <a
                  href={whatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ig-pill-whatsapp"
                >
                  <WhatsAppLogoSvg size={20} />
                  <span>WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`
        .ig-feed-section {
          padding: 2.75rem 0 2.75rem;
          background: #FFFFFF;
          border-top: 1px solid #E2E8F0;
        }

        .ig-header-row {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 1.25rem;
          margin-bottom: 1.25rem;
          flex-wrap: wrap;
        }

        .ig-header-copy {
          max-width: 640px;
        }

        .ig-eyebrow {
          display: inline-block;
          font-size: 0.7rem;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: #16A34A;
          margin-bottom: 0.3rem;
        }

        .ig-title {
          font-family: var(--font-display);
          font-size: clamp(1.3rem, 1.9vw, 1.7rem);
          font-weight: 800;
          color: #0F172A;
          letter-spacing: -0.02em;
          margin: 0 0 0.35rem 0;
          line-height: 1.2;
        }

        .ig-subtitle {
          font-size: 0.9rem;
          color: #64748B;
          margin: 0;
          line-height: 1.45;
        }

        /* Real Embedded Reels Grid */
        .ig-real-reels-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 1.25rem;
        }

        @media (min-width: 640px) {
          .ig-real-reels-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }

        @media (min-width: 1024px) {
          .ig-real-reels-grid {
            grid-template-columns: repeat(4, 1fr);
          }
        }

        .ig-embed-card {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 6px 20px rgba(15, 23, 42, 0.06);
          display: flex;
          flex-direction: column;
        }

        .ig-embed-frame-wrap {
          position: relative;
          width: 100%;
          height: 460px;
          background: #0F172A;
        }

        .ig-embed-iframe {
          width: 100%;
          height: 100%;
          border: 0;
          display: block;
        }

        .ig-embed-footer-link {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.45rem;
          padding: 0.75rem 1rem;
          background: #FFFFFF;
          border-top: 1px solid #F1F5F9;
          font-size: 0.8rem;
          font-weight: 700;
          color: #0F172A;
          text-decoration: none;
          transition: background 0.15s ease, color 0.15s ease;
        }

        .ig-embed-footer-link:hover {
          background: #F0FDF4;
          color: #15803D;
        }

        /* Official Profile Live Embed Card */
        .ig-profile-embed-card {
          background: #FFFFFF;
          border: 1.5px solid #E2E8F0;
          border-radius: 18px;
          overflow: hidden;
          box-shadow: 0 10px 28px rgba(15, 23, 42, 0.06);
        }

        .ig-custom-profile-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          padding: 1rem 1.25rem;
          background: #FFFFFF;
          border-bottom: 1px solid #F1F5F9;
          flex-wrap: wrap;
        }

        .ig-custom-profile-id {
          display: flex;
          align-items: center;
          gap: 0.85rem;
          text-decoration: none;
          min-width: 0;
        }

        .ig-avatar-ring {
          width: 52px;
          height: 52px;
          border-radius: 999px;
          padding: 2.5px;
          background: linear-gradient(135deg, #F58529 0%, #DD2A7B 50%, #8134AF 100%);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .ig-avatar-img {
          width: 100%;
          height: 100%;
          border-radius: 999px;
          object-fit: cover;
          background: #FFFFFF;
          border: 2px solid #FFFFFF;
        }

        .ig-profile-meta {
          display: flex;
          flex-direction: column;
          gap: 0.12rem;
          min-width: 0;
        }

        .ig-profile-handle-row {
          display: flex;
          align-items: center;
          gap: 0.45rem;
          flex-wrap: wrap;
        }

        .ig-profile-handle {
          font-family: var(--font-display);
          font-size: 0.98rem;
          font-weight: 800;
          color: #0F172A;
          letter-spacing: -0.01em;
          line-height: 1.2;
        }

        .ig-profile-verified-dot {
          font-size: 0.64rem;
          font-weight: 800;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: #15803D;
          background: #DCFCE7;
          padding: 0.12rem 0.48rem;
          border-radius: 999px;
        }

        .ig-profile-name {
          font-size: 0.82rem;
          font-weight: 600;
          color: #475569;
          line-height: 1.25;
        }

        .ig-profile-stats {
          display: flex;
          align-items: center;
          gap: 0.4rem;
          font-size: 0.78rem;
          color: #64748B;
          margin-top: 0.1rem;
          white-space: nowrap;
        }

        .ig-profile-stats strong {
          color: #0F172A;
          font-weight: 700;
        }

        .ig-stats-sep {
          color: #CBD5E1;
          font-weight: 700;
        }

        .ig-head-follow-cta {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          background: #0F172A;
          color: #FFFFFF;
          padding: 0.55rem 1.05rem;
          border-radius: 999px;
          font-family: var(--font-display);
          font-size: 0.82rem;
          font-weight: 700;
          text-decoration: none;
          white-space: nowrap;
          transition: background 0.15s ease, transform 0.15s ease;
        }

        .ig-head-follow-cta:hover {
          background: #16A34A;
          transform: translateY(-1px);
        }

        /* Tight 3x2 Grid Frame — crops Instagram's redundant header and removes trailing white gap */
        .ig-profile-embed-frame-wrap {
          width: 100%;
          background: #FFFFFF;
          display: flex;
          justify-content: center;
          padding: 0.65rem 0.75rem 0.5rem;
          overflow: hidden;
        }

        .ig-profile-iframe-scaler {
          position: relative;
          width: 100%;
          max-width: 720px;
          aspect-ratio: 3 / 2.02;
          overflow: hidden;
          border-radius: 12px;
          background: #FFFFFF;
          isolation: isolate;
        }

        .ig-profile-embed-iframe {
          width: 100%;
          height: calc(100% + 135px);
          margin-top: -116px;
          border: 0;
          display: block;
          background: #FFFFFF;
        }

        @media (max-width: 540px) {
          .ig-custom-profile-head {
            padding: 0.85rem 1rem;
          }
          .ig-avatar-ring {
            width: 46px;
            height: 46px;
          }
          .ig-profile-handle {
            font-size: 0.92rem;
          }
          .ig-profile-stats {
            font-size: 0.74rem;
          }
          .ig-head-follow-cta {
            width: 100%;
            justify-content: center;
          }
          .ig-profile-embed-frame-wrap {
            padding: 0.45rem 0.5rem 0.35rem;
          }
          .ig-profile-iframe-scaler {
            aspect-ratio: 3 / 2.02;
          }
          .ig-profile-embed-iframe {
            width: 100%;
            height: calc(100% + 135px);
            margin-top: -112px;
          }
        }

        /* Bottom Action Bar with Official Brand Pills */
        .ig-profile-embed-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1rem;
          padding: 1.05rem 1.25rem;
          background: #F8FAFC;
          border-top: 1px solid #E2E8F0;
        }

        .ig-profile-embed-info {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          font-size: 0.86rem;
          color: #334155;
          line-height: 1.4;
        }

        .ig-bar-badge-icon {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          background: linear-gradient(135deg, #F58529 0%, #DD2A7B 52%, #8134AF 100%);
          color: #FFFFFF;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        .ig-profile-embed-actions {
          display: flex;
          align-items: center;
          gap: 0.7rem;
          flex-wrap: wrap;
        }

        .ig-pill-instagram {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          height: 44px;
          padding: 0 1.25rem;
          border-radius: 9999px;
          background: linear-gradient(135deg, #E1306C 0%, #C13584 55%, #833AB4 100%);
          color: #FFFFFF;
          font-family: var(--font-display);
          font-size: 0.86rem;
          font-weight: 800;
          letter-spacing: -0.01em;
          text-decoration: none;
          white-space: nowrap;
          box-shadow: 0 5px 14px rgba(225, 48, 108, 0.28);
          transition: transform 0.18s ease, box-shadow 0.18s ease, filter 0.18s ease;
        }

        .ig-pill-instagram:hover {
          transform: translateY(-1px);
          filter: brightness(1.06);
          box-shadow: 0 8px 20px rgba(225, 48, 108, 0.36);
          color: #FFFFFF;
        }

        .ig-pill-whatsapp {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 0.5rem;
          height: 44px;
          padding: 0 1.4rem;
          border-radius: 9999px;
          background: #25D366;
          color: #FFFFFF;
          font-family: var(--font-display);
          font-size: 0.92rem;
          font-weight: 800;
          letter-spacing: -0.01em;
          text-decoration: none;
          white-space: nowrap;
          box-shadow: 0 5px 14px rgba(37, 211, 102, 0.32);
          transition: transform 0.18s ease, background 0.18s ease, box-shadow 0.18s ease;
        }

        .ig-pill-whatsapp:hover {
          background: #20BD5A;
          transform: translateY(-1px);
          box-shadow: 0 8px 20px rgba(37, 211, 102, 0.4);
          color: #FFFFFF;
        }

        @media (max-width: 580px) {
          .ig-profile-embed-bar {
            padding: 1rem;
          }
          .ig-profile-embed-actions {
            width: 100%;
            flex-direction: column;
            gap: 0.6rem;
          }
          .ig-pill-instagram,
          .ig-pill-whatsapp {
            width: 100%;
            height: 46px;
          }
        }
      `}</style>
    </section>
  );
};
