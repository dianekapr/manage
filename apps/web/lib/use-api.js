"use client";

import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { apiRequest } from "./api";

export const CsrfContext = createContext("");

/** GET a resource. `path` may be null to wait. */
export function useApi(path) {
  const [state, setState] = useState({ path: null, json: null, error: null });
  const [version, setVersion] = useState(0);
  useEffect(() => {
    if (!path) return;
    let current = true;
    apiRequest("GET", path).then(
      (json) => current && setState({ path, json, error: null }),
      (error) => current && setState({ path, json: null, error: error.message }),
    );
    return () => {
      current = false;
    };
  }, [path, version]);
  const reload = useCallback(() => setVersion((v) => v + 1), []);
  return {
    data: state.json?.data,
    meta: state.json?.meta,
    error: state.error,
    loading: Boolean(path) && state.path !== path,
    reload,
  };
}

/** Runs one change at a time and keeps its error message. */
export function useAction() {
  const csrfToken = useContext(CsrfContext);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const run = useCallback(
    async (method, path, body, onDone) => {
      setBusy(true);
      setError(null);
      try {
        const isForm = body instanceof FormData;
        const json = await apiRequest(method, path, {
          csrfToken,
          ...(isForm ? { form: body } : { body }),
        });
        await onDone?.(json.data);
        return true;
      } catch (e) {
        setError(e.message);
        return false;
      } finally {
        setBusy(false);
      }
    },
    [csrfToken],
  );
  return { run, busy, error };
}

export const query = (params) => {
  const search = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== "" && v != null));
  return search.size ? `?${search}` : "";
};
