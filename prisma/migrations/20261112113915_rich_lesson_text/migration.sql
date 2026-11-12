-- Lesson text is now sanitized HTML from the rich-text editor instead of Markdown.
-- Renamed (not dropped) so no data is lost. The column was already TEXT.
ALTER TABLE "Lesson" RENAME COLUMN "contentMd" TO "contentHtml";
