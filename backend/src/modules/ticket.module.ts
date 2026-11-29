import { Module } from '@nestjs/common';
import { TicketController } from '../controllers/ticket.controller.js';
import { TicketModel } from '../models/ticket.model.js';
import { TicketService } from '../services/ticket.service.js';

@Module({
  controllers: [TicketController],
  providers: [TicketModel, TicketService],
})
export class TicketModule {}