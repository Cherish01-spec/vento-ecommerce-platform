import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { useAuth } from './AuthContext';
import { apiRequest } from './auth/api';
import { useToast } from './components/ui';

const STORAGE_KEY = 'vento_guest_cart_v1';

const CartContext = createContext(null);
export const useCart = () => useContext(CartContext);

function makeKey() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return 'vnt-' + Date.now() + '-' + Math.random().toString(36).slice(2, 10);
}

function calcSubtotal(items) {
  return items.reduce((sum, item) => sum + (item.unavailable ? 0 : item.unitPriceCents * item.quantity), 0);
}

function readGuestCart() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { items: [], mergeKey: makeKey() };
    const parsed = JSON.parse(raw);
    const items = Array.isArray(parsed?.items)
      ? parsed.items.filter(
        item => typeof item?.variantId === 'string'
          && Number.isSafeInteger(item?.quantity) && item.quantity > 0
          && Number.isSafeInteger(item?.unitPriceCents) && item.unitPriceCents > 0,
      )
      : [];
    const mergeKey = typeof parsed?.mergeKey === 'string' && parsed.mergeKey ? parsed.mergeKey : makeKey();
    // Upgrade legacy guest snapshots only. Authenticated carts are repriced by the server.
    if (!parsed.currency) {
      for (const item of items) item.unitPriceCents *= 85;
    }
    return { items, mergeKey };
  } catch {
    return { items: [], mergeKey: makeKey() };
  }
}

function writeGuestCart(items, mergeKey = makeKey()) {
  try {
    if (!items.length) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ items, mergeKey, currency: 'inr' }));
    }
  } catch {
    // Ignore storage quota errors cleanly.
  }
}

function clearGuestCart() {
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage errors cleanly.
  }
}

function toPayloadItems(items) {
  return items.map(({ variantId, quantity }) => ({ variantId, quantity }));
}

