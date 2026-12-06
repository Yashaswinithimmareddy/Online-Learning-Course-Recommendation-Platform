import { Body, Controller, Injectable, Module, Post, Req, UseGuards } from '@nestjs/common';
import { Cron, CronExpression } from '@nestjs/schedule';
import { IsOptional, IsString } from 'class-validator';
import { PrismaService } from '../prisma/prisma.module';
import { JwtAuthGuard } from '../auth/auth.module';

export class CreateInteractionDto {
  @IsString()
  courseId!: string;

  @IsString()
  event!: string;

  @IsOptional()
  meta?: any;
}

@Injectable()
export class InteractionsService {
  constructor(private readonly prisma: PrismaService) {}

  async record(userId: string, dto: CreateInteractionDto) {
    await this.prisma.interaction.create({
      data: {
        userId,
        courseId: dto.courseId,
        event: dto.event,
        meta: dto.meta ?? undefined,
      },
    });
    return { ok: true };
  }

  @Cron(CronExpression.EVERY_DAY_AT_MIDNIGHT)
  async syncRecommenderBatch() {
    const recoUrl = process.env.RECO_SERVICE_URL || 'http://localhost:8000';
    const [courses, events] = await Promise.all([
      this.prisma.course.findMany({ include: { skills: true } }),
      this.prisma.interaction.findMany({ orderBy: { ts: 'desc' }, take: 50000 }),
    ]);

    const payload = {
      courses: courses.map((c) => ({
        id: c.id,
        title: c.title,
        desc: c.desc,
        level: c.level,
        tags: c.tags.join(' '),
        skills: c.skills.map((s) => s.name),
      })),
      events: events.map((e) => ({
        user_id: e.userId,
        course_id: e.courseId,
        event: e.event,
        ts: e.ts.toISOString(),
      })),
    };

    try {
      const res = await fetch(`${recoUrl}/_load`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify(payload),
      });
      return res.json();
    } catch {
      return { ok: false, reason: 'Recommender unreachable' };
    }
  }
}

@Controller('interactions')
export class InteractionsController {
  constructor(private readonly interactions: InteractionsService) {}

  @Post()
  @UseGuards(JwtAuthGuard)
  create(@Req() req: any, @Body() dto: CreateInteractionDto) {
    return this.interactions.record(req.user.sub, dto);
  }

  @Post('sync-reco')
  @UseGuards(JwtAuthGuard)
  syncReco() {
    return this.interactions.syncRecommenderBatch();
  }
}

@Module({
  controllers: [InteractionsController],
  providers: [InteractionsService],
  exports: [InteractionsService],
})
export class InteractionsModule {}
