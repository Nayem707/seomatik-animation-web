import { createSlice } from "@reduxjs/toolkit";
import { loadState, saveState, removeState } from "@/utils/storage";
import { CART_STORAGE_KEY } from "./cart.constants";
import {
  buildCartItem,
  calcCartTotals,
  matchesCartItem,
  normalisePersistedItems,
  normaliseSelector,
  refreshLineTotals,
  requiresVariantSelection,
  resolveItemKey,
  toPackageOption,
} from "./cart.utils";

const emptyCart = {
  items: [],
  selectedItemIds: [],
  subtotal: 0,
  totalItems: 0,
};

const loadPersistedCart = () => {
  const saved = loadState(CART_STORAGE_KEY, null);
  if (!saved || !Array.isArray(saved.items)) {
    return { ...emptyCart };
  }
  const items = refreshLineTotals(normalisePersistedItems(saved.items));
  const itemKeys = new Set(items.map((item) => item.itemKey));
  const selectedItemIds = Array.isArray(saved.selectedItemIds)
    ? [...new Set(saved.selectedItemIds.filter((key) => itemKeys.has(key)))]
    : items.map((item) => item.itemKey);
  const totals = calcCartTotals(items);
  return {
    items,
    selectedItemIds,
    subtotal: totals.subtotal,
    totalItems: items.reduce((sum, item) => sum + item.quantity, 0),
  };
};

const persistCart = (state) => {
  saveState(CART_STORAGE_KEY, {
    items: state.items,
    selectedItemIds: state.selectedItemIds,
    subtotal: state.subtotal,
    totalItems: state.totalItems,
  });
};

const reconcileSelectedItemIds = (state) => {
  const itemKeys = new Set(state.items.map((item) => item.itemKey));
  state.selectedItemIds = [
    ...new Set(state.selectedItemIds.filter((key) => itemKeys.has(key))),
  ];
};

const applyTotals = (state) => {
  state.items = refreshLineTotals(state.items);
  reconcileSelectedItemIds(state);
  const totals = calcCartTotals(state.items);
  state.subtotal = totals.subtotal;
  state.totalItems = state.items.reduce((sum, item) => sum + item.quantity, 0);
  persistCart(state);
};

const persisted = loadPersistedCart();

