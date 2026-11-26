import { useEffect, useMemo, useState } from "react";
import { CheckCircleIcon } from "@heroicons/react/24/outline";
import Modal from "@/components/common/Modal";
import Button from "@/components/common/Button";
import PriceDisplay from "@/components/common/PriceDisplay";
import {
  getDefaultPackage,
  getMissingVariantLabels,
  getProductColorOptions,
  getProductPackageOptions,
  getProductSizeOptions,
} from "@/features/cart";
import { classNames, getProductImage } from "@/utils";

const COLOR_SWATCHES = {
  Black: "#111827",
  White: "#f8fafc",
  Navy: "#1d4ed8",
  Sand: "#d6b38c",
  Olive: "#6b7280",
  Blue: "#3b82f6",
  Green: "#22c55e",
  Red: "#ef4444",
  Gray: "#9ca3af",
  Rose: "#f9a8d4",
  Blush: "#f5b4c5",
  Ivory: "#f5f5f4",
  Mocha: "#a16207",
  Cream: "#f5f5dc",
  Oak: "#a16207",
  Charcoal: "#374151",
  Natural: "#d6d3d1",
  Silver: "#cbd5e1",
  "Rose Gold": "#d97706",
};

export default function AddToCartVariantModal({
  open,
  product,
  onClose,
  onConfirm,
}) {
  const colorOptions = useMemo(
    () => getProductColorOptions(product),
    [product],
  );
  const sizeOptions = useMemo(() => getProductSizeOptions(product), [product]);
  const packageOptions = useMemo(
    () => getProductPackageOptions(product),
    [product],
  );

  const [selectedColor, setSelectedColor] = useState(null);
  const [selectedSize, setSelectedSize] = useState(null);
  const [selectedPackage, setSelectedPackage] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open) return;
    setSelectedColor(null);
    setSelectedSize(null);
    setSelectedPackage(getDefaultPackage(product) || null);
    setError("");
  }, [open, product?.id]);

  if (!product) return null;

  const handleConfirm = () => {
    const missing = getMissingVariantLabels(product, selectedColor, selectedSize);
    if (missing.length) {
      setError(`Please select ${missing.join(" and ")}`);
      return;
    }
    onConfirm?.({
      selectedColor: selectedColor || null,
      selectedSize: selectedSize || null,
      selectedPackage: selectedPackage || null,
    });
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Select options"
      size="sm"
      footer={
        <>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={handleConfirm}>Add to cart</Button>
        </>
      }
    >
      <div className="flex gap-4">
        <img
          src={getProductImage(product)}
          alt={product.name}
          className="h-20 w-20 shrink-0 rounded-lg border border-slate-100 object-cover"
        />
        <div className="min-w-0">
          <p className="line-clamp-2 text-sm font-semibold text-slate-800">
            {product.name}
          </p>
          <div className="mt-1">
            <PriceDisplay
              price={
                Number(product.price || 0) +
                (selectedPackage ? Number(selectedPackage.price) : 0)
              }
              discount={product.discount}
              baseCurrency={product.baseCurrency || "BDT"}
              size="sm"
            />
          </div>
        </div>
      </div>

      {packageOptions.length > 0 && (
        <div className="mt-5">
          <span className="mb-2 block text-sm font-medium text-slate-700">
            Package
          </span>
          <div className="grid gap-2">
            {packageOptions.map((pkg) => {
              const isSelected = selectedPackage?.id === pkg.id;
              const components = Array.isArray(pkg.items) ? pkg.items : [];
              return (
                <button
                  key={pkg.id}
                  type="button"
                  onClick={() => {
                    setSelectedPackage(pkg);
                    setError("");
                  }}
                  aria-pressed={isSelected}
                  className={classNames(
                    "flex items-start justify-between gap-2 rounded-lg border p-2.5 text-left transition",
                    isSelected
                      ? "border-primary-600 bg-primary-50"
                      : "border-slate-200 hover:border-slate-300",
                  )}
                >
                  <span className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-800">
                      {pkg.name}
                    </span>
                    {components.length > 0 && (
                      <span className="text-[11px] text-slate-500">
                        {components
                          .map((c) =>
                            Number(c.quantity) > 1
                              ? `${c.name} × ${c.quantity}`
                              : c.name,
                          )
                          .join(", ")}
                      </span>
                    )}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <PriceDisplay
                      price={Number(product.price || 0) + Number(pkg.price)}
                      discount={product.discount}
                      baseCurrency={product.baseCurrency || "BDT"}
                      size="sm"
                      amountClassName="text-primary-600"
                    />
                    {isSelected && (
                      <CheckCircleIcon className="text-primary-600 h-5 w-5" />
                    )}
                  </span>
                </button>
              );
            })}

            {/* "None" opt-out: just the product at its base price. */}
            <button
              type="button"
              onClick={() => {
                setSelectedPackage(null);
                setError("");
              }}
              aria-pressed={!selectedPackage}
              className={classNames(
                "flex items-start justify-between gap-2 rounded-lg border p-2.5 text-left transition",
                !selectedPackage
                  ? "border-primary-600 bg-primary-50"
                  : "border-slate-200 hover:border-slate-300",
              )}
            >
              <span className="min-w-0">
                <span className="block text-sm font-semibold text-slate-800">
                  No package
                </span>
                <span className="text-[11px] text-slate-500">
                  Just the product
                </span>
              </span>
              <span className="flex shrink-0 items-center gap-1.5">
                <PriceDisplay
                  price={product.price}
                  discount={product.discount}
                  baseCurrency={product.baseCurrency || "BDT"}
                  size="sm"
                  amountClassName="text-primary-600"
                />
                {!selectedPackage && (
                  <CheckCircleIcon className="text-primary-600 h-5 w-5" />
                )}
              </span>
            </button>
          </div>
        </div>
      )}

      {colorOptions.length > 0 && (
        <div className="mt-5">
          <span className="mb-2 block text-sm font-medium text-slate-700">
            Color
          </span>
          <div className="flex flex-wrap gap-3">
            {colorOptions.map((colorName) => {
              const isSelected = selectedColor === colorName;
              return (
                <button
                  key={colorName}
                  type="button"
                  onClick={() => {
                    setSelectedColor(colorName);
                    setError("");
                  }}
                  aria-label={colorName}
                  title={colorName}
                  className={classNames(
                    "relative h-9 w-9 rounded-full border-2 transition-all duration-200",
                    isSelected
                      ? "ring-primary-200 scale-105 ring-2"
                      : "border-slate-200 hover:border-slate-400",
                  )}
                  style={{
                    backgroundColor: COLOR_SWATCHES[colorName] || colorName,
                  }}
                >
                  {isSelected && (
                    <span className="absolute inset-1 rounded-full border-2 border-white/90" />
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {sizeOptions.length > 0 && (
        <div className="mt-5">
          <span className="mb-2 block text-sm font-medium text-slate-700">
            Size
          </span>
          <div className="flex flex-wrap gap-2">
            {sizeOptions.map((size) => (
              <button
                key={size}
                type="button"
                onClick={() => {
                  setSelectedSize(size);
                  setError("");
                }}
                className={classNames(
                  "min-w-10 rounded-lg border px-3 py-2 text-sm font-medium transition",
                  selectedSize === size
                    ? "border-primary-600 bg-primary-50 text-primary-700"
                    : "border-slate-200 text-slate-600 hover:border-slate-300",
                )}
              >
                {size}
              </button>
            ))}
          </div>
        </div>
      )}

      {error && <p className="mt-4 text-sm text-red-600">{error}</p>}
    </Modal>
  );
}
