import { createElement } from "react";

// The skeleton of the first route whose pattern matches the address (without a trailing slash), or of the fallback.
export function routeSkeleton(pathname, routes, Fallback, props = {}) {
  const path = (pathname || "/").replace(/\/+$/, "") || "/";
  const match = routes.find(([pattern]) => pattern.test(path));
  return createElement(match ? match[1] : Fallback, props);
}
