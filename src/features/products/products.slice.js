import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { api } from "@/services/api";

const getErrorMessage = (error, fallback) =>
  error?.response?.data?.error?.message || fallback;

export const ADMIN_PRODUCTS_CACHE_TTL_MS = 60_000;

export const getAdminProductsCacheKey = (params = {}) =>
  JSON.stringify(
    Object.entries(params)
      .filter(
        ([, value]) => value !== undefined && value !== null && value !== "",
      )
      .sort(([left], [right]) => left.localeCompare(right)),
  );

const requestProductList = async (params, rejectWithValue) => {
  try {
    const response = await api.getProducts(params);
    return {
      items: response?.data || [],
      meta: response?.meta || null,
    };
  } catch (error) {
    return rejectWithValue(getErrorMessage(error, "Failed to load products"));
  }
};

export const fetchProducts = createAsyncThunk(
  "product/fetchProducts",
  async (params = {}, { rejectWithValue }) =>
    requestProductList(params, rejectWithValue),
);

export const fetchAdminProducts = createAsyncThunk(
  "product/fetchAdminProducts",
  async ({ params = {} } = {}, { rejectWithValue }) =>
    requestProductList(params, rejectWithValue),
  {
    condition: ({ params = {}, force = false } = {}, { getState }) => {
      const key = getAdminProductsCacheKey(params);
      const entry = getState().product.adminListCache[key];
      if (entry?.status === "pending") return false;
      if (force || entry?.status !== "fulfilled") return true;
      return Date.now() - entry.fetchedAt >= ADMIN_PRODUCTS_CACHE_TTL_MS;
    },
  },
);

export const fetchFeaturedProducts = createAsyncThunk(
  "product/fetchFeaturedProducts",
  async (limit = 8, { rejectWithValue }) => {
    try {
      return await api.getFeaturedProducts(limit);
    } catch (error) {
      return rejectWithValue(
        getErrorMessage(error, "Failed to load featured products"),
      );
    }
  },
);

export const fetchPopularProducts = createAsyncThunk(
  "product/fetchPopularProducts",
  async (limit = 8, { rejectWithValue }) => {
    try {
      return await api.getPopularProducts(limit);
    } catch (error) {
      return rejectWithValue(
        getErrorMessage(error, "Failed to load popular products"),
      );
    }
  },
);

export const fetchNewArrivalProducts = createAsyncThunk(
  "product/fetchNewArrivalProducts",
  async (limit = 8, { rejectWithValue }) => {
    try {
      return await api.getNewArrivals(limit);
    } catch (error) {
      return rejectWithValue(
        getErrorMessage(error, "Failed to load new arrivals"),
      );
    }
  },
);

export const fetchProductByIdOrSlug = createAsyncThunk(
  "product/fetchProductByIdOrSlug",
  async (idOrSlug, { rejectWithValue }) => {
    try {
      return await api.getProductByIdOrSlug(idOrSlug);
    } catch (error) {
      return rejectWithValue(getErrorMessage(error, "Failed to load product"));
    }
  },
);

export const createProduct = createAsyncThunk(
  "product/createProduct",
  async (payload, { rejectWithValue }) => {
    try {
      const response = await api.createProduct(payload);
      return { product: response.data, stats: response.meta?.stats };
    } catch (error) {
      return rejectWithValue(
        getErrorMessage(error, "Failed to create product"),
      );
    }
  },
);

export const updateProduct = createAsyncThunk(
  "product/updateProduct",
  async ({ id, payload }, { rejectWithValue }) => {
    try {
      const response = await api.updateProduct(id, payload);
      return { product: response.data, stats: response.meta?.stats };
    } catch (error) {
      return rejectWithValue(
        getErrorMessage(error, "Failed to update product"),
      );
    }
  },
);