const cartSlice = createSlice({
  name: "cart",
  initialState: {
    items: persisted.items,
    selectedItemIds: persisted.selectedItemIds,
    subtotal: persisted.subtotal,
    totalItems: persisted.totalItems,
    pendingProductIds: [],
    loading: false,
    mutating: false,
    error: null,
    initialized: true,
  },
  reducers: {
    hydrateCart(state) {
      const next = loadPersistedCart();
      state.items = next.items;
      state.selectedItemIds = next.selectedItemIds;
      state.subtotal = next.subtotal;
      state.totalItems = next.totalItems;
      state.loading = false;
      state.error = null;
      state.initialized = true;
    },

    addToCart(state, action) {
      const product = action.payload;
      if (!product?.id) return;

      const quantity = Math.max(1, Number(product.quantity) || 1);
      const selectedColor = product.selectedColor || null;
      const selectedSize = product.selectedSize || null;
      if (requiresVariantSelection(product, selectedColor, selectedSize)) {
        return;
      }

      const draft = buildCartItem(
        { ...product, selectedColor, selectedSize },
        quantity,
      );
      const existing = state.items.find(
        (item) => item.itemKey === draft.itemKey,
      );

      if (existing) {
        const nextQty = existing.quantity + quantity;
        existing.quantity =
          existing.stock > 0 ? Math.min(nextQty, existing.stock) : nextQty;
      } else {
        state.items.unshift(draft);
        state.selectedItemIds.push(draft.itemKey);
      }

      applyTotals(state);
      state.error = null;
    },

    setQuantity(state, action) {
      const selector = normaliseSelector(action.payload);
      const quantity = Math.max(1, Number(action.payload?.quantity) || 1);
      const target = state.items.find((item) =>
        matchesCartItem(item, selector),
      );
      if (!target) return;

      target.quantity =
        target.stock > 0 ? Math.min(quantity, target.stock) : quantity;
      applyTotals(state);
      state.error = null;
    },

    updateCartItemOptions(state, action) {
      const selector = normaliseSelector(action.payload);
      const target = state.items.find((item) =>
        matchesCartItem(item, selector),
      );
      if (!target) return;
      const previousItemKey = target.itemKey;
      const wasSelected = state.selectedItemIds.includes(target.itemKey);

      const nextColor =
        action.payload.selectedColor !== undefined
          ? action.payload.selectedColor || null
          : target.selectedColor;
      const nextSize =
        action.payload.selectedSize !== undefined
          ? action.payload.selectedSize || null
          : target.selectedSize;

      // Resolve a package change (by object or id) against the line's stored options.
      const packageChanged =
        action.payload.selectedPackage !== undefined ||
        action.payload.selectedPackageId !== undefined;
      let nextPackage;
      if (packageChanged) {
        const nextPkgId =
          action.payload.selectedPackage?.id ??
          action.payload.selectedPackageId ??
          null;
        nextPackage = nextPkgId
          ? (target.packageOptions || []).find((pkg) => pkg.id === nextPkgId) ||
            (action.payload.selectedPackage
              ? toPackageOption(action.payload.selectedPackage)
              : null)
          : null;
      }

      const resolvedPackageId = packageChanged
        ? nextPackage?.id || null
        : target.selectedPackageId || null;
      const nextKey = resolveItemKey(
        target.id,
        nextColor,
        nextSize,
        resolvedPackageId,
      );

      const applyPackage = (item) => {
        if (!packageChanged) return;
        item.selectedPackageId = nextPackage?.id || null;
        item.packageName = nextPackage?.name || null;
        item.packagePrice = nextPackage ? Number(nextPackage.price) : null;
        item.packageComponents = nextPackage?.items || null;
        // Add-on model: product price + selected package price (0 when "None").
        item.price =
          Number(item.productPrice ?? 0) +
          (nextPackage ? Number(nextPackage.price) : 0);
      };

      if (nextKey === target.itemKey) {
        target.selectedColor = nextColor;
        target.selectedSize = nextSize;
        applyPackage(target);
        applyTotals(state);
        return;
      }

      const duplicate = state.items.find(
        (item) =>
          item.itemKey === nextKey && item.cartItemId !== target.cartItemId,
      );

      if (duplicate) {
        const mergedQty = duplicate.quantity + target.quantity;
        duplicate.quantity =
          duplicate.stock > 0
            ? Math.min(mergedQty, duplicate.stock)
            : mergedQty;
        if (wasSelected && !state.selectedItemIds.includes(duplicate.itemKey)) {
          state.selectedItemIds.push(duplicate.itemKey);
        }
        state.items = state.items.filter(
          (item) => item.cartItemId !== target.cartItemId,
        );
      } else {
        target.selectedColor = nextColor;
        target.selectedSize = nextSize;
        applyPackage(target);
        target.itemKey = nextKey;
        target.cartItemId = nextKey;
        if (wasSelected) {
          state.selectedItemIds = state.selectedItemIds.map((key) =>
            key === previousItemKey ? nextKey : key,
          );
        }
      }

      applyTotals(state);
      state.error = null;
    },

    removeFromCart(state, action) {
      const selector = normaliseSelector(action.payload);
      state.items = state.items.filter(
        (item) => !matchesCartItem(item, selector),
      );
      applyTotals(state);
      state.error = null;
    },

    removeCartItemsByKeys(state, action) {
      const itemKeys = new Set(
        Array.isArray(action.payload) ? action.payload : [],
      );
      if (itemKeys.size === 0) return;

      state.items = state.items.filter((item) => !itemKeys.has(item.itemKey));
      applyTotals(state);
      state.error = null;
    },

    toggleCartItemSelection(state, action) {
      const itemKey = action.payload;
      if (!state.items.some((item) => item.itemKey === itemKey)) return;

      state.selectedItemIds = state.selectedItemIds.includes(itemKey)
        ? state.selectedItemIds.filter((key) => key !== itemKey)
        : [...state.selectedItemIds, itemKey];
      persistCart(state);
    },

    selectAllCartItems(state) {
      state.selectedItemIds = state.items.map((item) => item.itemKey);
      persistCart(state);
    },

    clearCartSelection(state) {
      state.selectedItemIds = [];
      persistCart(state);
    },

    clearCart(state) {
      state.items = [];
      state.selectedItemIds = [];
      state.subtotal = 0;
      state.totalItems = 0;
      state.pendingProductIds = [];
      state.error = null;
      removeState(CART_STORAGE_KEY);
    },

    resetCartState(state) {
      // Local cart is guest-friendly — keep persisted items across logout.
      const next = loadPersistedCart();
      state.items = next.items;
      state.selectedItemIds = next.selectedItemIds;
      state.subtotal = next.subtotal;
      state.totalItems = next.totalItems;
      state.pendingProductIds = [];
      state.loading = false;
      state.mutating = false;
      state.error = null;
      state.initialized = true;
    },
  },
});

export const {
  hydrateCart,
  addToCart,
  setQuantity,
  updateCartItemOptions,
  removeFromCart,
  removeCartItemsByKeys,
  toggleCartItemSelection,
  selectAllCartItems,
  clearCartSelection,
  clearCart,
  resetCartState,
} = cartSlice.actions;

export default cartSlice.reducer;
