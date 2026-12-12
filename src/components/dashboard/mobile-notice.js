"use client";

import { useState, useSyncExternalStore } from "react";
import { Monitor } from "lucide-react";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

const SEEN_KEY = "dashboard-desktop-notice-seen";
const subscribe = () => () => {};
// True on a phone until "Continue" has been pressed once in this tab. The server never shows it.
const wanted = () => window.matchMedia("(max-width: 767px)").matches && !sessionStorage.getItem(SEEN_KEY);

// Told to a coach who opens the dashboard on a phone: it works best on a computer.
export function MobileNotice() {
  const show = useSyncExternalStore(subscribe, wanted, () => false);
  const [closed, setClosed] = useState(false);
  const router = useRouter();

  function proceed() {
    sessionStorage.setItem(SEEN_KEY, "1");
    setClosed(true);
  }

  function goBack() {
    if (window.history.length > 1) window.history.back();
    else router.push("/");
  }

  return (
    // Stays until one of the two buttons is pressed.
    <Dialog open={show && !closed} onOpenChange={() => {}}>
      <DialogContent showCloseButton={false} className="gap-3 p-6 text-center">
        <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-brand-50 text-brand-600">
          <Monitor className="h-7 w-7" aria-hidden />
        </span>
        <DialogTitle className="text-lg font-semibold">Best viewed on desktop</DialogTitle>
        <DialogDescription className="text-sm text-muted-foreground">For a better experience, open your dashboard on a desktop or laptop.</DialogDescription>
        <div className="mt-2 grid grid-cols-2 gap-3">
          <Button type="button" variant="outline" className="h-11 font-semibold" onClick={goBack}>
            Go back
          </Button>
          <Button type="button" className="h-11 font-semibold" onClick={proceed}>
            Continue
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
}
