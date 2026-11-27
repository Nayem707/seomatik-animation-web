import { StarIcon } from "@heroicons/react/24/solid";
import { classNames } from "@/utils";

export default function Rating({
  value = 0,
  reviews,
  size = "sm",
  showValue = true,
  compactOnMobile = false,
}) {
  const dims = {
    sm: compactOnMobile ? "h-4 w-4 max-[375px]:h-3 max-[375px]:w-3" : "h-4 w-4",
    md: compactOnMobile ? "h-5 w-5 max-[375px]:h-4 max-[375px]:w-4" : "h-5 w-5",
  };
  return (
    <div className="flex items-center gap-1.5">
      <div className="flex items-center">
        {[1, 2, 3, 4, 5].map((star) => (
          <StarIcon
            key={star}
            className={classNames(
              dims[size],
              star <= Math.round(value) ? "text-amber-400" : "text-slate-200",
            )}
          />
        ))}
      </div>
      {showValue && (
        <span
          className={classNames(
            "text-xs font-medium text-slate-600",
            compactOnMobile && "max-[375px]:text-[10px]",
          )}
        >
          {value.toFixed(1)}
          {reviews != null && (
            <span className="ml-1 text-slate-400">({reviews})</span>
          )}
        </span>
      )}
    </div>
  );
}
