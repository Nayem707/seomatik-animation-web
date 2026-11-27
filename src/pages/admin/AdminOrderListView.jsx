import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigationType, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import toast from "react-hot-toast";
import {
  MagnifyingGlassIcon,
  EyeIcon,
  EllipsisVerticalIcon,
  CheckIcon,
  ShoppingCartIcon,
  ClockIcon,
  CheckCircleIcon,
  TruckIcon,
  XCircleIcon,
  UserCircleIcon,
  UserIcon,
} from "@heroicons/react/24/outline";
import StatCard from "@/components/common/StatCard";
import Table from "@/components/common/Table";
import Pagination from "@/components/common/Pagination";
import Select from "@/components/common/Select";
import Tabs from "@/components/common/Tabs";
import OrderStatusBadge from "@/components/common/OrderStatusBadge";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import ConfirmDialog from "@/components/common/ConfirmDialog";
import Dropdown, { DropdownItem } from "@/components/common/Dropdown";
import AdminPageHeader from "@/components/admin/AdminPageHeader";
import {
  fetchAdminOrders,
  selectOrders,
  selectAdminOrdersMeta,
  selectOrdersError,
  selectOrdersLoading,
  updateAdminOrderStatus,
} from "@/features/orders";
import { formatCurrency, formatDate } from "@/utils";
import { ORDER_STATUS, PAYMENT_STATUS } from "@/constants";
import useDebounce from "@/hooks/useDebounce";

const PAGE_SIZE_OPTIONS = [10, 20, 30, 50];
const ORDER_STATUS_OPTIONS = Object.values(ORDER_STATUS);
const SORT_OPTIONS = [
  { value: "newest", label: "Newest first" },
  { value: "oldest", label: "Oldest first" },
  { value: "total-desc", label: "Total: high to low" },
  { value: "total-asc", label: "Total: low to high" },
];
const CUSTOMER_TABS = [
  { value: "user", label: "User Orders", icon: UserCircleIcon },
  { value: "guest", label: "Guest Orders", icon: UserIcon },
];

function OrderRowActions({ order, onUpdated }) {
  const dispatch = useDispatch();
  const [menuOpen, setMenuOpen] = useState(false);
  const [updating, setUpdating] = useState(false);
  const [pendingCancel, setPendingCancel] = useState(false);

  const applyStatusUpdate = async (nextStatus) => {
    if (!nextStatus || nextStatus === order.status) return;
    setUpdating(true);
    try {
      await dispatch(
        updateAdminOrderStatus({
          id: order.id,
          status: nextStatus,
          paymentStatus: order.paymentStatus,
        }),
      ).unwrap();
      toast.success(`Order marked as ${nextStatus}`);
      setMenuOpen(false);
      setPendingCancel(false);
      onUpdated();
    } catch (err) {
      toast.error(err || "Failed to update order");
    } finally {
      setUpdating(false);
    }
  };

  const handleSelectStatus = (nextStatus) => {
    if (updating || nextStatus === order.status) return;
    if (nextStatus === ORDER_STATUS.CANCELLED) {
      setMenuOpen(false);
      setPendingCancel(true);
      return;
    }
    applyStatusUpdate(nextStatus);
  };

  return (
    <>
      <div className="inline-flex items-center gap-0.5">
        <Link
          to={`/admin/orders/${order.id}`}
          className="hover:text-primary-600 inline-flex rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
          title="View order"
          aria-label={`View order ${order.orderNumber || order.id}`}
        >
          <EyeIcon className="h-4.5 w-4.5" />
        </Link>

        <Dropdown
          open={menuOpen}
          onOpenChange={setMenuOpen}
          closeOnSelect={false}
          portal
          align="right"
          disabled={updating}
          trigger={
            <span
              className="hover:text-primary-600 inline-flex rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              title="Update status"
              aria-label={`Update status for ${order.orderNumber || order.id}`}
            >
              {updating ? (
                <span
                  className="border-primary-200 border-t-primary-600 h-4.5 w-4.5 animate-spin rounded-full border-2"
                  aria-hidden
                />
              ) : (
                <EllipsisVerticalIcon className="h-4.5 w-4.5" />
              )}
            </span>
          }
        >
          <div className="px-4 py-1.5 text-[11px] font-semibold tracking-wide text-slate-400 uppercase">
            Order status
          </div>
          {ORDER_STATUS_OPTIONS.map((status) => {
            const isCurrent = status === order.status;
            return (
              <DropdownItem
                key={status}
                disabled={updating || isCurrent}
                onClick={() => handleSelectStatus(status)}
                className={
                  isCurrent
                    ? "bg-primary-50 text-primary-700 hover:bg-primary-50 hover:text-primary-700"
                    : undefined
                }
              >
                <span className="flex h-4 w-4 shrink-0 items-center justify-center">
                  {isCurrent ? (
                    <CheckIcon className="text-primary-600 h-4 w-4" />
                  ) : null}
                </span>
                {status}
                {isCurrent ? (
                  <span className="ml-auto text-[11px] font-medium text-slate-400">
                    Current
                  </span>
                ) : null}
              </DropdownItem>
            );
          })}
        </Dropdown>
      </div>

      <ConfirmDialog
        open={pendingCancel}
        onClose={() => !updating && setPendingCancel(false)}
        onConfirm={() => applyStatusUpdate(ORDER_STATUS.CANCELLED)}
        title="Cancel this order?"
        message="Cancelling restores stock for items in this order. This cannot be undone from the list."
        confirmText="Cancel order"
        cancelText="Keep order"
        loading={updating}
      />
    </>
  );
}

