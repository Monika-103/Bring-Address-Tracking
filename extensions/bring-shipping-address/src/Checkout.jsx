import {
  useApi,
  useApplyAttributeChange
} from "@shopify/ui-extensions/checkout/preact";

const MAX_ATTEMPTS = 3;
const RETRY_DELAY_MS = 500;

let subscribed = false;

// What the attributes should be for the buyer's latest selection (null = remove).
let desired = null;
// What Shopify has confirmed so far. A missing key means "unknown, write it".
const saved = {};
let syncing = false;

export default function SavePickupPoint() {
  const api = useApi();
  const applyAttribute = useApplyAttributeChange();
  console.log("🚚 extension intialized");

  async function writeAttribute(key, value) {
    try {
      const result = await applyAttribute(
        value === null
          ? { type: "removeAttribute", key }
          : { type: "updateAttribute", key, value }
      );
      if (result.type === "success") {
        saved[key] = value;
        return true;
      }
      console.error(`Could not save ${key}:`, result.message);
    } catch (error) {
      console.error(`Could not save ${key}:`, error);
    }
    // The outcome is unknown, so make sure this key is written again.
    delete saved[key];
    return false;
  }

  // Writes one attribute at a time and re-reads `desired` before each write, so
  // a slow save for an earlier option can't overwrite the latest selection.
  async function syncAttributes() {
    if (syncing) return;
    syncing = true;

    try {
      let failures = 0;
      while (failures < MAX_ATTEMPTS) {
        const key = Object.keys(desired).find((k) => saved[k] !== desired[k]);
        if (!key) return;

        if (!(await writeAttribute(key, desired[key]))) {
          failures += 1;
          await new Promise((resolve) => setTimeout(resolve, RETRY_DELAY_MS));
        }
      }
    } finally {
      syncing = false;
    }
  }

  function saveSelected(groups) {
    const group = groups?.[0];
    const selectedHandle = group?.selectedDeliveryOption?.handle;
    const selected = group?.deliveryOptions?.find(
      (o) => o.handle === selectedHandle
    );

    console.log("🚚 saveSelected fired");
    console.log("Delivery groups:", groups);
    console.log(
      "ALL shipping options:",
      (groups ?? []).flatMap((g) => g?.deliveryOptions ?? [])
    );
    console.log("Selected handle:", selectedHandle);
    console.log("Available options:", group?.deliveryOptions);
    console.log("Selected option:", selected);

    // Delivery groups haven't loaded yet.
    if (!group) return;

    // With no selection, fall through and clear any earlier pickup point.
    const title = String(selected?.title || "Unknown");
    const description = String(selected?.description || "N/A");
    const isBring = title.toLowerCase().includes("bring");

    console.log("Title:", title, "| Description:", description, "| isBring:", isBring);

    desired = {
      pickup_point_name: isBring ? title : null,
      pickup_point_address: isBring ? description : null
    };
    syncAttributes();
  }

  if (!subscribed) {
    subscribed = true;
    console.log("✅ Bring extension loaded, subscribing to deliveryGroups");
    saveSelected(api.deliveryGroups?.current ?? []);
    api.deliveryGroups?.subscribe((groups) => saveSelected(groups));
  }

  return null;
}
