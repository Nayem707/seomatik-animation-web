import { useSelector } from "react-redux";
import {
  getDiscountedPrice,
  formatCurrency,
  formatCurrencyWithBdtSymbol,
  classNames,
} from "@/utils";
import { selectCurrency, selectBdtPerUsd } from "@/features/settings";

export default function PriceDisplay({
  price,
  discount = 0,
  size = "md",
  className,
  amountClassName = "text-slate-900",
  hideDecimals = false,
  baseCurrency = "BDT",
  compactOnMobile = false,
  useBdtSymbol = false,
}) {
  const currency = useSelector(selectCurrency);
  const bdtPerUsd = useSelector(selectBdtPerUsd);
  const final = getDiscountedPrice(price, discount);
  const hasDiscount = discount > 0;

  const formatValue = (value) => {
    const options = {
      from: baseCurrency,
      currency,
      bdtPerUsd,
    };
    return useBdtSymbol
      ? formatCurrencyWithBdtSymbol(value, options)
      : formatCurrency(value, options);
  };
  const renderValue = (formatted) =>
    useBdtSymbol && formatted.startsWith("৳") ? (
      <>
        <span className="mr-px inline-block align-baseline text-[1.15em] leading-none">
          ৳
        </span>
        {formatted.slice(1)}
      </>
    ) : (
      formatted
    );

  const displayedFinal = formatValue(hideDecimals ? Math.trunc(final) : final);
  const displayedOriginal = formatValue(
    hideDecimals ? Math.trunc(price) : price,
  );

  const sizes = {
    sm: "text-sm",
    md: "text-base",
    lg: "text-xl",
    xl: "text-2xl",
  };
  return (
    <div className={classNames("flex items-baseline gap-1", className)}>
      <span
        className={classNames(
          "font-bold",
          amountClassName,
          sizes[size],
          compactOnMobile && "max-[375px]:text-sm",
        )}
      >
        {renderValue(displayedFinal)}
      </span>
      {hasDiscount && (
        <span
          className={classNames(
            "text-xs font-medium text-slate-400 line-through",
            compactOnMobile && "max-[375px]:text-[10px]",
          )}
        >
          {renderValue(displayedOriginal)}
        </span>
      )}
    </div>
  );
}