export default function AdminOrderListView() {
  const dispatch = useDispatch();
  const orders = useSelector(selectOrders);
  const ordersMeta = useSelector(selectAdminOrdersMeta);
  const loading = useSelector(selectOrdersLoading);
  const error = useSelector(selectOrdersError);

  const [searchParams, setSearchParams] = useSearchParams();
  const navigationType = useNavigationType();
  const [refreshVersion, setRefreshVersion] = useState(0);
  const searchEditRef = useRef(false);

  const requestedPage = Number(searchParams.get("page"));
  const page =
    Number.isInteger(requestedPage) && requestedPage > 0 ? requestedPage : 1;
  const requestedPageSize = Number(searchParams.get("limit"));
  const pageSize = PAGE_SIZE_OPTIONS.includes(requestedPageSize)
    ? requestedPageSize
    : PAGE_SIZE_OPTIONS[0];
  const requestedType = searchParams.get("type");
  const customerType = requestedType === "guest" ? "GUEST" : "USER";
  const type = customerType.toLowerCase();
  const search = searchParams.get("search") || "";
  const requestedStatus = searchParams.get("status") || "";
  const status = ORDER_STATUS_OPTIONS.includes(requestedStatus)
    ? requestedStatus
    : "";
  const requestedPaymentStatus = searchParams.get("paymentStatus") || "";
  const paymentStatus = Object.values(PAYMENT_STATUS).includes(
    requestedPaymentStatus,
  )
    ? requestedPaymentStatus
    : "";
  const requestedSort = searchParams.get("sort") || "";
  const sort = SORT_OPTIONS.some((option) => option.value === requestedSort)
    ? requestedSort
    : SORT_OPTIONS[0].value;
  const debouncedSearch = useDebounce(search, 350);
  const searchIsSettled = search === debouncedSearch;
  const listParams = useMemo(
    () => ({
      page,
      limit: pageSize,
      customerType,
      search: search || undefined,
      status: status || undefined,
      paymentStatus: paymentStatus || undefined,
      sort,
    }),
    [page, pageSize, customerType, search, status, paymentStatus, sort],
  );
  const totalPages = Math.max(1, ordersMeta?.totalPages ?? 1);

  const updateQuery = (
    updates,
    { resetPage = false, replace = false } = {},
  ) => {
    const next = new URLSearchParams(searchParams);
    Object.entries(updates).forEach(([key, value]) => {
      if (value === undefined || value === null || value === "") {
        next.delete(key);
      } else {
        next.set(key, String(value));
      }
    });
    if (resetPage) next.set("page", "1");
    setSearchParams(next, { replace });
  };

  const loadOrders = () => dispatch(fetchAdminOrders(listParams));

  useEffect(() => {
    if (navigationType === "POP") searchEditRef.current = false;
  }, [navigationType]);

  useEffect(() => {
    const next = new URLSearchParams(searchParams);
    let changed = false;
    const defaults = {
      page: String(page),
      limit: String(pageSize),
      type,
      sort,
    };
    Object.entries(defaults).forEach(([key, value]) => {
      if (next.get(key) !== value) {
        next.set(key, value);
        changed = true;
      }
    });
    if (next.has("status") && !status) {
      next.delete("status");
      changed = true;
    }
    if (next.has("paymentStatus") && !paymentStatus) {
      next.delete("paymentStatus");
      changed = true;
    }
    if (next.has("search") && !search) {
      next.delete("search");
      changed = true;
    }
    if (changed) setSearchParams(next, { replace: true });
  }, [
    page,
    pageSize,
    type,
    sort,
    status,
    paymentStatus,
    search,
    searchParams,
    setSearchParams,
  ]);

  useEffect(() => {
    if (!searchIsSettled) return undefined;
    let active = true;
    dispatch(fetchAdminOrders(listParams)).then((action) => {
      if (!active || action.meta.requestStatus !== "fulfilled") return;
      const fetchedTotalPages = Math.max(
        1,
        action.payload.meta?.totalPages ?? 1,
      );
      if (page > fetchedTotalPages) {
        setSearchParams(
          (current) => {
            const next = new URLSearchParams(current);
            next.set("page", String(fetchedTotalPages));
            return next;
          },
          { replace: true },
        );
      }
    });
    return () => {
      active = false;
    };
  }, [
    dispatch,
    listParams,
    page,
    refreshVersion,
    searchIsSettled,
    setSearchParams,
  ]);

  const overview = ordersMeta?.stats ?? {
    total: 0,
    pending: 0,
    processing: 0,
    shipped: 0,
    delivered: 0,
    cancelled: 0,
  };

  const columns = [
    {
      key: "id",
      header: "Order",
      render: (o) => (
        <span className="font-semibold text-slate-800">
          {o.orderNumber || o.id}
        </span>
      ),
    },
    {
      key: "customer",
      header: "Customer",
      render: (o) => (
        <div>
          <p className="font-medium text-slate-700">
            {o.customer?.name || "—"}
          </p>
          <p className="text-xs text-slate-400">
            {o.customer?.email || (o.isGuest ? o.shipping?.phone : "")}
          </p>
        </div>
      ),
    },
    {
      key: "date",
      header: "Date",
      render: (o) => (
        <span className="text-slate-500">{formatDate(o.date)}</span>
      ),
    },
    {
      key: "total",
      header: "Total",
      render: (o) => (
        <span className="font-medium">{formatCurrency(o.total)}</span>
      ),
    },
    {
      key: "payment",
      header: "Payment",
      render: (o) => (
        <OrderStatusBadge status={o.paymentStatus} type="payment" />
      ),
    },
    {
      key: "status",
      header: "Status",
      render: (o) => (
        <div title={o.cancelReason ? `Reason: ${o.cancelReason}` : undefined}>
          <OrderStatusBadge status={o.status} />
          {o.status === ORDER_STATUS.CANCELLED && o.cancelledBy && (
            <p className="mt-1 text-xs text-slate-400">
              by {o.cancelledBy === "ADMIN" ? "admin" : "customer"}
            </p>
          )}
          {o.needsManualRefund && (
            <p className="mt-0.5 text-xs font-medium text-red-600">
              Refund needed
            </p>
          )}
        </div>
      ),
    },
    {
      key: "actions",
      header: "Actions",
      cellClassName: "relative overflow-visible",
      render: (o) => (
        <OrderRowActions
          order={o}
          onUpdated={() => setRefreshVersion((version) => version + 1)}
        />
      ),
    },
  ];

  const renderCard = (o) => (
    <Link to={`/admin/orders/${o.id}`} className="card block p-4">
      <div className="flex items-center justify-between">
        <span className="font-semibold text-slate-800">
          {o.orderNumber || o.id}
        </span>
        <OrderStatusBadge status={o.status} />
      </div>
      <p className="mt-1 text-sm text-slate-600">
        {o.customer?.name || "Customer"}
      </p>
      {o.cancelReason && (
        <p className="mt-1 line-clamp-1 text-xs text-slate-400">
          Cancelled: {o.cancelReason}
        </p>
      )}
      {o.needsManualRefund && (
        <p className="mt-0.5 text-xs font-medium text-red-600">Refund needed</p>
      )}
      <div className="mt-2 flex items-center justify-between text-sm">
        <span className="text-slate-400">{formatDate(o.date)}</span>
        <span className="font-semibold text-slate-900">
          {formatCurrency(o.total)}
        </span>
      </div>
    </Link>
  );

  if (loading && orders.length === 0) {
    return <LoadingSpinner className="py-16" label="Loading orders..." />;
  }

  if (error && orders.length === 0) {
    return (
      <ErrorState
        title="Could not load orders"
        description={error}
        onRetry={loadOrders}
      />
    );
  }

  return (
    <div className="space-y-6">
      <AdminPageHeader
        title="Orders"
        subtitle={`${overview.total} total orders`}
      />

      <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard
          label="Total Orders"
          value={overview.total}
          icon={ShoppingCartIcon}
          tone="primary"
        />
        <StatCard
          label="Pending"
          value={overview.pending}
          icon={ClockIcon}
          tone="yellow"
        />
        <StatCard
          label="Processing"
          value={overview.processing}
          icon={ClockIcon}
          tone="orange"
        />
        <StatCard
          label="Shipped"
          value={overview.shipped}
          icon={TruckIcon}
          tone="blue"
        />
        <StatCard
          label="Delivered"
          value={overview.delivered}
          icon={CheckCircleIcon}
          tone="green"
        />
        <StatCard
          label="Cancelled"
          value={overview.cancelled}
          icon={XCircleIcon}
          tone="purple"
        />
      </div>

      <Tabs
        tabs={CUSTOMER_TABS}
        active={type}
        onChange={(nextType) =>
          updateQuery({ type: nextType }, { resetPage: true })
        }
      />

      <div className="card p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) => {
                const replace = searchEditRef.current;
                searchEditRef.current = true;
                updateQuery(
                  { search: e.target.value },
                  { resetPage: true, replace },
                );
              }}
              onFocus={() => {
                searchEditRef.current = false;
              }}
              onBlur={() => {
                searchEditRef.current = false;
              }}
              placeholder="Search by order ID or customer…"
              className="input-base pl-11"
            />
          </div>
          <div className="sm:w-52">
            <Select
              value={status}
              onChange={(e) =>
                updateQuery({ status: e.target.value }, { resetPage: true })
              }
            >
              <option value="">All statuses</option>
              {Object.values(ORDER_STATUS).map((s) => (
                <option key={s}>{s}</option>
              ))}
            </Select>
          </div>
          <div className="sm:w-44">
            <Select
              value={paymentStatus}
              onChange={(e) =>
                updateQuery(
                  { paymentStatus: e.target.value },
                  { resetPage: true },
                )
              }
            >
              <option value="">All payment</option>
              {Object.values(PAYMENT_STATUS).map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:w-36">
            <Select
              value={String(pageSize)}
              onChange={(e) =>
                updateQuery(
                  { limit: Number(e.target.value) },
                  { resetPage: true },
                )
              }
            >
              {PAGE_SIZE_OPTIONS.map((size) => (
                <option key={size} value={size}>
                  Show {size}
                </option>
              ))}
            </Select>
          </div>
          <div className="sm:w-48">
            <Select
              value={sort}
              onChange={(e) =>
                updateQuery({ sort: e.target.value }, { resetPage: true })
              }
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
        </div>
      </div>

      {!searchIsSettled || loading ? (
        <LoadingSpinner className="py-16" label="Loading orders..." />
      ) : error ? (
        <ErrorState
          title="Could not load orders"
          description={error}
          onRetry={loadOrders}
        />
      ) : (
        <Table
          columns={columns}
          data={orders}
          rowKey="id"
          renderCard={renderCard}
          emptyState={
            <EmptyState
              title="No orders found"
              description="Try a different search or filter."
            />
          }
        />
      )}

      <Pagination
        page={page}
        totalPages={totalPages}
        onChange={(nextPage) => updateQuery({ page: nextPage })}
      />
    </div>
  );
}
