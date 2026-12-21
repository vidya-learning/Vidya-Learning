import { z } from "zod";

export const ANNOUNCEMENT_AUDIENCES = ["all", "students", "faculty"] as const;
export const ANNOUNCEMENT_CATEGORIES = [
  "general",
  "exam",
  "holiday",
  "fees",
  "attendance",
  "result",
] as const;

export const createAnnouncementSchema = z.object({
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(160),
  body: z.string().trim().min(3, "Message must be at least 3 characters").max(5000),
  audience: z.enum(ANNOUNCEMENT_AUDIENCES).default("all"),
  category: z.enum(ANNOUNCEMENT_CATEGORIES).default("general"),
  classId: z.string().trim().min(1).max(120).optional().or(z.literal("")),
  pinned: z.boolean().optional().default(false),
});
export type CreateAnnouncementInput = z.infer<typeof createAnnouncementSchema>;

export const announcementListQuerySchema = z.object({
  category: z.enum(ANNOUNCEMENT_CATEGORIES).optional(),
});
export type AnnouncementListQuery = z.infer<typeof announcementListQuerySchema>;
