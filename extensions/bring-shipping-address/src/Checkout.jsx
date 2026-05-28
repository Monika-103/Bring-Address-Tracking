import {
  useApi,
  useApplyAttributeChange
} from "@shopify/ui-extensions/checkout/preact";

let subscribed = false;
let lastSaved = "__init__";

export default function SavePickupPoint() {
  const api = useApi();
  const applyAttribute = useApplyAttributeChange();

  async function saveSelected(groups) {
    const group = groups?.[0];
    const selectedHandle = group?.selectedDeliveryOption?.handle;
    const selected = group?.deliveryOptions?.find(
      (o) => o.handle === selectedHandle
    );

    if (!selected) return;

    const title = String(selected.title || "Unknown");
    const description = String(selected.description || "N/A");
    const isBring = title.toLowerCase().includes("bring");
    const key = isBring ? title : "__cleared__";

    if (lastSaved === key) return;
    lastSaved = key;

    if (!isBring) {
      await applyAttribute({
        type: "updateAttribute",
        key: "pickup_point_name",
        value: ""
      });
      await applyAttribute({
        type: "updateAttribute",
        key: "pickup_point_address",
        value: ""
      });
      return;
    }

    await applyAttribute({
      type: "updateAttribute",
      key: "pickup_point_name",
      value: title
    });
    await applyAttribute({
      type: "updateAttribute",
      key: "pickup_point_address",
      value: description
    });
  }

  if (!subscribed) {
    subscribed = true;
    saveSelected(api.deliveryGroups?.current ?? []);
    api.deliveryGroups?.subscribe((groups) => saveSelected(groups));
  }

  return null;
}
