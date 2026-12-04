import { PreviewBar } from "@/components/courses/preview-bar";

// The creator's "View as student" pages: the student screens under a thin "Student preview" bar.
export default function PreviewLayout({ children }) {
  return (
    <div className="flex min-h-screen flex-col bg-surface">
      <PreviewBar />
      {children}
    </div>
  );
}
