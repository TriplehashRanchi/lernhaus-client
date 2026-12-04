import { Suspense } from "react";
import { connection } from "next/server";
import { requireCreator } from "@/lib/auth";
import { EditorRouteSkeleton } from "@/components/skeletons/route/editor-route";

// Full-page editors (offers, later courses) have no dashboard top bar or sidebar,
// but they still require a signed-in creator.
async function Gate({ children }) {
  await connection();
  await requireCreator("/dashboard");
  return children;
}

function Fallback() {
  return <EditorRouteSkeleton />;
}

export default function EditorLayout({ children }) {
  return (
    <Suspense fallback={<Fallback />}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
