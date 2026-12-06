import { Controller, Get, Injectable, Module } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.module';

@Injectable()
export class AnalyticsService {
  constructor(private readonly prisma: PrismaService) {}

  async getKpis() {
    const [views, enrolls, recoClicks, totalProgress, completedProgress, totalAttempts, passedAttempts] =
      await Promise.all([
        this.prisma.interaction.count({ where: { event: 'view' } }),
        this.prisma.enrollment.count(),
        this.prisma.interaction.count({ where: { event: 'reco_click' } }),
        this.prisma.progress.count(),
        this.prisma.progress.count({ where: { completed: true } }),
        this.prisma.quizAttempt.count(),
        this.prisma.quizAttempt.count({ where: { passed: true } }),
      ]);

    const enrollConversionPct = views > 0 ? Number(((enrolls / views) * 100).toFixed(2)) : 0;
    const lessonCompletionPct =
      totalProgress > 0 ? Number(((completedProgress / totalProgress) * 100).toFixed(2)) : 0;
    const quizPassRatePct =
      totalAttempts > 0 ? Number(((passedAttempts / totalAttempts) * 100).toFixed(2)) : 0;
    const recommendationCtrPct = views > 0 ? Number(((recoClicks / views) * 100).toFixed(2)) : 0;

    return {
      views,
      enrolls,
      enrollConversionPct,
      lessonCompletionPct,
      quizPassRatePct,
      recommendationCtrPct,
    };
  }
}

@Controller('analytics')
export class AnalyticsController {
  constructor(private readonly analytics: AnalyticsService) {}

  @Get('kpis')
  getKpis() {
    return this.analytics.getKpis();
  }
}

@Module({
  controllers: [AnalyticsController],
  providers: [AnalyticsService],
})
export class AnalyticsModule {}
