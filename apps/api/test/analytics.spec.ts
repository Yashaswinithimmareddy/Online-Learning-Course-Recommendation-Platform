import { Test } from '@nestjs/testing';
import { AnalyticsService } from '../src/analytics/analytics.module';
import { PrismaService } from '../src/prisma/prisma.module';

describe('AnalyticsService', () => {
  it('computes LMS KPIs accurately from database counts', async () => {
    const mockPrisma = {
      interaction: {
        count: jest.fn(({ where }) => {
          if (where.event === 'view') return Promise.resolve(100);
          if (where.event === 'reco_click') return Promise.resolve(24);
          return Promise.resolve(0);
        }),
      },
      enrollment: { count: jest.fn().mockResolvedValue(25) },
      progress: {
        count: jest.fn(({ where } = {}) =>
          Promise.resolve(where?.completed ? 16 : 20),
        ),
      },
      quizAttempt: {
        count: jest.fn(({ where } = {}) =>
          Promise.resolve(where?.passed ? 9 : 10),
        ),
      },
    };

    const moduleRef = await Test.createTestingModule({
      providers: [
        AnalyticsService,
        { provide: PrismaService, useValue: mockPrisma },
      ],
    }).compile();

    const service = moduleRef.get(AnalyticsService);
    const kpis = await service.getKpis();

    expect(kpis.enrollConversionPct).toBe(25);
    expect(kpis.lessonCompletionPct).toBe(80);
    expect(kpis.quizPassRatePct).toBe(90);
    expect(kpis.recommendationCtrPct).toBe(24);
  });
});
