import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { EventsGateway } from './events.gateway';
import { FloorService } from './floor.service';
import { GuestController } from './guest.controller';
import { GuestService } from './guest.service';
import { ManagementController } from './management.controller';
import { ManagementService } from './management.service';
import { OrdersService } from './orders.service';
import { ReportsService } from './reports.service';
import { RestaurantsController } from './restaurants.controller';
import { ServiceController } from './service.controller';
import { StaffAccessService } from './staff-access.service';
import { TableQrService } from './table-qr.service';

@Module({
  imports: [AuthModule],
  controllers: [
    RestaurantsController,
    ManagementController,
    ServiceController,
    GuestController,
  ],
  providers: [
    StaffAccessService,
    TableQrService,
    EventsGateway,
    ManagementService,
    OrdersService,
    FloorService,
    GuestService,
    ReportsService,
  ],
})
export class RestaurantModule {}
