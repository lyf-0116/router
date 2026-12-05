import React from "react";
import { Text } from "react-native";

import { router } from "../exports";
import { stateCache } from "../getLinkingConfig";
import {
  useGlobalSearchParams,
  useLocalSearchParams,
  useUnstableGlobalHref,
} from "../hooks";
import { act, renderRouter, screen } from "../testing-library";

const routes = {
  index: () => <Text>home</Text>,
};

it("decodes encoded search params exactly once at the hook boundary", () => {
  const values: Record<string, unknown>[] = [];

  renderRouter(
    {
      ...routes,
      search: function Search() {
        values.push({
          local: useLocalSearchParams(),
          global: useGlobalSearchParams(),
          href: useUnstableGlobalHref(),
        });
        return <Text>search</Text>;
      },
    },
    { initialUrl: "/search?q=100%25%20off" }
  );

  // Local/global params are decoded once.
  expect(values[0].local).toEqual({ q: "100% off" });
  expect(values[0].global).toEqual({ q: "100% off" });
  // The global href stays encoded so it matches the browser location.
  expect(values[0].href).toBe("/search?q=100%25%20off");
});

it("does not white screen on a malformed percent sequence", () => {
  const values: Record<string, unknown>[] = [];

  expect(() =>
    renderRouter(
      {
        ...routes,
        search: function Search() {
          values.push({
            local: useLocalSearchParams(),
            href: useUnstableGlobalHref(),
          });
          return <Text>search</Text>;
        },
      },
      { initialUrl: "/search?q=50%off" }
    )
  ).not.toThrow();

  // A stray `%` is passed through raw instead of throwing.
  expect(values[0].local).toEqual({ q: "50%off" });
  expect(values[0].href).toBe("/search?q=50%off");
});

it("keeps the hash in the global href and separates anchor-only cache entries", () => {
  stateCache.clear();

  const hrefs: string[] = [];

  renderRouter(
    {
      ...routes,
      list: function List() {
        hrefs.push(useUnstableGlobalHref());
        return <Text>list</Text>;
      },
    },
    { initialUrl: "/list?sort=asc#top" }
  );

  expect(hrefs[0]).toBe("/list?sort=asc#top");
  // The memoized state is keyed by the full path, hash included.
  expect(stateCache.has("/list?sort=asc#top")).toBe(true);
  expect(screen).toHavePathname("/list");
});

it("decodes dynamic path segments once and keeps the href encoded", () => {
  const values: Record<string, unknown>[] = [];

  renderRouter(
    {
      ...routes,
      "[name]": function Dynamic() {
        values.push({
          local: useLocalSearchParams(),
          href: useUnstableGlobalHref(),
        });
        return <Text>dynamic</Text>;
      },
    },
    { initialUrl: "/hello%20world" }
  );

  expect(values[0].local).toEqual({ name: "hello world" });
  expect(values[0].href).toBe("/hello%20world");
});

it("keeps the hash after a subsequent navigation action", () => {
  const hrefs: string[] = [];

  renderRouter(
    {
      ...routes,
      list: function List() {
        hrefs.push(useUnstableGlobalHref());
        return <Text>list</Text>;
      },
    },
    { initialUrl: "/list" }
  );

  act(() => router.push("/list#top"));

  // The hash survives the navigation state lifecycle.
  expect(hrefs[hrefs.length - 1]).toBe("/list#top");
  // Anchor-only links no longer collide in the state cache.
  expect(stateCache.has("/list")).toBe(true);
  expect(stateCache.has("/list#top")).toBe(true);
});

it("does not leak the internal hash carrier into search params", () => {
  const values: Record<string, unknown>[] = [];

  renderRouter(
    {
      ...routes,
      list: function List() {
        values.push({
          local: useLocalSearchParams(),
          global: useGlobalSearchParams(),
        });
        return <Text>list</Text>;
      },
    },
    { initialUrl: "/list?sort=asc#top" }
  );

  expect(values[0].local).toEqual({ sort: "asc" });
  expect(values[0].global).toEqual({ sort: "asc" });
});
