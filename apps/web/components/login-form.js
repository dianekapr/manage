"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { apiPost, apiRequest } from "@/lib/api";

const email = z.email("Enter your email address");
const signInSchema = z.object({ email, password: z.string().min(1, "Enter your password") });
const setupSchema = z
  .object({ email, password: z.string().min(5, "At least 5 characters"), repeat: z.string() })
  .refine((v) => v.password === v.repeat, { path: ["repeat"], message: "Passwords do not match" });

const signInFields = [
  { name: "email", label: "Email", type: "email", autoComplete: "username" },
  { name: "password", label: "Password", type: "password", autoComplete: "current-password" },
];
const setupFields = [
  signInFields[0],
  { name: "password", label: "Password", type: "password", autoComplete: "new-password" },
  { name: "repeat", label: "Repeat password", type: "password", autoComplete: "new-password" },
];

/** Shows account creation instead of sign-in while the shop has no owner yet. */
export function LoginForm() {
  const [setup, setSetup] = useState(false);
  useEffect(() => {
    apiRequest("GET", "/auth/setup").then(
      (json) => setSetup(json.data.needed),
      () => {}, // signing in will report a server that cannot be reached
    );
  }, []);
  const fields = setup ? setupFields : signInFields;
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({ resolver: zodResolver(setup ? setupSchema : signInSchema) });

  async function onSubmit({ email, password }) {
    try {
      await apiPost(setup ? "/auth/setup" : "/auth/login", { email, password });
      window.location.assign("/");
    } catch (error) {
      setError("root", { message: error.message });
    }
  }

  return (
    // method="post" keeps the password out of the URL if scripts have not loaded yet.
    <form method="post" onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      <p className="text-sm text-muted">
        {setup ? "First time here: create your owner account." : "Sign in to your shop."}
      </p>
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
        {isSubmitting ? "Please wait…" : setup ? "Create account" : "Sign in"}
      </button>
    </form>
  );
}
