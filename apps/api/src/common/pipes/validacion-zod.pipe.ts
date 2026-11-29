import { BadRequestException, Injectable, PipeTransform } from '@nestjs/common';
import type { ZodType } from 'zod';

/** Valida body/query/params con un esquema Zod de @taco/shared. Uso: @Body(new ValidacionZod(esquema)) */
@Injectable()
export class ValidacionZod<T> implements PipeTransform<unknown, T> {
  constructor(private readonly esquema: ZodType<T>) {}

  transform(valor: unknown): T {
    const r = this.esquema.safeParse(valor);
    if (r.success) return r.data;
    const detalles: Record<string, string[]> = {};
    for (const i of r.error.issues) {
      const campo = i.path.join('.') || '_';
      (detalles[campo] ??= []).push(i.message);
    }
    throw new BadRequestException({ codigo: 'DATOS_INVALIDOS', mensaje: 'Revisa los datos marcados.', detalles });
  }
}