export function CartProvider({ children }) {
  const { user, loading: authLoading } = useAuth();
  const notify = useToast();
  const [items, setItems] = useState([]);
  const [subtotalCents, setSubtotalCents] = useState(0);
  const [syncing, setSyncing] = useState(false);
  const [mutating, setMutating] = useState(false);
  const [error, setError] = useState('');
  const [syncedKey, setSyncedKey] = useState(null);
  const [retryNonce, setRetryNonce] = useState(0);

  const userKey = user ? String(user._id ?? user.id ?? user.email) : 'guest';
  const needsSync = !authLoading && syncedKey !== userKey;
  const loading = authLoading || syncing || needsSync;

  const refreshCart = useCallback(async () => {
    if (!user) {
      const guest = readGuestCart();
      setItems(guest.items);
      setSubtotalCents(calcSubtotal(guest.items));
      setError('');
      return;
    }
    const data = await apiRequest('cart');
    setItems(data.items ?? []);
    setSubtotalCents(data.subtotalCents ?? 0);
    setError('');
  }, [user]);

  useEffect(() => {
    if (authLoading) return;
    let active = true;
    const controller = new AbortController();

    async function syncCart() {
      setSyncing(false);
      if (!user) {
        const guest = readGuestCart();
        if (active) {
          setItems(guest.items);
          setSubtotalCents(calcSubtotal(guest.items));
          setError('');
          setSyncedKey('guest');
        }
        return;
      }

      setSyncing(true);
      setError('');
      try {
        let guest = readGuestCart();
        if (guest.items.length > 0) {
          let mergedData = null;
          let skippedUnavailable = false;
          while (guest.items.length > 0) {
            try {
              mergedData = await apiRequest('cart/merge', {
                method: 'POST', signal: controller.signal,
                body: { items: toPayloadItems(guest.items), mergeKey: guest.mergeKey },
              });
              break;
            } catch (failure) {
              if (!active) return;
              const badId = failure.details?.variantId;
              if (failure.code === 'ITEM_UNAVAILABLE' && badId) {
                skippedUnavailable = true;
                const remaining = guest.items.filter(item => item.variantId !== badId);
                const nextKey = makeKey();
                writeGuestCart(remaining, nextKey);
                guest = { items: remaining, mergeKey: nextKey };
              } else {
                throw failure;
              }
            }
          }
          if (!active) return;
          clearGuestCart();
          if (mergedData) {
            if (active) {
              setItems(mergedData.items ?? []);
              setSubtotalCents(mergedData.subtotalCents ?? 0);
            }
            if (skippedUnavailable) {
              notify('Guest cart merged. Unavailable items were skipped.', 'warning');
            } else {
              notify('Your guest cart was merged.');
            }
          } else {
            const data = await apiRequest('cart', { signal: controller.signal });
            if (active) {
              setItems(data.items ?? []);
              setSubtotalCents(data.subtotalCents ?? 0);
            }
            if (skippedUnavailable) {
              notify('Unavailable guest items were removed.', 'warning');
            }
          }
        } else {
          const data = await apiRequest('cart', { signal: controller.signal });
          if (active) {
            setItems(data.items ?? []);
            setSubtotalCents(data.subtotalCents ?? 0);
          }
        }
        if (active) setSyncedKey(userKey);
      } catch (failure) {
        if (active) {
          setError(failure.message || 'Could not load your cart.');
          setSyncedKey(userKey);
        }
      } finally {
        if (active) setSyncing(false);
      }
    }

    syncCart();
    return () => { active = false; controller.abort(); };
  }, [authLoading, user, userKey, retryNonce, notify]);

  const retry = useCallback(() => {
    setSyncedKey(null);
    setRetryNonce(n => n + 1);
  }, []);

  const addItem = useCallback(async (product, variant, quantity = 1) => {
    if (!Number.isSafeInteger(quantity) || quantity < 1) {
      throw new Error('Choose a quantity of at least 1.');
    }
    if (variant.availableQty <= 0) {
      throw new Error('This option is currently out of stock.');
    }
    const existing = items.find(item => item.variantId === variant._id);
    const nextQty = (existing?.quantity ?? 0) + quantity;
    if (nextQty > variant.availableQty) {
      throw new Error(`Only ${variant.availableQty} available in stock.`);
    }

    if (!user) {
      const nextItem = {
        variantId: variant._id,
        productId: product._id,
        slug: product.slug,
        title: product.title,
        sku: variant.sku,
        attributes: variant.attributes ?? {},
        unitPriceCents: variant.priceCents,
        quantity: nextQty,
        image: variant.images?.[0],
        availableQty: variant.availableQty,
      };
      const nextItems = existing
        ? items.map(item => (item.variantId === variant._id ? nextItem : item))
        : [...items, nextItem];
      writeGuestCart(nextItems, makeKey());
      setItems(nextItems);
      setSubtotalCents(calcSubtotal(nextItems));
      return nextItems;
    }

    const validExisting = items.filter(item => !item.unavailable);
    const nextPayload = existing
      ? validExisting.map(item => (item.variantId === variant._id
        ? { variantId: item.variantId, quantity: nextQty }
        : { variantId: item.variantId, quantity: item.quantity }))
      : [...toPayloadItems(validExisting), { variantId: variant._id, quantity: nextQty }];

    setMutating(true);
    try {
      const data = await apiRequest('cart', { method: 'PUT', body: { items: nextPayload } });
      setItems(data.items ?? []);
      setSubtotalCents(data.subtotalCents ?? 0);
      setError('');
      return data.items ?? [];
    } finally {
      setMutating(false);
    }
  }, [items, user]);

  const removeItem = useCallback(async variantId => {
    const remaining = items.filter(item => item.variantId !== variantId);
    if (!user) {
      writeGuestCart(remaining, makeKey());
      setItems(remaining);
      setSubtotalCents(calcSubtotal(remaining));
      return;
    }

    setMutating(true);
    try {
      const data = remaining.length === 0
        ? await apiRequest('cart', { method: 'DELETE' })
        : await apiRequest('cart', { method: 'PUT', body: { items: toPayloadItems(remaining) } });
      setItems(data.items ?? []);
      setSubtotalCents(data.subtotalCents ?? 0);
      setError('');
    } catch (failure) {
      if (failure.code === 'ITEM_UNAVAILABLE') {
        await refreshCart();
        throw new Error('Remove all unavailable items first.');
      }
      throw failure;
    } finally {
      setMutating(false);
    }
  }, [items, user, refreshCart]);

  const updateQuantity = useCallback(async (variantId, quantity) => {
    if (!Number.isSafeInteger(quantity)) return;
    if (quantity <= 0) {
      await removeItem(variantId);
      return;
    }
    const target = items.find(item => item.variantId === variantId);
    if (!target || target.unavailable) return;
    if (target.availableQty > 0 && quantity > target.availableQty) {
      throw new Error(`Only ${target.availableQty} available in stock.`);
    }

    if (!user) {
      const nextItems = items.map(item => (item.variantId === variantId ? { ...item, quantity } : item));
      writeGuestCart(nextItems, makeKey());
      setItems(nextItems);
      setSubtotalCents(calcSubtotal(nextItems));
      return;
    }

    const nextPayload = items.map(item => ({
      variantId: item.variantId,
      quantity: item.variantId === variantId ? quantity : item.quantity,
    }));

    setMutating(true);
    try {
      const data = await apiRequest('cart', { method: 'PUT', body: { items: nextPayload } });
      setItems(data.items ?? []);
      setSubtotalCents(data.subtotalCents ?? 0);
      setError('');
    } catch (failure) {
      if (failure.code === 'ITEM_UNAVAILABLE') {
        await refreshCart();
        throw new Error('Remove unavailable items from your cart before updating quantities.');
      }
      throw failure;
    } finally {
      setMutating(false);
    }
  }, [items, user, removeItem, refreshCart]);

  const clearCart = useCallback(async () => {
    if (!user) {
      clearGuestCart();
      setItems([]);
      setSubtotalCents(0);
      return;
    }
    setMutating(true);
    try {
      const data = await apiRequest('cart', { method: 'DELETE' });
      setItems(data.items ?? []);
      setSubtotalCents(data.subtotalCents ?? 0);
      setError('');
    } finally {
      setMutating(false);
    }
  }, [user]);

  const totalCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items],
  );

  const value = useMemo(() => ({
    items,
    subtotalCents,
    totalCount,
    loading,
    mutating,
    error,
    isAuthenticated: Boolean(user),
    addItem,
    updateQuantity,
    removeItem,
    clearCart,
    refreshCart,
    retry,
  }), [
    items, subtotalCents, totalCount, loading, mutating, error, user,
    addItem, updateQuantity, removeItem, clearCart, refreshCart, retry,
  ]);

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}
