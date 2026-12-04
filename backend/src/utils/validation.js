import { z } from "zod";

export const statuses = ["playing", "backlog", "completed", "platinum", "wishlist"];

export const registerSchema = z.object({
  username: z.string().trim().min(3).max(50).regex(/^[\w.-]+$/),
  email: z.string().email().max(255),
  password: z.string().min(8).max(128)
});

export const addGameSchema = z.object({
  rawg_id: z.number().int().positive(),
  status: z.enum(statuses).default("backlog"),
  owned_platform: z.string().max(50).nullable().optional()
});

export const updateGameSchema = z.object({
  status: z.enum(statuses).optional(),
  rating: z.number().int().min(0).max(10).optional(),
  play_time_hours: z.number().min(0).max(100000).optional(),
  owned_platform: z.string().max(50).nullable().optional()
}).refine((data) => Object.keys(data).length > 0, "Informe ao menos um campo para atualizar.");

export const loanSchema = z.object({
  rawg_id: z.number().int().positive(),
  borrower_name: z.string().trim().min(1).max(100),
  due_date: z.string().date().nullable().optional()
});

export const syncSchema = z.object({
  games: z.array(z.object({
    rawg_id: z.number().int().positive(),
    title: z.string().min(1).max(300),
    cover_url: z.string().url().max(1000).nullable().optional(),
    platforms: z.array(z.string()).max(20).default([]),
    status: z.enum(statuses).default("backlog"),
    rating: z.number().int().min(0).max(10).default(0),
    play_time_hours: z.number().min(0).max(100000).default(0),
    owned_platform: z.string().max(50).nullable().optional()
  })).max(2000)
});
