import type { ArgumentsHost } from '@nestjs/common';
import { Prisma } from '../../generated/prisma/client.js';
import { PrismaExceptionFilter } from './prisma-exception.filter.js';

function httpHost() {
  const response = { status: vi.fn().mockReturnThis(), json: vi.fn() };
  const host = {
    getType: () => 'http',
    switchToHttp: () => ({ getResponse: () => response }),
  } as unknown as ArgumentsHost;
  return { host, response };
}

const prismaError = (code: string) =>
  new Prisma.PrismaClientKnownRequestError('erreur', {
    code,
    clientVersion: 'test',
  });

describe('PrismaExceptionFilter', () => {
  it.each([
    ['P2002', 409],
    ['P2003', 409],
    ['P2025', 404],
  ])('traduit %s en HTTP %i', (code, status) => {
    const { host, response } = httpHost();
    new PrismaExceptionFilter().catch(prismaError(code), host);
    expect(response.status).toHaveBeenCalledWith(status);
    expect(response.json).toHaveBeenCalledWith(
      expect.objectContaining({ statusCode: status, code }),
    );
  });

  it('laisse le traitement standard pour un code inconnu', () => {
    const { host } = httpHost();
    const filter = new PrismaExceptionFilter();
    const fallback = vi
      .spyOn(Object.getPrototypeOf(PrismaExceptionFilter.prototype), 'catch')
      .mockImplementation(() => undefined);
    filter.catch(prismaError('P9999'), host);
    expect(fallback).toHaveBeenCalled();
  });
});
