import { Module } from '@nestjs/common';
import { RestaurantsService } from './restaurants.service';
import { RestaurantsController } from './restaurants.controller';
import { RestaurantsRepository } from './repositories/restaurants.repository';
import { PrismaService } from '../common/prisma/prisma.service';
import { AuthModule } from '../auth/auth.module';

@Module({
  imports: [AuthModule], // Import AuthModule to use JWT guards
  controllers: [RestaurantsController],
  providers: [RestaurantsService, RestaurantsRepository, PrismaService],
  exports: [RestaurantsService, RestaurantsRepository],
})
export class RestaurantsModule {}
