import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactCompiler: true,
  output: "standalone",
  allowedDevOrigins: ["192.168.56.1", "governance-memorabilia-blue-heel.trycloudflare.com", "carrier-suburban-coordination-fred.trycloudflare.com"],
  experimental: {
    // The proxy (proxy.ts) buffers request bodies; default cap is 10MB.
    // Pitch-deck attachments (base64 in the inbound-email webhook) can be large,
    // so raise the limit. SendGrid Inbound Parse allows ~30MB messages.
    proxyClientMaxBodySize: "50mb",
  },
};

export default nextConfig;
