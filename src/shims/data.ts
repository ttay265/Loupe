// Data của EE2, cộng thêm vài món game đã có mà EE2 chưa cập nhật.
// Tìm trong data gốc trước, nên khi EE2 có rồi thì bản của họ được dùng.
import * as engine from "../../engine/src/assets/data";
import type { BaseType } from "../../engine/src/assets/data";

export * from "../../engine/src/assets/data";

const essence = (name: string, tradeTag: string): BaseType => ({
  name,
  refName: name,
  namespace: "ITEM",
  icon: "%NOT_FOUND%",
  tags: ["essence"],
  tradeTag,
  craftable: { category: "Currency" as NonNullable<BaseType["craftable"]>["category"] },
  w: 1,
  h: 1,
});
const EXTRA = [
  essence("Bloodbound Essence", "bloodbound-essence"),
  essence("Essence of the Sanguar", "essence-of-the-sanguar"),
];
const extra = (ns: BaseType["namespace"], name: string) => {
  const found = EXTRA.filter((i) => i.namespace === ns && i.refName === name);
  return found.length ? found : undefined;
};

export const ITEM_BY_REF: typeof engine.ITEM_BY_REF = (ns, name) => engine.ITEM_BY_REF(ns, name) ?? extra(ns, name);
export const ITEM_BY_TRANSLATED: typeof engine.ITEM_BY_TRANSLATED = (ns, name) =>
  engine.ITEM_BY_TRANSLATED(ns, name) ?? extra(ns, name);
