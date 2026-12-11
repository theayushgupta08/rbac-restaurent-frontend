import { Injectable } from '@nestjs/common';
// import { PrismaService } from '../../common/prisma/prisma.service';
import { User, UserRole, Country } from '@prisma/client';
import { staticUsers } from '../../common/data/static-data';

type UserWithoutPassword = Omit<User, 'password'>;

@Injectable()
export class UsersRepository {
  // constructor(private prisma: PrismaService) {}

  async findAll(userRole: UserRole, userCountry: Country): Promise<UserWithoutPassword[]> {
    // Using static data instead of database
    // if (userRole === UserRole.ADMIN) {
    //   return this.prisma.user.findMany({
    //     select: {
    //       id: true,
    //       name: true,
    //       email: true,
    //       role: true,
    //       country: true,
    //       createdAt: true,
    //       password: false,
    //     },
    //   });
    // }

    // return this.prisma.user.findMany({
    //   where: { country: userCountry },
    //   select: {
    //     id: true,
    //     name: true,
    //     email: true,
    //     role: true,
    //     country: true,
    //     createdAt: true,
    //     password: false,
    //   },
    // });

    if (userRole === UserRole.ADMIN) {
      return [...staticUsers];
    }

    return staticUsers.filter(user => user.country === userCountry);
  }

  async findById(id: string, userRole: UserRole, userCountry: Country): Promise<UserWithoutPassword | null> {
    // Using static data instead of database
    // const user = await this.prisma.user.findUnique({
    //   where: { id },
    //   select: {
    //     id: true,
    //     name: true,
    //     email: true,
    //     role: true,
    //     country: true,
    //     createdAt: true,
    //     password: false,
    //   },
    // });

    const user = staticUsers.find(u => u.id === id);

    if (!user) {
      return null;
    }

    // ADMIN can access all users, others only their country
    if (userRole !== UserRole.ADMIN && user.country !== userCountry) {
      return null;
    }

    return user;
  }
}
