import { Injectable, NotFoundException, ForbiddenException } from '@nestjs/common';
import { UsersRepository } from './repositories/users.repository';
import { UserRole, Country } from '@prisma/client';
import { CurrentUserPayload } from '../common/decorators/current-user.decorator';

@Injectable()
export class UsersService {
  constructor(private usersRepository: UsersRepository) {}

  async findAll(currentUser: CurrentUserPayload) {
    return this.usersRepository.findAll(
      currentUser.role as UserRole,
      currentUser.country as Country,
    );
  }

  async findById(id: string, currentUser: CurrentUserPayload) {
    const user = await this.usersRepository.findById(
      id,
      currentUser.role as UserRole,
      currentUser.country as Country,
    );

    if (!user) {
      throw new NotFoundException('User not found');
    }

    return user;
  }
}
