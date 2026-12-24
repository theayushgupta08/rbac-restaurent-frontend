import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { AuthService } from '../auth/auth.service';
import { NewRestaurantDto } from '../auth/dto';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import {
  CurrentUser,
  type CurrentUserPayload,
} from '../common/http/current-user.decorator';

@ApiTags('Restaurant management')
@ApiBearerAuth()
@UseGuards(JwtAuthGuard)
@Controller('staff/restaurants')
export class RestaurantsController {
  constructor(private readonly auth: AuthService) {}

  /** Opens another restaurant under the same owner account. */
  @Post()
  create(
    @CurrentUser() user: CurrentUserPayload,
    @Body() dto: NewRestaurantDto,
  ) {
    return this.auth.createRestaurant(user.userId, dto);
  }
}
