-- A WhatsApp template can carry one file above its text: an image, a PDF or a video.
--   headerType: IMAGE, DOCUMENT or VIDEO (empty: no attachment)
--   headerUrl: where the file is served from (our public file storage)
--   headerName: the file's own name, shown with a PDF
ALTER TABLE "WhatsappTemplate"
  ADD COLUMN "headerType" TEXT,
  ADD COLUMN "headerUrl" TEXT,
  ADD COLUMN "headerName" TEXT;
