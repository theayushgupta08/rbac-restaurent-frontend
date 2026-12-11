import { Injectable } from '@nestjs/common';
// import { PrismaService } from '../../common/prisma/prisma.service';
import { User } from '@prisma/client';
import { staticUsersWithPassword, staticUsers } from '../../common/data/static-data';

type UserWithoutPassword = Omit<User, 'password'>;

@Injectable()
export class AuthRepository {
  // constructor(private prisma: PrismaService) {}

  async findByEmail(email: string): Promise<User | null> {
    // Using static data instead of database
    // return this.prisma.user.findUnique({
    //   where: { email },
    // });
    return staticUsersWithPassword.find(user => user.email === email) || null;
  }

  async findById(id: string): Promise<UserWithoutPassword | null> {
    // Using static data instead of database
    // return this.prisma.user.findUnique({
    //   where: { id },
    //   select: {
    //     id: true,
    //     email: true,
    //     name: true,
    //     role: true,
    //     country: true,
    //     createdAt: true,
    //   },
    // });
    return staticUsers.find(user => user.id === id) || null;
  }
}
