import type { z } from "zod";
import type { askResponseSchema } from "./schemas";

export type AskResponse = z.infer<typeof askResponseSchema>;
