import { Controller, Get, Param } from '@nestjs/common';
import { ApiTags, ApiOperation, ApiResponse, ApiBearerAuth } from '@nestjs/swagger';
import { MenuService } from './menu.service';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import type { CurrentUserPayload } from '../common/decorators/current-user.decorator';
import { UseGuards } from '@nestjs/common';

@ApiTags('Menu')
@ApiBearerAuth()
@Controller('restaurants')
@UseGuards(JwtAuthGuard)
export class MenuController {
  constructor(private readonly menuService: MenuService) {}

  @Get(':id/menu')
  @ApiOperation({ summary: 'Get menu items for a restaurant (with country access control)' })
  @ApiResponse({ status: 200, description: 'List of menu items' })
  @ApiResponse({ status: 404, description: 'Restaurant not found or no access' })
  async getMenu(
    @Param('id') restaurantId: string,
    @CurrentUser() user: CurrentUserPayload,
  ) {
    return this.menuService.findByRestaurantId(restaurantId, user);
  }
}
