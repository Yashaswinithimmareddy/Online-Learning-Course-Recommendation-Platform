import { Controller, Get, Injectable, Module, OnModuleInit, Query } from '@nestjs/common';
import { MeiliSearch } from 'meilisearch';
import { PrismaService } from '../prisma/prisma.module';

@Injectable()
export class SearchService implements OnModuleInit {
  private readonly client: MeiliSearch;
  private readonly indexName = 'courses';

  constructor(private readonly prisma: PrismaService) {
    this.client = new MeiliSearch({
      host: process.env.MEILI_HOST || 'http://localhost:7700',
      apiKey: process.env.MEILI_API_KEY,
    });
  }

  async onModuleInit() {
    try {
      const idx = this.client.index(this.indexName);
      await idx.updateFilterableAttributes(['level', 'skills', 'tags', 'avgRating']);
      await idx.updateSearchableAttributes(['title', 'subtitle', 'desc', 'skills', 'tags']);
    } catch {
      // Allow graceful startup if Meilisearch is starting up
    }
  }

  async syncCourse(courseId: string) {
    const c = await this.prisma.course.findUnique({
      where: { id: courseId },
      include: { skills: true, ratings: true },
    });
    if (!c) return;
    const avgRating =
      c.ratings.length > 0
        ? Number((c.ratings.reduce((s, r) => s + r.stars, 0) / c.ratings.length).toFixed(2))
        : 0;
    try {
      await this.client.index(this.indexName).addDocuments([
        {
          id: c.id,
          title: c.title,
          subtitle: c.subtitle,
          desc: c.desc,
          level: c.level,
          skills: c.skills.map((s) => s.name),
          tags: c.tags,
          thumbUrl: c.thumbUrl,
          avgRating,
        },
      ]);
    } catch {
      // Ignore transient indexing failures
    }
  }

  async searchCourses(q = '', level?: string, skill?: string, minRating?: number) {
    const filters: string[] = [];
    if (level) filters.push(`level = "${level}"`);
    if (skill) filters.push(`skills = "${skill}"`);
    if (minRating !== undefined && !Number.isNaN(minRating)) {
      filters.push(`avgRating >= ${minRating}`);
    }
    try {
      const res = await this.client.index(this.indexName).search(q, {
        filter: filters.length ? filters : undefined,
        limit: 24,
      });
      return { hits: res.hits, total: res.estimatedTotalHits ?? res.hits.length };
    } catch {
      // Fallback to Prisma query if Meilisearch is unavailable
      const courses = await this.prisma.course.findMany({
        where: {
          AND: [
            q
              ? {
                  OR: [
                    { title: { contains: q, mode: 'insensitive' } },
                    { desc: { contains: q, mode: 'insensitive' } },
                  ],
                }
              : {},
            level ? { level: level as any } : {},
            skill ? { skills: { some: { name: skill } } } : {},
          ],
        },
        include: { skills: true, ratings: true },
        take: 24,
      });
      return { hits: courses, total: courses.length };
    }
  }
}

@Controller('search')
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get('courses')
  searchCourses(
    @Query('q') q = '',
    @Query('level') level?: string,
    @Query('skill') skill?: string,
    @Query('minRating') minRating?: string,
  ) {
    return this.search.searchCourses(
      q,
      level,
      skill,
      minRating ? Number(minRating) : undefined,
    );
  }
}

@Module({
  controllers: [SearchController],
  providers: [SearchService],
  exports: [SearchService],
})
export class SearchModule {}
