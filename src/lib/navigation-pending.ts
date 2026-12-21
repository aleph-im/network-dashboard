/**
 * Normalize a pathname/href to a trailing-slash-free form so `/nodes` and
 * `/nodes/` compare equal (the static export uses `trailingSlash: true`).
 */
export function normalizePath(path: string): string {
  if (!path) return "/";
  if (path.length <= 1) return path;
  return path.endsWith("/") ? path.slice(0, -1) : path;
}

/**
 * True when `pathname` is the route at `href` (or a nested child route).
 * Used for active nav highlighting and pending-navigation completion checks.
 */
export function pathsMatch(pathname: string, href: string): boolean {
  const current = normalizePath(pathname);
  const target = normalizePath(href);
  if (current === target) return true;
  if (target === "/") return false;
  return current.startsWith(`${target}/`);
}
