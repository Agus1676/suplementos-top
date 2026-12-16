import React, { useState, useEffect } from 'react';
import QRCode from 'qrcode';
import { 
  Save, 
  Check, 
  MapPin, 
  Truck, 
  Store, 
  CreditCard, 
  Download, 
  Upload, 
  RotateCcw, 
  ShieldCheck,
  AlertCircle,
  Instagram,
  Star,
  Plus,
  Trash2,
  Lock,
  Copy
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatARS } from '../../lib/utils';
import { compressImageFileToDataUrl } from '../../lib/imageUpload';
import {
  testOrderEmailApi,
  fetchAdmin2faStatusApi,
  setup2faApi,
  enable2faApi,
  disable2faApi,
} from '../../lib/api';
import { GoogleReviewEntry } from '../../types';

export const AdminSettings: React.FC = () => {
  const { settings, updateSettings, products, orders, resetToFactoryProducts } = useStore();
  const [formData, setFormData] = useState(settings);
  const [reelUrlsText, setReelUrlsText] = useState((settings.instagramReelUrls || []).join('\n'));
  const [newRevName, setNewRevName] = useState('');
  const [newRevDate, setNewRevDate] = useState('');
  const [newRevRating, setNewRevRating] = useState(5);
  const [newRevComment, setNewRevComment] = useState('');
  const [newRevPhotoUrl, setNewRevPhotoUrl] = useState('');
  const [savedSuccess, setSavedSuccess] = useState(false);
  const [testingEmail, setTestingEmail] = useState(false);
  const [testEmailResult, setTestEmailResult] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [importMessage, setImportMessage] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  // 2FA TOTP Security State
  const [twoFaEnabled, setTwoFaEnabled] = useState(false);
  const [twoFaSource, setTwoFaSource] = useState('db');
  const [twoFaSetup, setTwoFaSetup] = useState<{ secret: string; qrDataUrl: string } | null>(null);
  const [twoFaCode, setTwoFaCode] = useState('');
  const [twoFaLoading, setTwoFaLoading] = useState(false);
  const [twoFaMsg, setTwoFaMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);

  useEffect(() => {
    let active = true;
    fetchAdmin2faStatusApi().then((st) => {
      if (!active || !st) return;
      setTwoFaEnabled(st.twoFactorEnabled);
      setTwoFaSource(st.twoFactorSource);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleStart2faSetup = async () => {
    setTwoFaLoading(true);
    setTwoFaMsg(null);
    const res = await setup2faApi();
    if (res.ok && res.secret && res.otpauthUrl) {
      const qrDataUrl = await QRCode.toDataURL(res.otpauthUrl, { width: 200, margin: 2 });
      setTwoFaSetup({ secret: res.secret, qrDataUrl });
      setTwoFaCode('');
    } else {
      setTwoFaMsg({ type: 'error', text: res.error || 'No se pudo iniciar la configuración 2FA.' });
    }
    setTwoFaLoading(false);
  };

  const handleEnable2fa = async () => {
    if (twoFaCode.length !== 6) return;
    setTwoFaLoading(true);
    setTwoFaMsg(null);
    const res = await enable2faApi(twoFaCode);
    setTwoFaLoading(false);
    if (res.ok) {
      setTwoFaEnabled(true);
      setTwoFaSetup(null);
      setTwoFaCode('');
      setTwoFaMsg({ type: 'success', text: '¡2FA TOTP activado! En tu próximo ingreso al panel te pedirá el código de 6 dígitos.' });
    } else {
      setTwoFaMsg({ type: 'error', text: res.error || 'Código inválido.' });
    }
  };

  const handleDisable2fa = async () => {
    if (twoFaCode.length !== 6) {
      setTwoFaMsg({ type: 'error', text: 'Ingresá tu código actual de 6 dígitos para desactivar 2FA.' });
      return;
    }
    setTwoFaLoading(true);
    setTwoFaMsg(null);
    const res = await disable2faApi(twoFaCode);
    setTwoFaLoading(false);
    if (res.ok) {
      setTwoFaEnabled(false);
      setTwoFaCode('');
      setTwoFaMsg({ type: 'success', text: '2FA desactivado correctamente.' });
    } else {
      setTwoFaMsg({ type: 'error', text: res.error || 'No se pudo desactivar 2FA.' });
    }
  };

  const handleTestOrderEmail = async () => {
    setTestingEmail(true);
    setTestEmailResult(null);
    const res = await testOrderEmailApi(formData.supportEmail);
    setTestingEmail(false);
    if (res.ok) {
      setTestEmailResult({
        type: 'success',
        text: `¡Email de prueba enviado correctamente a ${res.deliveredTo || formData.supportEmail}! Revisá tu bandeja de entrada o Spam.`,
      });
    } else {
      setTestEmailResult({
        type: 'error',
        text: res.error || 'No se pudo enviar el email de prueba.',
      });
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const parsedReels = reelUrlsText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);
    const nextSettings = {
      ...formData,
      instagramReelUrls: parsedReels,
    };
    setFormData(nextSettings);
    updateSettings(nextSettings);
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleAddGoogleReview = () => {
    if (!newRevName.trim() || !newRevComment.trim()) return;
    const entry: GoogleReviewEntry = {
      id: `grev-${Date.now()}`,
      name: newRevName.trim(),
      date: newRevDate.trim() || 'Reseña en Google',
      rating: newRevRating,
      comment: newRevComment.trim(),
      photoUrl: newRevPhotoUrl.trim() || undefined,
    };
    const updatedReviews = [entry, ...(formData.googleReviews || [])];
    const nextSettings = { ...formData, googleReviews: updatedReviews };
    setFormData(nextSettings);
    updateSettings(nextSettings);
    setNewRevName('');
    setNewRevDate('');
    setNewRevRating(5);
    setNewRevComment('');
    setNewRevPhotoUrl('');
    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 2500);
  };

  const handleRemoveGoogleReview = (id: string) => {
    const updatedReviews = (formData.googleReviews || []).filter((r) => r.id !== id);
    const nextSettings = { ...formData, googleReviews: updatedReviews };
    setFormData(nextSettings);
    updateSettings(nextSettings);
  };

  const handleExportBackup = () => {
    const backupData = {
      timestamp: new Date().toISOString(),
      version: '2.0-suplementos-top',
      storeName: formData.storeName,
      settings: formData,
      products,
      orders,
    };

    const blob = new Blob([JSON.stringify(backupData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `suplementos_top_backup_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportBackup = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      try {
        const content = event.target?.result as string;
        const parsed = JSON.parse(content);
        if (parsed.settings) {
          setFormData((prev) => ({ ...prev, ...parsed.settings }));
          updateSettings(parsed.settings);
        }
        if (parsed.products && Array.isArray(parsed.products)) {
          localStorage.setItem('st_products_v1', JSON.stringify(parsed.products));
        }
        if (parsed.orders && Array.isArray(parsed.orders)) {
          localStorage.setItem('st_orders_v1', JSON.stringify(parsed.orders));
        }
        setImportMessage({ type: 'success', text: '¡Copia de seguridad restaurada con éxito! Recargando datos...' });
        setTimeout(() => {
          window.location.reload();
        }, 1500);
      } catch (err) {
        setImportMessage({ type: 'error', text: 'El archivo de respaldo no es válido o está dañado.' });
      }
    };
    reader.readAsText(file);
  };

  const handleFactoryReset = () => {
    if (window.confirm('¿Seguro que deseás restaurar el catálogo oficial de fábrica? Esto volverá a cargar los 14 suplementos originales (Star, ENA, Optimum, One Fit).')) {
      resetToFactoryProducts();
      setImportMessage({ type: 'success', text: '¡Catálogo original restaurado exitosamente!' });
      setTimeout(() => setImportMessage(null), 3000);
    }
  };

  return (
    <div className="admin-settings-page">
      <div className="page-header">
        <div>
          <h1>Configuración de la Tienda</h1>
          <p className="text-muted">
            Gestioná los datos comerciales de <strong>Suplementos Top</strong>, dirección en el <strong>Gimnasio Top Shape</strong>, WhatsApp oficial y copias de seguridad.
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="settings-form">
        {savedSuccess && (
          <div className="alert-banner alert-success">
            <Check size={18} />
            <span>¡Configuración guardada y actualizada exitosamente!</span>
          </div>
        )}

        {importMessage && (
          <div className={`alert-banner ${importMessage.type === 'success' ? 'alert-success' : 'alert-error'}`}>
            {importMessage.type === 'success' ? <Check size={18} /> : <AlertCircle size={18} />}
            <span>{importMessage.text}</span>
          </div>
        )}

        {/* Identity & Contact */}
        <div className="card settings-card">
          <div className="card-title-icon">
            <Store size={20} className="text-accent" />
            <h2>Identidad Comercial &amp; Contacto</h2>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label">Nombre de la Tienda</label>
              <input
                type="text"
                className="form-input"
                value={formData.storeName}
                onChange={(e) => setFormData({ ...formData, storeName: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">WhatsApp Oficial (Despachos y Ventas)</label>
              <input
                type="text"
                className="form-input"
                value={formData.supportPhone}
                onChange={(e) => setFormData({ ...formData, supportPhone: e.target.value })}
              />
              <span className="field-hint">Número oficial del negocio: 11 6565-2990</span>
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label">Email Oficial del Cliente / Notificaciones</label>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap' }}>
                <input
                  type="email"
                  className="form-input"
                  style={{ flex: 1, minWidth: '210px' }}
                  value={formData.supportEmail}
                  onChange={(e) => setFormData({ ...formData, supportEmail: e.target.value })}
                />
                <button
                  type="button"
                  onClick={handleTestOrderEmail}
                  disabled={testingEmail}
                  className="btn-secondary-action"
                  style={{ height: '42px', whiteSpace: 'nowrap' }}
                >
                  {testingEmail ? 'Enviando...' : 'Probar aviso de venta'}
                </button>
              </div>
              <span className="field-hint">A este correo se envían los avisos de nuevas compras realizadas en la web.</span>
              {testEmailResult && (
                <div
                  className={`alert-banner ${testEmailResult.type === 'success' ? 'alert-success' : 'alert-error'}`}
                  style={{ padding: '8px 12px', fontSize: '0.8rem', marginTop: '4px' }}
                >
                  <span>{testEmailResult.text}</span>
                </div>
              )}
            </div>

            <div className="form-group">
              <label className="form-label">Instagram Oficial</label>
              <input
                type="text"
                className="form-input"
                value={formData.instagram}
                onChange={(e) => setFormData({ ...formData, instagram: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* Logistics & Location */}
        <div className="card settings-card">
          <div className="card-title-icon">
            <MapPin size={20} className="text-accent" />
            <h2>Punto de Retiro &amp; Horarios (Recoleta)</h2>
          </div>

          <div className="form-group">
            <label className="form-label">Dirección de Retiro Presencial</label>
            <input
              type="text"
              className="form-input"
              value={formData.pickupAddress}
              onChange={(e) => setFormData({ ...formData, pickupAddress: e.target.value })}
            />
            <span className="field-hint">Pres. José E. Uriburu 1163 (Gimnasio Top Shape), entre Av. Santa Fe y Arenales — Recoleta, CABA</span>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label">Horarios de Atención</label>
              <input
                type="text"
                className="form-input"
                value={formData.hoursDescription}
                onChange={(e) => setFormData({ ...formData, hoursDescription: e.target.value })}
              />
              <span className="field-hint">Lunes a Viernes de 8:00 a 23:00 hs | Sábados de 10:00 a 18:00 hs</span>
            </div>

            <div className="form-group">
              <label className="form-label">Dirección de Despacho de Envíos</label>
              <input
                type="text"
                className="form-input"
                value={formData.dispatchAddress}
                onChange={(e) => setFormData({ ...formData, dispatchAddress: e.target.value })}
              />
            </div>
          </div>
        </div>

        {/* Shipping Rates */}
        <div className="card settings-card">
          <div className="card-title-icon">
            <Truck size={20} className="text-accent" />
            <h2>Tarifas de Logística &amp; Envíos</h2>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label">Tarifa Base CABA (Centavos)</label>
              <input
                type="number"
                className="form-input"
                value={formData.flatShippingRateInCents}
                onChange={(e) => setFormData({ ...formData, flatShippingRateInCents: Number(e.target.value) })}
              />
              <span className="field-hint">Equivale a {formatARS(formData.flatShippingRateInCents)}</span>
            </div>

            <div className="form-group" style={{ gridColumn: '1 / -1', marginTop: '0.5rem' }}>
              <label className="form-label" style={{ fontWeight: 800 }}>Tarifas de Envío por Zona (según mapa oficial logístico)</label>
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.75rem', marginTop: '0.35rem' }}>
                <div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#DB2777' }}>🟣 CABA</span>
                  <input
                    type="number"
                    className="form-input"
                    value={formData.shippingRates?.cabaInCents ?? 500000}
                    onChange={(e) => setFormData({
                      ...formData,
                      shippingRates: {
                        cabaInCents: Number(e.target.value),
                        gba1InCents: formData.shippingRates?.gba1InCents ?? 670000,
                        gba2InCents: formData.shippingRates?.gba2InCents ?? 870000,
                        gba3InCents: formData.shippingRates?.gba3InCents ?? 970000,
                        interiorInCents: formData.shippingRates?.interiorInCents ?? 990000,
                      }
                    })}
                  />
                  <span className="field-hint">{formatARS(formData.shippingRates?.cabaInCents ?? 500000)}</span>
                </div>

                <div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#0D9488' }}>🟢 GBA 1</span>
                  <input
                    type="number"
                    className="form-input"
                    value={formData.shippingRates?.gba1InCents ?? 670000}
                    onChange={(e) => setFormData({
                      ...formData,
                      shippingRates: {
                        cabaInCents: formData.shippingRates?.cabaInCents ?? 500000,
                        gba1InCents: Number(e.target.value),
                        gba2InCents: formData.shippingRates?.gba2InCents ?? 870000,
                        gba3InCents: formData.shippingRates?.gba3InCents ?? 970000,
                        interiorInCents: formData.shippingRates?.interiorInCents ?? 990000,
                      }
                    })}
                  />
                  <span className="field-hint">{formatARS(formData.shippingRates?.gba1InCents ?? 670000)}</span>
                </div>

                <div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#1E40AF' }}>🔵 GBA 2</span>
                  <input
                    type="number"
                    className="form-input"
                    value={formData.shippingRates?.gba2InCents ?? 870000}
                    onChange={(e) => setFormData({
                      ...formData,
                      shippingRates: {
                        cabaInCents: formData.shippingRates?.cabaInCents ?? 500000,
                        gba1InCents: formData.shippingRates?.gba1InCents ?? 670000,
                        gba2InCents: Number(e.target.value),
                        gba3InCents: formData.shippingRates?.gba3InCents ?? 970000,
                        interiorInCents: formData.shippingRates?.interiorInCents ?? 990000,
                      }
                    })}
                  />
                  <span className="field-hint">{formatARS(formData.shippingRates?.gba2InCents ?? 870000)}</span>
                </div>

                <div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#DC2626' }}>🔴 GBA 3 / La Plata</span>
                  <input
                    type="number"
                    className="form-input"
                    value={formData.shippingRates?.gba3InCents ?? 970000}
                    onChange={(e) => setFormData({
                      ...formData,
                      shippingRates: {
                        cabaInCents: formData.shippingRates?.cabaInCents ?? 500000,
                        gba1InCents: formData.shippingRates?.gba1InCents ?? 670000,
                        gba2InCents: formData.shippingRates?.gba2InCents ?? 870000,
                        gba3InCents: Number(e.target.value),
                        interiorInCents: formData.shippingRates?.interiorInCents ?? 990000,
                      }
                    })}
                  />
                  <span className="field-hint">{formatARS(formData.shippingRates?.gba3InCents ?? 970000)}</span>
                </div>

                <div>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155' }}>📦 Interior País</span>
                  <input
                    type="number"
                    className="form-input"
                    value={formData.shippingRates?.interiorInCents ?? 990000}
                    onChange={(e) => setFormData({
                      ...formData,
                      shippingRates: {
                        cabaInCents: formData.shippingRates?.cabaInCents ?? 500000,
                        gba1InCents: formData.shippingRates?.gba1InCents ?? 670000,
                        gba2InCents: formData.shippingRates?.gba2InCents ?? 870000,
                        gba3InCents: formData.shippingRates?.gba3InCents ?? 970000,
                        interiorInCents: Number(e.target.value),
                      }
                    })}
                  />
                  <span className="field-hint">{formatARS(formData.shippingRates?.interiorInCents ?? 990000)}</span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Payment & Banking */}
        <div className="card settings-card">
          <div className="card-title-icon">
            <CreditCard size={20} className="text-accent" />
            <h2>Cobros, Mercado Pago &amp; Transferencias</h2>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label">Descuento por Transferencia Bancaria (%)</label>
              <input
                type="number"
                className="form-input"
                value={formData.transferDiscountPercent}
                onChange={(e) => setFormData({ ...formData, transferDiscountPercent: Number(e.target.value) })}
              />
              <span className="field-hint">Cartel visible: 20% OFF · Recargo real lista/MP: +23.50%</span>
            </div>

            <div className="form-group">
              <label className="form-label">Alias para Transferencias</label>
              <input
                type="text"
                className="form-input"
                value={formData.bankAlias || 'Suplementos.top'}
                onChange={(e) => setFormData({ ...formData, bankAlias: e.target.value })}
              />
              <span className="field-hint">Alias de la cuenta para recibir transferencias</span>
            </div>

            <div className="form-group">
              <label className="form-label">CVU / CBU para Transferencias</label>
              <input
                type="text"
                className="form-input"
                value={formData.bankCvu || '0000076500000020117357'}
                onChange={(e) => setFormData({ ...formData, bankCvu: e.target.value })}
              />
              <span className="field-hint">CVU / CBU de 22 dígitos</span>
            </div>

            <div className="form-group">
              <label className="form-label">Titular de la Cuenta</label>
              <input
                type="text"
                className="form-input"
                value={formData.bankHolder || 'Camila Cettour'}
                onChange={(e) => setFormData({ ...formData, bankHolder: e.target.value })}
              />
              <span className="field-hint">Nombre que verá el cliente al transferir</span>
            </div>
          </div>
        </div>

        {/* Real Instagram Reels & Google Reviews */}
        <div className="card settings-card">
          <div className="card-title-icon">
            <Instagram size={20} className="text-accent" />
            <h2>Videos Reales de Instagram (Reels) &amp; Reseñas de Google</h2>
          </div>

          <div className="form-group">
            <label className="form-label">Links de Reels / Videos reales de Instagram (uno por línea)</label>
            <textarea
              className="form-input"
              rows={4}
              placeholder={'https://www.instagram.com/reel/CODIGO_1/\nhttps://www.instagram.com/reel/CODIGO_2/\nhttps://www.instagram.com/reel/CODIGO_3/\nhttps://www.instagram.com/reel/CODIGO_4/'}
              value={reelUrlsText}
              onChange={(e) => setReelUrlsText(e.target.value)}
              style={{ minHeight: '96px', fontFamily: 'monospace', fontSize: '0.82rem' }}
            />
            <span className="field-hint">
              Al pegar links reales de Reels o publicaciones de <strong>@suplementos_topp</strong>, se incrustan los videos reales directo en la portada. Si queda vacío, se muestra el perfil oficial embebido en vivo.
            </span>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label">Enlace Oficial de Reseñas en Google</label>
              <input
                type="text"
                className="form-input"
                value={formData.googleReviewsUrl || 'https://share.google/PDpjMxsu4OHKJft0u'}
                onChange={(e) => setFormData({ ...formData, googleReviewsUrl: e.target.value })}
              />
            </div>

            <div className="form-group">
              <label className="form-label">Link Directo "Dejar una Reseña" (Google Business)</label>
              <input
                type="text"
                className="form-input"
                placeholder="https://g.page/r/.../review"
                value={formData.googleWriteReviewUrl || ''}
                onChange={(e) => setFormData({ ...formData, googleWriteReviewUrl: e.target.value })}
              />
              <span className="field-hint">En Google Perfil de Empresa → "Pedir opiniones" → copiar enlace directo.</span>
            </div>
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label">Puntuación Promedio en Google</label>
              <input
                type="text"
                className="form-input"
                placeholder="Ej: 5.0 o 4.9"
                value={formData.googleRating || '5.0'}
                onChange={(e) => setFormData({ ...formData, googleRating: e.target.value })}
              />
            </div>
          </div>

          {/* Add Real Google Review Entry */}
          <div style={{ borderTop: '1px solid #E2E8F0', paddingTop: '1rem', marginTop: '0.5rem' }}>
            <label className="form-label" style={{ display: 'flex', alignItems: 'center', gap: '6px', marginBottom: '0.65rem' }}>
              <Star size={15} fill="#FBBC05" color="#FBBC05" />
              <span>Cargar Reseñas Originales de Google para el Carrusel ({(formData.googleReviews || []).length} cargadas)</span>
            </label>

            <div className="form-row-2" style={{ marginBottom: '0.65rem' }}>
              <input
                type="text"
                className="form-input"
                placeholder="Nombre del cliente en Google (ej: Juan Pérez)"
                value={newRevName}
                onChange={(e) => setNewRevName(e.target.value)}
              />
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <input
                  type="text"
                  className="form-input"
                  placeholder="Fecha (ej: Hace 2 semanas)"
                  value={newRevDate}
                  onChange={(e) => setNewRevDate(e.target.value)}
                />
                <select
                  className="form-input"
                  style={{ width: '110px', flexShrink: 0 }}
                  value={newRevRating}
                  onChange={(e) => setNewRevRating(Number(e.target.value))}
                >
                  <option value={5}>5 ★</option>
                  <option value={4}>4 ★</option>
                  <option value={3}>3 ★</option>
                </select>
              </div>
            </div>

            <div style={{ marginBottom: '0.65rem', display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
              <input
                type="text"
                className="form-input"
                style={{ flex: 1, minWidth: '220px' }}
                placeholder="URL de foto adjunta del cliente o subí una foto (opcional)"
                value={newRevPhotoUrl}
                onChange={(e) => setNewRevPhotoUrl(e.target.value)}
              />
              <label className="btn-secondary-action" style={{ cursor: 'pointer', margin: 0, height: '42px', whiteSpace: 'nowrap' }}>
                <Upload size={15} />
                <span>Subir foto</span>
                <input
                  type="file"
                  accept="image/*"
                  style={{ display: 'none' }}
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    if (!file) return;
                    try {
                      const dataUrl = await compressImageFileToDataUrl(file, 800, 0.82);
                      setNewRevPhotoUrl(dataUrl);
                    } catch {
                      // ignore invalid image
                    }
                    e.target.value = '';
                  }}
                />
              </label>
            </div>

            <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'flex-start' }}>
              <textarea
                className="form-input"
                rows={2}
                placeholder="Pegá aquí el texto exacto de la reseña real de Google..."
                value={newRevComment}
                onChange={(e) => setNewRevComment(e.target.value)}
                style={{ flex: 1, minWidth: '240px' }}
              />
              <button
                type="button"
                onClick={handleAddGoogleReview}
                className="btn-secondary-action"
                style={{ height: '42px', background: '#16A34A', color: '#FFFFFF', borderColor: '#16A34A' }}
              >
                <Plus size={16} />
                <span>Agregar Reseña</span>
              </button>
            </div>

            {(formData.googleReviews || []).length > 0 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginTop: '0.85rem' }}>
                {(formData.googleReviews || []).map((rev) => (
                  <div
                    key={rev.id}
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      gap: '0.75rem',
                      padding: '0.65rem 0.85rem',
                      background: '#F8FAFC',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '0.82rem',
                    }}
                  >
                    <div style={{ minWidth: 0 }}>
                      <strong style={{ color: '#0F172A' }}>{rev.name}</strong>{' '}
                      <span style={{ color: '#D97706' }}>{'★'.repeat(rev.rating)}</span>{' '}
                      <span style={{ color: '#64748B' }}>({rev.date})</span>
                      <p style={{ margin: '0.2rem 0 0', color: '#334155' }}>"{rev.comment}"</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleRemoveGoogleReview(rev.id)}
                      className="btn-secondary-action btn-danger-action"
                      style={{ padding: '0.35rem 0.55rem', flexShrink: 0 }}
                      title="Eliminar reseña"
                    >
                      <Trash2 size={14} />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        <button type="submit" className="btn-black-primary">
          <Save size={18} />
          <span>Guardar Configuración General</span>
        </button>
      </form>

      {/* 2FA TOTP Security Card */}
      <div className="card settings-card backup-section">
        <div className="card-title-icon" style={{ justifyContent: 'space-between', flexWrap: 'wrap' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
            <Lock size={20} style={{ color: '#0F172A' }} />
            <h2>Seguridad del Panel — Autenticación 2FA (TOTP)</h2>
          </div>
          <span
            style={{
              fontSize: '0.76rem',
              fontWeight: 700,
              padding: '4px 10px',
              borderRadius: '999px',
              background: twoFaEnabled ? '#DCFCE7' : '#F1F5F9',
              color: twoFaEnabled ? '#166534' : '#475569',
            }}
          >
            {twoFaEnabled ? '2FA ACTIVO' : '2FA DESACTIVADO'}
          </span>
        </div>
        <p className="text-muted" style={{ margin: 0, fontSize: '0.88rem' }}>
          Protegé el Panel Administrador con Google Authenticator, Authy o Microsoft Authenticator (código temporal de 6 dígitos cada 30 segundos).
        </p>

        {twoFaMsg && (
          <div className={`alert-banner ${twoFaMsg.type === 'success' ? 'alert-success' : 'alert-error'}`}>
            <AlertCircle size={18} />
            <span>{twoFaMsg.text}</span>
          </div>
        )}

        {!twoFaEnabled && !twoFaSetup && (
          <div>
            <button
              type="button"
              onClick={handleStart2faSetup}
              disabled={twoFaLoading}
              className="btn-black-primary"
            >
              <ShieldCheck size={17} />
              <span>{twoFaLoading ? 'Generando QR...' : 'Configurar y Activar 2FA'}</span>
            </button>
          </div>
        )}

        {!twoFaEnabled && twoFaSetup && (
          <div
            style={{
              display: 'flex',
              flexWrap: 'wrap',
              gap: '1.25rem',
              alignItems: 'center',
              padding: '1rem',
              background: '#F8FAFC',
              border: '1px solid #E2E8F0',
              borderRadius: '10px',
            }}
          >
            <img
              src={twoFaSetup.qrDataUrl}
              alt="Código QR 2FA"
              width={180}
              height={180}
              style={{ borderRadius: '8px', border: '1px solid #CBD5E1', background: '#FFFFFF' }}
            />
            <div style={{ flex: 1, minWidth: '240px', display: 'flex', flexDirection: 'column', gap: '0.75rem' }}>
              <div style={{ fontSize: '0.85rem', color: '#334155', lineHeight: 1.5 }}>
                <strong>Paso 1:</strong> Escaneá el QR con <strong>Google Authenticator</strong> o <strong>Authy</strong>, o copiá la clave manual:
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'wrap' }}>
                <code
                  style={{
                    padding: '6px 10px',
                    background: '#FFFFFF',
                    border: '1px solid #CBD5E1',
                    borderRadius: '6px',
                    fontSize: '0.82rem',
                    fontWeight: 700,
                    letterSpacing: '0.06em',
                  }}
                >
                  {twoFaSetup.secret}
                </code>
                <button
                  type="button"
                  className="btn-secondary-action"
                  onClick={() => navigator.clipboard?.writeText(twoFaSetup.secret)}
                  style={{ height: '34px', padding: '0 10px', fontSize: '0.78rem' }}
                >
                  <Copy size={14} />
                  <span>Copiar</span>
                </button>
              </div>
              <div style={{ fontSize: '0.85rem', color: '#334155' }}>
                <strong>Paso 2:</strong> Ingresá el código de 6 dígitos que muestra la app para confirmar:
              </div>
              <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', alignItems: 'center' }}>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="000000"
                  value={twoFaCode}
                  onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  className="form-input"
                  style={{ width: '140px', textAlign: 'center', letterSpacing: '0.2em', fontWeight: 700 }}
                />
                <button
                  type="button"
                  onClick={handleEnable2fa}
                  disabled={twoFaCode.length !== 6 || twoFaLoading}
                  className="btn-black-primary"
                  style={{ height: '42px' }}
                >
                  <Check size={16} />
                  <span>{twoFaLoading ? 'Activando...' : 'Confirmar y Activar'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setTwoFaSetup(null);
                    setTwoFaCode('');
                  }}
                  className="btn-secondary-action"
                  style={{ height: '42px' }}
                >
                  Cancelar
                </button>
              </div>
            </div>
          </div>
        )}

        {twoFaEnabled && twoFaSource !== 'env' && (
          <div style={{ display: 'flex', gap: '0.65rem', flexWrap: 'wrap', alignItems: 'center' }}>
            <input
              type="text"
              inputMode="numeric"
              maxLength={6}
              placeholder="Código 2FA actual"
              value={twoFaCode}
              onChange={(e) => setTwoFaCode(e.target.value.replace(/\D/g, '').slice(0, 6))}
              className="form-input"
              style={{ width: '165px', textAlign: 'center', letterSpacing: '0.16em', fontWeight: 700 }}
            />
            <button
              type="button"
              onClick={handleDisable2fa}
              disabled={twoFaLoading || twoFaCode.length !== 6}
              className="btn-secondary-action btn-danger-action"
              style={{ height: '42px' }}
            >
              <span>{twoFaLoading ? 'Procesando...' : 'Desactivar 2FA'}</span>
            </button>
          </div>
        )}
      </div>

      {/* Backup & Catalog Recovery (Jokers UI Engine feature) */}
      <div className="card settings-card backup-section">
        <div className="card-title-icon">
          <ShieldCheck size={20} className="text-accent" />
          <h2>Copias de Seguridad &amp; Restauración</h2>
        </div>
        <p className="text-muted" style={{ margin: 0, fontSize: '0.88rem' }}>
          Descargá una copia íntegra en formato JSON de tus productos, variantes, pedidos y configuraciones, o restaurá el estado de la tienda en 1 clic.
        </p>

        <div className="backup-actions-grid">
          <button type="button" onClick={handleExportBackup} className="btn-secondary-action">
            <Download size={16} />
            <span>Descargar Copia JSON</span>
          </button>

          <label className="btn-secondary-action" style={{ cursor: 'pointer', margin: 0 }}>
            <Upload size={16} />
            <span>Restaurar Copia JSON</span>
            <input
              type="file"
              accept=".json"
              onChange={handleImportBackup}
              style={{ display: 'none' }}
            />
          </label>

          <button type="button" onClick={handleFactoryReset} className="btn-secondary-action btn-danger-action">
            <RotateCcw size={16} />
            <span>Restablecer Catálogo Original (14 items)</span>
          </button>
        </div>
      </div>

      <style>{`
        .admin-settings-page {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
          max-width: 920px;
        }
        .page-header h1 {
          font-size: 1.6rem;
          font-weight: 800;
          color: #0F172A;
          letter-spacing: -0.02em;
          margin: 0 0 4px 0;
        }
        .settings-form {
          display: flex;
          flex-direction: column;
          gap: 1.5rem;
        }
        .settings-card {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 12px;
          padding: 24px;
          display: flex;
          flex-direction: column;
          gap: 18px;
          box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
        }
        .card-title-icon {
          display: flex;
          align-items: center;
          gap: 8px;
          padding-bottom: 12px;
          border-bottom: 1px solid #F1F5F9;
        }
        .card-title-icon h2 {
          font-size: 1.1rem;
          font-weight: 800;
          color: #0F172A;
          margin: 0;
          letter-spacing: -0.01em;
        }
        .form-row-2 {
          display: grid;
          grid-template-columns: 1fr;
          gap: 16px;
        }
        @media (min-width: 640px) {
          .form-row-2 {
            grid-template-columns: 1fr 1fr;
          }
        }
        .form-group {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .form-label {
          font-size: 0.84rem;
          font-weight: 700;
          color: #334155;
        }
        .form-input {
          height: 42px;
          padding: 0 12px;
          border: 1px solid #CBD5E1;
          border-radius: 8px;
          font-size: 0.9rem;
          color: #0F172A;
          background: #FFFFFF;
          outline: none;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .form-input:focus {
          border-color: #0F172A;
          box-shadow: 0 0 0 3px rgba(15, 23, 42, 0.08);
        }
        .field-hint {
          font-size: 0.76rem;
          color: #64748B;
        }
        .btn-black-primary {
          height: 44px;
          background: #0F172A;
          color: #FFFFFF;
          border: none;
          border-radius: 8px;
          font-size: 0.92rem;
          font-weight: 700;
          cursor: pointer;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          padding: 0 24px;
          align-self: flex-start;
          transition: background 0.15s ease;
        }
        .btn-black-primary:hover {
          background: #1E293B;
        }
        .alert-banner {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 12px 16px;
          border-radius: 8px;
          font-size: 0.88rem;
          font-weight: 700;
        }
        .alert-success {
          background: #F0FDF4;
          border: 1px solid #DCFCE7;
          color: #166534;
        }
        .alert-error {
          background: #FEF2F2;
          border: 1px solid #FEE2E2;
          color: #991B1B;
        }
        .backup-section {
          margin-top: 0.5rem;
        }
        .backup-actions-grid {
          display: flex;
          flex-wrap: wrap;
          gap: 12px;
          margin-top: 6px;
        }
        .btn-secondary-action {
          display: inline-flex;
          align-items: center;
          gap: 8px;
          background: #F8FAFC;
          border: 1px solid #CBD5E1;
          color: #334155;
          padding: 10px 16px;
          border-radius: 8px;
          font-size: 0.85rem;
          font-weight: 600;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .btn-secondary-action:hover {
          background: #F1F5F9;
          color: #0F172A;
          border-color: #94A3B8;
        }
        .btn-danger-action:hover {
          background: #FEE2E2;
          border-color: #FCA5A5;
          color: #B91C1C;
        }
      `}</style>
    </div>
  );
};
export default AdminSettings;
