import Constants, { ExecutionEnvironment } from "expo-constants";

import { extractExpoPathFromURL } from "../extractPathFromURL";

describe(extractExpoPathFromURL, () => {
  const originalExecutionEnv = Constants.executionEnvironment;

  afterEach(() => {
    Constants.executionEnvironment = originalExecutionEnv;
  });

  for (const [name, exenv] of [
    ["Expo Go", ExecutionEnvironment.StoreClient],
    ["Bare", ExecutionEnvironment.Bare],
  ] as const) {
    describe(name, () => {
      test.each<string>([
        "scheme://expo-development-client/?url=http%3A%2F%2Flocalhost%3A8081%2Fexample%2Fpath",
        "scheme://expo-development-client/?url=http://acme.com/foo/bar?query=param",
        "scheme://expo-development-client/?url=acme://foo/bar?query=param&query2=param2",
        "app.bacon.expo://expo-development-client",
        "exp://127.0.0.1:19000/",
        "exp://127.0.0.1:19000/--/test/path?query=param",
        "exp://127.0.0.1:19000/--/test/path?shouldBeEscaped=x%252By%2540xxx.com",
        "exp://127.0.0.1:19000/x?y=x%252By%2540xxx.com",
        "exp://127.0.0.1:19000?query=param",
        "exp://u.expo.dev/update/123abc",
        "exp://u.expo.dev/update/123abc/--/test/path?query=param",
        "exp://u.expo.dev/update/123abc/efg",
        "exp://exp.host/@test/test",
        "exp://exp.host/@test/test/--/test/path?query=param",
        "exp://exp.host/@test/test/--/test/path",
        "exp://exp.host/@test/test/--/test/path/--/foobar",
        "https://example.com/test/path?query=param",
        "https://example.com/test/path",
        "https://example.com:8000/test/path",
        "https://example.com:8000/test/path+with+plus",
        "https://example.com/test/path?query=do+not+escape",
        "https://example.com/test/path?missingQueryValue=",
        "custom:///?shouldBeEscaped=x%252By%2540xxx.com",
        "custom:///test/path?foo=bar",
        "custom:///",
        "custom://",
        "custom://?hello=bar",
        "invalid",
      ])(`parses %p`, (url) => {
        Constants.executionEnvironment = exenv;

        const res = extractExpoPathFromURL(url);
        expect(res).toMatchSnapshot();

        if (exenv === ExecutionEnvironment.StoreClient) {
          // Ensure the Expo Go handling never breaks
          expect(res).not.toMatch(/^--\//);
        }
      });
    });
  }
  it(`preserves encoded query params in bare`, () => {
    Constants.executionEnvironment = ExecutionEnvironment.Bare;
    expect(extractExpoPathFromURL(`custom:///?x=%20%2B%2F`)).toEqual(
      "?x=%20%2B%2F"
    );
  });
  it(`preserves encoded query params in Expo Go`, () => {
    Constants.executionEnvironment = ExecutionEnvironment.StoreClient;
    expect(extractExpoPathFromURL(`custom:///?x=%20%2B%2F`)).toEqual(
      "?x=%20%2B%2F"
    );
    expect(
      extractExpoPathFromURL(`exp://127.0.0.1:19000/--/test/path?x=%20%2B%2F`)
    ).toEqual("test/path?x=%20%2B%2F");
    expect(extractExpoPathFromURL(`exp://x?y=%20%2B%2F`)).toEqual(
      "?y=%20%2B%2F"
    );
  });

  it(`never decodes, so malformed percent sequences cannot throw`, () => {
    // Regression: a second decode pass on a search term containing a stray `%`
    // threw a URIError and left the app on a white screen after a cold start.
    for (const env of [
      ExecutionEnvironment.Bare,
      ExecutionEnvironment.StoreClient,
    ]) {
      Constants.executionEnvironment = env;
      expect(() =>
        extractExpoPathFromURL(`custom:///search?q=50%off&ok=100%25`)
      ).not.toThrow();
      expect(
        extractExpoPathFromURL(`custom:///search?q=50%off&ok=100%25`)
      ).toEqual("search?q=50%off&ok=100%25");
    }
  });

  it(`preserves the hash fragment`, () => {
    Constants.executionEnvironment = ExecutionEnvironment.Bare;
    expect(extractExpoPathFromURL(`custom:///list?sort=asc#top`)).toEqual(
      "list?sort=asc#top"
    );

    Constants.executionEnvironment = ExecutionEnvironment.StoreClient;
    expect(
      extractExpoPathFromURL(`exp://127.0.0.1:19000/--/list?sort=asc#top`)
    ).toEqual("list?sort=asc#top");

    // Expo Go fallback (no `/--/` wrapper) must also keep the hash.
    expect(extractExpoPathFromURL(`exp://127.0.0.1:19000/x?y=1#top`)).toEqual(
      "x?y=1#top"
    );
  });

  it(`unwraps dev-client urls without a second decode`, () => {
    Constants.executionEnvironment = ExecutionEnvironment.Bare;
    const nested = encodeURIComponent(`acme://search?q=50%off`);
    // The outer wrapper is decoded once to unwrap; the inner search term keeps
    // its stray `%` instead of throwing on a second decode pass.
    expect(() =>
      extractExpoPathFromURL(`scheme://expo-development-client/?url=${nested}`)
    ).not.toThrow();
    expect(
      extractExpoPathFromURL(`scheme://expo-development-client/?url=${nested}`)
    ).toEqual("search?q=50%off");
  });

  it(`only handles Expo Go URLs in Expo Go`, () => {
    Constants.executionEnvironment = ExecutionEnvironment.Bare;

    const res = extractExpoPathFromURL("exp://127.0.0.1:19000/--/test");
    // This should look mostly broken, but it's the best we can do
    // when someone uses this format outside of Expo Go.
    expect(res).toEqual("127.0.0.1:19000/--/test");
  });
});
