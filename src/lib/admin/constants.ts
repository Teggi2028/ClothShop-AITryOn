// Tách riêng để proxy.ts dùng được mà không kéo theo database/Prisma (proxy nên nhẹ, chạy trước mọi trang).
export const SESSION_COOKIE = "aura_admin";
