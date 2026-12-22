import { Controller, Get, Header, Module, Param, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { IsIn, IsOptional } from 'class-validator';
import { PaginationQueryDto } from '../admin/dto/pagination-query.dto.js';
import { Public } from '../common/decorators/public.decorator.js';
import {
  LOCALES,
  type Locale,
  resolveLocale,
} from '../common/i18n/localize.js';
import { SiteService } from './site.service.js';

export class LocaleQueryDto {
  /** Langue des textes : fr (par défaut) ou en. */
  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;
}

export class PostsQueryDto extends PaginationQueryDto {
  @IsOptional()
  @IsIn(LOCALES)
  locale?: Locale;
}

/** Contenus du site public, en lecture seule. Mis en cache 60 secondes. */
@ApiTags('Site public')
@Public()
@Controller('public')
export class SiteController {
  constructor(private readonly site: SiteService) {}

  @Get('settings')
  @Header('Cache-Control', 'public, max-age=60')
  settings(@Query() query: LocaleQueryDto) {
    return this.site.settings(resolveLocale(query.locale));
  }

  @Get('legal')
  @Header('Cache-Control', 'public, max-age=60')
  legal(@Query() query: LocaleQueryDto) {
    return this.site.legal(resolveLocale(query.locale));
  }

  @Get('request-options')
  @Header('Cache-Control', 'public, max-age=60')
  requestOptions(@Query() query: LocaleQueryDto) {
    return this.site.requestOptions(resolveLocale(query.locale));
  }

  @Get('sitemap')
  @Header('Cache-Control', 'public, max-age=300')
  sitemap() {
    return this.site.sitemap();
  }

  @Get('home')
  @Header('Cache-Control', 'public, max-age=60')
  home(@Query() query: LocaleQueryDto) {
    return this.site.home(resolveLocale(query.locale));
  }

  @Get('products/:slug')
  @Header('Cache-Control', 'public, max-age=60')
  product(@Param('slug') slug: string, @Query() query: LocaleQueryDto) {
    return this.site.product(slug, resolveLocale(query.locale));
  }

  @Get('projects/:slug')
  @Header('Cache-Control', 'public, max-age=60')
  project(@Param('slug') slug: string, @Query() query: LocaleQueryDto) {
    return this.site.project(slug, resolveLocale(query.locale));
  }

  @Get('posts')
  @Header('Cache-Control', 'public, max-age=60')
  posts(@Query() query: PostsQueryDto) {
    return this.site.posts(
      resolveLocale(query.locale),
      query.page,
      Math.min(query.limit, 24),
    );
  }

  @Get('posts/:slug')
  @Header('Cache-Control', 'public, max-age=60')
  post(@Param('slug') slug: string, @Query() query: LocaleQueryDto) {
    return this.site.post(slug, resolveLocale(query.locale));
  }

  @Get('faqs')
  @Header('Cache-Control', 'public, max-age=60')
  faqs(@Query() query: LocaleQueryDto) {
    return this.site.faqs(resolveLocale(query.locale));
  }

  @Get('jobs')
  @Header('Cache-Control', 'public, max-age=60')
  jobs(@Query() query: LocaleQueryDto) {
    return this.site.jobs(resolveLocale(query.locale));
  }

  @Get('jobs/:slug')
  @Header('Cache-Control', 'public, max-age=60')
  job(@Param('slug') slug: string, @Query() query: LocaleQueryDto) {
    return this.site.job(slug, resolveLocale(query.locale));
  }
}

@Module({ controllers: [SiteController], providers: [SiteService] })
export class SiteModule {}
