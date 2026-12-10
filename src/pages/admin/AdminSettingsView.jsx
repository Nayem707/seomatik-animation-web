import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import toast from "react-hot-toast";
import Input from "@/components/common/Input";
import Select from "@/components/common/Select";
import Button from "@/components/common/Button";
import ErrorState from "@/components/common/ErrorState";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import BrandLogoFields, {
  isValidLogoUrl,
} from "@/components/admin/BrandLogoFields";
import {
  SETTINGS_CACHE_TTL_MS,
  fetchSettings,
  saveShippingSettings,
  saveStoreSettings,
  selectSettings,
  selectSettingsFetchError,
  selectSettingsFetchedAt,
  selectSettingsLoading,
  selectSettingsSaving,
} from "@/features/settings";
import { convertAmount, formatCurrency } from "@/utils/currency";
import { DEFAULT_BDT_PER_USD } from "@/utils/currencyRuntime";

/* ---------- tiny presentational helpers ---------- */

function SectionCard({ id, icon, title, description, children, footer }) {
  return (
    <section
      id={id}
      className="scroll-mt-24 rounded-2xl border border-slate-200 bg-white shadow-sm"
    >
      <header className="flex items-start gap-3 border-b border-slate-100 px-6 py-5">
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
          {icon}
        </span>
        <div className="min-w-0">
          <h2 className="text-base font-semibold text-slate-900">{title}</h2>
          {description && (
            <p className="mt-0.5 text-sm text-slate-500">{description}</p>
          )}
        </div>
      </header>
      <div className="px-6 py-6">{children}</div>
      {footer && (
        <footer className="flex items-center justify-end gap-3 border-t border-slate-100 bg-slate-50/60 px-6 py-4">
          {footer}
        </footer>
      )}
    </section>
  );
}

