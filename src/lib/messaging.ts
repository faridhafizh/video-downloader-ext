import type { ExtensionMessage, ExtensionMessageResponse } from "../shared/types";

/** Send a typed message to the background service worker. */
export async function sendMessage(message: ExtensionMessage): Promise<ExtensionMessageResponse> {
  const response: unknown = await chrome.runtime.sendMessage(message);
  if (response && typeof response === "object" && "success" in response) {
    return response as ExtensionMessageResponse;
  }
  return { success: true };
}
