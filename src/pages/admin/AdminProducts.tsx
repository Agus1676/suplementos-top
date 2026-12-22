import React, { useState, useMemo } from 'react';
import { 
  Search, 
  Plus, 
  Check, 
  ExternalLink, 
  TrendingUp, 
  Trash2, 
  Edit3, 
  X,
  Star,
  Flame,
  DollarSign
} from 'lucide-react';
import { useStore } from '../../context/StoreContext';
import { formatARS } from '../../lib/utils';
import { compressImageFileToDataUrl } from '../../lib/imageUpload';
import { getProductGuide } from '../../lib/productGuides';
import { Link } from 'react-router-dom';
import { Product } from '../../types';

export const AdminProducts: React.FC = () => {
  const { products, addProduct, updateProduct, deleteProduct, applyBulkPriceAdjustment } = useStore();
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('all');
  const [brandFilter, setBrandFilter] = useState('all');
  const [feedback, setFeedback] = useState<string | null>(null);

  // Inline Quick Price Edit State
  const [editingPriceProdId, setEditingPriceProdId] = useState<string | null>(null);
  const [quickPricePesos, setQuickPricePesos] = useState<string>('');

  // Modals
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [isBulkPriceModalOpen, setIsBulkPriceModalOpen] = useState(false);

  // Bulk Price Form State
  const [bulkCategory, setBulkCategory] = useState('all');
  const [bulkBrand] = useState('all');
  const [bulkDirection, setBulkDirection] = useState<'increase' | 'decrease'>('increase');
  const [bulkType, setBulkType] = useState<'percent' | 'fixed'>('percent');
  const [bulkAmount, setBulkAmount] = useState('10');
  const [bulkRoundHundreds, setBulkRoundHundreds] = useState(true);

  // New/Edit Product Form State
  const [formName, setFormName] = useState('');
  const [formBrand, setFormBrand] = useState('Star Nutrition');
  const [formCategory, setFormCategory] = useState('proteinas');
  const [formDescription, setFormDescription] = useState('');
  const [formImageUrl, setFormImageUrl] = useState('');
  const [formVariants, setFormVariants] = useState<
    Array<{ id: string; sku: string; flavor: string; size: string; pricePesos: string; stock: string }>
  >([]);
  const [formNutritionRows, setFormNutritionRows] = useState<
    Array<{ nutrient: string; perServing: string; dailyValue: string }>
  >([]);
  const [formUsageSteps, setFormUsageSteps] = useState<
    Array<{ title: string; description: string }>
  >([]);
  const [formIsFeatured, setFormIsFeatured] = useState(false);
  const [formIsBestSeller, setFormIsBestSeller] = useState(false);
  const [formIsNewArrival, setFormIsNewArrival] = useState(false);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 2500);
  };

  const filtered = useMemo(() => {
    return products.filter((p) => {
      if (searchTerm.trim()) {
        const q = searchTerm.toLowerCase();
        const matchesName = p.name.toLowerCase().includes(q);
        const matchesBrand = p.brand.toLowerCase().includes(q);
        if (!matchesName && !matchesBrand) return false;
      }
      if (categoryFilter !== 'all' && p.category.slug !== categoryFilter) return false;
      if (brandFilter !== 'all' && p.brand.toLowerCase() !== brandFilter.toLowerCase()) return false;
      return true;
    });
  }, [products, searchTerm, categoryFilter, brandFilter]);

  // Toggle Best Seller
  const handleToggleBestSeller = (product: Product) => {
    const updated = { ...product, isBestSeller: !product.isBestSeller };
    updateProduct(updated);
    showFeedback(`${product.name}: ${updated.isBestSeller ? 'Marcado como Más Vendido 🔥' : 'Removido de Más Vendidos'}`);
  };

  // Toggle Featured
  const handleToggleFeatured = (product: Product) => {
    const updated = { ...product, isFeatured: !product.isFeatured };
    updateProduct(updated);
    showFeedback(`${product.name}: ${updated.isFeatured ? 'Marcado como Destacado ⭐' : 'Removido de Destacados'}`);
  };

  // Quick Price Save
  const handleSaveQuickPrice = (product: Product) => {
    const pesos = Number(quickPricePesos);
    if (!pesos || pesos <= 0) {
      showFeedback('Ingresá un precio válido en pesos');
      return;
    }
    const cents = Math.round(pesos * 100);
    const updatedVariants = product.variants.map((v) => ({
      ...v,
      priceInCents: cents,
    }));
    const updated = {
      ...product,
      basePriceInCents: cents,
      variants: updatedVariants,
    };
    updateProduct(updated);
    setEditingPriceProdId(null);
    showFeedback(`Precio de "${product.name}" actualizado a ${formatARS(cents)}`);
  };

  // Open Edit Modal
  const handleOpenEdit = (product: Product) => {
    setEditingProduct(product);
    setFormName(product.name);
    setFormBrand(product.brand);
    setFormCategory(product.category?.slug || product.categoryId.replace(/^cat-/, '') || 'proteinas');
    setFormDescription(product.description || '');
    setFormImageUrl(product.images[0]?.url || '');
    const mapped =
      product.variants.length > 0
        ? product.variants.map((v) => ({
            id: v.id,
            sku: v.sku || '',
            flavor: v.flavor || 'Estándar',
            size: v.size || 'Estándar',
            pricePesos: String(Math.round((v.priceInCents || 0) / 100)),
            stock: String(v.stock ?? 0),
          }))
        : [
            {
              id: `var-${Date.now()}`,
              sku: '',
              flavor: 'Estándar',
              size: 'Estándar',
              pricePesos: String(Math.round((product.basePriceInCents || 0) / 100)),
              stock: '10',
            },
          ];
    setFormVariants(mapped);
    const guide = getProductGuide(product);
    setFormNutritionRows(
      guide.nutritionalRows.map((r) => ({
        nutrient: r.nutrient,
        perServing: r.perServing,
        dailyValue: r.dailyValue || '-',
      }))
    );
    const steps = guide.usageSteps.slice(0, 3);
    while (steps.length < 3) {
      steps.push({ title: '', description: '' });
    }
    setFormUsageSteps(steps);
    setFormIsFeatured(Boolean(product.isFeatured));
    setFormIsBestSeller(Boolean(product.isBestSeller));
    setFormIsNewArrival(Boolean(product.isNewArrival));
    setIsProductModalOpen(true);
  };

  // Open New Product Modal
  const handleOpenNew = () => {
    setEditingProduct(null);
    setFormName('');
    setFormBrand('Star Nutrition');
    setFormCategory('proteinas');
    setFormDescription('');
    setFormImageUrl('https://acdn-us.mitiendanube.com/stores/001/247/962/products/truemade_vainilla_2lb-webp1-0f17ea0eb698979f4916826203173730-640-0.webp');
    setFormVariants([
      {
        id: `var-${Date.now()}`,
        sku: '',
        flavor: 'Vainilla',
        size: '910g',
        pricePesos: '42900',
        stock: '15',
      },
    ]);
    setFormNutritionRows([
      { nutrient: 'Valor Energético', perServing: '120 kcal', dailyValue: '6%' },
      { nutrient: 'Proteínas', perServing: '25 g', dailyValue: '33%' },
    ]);
    setFormUsageSteps([
      { title: 'Dosis Diaria', description: 'Consumir 1 porción al día con 250 ml de agua.' },
      { title: 'Horario Sugerido', description: 'Preferentemente luego de entrenar o junto a una comida.' },
      { title: 'Recomendación', description: 'Mantener el envase cerrado en lugar fresco y seco.' },
    ]);
    setFormIsFeatured(false);
    setFormIsBestSeller(false);
    setFormIsNewArrival(false);
    setIsProductModalOpen(true);
  };

  // Save Product (New or Edit)
  const handleSaveProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim()) {
      showFeedback('Por favor completá el nombre del suplemento');
      return;
    }

    const cleanSlug = formCategory.replace(/^cat-/, '');
    const fullCatId = `cat-${cleanSlug}`;
    const catNameMap: Record<string, string> = {
      proteinas: 'Proteínas',
      creatinas: 'Creatinas',
      'pre-entrenos': 'Pre-Entrenos',
      aminoacidos: 'Aminoácidos & BCAA',
      'salud-vitaminas': 'Salud & Vitaminas',
      accesorios: 'Accesorios & Shakers',
    };

    const categoryObj = {
      id: fullCatId,
      name: catNameMap[cleanSlug] || 'Suplementos',
      slug: cleanSlug,
      sortOrder: 1,
    };

    const targetProductId = editingProduct ? editingProduct.id : `prod-${Date.now()}`;
    const builtVariants = formVariants.map((fv, idx) => {
      const pCents = Math.max(1000, Math.round(Number(fv.pricePesos || 0) * 100));
      const sQty = Math.max(0, parseInt(fv.stock, 10) || 0);
      const fl = fv.flavor.trim() || 'Estándar';
      const sz = fv.size.trim() || 'Estándar';
      return {
        id: fv.id || `${targetProductId}-var-${idx + 1}`,
        productId: targetProductId,
        sku: fv.sku || `${formBrand.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-4)}-${idx + 1}`,
        title: sz !== 'Estándar' ? `${fl} - ${sz}` : fl,
        flavor: fl,
        size: sz,
        priceInCents: pCents,
        stock: sQty,
        isDefault: idx === 0,
      };
    });

    const minBasePrice =
      builtVariants.length > 0 ? Math.min(...builtVariants.map((v) => v.priceInCents)) : 100000;

    const cleanNutrition = formNutritionRows
      .filter((r) => r.nutrient.trim() || r.perServing.trim())
      .map((r) => ({
        nutrient: r.nutrient.trim(),
        perServing: r.perServing.trim(),
        dailyValue: r.dailyValue.trim() || '-',
      }));
    const cleanUsage = formUsageSteps
      .filter((s) => s.title.trim() || s.description.trim())
      .map((s) => ({
        title: s.title.trim() || 'Recomendación',
        description: s.description.trim(),
      }));
    const howToUseSerialized = cleanUsage.length > 0 ? JSON.stringify(cleanUsage) : undefined;

    if (editingProduct) {
      const updated: Product = {
        ...editingProduct,
        name: formName,
        brand: formBrand,
        category: categoryObj,
        categoryId: fullCatId,
        description: formDescription,
        basePriceInCents: minBasePrice,
        isFeatured: formIsFeatured,
        isBestSeller: formIsBestSeller,
        isNewArrival: formIsNewArrival,
        nutritionalTable: cleanNutrition,
        howToUse: howToUseSerialized,
        images: [{ id: 'img-1', url: formImageUrl || editingProduct.images[0]?.url || '/logo.png', altText: formName, sortOrder: 1 }],
        variants: builtVariants,
      };
      updateProduct(updated);
      showFeedback('Suplemento y stock por sabor actualizados con éxito');
    } else {
      const slug = formName.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/(^-|-$)/g, '');
      const newProd: Product = {
        id: targetProductId,
        name: formName,
        slug: `${slug}-${Date.now().toString().slice(-4)}`,
        tagline: `${formBrand} • Suplemento Nutricional`,
        brand: formBrand,
        category: categoryObj,
        categoryId: fullCatId,
        description: formDescription,
        status: 'published',
        basePriceInCents: minBasePrice,
        isFeatured: formIsFeatured,
        isBestSeller: formIsBestSeller,
        isNewArrival: formIsNewArrival,
        rating: 5,
        reviewCount: 1,
        nutritionalTable: cleanNutrition,
        howToUse: howToUseSerialized,
        images: [{ id: 'img-1', url: formImageUrl || '/logo.png', altText: formName, sortOrder: 1 }],
        variants: builtVariants,
      };
      addProduct(newProd);
      showFeedback('Nuevo suplemento agregado al catálogo');
    }

    setIsProductModalOpen(false);
  };

  // Delete product
  const handleDelete = (productId: string, productName: string) => {
    if (window.confirm(`¿Estás seguro de que deseás eliminar "${productName}" del catálogo?`)) {
      deleteProduct(productId);
      showFeedback(`"${productName}" fue eliminado`);
    }
  };

  // Apply Bulk Price Adjustment
  const handleApplyBulk = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = Number(bulkAmount);
    if (!amt || amt <= 0) {
      showFeedback('Ingresá un monto mayor a 0');
      return;
    }

    applyBulkPriceAdjustment({
      targetCategory: bulkCategory,
      targetBrand: bulkBrand,
      direction: bulkDirection,
      type: bulkType,
      amount: amt,
      roundHundreds: bulkRoundHundreds,
    });

    setIsBulkPriceModalOpen(false);
    showFeedback(`Precios actualizados con éxito (${bulkDirection === 'increase' ? '+' : '-'}${amt}${bulkType === 'percent' ? '%' : ' ARS'})`);
  };

  return (
    <div className="admin-products-view">
      {/* Toast Feedback */}
      {feedback && (
        <div className="products-toast">
          <Check size={16} />
          <span>{feedback}</span>
        </div>
      )}

      {/* Header */}
      <div className="page-header-flex">
        <div>
          <h1 className="page-title">Catálogo & Lista de Suplementos</h1>
          <p className="page-sub">
            Administrá productos, marcas oficiales, variantes de sabores, precios de lista y existencias.
          </p>
        </div>
        <div className="header-actions">
          <button onClick={() => setIsBulkPriceModalOpen(true)} className="btn btn-secondary btn-sm">
            <TrendingUp size={15} />
            <span>Aumento Masivo de Precios (%)</span>
          </button>
          <button onClick={handleOpenNew} className="btn btn-primary btn-sm">
            <Plus size={15} />
            <span>Cargar Nuevo Suplemento</span>
          </button>
        </div>
      </div>

      {/* Toolbar: Search & Filters */}
      <div className="products-toolbar-card">
        <div className="search-wrap">
          <Search size={18} className="search-icon" />
          <input
            type="text"
            placeholder="Buscar suplemento por nombre o marca..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="search-input"
          />
        </div>

        <div className="filters-row">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="filter-select"
          >
            <option value="all">Todas las categorías</option>
            <option value="proteinas">Proteínas</option>
            <option value="creatinas">Creatinas</option>
            <option value="pre-entrenos">Pre-Entrenos</option>
            <option value="combos">Combos & Packs</option>
            <option value="aminoacidos">Aminoácidos</option>
            <option value="salud-vitaminas">Salud & Vitaminas</option>
          </select>

          <select
            value={brandFilter}
            onChange={(e) => setBrandFilter(e.target.value)}
            className="filter-select"
          >
            <option value="all">Todas las marcas</option>
            <option value="star nutrition">Star Nutrition</option>
            <option value="ena sport">ENA Sport</option>
            <option value="optimum nutrition">Optimum Nutrition</option>
            <option value="suplementos top gear">Suplementos Top Gear (One Fit)</option>
            <option value="dymatize">Dymatize</option>
            <option value="gentech">Gentech</option>
          </select>
        </div>
      </div>

      {/* Products Table Card */}
      <div className="products-table-card">
        <div className="table-responsive">
          <table className="products-table">
            <thead>
              <tr>
                <th>Suplemento</th>
                <th>Marca & Categoría</th>
                <th>Variantes & Sabores</th>
                <th>Precio Actual</th>
                <th>Stock Total</th>
                <th style={{ textAlign: 'right' }}>Acciones</th>
              </tr>
            </thead>
            <tbody>
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} style={{ textAlign: 'center', padding: '3rem', color: '#64748B' }}>
                    No se encontraron suplementos con los filtros ingresados.
                  </td>
                </tr>
              ) : (
                filtered.map((prod) => {
                  const totalStock = prod.variants.reduce((acc, v) => acc + v.stock, 0);
                  const minPrice = Math.min(...prod.variants.map((v) => v.priceInCents));
                  const maxPrice = Math.max(...prod.variants.map((v) => v.priceInCents));

                  return (
                    <tr key={prod.id}>
                      <td>
                        <div className="prod-cell">
                          <img
                            src={prod.images[0]?.url || '/logo.png'}
                            alt={prod.name}
                            className="prod-thumb"
                          />
                          <div>
                            <strong className="prod-title">{prod.name}</strong>
                            <Link
                              to={`/producto/${prod.slug}`}
                              target="_blank"
                              className="view-link"
                              title="Ver en la tienda pública"
                            >
                              <span>Ver en tienda</span>
                              <ExternalLink size={12} />
                            </Link>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="brand-badge">{prod.brand}</span>
                        <span className="cat-sub">{prod.category.name}</span>
                      </td>
                      <td>
                        <div className="variants-mini-list">
                          {prod.variants.map((v) => (
                            <span key={v.id} className="var-chip">
                              {v.flavor} ({v.size || v.title}) — <strong>{v.stock} un.</strong>
                            </span>
                          ))}
                        </div>
                      </td>
                      <td>
                        <strong className="price-bold">
                          {minPrice === maxPrice ? formatARS(minPrice) : `${formatARS(minPrice)} - ${formatARS(maxPrice)}`}
                        </strong>
                        {editingPriceProdId === prod.id ? (
                          <div className="quick-price-edit-box">
                            <input
                              type="number"
                              min="1000"
                              step="500"
                              value={quickPricePesos}
                              onChange={(e) => setQuickPricePesos(e.target.value)}
                              className="quick-price-input"
                              placeholder="Pesos"
                              autoFocus
                            />
                            <button
                              type="button"
                              onClick={() => handleSaveQuickPrice(prod)}
                              className="btn-quick-save"
                              title="Guardar precio"
                            >
                              <Check size={13} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingPriceProdId(null)}
                              className="btn-quick-cancel"
                              title="Cancelar"
                            >
                              <X size={13} />
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setEditingPriceProdId(prod.id);
                              setQuickPricePesos(String(Math.round(prod.basePriceInCents / 100)));
                            }}
                            className="btn-open-quick-price"
                            title="Modificar precio rápido"
                          >
                            <DollarSign size={11} />
                            <span>Editar $</span>
                          </button>
                        )}
                      </td>
                      <td>
                        <span className={`stock-badge ${totalStock <= 5 ? 'low' : ''}`}>
                          {totalStock} unidades
                        </span>
                        <div className="destacados-toggle-row">
                          <button
                            type="button"
                            onClick={() => handleToggleBestSeller(prod)}
                            className={`toggle-pill ${prod.isBestSeller ? 'active-fire' : ''}`}
                            title="Alternar Más Vendido en la tienda"
                          >
                            <Flame size={12} />
                            <span>Top</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleFeatured(prod)}
                            className={`toggle-pill ${prod.isFeatured ? 'active-star' : ''}`}
                            title="Alternar Destacado del Mes"
                          >
                            <Star size={12} />
                            <span>Destacado</span>
                          </button>
                        </div>
                      </td>
                      <td style={{ textAlign: 'right' }}>
                        <div className="actions-cell">
                          <button
                            onClick={() => handleOpenEdit(prod)}
                            className="action-btn edit"
                            title="Editar suplemento"
                          >
                            <Edit3 size={15} />
                          </button>
                          <button
                            onClick={() => handleDelete(prod.id, prod.name)}
                            className="action-btn delete"
                            title="Eliminar suplemento"
                          >
                            <Trash2 size={15} />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL 1: Cargar / Editar Suplemento */}
      {isProductModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>{editingProduct ? '✏️ Editar Suplemento' : '✨ Cargar Nuevo Suplemento'}</h3>
              <button onClick={() => setIsProductModalOpen(false)} className="modal-close-btn">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleSaveProduct} className="modal-body">
              <label className="form-label">Nombre del Suplemento:</label>
              <input
                type="text"
                placeholder="Ej: Star Nutrition 100% Whey Gold 2 lb"
                value={formName}
                onChange={(e) => setFormName(e.target.value)}
                className="form-input"
                required
              />

              <div className="form-row-2 mt-3">
                <div>
                  <label className="form-label">Marca Oficial:</label>
                  <select
                    value={formBrand}
                    onChange={(e) => setFormBrand(e.target.value)}
                    className="form-select"
                  >
                    <option value="Star Nutrition">Star Nutrition</option>
                    <option value="ENA Sport">ENA Sport</option>
                    <option value="Optimum Nutrition">Optimum Nutrition</option>
                    <option value="Suplementos Top Gear">Suplementos Top Gear (One Fit)</option>
                    <option value="Dymatize">Dymatize</option>
                    <option value="Gentech">Gentech</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Categoría:</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value)}
                    className="form-select"
                  >
                    <option value="proteinas">Proteínas</option>
                    <option value="creatinas">Creatinas</option>
                    <option value="pre-entrenos">Pre-Entrenos</option>
                    <option value="aminoacidos">Aminoácidos &amp; Recuperación</option>
                    <option value="salud-vitaminas">Salud &amp; Vitaminas</option>
                    <option value="accesorios">Accesorios &amp; Shakers</option>
                  </select>
                </div>
              </div>

              <div className="mt-3" style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '0.75rem' }}>
                <label className="form-label" style={{ marginBottom: '0.5rem' }}>Visibilidad en Home (Opcional):</label>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: '1rem' }}>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.84rem', fontWeight: 600, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={formIsFeatured}
                      onChange={(e) => setFormIsFeatured(e.target.checked)}
                    />
                    <span>⭐ Destacado del Mes</span>
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.84rem', fontWeight: 600, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={formIsBestSeller}
                      onChange={(e) => setFormIsBestSeller(e.target.checked)}
                    />
                    <span>🔥 Más Vendido</span>
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: '0.4rem', fontSize: '0.84rem', fontWeight: 600, cursor: 'pointer' }}>
                    <input
                      type="checkbox"
                      checked={formIsNewArrival}
                      onChange={(e) => setFormIsNewArrival(e.target.checked)}
                    />
                    <span>✨ Producto Nuevo</span>
                  </label>
                </div>
              </div>

              <div className="mt-3">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.5rem' }}>
                  <label className="form-label" style={{ margin: 0 }}>
                    Sabores / Variantes, Precio y Stock Individual ({formVariants.length}):
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setFormVariants((prev) => [
                        ...prev,
                        {
                          id: `var-${Date.now()}-${prev.length + 1}`,
                          sku: '',
                          flavor: '',
                          size: prev[0]?.size || 'Estándar',
                          pricePesos: prev[0]?.pricePesos || '0',
                          stock: '10',
                        },
                      ])
                    }
                    className="btn btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '0.76rem', height: 'auto' }}
                  >
                    + Agregar sabor / variante
                  </button>
                </div>

                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', maxHeight: '220px', overflowY: 'auto', paddingRight: '4px' }}>
                  {formVariants.map((fv, idx) => (
                    <div
                      key={fv.id}
                      style={{
                        display: 'grid',
                        gridTemplateColumns: '1.2fr 1fr 0.9fr 0.7fr auto',
                        gap: '0.45rem',
                        alignItems: 'center',
                        padding: '0.55rem',
                        background: '#F8FAFC',
                        border: '1px solid #E2E8F0',
                        borderRadius: '8px',
                      }}
                    >
                      <input
                        type="text"
                        placeholder="Sabor (ej: Vainilla)"
                        value={fv.flavor}
                        onChange={(e) =>
                          setFormVariants((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, flavor: e.target.value } : item))
                          )
                        }
                        className="form-input"
                        style={{ height: '36px', fontSize: '0.82rem' }}
                        required
                      />
                      <input
                        type="text"
                        placeholder="Formato (ej: 910g)"
                        value={fv.size}
                        onChange={(e) =>
                          setFormVariants((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, size: e.target.value } : item))
                          )
                        }
                        className="form-input"
                        style={{ height: '36px', fontSize: '0.82rem' }}
                      />
                      <input
                        type="number"
                        min="100"
                        placeholder="$ ARS"
                        value={fv.pricePesos}
                        onChange={(e) =>
                          setFormVariants((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, pricePesos: e.target.value } : item))
                          )
                        }
                        className="form-input"
                        style={{ height: '36px', fontSize: '0.82rem' }}
                        required
                      />
                      <input
                        type="number"
                        min="0"
                        placeholder="Stock"
                        value={fv.stock}
                        onChange={(e) =>
                          setFormVariants((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, stock: e.target.value } : item))
                          )
                        }
                        className="form-input"
                        style={{ height: '36px', fontSize: '0.82rem' }}
                        required
                      />
                      {formVariants.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setFormVariants((prev) => prev.filter((_, i) => i !== idx))}
                          style={{
                            border: 'none',
                            background: '#FEE2E2',
                            color: '#DC2626',
                            borderRadius: '6px',
                            width: '32px',
                            height: '36px',
                            cursor: 'pointer',
                            fontWeight: 800,
                          }}
                          title="Quitar variante"
                        >
                          ×
                        </button>
                      )}
                    </div>
                  ))}
                </div>
              </div>

              <label className="form-label mt-3">Foto del Producto (Subir desde PC/Celular o pegar URL):</label>
              <div style={{ display: 'flex', alignItems: 'center', gap: '0.65rem', flexWrap: 'wrap' }}>
                <img
                  src={formImageUrl || '/logo.png'}
                  alt="Vista previa"
                  style={{ width: '52px', height: '52px', objectFit: 'contain', borderRadius: '8px', border: '1px solid #E2E8F0', background: '#FFFFFF', padding: '3px', flexShrink: 0 }}
                />
                <input
                  type="text"
                  placeholder="https://... o subí una foto abajo"
                  value={formImageUrl}
                  onChange={(e) => setFormImageUrl(e.target.value)}
                  className="form-input"
                  style={{ flex: 1, minWidth: '180px' }}
                />
                <label className="btn btn-secondary" style={{ cursor: 'pointer', margin: 0, whiteSpace: 'nowrap' }}>
                  <span>Subir foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    style={{ display: 'none' }}
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      if (!file) return;
                      try {
                        const dataUrl = await compressImageFileToDataUrl(file, 900, 0.85);
                        setFormImageUrl(dataUrl);
                      } catch {
                        // ignore invalid image
                      }
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>

              <label className="form-label mt-3">Descripción del Producto:</label>
              <textarea
                rows={3}
                placeholder="Detalles de tomas, servicios por envase y pureza de materia prima..."
                value={formDescription}
                onChange={(e) => setFormDescription(e.target.value)}
                className="form-textarea"
              />

              {/* Tabla Nutricional Editable */}
              <div className="mt-3">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.45rem' }}>
                  <label className="form-label" style={{ margin: 0 }}>Tabla Nutricional ({formNutritionRows.length} filas):</label>
                  <button
                    type="button"
                    onClick={() =>
                      setFormNutritionRows((prev) => [...prev, { nutrient: '', perServing: '', dailyValue: '-' }])
                    }
                    className="btn btn-secondary"
                    style={{ padding: '4px 10px', fontSize: '0.74rem', height: 'auto' }}
                  >
                    + Agregar nutriente
                  </button>
                </div>
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.4rem', maxHeight: '160px', overflowY: 'auto' }}>
                  {formNutritionRows.map((nr, idx) => (
                    <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1.3fr 1fr 0.6fr auto', gap: '0.4rem', alignItems: 'center' }}>
                      <input
                        type="text"
                        placeholder="Nutriente (ej: Vitamina C)"
                        value={nr.nutrient}
                        onChange={(e) =>
                          setFormNutritionRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, nutrient: e.target.value } : r))
                          )
                        }
                        className="form-input"
                        style={{ height: '34px', fontSize: '0.8rem' }}
                      />
                      <input
                        type="text"
                        placeholder="Porción (ej: 1000 mg)"
                        value={nr.perServing}
                        onChange={(e) =>
                          setFormNutritionRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, perServing: e.target.value } : r))
                          )
                        }
                        className="form-input"
                        style={{ height: '34px', fontSize: '0.8rem' }}
                      />
                      <input
                        type="text"
                        placeholder="% VD"
                        value={nr.dailyValue}
                        onChange={(e) =>
                          setFormNutritionRows((prev) =>
                            prev.map((r, i) => (i === idx ? { ...r, dailyValue: e.target.value } : r))
                          )
                        }
                        className="form-input"
                        style={{ height: '34px', fontSize: '0.8rem' }}
                      />
                      <button
                        type="button"
                        onClick={() => setFormNutritionRows((prev) => prev.filter((_, i) => i !== idx))}
                        style={{ border: 'none', background: '#FEE2E2', color: '#DC2626', borderRadius: '6px', width: '30px', height: '34px', cursor: 'pointer', fontWeight: 800 }}
                        title="Eliminar fila"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* 3 Tarjetas de Modo de Uso & Dosificación */}
              <div className="mt-3">
                <label className="form-label">Modo de Uso &amp; Dosificación (3 tarjetas en la ficha):</label>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(180px, 1fr))', gap: '0.5rem' }}>
                  {formUsageSteps.map((st, idx) => (
                    <div key={idx} style={{ background: '#F8FAFC', border: '1px solid #E2E8F0', borderRadius: '8px', padding: '0.55rem', display: 'flex', flexDirection: 'column', gap: '0.35rem' }}>
                      <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569' }}>Tarjeta {idx + 1}</span>
                      <input
                        type="text"
                        placeholder="Título (ej: Dosis Diaria)"
                        value={st.title}
                        onChange={(e) =>
                          setFormUsageSteps((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, title: e.target.value } : item))
                          )
                        }
                        className="form-input"
                        style={{ height: '34px', fontSize: '0.8rem' }}
                      />
                      <textarea
                        rows={2}
                        placeholder="Instrucción..."
                        value={st.description}
                        onChange={(e) =>
                          setFormUsageSteps((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, description: e.target.value } : item))
                          )
                        }
                        className="form-textarea"
                        style={{ fontSize: '0.78rem', padding: '6px 8px' }}
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="modal-footer mt-4">
                <button type="button" onClick={() => setIsProductModalOpen(false)} className="btn btn-secondary">
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  {editingProduct ? 'Guardar Cambios' : 'Crear Suplemento'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Aumento Masivo de Precios (Tienda May Engine) */}
      {isBulkPriceModalOpen && (
        <div className="modal-backdrop">
          <div className="modal-card">
            <div className="modal-header">
              <h3>📈 Aumento Masivo de Precios</h3>
              <button onClick={() => setIsBulkPriceModalOpen(false)} className="modal-close-btn">
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleApplyBulk} className="modal-body">
              <p className="modal-hint">
                Ajustá masivamente los precios de los suplementos para trasladar listas de proveedores o aplicar promociones globales.
              </p>

              <div className="form-row-2">
                <div>
                  <label className="form-label">Dirección:</label>
                  <select
                    value={bulkDirection}
                    onChange={(e) => setBulkDirection(e.target.value as any)}
                    className="form-select"
                  >
                    <option value="increase">Aumentar precios (+)</option>
                    <option value="decrease">Rebajar precios (-)</option>
                  </select>
                </div>
                <div>
                  <label className="form-label">Tipo de Cálculo:</label>
                  <select
                    value={bulkType}
                    onChange={(e) => setBulkType(e.target.value as any)}
                    className="form-select"
                  >
                    <option value="percent">Porcentaje (%)</option>
                    <option value="fixed">Monto Fijo ($ ARS)</option>
                  </select>
                </div>
              </div>

              <div className="form-row-2 mt-3">
                <div>
                  <label className="form-label">Valor del Ajuste:</label>
                  <input
                    type="number"
                    min="1"
                    placeholder="Ej: 10"
                    value={bulkAmount}
                    onChange={(e) => setBulkAmount(e.target.value)}
                    className="form-input"
                    required
                  />
                </div>
                <div>
                  <label className="form-label">Categoría Destino:</label>
                  <select
                    value={bulkCategory}
                    onChange={(e) => setBulkCategory(e.target.value)}
                    className="form-select"
                  >
                    <option value="all">Todo el Catálogo</option>
                    <option value="proteinas">Solo Proteínas</option>
                    <option value="creatinas">Solo Creatinas</option>
                    <option value="pre-entrenos">Solo Pre-Entrenos</option>
                    <option value="combos">Solo Combos</option>
                    <option value="aminoacidos">Solo Aminoácidos</option>
                    <option value="salud-vitaminas">Solo Salud & Vitaminas</option>
                  </select>
                </div>
              </div>

              <div className="checkbox-wrap mt-3">
                <input
                  type="checkbox"
                  id="round-check"
                  checked={bulkRoundHundreds}
                  onChange={(e) => setBulkRoundHundreds(e.target.checked)}
                />
                <label htmlFor="round-check">
                  Redondear al centenar más cercano (ej: $42.870 → $42.900)
                </label>
              </div>

              <div className="modal-footer mt-4">
                <button type="button" onClick={() => setIsBulkPriceModalOpen(false)} className="btn btn-secondary">
                  Cancelar
                </button>
                <button type="submit" className="btn btn-primary">
                  Aplicar Ajuste a Catálogo
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        .admin-products-view {
          max-width: 1200px;
          margin: 0 auto;
        }
        .page-header-flex {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          flex-wrap: wrap;
          gap: 1rem;
          margin-bottom: 1.5rem;
        }
        .page-title {
          font-size: 1.75rem;
          font-weight: 800;
          color: #0F172A;
          margin: 0 0 0.25rem;
          letter-spacing: -0.02em;
        }
        .page-sub {
          font-size: 0.9rem;
          color: #64748B;
          margin: 0;
        }
        .header-actions {
          display: flex;
          gap: 0.65rem;
          flex-wrap: wrap;
        }
        .products-toast {
          position: fixed;
          bottom: 2rem;
          right: 2rem;
          background: #0F172A;
          color: #FFFFFF;
          padding: 0.85rem 1.25rem;
          border-radius: 8px;
          display: flex;
          align-items: center;
          gap: 0.65rem;
          box-shadow: 0 10px 25px rgba(0,0,0,0.2);
          z-index: 1000;
          font-weight: 600;
          font-size: 0.88rem;
          animation: slideUp 0.2s ease;
        }
        @keyframes slideUp {
          from { transform: translateY(20px); opacity: 0; }
          to { transform: translateY(0); opacity: 1; }
        }
        .products-toolbar-card {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 12px;
          padding: 1.25rem;
          margin-bottom: 1.5rem;
          display: flex;
          flex-direction: column;
          gap: 0.85rem;
        }
        .search-wrap {
          position: relative;
          width: 100%;
        }
        .search-icon {
          position: absolute;
          left: 1rem;
          top: 50%;
          transform: translateY(-50%);
          color: #94A3B8;
        }
        .search-input {
          width: 100%;
          height: 42px;
          padding: 0 1rem 0 2.75rem;
          border: 1px solid #E2E8F0;
          border-radius: 8px;
          font-size: 0.88rem;
          color: #0F172A;
          outline: none;
        }
        .search-input:focus {
          border-color: #0F172A;
        }
        .filters-row {
          display: flex;
          gap: 0.75rem;
          flex-wrap: wrap;
        }
        .filter-select {
          height: 38px;
          padding: 0 0.85rem;
          border: 1px solid #E2E8F0;
          border-radius: 8px;
          font-size: 0.84rem;
          color: #0F172A;
          background: #FFFFFF;
          outline: none;
        }
        /* Table */
        .products-table-card {
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 12px;
          overflow: hidden;
          box-shadow: 0 1px 3px rgba(0,0,0,0.02);
        }
        .products-table {
          width: 100%;
          min-width: 860px;
          border-collapse: collapse;
          font-size: 0.86rem;
        }
        .products-table th {
          background: #F8FAFC;
          color: #64748B;
          font-weight: 700;
          font-size: 0.72rem;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          padding: 0.9rem 1.25rem;
          border-bottom: 1px solid #E2E8F0;
          text-align: left;
        }
        .products-table td {
          padding: 1rem 1.25rem;
          border-bottom: 1px solid #F1F5F9;
          color: #1E293B;
          vertical-align: middle;
        }
        .products-table tr:hover td {
          background: #F8FAFC;
        }
        .prod-cell {
          display: flex;
          align-items: center;
          gap: 0.85rem;
        }
        .prod-thumb {
          width: 48px;
          height: 48px;
          object-fit: contain;
          background: #FFFFFF;
          border: 1px solid #E2E8F0;
          border-radius: 6px;
          padding: 2px;
          flex-shrink: 0;
        }
        .prod-title {
          display: block;
          color: #0F172A;
          font-size: 0.9rem;
        }
        .view-link {
          display: inline-flex;
          align-items: center;
          gap: 0.25rem;
          font-size: 0.72rem;
          color: #64748B;
          text-decoration: none;
          margin-top: 0.15rem;
        }
        .view-link:hover {
          color: var(--color-accent);
          text-decoration: underline;
        }
        .brand-badge {
          display: inline-block;
          font-weight: 700;
          font-size: 0.8rem;
          color: #0F172A;
        }
        .cat-sub {
          display: block;
          font-size: 0.72rem;
          color: #64748B;
        }
        .variants-mini-list {
          display: flex;
          flex-wrap: wrap;
          gap: 0.35rem;
        }
        .var-chip {
          background: #F1F5F9;
          font-size: 0.72rem;
          padding: 0.2rem 0.5rem;
          border-radius: 4px;
          color: #334155;
        }
        .price-bold {
          font-size: 0.92rem;
          color: #0F172A;
          display: block;
          margin-bottom: 4px;
        }
        .quick-price-edit-box {
          display: flex;
          align-items: center;
          gap: 4px;
          margin-top: 4px;
        }
        .quick-price-input {
          width: 85px;
          height: 28px;
          padding: 2px 6px;
          border: 1px solid #0284C7;
          border-radius: 4px;
          font-size: 0.8rem;
          font-weight: 700;
          outline: none;
        }
        .btn-quick-save {
          background: #16A34A;
          color: #FFFFFF;
          border: none;
          border-radius: 4px;
          width: 26px;
          height: 26px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        .btn-quick-cancel {
          background: #E2E8F0;
          color: #475569;
          border: none;
          border-radius: 4px;
          width: 26px;
          height: 26px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
        }
        .btn-open-quick-price {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          background: #F8FAFC;
          border: 1px solid #E2E8F0;
          color: #0284C7;
          font-size: 0.72rem;
          font-weight: 700;
          padding: 2px 6px;
          border-radius: 4px;
          cursor: pointer;
          margin-top: 2px;
        }
        .btn-open-quick-price:hover {
          background: #F0F9FF;
          border-color: #0284C7;
        }
        .destacados-toggle-row {
          display: flex;
          gap: 4px;
          margin-top: 6px;
        }
        .toggle-pill {
          display: inline-flex;
          align-items: center;
          gap: 3px;
          padding: 2px 6px;
          border-radius: 4px;
          font-size: 0.7rem;
          font-weight: 700;
          background: #F1F5F9;
          color: #64748B;
          border: 1px solid #E2E8F0;
          cursor: pointer;
          transition: all 0.15s ease;
        }
        .toggle-pill:hover {
          background: #E2E8F0;
        }
        .toggle-pill.active-fire {
          background: #FEF2F2;
          border-color: #F87171;
          color: #DC2626;
        }
        .toggle-pill.active-star {
          background: #FEFCE8;
          border-color: #FDE047;
          color: #CA8A04;
        }
        .stock-badge {
          font-size: 0.78rem;
          font-weight: 700;
          color: #166534;
          background: #DCFCE7;
          padding: 0.25rem 0.6rem;
          border-radius: 9999px;
        }
        .stock-badge.low {
          background: #FEF3C7;
          color: #92400E;
        }
        .actions-cell {
          display: inline-flex;
          gap: 0.35rem;
        }
        .action-btn {
          width: 32px;
          height: 32px;
          border: 1px solid #E2E8F0;
          background: #FFFFFF;
          border-radius: 6px;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.12s ease;
        }
        .action-btn.edit { color: #0284C7; }
        .action-btn.edit:hover { background: #F0F9FF; border-color: #0284C7; }
        .action-btn.delete { color: #DC2626; }
        .action-btn.delete:hover { background: #FEF2F2; border-color: #DC2626; }
        /* Modal */
        .modal-backdrop {
          position: fixed;
          inset: 0;
          background: rgba(15, 23, 42, 0.5);
          backdrop-filter: blur(2px);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1100;
          padding: 1rem;
        }
        .modal-card {
          background: #FFFFFF;
          border-radius: 12px;
          width: 100%;
          max-width: 540px;
          box-shadow: 0 20px 40px rgba(0,0,0,0.18);
          overflow: hidden;
          animation: popIn 0.18s ease;
        }
        @keyframes popIn {
          from { transform: scale(0.96); opacity: 0; }
          to { transform: scale(1); opacity: 1; }
        }
        .modal-header {
          padding: 1.25rem 1.5rem;
          border-bottom: 1px solid #E2E8F0;
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .modal-header h3 {
          margin: 0;
          font-size: 1.15rem;
          font-weight: 800;
          color: #0F172A;
        }
        .modal-close-btn {
          border: none;
          background: transparent;
          color: #94A3B8;
          cursor: pointer;
        }
        .modal-body {
          padding: 1.5rem;
          max-height: 80vh;
          overflow-y: auto;
        }
        .modal-hint {
          font-size: 0.84rem;
          color: #64748B;
          margin-bottom: 1.25rem;
          line-height: 1.5;
        }
        .form-label {
          display: block;
          font-size: 0.8rem;
          font-weight: 700;
          color: #1E293B;
          margin-bottom: 0.4rem;
        }
        .form-select, .form-input, .form-textarea {
          width: 100%;
          border: 1px solid #CBD5E1;
          border-radius: 6px;
          font-size: 0.88rem;
          color: #0F172A;
          background: #FFFFFF;
          outline: none;
        }
        .form-select, .form-input {
          height: 42px;
          padding: 0 0.85rem;
        }
        .form-textarea {
          padding: 0.65rem 0.85rem;
        }
        .form-select:focus, .form-input:focus, .form-textarea:focus {
          border-color: #0F172A;
        }
        .form-row-2 {
          display: grid;
          grid-template-columns: 1fr;
          gap: 0.75rem;
        }
        @media (min-width: 600px) {
          .form-row-2 {
            grid-template-columns: 1fr 1fr;
          }
        }
        .checkbox-wrap {
          display: flex;
          align-items: center;
          gap: 0.5rem;
          font-size: 0.84rem;
          color: #334155;
          font-weight: 600;
        }
        .modal-footer {
          display: flex;
          justify-content: flex-end;
          gap: 0.75rem;
          flex-wrap: wrap;
        }
      `}</style>
    </div>
  );
};