import { Controller, Get } from '@nestjs/common';
import { PrismaService } from './database/prisma.service.js';
import { Publico } from './modulos/auth/decorators/publico.decorator.js';

/** Para Dokploy/Docker: comprueba que la API y la base respondan. */
@Publico()
@Controller('salud')
export class SaludController {
  constructor(private readonly db: PrismaService) {}

  @Get()
  async estado() {
    await this.db.$queryRaw`SELECT 1`;
    return { estado: 'ok', hora: new Date().toISOString() };
  }
}
