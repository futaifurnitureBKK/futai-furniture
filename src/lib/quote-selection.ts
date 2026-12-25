type Translate = (th: string, en: string, zh: string) => string;
type Label = { label_th: string; label_en: string; label_zh: string };

export interface ProductSelection {
  color?: Label;
  seats?: number;
  orientation?: Label;
  size?: string;
}

// One line naming the options picked on a product page, or "" when the product
// has none (or the customer has not picked any).
export function describeSelection({ color, seats, orientation, size }: ProductSelection, t: Translate): string {
  const label = (l: Label) => t(l.label_th, l.label_en, l.label_zh);
  return [
    color && `${t("สี", "Color", "颜色")}: ${label(color)}`,
    seats && `${t("จำนวนที่นั่ง", "Seats", "座位数")}: ${seats}`,
    orientation && `${t("ด้าน", "Side", "朝向")}: ${label(orientation)}`,
    size && `${t("ขนาด", "Dimensions", "尺寸")}: ${size}`,
  ]
    .filter(Boolean)
    .join(", ");
}
