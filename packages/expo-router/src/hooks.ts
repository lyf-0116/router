import {
  NavigationRouteContext,
  ParamListBase,
  RouteProp,
} from "@react-navigation/native";
import React from "react";

import { HASH_PARAM } from "./fork/getStateFromPath";
import {
  store,
  useStoreRootState,
  useStoreRouteInfo,
} from "./global-state/router-store";
import { Router } from "./types";
import { useDeprecated } from "./useDeprecated";

type SearchParams = Record<string, string | string[]>;

function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    // A malformed sequence (e.g. a stray `%`) must not throw during render.
    return value;
  }
}

function decodeSearchParams(
  params: Record<string, any> | undefined
): Partial<SearchParams> {
  if (!params) {
    return {};
  }

  return Object.entries(params).reduce<Partial<SearchParams>>(
    (acc, [key, value]) => {
      if (key === HASH_PARAM) {
        // Internal hash carrier; never exposed as a search param.
        return acc;
      }
      if (Array.isArray(value)) {
        acc[key] = value.map((entry) =>
          typeof entry === "string" ? safeDecodeURIComponent(entry) : entry
        );
      } else if (typeof value === "string") {
        acc[key] = safeDecodeURIComponent(value);
      } else {
        // Keep non-string values (numbers, nested nav params, etc.) as-is.
        acc[key] = value;
      }
      return acc;
    },
    {}
  );
}

export function useRootNavigationState() {
  return useStoreRootState();
}

export function useRouteInfo() {
  return useStoreRouteInfo();
}

export function useRootNavigation() {
  return store.navigationRef.current;
}

// Wraps useLinkTo to provide an API which is similar to the Link component.
export function useLink() {
  useDeprecated("`useLink()` is deprecated in favor of `useRouter()`");
  return useRouter();
}

export function useRouter(): Router {
  return React.useMemo(
    () => ({
      push: store.push,
      back: store.goBack,
      replace: store.replace,
      setParams: store.setParams,
      canGoBack: store.canGoBack,
      // TODO(EvanBacon): add `reload`
    }),
    []
  );
}

/**
 * @private
 * @returns the current global pathname with query params attached. This may change in the future to include the hostname from a predefined universal link, i.e. `/foobar?hey=world` becomes `https://acme.dev/foobar?hey=world`
 */
export function useUnstableGlobalHref(): string {
  return useStoreRouteInfo().unstable_globalHref;
}

/**
 * Get a list of selected file segments for the currently selected route. Segments are not normalized, so they will be the same as the file path. e.g. /[id]?id=normal -> ["[id]"]
 *
 * `useSegments` can be typed using an abstract.
 * Consider the following file structure, and strictly typed `useSegments` function:
 *
 * ```md
 * - app
 *   - [user]
 *     - index.js
 *     - followers.js
 *   - settings.js
 * ```
 * This can be strictly typed using the following abstract:
 *
 * ```ts
 * const [first, second] = useSegments<['settings'] | ['[user]'] | ['[user]', 'followers']>()
 * ```
 */
export function useSegments<
  TSegments extends string[] = string[]
>(): TSegments {
  return useStoreRouteInfo().segments as TSegments;
}

/** @returns global selected pathname without query parameters. */
export function usePathname(): string {
  return useStoreRouteInfo().pathname;
}

/**
 * Get the globally selected query parameters, including dynamic path segments. This function will update even when the route is not focused.
 * Useful for analytics or other background operations that don't draw to the screen.
 *
 * When querying search params in a stack, opt-towards using `useLocalSearchParams` as these will only
 * update when the route is focused.
 *
 * @see `useLocalSearchParams`
 */
export function useGlobalSearchParams<
  TParams extends SearchParams = SearchParams
>(): Partial<TParams> {
  return useStoreRouteInfo().params as Partial<TParams>;
}

/** @deprecated renamed to `useGlobalSearchParams` */
export function useSearchParams<
  TParams extends SearchParams = SearchParams
>(): Partial<TParams> {
  return useGlobalSearchParams<TParams>();
}

/**
 * Returns the URL search parameters for the contextually focused route. e.g. `/acme?foo=bar` -> `{ foo: "bar" }`.
 * This is useful for stacks where you may push a new screen that changes the query parameters.
 *
 * To observe updates even when the invoking route is not focused, use `useGlobalSearchParams()`.
 */
export function useLocalSearchParams<
  TParams extends SearchParams = SearchParams
>(): Partial<TParams> {
  // Params stay encoded inside the navigation state; this hook is the single
  // boundary where decoding happens, so values are decoded at most once.
  return decodeSearchParams(
    useOptionalLocalRoute()?.params
  ) as Partial<TParams>;
}

function useOptionalLocalRoute<T extends RouteProp<ParamListBase>>():
  | T
  | undefined {
  const route = React.useContext(NavigationRouteContext);
  return route as T | undefined;
}
