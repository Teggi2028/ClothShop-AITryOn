/** "Áo Sơ Mi Đen 001" → "ao-so-mi-den-001" — dùng làm đường dẫn (slug) và mã màu */
export function slugify(text: string) {
  return text
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/đ/gi, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}
