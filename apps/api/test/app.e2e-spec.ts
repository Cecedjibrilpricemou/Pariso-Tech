import { Body, Controller, Get, INestApplication, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { Type } from 'class-transformer';
import { ValidateNested } from 'class-validator';
import request from 'supertest';
import type { App } from 'supertest/types.js';
import { AppModule } from '../src/app.module.js';
import { configureApp } from '../src/app.setup.js';
import { LocalizedTextDto } from '../src/common/dto/localized-text.dto.js';
import { Public } from '../src/common/decorators/public.decorator.js';
import { PrismaService } from '../src/prisma/prisma.service.js';

class EchoDto {
  @ValidateNested()
  @Type(() => LocalizedTextDto)
  title: LocalizedTextDto;
}

/** Contrôleur de test : renvoie ce qu'il reçoit, après validation. */
@Public()
@Controller('echo')
class EchoController {
  @Get()
  ping() {
    return { ok: true };
  }

  @Post()
  echo(@Body() body: EchoDto) {
    return body;
  }
}

describe("Socle de l'API (e2e)", () => {
  let app: INestApplication<App>;
  const prisma = {
    $queryRaw: vi.fn().mockResolvedValue([1]),
    $disconnect: vi.fn(),
  };

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [AppModule],
      controllers: [EchoController],
    })
      .overrideProvider(PrismaService)
      .useValue(prisma)
      .compile();

    app = moduleRef.createNestApplication();
    configureApp(app);
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('sert les routes sous /api', async () => {
    await request(app.getHttpServer())
      .get('/api/health')
      .expect(200, { status: 'ok', database: 'up' });
    await request(app.getHttpServer()).get('/health').expect(404);
  });

  it('ajoute les en-têtes de sécurité et masque le serveur', async () => {
    const res = await request(app.getHttpServer()).get('/api/health');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBeDefined();
    expect(res.headers['x-powered-by']).toBeUndefined();
  });

  it('autorise le site en CORS, pas une autre origine', async () => {
    const ok = await request(app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'http://localhost:3000');
    expect(ok.headers['access-control-allow-origin']).toBe(
      'http://localhost:3000',
    );
    expect(ok.headers['access-control-allow-credentials']).toBe('true');

    const other = await request(app.getHttpServer())
      .get('/api/health')
      .set('Origin', 'https://pirate.example');
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
  });

  it('valide le corps des requêtes', async () => {
    const server = app.getHttpServer();
    await request(server)
      .post('/api/echo')
      .send({ title: { fr: 'Bonjour', en: 'Hello' } })
      .expect(201, { title: { fr: 'Bonjour', en: 'Hello' } });

    await request(server)
      .post('/api/echo')
      .send({ title: { en: 'Hello' } })
      .expect(400);
    await request(server)
      .post('/api/echo')
      .send({ title: { fr: 'Bonjour' }, isAdmin: true })
      .expect(400);
  });

  it('publie la documentation Swagger', async () => {
    const res = await request(app.getHttpServer())
      .get('/api/docs.json')
      .expect(200);
    expect(res.body.info.title).toBe('API Pariso Tech');
    expect(Object.keys(res.body.paths)).toContain('/api/health');
  });

  it('bloque au-delà de 120 requêtes par minute', async () => {
    const server = app.getHttpServer();
    for (let i = 0; i < 120; i++) {
      await request(server).get('/api/echo').expect(200);
    }
    await request(server).get('/api/echo').expect(429);
    // /api/health n'est pas limité : Docker l'appelle en continu.
    await request(server).get('/api/health').expect(200);
  });
});
