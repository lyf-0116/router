import { State } from "./fork/getPathFromState";
import { HASH_PARAM } from "./fork/getStateFromPath";

type SearchParams = Record<string, string | string[]>;

export type UrlObject = {
  unstable_globalHref: string;
  pathname: string;
  readonly params: SearchParams;
  segments: string[];
  isIndex: boolean;
};

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    // Malformed sequences (e.g. a stray `%` in a search term) must not take
    // down the whole app with a white screen. Return the raw value instead.
    return value;
  }
}

function decodeValue(value: string | string[]): string | string[] {
  if (Array.isArray(value)) {
    return value.map((entry) =>
      typeof entry === "string" ? safeDecodeURIComponent(entry) : entry
    );
  }
  return typeof value === "string" ? safeDecodeURIComponent(value) : value;
}

function getFocusedRouteWithHash(state: State): { params?: any } | undefined {
  const route = state.routes[state.index ?? state.routes.length - 1];
  if (route.state) {
    return getFocusedRouteWithHash(route.state);
  }
  return route;
}

export function getRouteInfoFromState(
  getPathFromState: (
    state: State,
    asPath: boolean
  ) => { path: string; params: any },
  state: State
): UrlObject {
  const { path } = getPathFromState(state, false);
  const qualified = getPathFromState(state, true);
  // The serialized path is always encoded; append the preserved hash so the
  // global href stays in sync with `window.location` (including `#top`).
  const hash =
    (getFocusedRouteWithHash(state)?.params?.[HASH_PARAM] as string) ?? "";
  return {
    // TODO: This may have a predefined origin attached in the future.
    unstable_globalHref: path + hash,
    isIndex: isIndexPath(state),
    pathname: (path + hash).split("?")["0"],
    ...getNormalizedStatePath(qualified),
  };
}

function isIndexPath(state: State): boolean {
  const route = state.routes[state.index ?? state.routes.length - 1];
  if (route.state) {
    return isIndexPath(route.state);
  }
  // router.params is typed as 'object', so this usual syntax is to please TypeScript
  if (route.params && "screen" in route.params) {
    return route.params.screen === "index";
  }
  return false;
}

// TODO: Split up getPathFromState to return all this info at once.
export function getNormalizedStatePath({
  path: statePath,
  params,
}: {
  path: string;
  params: any;
}): Pick<UrlObject, "segments" | "params"> {
  const [pathname] = statePath.split("?");
  const { [HASH_PARAM]: _hash, ...visibleParams } = params;
  return {
    // Strip empty path at the start
    segments: pathname.split("/").filter(Boolean).map(safeDecodeURIComponent),
    // TODO: This is not efficient, we should generate based on the state instead
    // of converting to string then back to object
    params: Object.entries(visibleParams).reduce((prev, [key, value]) => {
      prev[key] = decodeValue(value as string | string[]) as string | string[];
      return prev;
    }, {} as SearchParams),
  };
}
