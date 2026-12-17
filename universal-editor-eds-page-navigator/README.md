# Edge Delivery Services Page Navigator

### Documentation

See the [UI Extensibility Documentation](https://developer.adobe.com/uix/docs)
and [Universal Editor Extension Points](https://developer.adobe.com/uix/docs/services/aem-universal-editor/)
for details on enabling extensions.

## Functionality

This example adds a **View** menu to Universal Editor with **Preview** and
**Live** actions. Each action opens the current page on Edge Delivery Services
in a new tab: Preview uses `.aem.page`, and Live uses `.aem.live`.

![Universal Editor View menu with Preview and Live actions](./docs/page-navigator.png)

### Features

- **Preview and Live Navigation**: Open the current page on the corresponding EDS tier.
- **Environment Mapping**: Select a repository suffix based on the author host.
- **Branch Selection**: Preserve the `ref` query parameter, defaulting to `main`.
- **URL Rules**: Apply configurable string replacements to generated URLs.

See [ExtensionRegistration.js](./src/universal-editor-ui-1/web-src/src/components/ExtensionRegistration.js)
for the implementation.

### How to use

- Enable the extension in Universal Editor and supply the [extension configuration](#extension-configuration).
- Open a page whose content URL follows `/content/<x>/<repo>/...`.
- Select **View > Preview** or **View > Live** to open the EDS page in a new tab.

## Setup

From this example directory:

- Run `npm install`.
- Run `aio app use` to select your App Builder workspace.
- Populate `.env` as shown [below](#env). Do not commit this file or credentials.

## Local Dev

- Run `aio app run` to start your local development server.
- The app runs on `localhost:9080` by default.
- Enable the local extension in Universal Editor and use the **View** menu.

## Test & Coverage

- Run `npm test -- --runInBand` for the URL generation and click-handler tests.
- Run `npm test -- --runInBand --coverage` to collect coverage.

## Deploy & Cleanup

- `aio app deploy` builds and deploys the extension.
- `aio app undeploy` undeploys it.

## Config

### `.env`

Generate this file using `aio app use`, then add:

```bash
UNIVERSAL_EDITOR_URL=https://universal-editor-service.experiencecloud.live
```

```bash
# This file must not be committed to source control.

# Adobe I/O Runtime credentials supplied by your workspace:
# AIO_RUNTIME_AUTH=
# AIO_RUNTIME_NAMESPACE=
```

### `app.config.yaml`

The main configuration file includes
[ext.config.yaml](./src/universal-editor-ui-1/ext.config.yaml), which declares
the Universal Editor web extension and its post-deployment hook.
See the [App Builder configuration documentation](https://developer.adobe.com/app-builder/docs/guides/appbuilder-configuration/#appconfigyaml).

### Extension configuration

Set these values in the extension configuration exposed through
`guestConnection.configuration`, not in `.env`.

| Key | Type | Description |
| --- | --- | --- |
| `org` | String | Edge Delivery Services organization used in the generated hostname. Required and non-empty. |
| `env_mappings` | JSON-encoded object | Maps author hosts (including a port, if present) to repository environment suffixes, such as `"-stage"`. Use `""` for no suffix. Unmapped hosts also use no suffix. |
| `url_rules` | JSON-encoded object | Maps regex patterns to objects with string `existing` and `replacement` properties. Use `"{}"` if no rewrites are needed. |

The configuration example from the PR description, with decoded JSON objects:

```json
{
  "org": "example-org",
  "env_mappings": {
    "author-p****-e****.adobeaemcloud.com": "-dev",
    "author-p***-e****.adobeaemcloud.com": "-qa"
  },
  "url_rules": {
    "\\/scaffold(?:\\/|$)": {
      "existing": "/scaffold/",
      "replacement": "/"
    }
  }
}
```

Replace the masked hosts with actual author hosts. When supplying these values
to the extension, serialize `env_mappings` and `url_rules` as JSON strings:

```json
{
  "org": "example-org",
  "env_mappings": "{\"author-p****-e****.adobeaemcloud.com\":\"-dev\",\"author-p***-e****.adobeaemcloud.com\":\"-qa\"}",
  "url_rules": "{\"\\\\/scaffold(?:\\\\/|$)\":{\"existing\":\"/scaffold/\",\"replacement\":\"/\"}}"
}
```

#### Content path layout

The content URL must use `/content/<x>/<repo>/...`. The repository name is
taken from the **third non-empty path segment**; the first two segments are
discarded. The remaining path becomes the EDS page path, with the final file
extension removed. A root page such as `/content/x/repo.html` becomes `/` on
the `repo` hostname.

The generated URL, before rules, is:

```text
https://<ref>--<repo><environment suffix>--<org>.aem.<page or live>/<page path>
```

The `ref` query parameter selects the branch; it defaults to `main`.
For example, with `org` set to `example-org` and no environment suffix,
`https://author.example.com/content/x/repo/en/forms.html?ref=main`
opens `https://main--repo--example-org.aem.page/en/forms` in Preview.

#### URL rules

Rules are evaluated in object-entry order against the current generated URL.
The **regex key only decides whether a rule applies**. For a matching rule,
`existing` -> `replacement` uses JavaScript's plain-string `replace`, replacing
only the **first occurrence**; `existing` is not a regex. Later rules see the
result of earlier rules.

The PR example's rule matches a `/scaffold` path segment and replaces the
first literal `/scaffold/` with `/`. For example,
`https://main--repo--example-org.aem.page/scaffold/en/forms` becomes
`https://main--repo--example-org.aem.page/en/forms`.
A URL ending in `/scaffold` matches the regex but remains unchanged because
it does not contain the literal `/scaffold/`.

Missing configuration, malformed JSON, invalid object shapes, invalid regex
patterns, and unsupported content paths are logged to the browser console
with an EDS page navigator error message; no tab is opened on failure.
