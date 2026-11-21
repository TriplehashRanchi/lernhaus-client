import { afterAll, beforeEach, describe, expect, it } from "vitest";
import { db } from "@/lib/db";
import { MAX_ATTACHMENT_BYTES, attachmentContentType, checkAttachment, displayName } from "@/lib/lesson-attachments";
import { resetDb, makeCreator } from "../helpers/factory.js";

beforeEach(() => resetDb());
afterAll(() => db.$disconnect());

describe("lesson attachment rules", () => {
  it("allows documents, archives, images and audio", () => {
    for (const name of ["workbook.pdf", "Notes.DOCX", "data.xlsx", "slides.pptx", "project.zip", "photo.jpeg", "song.mp3"]) {
      expect(checkAttachment({ name, size: 1024 })).toBeNull();
    }
  });

  it("refuses anything a browser could run or a computer could execute", () => {
    for (const name of ["page.html", "image.svg", "script.js", "setup.exe", "run.bat", "app.apk", "noextension", "archive.zip.exe"]) {
      expect(checkAttachment({ name, size: 1024 })).toMatch(/not allowed/);
    }
  });

  it("refuses empty and oversized files", () => {
    expect(checkAttachment({ name: "a.pdf", size: 0 })).toMatch(/empty/);
    expect(checkAttachment({ name: "a.pdf", size: MAX_ATTACHMENT_BYTES + 1 })).toMatch(/too large/);
    expect(checkAttachment({ name: "a.pdf", size: MAX_ATTACHMENT_BYTES })).toBeNull();
  });

  it("stores a file under the type its extension says, not the one the browser claims", () => {
    expect(attachmentContentType("book.EPUB")).toBe("application/epub+zip");
    expect(attachmentContentType("x.pdf")).toBe("application/pdf");
  });

  it("cleans the name students see", () => {
    expect(displayName("C:\\fakepath\\My Workbook.pdf")).toBe("My Workbook.pdf");
    expect(displayName("../../etc/passwd.txt")).toBe("passwd.txt");
    expect(displayName("")).toBe("file");
  });
});

describe("lesson attachments in the database", () => {
  it("go away with their lesson", async () => {
    const { creator } = await makeCreator();
    const course = await db.course.create({ data: { creatorId: creator.id, slug: "att-course", title: "Att", status: "PUBLISHED" } });
    const mod = await db.module.create({ data: { courseId: course.id, title: "S", position: 0 } });
    const lesson = await db.lesson.create({ data: { moduleId: mod.id, title: "L", position: 0, type: "TEXT" } });
    await db.lessonAttachment.createMany({
      data: [
        { lessonId: lesson.id, name: "a.pdf", filePath: "u/c/l/att-1-a.pdf", fileSize: 10, fileMime: "application/pdf", position: 0 },
        { lessonId: lesson.id, name: "b.zip", filePath: "u/c/l/att-2-b.zip", fileSize: 20, fileMime: "application/zip", position: 1 },
      ],
    });
    expect(await db.lessonAttachment.count()).toBe(2);

    await db.lesson.delete({ where: { id: lesson.id } });

    expect(await db.lessonAttachment.count()).toBe(0);
  });
});
