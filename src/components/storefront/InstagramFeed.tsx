import React from 'react';
import { Instagram, ExternalLink, MapPin, ShieldCheck, MessageCircle, Play } from 'lucide-react';
import { useStore } from '../../context/StoreContext';

const OFFICIAL_IG_URL =
  'https://www.instagram.com/suplementos_topp?jplx=MXI4bXl5aGUweWtucw%3D%3D&utm_source=qr';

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
        {/* Section Header */}
        <div className="ig-header-row">
          <div className="ig-header-copy">
            <span className="ig-eyebrow">INSTAGRAM OFICIAL · {handle}</span>
            <h2 className="ig-title">Nuestros videos y novedades en Instagram</h2>
            <p className="ig-subtitle">
              Ingresos de stock, asesoramiento real desde Recoleta y envíos diarios a todo el país.
            </p>
          </div>
          <a
            href={profileUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="ig-follow-btn"
          >
            <Instagram size={17} />
            <span>Seguinos {handle}</span>
            <ExternalLink size={14} />
          </a>
        </div>

        {/* Authentic Brand Info Bar (no inflated fake numbers) */}
        <div className="ig-trust-strip">
          <div className="ig-trust-item">
            <Instagram size={18} className="ig-trust-icon" />
            <div>
              <strong>{handle}</strong>
              <span>Cuenta oficial verificada del local</span>
            </div>
          </div>
          <div className="ig-trust-divider" />
          <div className="ig-trust-item">
            <MapPin size={18} className="ig-trust-icon" />
            <div>
              <strong>Recoleta, CABA</strong>
              <span>Gimnasio Top Shape · Uriburu 1163</span>
            </div>
          </div>
          <div className="ig-trust-divider" />
          <div className="ig-trust-item">
            <ShieldCheck size={18} className="ig-trust-icon" />
            <div>
              <strong>100% Originales</strong>
              <span>Stock real con precinto de fábrica</span>
            </div>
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
            <div className="ig-profile-embed-frame-wrap">
              <iframe
                src={profileEmbedUrl}
                title={`Perfil oficial de Instagram ${handle}`}
                className="ig-profile-embed-iframe"
                loading="lazy"
                scrolling="no"
                allowTransparency
              />
            </div>
            <div className="ig-profile-embed-bar">
              <div className="ig-profile-embed-info">
                <Instagram size={18} className="ig-bar-icon" />
                <span>
                  Mirá todos los Reels, ingresos y promociones en vivo desde <strong>{handle}</strong>
                </span>
              </div>
              <div className="ig-profile-embed-actions">
                <a
                  href={profileUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ig-btn-primary"
                >
                  <Instagram size={15} />
                  <span>Ver Reels en Instagram</span>
                  <ExternalLink size={13} />
                </a>
                <a
                  href={`https://wa.me/${(settings.supportPhone || '5491165652990').replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="ig-btn-secondary"
                >
                  <MessageCircle size={15} />
                  <span>Consultar por WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        )}
      </div>

      <style>{`
        .ig-feed-section {
          padding: 2.75rem 0 3.25rem;
          background: #FFFFFF;
          border-top: 1px solid #E2E8F0;
        }

        .ig-header-row {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 1.25rem;
          margin-bottom: 1.4rem;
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
          font-size: clamp(1.25rem, 1.8vw, 1.7rem);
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

        .ig-follow-btn {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          background: #0F172A;
          color: #FFFFFF;
          border: 1.5px solid #0F172A;
          border-radius: 999px;
          padding: 0.6rem 1.2rem;
          font-size: 0.84rem;
          font-weight: 700;
          text-decoration: none;
          box-shadow: 0 4px 12px rgba(15, 23, 42, 0.12);
          transition: transform 0.18s ease, background 0.18s ease;
          white-space: nowrap;
        }

        .ig-follow-btn:hover {
          background: #16A34A;
          border-color: #16A34A;
          transform: translateY(-1px);
        }

        /* Real Brand Info Strip */
        .ig-trust-strip {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.9rem;
          background: #F8FAFC;
          border: 1px solid #E2E8F0;
          border-radius: 14px;
          padding: 1rem 1.25rem;
          margin-bottom: 1.5rem;
          box-shadow: 0 4px 14px rgba(15, 23, 42, 0.04);
        }

        @media (min-width: 768px) {
          .ig-trust-strip {
            grid-template-columns: 1fr auto 1fr auto 1fr;
            align-items: center;
          }
        }

        .ig-trust-item {
          display: flex;
          align-items: center;
          gap: 0.75rem;
        }

        .ig-trust-icon {
          color: #16A34A;
          flex-shrink: 0;
        }

        .ig-trust-item strong {
          display: block;
          font-family: var(--font-display);
          font-size: 0.88rem;
          font-weight: 800;
          color: #0F172A;
          line-height: 1.2;
        }

        .ig-trust-item span {
          display: block;
          font-size: 0.76rem;
          color: #64748B;
        }

        .ig-trust-divider {
          display: none;
        }

        @media (min-width: 768px) {
          .ig-trust-divider {
            display: block;
            width: 1px;
            height: 32px;
            background: #E2E8F0;
          }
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
          border: 1px solid #E2E8F0;
          border-radius: 16px;
          overflow: hidden;
          box-shadow: 0 8px 24px rgba(15, 23, 42, 0.06);
        }

        .ig-profile-embed-frame-wrap {
          width: 100%;
          background: #FAFAFA;
          display: flex;
          justify-content: center;
          padding: 0.75rem;
        }

        .ig-profile-embed-iframe {
          width: 100%;
          max-width: 960px;
          height: 490px;
          border: 0;
          border-radius: 12px;
          background: #FFFFFF;
        }

        @media (max-width: 640px) {
          .ig-profile-embed-iframe {
            height: 430px;
          }
        }

        .ig-profile-embed-bar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 1rem;
          padding: 1rem 1.25rem;
          background: #FFFFFF;
          border-top: 1px solid #E2E8F0;
        }

        .ig-profile-embed-info {
          display: flex;
          align-items: center;
          gap: 0.6rem;
          font-size: 0.85rem;
          color: #334155;
        }

        .ig-bar-icon {
          color: #E1306C;
          flex-shrink: 0;
        }

        .ig-profile-embed-actions {
          display: flex;
          align-items: center;
          gap: 0.65rem;
          flex-wrap: wrap;
        }

        .ig-btn-primary {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          background: #16A34A;
          color: #FFFFFF;
          padding: 0.55rem 1.05rem;
          border-radius: 8px;
          font-size: 0.82rem;
          font-weight: 700;
          text-decoration: none;
          transition: background 0.15s ease;
        }

        .ig-btn-primary:hover {
          background: #15803D;
        }

        .ig-btn-secondary {
          display: inline-flex;
          align-items: center;
          gap: 0.45rem;
          background: #F8FAFC;
          color: #0F172A;
          border: 1px solid #CBD5E1;
          padding: 0.55rem 1rem;
          border-radius: 8px;
          font-size: 0.82rem;
          font-weight: 700;
          text-decoration: none;
          transition: background 0.15s ease, border-color 0.15s ease;
        }

        .ig-btn-secondary:hover {
          background: #F1F5F9;
          border-color: #94A3B8;
        }

        @media (max-width: 540px) {
          .ig-follow-btn {
            width: 100%;
            justify-content: center;
          }
          .ig-profile-embed-actions {
            width: 100%;
          }
          .ig-btn-primary,
          .ig-btn-secondary {
            flex: 1;
            justify-content: center;
          }
        }
      `}</style>
    </section>
  );
};
