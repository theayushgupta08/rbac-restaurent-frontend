import { Module } from '@nestjs/common';
import { MenuService } from './menu.service';
import { MenuController } from './menu.controller';
import { MenuRepository } from './repositories/menu.repository';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule], // Import AuthModule to use JWT guards
  controllers: [MenuController],
  providers: [MenuService, MenuRepository, PrismaService],
  exports: [MenuService, MenuRepository],
})
export class MenuModule {}