export const deleteProduct = createAsyncThunk(
  "product/deleteProduct",
  async (id, { rejectWithValue }) => {
    try {
      const response = await api.deleteProduct(id);
      return { id, stats: response.meta?.stats };
    } catch (error) {
      return rejectWithValue(
        getErrorMessage(error, "Failed to delete product"),
      );
    }
  },
);

const upsertItem = (items, product) => {
  const index = items.findIndex((item) => item.id === product.id);
  if (index === -1) {
    items.unshift(product);
    return;
  }
  items[index] = product;
};

const bumpMetaTotal = (meta, delta) => {
  if (!meta) return meta;
  const total = Math.max(0, (meta.total || 0) + delta);
  const limit = meta.limit || 1;
  return {
    ...meta,
    total,
    totalPages: Math.ceil(total / limit) || 1,
  };
};

const setMetaStats = (meta, stats) =>
  stats ? { ...(meta || {}), stats } : meta;

const invalidateAdminProductLists = (state) => {
  Object.values(state.adminListCache).forEach((entry) => {
    entry.status = "stale";
    entry.fetchedAt = 0;
    entry.requestId = null;
    entry.error = null;
  });
};

const initialState = {
  items: [],
  listMeta: null,
  adminListCache: {},
  featuredItems: [],
  popularItems: [],
  newArrivalItems: [],
  currentProduct: null,
  listRequestId: null,
  detailsRequestedKey: null,
  loading: false,
  detailsLoading: false,
  mutationLoading: false,
  error: null,
  detailsError: null,
};

