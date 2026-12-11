import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { JwtModule } from '@nestjs/jwt';
import { AdminController } from './admin.controller';
import { GuestController } from './guest.controller';
import { OrdersController } from './orders.controller';
import { RestaurantMvpService } from './restaurant-mvp.service';
import { StaffAccessService } from './staff-access.service';
import { SetupController } from './setup.controller';
import { SettlementController } from './settlement.controller';
import { OrderEventsGateway } from './order-events.gateway';

@Module({
  imports: [
    JwtModule.registerAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => ({
        secret: config.getOrThrow<string>('JWT_SECRET'),
      }),
    }),
  ],
  controllers: [
    SetupController,
    AdminController,
    GuestController,
    OrdersController,
    SettlementController,
  ],
  providers: [RestaurantMvpService, StaffAccessService, OrderEventsGateway],
})
export class RestaurantMvpModule {}
