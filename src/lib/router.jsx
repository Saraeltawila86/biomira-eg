// Thin react-router-style helpers built on TanStack Router, so the migrated
// screens keep their familiar navigation calls (navigate("/x?y=1"), <Link to>,
// useSearchParams, ...) while TanStack owns routing.
import { forwardRef, useCallback, useEffect, useMemo, useRef } from "react";
import {
  Outlet,
  useParams as useTanstackParams,
  useRouter,
  useRouterState,
} from "@tanstack/react-router";

export { Outlet };

function useGo() {
  const router = useRouter();
  return useCallback(
    (to, opts = {}) => {
      if (typeof to === "number") {
        router.history.go(to);
        return;
      }
      const href = String(to);
      if (opts.replace) router.history.replace(href, opts.state);
      else router.history.push(href, opts.state);
    },
    [router],
  );
}

export function useNavigate() {
  return useGo();
}

export function useLocation() {
  const location = useRouterState({ select: (s) => s.location });
  return useMemo(
    () => ({
      pathname: location.pathname,
      search: location.searchStr || "",
      hash: location.hash ? `#${location.hash}` : "",
      state: location.state,
      key: location.state?.key || location.state?.__TSR_key || "default",
    }),
    [location],
  );
}

export function useNavigationType() {
  return "PUSH";
}

export function useParams() {
  return useTanstackParams({ strict: false });
}

export function useSearchParams() {
  const { search, pathname } = useLocation();
  const go = useGo();
  const params = useMemo(() => new URLSearchParams(search), [search]);
  const setParams = useCallback(
    (next, opts) => {
      const value = typeof next === "function" ? next(new URLSearchParams(search)) : next;
      const qs = new URLSearchParams(value).toString();
      go(`${pathname}${qs ? `?${qs}` : ""}`, opts);
    },
    [go, pathname, search],
  );
  return [params, setParams];
}

export function Navigate({ to, replace = false, state = undefined }) {
  const go = useGo();
  const done = useRef(false);
  useEffect(() => {
    // Navigate once per mount: the old screen can re-render with the new
    // location while the router loads the next one.
    if (done.current) return;
    done.current = true;
    go(to, { replace, state });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return null;
}

function isModifiedEvent(event) {
  return event.metaKey || event.altKey || event.ctrlKey || event.shiftKey || event.button !== 0;
}

export const Link = forwardRef(function Link({ to, replace, state, onClick, target, children, ...rest }, ref) {
  const go = useGo();
  const href = typeof to === "string" ? to : String(to ?? "/");
  return (
    <a
      ref={ref}
      href={href}
      target={target}
      onClick={(event) => {
        onClick?.(event);
        if (event.defaultPrevented || isModifiedEvent(event) || (target && target !== "_self")) return;
        event.preventDefault();
        go(href, { replace, state });
      }}
      {...rest}
    >
      {children}
    </a>
  );
});

export const NavLink = forwardRef(function NavLink({ to, end, className, style, children, ...rest }, ref) {
  const { pathname } = useLocation();
  const norm = (p) => p.replace(/\/+$/, "") || "/";
  const target = norm(String(to).split("?")[0]);
  const current = norm(pathname);
  const isActive = end ? current === target : current === target || current.startsWith(`${target}/`);
  const resolvedClass = typeof className === "function" ? className({ isActive }) : className;
  const resolvedStyle = typeof style === "function" ? style({ isActive }) : style;
  return (
    <Link ref={ref} to={to} className={resolvedClass} style={resolvedStyle} aria-current={isActive ? "page" : undefined} {...rest}>
      {typeof children === "function" ? children({ isActive }) : children}
    </Link>
  );
});
