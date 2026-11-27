import { useParams, useNavigate, Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  ArrowLeftIcon,
  EnvelopeIcon,
  PhoneIcon,
  CalendarDaysIcon,
  EyeIcon,
  KeyIcon,
} from "@heroicons/react/24/outline";
import Button from "@/components/common/Button";
import Badge from "@/components/common/Badge";
import Avatar from "@/components/common/Avatar";
import GoogleVerifiedBadge from "@/components/common/GoogleVerifiedBadge";
import Modal from "@/components/common/Modal";
import EmptyState from "@/components/common/EmptyState";
import ErrorState from "@/components/common/ErrorState";
import LoadingSpinner from "@/components/common/LoadingSpinner";
import OrderStatusBadge from "@/components/common/OrderStatusBadge";
import {
  fetchAdminUserById,
  selectAdminCurrentUser,
  selectAdminUserDetailsLoading,
  selectAdminUsersError,
} from "@/features/users";
import { fetchAdminOrders, selectOrders } from "@/features/orders";
import {
  formatCurrency,
  formatDate,
  getAuthProviderLabel,
  getUserAvatarUrl,
} from "@/utils";
import { USER_STATUS } from "@/constants";

export default function AdminUserDetailsView() {
  const { id } = useParams();
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const user = useSelector(selectAdminCurrentUser);
  const loading = useSelector(selectAdminUserDetailsLoading);
  const error = useSelector(selectAdminUsersError);
  const orders = useSelector(selectOrders).filter((o) => o.customer?.id === id);
  const [previewOpen, setPreviewOpen] = useState(false);

  useEffect(() => {
    if (id) dispatch(fetchAdminUserById(id));
    dispatch(fetchAdminOrders({ page: 1, limit: 100 }));
  }, [dispatch, id]);

  if (loading && (!user || user.id !== id)) {
    return <LoadingSpinner className="py-16" label="Loading user..." />;
  }

  if ((error && (!user || user.id !== id)) || (!loading && !user)) {
    return (
      <div className="space-y-4">
        <ErrorState
          title="User not found"
          description={error || "This user could not be loaded."}
          onRetry={() => id && dispatch(fetchAdminUserById(id))}
        />
        <div className="flex justify-center">
          <Button as={Link} to="/admin/users" variant="outline">
            Back to users
          </Button>
        </div>
      </div>
    );
  }

  const totalSpent = orders.reduce((sum, o) => sum + o.total, 0);
  const orderCount = user.orders ?? orders.length;
  const avatarUrl = getUserAvatarUrl(user);

  return (
    <div className="space-y-6">
      <button
        onClick={() => navigate("/admin/users")}
        className="flex items-center gap-1 text-sm text-slate-500 hover:text-slate-700"
      >
        <ArrowLeftIcon className="h-4 w-4" /> Back to users
      </button>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="card p-6 text-center">
          {avatarUrl ? (
            <button
              type="button"
              onClick={() => setPreviewOpen(true)}
              className="group relative mx-auto inline-flex rounded-full focus:outline-none focus-visible:ring-2 focus-visible:ring-primary-500 focus-visible:ring-offset-2"
              aria-label={`View ${user.name}'s photo`}
              title="View photo"
            >
              <Avatar user={user} size="2xl" />
              <span className="absolute inset-0 flex items-center justify-center rounded-full bg-slate-900/0 transition group-hover:bg-slate-900/45">
                <EyeIcon className="h-7 w-7 text-white opacity-0 transition group-hover:opacity-100" />
              </span>
            </button>
          ) : (
            <Avatar user={user} size="2xl" className="mx-auto" />
          )}
          <h1 className="mt-4 flex items-center justify-center gap-1.5 text-xl font-bold text-slate-900">
            <span>{user.name}</span>
            <GoogleVerifiedBadge user={user} className="h-5 w-5" />
          </h1>
          <div className="mt-2 flex flex-wrap items-center justify-center gap-2">
            <Badge color={user.role === "ADMIN" ? "indigo" : "gray"}>
              {user.role}
            </Badge>
            <Badge
              color={user.status === USER_STATUS.ACTIVE ? "green" : "red"}
              dot
            >
              {user.status}
            </Badge>
            <GoogleVerifiedBadge user={user} variant="badge" />
          </div>

          <div className="mt-6 space-y-3 border-t border-slate-100 pt-6 text-left text-sm">
            <p className="flex items-center gap-2.5 text-slate-600">
              <EnvelopeIcon className="h-4.5 w-4.5 text-slate-400" />{" "}
              {user.email}
            </p>
            <p className="flex items-center gap-2.5 text-slate-600">
              <PhoneIcon className="h-4.5 w-4.5 text-slate-400" />{" "}
              {user.phone || "—"}
            </p>
            <p className="flex items-center gap-2.5 text-slate-600">
              <KeyIcon className="h-4.5 w-4.5 text-slate-400" />
              Provider: {getAuthProviderLabel(user)}
            </p>
            <p className="flex items-center gap-2.5 text-slate-600">
              <CalendarDaysIcon className="h-4.5 w-4.5 text-slate-400" /> Joined{" "}
              {formatDate(user.createdAt)}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-2 gap-3 border-t border-slate-100 pt-6">
            <div>
              <p className="text-2xl font-bold text-slate-900">{orderCount}</p>
              <p className="text-xs text-slate-400">Orders</p>
            </div>
            <div>
              <p className="text-2xl font-bold text-slate-900">
                {formatCurrency(totalSpent)}
              </p>
              <p className="text-xs text-slate-400">Total spent</p>
            </div>
          </div>
        </div>

        <div className="card lg:col-span-2">
          <div className="border-b border-slate-100 px-6 py-4">
            <h2 className="font-semibold text-slate-900">Order History</h2>
          </div>
          {orders.length === 0 ? (
            <div className="p-6">
              <EmptyState
                title="No orders"
                description="This user hasn’t placed any orders yet."
              />
            </div>
          ) : (
            <ul className="divide-y divide-slate-100">
              {orders.map((order) => (
                <li key={order.id}>
                  <Link
                    to={`/admin/orders/${order.id}`}
                    className="flex items-center justify-between px-6 py-4 transition hover:bg-slate-50"
                  >
                    <div>
                      <p className="text-sm font-semibold text-slate-800">
                        {order.orderNumber || order.id}
                      </p>
                      <p className="text-xs text-slate-400">
                        {formatDate(order.date)} · {order.items.length} item(s)
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <OrderStatusBadge status={order.status} />
                      <span className="font-semibold text-slate-800">
                        {formatCurrency(order.total)}
                      </span>
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <Modal
        open={previewOpen}
        onClose={() => setPreviewOpen(false)}
        title={user.name}
        size="lg"
        flush
      >
        <div className="bg-slate-950">
          <img
            src={avatarUrl}
            alt={user.name}
            referrerPolicy="no-referrer"
            className="mx-auto max-h-[75vh] w-full object-contain"
          />
        </div>
      </Modal>
    </div>
  );
}
