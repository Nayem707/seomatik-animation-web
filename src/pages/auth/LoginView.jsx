import { useState } from "react";
import { Link, useNavigate, useLocation } from "react-router-dom";
import { useDispatch } from "react-redux";
import toast from "react-hot-toast";
import {
  EnvelopeIcon,
  LockClosedIcon,
  EyeIcon,
  EyeSlashIcon,
} from "@heroicons/react/24/outline";
import Input from "@/components/common/Input";
import Button from "@/components/common/Button";
import ContinueWithGoogle from "@/components/auth/ContinueWithGoogle";
import { getAuthRedirect, loginSuccess } from "@/features/auth";
import { api } from "@/services/api";

export default function LoginView() {
  const dispatch = useDispatch();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [showPassword, setShowPassword] = useState(false);
  const [errors, setErrors] = useState({});
  const [loading, setLoading] = useState(false);

  const from = getAuthRedirect(location);
  const isCheckoutRedirect = from?.startsWith("/checkout");

  const validate = () => {
    const next = {};
    if (!form.email) next.email = "Email is required";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email))
      next.email = "Enter a valid email";
    if (!form.password) next.password = "Password is required";
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!validate()) return;

    setLoading(true);

    try {
      const response = await api.login({
        email: form.email,
        password: form.password,
      });

      const user = response?.user ?? response;
      const accessToken = response?.accessToken;
      const refreshToken = response?.refreshToken;

      dispatch(loginSuccess({ user, accessToken, refreshToken }));
      toast.success(`Welcome back, ${user.name.split(" ")[0]}!`);
      navigate(from || (user.role === "ADMIN" ? "/admin" : "/account"), {
        replace: true,
      });
    } catch (error) {
      const message =
        error?.response?.data?.error?.message || "Invalid email or password";
      setErrors({ password: message });
      toast.error(message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-bold text-slate-900">Welcome back</h1>
      <p className="mt-1.5 text-sm text-slate-500">
        Sign in to your account to continue shopping.
      </p>

      {isCheckoutRedirect && (
        <p
          role="status"
          className="border-primary-200 bg-primary-50 text-primary-700 mt-4 rounded-lg border px-3 py-2 text-sm"
        >
          Please sign in or create an account to place your order. Your cart is
          saved.
        </p>
      )}

      <form onSubmit={handleSubmit} className="mt-6 space-y-4" noValidate>
        <Input
          label="Email"
          type="email"
          leftIcon={EnvelopeIcon}
          placeholder="you@example.com"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
          error={errors.email}
        />
        <div>
          <div className="relative">
            <Input
              label="Password"
              type={showPassword ? "text" : "password"}
              leftIcon={LockClosedIcon}
              placeholder="••••••••"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              error={errors.password}
            />
            <button
              type="button"
              onClick={() => setShowPassword((s) => !s)}
              className="absolute top-9 right-3 text-slate-400 hover:text-slate-600"
              aria-label="Toggle password visibility"
            >
              {showPassword ? (
                <EyeSlashIcon className="h-5 w-5" />
              ) : (
                <EyeIcon className="h-5 w-5" />
              )}
            </button>
          </div>
          <div className="mt-2 text-right">
            <Link
              to="/forgot-password"
              className="text-primary-600 hover:text-primary-700 text-sm font-medium"
            >
              Forgot password?
            </Link>
          </div>
        </div>

        <Button type="submit" fullWidth size="lg" loading={loading}>
          Sign in
        </Button>
      </form>

      <ContinueWithGoogle mode="login" />

      <p className="mt-6 text-center text-sm text-slate-500">
        Don’t have an account?{" "}
        <Link
          to="/register"
          state={from ? { from } : undefined}
          className="text-primary-600 hover:text-primary-700 font-semibold"
        >
          Create one
        </Link>
      </p>
    </div>
  );
}
