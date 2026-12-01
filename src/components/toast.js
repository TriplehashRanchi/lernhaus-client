"use client";

import { toast as sonner } from "sonner";
import { toastTone } from "@/lib/toast-look";

// The app's notifications: sonner's `toast`, with a success message coloured to match what happened
// ("Section deleted" is red, "Link copied" blue, and so on). Errors and warnings get their colour
// from their type. Import this instead of "sonner".
function success(message, options) {
  return sonner.success(message, { className: `tone-${toastTone(message)}`, ...options });
}

export const toast = Object.assign((...args) => sonner(...args), sonner, { success });
