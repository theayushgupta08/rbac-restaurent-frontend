import { SetMetadata } from '@nestjs/common';

export const COUNTRY_KEY = 'country';
export const RequireCountry = () => SetMetadata(COUNTRY_KEY, true);
