import { describe, expect, it } from "vitest";
import {
  findFabric,
  findPartitionModel,
  findWood,
  isMadeToOrder,
  partitionCartColor,
  partitionModelHref,
  partitionPhotos,
  productPhotos,
  partitionQuoteOptions,
  roomFit,
} from "./partition-desk";

const x2 = findPartitionModel("DP2820", "x2")!;
const walnut = findWood("walnut");
const slate = findFabric("slate");

describe("partition desk series", () => {
  it("only opens the cross layout on the DP2820 page", () => {
    expect(x2.id).toBe("DP2820-X2");
    expect(findPartitionModel("DP1420", "x2")?.id).toBe("DP1420");
    expect(findPartitionModel("DP2820", null)?.id).toBe("DP2820");
    expect(findPartitionModel("K26", "x2")).toBeUndefined();
  });

  it("falls back to the first finish for unknown ids", () => {
    expect(findWood("nope").id).toBe("oak");
    expect(findFabric(null).id).toBe("beige");
  });

  it("quotes DP2820-X2 as real DP2820 units", () => {
    expect(x2.orderSku).toBe("DP2820");
    expect(partitionQuoteOptions(x2, walnut, slate, 3)).toBe(
      "รุ่น DP2820-X2 จำนวน 3 ชุด (= DP2820 6 ชุด วางแบบตัว +), สีท็อป: Walnut, สีผ้าพาร์ทิชั่น: Slate Gray (สั่งทำ 25-30 วัน)"
    );
  });

  it("gives each layout and finish its own cart line label", () => {
    const double = findPartitionModel("DP2820", null)!;
    const labels = [
      partitionCartColor(double, walnut, slate),
      partitionCartColor(x2, walnut, slate),
      partitionCartColor(double, findWood("oak"), slate),
    ].map((c) => c.label_th);
    expect(new Set(labels).size).toBe(3);
  });

  it("shows each model its own photos, and new uploads on their own product", () => {
    const single = findPartitionModel("DP1420", null)!;
    const double = findPartitionModel("DP2820", null)!;
    const all = [single, double, x2].flatMap((m) => partitionPhotos(m, { images: [] }));
    expect(all).toHaveLength(7);
    expect(new Set(all).size).toBe(7);
    expect(partitionPhotos(double, { images: ["/new.jpg"] })[0]).toBe("/new.jpg");
    expect(partitionPhotos(x2, { images: ["/new.jpg"] })).not.toContain("/new.jpg");
    expect(productPhotos({ sku: "DP2820", images: [] })).toEqual(partitionPhotos(double, { images: [] }));
    expect(productPhotos({ sku: "K26", images: ["/a.jpg"] })).toEqual(["/a.jpg"]);
  });

  it("is made to order unless both finishes are the stocked ones", () => {
    expect(isMadeToOrder(findWood("oak"), findFabric("beige"))).toBe(false);
    expect(isMadeToOrder(findWood("oak"), slate)).toBe(true);
    expect(isMadeToOrder(walnut, findFabric("beige"))).toBe(true);
    expect(partitionCartColor(x2, findWood("oak"), findFabric("beige")).label_th).not.toContain("สั่งทำ");
    expect(partitionCartColor(x2, walnut, slate).label_th).toContain("สั่งทำ 25-30 วัน");
  });

  it("keeps finishes in links and computes room sizes", () => {
    expect(partitionModelHref(x2, walnut, slate, true)).toBe(
      "/product/DP2820?top=walnut&fabric=slate&view=blueprint&layout=x2"
    );
    expect(partitionModelHref(x2, walnut, slate, false)).toBe("/product/DP2820?top=walnut&fabric=slate&layout=x2");
    expect(roomFit(findPartitionModel("DP2820", null)!)).toEqual({ minW: 4620, minD: 3220, comfortW: 5220, comfortD: 3820 });
  });
});
