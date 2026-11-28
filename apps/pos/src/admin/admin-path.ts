/** Whether an address belongs to the back office rather than the till (ARCH §7.1). */
export const isAdminPath = (path: string) => /^\/admin(\/|$)/i.test(path);
