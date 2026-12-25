import { describe, expect, it } from "vitest";
import { describeSelection } from "./quote-selection";

const thai = (th: string) => th;
const english = (_th: string, en: string) => en;
const red = { label_th: "แดง", label_en: "Red", label_zh: "红" };
const left = { label_th: "ซ้าย", label_en: "Left", label_zh: "左" };

describe("describeSelection", () => {
  it("lists every picked option", () => {
    expect(describeSelection({ color: red, seats: 6, orientation: left, size: "2400x1200x750 mm" }, thai)).toBe(
      "สี: แดง, จำนวนที่นั่ง: 6, ด้าน: ซ้าย, ขนาด: 2400x1200x750 mm"
    );
  });

  it("leaves out what was not picked", () => {
    expect(describeSelection({ seats: 2 }, english)).toBe("Seats: 2");
    expect(describeSelection({}, thai)).toBe("");
  });
});
