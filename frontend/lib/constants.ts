import { User } from "@/types";

// User credentials interface
export interface UserCredentials {
  user: User;
  email: string;
  password: string;
}

// Seed users with credentials for login
export const SEED_USERS: User[] = [
  {
    id: "1",
    name: "Nick Fury",
    role: "ADMIN",
    country: "INDIA", // Global access, country doesn't matter
  },
  {
    id: "2",
    name: "Captain Marvel",
    role: "MANAGER",
    country: "INDIA",
  },
  {
    id: "3",
    name: "Captain America",
    role: "MANAGER",
    country: "AMERICA",
  },
  {
    id: "4",
    name: "Thanos",
    role: "MEMBER",
    country: "INDIA",
  },
  {
    id: "5",
    name: "Thor",
    role: "MEMBER",
    country: "INDIA",
  },
  {
    id: "6",
    name: "Travis",
    role: "MEMBER",
    country: "AMERICA",
  },
];

// User credentials for login (all passwords are: password123)
export const USER_CREDENTIALS: UserCredentials[] = [
  {
    user: SEED_USERS[0],
    email: "nick.fury@example.com",
    password: "password123",
  },
  {
    user: SEED_USERS[1],
    email: "captain.marvel@example.com",
    password: "password123",
  },
  {
    user: SEED_USERS[2],
    email: "captain.america@example.com",
    password: "password123",
  },
  {
    user: SEED_USERS[3],
    email: "thanos@example.com",
    password: "password123",
  },
  {
    user: SEED_USERS[4],
    email: "thor@example.com",
    password: "password123",
  },
  {
    user: SEED_USERS[5],
    email: "travis@example.com",
    password: "password123",
  },
];

// Mock API base URL (replace with actual backend URL)
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:3000/api";