const productSlice = createSlice({
  name: "product",
  initialState,
  reducers: {
    setProducts(state, action) {
      state.items = action.payload || [];
      state.loading = false;
      state.error = null;
    },
    clearCurrentProduct(state) {
      state.currentProduct = null;
      state.detailsRequestedKey = null;
      state.detailsLoading = false;
      state.detailsError = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchProducts.pending, (state, action) => {
        state.listRequestId = action.meta.requestId;
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchProducts.fulfilled, (state, action) => {
        if (action.meta.requestId !== state.listRequestId) return;
        state.loading = false;
        state.items = action.payload.items;
        state.listMeta = action.payload.meta;
        state.error = null;
      })
      .addCase(fetchProducts.rejected, (state, action) => {
        if (action.meta.requestId !== state.listRequestId) return;
        state.loading = false;
        state.error = action.payload || "Failed to load products";
      })
      .addCase(fetchAdminProducts.pending, (state, action) => {
        const key = getAdminProductsCacheKey(action.meta.arg?.params);
        const now = Date.now();
        Object.entries(state.adminListCache).forEach(([cachedKey, entry]) => {
          if (
            cachedKey !== key &&
            entry.status !== "pending" &&
            (entry.status !== "fulfilled" ||
              now - entry.fetchedAt >= ADMIN_PRODUCTS_CACHE_TTL_MS)
          ) {
            delete state.adminListCache[cachedKey];
          }
        });
        state.adminListCache[key] ??= {
          items: [],
          meta: null,
          status: "idle",
          error: null,
          fetchedAt: 0,
          requestId: null,
        };
        const entry = state.adminListCache[key];
        entry.status = "pending";
        entry.error = null;
        entry.requestId = action.meta.requestId;
      })
      .addCase(fetchAdminProducts.fulfilled, (state, action) => {
        const key = getAdminProductsCacheKey(action.meta.arg?.params);
        const entry = state.adminListCache[key];
        if (!entry || entry.requestId !== action.meta.requestId) return;
        entry.items = action.payload.items;
        entry.meta = action.payload.meta;
        entry.status = "fulfilled";
        entry.error = null;
        entry.fetchedAt = Date.now();
        entry.requestId = null;
      })
      .addCase(fetchAdminProducts.rejected, (state, action) => {
        const key = getAdminProductsCacheKey(action.meta.arg?.params);
        const entry = state.adminListCache[key];
        if (!entry || entry.requestId !== action.meta.requestId) return;
        entry.status = "rejected";
        entry.error = action.payload || "Failed to load products";
        entry.requestId = null;
      })
      .addCase(fetchFeaturedProducts.fulfilled, (state, action) => {
        state.featuredItems = action.payload || [];
      })
      .addCase(fetchPopularProducts.fulfilled, (state, action) => {
        state.popularItems = action.payload || [];
      })
      .addCase(fetchNewArrivalProducts.fulfilled, (state, action) => {
        state.newArrivalItems = action.payload || [];
      })
      .addCase(fetchProductByIdOrSlug.pending, (state, action) => {
        const requested = action.meta.arg;
        state.detailsRequestedKey = requested;
        state.detailsLoading = true;
        state.detailsError = null;
        // Drop stale details immediately when navigating A → B so the UI
        // never paints Product A's image/data while Product B is loading.
        const current = state.currentProduct;
        if (
          !current ||
          (current.id !== requested && current.slug !== requested)
        ) {
          state.currentProduct = null;
        }
      })
      .addCase(fetchProductByIdOrSlug.fulfilled, (state, action) => {
        if (action.meta.arg !== state.detailsRequestedKey) return;
        state.detailsLoading = false;
        state.currentProduct = action.payload;
        state.detailsError = null;
      })
      .addCase(fetchProductByIdOrSlug.rejected, (state, action) => {
        if (action.meta.aborted) return;
        if (action.meta.arg !== state.detailsRequestedKey) return;
        state.detailsLoading = false;
        state.currentProduct = null;
        state.detailsError = action.payload || "Failed to load product";
      })
      .addCase(createProduct.pending, (state) => {
        state.mutationLoading = true;
        state.error = null;
      })
      .addCase(createProduct.fulfilled, (state, action) => {
        state.mutationLoading = false;
        state.listRequestId = null;
        invalidateAdminProductLists(state);
        upsertItem(state.items, action.payload.product);
        state.listMeta = bumpMetaTotal(state.listMeta, 1);
        state.listMeta = setMetaStats(state.listMeta, action.payload.stats);
      })
      .addCase(createProduct.rejected, (state, action) => {
        state.mutationLoading = false;
        state.error = action.payload || "Failed to create product";
      })
      .addCase(updateProduct.pending, (state) => {
        state.mutationLoading = true;
        state.error = null;
      })
      .addCase(updateProduct.fulfilled, (state, action) => {
        state.mutationLoading = false;
        state.listRequestId = null;
        invalidateAdminProductLists(state);
        const product = action.payload.product;
        const index = state.items.findIndex((p) => p.id === product.id);
        if (index !== -1) {
          state.items[index] = product;
        }
        if (state.currentProduct?.id === product.id) {
          state.currentProduct = product;
        }
        state.listMeta = setMetaStats(state.listMeta, action.payload.stats);
      })
      .addCase(updateProduct.rejected, (state, action) => {
        state.mutationLoading = false;
        state.error = action.payload || "Failed to update product";
      })
      .addCase(deleteProduct.pending, (state) => {
        state.mutationLoading = true;
        state.error = null;
      })
      .addCase(deleteProduct.fulfilled, (state, action) => {
        state.mutationLoading = false;
        state.listRequestId = null;
        invalidateAdminProductLists(state);
        state.items = state.items.filter((p) => p.id !== action.payload.id);
        state.listMeta = bumpMetaTotal(state.listMeta, -1);
        state.listMeta = setMetaStats(state.listMeta, action.payload.stats);
        if (state.currentProduct?.id === action.payload.id) {
          state.currentProduct = null;
        }
      })
      .addCase(deleteProduct.rejected, (state, action) => {
        state.mutationLoading = false;
        state.error = action.payload || "Failed to delete product";
      });
  },
});

export const { setProducts, clearCurrentProduct } = productSlice.actions;
export const addProduct = createProduct;
export default productSlice.reducer;
