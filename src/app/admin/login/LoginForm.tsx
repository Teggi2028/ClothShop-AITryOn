"use client";

import { Eye, EyeOff, Loader2, LogIn } from "lucide-react";
import { useActionState, useState } from "react";
import { type LoginState, login } from "../actions";

export function LoginForm({ next }: { next?: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(login, {});
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form action={action} className="mt-8 space-y-3">
      {next && <input type="hidden" name="next" value={next} />}
      <input
        name="email"
        type="email"
        autoComplete="username"
        required
        defaultValue={state.email}
        placeholder="Email"
        aria-label="Email"
        aria-invalid={!!state.error}
        className="input"
      />
      <div className="relative">
        <input
          name="password"
          type={showPassword ? "text" : "password"}
          autoComplete="current-password"
          required
          placeholder="Mật khẩu"
          aria-label="Mật khẩu"
          aria-invalid={!!state.error}
          className="input pr-11"
        />
        <button
          type="button"
          onClick={() => setShowPassword((v) => !v)}
          className="absolute top-1/2 right-3 -translate-y-1/2 text-subtle hover:text-ink"
          aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
        >
          {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
      </div>
      {state.error && (
        <p className="text-sm text-sale" role="alert">
          {state.error}
        </p>
      )}
      <button type="submit" disabled={pending} className="btn btn-primary w-full">
        {pending ? <Loader2 size={16} className="animate-spin" /> : <LogIn size={16} />}
        Đăng nhập
      </button>
    </form>
  );
}