function SideNav({ sections, activeId }) {
  return (
    <nav className="sticky top-6 hidden w-56 shrink-0 lg:block">
      <p className="mb-2 px-3 text-xs font-semibold tracking-wider text-slate-400 uppercase">
        On this page
      </p>
      <ul className="space-y-1">
        {sections.map((s) => (
          <li key={s.id}>
            <a
              href={`#${s.id}`}
              className={`flex items-center gap-2 rounded-lg px-3 py-2 text-sm transition ${
                activeId === s.id
                  ? "bg-indigo-50 font-medium text-indigo-700"
                  : "text-slate-600 hover:bg-slate-100"
              }`}
            >
              <span className="text-slate-400">{s.icon}</span>
              {s.label}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}

function FieldNote({ children }) {
  return (
    <p className="mt-1.5 text-xs leading-relaxed text-slate-500">{children}</p>
  );
}

const ICONS = {
  brand: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
      <path d="M9 22V12h6v10" />
    </svg>
  ),
  details: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <circle cx="12" cy="12" r="10" />
      <path d="M12 16v-4M12 8h.01" />
    </svg>
  ),
  currency: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <path d="M12 1v22M17 5H9.5a3.5 3.5 0 0 0 0 7h5a3.5 3.5 0 0 1 0 7H6" />
    </svg>
  ),
  shipping: (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
    >
      <rect x="1" y="3" width="15" height="13" />
      <path d="M16 8h4l3 3v5h-7V8z" />
      <circle cx="5.5" cy="18.5" r="2.5" />
      <circle cx="18.5" cy="18.5" r="2.5" />
    </svg>
  ),
};

export default function AdminSettingsView() {
  const dispatch = useDispatch();
  const settings = useSelector(selectSettings);
  const loading = useSelector(selectSettingsLoading);
  const saving = useSelector(selectSettingsSaving);
  const fetchError = useSelector(selectSettingsFetchError);
  const settingsFetchedAt = useSelector(selectSettingsFetchedAt);
  const isLoading = loading || (!settingsFetchedAt && !fetchError);

  const [store, setStore] = useState({
    storeName: "Shoply",
    logoUrl: "",
    supportEmail: "support@shoply.com",
    phone: "+1 (800) 555-0199",
    currency: "USD",
    bdtPerUsd: DEFAULT_BDT_PER_USD,
    address: "123 Market St, San Francisco, CA",
  });
  const [shipping, setShipping] = useState({
    deliveryInsideDhaka: 70,
    deliveryOutsideDhaka: 150,
  });
  const [errors, setErrors] = useState({});
  const [activeSection, setActiveSection] = useState("brand");

  useEffect(() => {
    dispatch(fetchSettings());
  }, [dispatch]);

  useEffect(() => {
    if (!settingsFetchedAt) return undefined;
    const remaining = SETTINGS_CACHE_TTL_MS - (Date.now() - settingsFetchedAt);
    if (remaining <= 0) {
      dispatch(fetchSettings());
      return undefined;
    }
    const timeout = setTimeout(() => dispatch(fetchSettings()), remaining);
    return () => clearTimeout(timeout);
  }, [dispatch, settingsFetchedAt]);

  useEffect(() => {
    if (!settings) return;
    setStore({
      storeName: settings.storeName || "",
      logoUrl: settings.logoUrl || "",
      supportEmail: settings.supportEmail || "",
      phone: settings.phone || "",
      currency: settings.currency || "USD",
      bdtPerUsd: settings.bdtPerUsd ?? DEFAULT_BDT_PER_USD,
      address: settings.address || "",
    });
    setShipping({
      deliveryInsideDhaka: settings.deliveryInsideDhaka ?? 70,
      deliveryOutsideDhaka: settings.deliveryOutsideDhaka ?? 150,
    });
    setErrors({});
  }, [settings]);

  // Simple scroll-spy for the side nav
  useEffect(() => {
    const ids = ["brand", "details", "currency", "shipping"];
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-20% 0px -60% 0px", threshold: [0, 1] },
    );
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    });
    return () => observer.disconnect();
  }, []);

  const setStoreField = (key) => (e) =>
    setStore((prev) => ({ ...prev, [key]: e.target.value }));
  const setShippingField = (key) => (e) =>
    setShipping((prev) => ({ ...prev, [key]: e.target.value }));

  const rate = Number(store.bdtPerUsd) || DEFAULT_BDT_PER_USD;
  const sampleBdt = 10000;
  const sampleUsd = useMemo(
    () => convertAmount(sampleBdt, "BDT", "USD", rate),
    [rate],
  );

  const saveStore = async (e) => {
    e.preventDefault();
    const storeName = store.storeName.trim();
    const logoUrl = store.logoUrl.trim();
    const nextErrors = {};
    if (!storeName) nextErrors.storeName = "Enter a brand name";
    if (!isValidLogoUrl(logoUrl)) {
      nextErrors.logoUrl = "Enter a full image URL or upload a logo";
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length) {
      document
        .getElementById("brand")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
      return;
    }

    try {
      await dispatch(
        saveStoreSettings({
          storeName,
          logoUrl,
          supportEmail: store.supportEmail.trim(),
          phone: store.phone.trim(),
          currency: store.currency,
          bdtPerUsd: Number(store.bdtPerUsd),
          address: store.address.trim(),
        }),
      ).unwrap();
      toast.success("Store details saved");
    } catch (err) {
      toast.error(
        typeof err === "string" ? err : "Failed to save store details",
      );
    }
  };

  const saveShipping = async (e) => {
    e.preventDefault();
    try {
      await dispatch(
        saveShippingSettings({
          deliveryInsideDhaka: Number(shipping.deliveryInsideDhaka),
          deliveryOutsideDhaka: Number(shipping.deliveryOutsideDhaka),
        }),
      ).unwrap();
      toast.success("Shipping settings saved");
    } catch (err) {
      toast.error(
        typeof err === "string" ? err : "Failed to save shipping settings",
      );
    }
  };

  const sections = [
    { id: "brand", label: "Brand & logo", icon: ICONS.brand },
    { id: "details", label: "Store details", icon: ICONS.details },
    { id: "currency", label: "Currency", icon: ICONS.currency },
    { id: "shipping", label: "Shipping", icon: ICONS.shipping },
  ];

  const disabled = isLoading || saving;

  if (fetchError && !isLoading) {
    return (
      <div className="space-y-6">
        <AdminPageHeader
          title="Settings"
          subtitle="Manage your store configuration, currency, and shipping."
        />
        <ErrorState
          title="Could not load settings"
          description={fetchError}
          onRetry={() => dispatch(fetchSettings())}
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Settings"
        subtitle="Manage your store configuration, currency, and shipping."
      />

      <div className="flex gap-8">
        <SideNav sections={sections} activeId={activeSection} />

        <div className="min-w-0 flex-1 space-y-6">
          {/* ---------- BRAND ---------- */}
          <SectionCard
            id="brand"
            icon={ICONS.brand}
            title="Brand & logo"
            description="Controls the logo and name in the storefront header, footer, and admin sidebar."
          >
            {isLoading ? (
              <SettingsSkeleton rows={2} />
            ) : (
              <BrandLogoFields
                storeName={store.storeName}
                logoUrl={store.logoUrl}
                onStoreNameChange={(value) =>
                  setStore((prev) => ({ ...prev, storeName: value }))
                }
                onLogoUrlChange={(value) =>
                  setStore((prev) => ({ ...prev, logoUrl: value }))
                }
                storeNameError={errors.storeName}
                logoUrlError={errors.logoUrl}
                disabled={disabled}
              />
            )}
          </SectionCard>

          {/* ---------- DETAILS ---------- */}
          <form onSubmit={saveStore}>
            <SectionCard
              id="details"
              icon={ICONS.details}
              title="Store details"
              description="Contact information shown to customers."
              footer={
                <Button type="submit" disabled={disabled}>
                  {saving ? "Saving…" : "Save store details"}
                </Button>
              }
            >
              {isLoading ? (
                <SettingsSkeleton rows={4} />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <Input
                      label="Support email"
                      type="email"
                      value={store.supportEmail}
                      onChange={setStoreField("supportEmail")}
                      disabled={disabled}
                      required
                    />
                    <FieldNote>Used for order and support emails.</FieldNote>
                  </div>
                  <div>
                    <Input
                      label="Phone"
                      value={store.phone}
                      onChange={setStoreField("phone")}
                      disabled={disabled}
                    />
                    <FieldNote>Shown on the storefront footer.</FieldNote>
                  </div>
                  <div className="sm:col-span-2">
                    <Input
                      label="Business address"
                      value={store.address}
                      onChange={setStoreField("address")}
                      disabled={disabled}
                    />
                    <FieldNote>Appears on invoices and the footer.</FieldNote>
                  </div>
                </div>
              )}
            </SectionCard>
          </form>

          {/* ---------- CURRENCY ---------- */}
          <form onSubmit={saveStore}>
            <SectionCard
              id="currency"
              icon={ICONS.currency}
              title="Currency"
              description="Choose the display currency and set the exchange rate."
              footer={
                <Button type="submit" disabled={disabled}>
                  {saving ? "Saving…" : "Save currency settings"}
                </Button>
              }
            >
              {isLoading ? (
                <SettingsSkeleton rows={2} />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <Select
                      label="Display currency"
                      value={store.currency}
                      onChange={setStoreField("currency")}
                      disabled={disabled}
                    >
                      <option value="USD">USD — US Dollar</option>
                      <option value="BDT">BDT — Bangladeshi Taka</option>
                    </Select>
                    <FieldNote>
                      Prices are stored in BDT and converted for display.
                    </FieldNote>
                  </div>
                  <div>
                    <Input
                      label="Exchange rate (BDT per 1 USD)"
                      type="number"
                      min="1"
                      step="0.01"
                      value={store.bdtPerUsd}
                      onChange={setStoreField("bdtPerUsd")}
                      disabled={disabled}
                      required
                    />
                    <FieldNote>
                      Updating this rate only affects display — stored prices
                      are unchanged.
                    </FieldNote>
                  </div>

                  {/* Live preview callout */}
                  <div className="rounded-xl border border-indigo-100 bg-indigo-50/60 p-4 sm:col-span-2">
                    <p className="text-xs font-semibold tracking-wide text-indigo-700 uppercase">
                      Conversion preview
                    </p>
                    <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-700">
                      <span className="font-medium">
                        {formatCurrency(sampleBdt, {
                          from: "BDT",
                          currency: "BDT",
                          convert: false,
                        })}
                      </span>
                      <span className="text-slate-400">→</span>
                      <span className="font-semibold text-indigo-700">
                        {formatCurrency(sampleUsd, {
                          from: "USD",
                          currency: "USD",
                          convert: false,
                        })}
                      </span>
                      <span className="text-slate-400">
                        at{" "}
                        {formatCurrency(rate, {
                          currency: "BDT",
                          from: "BDT",
                          convert: false,
                        })}{" "}
                        / $1
                      </span>
                    </div>
                  </div>
                </div>
              )}
            </SectionCard>
          </form>

          {/* ---------- SHIPPING ---------- */}
          <form onSubmit={saveShipping}>
            <SectionCard
              id="shipping"
              icon={ICONS.shipping}
              title="Shipping charges"
              description="Customers choose their delivery area at checkout; the matching charge is added to the order total."
              footer={
                <Button type="submit" disabled={disabled}>
                  {saving ? "Saving…" : "Save shipping settings"}
                </Button>
              }
            >
              {isLoading ? (
                <SettingsSkeleton rows={2} />
              ) : (
                <div className="grid gap-5 sm:grid-cols-2">
                  <div>
                    <Input
                      label="Inside Dhaka (BDT)"
                      type="number"
                      min="0"
                      step="0.01"
                      value={shipping.deliveryInsideDhaka}
                      onChange={setShippingField("deliveryInsideDhaka")}
                      disabled={disabled}
                      required
                    />
                    <FieldNote>
                      Applied when the delivery address is inside Dhaka.
                    </FieldNote>
                  </div>
                  <div>
                    <Input
                      label="Outside Dhaka (BDT)"
                      type="number"
                      min="0"
                      step="0.01"
                      value={shipping.deliveryOutsideDhaka}
                      onChange={setShippingField("deliveryOutsideDhaka")}
                      disabled={disabled}
                      required
                    />
                    <FieldNote>Applied to all other delivery areas.</FieldNote>
                  </div>
                </div>
              )}
            </SectionCard>
          </form>
        </div>
      </div>
    </div>
  );
}

/* ---------- skeleton ---------- */

function SettingsSkeleton({ rows = 3 }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="space-y-2">
          <div className="h-3 w-24 animate-pulse rounded bg-slate-200" />
          <div className="h-10 w-full animate-pulse rounded-lg bg-slate-100" />
        </div>
      ))}
    </div>
  );
}
