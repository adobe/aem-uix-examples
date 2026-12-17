jest.mock("@adobe/uix-guest", () => ({ register: jest.fn() }));
jest.mock("@adobe/react-spectrum", () => ({ Text: "span" }));

const { register } = require("@adobe/uix-guest");
const { default: ExtensionRegistration, buildURL } = require("../src/universal-editor-ui-1/web-src/src/components/ExtensionRegistration");

const authorURL = "https://author.example.com/content/x/repo/en/forms.html";

describe("buildURL", () => {
  test("preserves branch, mapped environment and nested path for both tiers", () => {
    for (const tier of ["page", "live"]) {
      expect(buildURL(`${authorURL}?ref=feature`, tier, { "author.example.com": "-stage" }, "org", {}))
        .toBe(`https://feature--repo-stage--org.aem.${tier}/en/forms`);
    }
  });

  test.each(["/content/x/repo.html", "/content/x/repo", "/content/x/repo/"])(
    "opens a root page with an unmapped author host: %s",
    path => {
      expect(buildURL(`https://author.example.com${path}`, "page", {}, "org", {}))
        .toBe("https://main--repo--org.aem.page/");
    }
  );

  test("uses regex keys only as conditions and replaces the first literal occurrence", () => {
    expect(buildURL("https://author.example.com/content/x/repo/en/en/forms.html", "page", {}, "org", {
      "\\.aem\\.page/": { existing: "en", replacement: "fr" },
      "does-not-match": { existing: "forms", replacement: "ignored" },
      "/fr/": { existing: "forms", replacement: "contact" }
    })).toBe("https://main--repo--org.aem.page/fr/en/contact");
    expect(buildURL(authorURL, "page", {}, "org", {
      ".*": { existing: "en.*", replacement: "ignored" }
    })).toBe("https://main--repo--org.aem.page/en/forms");
  });

  test.each([
    [null, "org", {}, "env_mappings"],
    [[], "org", {}, "env_mappings"],
    [{ "author.example.com": null }, "org", {}, "env_mappings"],
    [{}, "", {}, "org"],
    [{}, undefined, {}, "org"],
    [{}, "org", null, "url_rules"],
    [{}, "org", [], "url_rules"],
    [{}, "org", { ".*": {} }, "existing and replacement"],
    [{}, "org", { "[": { existing: "en", replacement: "fr" } }, "regular expression"]
  ])("rejects invalid configuration %#", (mappings, org, rules, message) => {
    expect(() => buildURL(authorURL, "page", mappings, org, rules)).toThrow(message);
  });

  test("rejects unsupported content paths", () => {
    expect(() => buildURL("https://author.example.com/content/x", "page", {}, "org", {}))
      .toThrow("/content/<x>/<repo>/...");
  });
});

describe("View menu clicks", () => {
  let connection;
  let subItems;
  let errorLog;

  beforeEach(async () => {
    connection = {
      host: { editorState: { get: jest.fn().mockResolvedValue({ location: authorURL }) } },
      configuration: { org: "org", env_mappings: "{}", url_rules: "{}" }
    };
    register.mockResolvedValue(connection);
    global.window = { open: jest.fn() };
    errorLog = jest.spyOn(console, "error").mockImplementation(() => {});
    ExtensionRegistration();
    const [button] = await register.mock.calls[register.mock.calls.length - 1][0].methods.headerMenu.getButtons();
    subItems = button.subItems;
  });

  afterEach(() => {
    errorLog.mockRestore();
    delete global.window;
    register.mockClear();
  });

  test.each([["Preview", 0, "page"], ["Live", 1, "live"]])(
    "%s opens the correct URL",
    async (label, index, tier) => {
      await subItems[index].onClick();
      expect(global.window.open).toHaveBeenCalledWith(`https://main--repo--org.aem.${tier}/en/forms`, "_blank");
      expect(errorLog).not.toHaveBeenCalled();
    }
  );

  test.each([
    ["env_mappings", undefined],
    ["env_mappings", "not JSON"],
    ["env_mappings", "null"],
    ["url_rules", undefined],
    ["url_rules", "not JSON"],
    ["url_rules", "[]"],
    ["url_rules", '{"[":{"existing":"en","replacement":"fr"}}'],
    ["org", ""]
  ])("logs invalid %s configuration without opening a tab (%s)", async (key, value) => {
    connection.configuration[key] = value;
    for (const item of subItems) {
      await expect(item.onClick()).resolves.toBeUndefined();
    }
    expect(global.window.open).not.toHaveBeenCalled();
    expect(errorLog).toHaveBeenCalledWith(expect.stringContaining("unable to open Preview page"), expect.any(Error));
    expect(errorLog).toHaveBeenCalledWith(expect.stringContaining("unable to open Live page"), expect.any(Error));
  });
});
