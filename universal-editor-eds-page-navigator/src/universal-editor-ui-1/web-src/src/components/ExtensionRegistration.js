/*
 * <license header>
 */

import React from "react";
import { register } from "@adobe/uix-guest";
import { Text } from "@adobe/react-spectrum";

function ExtensionRegistration() {

  const init = async () => {
    const openPage = async (tier) => {
      try {
        const editorState = await guestConnection.host.editorState.get();
        const config = await guestConnection.configuration;
        const url = buildURL(
          editorState.location,
          tier,
          JSON.parse(config['env_mappings']),
          config['org'],
          JSON.parse(config['url_rules'])
        );
        window.open(url, "_blank");
      } catch (error) {
        console.error(`EDS page navigator: unable to open ${tier === 'page' ? 'Preview' : 'Live'} page. Check the content URL and org, env_mappings, and url_rules configuration.`, error);
      }
    };

    const guestConnection = await register({
      id: "com.adobe.ue.extension.preview",
      methods: {
        headerMenu: {
          async getButtons() {
            return [
              {
                id: "com.adobe.ue.extension.preview.menu",
                label: "View",
                icon: 'Visibility',
                subItems: [
                  {
                    id: 'preview',
                    label: 'Preview',
                    onClick: () => openPage('page'),
                  },
                  {
                    id: 'live',
                    label: 'Live',
                    onClick: () => openPage('live'),
                  },
                ],
              },
            ];
          },
        },
      },
    });
  };
  init().catch(console.error);
  return <Text>IFrame for integration with Host (AEM)...</Text>;
}

export function buildURL(authorURL, tier, environmentMappings, org, rules) {
  if (typeof org !== "string" || !org.trim()) {
    throw new Error("org must be a non-empty string");
  }
  if (!environmentMappings || typeof environmentMappings !== "object" || Array.isArray(environmentMappings) ||
      Object.values(environmentMappings).some(value => typeof value !== "string")) {
    throw new Error("env_mappings must be a JSON object with string values");
  }
  if (!rules || typeof rules !== "object" || Array.isArray(rules)) {
    throw new Error("url_rules must be a JSON object");
  }

  const url = new URL(authorURL);
  const ref = url.searchParams.get("ref") || "main";
  const tokens = url.pathname.split("/").filter(Boolean);
  const environmentId = environmentMappings[url.host] ?? '';

  let [, , repo, ...pathTokens] = tokens;
  if (tokens[0] !== "content" || !repo) {
    throw new Error("Content URL must use /content/<x>/<repo>/...");
  }

  if (pathTokens.length) {
    pathTokens[pathTokens.length - 1] =
      pathTokens[pathTokens.length - 1].replace(/\.[^/.]+$/, "");
  } else {
    repo = repo.replace(/\.[^/.]+$/, "");
  }

  return applyUrlRules(`https://${ref}--${repo}${environmentId}--${org}.aem.${tier}/${pathTokens.join("/")}`, rules);
}

function applyUrlRules(url, rules) {
    for (const [pattern, rule] of Object.entries(rules)) {
        if (!rule || typeof rule.existing !== "string" || typeof rule.replacement !== "string") {
            throw new Error(`url_rules entry "${pattern}" must contain existing and replacement strings`);
        }
        const regex = new RegExp(pattern);

        if (regex.test(url)) {
            url = url.replace(rule.existing, rule.replacement);
        }
    }

    return url;
}

export default ExtensionRegistration;
