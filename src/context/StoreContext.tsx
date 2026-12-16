import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { Product, Category, StoreSettings, Order } from '../types';
import {
  PRODUCTS as INITIAL_PRODUCTS,
  CATEGORIES as INITIAL_CATEGORIES,
  STORE_SETTINGS as INITIAL_STORE_SETTINGS,
} from '../lib/mockData';
import {
  fetchStoreData,
  fetchAdminDataApi,
  submitOrderToDb,
  postAdminActionApi,
  postAdminActionWithResponseApi,
  getAdminToken,
} from '../lib/api';

export type DbSyncStatus = 'syncing' | 'live' | 'local';

interface StoreContextType {
  products: Product[];
  categories: Category[];
  orders: Order[];
  settings: StoreSettings;
  dbStatus: DbSyncStatus;
  refreshStore: () => Promise<void>;
  refreshAdminData: () => Promise<boolean>;
  updateProductStock: (productId: string, variantId: string, newStock: number) => void;
  createOrder: (newOrder: Order) => Promise<boolean>;
  updateOrderStatus: (
    orderId: string,
    paymentStatus?: Order['paymentStatus'],
    fulfillmentStatus?: Order['fulfillmentStatus'],
    trackingNumber?: string
  ) => Promise<{ ok?: boolean; emailSent?: boolean; emailError?: string | null } | null>;
  updateSettings: (newSettings: Partial<StoreSettings>) => void;
  addProduct: (product: Product) => void;
  updateProduct: (product: Product) => void;
  deleteProduct: (productId: string) => void;
  applyBulkPriceAdjustment: (params: {
    targetCategory?: string;
    targetBrand?: string;
    direction: 'increase' | 'decrease';
    type: 'percent' | 'fixed';
    amount: number;
    roundHundreds: boolean;
  }) => void;
  resetToFactoryProducts: () => void;
  theme: 'neon' | 'light';
  toggleTheme: () => void;
}

const StoreContext = createContext<StoreContextType | undefined>(undefined);

const ORDERS_KEY = 'suplementos_top_orders_v3';
const PRODUCTS_KEY = 'suplementos_top_products_v7';
const SETTINGS_KEY = 'suplementos_top_settings_v6';

