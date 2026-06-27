import bcrypt from 'bcrypt';
import { v4 as uuidv4 } from 'uuid';
import { User, getUserByEmail, getUsers, saveUsers } from './storage';

export async function registerUser(
  email: string,
  password: string,
  role: User['role'],
  name: string
): Promise<{ success: boolean; user?: User; error?: string }> {
  const existingUser = getUserByEmail(email);
  if (existingUser) {
    return { success: false, error: 'User already exists' };
  }

  const hashedPassword = await bcrypt.hash(password, 10);
  const user: User = {
    id: uuidv4(),
    email,
    password: hashedPassword,
    role,
    name,
    createdAt: new Date().toISOString(),
  };

  const users = getUsers();
  users.push(user);
  saveUsers(users);

  return { success: true, user };
}

export async function loginUser(
  email: string,
  password: string
): Promise<{ success: boolean; user?: User; error?: string }> {
  const user = getUserByEmail(email);
  if (!user) {
    return { success: false, error: 'Invalid credentials' };
  }

  const isValid = await bcrypt.compare(password, user.password);
  if (!isValid) {
    return { success: false, error: 'Invalid credentials' };
  }

  return { success: true, user };
}