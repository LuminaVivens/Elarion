import { z } from 'zod';

export const credentialsSchema = z.object({
  username: z
    .string()
    .trim()
    .min(3, 'Nazwa musi mieć co najmniej 3 znaki.')
    .max(20, 'Nazwa może mieć najwyżej 20 znaków.')
    .regex(/^[a-zA-Z0-9_]+$/, 'Użyj liter, cyfr lub znaku podkreślenia.'),
  displayName: z.string().trim().min(2).max(30).optional(),
  password: z
    .string()
    .min(8, 'Hasło musi mieć co najmniej 8 znaków.')
    .max(72, 'Hasło może mieć najwyżej 72 znaki.'),
});

export const loginSchema = credentialsSchema.pick({ username: true, password: true });

const version = z.number().int().nonnegative();

export const actionSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('place'), version, moduleId: z.string().max(60), x: z.number().int(), y: z.number().int() }),
  z.object({ type: z.literal('upgrade'), version, uid: z.string().max(100) }),
  z.object({ type: z.literal('move'), version, uid: z.string().max(100), x: z.number().int(), y: z.number().int() }),
  z.object({ type: z.literal('remove'), version, uid: z.string().max(100) }),
  z.object({ type: z.literal('unlock'), version, px: z.number().int(), py: z.number().int() }),
  z.object({ type: z.literal('claim'), version, questId: z.string().max(80) }),
  z.object({ type: z.literal('start_expedition'), version }),
  z.object({ type: z.literal('complete_expedition'), version }),
  z.object({ type: z.literal('reset'), version }),
]);
