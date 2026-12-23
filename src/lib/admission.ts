import { z } from "zod";
export const admissionSchema = z.object({
  division: z.enum(["chess", "education"]),
  name: z.string().trim().min(2).max(100),
  dob: z.iso
    .date()
    .refine(
      (v) => v <= new Date().toISOString().slice(0, 10),
      "Date cannot be in the future",
    ),
  school: z.string().trim().min(1).max(150),
  grade: z.string().trim().min(1).max(40),
  guardian: z.string().trim().min(2).max(100),
  relationship: z.string().trim().min(1).max(60),
  phone: z
    .string()
    .trim()
    .regex(/^\+?[0-9 ()-]{9,20}$/, "Enter a valid contact number"),
  email: z.union([z.email(), z.literal("")]),
  town: z.string().trim().min(2).max(100),
  interest: z.string().trim().min(2).max(150),
  preferredTime: z.string().trim().max(100),
  notes: z.string().trim().max(1000),
  consent: z.literal(true),
  website: z.literal(""),
});
