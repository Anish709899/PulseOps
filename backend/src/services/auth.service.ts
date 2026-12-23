import bcrypt from 'bcryptjs';
import { prisma } from '../config/prisma';
import { signToken } from '../middleware/auth';
import { AppError } from '../utils/AppError';
import { createStatusSlug } from '../utils/slug';

export async function registerUser(input: { name: string; email: string; password: string }) {
  const existing = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
  if (existing) {
    throw new AppError('Email is already registered', 409);
  }

  const passwordHash = await bcrypt.hash(input.password, 12);
  const statusSlug = createStatusSlug(input.name);

  const user = await prisma.user.create({
    data: {
      name: input.name,
      email: input.email.toLowerCase(),
      passwordHash,
      statusSlug,
    },
    select: {
      id: true,
      name: true,
      email: true,
      statusSlug: true,
      createdAt: true,
    },
  });

  const token = signToken({ userId: user.id, email: user.email });
  return { user, token };
}

export async function loginUser(input: { email: string; password: string }) {
  const user = await prisma.user.findUnique({ where: { email: input.email.toLowerCase() } });
  if (!user) {
    throw new AppError('Invalid email or password', 401);
  }

  const valid = await bcrypt.compare(input.password, user.passwordHash);
  if (!valid) {
    throw new AppError('Invalid email or password', 401);
  }

  const token = signToken({ userId: user.id, email: user.email });
  return {
    user: {
      id: user.id,
      name: user.name,
      email: user.email,
      statusSlug: user.statusSlug,
      createdAt: user.createdAt,
    },
    token,
  };
}

export async function getUserById(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      name: true,
      email: true,
      statusSlug: true,
      createdAt: true,
      updatedAt: true,
    },
  });

  if (!user) {
    throw new AppError('User not found', 404);
  }

  return user;
}
