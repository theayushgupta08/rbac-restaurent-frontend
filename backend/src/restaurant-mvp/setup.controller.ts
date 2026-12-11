import { Body, Controller, Post } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { RestaurantMvpService } from './restaurant-mvp.service';
import { SetupOwnerDto } from './dto';

@ApiTags('Setup')
@Controller('setup')
export class SetupController {
  constructor(private readonly service: RestaurantMvpService) {}

  @Post('owner')
  @ApiOperation({ summary: 'Create the first restaurant and owner account' })
  setupOwner(@Body() dto: SetupOwnerDto) {
    return this.service.setupOwner(dto);
  }
}
