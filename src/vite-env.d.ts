/// <reference types="vite/client" />

interface CncDesktopBridge {
  isDesktop: boolean;
  platform: string;
  version: string;
}

declare global {
  interface Window {
    cncDesktop?: CncDesktopBridge;
  }
}

export {};
