import fs from "node:fs";
import path from "node:path";

// Which brand file a build uses: customers/<NEXT_PUBLIC_CUSTOMER>/brand.js. next.config.mjs aliases
// "@customer-brand" to it, so a deployment's pages carry only its own customer, never the others.
// An unknown or misspelled name stops the build.
export function customerBrandPath(id) {
  const name = id || "academypilot";
  const file = `./customers/${name}/brand.js`;
  if (!/^[a-z0-9-]+$/.test(name) || !fs.existsSync(path.join(process.cwd(), file))) throw new Error(`Unknown customer: ${name}`);
  return file;
}
