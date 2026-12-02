/// <reference types="vite/client" />
declare module "*.png" { const src: string; export default src; }
declare module "virtual:session-icons" { const icons: Record<string, any>; export default icons; }
