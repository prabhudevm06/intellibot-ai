import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters.").max(60, "Name is too long."),
  email: z.string().trim().toLowerCase().email("Enter a valid email address.").max(120),
  password: z.string().min(8, "Password must be at least 8 characters.").max(100, "Password is too long."),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address."),
  password: z.string().min(1, "Enter your password.").max(100),
});

export const chatSchema = z
  .object({
    conversationId: z.string().min(1, "conversationId is required."),
    message: z.string().trim().max(8000, "Message is too long (max 8000 characters).").optional(),
    regenerate: z.boolean().optional(),
    language: z.string().trim().max(100, "Language name is too long.").optional(),
    translateOnly: z.boolean().optional(),
    simpleAnswers: z.boolean().optional(),
    sourceOnly: z.boolean().optional(),
  })
  .refine((v) => v.regenerate || (v.message && v.message.length > 0), { message: "Message cannot be empty." })
  .refine((v) => !v.translateOnly || Boolean(v.language), { message: "Choose a target language to translate." });

export const renameSchema = z.object({
  title: z.string().trim().min(1, "Title cannot be empty.").max(80, "Title is too long."),
});
