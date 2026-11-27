import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import toast from "react-hot-toast";
import {
  MagnifyingGlassIcon,
  EyeIcon,
  EllipsisVerticalIcon,
  ArrowPathIcon,
  ShoppingCartIcon,
  ClockIcon,
  CheckCircleIcon,
  TruckIcon,
  XCircleIcon,
  CheckBadgeIcon,
  Cog6ToothIcon,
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
import Button from "@/components/common/Button";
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
import { loadState, removeState, saveState } from "@/utils/storage";

const PAGE_SIZE_OPTIONS = [10, 20, 30, 50];
const ORDER_STATUS_OPTIONS = Object.values(ORDER_STATUS);
const ORDER_STATUS_ICONS = {
  [ORDER_STATUS.PENDING]: ClockIcon,
  [ORDER_STATUS.CONFIRMED]: CheckBadgeIcon,
  [ORDER_STATUS.PROCESSING]: Cog6ToothIcon,
  [ORDER_STATUS.SHIPPED]: TruckIcon,
  [ORDER_STATUS.DELIVERED]: CheckCircleIcon,
  [ORDER_STATUS.CANCELLED]: XCircleIcon,
};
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
const ORDER_LIST_STATE_KEY = "admin.orders.list.v1";
const DEFAULT_ORDER_LIST_STATE = {
  page: 1,
  limit: PAGE_SIZE_OPTIONS[0],
  type: CUSTOMER_TABS[0].value,
  search: "",
  status: "",
  paymentStatus: "",
  sort: SORT_OPTIONS[0].value,
};

function loadOrderListState() {
  const saved = loadState(ORDER_LIST_STATE_KEY, null);
  if (!saved || typeof saved !== "object" || Array.isArray(saved)) {
    removeState(ORDER_LIST_STATE_KEY);
    return DEFAULT_ORDER_LIST_STATE;
  }

  return {
    page: Number.isSafeInteger(saved.page) && saved.page > 0 ? saved.page : 1,
    limit: PAGE_SIZE_OPTIONS.includes(saved.limit)
      ? saved.limit
      : DEFAULT_ORDER_LIST_STATE.limit,
    type: CUSTOMER_TABS.some((tab) => tab.value === saved.type)
      ? saved.type
      : DEFAULT_ORDER_LIST_STATE.type,
    search: typeof saved.search === "string" ? saved.search : "",
    status: ORDER_STATUS_OPTIONS.includes(saved.status) ? saved.status : "",
    paymentStatus: Object.values(PAYMENT_STATUS).includes(saved.paymentStatus)
      ? saved.paymentStatus
      : "",
    sort: SORT_OPTIONS.some((option) => option.value === saved.sort)
      ? saved.sort
      : DEFAULT_ORDER_LIST_STATE.sort,
  };
}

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
            const StatusIcon = ORDER_STATUS_ICONS[status];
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
                <span
                  className={
                    isCurrent
                      ? "text-primary-600 flex h-4 w-4 shrink-0 items-center justify-center"
                      : "flex h-4 w-4 shrink-0 items-center justify-center text-slate-400"
                  }
                >
                  <StatusIcon className="h-4 w-4" aria-hidden="true" />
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

  const [tableState, setTableState] = useState(loadOrderListState);
  const [refreshVersion, setRefreshVersion] = useState(0);
  const skipPersistRef = useRef(false);

  const { page, limit, type, search, status, paymentStatus, sort } = tableState;
  const customerType = type === "guest" ? "GUEST" : "USER";
  const debouncedSearch = useDebounce(search, 350);
  const searchIsSettled = search === debouncedSearch;
  const listParams = useMemo(
    () => ({
      page,
      limit,
      customerType,
      search: search || undefined,
      status: status || undefined,
      paymentStatus: paymentStatus || undefined,
      sort,
    }),
    [page, limit, customerType, search, status, paymentStatus, sort],
  );
  const totalPages = Math.max(1, ordersMeta?.totalPages ?? 1);

  const updateTableState = (updates, { resetPage = false } = {}) => {
    setTableState((current) => ({
      ...current,
      ...updates,
      ...(resetPage ? { page: 1 } : {}),
    }));
  };

  const resetFilters = () => {
    skipPersistRef.current = true;
    removeState(ORDER_LIST_STATE_KEY);
    setTableState({ ...DEFAULT_ORDER_LIST_STATE });
    setRefreshVersion((version) => version + 1);
  };

  const loadOrders = () => dispatch(fetchAdminOrders(listParams));

  useEffect(() => {
    if (skipPersistRef.current) {
      removeState(ORDER_LIST_STATE_KEY);
      skipPersistRef.current = false;
      return;
    }
    saveState(ORDER_LIST_STATE_KEY, tableState);
  }, [tableState]);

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
        setTableState((current) => ({ ...current, page: fetchedTotalPages }));
      }
    });
    return () => {
      active = false;
    };
  }, [dispatch, listParams, page, refreshVersion, searchIsSettled]);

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
          updateTableState({ type: nextType }, { resetPage: true })
        }
      />

      <div className="card p-4">
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="relative flex-1">
            <MagnifyingGlassIcon className="pointer-events-none absolute top-1/2 left-3.5 h-5 w-5 -translate-y-1/2 text-slate-400" />
            <input
              value={search}
              onChange={(e) =>
                updateTableState(
                  { search: e.target.value },
                  { resetPage: true },
                )
              }
              placeholder="Search by order ID or customer…"
              className="input-base pl-11"
            />
          </div>
          <div className="sm:w-52">
            <Select
              value={status}
              onChange={(e) =>
                updateTableState(
                  { status: e.target.value },
                  { resetPage: true },
                )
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
                updateTableState(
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
              value={String(limit)}
              onChange={(e) =>
                updateTableState(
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
                updateTableState({ sort: e.target.value }, { resetPage: true })
              }
            >
              {SORT_OPTIONS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </div>
          <Button
            type="button"
            variant="outline"
            size="md"
            leftIcon={ArrowPathIcon}
            onClick={resetFilters}
            className="shrink-0 whitespace-nowrap sm:self-end"
            aria-label="Reset all order filters"
          >
            Reset Filters
          </Button>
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
        onChange={(nextPage) => updateTableState({ page: nextPage })}
      />
    </div>
  );
}
