import React from 'react';
import { Link } from 'react-router-dom';
import {
  MapPin,
  Phone,
  ArrowRight,
  Clock,
  ShieldCheck,
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { ProductCard } from '../../components/storefront/ProductCard';
import { HeroSlider } from '../../components/storefront/HeroSlider';
import { TrustMarquee } from '../../components/storefront/TrustMarquee';
import { HorizontalScroller } from '../../components/ui/HorizontalScroller';
import { SEO } from '../../components/common/SEO';
import { InstagramFeed } from '../../components/storefront/InstagramFeed';
import { GoogleReviews } from '../../components/storefront/GoogleReviews';

interface CategoryTile {
  title: string;
  subtitle: string;
  slug: string;
  headerTitle: string;
  packshots: [string, string, string]; // [left, center, right] — all TRUE RGBA transparent PNGs
}

const CATEGORY_TILES: CategoryTile[] = [
  {
    title: 'Proteínas Whey',
    subtitle: 'Masa Muscular',
    slug: 'proteinas',
    headerTitle: 'PROTEÍNAS',
    packshots: [
      '/packshots/onefit-classic-whey.png',
      'https://cdn.shopify.com/s/files/1/0567/4716/3735/files/WheyProteinMSF.png?v=1790251671',
      'https://cdn.shopify.com/s/files/1/0794/9991/9627/files/EU_ON_GSW_5LB_DRC_6076151_ECOM-2000x2000-064a3d6_aligned.png?v=1785936063',
    ],
  },
  {
    title: 'Creatinas Puras',
    subtitle: 'Fuerza & Potencia',
    slug: 'creatinas',
    headerTitle: 'CREATINAS',
    packshots: [
      '/packshots/onefit-creatine.png',
      'https://cdn.shopify.com/s/files/1/0567/4716/3735/files/Creatine_300.png?v=1719589258',
      'https://cdn.shopify.com/s/files/1/0794/9991/9627/files/EU_ON_CreatinePowder_317g_93sv_Unflavoured_6079780_1__aligned.png?v=1787657746',
    ],
  },
  {
    title: 'Pre-Entreno',
    subtitle: 'Energía Explosiva',
    slug: 'pre-entrenos',
    headerTitle: 'PRE-ENTRENO',
    packshots: [
      '/packshots/xbody-nitroxplod.png',
      'https://cdn.shopify.com/s/files/1/0567/4716/3735/files/PumpV8-ACAI_0a4d191e-85bc-450f-9bed-63e0f4a9cb6a.png?v=1719843200',
      'https://cdn.shopify.com/s/files/1/0794/9991/9627/files/C101500_Image_01_aligned.png?v=1787570593',
    ],
  },
  {
    title: 'Combos Ahorro',
    subtitle: 'Proteína + Creatina',
    slug: 'combos',
    headerTitle: 'COMBOS',
    packshots: [
      'https://cdn.shopify.com/s/files/1/0567/4716/3735/files/PumpV8-ACAI_0a4d191e-85bc-450f-9bed-63e0f4a9cb6a.png?v=1719843200',
      '/packshots/onefit-classic-whey.png',
      'https://cdn.shopify.com/s/files/1/0794/9991/9627/files/EU_ON_CreatinePowder_317g_93sv_Unflavoured_6079780_1__aligned.png?v=1787657746',
    ],
  },
  {
    title: 'Aminoácidos',
    subtitle: 'Recuperación Rápida',
    slug: 'aminoacidos',
    headerTitle: 'AMINOÁCIDOS',
    packshots: [
      '/packshots/xbody-allamino9.png',
      'https://cdn.shopify.com/s/files/1/0567/4716/3735/files/EEAS-Aminos.png?v=1718218508',
      'https://cdn.shopify.com/s/files/1/0794/9991/9627/files/gold-standard-bcaa-train-recovery_Image_02_aligned.png?v=1787728869',
    ],
  },
  {
    title: 'Salud & Vitaminas',
    subtitle: 'Colágeno & Magnesio',
    slug: 'salud-vitaminas',
    headerTitle: 'COLÁGENO Y SALUD',
    packshots: [
      'https://cdn.shopify.com/s/files/1/0794/9991/9627/files/on-1159293_Image_01_aligned.png?v=1787569264',
      'https://cdn.shopify.com/s/files/1/0567/4716/3735/files/collagensport.png?v=1738085374',
      'https://cdn.shopify.com/s/files/1/0794/9991/9627/files/EU_ON_Magnesium_EN_NL_6080462_ECOM_aligned.png?v=1793191338',
    ],
  },
];

const BRAND_SHOWCASE = [
  {
    name: 'Star Nutrition',
    filter: 'Star Nutrition',
    logoUrl: '/brands/star-nutrition.png',
  },
  {
    name: 'ENA Sport',
    filter: 'ENA Sport',
    logoUrl: '/brands/ena-sport.svg',
  },
  {
    name: 'Optimum Nutrition',
    filter: 'Optimum Nutrition',
    logoUrl: '/brands/optimum-nutrition.svg',
  },
  {
    name: 'One Fit Nutrition',
    filter: 'Suplementos Top Gear',
    logoUrl: '/brands/one-fit.svg',
  },
  {
    name: 'Gentech',
    filter: 'Gentech',
    logoUrl: '/brands/gentech.svg',
  },
];

export const HomePage: React.FC = () => {
  const { products, settings } = useStore();

  const bestSellersRaw = products.filter((p) => p.isBestSeller);
  const bestSellers = (bestSellersRaw.length >= 4 ? bestSellersRaw : products).slice(0, 10);
  const featuredRaw = products.filter((p) => p.isFeatured);
  const featuredProducts = (featuredRaw.length >= 4 ? featuredRaw : products).slice(0, 10);

  const homeFaqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: [
      {
        '@type': 'Question',
        name: '¿Dónde queda el local de Suplementos Top en Recoleta y qué horarios tienen?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Estamos ubicados en Pres. José E. Uriburu 1163 (dentro del Gimnasio Top Shape), entre Av. Santa Fe y Arenales, Recoleta, CABA. Atendemos de Lunes a Viernes de 8:00 a 23:00 hs y Sábados de 10:00 a 18:00 hs.',
        },
      },
      {
        '@type': 'Question',
        name: '¿Tienen descuento abonando por transferencia bancaria?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Sí, tenés un 10% de descuento automático en toda la tienda abonando mediante transferencia bancaria. Al finalizar tu pedido en el checkout se aplica la bonificación de forma inmediata.',
        },
      },
      {
        '@type': 'Question',
        name: '¿Qué marcas de suplementos deportivos trabajan?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Trabajamos con líneas oficiales 100% originales de Star Nutrition, ENA Sport, Optimum Nutrition (Gold Standard), One Fit, Dymatize y Gentech. Todos los productos cuentan con precinto de seguridad de fábrica y registro ANMAT.',
        },
      },
      {
        '@type': 'Question',
        name: '¿Puedo retirar mi compra en el día sin cargo?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Sí, podés comprar online a través de la web o WhatsApp y retirar tu pedido en el día sin ningún costo de envío en nuestro punto de entrega en Recoleta (Gimnasio Top Shape).',
        },
      },
      {
        '@type': 'Question',
        name: '¿Hacen envíos a domicilio a todo el país?',
        acceptedAnswer: {
          '@type': 'Answer',
          text: 'Realizamos envíos en el día en CABA y despachos a todo el país por correo expreso con código de seguimiento online. Además, tenés retiro sin cargo en el día en nuestro local oficial de Recoleta (Pres. José E. Uriburu 1163).',
        },
      },
    ],
  };

  return (
    <div className="home-root">
      <SEO
        title="Suplementos Top Recoleta | Proteínas, Creatinas y Nutrición Deportiva CABA"
        description="Tienda oficial de suplementos deportivos en Recoleta, CABA. Retiro en el día en Gimnasio Top Shape (Pres. José E. Uriburu 1163) o envíos a todo el país. Star Nutrition, ENA Sport, Optimum Nutrition. 10% OFF transferencia."
        canonicalUrl="/"
        jsonLd={homeFaqJsonLd}
      />

      {/* 1. Interactive Hero Slider */}
      <HeroSlider />

      {/* 2. Trust strip — compact, auto-scrolling to the left */}
      <TrustMarquee />

      {/* 3. Categorías principales (Estilo ProteViking con banner verde y bundle packshots) */}
      <section className="categories-section" aria-label="Categorías principales">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="section-eyebrow">SELECCIÓN OFICIAL</span>
              <h2 className="section-title">Categorías principales</h2>
            </div>
            <Link to="/catalogo" className="section-link">
              <span>Ver todas</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          <HorizontalScroller
            ariaLabel="Categorías principales de productos"
            perView={{ mobile: 1.6, tablet: 3.2, desktop: 4.2 }}
            gapRem={0.85}
            mobilePeek={0.25}
          >
            {CATEGORY_TILES.map((cat) => (
              <Link
                key={cat.slug}
                to={`/catalogo?categoria=${cat.slug}`}
                className="cat-card-viking"
                aria-label={`${cat.title} — ${cat.subtitle}`}
              >
                <div className="cat-card-rings" aria-hidden="true" />
                <div className="cat-card-overlay-top">
                  <span className="cat-card-header-title">{cat.headerTitle}</span>
                </div>
                <div className="cat-png-stage">
                  <img
                    src={cat.packshots[0]}
                    alt=""
                    className="cat-png-item cat-png-item--left"
                    loading="lazy"
                  />
                  <img
                    src={cat.packshots[1]}
                    alt={cat.title}
                    className="cat-png-item cat-png-item--center"
                    loading="lazy"
                  />
                  <img
                    src={cat.packshots[2]}
                    alt=""
                    className="cat-png-item cat-png-item--right"
                    loading="lazy"
                  />
                </div>
              </Link>
            ))}
          </HorizontalScroller>
        </div>
      </section>

      {/* 4. Best Sellers Carousel */}
      <section className="products-showcase-section bg-secondary-section">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">Más vendidos</h2>
            <Link to="/catalogo?sort=bestseller" className="section-link">
              <span>Ver todos</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          <HorizontalScroller ariaLabel="Más vendidos" perView={{ mobile: 2, tablet: 3, desktop: 4 }} mobilePeek={0.15}>
            {bestSellers.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </HorizontalScroller>
        </div>
      </section>

      {/* 5. Dual Product Promo Banners with Atmospheric Gym Photos & Transparent Packshots */}
      <section className="promotional-banners-section">
        <div className="container">
          <div className="promo-banners-grid">
            <Link to="/catalogo?categoria=proteinas" className="promo-banner-card promo-banner-photo promo-banner-photo--whey">
              <div className="promo-banner-overlay" aria-hidden="true" />
              <div className="promo-banner-content">
                <span className="promo-badge-red">10% OFF POR TRANSFERENCIA</span>
                <h3 className="promo-title">Proteínas Whey &amp; Isolate</h3>
                <p className="promo-desc">
                  Star Nutrition, ENA True Made y One Fit en doypack de 2 lb y baldes de 3 kg.
                </p>
                <span className="promo-cta-link">
                  Ver proteínas <ArrowRight size={15} />
                </span>
              </div>
              <img
                src="https://cdn.shopify.com/s/files/1/0567/4716/3735/files/WheyProteinMSF.png?v=1790251671"
                alt="Proteínas Whey"
                className="promo-banner-packshot"
                loading="lazy"
              />
            </Link>

            <Link to="/catalogo?categoria=creatinas" className="promo-banner-card promo-banner-photo promo-banner-photo--creatine">
              <div className="promo-banner-overlay" aria-hidden="true" />
              <div className="promo-banner-content">
                <span className="promo-badge-green">6 CUOTAS SIN INTERÉS</span>
                <h3 className="promo-title">Creatinas Micronizadas 100% Puras</h3>
                <p className="promo-desc">
                  Monohidrato micronizado de ENA Sport, Star Nutrition y Optimum Nutrition.
                </p>
                <span className="promo-cta-link promo-cta-green">
                  Ver creatinas <ArrowRight size={15} />
                </span>
              </div>
              <img
                src="https://cdn.shopify.com/s/files/1/0794/9991/9627/files/EU_ON_CreatinePowder_317g_93sv_Unflavoured_6079780_1__aligned.png?v=1787657746"
                alt="Creatinas Micronizadas"
                className="promo-banner-packshot"
                loading="lazy"
              />
            </Link>
          </div>
        </div>
      </section>

      {/* 6. Featured Products Carousel */}
      <section className="products-showcase-section bg-secondary-section">
        <div className="container">
          <div className="section-header">
            <h2 className="section-title">Destacados del mes</h2>
            <Link to="/catalogo" className="section-link">
              <span>Ver catálogo</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          <HorizontalScroller ariaLabel="Destacados del mes" perView={{ mobile: 2, tablet: 3, desktop: 4 }} mobilePeek={0.15}>
            {featuredProducts.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </HorizontalScroller>
        </div>
      </section>

      {/* 7. Brands Showcase with Clean Brand Badges & Deep Shadows */}
      <section className="brands-strip-section" aria-label="Marcas oficiales de suplementación">
        <div className="container">
          <div className="section-header">
            <div>
              <span className="section-eyebrow">DISTRIBUCIÓN OFICIAL</span>
              <h2 className="section-title">Nuestras Marcas</h2>
            </div>
            <Link to="/catalogo" className="section-link">
              <span>Ver catálogo completo</span>
              <ArrowRight size={16} />
            </Link>
          </div>

          <div className="brands-showcase-grid">
            {BRAND_SHOWCASE.map((brand) => (
              <Link
                key={brand.name}
                to={`/catalogo?marca=${encodeURIComponent(brand.filter)}`}
                className="brand-pack-card"
                aria-label={`Ver suplementos de ${brand.name}`}
                title={`Ver productos de ${brand.name}`}
              >
                <img
                  src={brand.logoUrl}
                  alt={`Logo oficial ${brand.name}`}
                  className="brand-logo-img"
                  loading="lazy"
                />
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* 8. Google Reviews Moving Carousel */}
      <GoogleReviews />

      {/* 8. Recoleta Pickup & Real Google Map */}
      <section className="location-callout-section">
        <div className="container">
          <div className="location-callout-card">
            <div className="location-info-side">
              <h2 className="location-heading">Retiro sin cargo en Recoleta</h2>
              <div className="location-gym-badge">
                <span className="gym-tag">Gimnasio Top Shape</span>
              </div>
              <p className="location-address">
                <MapPin size={18} className="text-accent" />
                <span>Pres. José E. Uriburu 1163 (entre Av. Santa Fe y Arenales) — Recoleta, CABA</span>
              </p>
              <p className="location-hours">
                <Clock size={17} className="text-muted" />
                <span>{settings.hoursDescription}</span>
              </p>
              <p className="location-details-text">
                Comprá online y pasá a retirar tu pedido en el día presentando tu DNI en <strong>Gimnasio Top Shape</strong>, o pedí envío a domicilio a todo el país.
              </p>

              <div className="location-actions">
                <a
                  href="https://maps.google.com/?q=Gimnasio+Top+Shape,+Pres.+Jose+Evaristo+Uriburu+1163,+Recoleta,+Buenos+Aires"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary btn-sm"
                >
                  <MapPin size={15} />
                  <span>Cómo llegar en Google Maps</span>
                </a>
                <a
                  href={`https://wa.me/${(settings.supportPhone || '5491165652990').replace(/[^0-9]/g, '')}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-secondary btn-sm"
                >
                  <Phone size={15} />
                  <span>Consultas por WhatsApp</span>
                </a>
              </div>
            </div>

            <div className="location-map-side">
              <iframe
                title="Mapa Suplementos Top — Gimnasio Top Shape, Pres. José E. Uriburu 1163, Recoleta"
                src="https://maps.google.com/maps?q=Pres.+Jose+E.+Uriburu+1163,+Recoleta,+Buenos+Aires&t=&z=16&ie=UTF8&iwloc=&output=embed"
                width="100%"
                height="100%"
                style={{ border: 0, minHeight: '260px', display: 'block' }}
                loading="lazy"
                allowFullScreen
              />
            </div>
          </div>
        </div>
      </section>

      {/* 9. Human Community & Instagram Reels (Estilo ProteViking) */}
      <InstagramFeed />

      {/* 10. Local SEO Semantic Authority Section — Individual Cards */}
      <section className="seo-local-authority-section" aria-label="Información local de Suplementos Top en Recoleta">
        <div className="container">
          <div className="seo-authority-header">
            <span className="section-eyebrow">SEDE OFICIAL CABA</span>
            <h2 className="seo-authority-title">
              Tu Tienda de Suplementos Deportivos en Recoleta · Gimnasio Top Shape
            </h2>
          </div>

          <div className="seo-authority-grid">
            <article className="seo-authority-item">
              <div className="seo-authority-item-head">
                <span className="seo-authority-icon">
                  <MapPin size={18} />
                </span>
                <span className="seo-authority-tag">UBICACIÓN ESTRATÉGICA</span>
              </div>
              <h3>Sede Recoleta / Barrio Norte</h3>
              <p>
                Estamos ubicados en <strong>Pres. José E. Uriburu 1163</strong> (entre Av. Santa Fe y Arenales), a solo una cuadra de Av. Pueyrredón y a pasos de la estación Pueyrredón (Subte Líneas D y H). Zona de fácil acceso en CABA con múltiples líneas de transporte.
              </p>
            </article>

            <article className="seo-authority-item">
              <div className="seo-authority-item-head">
                <span className="seo-authority-icon">
                  <Clock size={18} />
                </span>
                <span className="seo-authority-tag">RETIRO EN EL DÍA</span>
              </div>
              <h3>Mostrador Gimnasio Top Shape</h3>
              <p>
                Comprá online con <strong>10% OFF por transferencia</strong> y retirá tu proteína, creatina o pre-entreno en el día sin costo de envío. Horarios amplios de Lunes a Viernes de 8:00 a 23:00 hs y Sábados de 10:00 a 18:00 hs.
              </p>
            </article>

            <article className="seo-authority-item">
              <div className="seo-authority-item-head">
                <span className="seo-authority-icon">
                  <ShieldCheck size={18} />
                </span>
                <span className="seo-authority-tag">CALIDAD CERTIFICADA</span>
              </div>
              <h3>Marcas Oficiales ANMAT</h3>
              <p>
                Punto de venta autorizado de <strong>Star Nutrition, ENA Sport, Optimum Nutrition (Gold Standard), One Fit, Dymatize y Gentech</strong>. Suplementos 100% originales con precinto de seguridad y vencimiento visible.
              </p>
            </article>
          </div>
        </div>
      </section>

      <style>{`
        .home-root {
          display: flex;
          flex-direction: column;
          gap: 0;
        }

        /* 3. Categorías principales (Fondo verde estudio + PNG reales oficiales sin fondo) */
        .categories-section {
          padding: 2rem 0 1.5rem;
          background: var(--color-bg-main);
        }
        .cat-card-viking {
          position: relative;
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          aspect-ratio: 1 / 1;
          border-radius: 20px;
          overflow: hidden;
          text-decoration: none;
          background: radial-gradient(
            circle at 52% 64%,
            #76C832 0%,
            #57A622 48%,
            #3A7815 100%
          );
          box-shadow: 0 8px 22px rgba(20, 60, 12, 0.16);
          transition: transform 0.25s ease, box-shadow 0.25s ease;
        }
        .cat-card-viking:hover {
          transform: translateY(-4px);
          box-shadow: 0 16px 32px -6px rgba(20, 60, 12, 0.26);
        }
        .cat-card-rings {
          position: absolute;
          inset: 0;
          background:
            radial-gradient(circle at 52% 68%, rgba(255, 255, 255, 0.16) 0%, rgba(255, 255, 255, 0.16) 36%, transparent 36.5%),
            radial-gradient(circle at 52% 68%, rgba(255, 255, 255, 0.09) 0%, rgba(255, 255, 255, 0.09) 56%, transparent 56.5%);
          pointer-events: none;
          z-index: 1;
        }
        .cat-card-overlay-top {
          position: relative;
          z-index: 4;
          padding: 0.85rem 0.95rem 0;
          pointer-events: none;
        }
        .cat-card-header-title {
          font-family: var(--font-display);
          font-size: clamp(0.92rem, 1.25vw, 1.12rem);
          font-weight: 900;
          letter-spacing: 0.03em;
          text-transform: uppercase;
          color: #FFFFFF;
          text-shadow: 0 2px 6px rgba(15, 45, 8, 0.3);
          display: block;
          line-height: 1.1;
        }
        .cat-png-stage {
          position: relative;
          z-index: 2;
          flex: 1;
          width: 100%;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0.15rem 0.4rem 1.05rem;
        }
        .cat-png-item {
          object-fit: contain;
          user-select: none;
          filter: drop-shadow(0 12px 16px rgba(12, 42, 6, 0.36));
          transition: transform 0.28s ease;
        }
        .cat-png-item--center {
          position: relative;
          z-index: 3;
          height: 84%;
          max-height: 188px;
          max-width: 72%;
        }
        .cat-png-item--left {
          position: absolute;
          left: 3%;
          top: 50%;
          transform: translateY(-54%);
          z-index: 2;
          height: 72%;
          max-height: 158px;
          max-width: 54%;
        }
        .cat-png-item--right {
          position: absolute;
          right: 3%;
          top: 50%;
          transform: translateY(-54%);
          z-index: 2;
          height: 72%;
          max-height: 158px;
          max-width: 54%;
        }
        .cat-card-viking:hover .cat-png-item--center {
          transform: translateY(-4px) scale(1.045);
        }
        .cat-card-viking:hover .cat-png-item--left {
          transform: translateY(-54%) translateX(-3px) scale(1.03);
        }
        .cat-card-viking:hover .cat-png-item--right {
          transform: translateY(-54%) translateX(3px) scale(1.03);
        }

        /* 4. Products Showcase */
        .products-showcase-section {
          padding: 2rem 0;
          background-color: var(--color-bg-main);
        }
        .bg-secondary-section {
          background-color: #F1F5F9;
          border-top: 1px solid #E2E8F0;
          border-bottom: 1px solid #E2E8F0;
        }

        /* 5. Promotional Banners with Real Packshots */
        .promotional-banners-section {
          padding: 0.75rem 0 2.25rem;
          background-color: var(--color-bg-main);
        }
        .promo-banners-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 1.25rem;
        }
        @media (min-width: 768px) {
          .promo-banners-grid {
            grid-template-columns: repeat(2, 1fr);
          }
        }
        .promo-banner-card {
          position: relative;
          border-radius: 14px;
          padding: 1.5rem;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 1rem;
          border: 1px solid #1E293B;
          text-decoration: none;
          overflow: hidden;
          min-height: 170px;
          box-shadow: 0 10px 26px -10px rgba(15, 23, 42, 0.28);
          transition: transform 0.22s ease, box-shadow 0.22s ease;
        }
        .promo-banner-photo {
          background-color: #0B0E14;
          background-size: cover;
          background-position: center;
          color: #FFFFFF;
        }
        .promo-banner-photo--whey {
          background-image: url('https://images.unsplash.com/photo-1517838277536-f5f99be501cd?auto=format&fit=crop&w=1200&q=80');
        }
        .promo-banner-photo--creatine {
          background-image: url('https://images.unsplash.com/photo-1541534741688-6078c6bfb5c5?auto=format&fit=crop&w=1200&q=80');
        }
        .promo-banner-overlay {
          position: absolute;
          inset: 0;
          z-index: 1;
          background: linear-gradient(
            95deg,
            rgba(11, 14, 20, 0.90) 0%,
            rgba(11, 14, 20, 0.74) 58%,
            rgba(11, 14, 20, 0.45) 100%
          );
          pointer-events: none;
        }
        .promo-banner-photo .promo-title {
          color: #FFFFFF;
          text-shadow: 0 2px 10px rgba(0, 0, 0, 0.5);
        }
        .promo-banner-photo .promo-desc {
          color: #E2E8F0;
          text-shadow: 0 1px 4px rgba(0, 0, 0, 0.45);
        }
        @media (max-width: 480px) {
          .promo-banner-card {
            padding: 1.2rem 1rem;
            gap: 0.65rem;
          }
          .promo-banner-packshot {
            width: 102px !important;
            height: 112px !important;
          }
          .promo-title {
            font-size: 1.12rem !important;
          }
          .promo-desc {
            font-size: 0.78rem !important;
          }
        }
        .promo-banner-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 14px 30px -10px rgba(15, 23, 42, 0.35);
        }
        .promo-banner-content {
          position: relative;
          z-index: 2;
          display: flex;
          flex-direction: column;
          align-items: flex-start;
          gap: 0.5rem;
          flex: 1;
        }
        .promo-badge-red {
          font-size: 0.65rem;
          font-weight: 800;
          letter-spacing: 0.06em;
          background-color: var(--color-accent);
          color: #FFFFFF;
          padding: 0.24rem 0.6rem;
          border-radius: 5px;
        }
        .promo-badge-green {
          font-size: 0.65rem;
          font-weight: 800;
          letter-spacing: 0.06em;
          background-color: #16A34A;
          color: #FFFFFF;
          padding: 0.24rem 0.6rem;
          border-radius: 5px;
        }
        .promo-title {
          font-size: 1.32rem;
          font-weight: 800;
          line-height: 1.2;
          letter-spacing: -0.01em;
          margin: 0;
        }
        .promo-desc {
          font-size: 0.82rem;
          line-height: 1.45;
          margin: 0;
        }
        .promo-cta-link {
          display: inline-flex;
          align-items: center;
          gap: 0.35rem;
          font-size: 0.82rem;
          font-weight: 700;
          color: #FFFFFF;
          margin-top: 0.25rem;
          transition: color 0.15s ease;
        }
        .promo-cta-link:hover {
          color: var(--color-accent);
        }
        .promo-cta-green:hover {
          color: #4ADE80;
        }
        .promo-banner-packshot {
          position: relative;
          z-index: 2;
          width: 126px;
          height: 136px;
          object-fit: contain;
          background: transparent;
          border-radius: 0;
          padding: 0;
          flex-shrink: 0;
          filter: drop-shadow(0 12px 20px rgba(0, 0, 0, 0.7));
          transition: transform 0.25s ease;
        }
        .promo-banner-card:hover .promo-banner-packshot {
          transform: scale(1.06) translateY(-2px);
        }
        @media (min-width: 900px) {
          .promo-banner-packshot {
            width: 148px;
            height: 158px;
          }
        }

        /* 7. Brands Showcase with Official Brand Logos */
        .brands-strip-section {
          padding: 2.5rem 0;
          background-color: #FFFFFF;
          border-bottom: 1px solid var(--color-border);
        }
        .brands-showcase-grid {
          display: grid;
          grid-template-columns: repeat(2, 1fr);
          gap: 0.9rem;
        }
        @media (min-width: 640px) {
          .brands-showcase-grid {
            grid-template-columns: repeat(3, 1fr);
            gap: 1.1rem;
          }
        }
        @media (min-width: 992px) {
          .brands-showcase-grid {
            grid-template-columns: repeat(5, 1fr);
            gap: 1.2rem;
          }
        }
        .brand-pack-card {
          background: #FFFFFF;
          border: 1.5px solid #E2E8F0;
          border-radius: 14px;
          height: 88px;
          padding: 0.9rem 1.25rem;
          display: flex;
          align-items: center;
          justify-content: center;
          text-decoration: none;
          min-width: 0;
          overflow: hidden;
          box-shadow: 0 4px 14px rgba(15, 23, 42, 0.05);
          transition: transform 0.22s ease, box-shadow 0.22s ease, border-color 0.22s ease;
        }
        .brand-pack-card:hover {
          border-color: #16A34A;
          box-shadow: 0 10px 24px -4px rgba(15, 23, 42, 0.11);
          transform: translateY(-3px);
        }
        .brand-logo-img {
          max-height: 44px;
          max-width: 100%;
          width: auto;
          object-fit: contain;
          display: block;
          mix-blend-mode: multiply;
          transition: transform 0.22s ease;
        }
        .brand-pack-card:hover .brand-logo-img {
          transform: scale(1.05);
        }
        @media (max-width: 639px) {
          .brands-showcase-grid {
            grid-template-columns: repeat(2, 1fr);
            gap: 0.7rem;
          }
          .brand-pack-card {
            height: 76px;
            padding: 0.75rem 0.9rem;
          }
          .brand-pack-card:last-child:nth-child(odd) {
            grid-column: 1 / -1;
            max-width: 220px;
            width: 100%;
            justify-self: center;
          }
          .brand-logo-img {
            max-height: 36px;
          }
        }

        /* 8. Location Callout with Real Map */
        .location-callout-section {
          padding: 2rem 0 1rem;
          background-color: var(--color-bg-main);
        }
        .location-callout-card {
          background: var(--color-bg-card);
          border: 1px solid var(--color-border);
          border-radius: 12px;
          overflow: hidden;
          display: grid;
          grid-template-columns: 1fr;
        }
        @media (min-width: 900px) {
          .location-callout-card {
            grid-template-columns: 1.15fr 0.85fr;
          }
        }
        .location-info-side {
          padding: 1.5rem 1.25rem;
          display: flex;
          flex-direction: column;
          justify-content: center;
        }
        @media (min-width: 768px) {
          .location-info-side {
            padding: 2.25rem;
          }
        }
        @media (max-width: 540px) {
          .location-actions {
            flex-direction: column;
            width: 100%;
            gap: 0.6rem;
          }
          .location-actions .btn {
            width: 100%;
            justify-content: center;
          }
        }
        .location-heading {
          font-size: 1.5rem;
          font-weight: 800;
          color: var(--color-text-main);
          margin: 0 0 0.5rem;
          letter-spacing: -0.02em;
        }
        .location-gym-badge {
          margin-bottom: 0.75rem;
        }
        .gym-tag {
          display: inline-flex;
          align-items: center;
          font-family: var(--font-display);
          font-size: 0.72rem;
          font-weight: 800;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          background: var(--color-accent-light);
          color: var(--color-accent);
          border: 1px solid rgba(240, 16, 58, 0.3);
          padding: 0.2rem 0.65rem;
          border-radius: var(--radius-full);
        }
        .location-address,
        .location-hours {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.88rem;
          margin-bottom: 0.5rem;
          font-weight: 600;
          color: var(--color-text-main);
        }
        .location-hours {
          font-weight: 500;
          color: var(--color-text-muted);
          margin-bottom: 1rem;
        }
        .location-details-text {
          font-size: 0.84rem;
          color: var(--color-text-muted);
          line-height: 1.5;
          margin-bottom: 1.25rem;
          max-width: 520px;
        }
        .location-actions {
          display: flex;
          gap: 0.75rem;
          flex-wrap: wrap;
        }
        .location-map-side {
          position: relative;
          min-height: 260px;
          background: var(--color-bg-secondary);
          border-top: 1px solid var(--color-border);
        }
        @media (min-width: 900px) {
          .location-map-side {
            border-top: none;
            border-left: 1px solid var(--color-border);
          }
        }

        /* 9. SEO Local Authority Section — Individual Cards */
        .seo-local-authority-section {
          padding: 2.75rem 0 3.25rem;
          background: #F8FAFC;
          border-top: 1px solid #E2E8F0;
        }
        .seo-authority-header {
          text-align: center;
          margin-bottom: 1.75rem;
        }
        .seo-authority-title {
          font-family: var(--font-display);
          font-size: clamp(1.25rem, 2vw, 1.55rem);
          font-weight: 800;
          color: #0F172A;
          letter-spacing: -0.02em;
          margin: 0.25rem 0 0;
          line-height: 1.25;
        }
        .seo-authority-grid {
          display: grid;
          grid-template-columns: 1fr;
          gap: 1rem;
        }
        @media (min-width: 768px) {
          .seo-authority-grid {
            grid-template-columns: repeat(3, 1fr);
            gap: 1.25rem;
          }
        }
        .seo-authority-item {
          display: flex;
          flex-direction: column;
          gap: 0.6rem;
          background: #FFFFFF;
          border: 1.5px solid #E2E8F0;
          border-radius: 16px;
          padding: 1.45rem 1.35rem;
          box-shadow: 0 6px 20px rgba(15, 23, 42, 0.05);
          transition: transform 0.2s ease, box-shadow 0.2s ease, border-color 0.2s ease;
        }
        .seo-authority-item:hover {
          transform: translateY(-2px);
          border-color: #CBD5E1;
          box-shadow: 0 12px 26px -6px rgba(15, 23, 42, 0.09);
        }
        .seo-authority-item-head {
          display: flex;
          align-items: center;
          gap: 0.6rem;
          margin-bottom: 0.1rem;
        }
        .seo-authority-icon {
          width: 34px;
          height: 34px;
          border-radius: 10px;
          background: #F0FDF4;
          border: 1px solid #DCFCE7;
          color: #16A34A;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .seo-authority-tag {
          font-size: 0.7rem;
          font-weight: 800;
          letter-spacing: 0.07em;
          color: var(--color-accent);
          text-transform: uppercase;
        }
        .seo-authority-item h3 {
          font-family: var(--font-display);
          font-size: 1.08rem;
          font-weight: 800;
          color: #0F172A;
          margin: 0;
          letter-spacing: -0.01em;
        }
        .seo-authority-item p {
          font-size: 0.87rem;
          color: #475569;
          line-height: 1.6;
          margin: 0;
        }
        .seo-authority-item p strong {
          color: #0F172A;
        }

        /* NEON THEME HOME PAGE OVERRIDES */
        /* Tarjetas de categoría: placa blanca completa (los packshots vienen con fondo blanco) */
        [data-theme="neon"] .cat-pack-stage {
          background: #FFFFFF !important;
          border: 2px solid #1E293B !important;
          padding: 1.9rem 0.6rem 0.6rem !important;
        }
        [data-theme="neon"] .categories-section {
          padding-bottom: 0.25rem !important;
        }
        [data-theme="neon"] .cat-pack-title {
          margin-top: 0.35rem !important;
        }
        [data-theme="neon"] .cat-pack-stage:hover {
          border-color: #00FF66 !important;
          box-shadow: 0 0 16px rgba(0, 255, 102, 0.25) !important;
        }
        [data-theme="neon"] .cat-pack-title {
          color: #F8FAFC !important;
        }
        [data-theme="neon"] .cat-pack-subtitle {
          color: #94A3B8 !important;
        }
        [data-theme="neon"] .brand-pack-card {
          background: #121824 !important;
          border-color: #1E293B !important;
        }
        [data-theme="neon"] .brand-pack-card:hover {
          border-color: #00FF66 !important;
          box-shadow: 0 0 16px rgba(0, 255, 102, 0.22) !important;
        }
        [data-theme="neon"] .brand-pack-name {
          color: #F8FAFC !important;
        }
        [data-theme="neon"] .location-callout-card {
          background: #121824 !important;
          border-color: #1E293B !important;
        }
        [data-theme="neon"] .location-heading {
          color: #F8FAFC !important;
        }
        [data-theme="neon"] .location-address {
          color: #F8FAFC !important;
        }
        [data-theme="neon"] .location-hours,
        [data-theme="neon"] .location-details-text {
          color: #94A3B8 !important;
        }
        [data-theme="neon"] .location-map-side {
          background: #0E141E !important;
          border-color: #1E293B !important;
        }
        [data-theme="neon"] .seo-authority-card {
          background: #121824 !important;
          border-color: #1E293B !important;
        }
        [data-theme="neon"] .seo-authority-title,
        [data-theme="neon"] .seo-authority-item h3 {
          color: #F8FAFC !important;
        }
        [data-theme="neon"] .seo-authority-item p {
          color: #94A3B8 !important;
        }
        [data-theme="neon"] .btn-outline {
          background: transparent !important;
          border: 1.5px solid #00FF66 !important;
          color: #00FF66 !important;
        }
        [data-theme="neon"] .btn-outline:hover {
          background: #00FF66 !important;
          color: #0B0E14 !important;
        }
      `}</style>
    </div>
  );
};
