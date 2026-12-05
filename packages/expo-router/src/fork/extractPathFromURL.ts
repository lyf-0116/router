import Constants, { ExecutionEnvironment } from "expo-constants";
import * as Linking from "expo-linking";
import URL from "url-parse";

/**
 * Strip the shell of a URL (scheme/host, Expo Go `/--/` wrapper and the
 * dev-client nested `url` query param) without decoding anything.
 *
 * The returned path keeps the exact percent-encoding and hash fragment of the
 * incoming URL. Decoding is the responsibility of the hook boundary, so the
 * same value can be fed back into `getStateFromPath` without decoding twice.
 *
 * This is only run on native.
 */
function extractExactPathFromURL(url: string): string {
  if (
    // If a universal link / app link / web URL is used, we should use the path
    // from the URL, while stripping the origin.
    url.match(/^https?:\/\//)
  ) {
    const { origin, href } = new URL(url);
    return href.replace(origin, "");
  }

  // Handle special URLs used in Expo Go: `/--/pathname` -> `pathname`
  if (
    Constants.executionEnvironment === ExecutionEnvironment.StoreClient &&
    // while not exhaustive, `exp` and `exps` are the only two schemes which
    // are passed through to other apps in Expo Go.
    url.match(/^exp(s)?:\/\//)
  ) {
    const pathname = url.match(/exps?:\/\/.*?\/--\/(.*)/)?.[1];
    if (pathname) {
      return fromDeepLink("a://" + pathname);
    }

    const res = Linking.parse(url);

    // Preserve the raw, encoded query string instead of re-serializing the
    // decoded `queryParams`, otherwise values containing `%` get decoded twice.
    const queryString = url.split("?")[1]?.split("#")[0];
    const hash = url.split("#")[1] ? "#" + url.split("#")[1] : "";
    return (
      adjustPathname({ hostname: res.hostname, pathname: res.path || "" }) +
      (queryString ? "?" + queryString : "") +
      hash
    );
  }

  // TODO: Support dev client URLs

  return fromDeepLink(url);
}

/** Major hack to support the makeshift expo-development-client system. */
function isExpoDevelopmentClient(
  url: URL<Record<string, string | undefined>>
): boolean {
  return !!url.hostname.match(/^expo-development-client$/);
}

function fromDeepLink(url: string): string {
  // This is for all standard deep links, e.g. `foobar://` where everything
  // after the `://` is the path.
  const res = new URL(url);
  const parsedQuery = new URL(url, true);

  if (isExpoDevelopmentClient(parsedQuery)) {
    if (!parsedQuery.query || !parsedQuery.query.url) {
      return "";
    }
    const incomingUrl = parsedQuery.query.url;
    return extractExactPathFromURL(incomingUrl);
  }

  let results = "";

  if (res.host) {
    results += res.host;
  }

  if (res.pathname) {
    results += res.pathname;
  }

  // Keep the raw query string and hash fragment intact (still encoded).
  if (res.query) {
    // `url-parse` keeps the leading `?` when query parsing is disabled.
    results += res.query.startsWith("?") ? res.query : "?" + res.query;
  }

  if (res.hash) {
    results += res.hash;
  }

  return results;
}

export function extractExpoPathFromURL(url: string = "") {
  // TODO: We should get rid of this, dropping specificities is not good
  return extractExactPathFromURL(url).replace(/^\//, "");
}

export function adjustPathname(url: {
  hostname?: string | null;
  pathname: string;
}) {
  if (url.hostname === "exp.host" || url.hostname === "u.expo.dev") {
    // drop the first two segments from pathname:
    return url.pathname.split("/").slice(2).join("/");
  }
  return url.pathname;
}
