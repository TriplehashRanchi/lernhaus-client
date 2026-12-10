// Every customer this codebase can be deployed as. A deployment picks one with NEXT_PUBLIC_CUSTOMER.
// Imported statically so the bundler includes them.
import academypilot from "./academypilot/brand.js";
import astrohealer from "./astrohealer/brand.js";

export const CUSTOMERS = { academypilot, astrohealer };
