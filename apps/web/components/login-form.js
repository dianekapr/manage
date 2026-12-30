"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { apiPost } from "@/lib/api";

const schema = z.object({
  email: z.email("Enter your email address"),
  password: z.string().min(1, "Enter your password"),
});

const fields = [
  { name: "email", label: "Email", type: "email", autoComplete: "username" },
  { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
];

export function LoginForm() {
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(schema) });

  async function onSubmit(values) {
    try {
      await apiPost("/auth/login", values);
      window.location.assign("/");
    } catch (error) {
      setError("root", { message: error.message });
    }
  }

  return (
    // method="post" keeps the password out of the URL if scripts have not loaded yet.
    <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {fields.map(({ name, label, ...input }) => (
        <div key={name}>
          <label htmlFor={name} className="mb-1 block text-sm font-medium">
            {label}
          </label>
          <input
            id={name}
            {...input}
            {...register(name)}
            aria-invalid={Boolean(errors[name])}
            aria-describedby={errors[name] ? `${name}-error` : undefined}
            className="w-full rounded-md border border-line bg-white px-3 py-2"
          />
          {errors[name] && (
            <p id={`${name}-error`} className="mt-1 text-sm text-cherry">
              {errors[name].message}
            </p>
          )}
        </div>
      ))}
      {errors.root && (
        <p role="alert" className="text-sm text-cherry">
          {errors.root.message}
        </p>
      )}
      <button
        type="submit"
        disabled={isSubmitting}
        className="w-full rounded-md bg-wine px-4 py-2 font-medium text-paper hover:bg-cherry disabled:opacity-60"
      >
        {isSubmitting ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}