export const StoreProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>(() => {
    try {
      const saved = localStorage.getItem(PRODUCTS_KEY);
      return saved ? JSON.parse(saved) : INITIAL_PRODUCTS;
    } catch {
      return INITIAL_PRODUCTS;
    }
  });

  const [categories, setCategories] = useState<Category[]>(INITIAL_CATEGORIES);

  const [orders, setOrders] = useState<Order[]>(() => {
    try {
      const saved = localStorage.getItem(ORDERS_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });

  const [settings, setSettings] = useState<StoreSettings>(() => {
    try {
      const saved = localStorage.getItem(SETTINGS_KEY);
      return saved ? JSON.parse(saved) : INITIAL_STORE_SETTINGS;
    } catch {
      return INITIAL_STORE_SETTINGS;
    }
  });

  const [dbStatus, setDbStatus] = useState<DbSyncStatus>('syncing');

  // Tema único: diseño claro (blanco) profesional.
  const theme: 'neon' | 'light' = 'light';

  useEffect(() => {
    try {
      localStorage.removeItem('suplementos_top_theme');
      document.documentElement.removeAttribute('data-theme');
    } catch (e) {
      console.error(e);
    }
  }, []);

  const refreshStore = useCallback(async () => {
    const remote = await fetchStoreData(false);
    if (remote && remote.configured) {
      if (Array.isArray(remote.categories) && remote.categories.length > 0) {
        setCategories(remote.categories);
      }
      if (Array.isArray(remote.products) && remote.products.length > 0) {
        setProducts(remote.products);
      }
      if (remote.settings) {
        setSettings((prev) => ({ ...prev, ...remote.settings }));
      }
      setDbStatus('live');
    } else {
      setDbStatus('local');
    }
  }, []);

  const refreshAdminData = useCallback(async () => {
    const adminData = await fetchAdminDataApi();
    if (!adminData) return false;
    if (Array.isArray(adminData.categories) && adminData.categories.length > 0) {
      setCategories(adminData.categories);
    }
    if (Array.isArray(adminData.products)) {
      setProducts(adminData.products);
    }
    if (Array.isArray(adminData.orders)) {
      setOrders(adminData.orders);
    }
    if (adminData.settings) {
      setSettings((prev) => ({ ...prev, ...adminData.settings }));
    }
    setDbStatus('live');
    return true;
  }, []);

  // Hydrate live storefront data from Neon Postgres on mount
  useEffect(() => {
    let active = true;
    (async () => {
      if (getAdminToken()) {
        const ok = await refreshAdminData();
        if (ok || !active) return;
      }
      if (active) {
        await refreshStore();
      }
    })();
    return () => {
      active = false;
    };
  }, [refreshStore, refreshAdminData]);

  const toggleTheme = () => {};

  useEffect(() => {
    try {
      localStorage.setItem(PRODUCTS_KEY, JSON.stringify(products));
    } catch (e) {
      console.error(e);
    }
  }, [products]);

  useEffect(() => {
    try {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(orders));
    } catch (e) {
      console.error(e);
    }
  }, [orders]);

  useEffect(() => {
    try {
      localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
    } catch (e) {
      console.error(e);
    }
  }, [settings]);

  const updateProductStock = (productId: string, variantId: string, newStock: number) => {
    const clampedStock = Math.max(0, newStock);
    setProducts((prev) =>
      prev.map((prod) => {
        if (prod.id !== productId) return prod;
        const updatedVariants = prod.variants.map((v) =>
          v.id === variantId ? { ...v, stock: clampedStock } : v
        );
        return { ...prod, variants: updatedVariants };
      })
    );
    void postAdminActionApi('update_stock', { productId, variantId, newStock: clampedStock });
  };

  const createOrder = async (newOrder: Order): Promise<boolean> => {
    setOrders((prev) => [newOrder, ...prev]);

    // Descontar stock optimísticamente en memoria
    setProducts((prevProducts) =>
      prevProducts.map((prod) => {
        const boughtItems = newOrder.items.filter((item) => item.productId === prod.id);
        if (boughtItems.length === 0) return prod;

        const updatedVariants = prod.variants.map((v) => {
          const matchedItem = boughtItems.find((item) => item.variantId === v.id);
          if (matchedItem) {
            return { ...v, stock: Math.max(0, v.stock - matchedItem.quantity) };
          }
          return v;
        });

        return { ...prod, variants: updatedVariants };
      })
    );

    // Persistir pedido + descuento de stock atómico en PostgreSQL
    return await submitOrderToDb(newOrder);
  };

  const updateOrderStatus = async (
    orderId: string,
    paymentStatus?: Order['paymentStatus'],
    fulfillmentStatus?: Order['fulfillmentStatus'],
    trackingNumber?: string
  ) => {
    setOrders((prev) =>
      prev.map((order) => {
        if (order.id !== orderId) return order;
        return {
          ...order,
          paymentStatus: paymentStatus ?? order.paymentStatus,
          fulfillmentStatus: fulfillmentStatus ?? order.fulfillmentStatus,
          trackingNumber: trackingNumber ?? order.trackingNumber,
        };
      })
    );
    return (await postAdminActionWithResponseApi('update_order_status', {
      orderId,
      paymentStatus,
      fulfillmentStatus,
      trackingNumber,
    })) as { ok?: boolean; emailSent?: boolean; emailError?: string | null } | null;
  };

  const updateSettings = (newSettings: Partial<StoreSettings>) => {
    setSettings((prev) => {
      const merged = { ...prev, ...newSettings };
      void postAdminActionApi('update_settings', { settings: merged });
      return merged;
    });
  };

  const addProduct = (newProd: Product) => {
    setProducts((prev) => [newProd, ...prev]);
    void postAdminActionApi('add_product', { product: newProd });
  };

  const updateProduct = (updatedProd: Product) => {
    setProducts((prev) => prev.map((p) => (p.id === updatedProd.id ? updatedProd : p)));
    void postAdminActionApi('update_product', { product: updatedProd });
  };

  const deleteProduct = (productId: string) => {
    setProducts((prev) => prev.filter((p) => p.id !== productId));
    void postAdminActionApi('delete_product', { productId });
  };

  const applyBulkPriceAdjustment = ({
    targetCategory = 'all',
    targetBrand = 'all',
    direction,
    type,
    amount,
    roundHundreds,
  }: {
    targetCategory?: string;
    targetBrand?: string;
    direction: 'increase' | 'decrease';
    type: 'percent' | 'fixed';
    amount: number;
    roundHundreds: boolean;
  }) => {
    setProducts((prev) =>
      prev.map((prod) => {
        if (targetCategory !== 'all' && prod.category.slug !== targetCategory && prod.category.id !== targetCategory) {
          return prod;
        }
        if (targetBrand !== 'all' && prod.brand.toLowerCase() !== targetBrand.toLowerCase()) {
          return prod;
        }

        const updatedVariants = prod.variants.map((v) => {
          let price = v.priceInCents;
          if (type === 'percent') {
            const factor = direction === 'increase' ? 1 + amount / 100 : Math.max(0.1, 1 - amount / 100);
            price = Math.round(price * factor);
          } else {
            const deltaCents = amount * 100;
            price = direction === 'increase' ? price + deltaCents : Math.max(10000, price - deltaCents);
          }

          if (roundHundreds) {
            const pesos = price / 100;
            const roundedPesos = Math.round(pesos / 100) * 100;
            price = roundedPesos * 100;
          }

          return { ...v, priceInCents: price };
        });

        const minPrice =
          updatedVariants.length > 0
            ? Math.min(...updatedVariants.map((v) => v.priceInCents))
            : prod.basePriceInCents;

        return { ...prod, basePriceInCents: minPrice, variants: updatedVariants };
      })
    );

    void postAdminActionApi('bulk_price_adjustment', {
      targetCategory,
      targetBrand,
      direction,
      type,
      amount,
      roundHundreds,
    });
  };

  const resetToFactoryProducts = () => {
    setProducts(INITIAL_PRODUCTS);
    localStorage.removeItem(PRODUCTS_KEY);
    void postAdminActionApi('reset_factory_products', { products: INITIAL_PRODUCTS });
  };

  return (
    <StoreContext.Provider
      value={{
        products,
        categories,
        orders,
        settings,
        dbStatus,
        refreshStore,
        refreshAdminData,
        updateProductStock,
        createOrder,
        updateOrderStatus,
        updateSettings,
        addProduct,
        updateProduct,
        deleteProduct,
        applyBulkPriceAdjustment,
        resetToFactoryProducts,
        theme,
        toggleTheme,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export const useStore = () => {
  const context = useContext(StoreContext);
  if (!context) {
    throw new Error('useStore must be used within a StoreProvider');
  }
  return context;
};
